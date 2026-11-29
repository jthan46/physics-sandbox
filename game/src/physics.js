// Toppleworks physics: a hand-written impulse-solver engine for boxes and
// circles. SAT narrowphase (box-box uses reference-face clipping so stacks
// rest flat), sequential impulses with friction and restitution, distance
// springs, motorised wheels and radial blasts. No library code.

import { GRAVITY, MASS_SCALE, SOLVER_ITERATIONS, SUBSTEPS } from './config.js';

let nextBodyId = 1;

export function cross(ax, ay, bx, by) {
  return ax * by - ay * bx;
}

export class Body {
  constructor(opts) {
    this.id = nextBodyId++;
    this.kind = opts.kind ?? 'part';
    this.shape = opts.shape; // 'box' | 'circle'
    this.x = opts.x;
    this.y = opts.y;
    this.angle = opts.angle ?? 0;
    this.w = opts.w ?? 0;
    this.h = opts.h ?? 0;
    this.r = opts.r ?? 0;
    this.hw = this.w / 2;
    this.hh = this.h / 2;
    this.vx = opts.vx ?? 0;
    this.vy = opts.vy ?? 0;
    this.va = opts.va ?? 0;
    this.isStatic = opts.isStatic ?? false;
    this.friction = opts.friction ?? 0.5;
    this.restitution = opts.restitution ?? 0.05;
    this.material = opts.material ?? 'wood';
    this.tag = opts.tag ?? null; // challenge marker, e.g. 'star', 'topple'
    this.motor = opts.motor ?? 0; // target angular velocity for motor wheels
    this.isBomb = opts.isBomb ?? false;
    this.fx = 0; // force accumulators, cleared every substep
    this.fy = 0;
    this.asleep = false;
    this.sleepTime = 0;
    this.touching = false; // had any contact last substep
    this.startX = this.x; // where a scene placed it (topple checks read these)
    this.startY = this.y;
    this.startAngle = this.angle;

    const area = this.shape === 'circle' ? Math.PI * this.r * this.r : this.w * this.h;
    const density = opts.density ?? 1;
    this.mass = this.isStatic ? Infinity : Math.max(0.05, (area * density) / MASS_SCALE);
    this.invMass = this.isStatic ? 0 : 1 / this.mass;
    this.inertia =
      this.shape === 'circle'
        ? 0.5 * this.mass * this.r * this.r
        : (this.mass * (this.w * this.w + this.h * this.h)) / 12;
    this.invInertia = this.isStatic ? 0 : 1 / this.inertia;
  }

  get boundingRadius() {
    return this.shape === 'circle' ? this.r : Math.hypot(this.hw, this.hh);
  }

  /** Axis-aligned bounds, used by the broadphase. */
  aabb() {
    if (this.shape === 'circle') {
      return { minX: this.x - this.r, minY: this.y - this.r, maxX: this.x + this.r, maxY: this.y + this.r };
    }
    const c = Math.abs(Math.cos(this.angle));
    const s = Math.abs(Math.sin(this.angle));
    const ex = this.hw * c + this.hh * s;
    const ey = this.hw * s + this.hh * c;
    return { minX: this.x - ex, minY: this.y - ey, maxX: this.x + ex, maxY: this.y + ey };
  }

  localToWorld(lx, ly) {
    const c = Math.cos(this.angle);
    const s = Math.sin(this.angle);
    return { x: this.x + lx * c - ly * s, y: this.y + lx * s + ly * c };
  }

  worldToLocal(wx, wy) {
    const c = Math.cos(-this.angle);
    const s = Math.sin(-this.angle);
    const dx = wx - this.x;
    const dy = wy - this.y;
    return { x: dx * c - dy * s, y: dx * s + dy * c };
  }

  velocityAtPoint(wx, wy) {
    const rx = wx - this.x;
    const ry = wy - this.y;
    return { x: this.vx - this.va * ry, y: this.vy + this.va * rx };
  }

  applyImpulse(ix, iy, wx, wy) {
    if (this.invMass === 0) return;
    this.wake();
    this.vx += ix * this.invMass;
    this.vy += iy * this.invMass;
    const rx = wx - this.x;
    const ry = wy - this.y;
    this.va += this.invInertia * cross(rx, ry, ix, iy);
  }

  wake() {
    this.asleep = false;
    this.sleepTime = 0;
  }
}

