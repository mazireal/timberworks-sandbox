// Game state: modes, tools, scoring and win checks. Physics runs only in
// Run mode; Build mode freezes the world so placement stays precise.

import { STEP_MS, SCORE, BARREL, MATERIAL_ORDER } from './config.js';
import {
  createPhysics, stepPhysics, explodeAt, onCollisions,
  allParts, clearPlaced, removeBodyAndJoints, bodyAtPoint,
} from './physics.js';
import { buildScene, SCENES } from './scenes.js';
import { createEffects, burstDust, burstSplinters, burstExplosion, burstSplash, burstConfetti, addLabel, addShake, updateEffects } from './effects.js';

const { Body, Composite } = window.Matter;

export function createGame(seed) {
  const game = {
    seed: seed || 1,
    sceneId: 'gorge',
    phys: null,
    scene: null,
    fx: createEffects(seed || 1),
    mode: 'build',
    tool: 'beam',
    material: 'wood',
    keys: {},
    runTime: 0,
    holdTime: 0,
    styleScore: 0,
    won: false,
    result: null,
    trail: [],
    onHud: null,
    audio: null,
  };
  loadScene(game, 'gorge');
  return game;
}

export function loadScene(game, sceneId) {
  game.sceneId = sceneId;
  game.phys = createPhysics();
  game.scene = buildScene(game.phys, sceneId);
  game.mode = 'build';
  game.runTime = 0;
  game.holdTime = 0;
  game.styleScore = 0;
  game.won = false;
  game.result = null;
  game.trail = [];
  game.fx.particles = [];
  game.fx.labels = [];
  onCollisions(game.phys, (a, b, speed) => handleImpact(game, a, b, speed));
  emitHud(game);
}

export function resetScene(game) {
  loadScene(game, game.sceneId);
}

export function clearBuild(game) {
  clearPlaced(game.phys);
  game.won = false;
  game.result = null;
  game.runTime = 0;
  game.holdTime = 0;
  game.styleScore = 0;
  emitHud(game);
}

export function setMode(game, mode) {
  if (mode === 'run' && game.mode !== 'run') {
    game.runTime = 0;
    game.holdTime = 0;
    game.won = false;
    game.result = null;
  }
  game.mode = mode;
  emitHud(game);
}

export function cycleMaterial(game) {
  const i = MATERIAL_ORDER.indexOf(game.material);
  game.material = MATERIAL_ORDER[(i + 1) % MATERIAL_ORDER.length];
  emitHud(game);
}

export function partsUsed(game) {
  return allParts(game.phys).length;
}

function handleImpact(game, a, b, speed) {
  if (game.mode !== 'run') return;
  const mid = { x: (a.position.x + b.position.x) / 2, y: (a.position.y + b.position.y) / 2 };
  if (speed > 3.2) {
    burstDust(game.fx, mid.x, mid.y, speed);
    if (game.audio) game.audio.thud(speed);
    addShake(game.fx, Math.min(4, speed * 0.3));
  }
  for (const body of [a, b]) {
    const t = body.plugin.timber;
    if (t && t.explosive && speed > BARREL.impactThreshold) {
      detonate(game, body);
    }
    if (t && t.tag === 'riverbed' && speed > 2) {
      burstSplash(game.fx, mid.x, 592);
      if (game.audio) game.audio.splash();
    }
  }
}

export function detonate(game, barrel) {
  const { x, y } = barrel.position;
  removeBodyAndJoints(game.phys, barrel);
  explodeAt(game.phys, x, y);
  burstExplosion(game.fx, x, y);
  addLabel(game.fx, x, y - 30, 'BOOM!', '#ffb347');
  if (game.audio) game.audio.boom();
  emitHud(game);
}

function driveMotors(game) {
  const left = game.keys['a'] || game.keys['arrowleft'];
  const right = game.keys['d'] || game.keys['arrowright'];
  if (!left && !right) return;
  const dir = right ? 1 : -1;
  for (const body of Composite.allBodies(game.phys.world)) {
    const t = body.plugin.timber;
    if (t && t.motor) {
      Body.setAngularVelocity(body, dir * 0.32);
    }
  }
}

