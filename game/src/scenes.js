// Scenes: the three challenges and the free yard. Each scene builds its
// terrain, places its starting props, and states its goal and par.

import { makeStaticRect, makePart, makeBolt } from './physics.js';
import { WORLD_W, WORLD_H } from './config.js';

const { Composite } = window.Matter;

export const SCENE_ORDER = ['gorge', 'beacon', 'basket', 'yard'];

export const SCENES = {
  gorge: {
    title: 'Gorge Crossing',
    objective: 'Bridge the gorge and drive the crate cart to the flag.',
    par: 14,
    goal: { type: 'flag', x: 1140 },
  },
  beacon: {
    title: 'Beacon Tower',
    objective: 'Raise the crate into the beacon ring and hold it there for 3 seconds.',
    par: 12,
    goal: { type: 'beacon', x: 980, y: 170, r: 52, holdSec: 3 },
  },
  basket: {
    title: 'Catapult Post',
    objective: 'Fling the crate into the basket — levers, drops and barrels all count.',
    par: 10,
    goal: { type: 'basket', x: 1060, y: 470, w: 150, h: 90 },
  },
  yard: {
    title: 'Free Yard',
    objective: 'Free building: towers, vehicles, catapults — no par, pure sandbox.',
    par: 0,
    goal: { type: 'none' },
  },
};

function add(phys, body) {
  Composite.add(phys.world, body);
  return body;
}

function buildGorge(phys) {
  // Two cliffs with a 560-wide gorge between them and water far below.
  add(phys, makeStaticRect(170, 520, 340, 160, 0, 'cliff'));
  add(phys, makeStaticRect(1110, 520, 340, 160, 0, 'cliff'));
  add(phys, makeStaticRect(640, 640, WORLD_W, 80, 0, 'riverbed'));
  add(phys, makeStaticRect(-30, 300, 60, WORLD_H, 0, 'wall'));
  add(phys, makeStaticRect(WORLD_W + 30, 300, 60, WORLD_H, 0, 'wall'));
  // The delivery cart: chassis, two motor wheels, one crate aboard.
  // Wheels rest on the cliff top (y=440), so their centres sit at y=423.
  const chassis = add(phys, makePart('beam', 'wood', 170, 403, 0));
  chassis.plugin.timber.kind = 'chassis';
  chassis.plugin.timber.w = 110;
  chassis.plugin.timber.h = 16;
  const w1 = add(phys, makePart('wheel', 'wood', 132, 423, 0));
  const w2 = add(phys, makePart('wheel', 'wood', 208, 423, 0));
  makeBolt(phys, chassis, w1, { x: 132, y: 423 });
  makeBolt(phys, chassis, w2, { x: 208, y: 423 });
  const crate = add(phys, makePart('crate', 'wood', 170, 373, 0));
  crate.plugin.timber.placed = false;
  chassis.plugin.timber.placed = false;
  w1.plugin.timber.placed = false;
  w2.plugin.timber.placed = false;
  return { cart: chassis, crate, wheels: [w1, w2] };
}

function buildBeacon(phys) {
  add(phys, makeStaticRect(640, 570, WORLD_W, 60, 0, 'ground'));
  add(phys, makeStaticRect(180, 520, 200, 40, 0, 'step'));
  add(phys, makeStaticRect(-30, 300, 60, WORLD_H, 0, 'wall'));
  add(phys, makeStaticRect(WORLD_W + 30, 300, 60, WORLD_H, 0, 'wall'));
  const crate = add(phys, makePart('crate', 'wood', 180, 478, 0));
  crate.plugin.timber.placed = false;
  return { crate, wheels: [] };
}

function buildBasket(phys) {
  add(phys, makeStaticRect(640, 570, WORLD_W, 60, 0, 'ground'));
  add(phys, makeStaticRect(300, 540, 260, 20, 0, 'step'));
  // Basket: two posts and a floor the crate must settle inside.
  add(phys, makeStaticRect(990, 505, 14, 90, 0, 'basket'));
  add(phys, makeStaticRect(1130, 505, 14, 90, 0, 'basket'));
  add(phys, makeStaticRect(1060, 552, 154, 14, 0, 'basket'));
  add(phys, makeStaticRect(-30, 300, 60, WORLD_H, 0, 'wall'));
  add(phys, makeStaticRect(WORLD_W + 30, 300, 60, WORLD_H, 0, 'wall'));
  const crate = add(phys, makePart('crate', 'wood', 300, 508, 0));
  crate.plugin.timber.placed = false;
  const barrel = add(phys, makePart('barrel', 'wood', 430, 517, 0));
  barrel.plugin.timber.placed = false;
  return { crate, wheels: [] };
}

function buildYard(phys) {
  add(phys, makeStaticRect(640, 570, WORLD_W, 60, 0, 'ground'));
  add(phys, makeStaticRect(880, 500, 300, 18, -0.32, 'ramp'));
  add(phys, makeStaticRect(240, 520, 220, 20, 0, 'step'));
  add(phys, makeStaticRect(240, 470, 140, 16, 0, 'step'));
  add(phys, makeStaticRect(-30, 300, 60, WORLD_H, 0, 'wall'));
  add(phys, makeStaticRect(WORLD_W + 30, 300, 60, WORLD_H, 0, 'wall'));
  const crate = add(phys, makePart('crate', 'wood', 240, 430, 0));
  crate.plugin.timber.placed = false;
  return { crate, wheels: [] };
}

const BUILDERS = { gorge: buildGorge, beacon: buildBeacon, basket: buildBasket, yard: buildYard };

// Builds a scene into a fresh physics world and returns its live props.
export function buildScene(phys, sceneId) {
  const props = BUILDERS[sceneId](phys);
  return { def: SCENES[sceneId], ...props };
}