export class Spring {
  constructor(a, b, opts = {}) {
    this.a = a; // Body, or null for a fixed world anchor
    this.b = b; // Body, or null for a fixed world anchor
    this.ax = opts.ax ?? 0; // local anchor on a (world point when a is null)
    this.ay = opts.ay ?? 0;
    this.bx = opts.bx ?? 0;
    this.by = opts.by ?? 0;
    const pa = this.pointA();
    const pb = this.pointB();
    this.rest = opts.rest ?? Math.hypot(pb.x - pa.x, pb.y - pa.y);
    this.stiffness = opts.stiffness ?? 60;
    this.damping = opts.damping ?? 4;
  }

  pointA() {
    return this.a ? this.a.localToWorld(this.ax, this.ay) : { x: this.ax, y: this.ay };
  }

  pointB() {
    return this.b ? this.b.localToWorld(this.bx, this.by) : { x: this.bx, y: this.by };
  }
}

// ---------------------------------------------------------------- collisions

function collideCircleCircle(a, b, out) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const rr = a.r + b.r;
  const d2 = dx * dx + dy * dy;
  if (d2 >= rr * rr) return;
  const d = Math.sqrt(d2) || 0.0001;
  const nx = dx / d;
  const ny = dy / d;
  out.push({
    a, b, nx, ny,
    px: a.x + nx * a.r,
    py: a.y + ny * a.r,
    penetration: rr - d,
  });
}

function collideCircleBox(circle, box, flip, out) {
  const local = box.worldToLocal(circle.x, circle.y);
  const cx = Math.max(-box.hw, Math.min(box.hw, local.x));
  const cy = Math.max(-box.hh, Math.min(box.hh, local.y));
  let nlx;
  let nly;
  let px;
  let py;
  let pen;
  if (cx === local.x && cy === local.y) {
    // Circle centre is inside the box: push out through the nearest face.
    const dxFace = box.hw - Math.abs(local.x);
    const dyFace = box.hh - Math.abs(local.y);
    if (dxFace < dyFace) {
      nlx = local.x >= 0 ? 1 : -1;
      nly = 0;
      px = nlx * box.hw;
      py = local.y;
      pen = circle.r + dxFace;
    } else {
      nlx = 0;
      nly = local.y >= 0 ? 1 : -1;
      px = local.x;
      py = nly * box.hh;
      pen = circle.r + dyFace;
    }
  } else {
    const dx = local.x - cx;
    const dy = local.y - cy;
    const d2 = dx * dx + dy * dy;
    if (d2 >= circle.r * circle.r) return;
    const d = Math.sqrt(d2) || 0.0001;
    nlx = dx / d;
    nly = dy / d;
    px = cx;
    py = cy;
    pen = circle.r - d;
  }
  const c = Math.cos(box.angle);
  const s = Math.sin(box.angle);
  let nx = nlx * c - nly * s;
  let ny = nlx * s + nly * c;
  const wp = box.localToWorld(px, py);
  // The geometric normal points from the box toward the circle. Contacts want
  // the normal from a to b: when a is the circle (flip false) that is the
  // opposite direction, when a is the box (flip true) it is this one.
  if (!flip) {
    nx = -nx;
    ny = -ny;
  }
  out.push({ a: flip ? box : circle, b: flip ? circle : box, nx, ny, px: wp.x, py: wp.y, penetration: pen });
}

function clipSegment(points, nx, ny, offset) {
  const out = [];
  const d0 = nx * points[0].x + ny * points[0].y - offset;
  const d1 = nx * points[1].x + ny * points[1].y - offset;
  if (d0 <= 0) out.push(points[0]);
  if (d1 <= 0) out.push(points[1]);
  if (d0 * d1 < 0) {
    const t = d0 / (d0 - d1);
    out.push({
      x: points[0].x + (points[1].x - points[0].x) * t,
      y: points[0].y + (points[1].y - points[0].y) * t,
    });
  }
  return out;
}

