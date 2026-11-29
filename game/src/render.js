// Canvas rendering: the yard, the parts with their materials, springs, the
// goal zone, dust and blast particles, and the spawn ghost. Pure drawing —
// all state lives in the sandbox and the view object main.js passes in.

import { COLORS, GROUND_Y, WORLD_HEIGHT, WORLD_WIDTH } from './config.js';

export class Particles {
  constructor() {
    this.items = [];
  }

  burst(x, y, count, color, speed = 260, life = 0.7, size = 4) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.7);
      this.items.push({
        x, y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v - 80,
        life: life * (0.5 + Math.random() * 0.8),
        age: 0,
        color,
        size: size * (0.6 + Math.random() * 0.8),
      });
    }
  }

  dust(x, y, strength) {
    const count = Math.min(10, 2 + Math.floor(strength / 60));
    this.burst(x, y, count, 'rgba(196, 178, 150, 0.8)', 90, 0.55, 5);
  }

  confetti(x, y) {
    const colors = ['#f6c945', '#e04b3a', '#3f9be0', '#58a34c', '#b678e0'];
    for (let i = 0; i < 90; i++) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.6;
      const v = 320 + Math.random() * 380;
      this.items.push({
        x: x + (Math.random() - 0.5) * 300,
        y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v,
        life: 1.4 + Math.random() * 0.8,
        age: 0,
        color: colors[i % colors.length],
        size: 5 + Math.random() * 4,
      });
    }
  }

  update(dt) {
    for (const p of this.items) {
      p.age += dt;
      p.vy += 620 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.items = this.items.filter((p) => p.age < p.life && p.y < WORLD_HEIGHT + 20);
  }

  draw(ctx) {
    for (const p of this.items) {
      const fade = 1 - p.age / p.life;
      ctx.globalAlpha = Math.max(0, fade);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }
}

function drawStar(ctx, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? r : r * 0.48;
    const x = Math.cos(angle) * rad;
    const y = Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

function drawBody(ctx, body, time) {
  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.rotate(body.angle);
  if (body.asleep) ctx.globalAlpha = 0.92;

  if (body.shape === 'circle') {
    const r = body.r;
    if (body.material === 'wheel') {
      ctx.fillStyle = COLORS.wheel;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#17140f';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = body.motor !== 0 ? COLORS.motorHub : COLORS.wheelHub;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.38, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(20, 18, 14, 0.65)';
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        ctx.fillRect(Math.cos(a) * r * 0.62 - 2.5, Math.sin(a) * r * 0.62 - 2.5, 5, 5);
      }
    } else if (body.material === 'bomb') {
      ctx.fillStyle = COLORS.bomb;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.arc(-r * 0.32, -r * 0.36, r * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#57575f';
      ctx.fillRect(-4, -r - 7, 8, 8);
      const spark = 2.5 + Math.sin(time * 22 + body.id) * 1.4;
      ctx.fillStyle = '#ffb02e';
      ctx.beginPath();
      ctx.arc(0, -r - 11, spark, 0, Math.PI * 2);
      ctx.fill();
    } else if (body.material === 'stone') {
      ctx.fillStyle = COLORS.stone;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = COLORS.stoneDark;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.arc(-r * 0.3, -r * 0.34, r * 0.34, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Rubber ball.
      ctx.fillStyle = COLORS.rubber;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#b03324';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.66, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.beginPath();
      ctx.arc(-r * 0.34, -r * 0.38, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    const { hw, hh } = body;
    if (body.material === 'ground') {
      ctx.fillStyle = COLORS.ground;
      ctx.fillRect(-hw, -hh, body.w, body.h);
      ctx.fillStyle = COLORS.groundTop;
      ctx.fillRect(-hw, -hh, body.w, 12);
    } else if (body.material === 'star') {
      ctx.fillStyle = COLORS.star;
      ctx.strokeStyle = COLORS.starDark;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-hw, -hh, body.w, body.h, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff3c4';
      drawStar(ctx, Math.min(hw, hh) * 0.58);
    } else {
      const base = body.material === 'plank' ? COLORS.plank : COLORS.wood;
      const edge = body.material === 'plank' ? COLORS.plankDark : COLORS.woodDark;
      ctx.fillStyle = base;
      ctx.fillRect(-hw, -hh, body.w, body.h);
      ctx.strokeStyle = edge;
      ctx.lineWidth = 3;
      ctx.strokeRect(-hw + 1.5, -hh + 1.5, body.w - 3, body.h - 3);
      ctx.strokeStyle = 'rgba(120, 74, 28, 0.5)';
      ctx.lineWidth = 1.5;
      if (body.w >= body.h * 1.6) {
        ctx.beginPath();
        ctx.moveTo(-hw + 6, 0);
        ctx.lineTo(hw - 6, 0);
        ctx.stroke();
      } else if (body.h >= body.w * 1.6) {
        ctx.beginPath();
        ctx.moveTo(0, -hh + 6);
        ctx.lineTo(0, hh - 6);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(-hw + 4, -hh + 4);
        ctx.lineTo(hw - 4, hh - 4);
        ctx.moveTo(hw - 4, -hh + 4);
        ctx.lineTo(-hw + 4, hh - 4);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

function drawSpring(ctx, spring) {
  const a = spring.pointA();
  const b = spring.pointB();
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const px = -uy;
  const py = ux;
  const coils = Math.max(4, Math.floor(len / 16));
  ctx.strokeStyle = '#3c4652';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  for (let i = 1; i < coils; i++) {
    const t = i / coils;
    const off = i % 2 === 0 ? 0 : 8;
    ctx.lineTo(a.x + dx * t + px * off, a.y + dy * t + py * off);
  }
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.fillStyle = '#22282f';
  ctx.beginPath();
  ctx.arc(a.x, a.y, 4, 0, Math.PI * 2);
  ctx.arc(b.x, b.y, 4, 0, Math.PI * 2);
  ctx.fill();
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.scale = 1;
    this.offsetX = 0;
    this.offsetY = 0;
  }

  /** Fit the world into the canvas; returns the CSS-pixel size used. */
  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    this.canvas.width = Math.max(1, Math.round(w * dpr));
    this.canvas.height = Math.max(1, Math.round(h * dpr));
    this.scale = Math.min(w / WORLD_WIDTH, h / WORLD_HEIGHT);
    this.offsetX = (w - WORLD_WIDTH * this.scale) / 2;
    this.offsetY = (h - WORLD_HEIGHT * this.scale) / 2;
    this.dpr = dpr;
  }

  toWorld(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left - this.offsetX) / this.scale,
      y: (clientY - rect.top - this.offsetY) / this.scale,
    };
  }

  draw(sandbox, view) {
    const { ctx } = this;
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    // Sky.
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, COLORS.sky);
    sky.addColorStop(1, COLORS.skyLow);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    ctx.translate(this.offsetX, this.offsetY);
    ctx.scale(this.scale, this.scale);

    // Distant hills.
    ctx.fillStyle = COLORS.hillFar;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    for (let x = 0; x <= WORLD_WIDTH; x += 160) {
      ctx.lineTo(x + 80, GROUND_Y - 120 - Math.sin(x * 0.011) * 46);
      ctx.lineTo(x + 160, GROUND_Y);
    }
    ctx.fill();
    ctx.fillStyle = COLORS.hillNear;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    for (let x = 0; x <= WORLD_WIDTH; x += 200) {
      ctx.lineTo(x + 100, GROUND_Y - 54 - Math.cos(x * 0.017) * 26);
      ctx.lineTo(x + 200, GROUND_Y);
    }
    ctx.fill();

    // Goal zone, under everything else in the yard.
    if (sandbox.goalZone) {
      const z = sandbox.goalZone;
      ctx.fillStyle = COLORS.goal;
      ctx.fillRect(z.x, z.y, z.w, z.h);
      ctx.strokeStyle = COLORS.goalEdge;
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 7]);
      ctx.strokeRect(z.x, z.y, z.w, z.h);
      ctx.setLineDash([]);
      ctx.fillStyle = COLORS.goalEdge;
      ctx.font = 'bold 17px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('GOAL', z.x + z.w / 2, z.y - 8);
    }

    for (const spring of sandbox.physics.springs) drawSpring(ctx, spring);
    for (const body of sandbox.bodies) drawBody(ctx, body, view.time);

    // Selection ring.
    if (view.selected) {
      const b = view.selected;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.boundingRadius + 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Spawn ghost.
    if (view.ghost) {
      ctx.save();
      ctx.globalAlpha = 0.45;
      ctx.translate(view.ghost.x, view.ghost.y);
      ctx.rotate(view.ghost.angle);
      ctx.fillStyle = '#ffffff';
      if (view.ghost.shape === 'circle') {
        ctx.beginPath();
        ctx.arc(0, 0, view.ghost.r, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(-view.ghost.w / 2, -view.ghost.h / 2, view.ghost.w, view.ghost.h);
      }
      ctx.restore();
    }

    view.particles.draw(ctx);

    // Build-mode veil: a soft grid while paused so placing feels precise.
    if (view.paused) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x <= WORLD_WIDTH; x += 40) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, GROUND_Y);
      }
      for (let y = 0; y <= GROUND_Y; y += 40) {
        ctx.moveTo(0, y);
        ctx.lineTo(WORLD_WIDTH, y);
      }
      ctx.stroke();
    }
  }
}
