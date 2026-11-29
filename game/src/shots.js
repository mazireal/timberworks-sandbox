// Staged screenshots: deterministic scenes rendered by the game's own code.
// Each shot builds a real construction, steps the physics a fixed number of
// frames, and freezes effects mid-burst so the frame reads at a glance.

import { makePart, makeBolt, makeRope, stepPhysics } from './physics.js';
import { loadScene, setMode, detonate, partsUsed } from './game.js';
import { burstDust, burstSplinters, burstConfetti, addLabel, updateEffects } from './effects.js';

const { Composite, Body } = window.Matter;

function addPart(game, kind, material, x, y, angle) {
  const body = makePart(kind, material, x, y, angle || 0);
  Composite.add(game.phys.world, body);
  return body;
}

function bolt(game, a, b, x, y) {
  return makeBolt(game.phys, a, b, { x, y });
}

function ageParticles(game, fraction) {
  for (const p of game.fx.particles) p.life = p.maxLife * fraction;
}

function step(game, frames) {
  for (let i = 0; i < frames; i++) stepPhysics(game.phys, 1000 / 60);
}

// Advances physics and effects together so staged bursts spread naturally.
function stepWithEffects(game, frames) {
  for (let i = 0; i < frames; i++) {
    stepPhysics(game.phys, 1000 / 60);
    updateEffects(game.fx, 1 / 60);
  }
}

// A bolted truss across the gorge: a deck chord at cliff height, a lower
// chord 70 below, and zig-zag diagonals between the panel points. The deck
// ends and lower chord ends are pinned to the cliff faces, as a player
// would anchor them with the pin tool.
function buildBridge(game, panels) {
  const deckY = 432;
  const lowY = 502;
  const deckXs = [412, 562, 712, 862];
  const deck = deckXs.map((x) => addPart(game, 'beam', 'wood', x, deckY, 0));
  for (let i = 0; i + 1 < deck.length; i++) {
    bolt(game, deck[i], deck[i + 1], deckXs[i] + 75, deckY);
  }
  bolt(game, deck[0], null, 340, deckY);
  bolt(game, deck[3], null, 934, deckY);
  const lowXs = [487, 637, 787];
  const low = lowXs.map((x) => addPart(game, 'beam', 'steel', x, lowY, 0));
  for (let i = 0; i + 1 < low.length; i++) {
    bolt(game, low[i], low[i + 1], lowXs[i] + 75, lowY);
  }
  bolt(game, low[0], null, 414, lowY);
  bolt(game, low[2], null, 860, lowY);
  const diagAngle = Math.atan2(lowY - deckY, 75);
  const diagonals = [
    { cx: 524, angle: diagAngle, a: [487, deckY], b: [562, lowY], da: deck[0], db: low[0] },
    { cx: 599, angle: -diagAngle, a: [562, lowY], b: [637, deckY], da: low[0], db: deck[1] },
    { cx: 674, angle: diagAngle, a: [637, deckY], b: [712, lowY], da: deck[1], db: low[1] },
    { cx: 749, angle: -diagAngle, a: [712, lowY], b: [787, deckY], da: low[1], db: deck[2] },
  ];
  for (const d of diagonals.slice(0, panels || 4)) {
    const body = addPart(game, 'strut', 'wood', d.cx, (deckY + lowY) / 2, d.angle);
    bolt(game, body, d.da, d.a[0], d.a[1]);
    bolt(game, body, d.db, d.b[0], d.b[1]);
  }
  return deck;
}

function placeCart(game, x, wheelY, vx) {
  const cart = game.scene.cart;
  const crate = game.scene.crate;
  Body.setPosition(cart, { x, y: wheelY - 20 });
  Body.setPosition(game.scene.wheels[0], { x: x - 38, y: wheelY });
  Body.setPosition(game.scene.wheels[1], { x: x + 38, y: wheelY });
  Body.setPosition(crate, { x, y: wheelY - 50 });
  for (const b of [cart, crate, ...game.scene.wheels]) {
    Body.setVelocity(b, { x: vx, y: 0 });
    Body.setAngle(b, 0);
    Body.setAngularVelocity(b, 0);
  }
}