function collideBoxBox(a, b, out) {
  const axesOf = (body) => {
    const c = Math.cos(body.angle);
    const s = Math.sin(body.angle);
    return [
      { x: c, y: s },
      { x: -s, y: c },
    ];
  };
  const axesA = axesOf(a);
  const axesB = axesOf(b);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const extent = (body, axes, nx, ny) =>
    body.hw * Math.abs(nx * axes[0].x + ny * axes[0].y) + body.hh * Math.abs(nx * axes[1].x + ny * axes[1].y);

  let bestSep = -Infinity;
  let ref = null;
  let refAxis = null;
  let refIsA = true;
  const candidates = [
    { body: a, axes: axesA, axis: axesA[0], isA: true },
    { body: a, axes: axesA, axis: axesA[1], isA: true },
    { body: b, axes: axesB, axis: axesB[0], isA: false },
    { body: b, axes: axesB, axis: axesB[1], isA: false },
  ];
  for (const cand of candidates) {
    const sep =
      Math.abs(dx * cand.axis.x + dy * cand.axis.y) -
      (extent(a, axesA, cand.axis.x, cand.axis.y) + extent(b, axesB, cand.axis.x, cand.axis.y));
    if (sep > 0) return; // separated on this axis
    if (sep > bestSep) {
      bestSep = sep;
      ref = cand.body;
      refAxis = cand.axis;
      refIsA = cand.isA;
    }
  }
  const inc = refIsA ? b : a;
  // Reference normal points from the reference body toward the incident body.
  let nx = refAxis.x;
  let ny = refAxis.y;
  const toward = refIsA ? { x: dx, y: dy } : { x: -dx, y: -dy };
  if (nx * toward.x + ny * toward.y < 0) {
    nx = -nx;
    ny = -ny;
  }
  const refAxes = refIsA ? axesA : axesB;
  const alongU = Math.abs(nx * refAxes[0].x + ny * refAxes[0].y) > 0.5;
  const faceDepth = alongU ? ref.hw : ref.hh;
  const faceHalf = alongU ? ref.hh : ref.hw;
  const tx = -ny;
  const ty = nx;
  const fcx = ref.x + nx * faceDepth;
  const fcy = ref.y + ny * faceDepth;
  const c1 = { x: fcx - tx * faceHalf, y: fcy - ty * faceHalf };
  const c2 = { x: fcx + tx * faceHalf, y: fcy + ty * faceHalf };

  // Incident face: the face of `inc` most anti-parallel to the normal.
  const incAxes = refIsA ? axesB : axesA;
  const faces = [
    { nx: incAxes[0].x, ny: incAxes[0].y, d: inc.hw, half: inc.hh },
    { nx: -incAxes[0].x, ny: -incAxes[0].y, d: inc.hw, half: inc.hh },
    { nx: incAxes[1].x, ny: incAxes[1].y, d: inc.hh, half: inc.hw },
    { nx: -incAxes[1].x, ny: -incAxes[1].y, d: inc.hh, half: inc.hw },
  ];
  let incFace = faces[0];
  let minDot = Infinity;
  for (const f of faces) {
    const dot = f.nx * nx + f.ny * ny;
    if (dot < minDot) {
      minDot = dot;
      incFace = f;
    }
  }
  const ifcx = inc.x + incFace.nx * incFace.d;
  const ifcy = inc.y + incFace.ny * incFace.d;
  const itx = -incFace.ny;
  const ity = incFace.nx;
  let segment = [
    { x: ifcx - itx * incFace.half, y: ifcy - ity * incFace.half },
    { x: ifcx + itx * incFace.half, y: ifcy + ity * incFace.half },
  ];
  segment = clipSegment(segment, -tx, -ty, -(tx * c1.x + ty * c1.y));
  if (segment.length < 2 && segment.length === 0) return;
  if (segment.length >= 2) {
    segment = clipSegment(segment, tx, ty, tx * c2.x + ty * c2.y);
  }
  for (const p of segment) {
    const sep = (p.x - fcx) * nx + (p.y - fcy) * ny;
    if (sep <= 0) {
      // Store the normal from a to b.
      const flip = !refIsA;
      out.push({
        a, b,
        nx: flip ? -nx : nx,
        ny: flip ? -ny : ny,
        px: p.x,
        py: p.y,
        penetration: -sep,
      });
    }
  }
}

function collide(a, b, out) {
  if (a.shape === 'circle' && b.shape === 'circle') collideCircleCircle(a, b, out);
  else if (a.shape === 'circle' && b.shape === 'box') collideCircleBox(a, b, false, out);
  else if (a.shape === 'box' && b.shape === 'circle') collideCircleBox(b, a, true, out);
  else collideBoxBox(a, b, out);
}

