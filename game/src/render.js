// Rendering: layered gorge scenery, textured materials, stress-tinted
// joints, goal markers, particles and the placement ghost. Everything is
// drawn with canvas paths — the game ships no image files.

import { WORLD_W, WORLD_H, MATERIALS } from './config.js';
import { constraintEnds } from './physics.js';
import { makeRng, rngRange } from './rng.js';

const { Composite } = window.Matter;

function drawSky(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  sky.addColorStop(0, '#8ec9ec');
  sky.addColorStop(0.55, '#c4e4f5');
  sky.addColorStop(1, '#eef7ee');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(1120, 78, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  const rng = makeRng(42);
  for (let i = 0; i < 7; i++) {
    const cx = ((rngRange(rng, 0, WORLD_W) + time * 4 * (1 + i * 0.2)) % (WORLD_W + 160)) - 80;
    const cy = rngRange(rng, 30, 130);
    const s = rngRange(rng, 0.7, 1.4);
    ctx.beginPath();
    ctx.ellipse(cx, cy, 52 * s, 15 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 34 * s, cy + 5, 36 * s, 12 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 36 * s, cy + 6, 30 * s, 11 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawMountains(ctx) {
  const layers = [
    { seed: 11, base: 430, amp: 150, color: '#9db8cc' },
    { seed: 23, base: 470, amp: 110, color: '#7ba07f' },
  ];
  for (const layer of layers) {
    const rng = makeRng(layer.seed);
    ctx.fillStyle = layer.color;
    ctx.beginPath();
    ctx.moveTo(0, WORLD_H);
    let y = layer.base;
    for (let x = 0; x <= WORLD_W; x += 80) {
      y = layer.base - rngRange(rng, 0, layer.amp);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(WORLD_W, WORLD_H);
    ctx.closePath();
    ctx.fill();
  }
  // Pine silhouettes along the far ridge.
  const rng = makeRng(31);
  ctx.fillStyle = '#4d7052';
  for (let i = 0; i < 26; i++) {
    const x = rngRange(rng, 10, WORLD_W - 10);
    const y = rngRange(rng, 400, 455);
    const h = rngRange(rng, 22, 44);
    ctx.beginPath();
    ctx.moveTo(x, y - h);
    ctx.lineTo(x - h * 0.32, y);
    ctx.lineTo(x + h * 0.32, y);
    ctx.closePath();
    ctx.fill();
  }
}

function drawTerrainBody(ctx, body) {
  const t = body.plugin.timber;
  const { x, y } = body.position;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(body.angle);
  if (t.tag === 'riverbed') {
    ctx.fillStyle = '#3f7fa8';
    ctx.fillRect(-t.w / 2, -t.h / 2, t.w, t.h);
    ctx.restore();
    return;
  }
  if (t.tag === 'wall') { ctx.restore(); return; }
  // Rock with strata bands and a grass lip on top.
  ctx.fillStyle = '#8a7a68';
  ctx.fillRect(-t.w / 2, -t.h / 2, t.w, t.h);
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  const rng = makeRng(Math.floor(x + y));
  for (let i = 0; i < 4; i++) {
    const yy = -t.h / 2 + rngRange(rng, 14, Math.max(18, t.h - 6));
    ctx.fillRect(-t.w / 2, yy, t.w, rngRange(rng, 3, 7));
  }
  ctx.fillStyle = '#5d9c59';
  ctx.fillRect(-t.w / 2, -t.h / 2, t.w, 9);
  ctx.fillStyle = '#4c854a';
  for (let gx = -t.w / 2 + 6; gx < t.w / 2; gx += 17) {
    ctx.fillRect(gx, -t.h / 2 - 4, 3, 5);
  }
  if (t.tag === 'basket') {
    ctx.fillStyle = '#a4713a';
    ctx.fillRect(-t.w / 2, -t.h / 2, t.w, t.h);
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fillRect(-t.w / 2, -t.h / 2 + 4, t.w, 3);
  }
  ctx.restore();
}

function drawGorgeInterior(ctx) {
  // Shadowed rock walls inside the gorge, behind the cliffs and bridge.
  const rock = ctx.createLinearGradient(0, 440, 0, WORLD_H);
  rock.addColorStop(0, '#7a6a58');
  rock.addColorStop(1, '#4c4136');
  ctx.fillStyle = rock;
  ctx.fillRect(336, 440, 608, WORLD_H - 440);
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  const rng = makeRng(77);
  for (let i = 0; i < 7; i++) {
    ctx.fillRect(336, 452 + i * 20 + rngRange(rng, -4, 4), 608, rngRange(rng, 3, 6));
  }
}

function drawWater(ctx, time) {
  ctx.fillStyle = 'rgba(70,150,200,0.75)';
  ctx.fillRect(340, 592, 600, 8);
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 340; x <= 940; x += 12) {
    const y = 594 + Math.sin(x * 0.05 + time * 3) * 2;
    if (x === 340) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function drawGoal(ctx, scene, time) {
  const goal = scene.def.goal;
  if (goal.type === 'flag') {
    const x = goal.x;
    ctx.strokeStyle = '#5b4632';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x, 440);
    ctx.lineTo(x, 360);
    ctx.stroke();
    const wave = Math.sin(time * 5) * 4;
    ctx.fillStyle = '#57b368';
    ctx.beginPath();
    ctx.moveTo(x, 360);
    ctx.lineTo(x + 46, 370 + wave);
    ctx.lineTo(x, 384);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#10240f';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText('★', x + 12, 378 + wave * 0.5);
  } else if (goal.type === 'beacon') {
    const pulse = 1 + Math.sin(time * 3) * 0.06;
    ctx.strokeStyle = '#e8a33d';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(goal.x, goal.y, goal.r * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(232,163,61,0.4)';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.arc(goal.x, goal.y, goal.r * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#8a5a14';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BEACON', goal.x, goal.y - goal.r - 12);
    ctx.textAlign = 'left';
  } else if (goal.type === 'basket') {
    ctx.strokeStyle = 'rgba(87,179,104,0.8)';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.strokeRect(goal.x - goal.w / 2, goal.y - goal.h / 2, goal.w, goal.h);
    ctx.setLineDash([]);
    ctx.fillStyle = '#2c6e3a';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BASKET', goal.x, goal.y - goal.h / 2 - 8);
    ctx.textAlign = 'left';
  }
}

function drawPart(ctx, body) {
  const t = body.plugin.timber;
  const { x, y } = body.position;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(body.angle);
  ctx.shadowColor = 'rgba(30,45,60,0.25)';
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 3;
  if (t.kind === 'wheel') {
    ctx.fillStyle = '#33414f';
    ctx.beginPath();
    ctx.arc(0, 0, t.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#9db4c6';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * -t.r * 0.8, Math.sin(a) * -t.r * 0.8);
      ctx.lineTo(Math.cos(a) * t.r * 0.8, Math.sin(a) * t.r * 0.8);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffd479';
    ctx.beginPath();
    ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (t.kind === 'ball') {
    ctx.fillStyle = '#d9534f';
    ctx.beginPath();
    ctx.arc(0, 0, t.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, t.r * 0.62, 0, Math.PI * 2);
    ctx.stroke();
  } else if (t.kind === 'crate') {
    ctx.fillStyle = '#c99a5b';
    ctx.fillRect(-t.w / 2, -t.h / 2, t.w, t.h);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#8a5f2e';
    ctx.lineWidth = 4;
    ctx.strokeRect(-t.w / 2 + 2, -t.h / 2 + 2, t.w - 4, t.h - 4);
    ctx.beginPath();
    ctx.moveTo(-t.w / 2, -t.h / 2);
    ctx.lineTo(t.w / 2, t.h / 2);
    ctx.moveTo(t.w / 2, -t.h / 2);
    ctx.lineTo(-t.w / 2, t.h / 2);
    ctx.stroke();
    ctx.fillStyle = '#5b4632';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('★', 0, 5);
    ctx.textAlign = 'left';
  } else if (t.kind === 'barrel') {
    ctx.fillStyle = '#b03a30';
    ctx.fillRect(-t.w / 2, -t.h / 2, t.w, t.h);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#7e241c';
    ctx.fillRect(-t.w / 2, -t.h / 2 + 6, t.w, 5);
    ctx.fillRect(-t.w / 2, t.h / 2 - 11, t.w, 5);
    ctx.fillStyle = '#ffd479';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', 0, 6);
    ctx.textAlign = 'left';
  } else {
    const mat = MATERIALS[t.material] || MATERIALS.wood;
    ctx.fillStyle = mat.color;
    ctx.fillRect(-t.w / 2, -t.h / 2, t.w, t.h);
    ctx.shadowBlur = 0;
    ctx.fillStyle = mat.light;
    ctx.fillRect(-t.w / 2, -t.h / 2, t.w, Math.min(5, t.h * 0.3));
    ctx.strokeStyle = mat.dark;
    ctx.lineWidth = 2;
    ctx.strokeRect(-t.w / 2 + 1, -t.h / 2 + 1, t.w - 2, t.h - 2);
    if (t.material === 'wood') {
      ctx.strokeStyle = 'rgba(90,55,20,0.45)';
      ctx.lineWidth = 1.4;
      const rng = makeRng(body.id * 13);
      for (let i = 0; i < 3; i++) {
        const yy = rngRange(rng, -t.h / 2 + 3, t.h / 2 - 3);
        ctx.beginPath();
        ctx.moveTo(-t.w / 2 + 3, yy);
        ctx.bezierCurveTo(-t.w / 6, yy + 2, t.w / 6, yy - 2, t.w / 2 - 3, yy);
        ctx.stroke();
      }
    } else if (t.material === 'steel') {
      ctx.fillStyle = mat.dark;
      for (const rx of [-t.w / 2 + 8, t.w / 2 - 8]) {
        ctx.beginPath();
        ctx.arc(rx, 0, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (t.material === 'stone') {
      ctx.fillStyle = 'rgba(0,0,0,0.15)';
      const rng = makeRng(body.id * 7);
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.arc(rngRange(rng, -t.w / 2 + 5, t.w / 2 - 5), rngRange(rng, -t.h / 2 + 5, t.h / 2 - 5), 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (t.kind === 'chassis') {
      ctx.fillStyle = '#5b4632';
      ctx.fillRect(-t.w / 2, -t.h / 2 - 6, t.w, 6);
    }
  }
  ctx.restore();
}

function drawJoints(ctx, phys) {
  for (const joint of phys.joints) {
    const { a, b } = constraintEnds(joint.constraint);
    const stress = Math.min(1, joint.strain / joint.breakStrain);
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    ctx.strokeStyle = stress > 0.55 ? `rgba(220,60,40,${0.4 + stress * 0.6})` : 'rgba(60,70,85,0.55)';
    ctx.lineWidth = 2 + stress * 2;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.fillStyle = stress > 0.55 ? '#dc3c28' : '#33414f';
    ctx.beginPath();
    ctx.arc(mid.x, mid.y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd479';
    ctx.beginPath();
    ctx.arc(mid.x, mid.y, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const rope of phys.ropes) {
    const { a, b } = constraintEnds(rope.constraint);
    const dist = Math.hypot(b.x - a.x, b.y - a.y);
    const sag = Math.max(0, (rope.constraint.length - dist) * 0.35) + 4;
    ctx.strokeStyle = '#8a6b42';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 + sag, b.x, b.y);
    ctx.stroke();
  }
}

function drawGhost(ctx, pose, valid, materialName) {
  if (!pose) return;
  const def = pose.def;
  ctx.save();
  ctx.translate(pose.x, pose.y);
  ctx.rotate(pose.angle);
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = valid ? '#57b368' : '#d9534f';
  if (def.shape === 'circle') {
    ctx.beginPath();
    ctx.arc(0, 0, def.r, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillRect(-def.w / 2, -def.h / 2, def.w, def.h);
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = valid ? '#2c6e3a' : '#8c2b26';
  ctx.lineWidth = 2;
  if (def.shape === 'circle') {
    ctx.beginPath();
    ctx.arc(0, 0, def.r, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.strokeRect(-def.w / 2, -def.h / 2, def.w, def.h);
  }
  ctx.restore();
  if (def.material) {
    ctx.fillStyle = '#26313d';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText(MATERIALS[materialName].label, pose.x + 10, pose.y - 12);
  }
}

function drawGrid(ctx) {
  ctx.strokeStyle = 'rgba(38,57,79,0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= WORLD_W; x += 50) { ctx.moveTo(x, 0); ctx.lineTo(x, WORLD_H); }
  for (let y = 0; y <= WORLD_H; y += 50) { ctx.moveTo(0, y); ctx.lineTo(WORLD_W, y); }
  ctx.stroke();
}

function drawParticles(ctx, fx) {
  for (const p of fx.particles) {
    const alpha = Math.max(0, 1 - p.life / p.maxLife);
    ctx.fillStyle = p.color + alpha.toFixed(2) + ')';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (0.6 + alpha * 0.4), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.font = 'bold 17px sans-serif';
  ctx.textAlign = 'center';
  for (const l of fx.labels) {
    ctx.globalAlpha = Math.max(0, 1 - l.life / l.maxLife);
    ctx.fillStyle = l.color;
    ctx.strokeStyle = 'rgba(22,32,43,0.7)';
    ctx.lineWidth = 3;
    ctx.strokeText(l.text, l.x, l.y);
    ctx.fillText(l.text, l.x, l.y);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

// One full frame. `view` carries mode, ghost pose, pending joint marker and
// the crate trail so render stays a pure function of game state.
export function renderFrame(ctx, phys, scene, fx, view) {
  ctx.save();
  ctx.translate(view.shake.x, view.shake.y);
  drawSky(ctx, fx.time);
  drawMountains(ctx);
  if (scene.def.goal.type === 'flag') {
    drawGorgeInterior(ctx);
    drawWater(ctx, fx.time);
  }
  drawGoal(ctx, scene, fx.time);
  if (view.mode === 'build' && view.snap) drawGrid(ctx);
  const bodies = Composite.allBodies(phys.world);
  for (const b of bodies) if (b.isStatic) drawTerrainBody(ctx, b);
  if (view.trail && view.trail.length > 1) {
    ctx.strokeStyle = 'rgba(38,57,79,0.35)';
    ctx.lineWidth = 2;
    ctx.setLineDash([3, 7]);
    ctx.beginPath();
    view.trail.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const b of bodies) if (!b.isStatic) drawPart(ctx, b);
  drawJoints(ctx, phys);
  if (view.pending) {
    ctx.strokeStyle = '#ffd479';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(view.pending.point.x, view.pending.point.y, 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(view.pending.point.x, view.pending.point.y);
    ctx.lineTo(view.mouse.x, view.mouse.y);
    ctx.stroke();
  }
  if (view.mode === 'build') drawGhost(ctx, view.pose, view.poseValid, view.material);
  drawParticles(ctx, fx);
  ctx.restore();
}
