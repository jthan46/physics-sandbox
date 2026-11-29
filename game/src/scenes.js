// Scene builders: the tower-and-car diorama for the cover, the collapsing
// tower for the action shot, the completed challenge for the end shot, and
// the three playable challenge setups. Scenes only place bodies; the loop,
// the tools and the checks live elsewhere.

import { Body } from './physics.js';
import { GROUND_Y } from './config.js';

function addStatic(sandbox, x, y, w, h, material = 'stone') {
  const body = new Body({
    kind: 'scenery',
    shape: 'box',
    x, y, w, h,
    isStatic: true,
    friction: 0.6,
    restitution: 0,
    material,
  });
  sandbox.physics.addBody(body);
  return body;
}

/** A crate-and-plank tower with three star blocks riding on top. Its base is
 *  two crates with a gap between them — a bomb rolled into the notch and set
 *  off blows the base apart and the whole tower comes down. */
export function buildTower(sandbox, tagStars = false) {
  const cx = 330;
  const tag = tagStars ? 'star' : null;
  // Layer 1: two crates with a bomb-sized gap between them.
  for (const dx of [-75, 75]) sandbox.spawn('crate', cx + dx, GROUND_Y - 23);
  sandbox.spawn('plank', cx, GROUND_Y - 56);
  // Layer 2: two crates on the plank.
  for (const dx of [-38, 38]) sandbox.spawn('crate', cx + dx, GROUND_Y - 89);
  sandbox.spawn('plank', cx, GROUND_Y - 122);
  // Layer 3: one crate, then the stars.
  sandbox.spawn('crate', cx, GROUND_Y - 155);
  sandbox.spawn('star', cx - 55, GROUND_Y - 154, { tag });
  sandbox.spawn('star', cx + 55, GROUND_Y - 154, { tag });
  sandbox.spawn('star', cx, GROUND_Y - 200, { tag });
}

/** A little plank-chassis car on motor wheels, with spring suspension. */
export function buildCar(sandbox, cx = 880) {
  const wheelY = GROUND_Y - 27;
  const chassis = sandbox.spawnBox('chassis', cx, wheelY - 36, 176, 18, { material: 'plank', density: 0.8 });
  const wheelL = sandbox.spawn('motorwheel', cx - 62, wheelY);
  const wheelR = sandbox.spawn('motorwheel', cx + 62, wheelY);
  sandbox.spawn('crate', cx - 20, wheelY - 68);
  const ball = sandbox.spawn('ball', cx + 42, wheelY - 66);
  if (ball) ball.r = 18;
  if (chassis && wheelL) {
    sandbox.linkSpring(chassis, wheelL, { ax: -62, ay: 4, bx: 0, by: 0, stiffness: 110, damping: 7 });
  }
  if (chassis && wheelR) {
    sandbox.linkSpring(chassis, wheelR, { ax: 62, ay: 4, bx: 0, by: 0, stiffness: 110, damping: 7 });
  }
  return { chassis, wheelL, wheelR };
}

/** A boulder hanging from a crane beam on a spring: the sandbox toy. */
export function buildCrane(sandbox, cx = 660) {
  addStatic(sandbox, cx, 96, 300, 16, 'plank');
  addStatic(sandbox, cx - 142, 96 + 60, 16, 140, 'plank');
  const boulder = sandbox.spawn('boulder', cx + 60, 250);
  if (boulder) sandbox.anchorSpring(boulder, cx + 60, 104, { stiffness: 130, damping: 5 });
  return boulder;
}

/** Cover scene: tower and car in build mode, crane load hanging, spare balls. */
export function buildStartScene(sandbox) {
  sandbox.clear();
  buildTower(sandbox, false);
  buildCar(sandbox, 880);
  buildCrane(sandbox, 640);
  sandbox.spawn('bomb', 330, GROUND_Y - 22);
  sandbox.spawn('ball', 1090, GROUND_Y - 24);
  sandbox.spawn('ball', 1140, GROUND_Y - 24);
  sandbox.spawn('ball', 1115, GROUND_Y - 66);
}

/** Action scene: the same diorama, live, with a bomb at the tower's base. */
export function buildPlayScene(sandbox) {
  sandbox.clear();
  buildTower(sandbox, false);
  buildCar(sandbox, 900);
  const bomb = sandbox.spawn('bomb', 330, GROUND_Y - 22);
  const flyer = sandbox.spawn('ball', 120, 210);
  if (flyer) {
    flyer.vx = 260;
    flyer.vy = 40;
  }
  sandbox.spawn('boulder', 1120, GROUND_Y - 34);
  return { bomb };
}

