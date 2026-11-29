// Toppleworks configuration: world dimensions, physics tuning and the part
// catalogue the toolbar offers. Everything else reads its numbers from here.

export const WORLD_WIDTH = 1280;
export const WORLD_HEIGHT = 800;
export const GROUND_HEIGHT = 84;
export const GROUND_Y = WORLD_HEIGHT - GROUND_HEIGHT; // top surface of the ground

export const GRAVITY = 1500; // px / s^2, downward
export const STEP = 1 / 60; // fixed simulation step the loop feeds the engine
export const SUBSTEPS = 2; // engine substeps per STEP
export const SOLVER_ITERATIONS = 10;

export const MAX_BODIES = 220;

// Part catalogue: one entry per spawnable thing. `make` sizes are in world px.
// density feeds mass = area * density / MASS_SCALE (circles use pi r^2).
export const MASS_SCALE = 100;

export const PARTS = {
  crate: { label: 'Crate', shape: 'box', w: 46, h: 46, density: 1.0, friction: 0.55, restitution: 0.05, material: 'wood' },
  plank: { label: 'Plank', shape: 'box', w: 150, h: 20, density: 0.9, friction: 0.5, restitution: 0.05, material: 'plank' },
  beam: { label: 'Beam', shape: 'box', w: 26, h: 120, density: 1.0, friction: 0.55, restitution: 0.05, material: 'wood' },
  ball: { label: 'Ball', shape: 'circle', r: 24, density: 0.7, friction: 0.35, restitution: 0.55, material: 'rubber' },
  boulder: { label: 'Boulder', shape: 'circle', r: 34, density: 2.4, friction: 0.7, restitution: 0.1, material: 'stone' },
  wheel: { label: 'Wheel', shape: 'circle', r: 27, density: 1.1, friction: 0.95, restitution: 0.15, material: 'wheel', motor: 0 },
  motorwheel: { label: 'Motor wheel', shape: 'circle', r: 27, density: 1.1, friction: 0.95, restitution: 0.15, material: 'wheel', motor: 7.5 },
  star: { label: 'Star block', shape: 'box', w: 44, h: 44, density: 0.9, friction: 0.5, restitution: 0.1, material: 'star' },
  bomb: { label: 'Bomb', shape: 'circle', r: 22, density: 1.3, friction: 0.45, restitution: 0.25, material: 'bomb' },
};

export const BOMB_RADIUS = 235; // blast reach in px
export const BOMB_POWER = 1150; // peak velocity change at the blast centre, px / s

export const COLORS = {
  sky: '#8ec9e8',
  skyLow: '#d8f0fb',
  hillFar: '#9dbf8e',
  hillNear: '#6fae5f',
  ground: '#7a5230',
  groundTop: '#58a34c',
  wood: '#b57e42',
  woodDark: '#8a5a2b',
  plank: '#d9a55e',
  plankDark: '#b07f3c',
  rubber: '#e04b3a',
  stone: '#8d9299',
  stoneDark: '#62676e',
  wheel: '#2e2a26',
  wheelHub: '#c8ccd2',
  motorHub: '#f2b134',
  star: '#f6c945',
  starDark: '#d99a17',
  bomb: '#26262b',
  goal: 'rgba(64, 190, 90, 0.30)',
  goalEdge: '#2f9e4f',
};
