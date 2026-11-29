// Building: the placement ghost with grid snap and angle readout, plus the
// two-click logic behind the bolt, rope and pin tools.

import { PARTS } from './config.js';
import { makePart, makeBolt, makeRope, bodyAtPoint } from './physics.js';

const { Composite } = window.Matter;

export const GRID = 10;

export function createBuilder() {
  return {
    mouse: { x: 640, y: 300, down: false },
    angle: 0,
    snap: true,
    pending: null, // first click of a bolt/rope: { body, point }
    drag: null, // hand-tool drag: { body, constraint }
  };
}

export function ghostPose(builder, toolId) {
  const def = PARTS[toolId];
  if (!def) return null;
  let { x, y } = builder.mouse;
  if (builder.snap) {
    x = Math.round(x / GRID) * GRID;
    y = Math.round(y / GRID) * GRID;
  }
  return { x, y, angle: builder.angle, def };
}

// A ghost is placeable when its centre is inside the field and not buried
// inside terrain; overlapping other parts is allowed so wheels can bolt on.
export function ghostValid(phys, pose) {
  if (!pose) return false;
  if (pose.x < 12 || pose.x > 1268 || pose.y < 12 || pose.y > 592) return false;
  const under = bodyAtPoint(phys, pose.x, pose.y);
  return !(under && under.isStatic);
}

export function placePart(phys, toolId, materialName, pose) {
  const body = makePart(toolId, materialName, pose.x, pose.y, pose.angle);
  Composite.add(phys.world, body);
  // A wheel dropped onto another part bolts itself on as an axle.
  if (toolId === 'wheel') {
    const host = bodyAtPoint(phys, pose.x, pose.y);
    if (host && host !== body && !host.isStatic) {
      makeBolt(phys, host, body, { x: pose.x, y: pose.y });
      return { body, bolted: true };
    }
  }
  return { body, bolted: false };
}

// Bolt and rope share a two-click flow; returns a status string for hints.
export function jointClick(phys, builder, toolId) {
  const { x, y } = builder.mouse;
  const body = bodyAtPoint(phys, x, y);
  if (!builder.pending) {
    if (!body) return 'miss';
    builder.pending = { body, point: { x, y } };
    return 'first';
  }
  const first = builder.pending;
  builder.pending = null;
  if (toolId === 'bolt') {
    if (body && body !== first.body) {
      makeBolt(phys, first.body, body, { x, y });
      return 'bolted';
    }
    if (!body) {
      makeBolt(phys, first.body, null, first.point);
      return 'pinned';
    }
    return 'same';
  }
  // rope
  makeRope(phys, first.body, first.point, body && body !== first.body ? body : null, { x, y });
  return 'roped';
}

export function pinClick(phys, builder) {
  const { x, y } = builder.mouse;
  const body = bodyAtPoint(phys, x, y);
  if (!body || body.isStatic) return false;
  makeBolt(phys, body, null, { x, y });
  return true;
}