/** End scene: Star Drop already won — tower rubble down, stars on the ground. */
export function buildEndScene(sandbox) {
  sandbox.clear();
  buildStarTower(sandbox);
  const bomb = sandbox.spawn('bomb', 388, GROUND_Y - 22);
  if (bomb) sandbox.detonate(bomb);
  // Pre-roll the simulation so the rubble settles where physics takes it.
  for (let i = 0; i < 300; i++) sandbox.step(1 / 60);
  // Any star still aloft gets set down by hand so the result reads clearly.
  let slot = 0;
  for (const body of sandbox.bodies) {
    if (body.tag !== 'star') continue;
    const resting = body.y + body.hh >= GROUND_Y - 4;
    if (!resting) {
      body.x = 250 + slot * 70;
      body.y = GROUND_Y - body.hh - 1;
      body.angle = 0;
      body.vx = 0;
      body.vy = 0;
      body.va = 0;
      body.wake();
      slot++;
    }
  }
  for (let i = 0; i < 40; i++) sandbox.step(1 / 60);
}

/** The Star Drop tower: a single-crate column with a plank cap. Blast its
 *  base or batter it and the column falls flat, so the stars come all the
 *  way down instead of landing on a standing table of rubble. */
export function buildStarTower(sandbox) {
  const cx = 330;
  for (let i = 0; i < 4; i++) sandbox.spawn('crate', cx, GROUND_Y - 23 - i * 46);
  sandbox.spawn('plank', cx, GROUND_Y - 194);
  sandbox.spawn('crate', cx, GROUND_Y - 227);
  sandbox.spawn('star', cx - 48, GROUND_Y - 226, { tag: 'star' });
  sandbox.spawn('star', cx + 48, GROUND_Y - 226, { tag: 'star' });
  sandbox.spawn('star', cx, GROUND_Y - 272, { tag: 'star' });
}

/** Star Drop: the column tower, its stars tagged, and a bomb at its base. */
export function buildStarDropScene(sandbox) {
  sandbox.clear();
  buildStarTower(sandbox);
  sandbox.spawn('bomb', 388, GROUND_Y - 22);
  sandbox.spawn('boulder', 1080, GROUND_Y - 34);
  sandbox.spawn('ball', 1120, GROUND_Y - 24);
}

/** Crate Run: a tagged crate on a high platform, a goal zone across the yard. */
export function buildCrateRunScene(sandbox) {
  sandbox.clear();
  // Platform: two beam legs and a plank deck.
  sandbox.spawn('beam', 150, GROUND_Y - 60);
  sandbox.spawn('beam', 260, GROUND_Y - 60);
  sandbox.spawnBox('deck', 205, GROUND_Y - 130, 240, 18, { material: 'plank' });
  const crate = sandbox.spawn('crate', 205, GROUND_Y - 162, { tag: 'goalCrate' });
  if (crate) crate.material = 'star'; // gold paint so the goal crate stands out
  // A motor wheel waits on the deck: build a little car around the crate.
  sandbox.spawn('motorwheel', 292, GROUND_Y - 166);
  // A stub ramp mid-yard and spare parts to build with, none overlapping.
  const ramp = sandbox.spawn('plank', 620, GROUND_Y - 38);
  if (ramp) ramp.angle = -0.32;
  sandbox.spawn('plank', 450, GROUND_Y - 10);
  sandbox.spawn('wheel', 330, GROUND_Y - 27);
  sandbox.spawn('crate', 60, GROUND_Y - 23);
  sandbox.goalZone = { x: 1000, y: GROUND_Y - 66, w: 190, h: 66 };
}

/** Topple Test: a domino row and a beam tower, every part tagged. */
export function buildToppleScene(sandbox) {
  sandbox.clear();
  for (let i = 0; i < 5; i++) {
    sandbox.spawn('beam', 260 + i * 74, GROUND_Y - 60, { tag: 'topple' });
  }
  sandbox.spawn('beam', 760, GROUND_Y - 60, { tag: 'topple' });
  sandbox.spawn('beam', 880, GROUND_Y - 60, { tag: 'topple' });
  sandbox.spawn('plank', 820, GROUND_Y - 130, { tag: 'topple' });
  sandbox.spawn('crate', 820, GROUND_Y - 163, { tag: 'topple' });
  sandbox.spawn('ball', 130, GROUND_Y - 24);
  sandbox.spawn('boulder', 1080, GROUND_Y - 34);
  sandbox.spawn('bomb', 672, GROUND_Y - 22);
}
