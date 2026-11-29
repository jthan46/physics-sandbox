// The sandbox: owns the physics world, the static stage (ground and walls),
// the part-spawning catalogue and bomb blasts. Scenes and tools talk to this,
// never to the engine directly.

import { Body, PhysicsWorld, Spring } from './physics.js';
import {
  BOMB_POWER,
  BOMB_RADIUS,
  GROUND_Y,
  MAX_BODIES,
  PARTS,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './config.js';

export class Sandbox {
  constructor() {
    this.physics = new PhysicsWorld();
    this.goalZone = null; // {x, y, w, h} set by the Crate Run challenge
    this.buildStage();
  }

  buildStage() {
    const ground = new Body({
      kind: 'ground',
      shape: 'box',
      x: WORLD_WIDTH / 2,
      y: GROUND_Y + 42,
      w: WORLD_WIDTH + 400,
      h: 84,
      isStatic: true,
      friction: 0.85,
      restitution: 0,
      material: 'ground',
    });
    this.physics.addBody(ground);
    const wallOpts = { shape: 'box', isStatic: true, friction: 0.2, restitution: 0.1, material: 'ground' };
    this.physics.addBody(new Body({ ...wallOpts, kind: 'wall', x: -30, y: WORLD_HEIGHT / 2, w: 60, h: WORLD_HEIGHT * 2 }));
    this.physics.addBody(new Body({ ...wallOpts, kind: 'wall', x: WORLD_WIDTH + 30, y: WORLD_HEIGHT / 2, w: 60, h: WORLD_HEIGHT * 2 }));
  }

  get bodies() {
    return this.physics.bodies;
  }

  get time() {
    return this.physics.time;
  }

  dynamicCount() {
    return this.bodies.filter((b) => !b.isStatic).length;
  }

  /** Spawn a catalogue part. Returns the body, or null when the world is full. */
  spawn(kind, x, y, opts = {}) {
    if (this.dynamicCount() >= MAX_BODIES) return null;
    const spec = PARTS[kind];
    if (!spec) throw new Error(`unknown part: ${kind}`);
    const body = new Body({
      kind,
      shape: spec.shape,
      x,
      y,
      w: spec.w,
      h: spec.h,
      r: spec.r,
      density: spec.density,
      friction: spec.friction,
      restitution: spec.restitution,
      material: spec.material,
      motor: spec.motor ?? 0,
      isBomb: kind === 'bomb',
      angle: opts.angle ?? 0,
      tag: opts.tag ?? null,
    });
    if (opts.tag) body.tag = opts.tag;
    this.physics.addBody(body);
    return body;
  }

  /** Spawn a plain box with custom size (scene structures, the car chassis). */
  spawnBox(kind, x, y, w, h, opts = {}) {
    if (this.dynamicCount() >= MAX_BODIES) return null;
    const body = new Body({
      kind,
      shape: 'box',
      x, y, w, h,
      density: opts.density ?? 1,
      friction: opts.friction ?? 0.55,
      restitution: opts.restitution ?? 0.05,
      material: opts.material ?? 'wood',
      angle: opts.angle ?? 0,
      tag: opts.tag ?? null,
    });
    this.physics.addBody(body);
    return body;
  }

  linkSpring(a, b, opts = {}) {
    const spring = new Spring(a, b, opts);
    this.physics.addSpring(spring);
    return spring;
  }

  /** Anchor a body to a fixed world point with a spring (hanging loads). */
  anchorSpring(body, wx, wy, opts = {}) {
    const spring = new Spring(null, body, { ax: wx, ay: wy, ...opts });
    this.physics.addSpring(spring);
    return spring;
  }

  remove(body) {
    this.physics.removeBody(body);
  }

  /** Detonate one bomb body: blast, then the bomb is spent and removed. */
  detonate(bomb) {
    if (!bomb || !bomb.isBomb) return 0;
    const power = this.physics.explode(bomb.x, bomb.y, BOMB_RADIUS, BOMB_POWER);
    this.physics.removeBody(bomb);
    return power;
  }

  /** Remove every dynamic body and spring; the stage stays. */
  clear() {
    this.physics.clearDynamics();
    this.goalZone = null;
  }

  /** Topmost dynamic body whose shape contains the point, or null. */
  bodyAt(x, y) {
    for (let i = this.bodies.length - 1; i >= 0; i--) {
      const body = this.bodies[i];
      if (body.isStatic) continue;
      const local = body.worldToLocal(x, y);
      if (body.shape === 'circle') {
        if (Math.hypot(local.x, local.y) <= body.r) return body;
      } else if (Math.abs(local.x) <= body.hw && Math.abs(local.y) <= body.hh) {
        return body;
      }
    }
    return null;
  }

  step(dt) {
    this.physics.step(dt);
    // Sweep up anything that somehow escaped the stage.
    for (const body of [...this.bodies]) {
      if (!body.isStatic && (body.y > WORLD_HEIGHT + 600 || body.x < -600 || body.x > WORLD_WIDTH + 600)) {
        this.physics.removeBody(body);
      }
    }
  }
}