// -------------------------------------------------------------------- solver

const SLOP = 0.6; // px of penetration tolerated before correction pushes back
const WAKE_IMPACT = 55; // approach speed that wakes a sleeping body
const SPRING_FORCE_SCALE = 6; // spring forces are in scene units, not newtons

class Contact {
  constructor(raw) {
    this.a = raw.a;
    this.b = raw.b;
    this.nx = raw.nx;
    this.ny = raw.ny;
    this.px = raw.px;
    this.py = raw.py;
    this.penetration = raw.penetration;
    this.jn = 0;
    this.jt = 0;
    this.rax = this.px - this.a.x;
    this.ray = this.py - this.a.y;
    this.rbx = this.px - this.b.x;
    this.rby = this.py - this.b.y;
    // Effective masses use the REAL inverse masses, never zeroed for sleep:
    // zeroing a sleeping body's share beside a static body leaves a ~1e-9
    // denominator, and if the sleeper is woken mid-solve (a third body hits
    // it) the contact fires a near-infinite impulse and launches it.
    // Sleeping bodies are protected instead by applyImpulseToBodies, which
    // skips them until the wake check stirs them.
    const aInv = this.a.invMass;
    const bInv = this.b.invMass;
    const aInvI = this.a.invInertia;
    const bInvI = this.b.invInertia;
    this.invMassSum = (this.a.asleep ? 0 : aInv) + (this.b.asleep ? 0 : bInv);
    const rnA = cross(this.rax, this.ray, this.nx, this.ny);
    const rnB = cross(this.rbx, this.rby, this.nx, this.ny);
    this.massNormal = 1 / Math.max(1e-9, aInv + bInv + aInvI * rnA * rnA + bInvI * rnB * rnB);
    const tx = -this.ny;
    const ty = this.nx;
    const rtA = cross(this.rax, this.ray, tx, ty);
    const rtB = cross(this.rbx, this.rby, tx, ty);
    this.massTangent = 1 / Math.max(1e-9, aInv + bInv + aInvI * rtA * rtA + bInvI * rtB * rtB);
    this.friction = Math.sqrt(this.a.friction * this.b.friction);
    this.restitution = Math.max(this.a.restitution, this.b.restitution);
    const rvx = this.b.vx - this.b.va * this.rby - (this.a.vx - this.a.va * this.ray);
    const rvy = this.b.vy + this.b.va * this.rbx - (this.a.vy + this.a.va * this.rax);
    this.approachSpeed = -(rvx * this.nx + rvy * this.ny);
    const restBias = this.approachSpeed > 90 ? this.restitution * this.approachSpeed : 0;
    this.velocityBias = Math.max(restBias, 0);
  }

  relativeVelocity() {
    return {
      x: this.b.vx - this.b.va * this.rby - (this.a.vx - this.a.va * this.ray),
      y: this.b.vy + this.b.va * this.rbx - (this.a.vy + this.a.va * this.rax),
    };
  }

  applyImpulseToBodies(ix, iy) {
    const a = this.a;
    const b = this.b;
    if (!a.asleep && a.invMass > 0) {
      a.vx -= ix * a.invMass;
      a.vy -= iy * a.invMass;
      a.va -= a.invInertia * cross(this.rax, this.ray, ix, iy);
    }
    if (!b.asleep && b.invMass > 0) {
      b.vx += ix * b.invMass;
      b.vy += iy * b.invMass;
      b.va += b.invInertia * cross(this.rbx, this.rby, ix, iy);
    }
  }

  solveVelocity() {
    const rv = this.relativeVelocity();
    const velAlongNormal = rv.x * this.nx + rv.y * this.ny;
    let lambda = -(velAlongNormal - this.velocityBias) * this.massNormal;
    const oldJn = this.jn;
    this.jn = Math.max(0, oldJn + lambda);
    lambda = this.jn - oldJn;
    this.applyImpulseToBodies(lambda * this.nx, lambda * this.ny);

    // Friction, clamped by the accumulated normal impulse.
    const rv2 = this.relativeVelocity();
    const tx = -this.ny;
    const ty = this.nx;
    const velAlongTangent = rv2.x * tx + rv2.y * ty;
    let lambdaT = -velAlongTangent * this.massTangent;
    const maxFriction = this.friction * this.jn;
    const oldJt = this.jt;
    this.jt = Math.max(-maxFriction, Math.min(maxFriction, oldJt + lambdaT));
    lambdaT = this.jt - oldJt;
    this.applyImpulseToBodies(lambdaT * tx, lambdaT * ty);
  }

