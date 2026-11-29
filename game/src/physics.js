// Physics: wraps the vendored Matter.js engine. Owns body factories for
// every part, the breakable joints that let builds collapse, and barrels.

import { MATERIALS, PARTS, GRAVITY_Y, BARREL } from './config.js';

const { Engine, Bodies, Body, Composite, Constraint, Events, Vector } = window.Matter;

export function createPhysics() {
  const engine = Engine.create({ enableSleeping: true });
  engine.gravity.y = GRAVITY_Y;
  engine.positionIterations = 8;
  engine.velocityIterations = 6;
  engine.constraintIterations = 4;
  return { engine, world: engine.world, joints: [], ropes: [] };
}

export function stepPhysics(phys, dtMs) {
  Engine.update(phys.engine, dtMs);
  return updateJointStress(phys);
}

function partOptions(kind, materialName) {
  const mat = MATERIALS[materialName] || MATERIALS.wood;
  const base = { friction: mat.friction, frictionAir: 0.008, restitution: 0.05 };
  if (kind === 'beam' || kind === 'block') return { ...base, density: mat.density };
  if (kind === 'wheel') return { ...base, density: 0.0022, friction: 0.9, restitution: 0.1 };
  if (kind === 'crate') return { ...base, density: 0.0018, friction: 0.6 };
  if (kind === 'barrel') return { ...base, density: 0.0014, friction: 0.5 };
  if (kind === 'ball') return { ...base, density: 0.0012, friction: 0.25, restitution: 0.82 };
  return base;
}

// Creates one part body. plugin.timber carries the game's own bookkeeping:
// kind, material, whether the player placed it, and motor/cargo flags.
export function makePart(kind, materialName, x, y, angle) {
  const def = PARTS[kind];
  const opts = { ...partOptions(kind, materialName), angle: angle || 0 };
  let body;
  if (def.shape === 'circle') {
    body = Bodies.circle(x, y, def.r, opts);
  } else {
    body = Bodies.rectangle(x, y, def.w, def.h, { ...opts, chamfer: { radius: 2 } });
  }
  body.plugin.timber = {
    kind,
    material: def.material ? materialName : null,
    w: def.w || def.r * 2,
    h: def.h || def.r * 2,
    r: def.r || 0,
    motor: !!def.motor,
    cargo: !!def.cargo,
    explosive: !!def.explosive,
    placed: true,
    airtime: 0,
  };
  return body;
}

export function makeStaticRect(x, y, w, h, angle, tag) {
  const body = Bodies.rectangle(x, y, w, h, { isStatic: true, angle: angle || 0, friction: 0.9 });
  body.plugin.timber = { kind: 'terrain', tag: tag || 'ground', w, h, placed: false };
  return body;
}

// A bolt is a stiff constraint pinned at a world point shared by two bodies
// (or one body and the world when bodyB is null). Its break strain comes
// from the weaker of the two materials it joins. Matter stores each offset
// as the world-space vector from the body's centre at creation time and
// rotates it by the body's angle change since, so the offset is a plain
// subtraction here.
function localOffset(body, point) {
  return Vector.sub(point, body.position);
}

export function makeBolt(phys, bodyA, bodyB, point) {
  const strainOf = (b) => (b && b.plugin.timber.material ? MATERIALS[b.plugin.timber.material].breakStrain : 14);
  const joint = {
    constraint: Constraint.create({
      bodyA,
      pointA: localOffset(bodyA, point),
      bodyB: bodyB || null,
      pointB: bodyB ? localOffset(bodyB, point) : { x: point.x, y: point.y },
      length: 0,
      stiffness: 0.95,
      damping: 0.08,
    }),
    breakStrain: Math.min(strainOf(bodyA), strainOf(bodyB)),
    strain: 0,
    snapped: false,
  };
  joint.constraint.plugin.timber = { joint };
  phys.joints.push(joint);
  Composite.add(phys.world, joint.constraint);
  return joint;
}