function trackCrate(game, dtSec) {
  const crate = game.scene.crate;
  if (!crate) return;
  const speed = Math.hypot(crate.velocity.x, crate.velocity.y);
  const airborne = speed > 3 && Math.abs(crate.velocity.y) > 1.2;
  if (airborne) {
    crate.plugin.timber.airtime += dtSec;
    game.styleScore += SCORE.airtimePerSecond * dtSec;
    game.trail.push({ x: crate.position.x, y: crate.position.y });
    if (game.trail.length > 60) game.trail.shift();
  } else if (crate.plugin.timber.airtime > 0.7) {
    addLabel(game.fx, crate.position.x, crate.position.y - 34,
      '+' + Math.round(crate.plugin.timber.airtime * SCORE.airtimePerSecond) + ' airtime', '#9fd8ff');
    crate.plugin.timber.airtime = 0;
  }
}

function checkWin(game, dtSec) {
  if (game.won || game.mode !== 'run') return;
  const goal = game.scene.def.goal;
  const crate = game.scene.crate;
  let delivered = false;
  if (goal.type === 'flag') {
    const cart = game.scene.cart;
    delivered = cart && cart.position.x > goal.x - 40 && cart.position.y < 470;
  } else if (goal.type === 'beacon') {
    const d = Math.hypot(crate.position.x - goal.x, crate.position.y - goal.y);
    if (d < goal.r) {
      game.holdTime += dtSec;
      if (game.holdTime >= goal.holdSec) delivered = true;
    } else {
      game.holdTime = Math.max(0, game.holdTime - dtSec);
    }
  } else if (goal.type === 'basket') {
    const inside = Math.abs(crate.position.x - goal.x) < goal.w / 2 - 8 &&
      Math.abs(crate.position.y - goal.y) < goal.h / 2 + 16;
    const settled = Math.hypot(crate.velocity.x, crate.velocity.y) < 1.6;
    if (inside && settled) {
      game.holdTime += dtSec;
      if (game.holdTime >= 1) delivered = true;
    } else {
      game.holdTime = 0;
    }
  }
  if (delivered) finishRun(game);
}

function finishRun(game) {
  game.won = true;
  const par = game.scene.def.par;
  const used = partsUsed(game);
  const efficiency = Math.max(0, (par - used) * SCORE.efficiencyPerPart);
  const style = Math.round(game.styleScore);
  const total = SCORE.delivery + efficiency + style;
  let stars = 1;
  if (used <= par + 4) stars = 2;
  if (used <= par && game.runTime <= SCORE.threeStarTimeSec) stars = 3;
  game.result = {
    stars,
    lines: [
      ['Delivery', SCORE.delivery],
      ['Efficiency (' + used + ' parts, par ' + par + ')', efficiency],
      ['Style (airtime & flight)', style],
      ['Time', Math.round(game.runTime) + 's'],
    ],
    total,
  };
  const crate = game.scene.crate;
  burstConfetti(game.fx, crate.position.x, crate.position.y - 20);
  addLabel(game.fx, crate.position.x, crate.position.y - 60, 'DELIVERED!', '#8be89b');
  if (game.audio) game.audio.win();
  emitHud(game);
}

export function progressText(game) {
  const goal = game.scene.def.goal;
  if (game.won) return 'Delivered!';
  if (goal.type === 'beacon') return 'Hold: ' + game.holdTime.toFixed(1) + ' / ' + goal.holdSec + 's';
  if (goal.type === 'flag' && game.scene.cart) {
    const left = Math.max(0, Math.round(goal.x - game.scene.cart.position.x));
    return left > 0 ? left + ' to the flag' : 'At the flag!';
  }
  if (goal.type === 'basket') return game.holdTime > 0 ? 'Settling…' : '';
  return '';
}

export function scoreNow(game) {
  if (game.result) return game.result.total;
  return Math.round(game.styleScore);
}

// One fixed step. In Build mode the world is frozen but effects still play.
export function updateGame(game, dtMs) {
  const dtSec = dtMs / 1000;
  if (game.mode === 'run') {
    game.runTime += dtSec;
    driveMotors(game);
    const snapped = stepPhysics(game.phys, dtMs);
    for (const s of snapped) {
      burstSplinters(game.fx, s.x, s.y);
      addLabel(game.fx, s.x, s.y - 16, 'Joint snapped!', '#ff9d8a');
      if (game.audio) game.audio.snap();
    }
    trackCrate(game, dtSec);
    checkWin(game, dtSec);
  }
  updateEffects(game.fx, dtSec);
}

export function eraseAt(game, x, y) {
  const body = bodyAtPoint(game.phys, x, y);
  if (body && body.plugin.timber.placed) {
    removeBodyAndJoints(game.phys, body);
    burstDust(game.fx, x, y, 3);
    emitHud(game);
    return true;
  }
  return false;
}

export function emitHud(game) {
  if (game.onHud) game.onHud(game);
}

export { SCENES };