  solvePosition(dt) {
    // Clamped: in a blast-shoved pile, unclamped corrections compound into
    // pops that launch bodies through walls and floors.
    const correction = Math.min(6, Math.max(0, this.penetration - SLOP) * 0.35);
    if (correction === 0 || this.invMassSum === 0) return;
    const aShare = (this.a.asleep ? 0 : this.a.invMass) / this.invMassSum;
    const bShare = (this.b.asleep ? 0 : this.b.invMass) / this.invMassSum;
    this.a.x -= this.nx * correction * aShare;
    this.a.y -= this.ny * correction * aShare;
    this.b.x += this.nx * correction * bShare;
    this.b.y += this.ny * correction * bShare;
    void dt;
  }
}

// --------------------------------------------------------------------- world

export class PhysicsWorld {
  constructor() {
    this.bodies = [];
    this.springs = [];
    this.time = 0;
    this.onImpact = null; // (a, b, approachSpeed) => void
    this.lastImpactAt = new Map();
  }

  addBody(body) {
    this.bodies.push(body);
    return body;
  }

  removeBody(body) {
    const i = this.bodies.indexOf(body);
    if (i >= 0) this.bodies.splice(i, 1);
    this.springs = this.springs.filter((s) => s.a !== body && s.b !== body);
  }

  addSpring(spring) {
    this.springs.push(spring);
    return spring;
  }

  clearDynamics() {
    this.bodies = this.bodies.filter((b) => b.isStatic);
    this.springs = this.springs.filter((s) => (s.a === null || s.a.isStatic) && (s.b === null || s.b.isStatic));
  }

  /** Radial blast: shoves every dynamic body away from (x, y). Returns the hardest hit. */
  explode(x, y, radius, power) {
    let hardest = 0;
    for (const body of this.bodies) {
      if (body.invMass === 0) continue;
      let dx = body.x - x;
      let dy = body.y - y;
      const dist = Math.hypot(dx, dy);
      const reach = radius + body.boundingRadius;
      if (dist >= reach) continue;
      if (dist < 1) {
        dx = 0;
        dy = -1;
      } else {
        dx /= dist;
        dy /= dist;
      }
      dy -= 0.5; // blasts loft things: bases lift out and towers lose support
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;
      // Steep falloff: parts near the blast are ripped away while distant
      // parts barely stir, so a stack shears apart instead of sliding whole.
      const falloff = Math.pow(1 - dist / reach, 1.5);
      const massFactor = 16 / (16 + body.mass * 0.4);
      const dv = power * falloff * massFactor;
      body.wake();
      body.vx += dx * dv;
      body.vy += dy * dv;
      const kick = ((Math.round(body.x * 3 + body.y * 7) % 5) + 5) % 5;
      body.va += (kick - 2) * 1.6 * falloff;
      hardest = Math.max(hardest, dv);
    }
    return hardest;
  }

  step(dt) {
    const sub = dt / SUBSTEPS;
    for (let s = 0; s < SUBSTEPS; s++) this.substep(sub);
    this.time += dt;
  }