export function makeRope(phys, bodyA, pointA, bodyB, pointB) {
  const rope = {
    constraint: Constraint.create({
      bodyA,
      pointA: localOffset(bodyA, pointA),
      bodyB: bodyB || null,
      pointB: bodyB ? localOffset(bodyB, pointB) : { x: pointB.x, y: pointB.y },
      length: Vector.magnitude(Vector.sub(pointB, pointA)),
      stiffness: 0.35,
      damping: 0.05,
    }),
    sag: 0,
  };
  phys.ropes.push(rope);
  Composite.add(phys.world, rope.constraint);
  return rope;
}

// World-space anchor points of a constraint, for stress and rendering.
// Matter rotates a stored offset by the body's angle change since the
// constraint was created (constraint.angleA / angleB), mirrored here.
export function constraintEnds(constraint) {
  const a = constraint.bodyA
    ? Vector.add(constraint.bodyA.position, Vector.rotate(constraint.pointA, constraint.bodyA.angle - (constraint.angleA || 0)))
    : constraint.pointA;
  const b = constraint.bodyB
    ? Vector.add(constraint.bodyB.position, Vector.rotate(constraint.pointB, constraint.bodyB.angle - (constraint.angleB || 0)))
    : constraint.pointB;
  return { a, b };
}

// Joints glow as they strain and snap past their material's limit; the
// caller listens for the returned list to play effects.
export function updateJointStress(phys) {
  const snapped = [];
  for (const joint of phys.joints) {
    if (joint.snapped) continue;
    const { a, b } = constraintEnds(joint.constraint);
    joint.strain = Vector.magnitude(Vector.sub(b, a));
    if (joint.strain > joint.breakStrain) {
      joint.snapped = true;
      Composite.remove(phys.world, joint.constraint);
      snapped.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    }
  }
  phys.joints = phys.joints.filter((j) => !j.snapped);
  return snapped;
}

export function removeBodyAndJoints(phys, body) {
  phys.joints = phys.joints.filter((j) => {
    if (j.constraint.bodyA === body || j.constraint.bodyB === body) {
      Composite.remove(phys.world, j.constraint);
      return false;
    }
    return true;
  });
  phys.ropes = phys.ropes.filter((r) => {
    if (r.constraint.bodyA === body || r.constraint.bodyB === body) {
      Composite.remove(phys.world, r.constraint);
      return false;
    }
    return true;
  });
  Composite.remove(phys.world, body);
}

// Radial blast: everything inside the radius is pushed away from the centre
// with a falloff, and given a spin so debris tumbles.
export function explodeAt(phys, x, y) {
  const bodies = Composite.allBodies(phys.world);
  for (const body of bodies) {
    if (body.isStatic) continue;
    const delta = Vector.sub(body.position, { x, y });
    const dist = Math.max(24, Vector.magnitude(delta));
    if (dist > BARREL.blastRadius) continue;
    const falloff = 1 - dist / BARREL.blastRadius;
    const dir = Vector.normalise(delta);
    const kick = BARREL.blastForce * falloff * body.mass;
    Body.applyForce(body, body.position, { x: dir.x * kick, y: dir.y * kick - kick * 0.55 });
    Body.setAngularVelocity(body, body.angularVelocity + (dir.x > 0 ? 0.22 : -0.22) * falloff);
    Body.setVelocity(body, {
      x: body.velocity.x + dir.x * 9 * falloff,
      y: body.velocity.y - 7 * falloff,
    });
  }
}

export function onCollisions(phys, handler) {
  Events.on(phys.engine, 'collisionStart', (event) => {
    for (const pair of event.pairs) {
      const speed = Math.max(
        Vector.magnitude(pair.bodyA.velocity),
        Vector.magnitude(pair.bodyB.velocity),
      );
      handler(pair.bodyA, pair.bodyB, speed, pair);
    }
  });
}

export function bodyAtPoint(phys, x, y) {
  const bodies = Composite.allBodies(phys.world);
  for (let i = bodies.length - 1; i >= 0; i--) {
    const b = bodies[i];
    if (window.Matter.Bounds.contains(b.bounds, { x, y }) && window.Matter.Vertices.contains(b.vertices, { x, y })) {
      return b;
    }
  }
  return null;
}

export function allParts(phys) {
  return Composite.allBodies(phys.world).filter((b) => b.plugin.timber && b.plugin.timber.placed);
}

export function clearPlaced(phys) {
  for (const body of allParts(phys)) removeBodyAndJoints(phys, body);
}
