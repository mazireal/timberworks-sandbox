// Timberworks constants: world size, materials, part catalogue, tool list.

// The play field is a fixed 1280x600 world; every scene is framed to fit it.
export const WORLD_W = 1280;
export const WORLD_H = 600;
export const STEP_MS = 1000 / 60;
export const GRAVITY_Y = 1.05;

// Materials trade weight against joint strength. A joint's break strain is
// how far (in world units) it may stretch past its rest length before it
// snaps, so wood builds flex and fail early while steel holds.
export const MATERIALS = {
  wood: { label: 'Wood', density: 0.0016, friction: 0.55, breakStrain: 10, color: '#b07a3f', dark: '#7d5226', light: '#cf9a5c' },
  stone: { label: 'Stone', density: 0.0042, friction: 0.8, breakStrain: 15, color: '#8d97a3', dark: '#5f6873', light: '#aab4bf' },
  steel: { label: 'Steel', density: 0.003, friction: 0.35, breakStrain: 26, color: '#5d7d99', dark: '#3d5a74', light: '#84a6c2' },
};
export const MATERIAL_ORDER = ['wood', 'stone', 'steel'];

// Placeable parts. `shape` is rect or circle; w/h or r give the size.
export const PARTS = {
  beam: { label: 'Beam', shape: 'rect', w: 150, h: 16, material: true },
  strut: { label: 'Strut', shape: 'rect', w: 104, h: 12, material: true },
  block: { label: 'Block', shape: 'rect', w: 48, h: 48, material: true },
  wheel: { label: 'Wheel', shape: 'circle', r: 17, motor: true },
  crate: { label: 'Crate', shape: 'rect', w: 42, h: 42, cargo: true },
  barrel: { label: 'Barrel', shape: 'rect', w: 34, h: 46, explosive: true },
  ball: { label: 'Ball', shape: 'circle', r: 16, bouncy: true },
};

// Toolbar order: spawn tools first, then the joining tools, then editing.
export const TOOLS = [
  { id: 'beam', label: 'Beam', key: '1', hint: 'Click to place · wheel rotates' },
  { id: 'strut', label: 'Strut', key: '2', hint: 'Short brace for truss diagonals' },
  { id: 'block', label: 'Block', key: '3', hint: 'Click to place · wheel rotates' },
  { id: 'wheel', label: 'Wheel', key: '4', hint: 'Overlaps bolt on as axles · A/D drives' },
  { id: 'crate', label: 'Crate', key: '5', hint: 'Cargo: deliver it to the goal' },
  { id: 'barrel', label: 'Barrel', key: '6', hint: 'Explodes on hard impact or a click' },
  { id: 'ball', label: 'Ball', key: '7', hint: 'Bouncy weight for levers and drops' },
  { id: 'bolt', label: 'Bolt', key: '8', hint: 'Click two parts to join them' },
  { id: 'rope', label: 'Rope', key: '9', hint: 'Click two points to tie a rope' },
  { id: 'pin', label: 'Pin', key: '0', hint: 'Click a part to anchor it to the world' },
  { id: 'erase', label: 'Erase', key: 'X', hint: 'Click a part or joint to remove it' },
  { id: 'hand', label: 'Hand', key: 'H', hint: 'Drag parts · click a barrel to detonate' },
];

export const SCORE = {
  delivery: 1000,
  efficiencyPerPart: 40,
  airtimePerSecond: 60,
  threeStarTimeSec: 90,
};

export const BARREL = {
  blastRadius: 170,
  blastForce: 0.09,
  impactThreshold: 7.5,
};
