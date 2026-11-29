// Effects: dust and splinters on impact, explosion bursts, floating score
// labels, and camera shake scaled by how hard the world just got hit.

import { makeRng, rngRange } from './rng.js';

export function createEffects(seed) {
  return {
    rng: makeRng(seed || 7),
    particles: [],
    labels: [],
    shake: 0,
    time: 0,
  };
}

function spawn(fx, p) {
  if (fx.particles.length < 700) fx.particles.push(p);
}

export function burstDust(fx, x, y, strength) {
  const n = Math.min(16, 4 + Math.floor(strength * 2));
  for (let i = 0; i < n; i++) {
    spawn(fx, {
      x, y,
      vx: rngRange(fx.rng, -1.6, 1.6) * strength * 0.4,
      vy: rngRange(fx.rng, -2.2, -0.3),
      life: 0, maxLife: rngRange(fx.rng, 0.4, 0.9),
      size: rngRange(fx.rng, 2, 5.5),
      color: 'rgba(196,170,130,',
      gravity: -0.4,
    });
  }
}

export function burstSplinters(fx, x, y) {
  for (let i = 0; i < 10; i++) {
    spawn(fx, {
      x, y,
      vx: rngRange(fx.rng, -4, 4),
      vy: rngRange(fx.rng, -5, -1),
      life: 0, maxLife: rngRange(fx.rng, 0.35, 0.7),
      size: rngRange(fx.rng, 2, 4.5),
      color: 'rgba(150,102,52,',
      gravity: 9,
    });
  }
}

export function burstExplosion(fx, x, y) {
  for (let i = 0; i < 42; i++) {
    const ang = rngRange(fx.rng, 0, Math.PI * 2);
    const sp = rngRange(fx.rng, 1, 7);
    spawn(fx, {
      x, y,
      vx: Math.cos(ang) * sp,
      vy: Math.sin(ang) * sp - 1.5,
      life: 0, maxLife: rngRange(fx.rng, 0.3, 0.85),
      size: rngRange(fx.rng, 4, 13),
      color: i % 3 === 0 ? 'rgba(255,205,90,' : i % 3 === 1 ? 'rgba(240,120,50,' : 'rgba(90,80,80,',
      gravity: i % 3 === 2 ? -1.2 : 2,
    });
  }
  fx.shake = Math.min(14, fx.shake + 9);
}

export function burstSplash(fx, x, y) {
  for (let i = 0; i < 14; i++) {
    spawn(fx, {
      x: x + rngRange(fx.rng, -14, 14), y,
      vx: rngRange(fx.rng, -1.4, 1.4),
      vy: rngRange(fx.rng, -4.5, -1.5),
      life: 0, maxLife: rngRange(fx.rng, 0.3, 0.6),
      size: rngRange(fx.rng, 2, 5),
      color: 'rgba(140,200,235,',
      gravity: 9,
    });
  }
}

export function burstConfetti(fx, x, y) {
  const colors = ['rgba(87,179,104,', 'rgba(255,212,121,', 'rgba(200,135,58,', 'rgba(120,180,230,'];
  for (let i = 0; i < 46; i++) {
    spawn(fx, {
      x: x + rngRange(fx.rng, -40, 40), y,
      vx: rngRange(fx.rng, -3, 3),
      vy: rngRange(fx.rng, -6, -2),
      life: 0, maxLife: rngRange(fx.rng, 0.7, 1.5),
      size: rngRange(fx.rng, 3, 6),
      color: colors[i % colors.length],
      gravity: 5,
    });
  }
}

export function addLabel(fx, x, y, text, color) {
  fx.labels.push({ x, y, text, color: color || '#ffd479', life: 0, maxLife: 1.6 });
  if (fx.labels.length > 8) fx.labels.shift();
}

export function addShake(fx, amount) {
  fx.shake = Math.min(14, fx.shake + amount);
}

export function updateEffects(fx, dtSec) {
  fx.time += dtSec;
  fx.shake = Math.max(0, fx.shake - dtSec * 26);
  for (const p of fx.particles) {
    p.life += dtSec;
    p.vy += p.gravity * dtSec;
    p.x += p.vx;
    p.y += p.vy;
    p.vx *= 0.985;
  }
  fx.particles = fx.particles.filter((p) => p.life < p.maxLife);
  for (const l of fx.labels) {
    l.life += dtSec;
    l.y -= dtSec * 26;
  }
  fx.labels = fx.labels.filter((l) => l.life < l.maxLife);
}

export function shakeOffset(fx) {
  if (fx.shake <= 0.05) return { x: 0, y: 0 };
  return {
    x: rngRange(fx.rng, -fx.shake, fx.shake) * 0.5,
    y: rngRange(fx.rng, -fx.shake, fx.shake) * 0.5,
  };
}