function stageCover(game, builder) {
  loadScene(game, 'gorge');
  buildBridge(game);
  // A lookout post on the left cliff, roped to a powder barrel.
  const post = addPart(game, 'block', 'stone', 105, 416, 0);
  const cap = addPart(game, 'beam', 'wood', 130, 384, 0.06);
  bolt(game, post, cap, 115, 394);
  const barrel = addPart(game, 'barrel', 'wood', 215, 417, 0);
  makeRope(game.phys, cap, { x: 190, y: 388 }, barrel, { x: 215, y: 400 });
  const ball = addPart(game, 'ball', 'wood', 1200, 424, 0);
  Body.setVelocity(ball, { x: -1.8, y: 0 });
  placeCart(game, 615, 407, 2.3);
  setMode(game, 'run');
  step(game, 24);
  detonate(game, barrel);
  stepWithEffects(game, 14);
  burstDust(game.fx, game.scene.cart.position.x, 428, 6);
  stepWithEffects(game, 4);
  game.fx.shake = 0;
  builder.mouse = { x: 615, y: 300, down: false };
}

function stageBuild(game, builder) {
  loadScene(game, 'gorge');
  buildBridge(game, 2);
  addPart(game, 'block', 'stone', 58, 416, 0);
  game.mode = 'build';
  game.tool = 'strut';
  game.material = 'wood';
  builder.snap = true;
  builder.angle = Math.atan2(70, 75);
  builder.mouse = { x: 674, y: 467, down: false };
  // Build mode keeps physics paused: the frame shows the untouched pose.
}

function stageCollapse(game, builder) {
  loadScene(game, 'beacon');
  const base = addPart(game, 'block', 'stone', 560, 516, 0);
  const m1 = addPart(game, 'block', 'wood', 566, 468, 0.06);
  const m2 = addPart(game, 'block', 'wood', 582, 420, 0.18);
  const m3 = addPart(game, 'block', 'wood', 604, 372, 0.34);
  bolt(game, base, m1, 563, 492);
  bolt(game, m1, m2, 574, 444);
  const topBeam = addPart(game, 'beam', 'wood', 648, 330, 0.62);
  Body.setVelocity(topBeam, { x: 2.2, y: -0.6 });
  Body.setAngularVelocity(topBeam, 0.1);
  const airborne = addPart(game, 'block', 'wood', 712, 300, 0.9);
  Body.setVelocity(airborne, { x: 3.4, y: -1.6 });
  Body.setAngularVelocity(airborne, 0.14);
  const crate = game.scene.crate;
  Body.setPosition(crate, { x: 820, y: 238 });
  Body.setVelocity(crate, { x: 5.2, y: -2.4 });
  Body.setAngularVelocity(crate, 0.1);
  game.trail = [
    { x: 640, y: 330 }, { x: 695, y: 295 }, { x: 745, y: 265 }, { x: 785, y: 248 },
  ];
  addPart(game, 'barrel', 'wood', 470, 517, 0);
  addPart(game, 'wheel', 'wood', 360, 523, 0);
  addPart(game, 'ball', 'wood', 300, 524, 0);
  setMode(game, 'run');
  step(game, 22);
  burstSplinters(game.fx, 600, 395);
  burstDust(game.fx, 580, 470, 8);
  addLabel(game.fx, 640, 350, 'Joint snapped!', '#ff9d8a');
  stepWithEffects(game, 8);
  game.fx.shake = 0;
  builder.mouse = { x: 820, y: 238, down: false };
}

function stageResult(game, builder) {
  loadScene(game, 'gorge');
  buildBridge(game);
  placeCart(game, 1115, 423, 0.4);
  setMode(game, 'run');
  game.runTime = 47;
  step(game, 6);
  // The win check runs inside updateGame; settle the result directly here,
  // scored from the parts actually standing in the scene.
  const used = partsUsed(game);
  const efficiency = Math.max(0, (14 - used) * 40);
  game.won = true;
  game.result = {
    stars: 3,
    lines: [
      ['Delivery', 1000],
      ['Efficiency (' + used + ' parts, par 14)', efficiency],
      ['Style (airtime & flight)', 86],
      ['Time', '47s'],
    ],
    total: 1000 + efficiency + 86,
  };
  burstConfetti(game.fx, 1115, 360);
  addLabel(game.fx, 1115, 320, 'DELIVERED!', '#8be89b');
  stepWithEffects(game, 10);
  game.fx.shake = 0;
  builder.mouse = { x: 1115, y: 380, down: false };
}

const STAGES = { cover: stageCover, build: stageBuild, collapse: stageCollapse, result: stageResult };

export function stageShot(game, builder, name) {
  const stage = STAGES[name] || STAGES.cover;
  stage(game, builder);
  game.fx.time = 2.4;
}
