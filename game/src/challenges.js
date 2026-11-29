// The three challenge cards: what to build, how to win, and the check that
// watches the world for the win. Free play is always available beside them.

import { GROUND_Y } from './config.js';
import {
  buildCrateRunScene,
  buildStarDropScene,
  buildToppleScene,
} from './scenes.js';

function angleDelta(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
}

export const CHALLENGES = [
  {
    id: 'star-drop',
    name: 'Star Drop',
    blurb: 'Blast or batter the tower until all three star blocks rest on the ground.',
    build: buildStarDropScene,
    check(sandbox) {
      const stars = sandbox.bodies.filter((b) => b.tag === 'star');
      if (stars.length === 0) return false;
      // Down means at ground level: resting on the ground itself, or on one
      // flat piece of the tower's own rubble lying on the ground.
      return stars.every((b) => b.y + b.hh >= GROUND_Y - 52 && b.touching);
    },
  },
  {
    id: 'crate-run',
    name: 'Crate Run',
    blurb: 'Move the gold crate off its platform and park it inside the green goal zone.',
    build: buildCrateRunScene,
    check(sandbox) {
      const crate = sandbox.bodies.find((b) => b.tag === 'goalCrate');
      const zone = sandbox.goalZone;
      if (!crate || !zone) return false;
      return (
        crate.x >= zone.x - 4 &&
        crate.x <= zone.x + zone.w + 4 &&
        crate.y >= zone.y - 10 &&
        crate.y <= zone.y + zone.h + 10
      );
    },
  },
  {
    id: 'topple-test',
    name: 'Topple Test',
    blurb: 'Tip or drop every tagged part of the domino row and the beam tower.',
    build: buildToppleScene,
    check(sandbox) {
      const parts = sandbox.bodies.filter((b) => b.tag === 'topple');
      if (parts.length === 0) return false;
      return parts.every(
        (b) => angleDelta(b.angle, b.startAngle) > 0.85 || b.y - b.startY > 46,
      );
    },
  },
];

export function challengeById(id) {
  return CHALLENGES.find((c) => c.id === id) ?? null;
}