  substep(dt) {
    const bodies = this.bodies;

    // Forces: gravity, springs, motor servo, drag.
    for (const body of bodies) {
      body.fx = 0;
      body.fy = 0;
      if (body.invMass === 0 || body.asleep) continue;
      body.vy += GRAVITY * dt;
      if (body.motor !== 0 && body.touching) {
        const accel = 26 * dt;
        body.va += Math.max(-accel, Math.min(accel, body.motor - body.va));
      }
      body.vx *= 0.999;
      body.vy *= 0.9995;
      body.va *= 0.996;
    }
    for (const spring of this.springs) {
      const pa = spring.pointA();
      const pb = spring.pointB();
      let dx = pb.x - pa.x;
      let dy = pb.y - pa.y;
      const len = Math.hypot(dx, dy) || 0.0001;
      dx /= len;
      dy /= len;
      const va = spring.a ? spring.a.velocityAtPoint(pa.x, pa.y) : { x: 0, y: 0 };
      const vb = spring.b ? spring.b.velocityAtPoint(pb.x, pb.y) : { x: 0, y: 0 };
      const relAlong = (vb.x - va.x) * dx + (vb.y - va.y) * dy;
      const force = spring.stiffness * (len - spring.rest) + spring.damping * relAlong;
      if (spring.b && !spring.b.isStatic) {
        spring.b.fx -= dx * force;
        spring.b.fy -= dy * force;
      }
      if (spring.a && !spring.a.isStatic) {
        spring.a.fx += dx * force;
        spring.a.fy += dy * force;
      }
    }
    for (const body of bodies) {
      if (body.invMass === 0 || body.asleep) continue;
      body.vx += body.fx * body.invMass * dt * SPRING_FORCE_SCALE;
      body.vy += body.fy * body.invMass * dt * SPRING_FORCE_SCALE;
    }

    // Broadphase + narrowphase.
    const raw = [];
    const boxes = bodies.map((b) => b.aabb());
    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i];
        const b = bodies[j];
        if (a.invMass === 0 && b.invMass === 0) continue;
        if (a.asleep && b.asleep) continue;
        const A = boxes[i];
        const B = boxes[j];
        if (A.maxX < B.minX || B.maxX < A.minX || A.maxY < B.minY || B.maxY < A.minY) continue;
        collide(a, b, raw);
      }
    }

    // Wake sleeping bodies that are about to be hit hard.
    const contacts = [];
    for (const r of raw) {
      const contact = new Contact(r);
      if ((r.a.asleep || r.b.asleep) && contact.approachSpeed > WAKE_IMPACT) {
        r.a.wake();
        r.b.wake();
      }
      contacts.push(contact);
    }

    // Sleeping bodies keep their last touching state: pairs of sleeping
    // bodies generate no contacts, so clearing them would read as airborne.
    for (const body of bodies) if (!body.asleep) body.touching = false;
    for (const contact of contacts) {
      contact.a.touching = true;
      contact.b.touching = true;
    }

    // Velocity solve.
    for (let iter = 0; iter < SOLVER_ITERATIONS; iter++) {
      for (const contact of contacts) contact.solveVelocity();
    }

    // Integrate positions, with speed clamps so a violent pile-up can never
    // tunnel a body through the floor or a wall in one substep.
    for (const body of bodies) {
      if (body.invMass === 0 || body.asleep) continue;
      const speed = Math.hypot(body.vx, body.vy);
      if (speed > 2800) {
        body.vx = (body.vx / speed) * 2800;
        body.vy = (body.vy / speed) * 2800;
      }
      body.va = Math.max(-32, Math.min(32, body.va));
      body.x += body.vx * dt;
      body.y += body.vy * dt;
      body.angle += body.va * dt;
    }

    // Positional correction with fresh contacts.
    const raw2 = [];
    const boxes2 = bodies.map((b) => b.aabb());
    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i];
        const b = bodies[j];
        if (a.invMass === 0 && b.invMass === 0) continue;
        const A = boxes2[i];
        const B = boxes2[j];
        if (A.maxX < B.minX || B.maxX < A.minX || A.maxY < B.minY || B.maxY < A.minY) continue;
        collide(a, b, raw2);
      }
    }
    for (const r of raw2) new Contact(r).solvePosition(dt);

    // Impact events for sound and dust, throttled per pair.
    if (this.onImpact) {
      for (const contact of contacts) {
        if (contact.approachSpeed < 130) continue;
        const key = contact.a.id < contact.b.id ? `${contact.a.id}:${contact.b.id}` : `${contact.b.id}:${contact.a.id}`;
        const last = this.lastImpactAt.get(key) ?? -1;
        if (this.time - last > 0.09) {
          this.lastImpactAt.set(key, this.time);
          this.onImpact(contact.a, contact.b, contact.approachSpeed, contact.px, contact.py);
        }
      }
    }

    // Sleep bookkeeping.
    for (const body of bodies) {
      if (body.invMass === 0 || body.asleep) continue;
      const speed2 = body.vx * body.vx + body.vy * body.vy;
      if (body.touching && speed2 < 30 * 30 && Math.abs(body.va) < 0.12) {
        body.sleepTime += dt;
        if (body.sleepTime > 0.55) {
          body.asleep = true;
          body.vx = 0;
          body.vy = 0;
          body.va = 0;
        }
      } else {
        body.sleepTime = 0;
      }
    }
  }
}
