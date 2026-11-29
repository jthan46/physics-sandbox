// Pointer and keyboard control: spawn tools, dragging, spring linking,
// erasing, detonating. The controller owns the current tool and selection;
// main.js reads them for the loop and the renderer reads them for the ghost.

import { PARTS } from './config.js';

const ROTATE_STEP = Math.PI / 12;

export class PointerController {
  constructor(canvas, renderer, sandbox, hooks) {
    this.canvas = canvas;
    this.renderer = renderer;
    this.sandbox = sandbox;
    this.hooks = hooks;
    this.tool = 'move';
    this.pointer = { x: 0, y: 0, inside: false };
    this.ghostAngle = 0;
    this.selected = null;
    this.drag = null; // { body, localX, localY }
    this.springFirst = null;

    canvas.addEventListener('pointermove', (e) => this.onMove(e));
    canvas.addEventListener('pointerdown', (e) => this.onDown(e));
    window.addEventListener('pointerup', () => this.onUp());
    canvas.addEventListener('pointerleave', () => {
      this.pointer.inside = false;
    });
    canvas.addEventListener('wheel', (e) => this.onWheel(e), { passive: false });
    canvas.addEventListener('dblclick', (e) => this.onDoubleClick(e));
    window.addEventListener('keydown', (e) => this.onKey(e));
  }

  setTool(tool) {
    this.tool = tool;
    this.springFirst = null;
    if (tool !== 'move') this.selected = null;
  }

  get ghost() {
    if (!this.pointer.inside || this.tool === 'move' || this.tool === 'spring' || this.tool === 'erase') {
      return null;
    }
    const spec = PARTS[this.tool];
    if (!spec) return null;
    return {
      x: this.pointer.x,
      y: this.pointer.y,
      angle: this.ghostAngle,
      shape: spec.shape,
      w: spec.w ?? 0,
      h: spec.h ?? 0,
      r: spec.r ?? 0,
    };
  }

  onMove(e) {
    const p = this.renderer.toWorld(e.clientX, e.clientY);
    this.pointer.x = p.x;
    this.pointer.y = p.y;
    this.pointer.inside = true;
  }

  onDown(e) {
    if (e.button !== 0) return;
    this.hooks.userGesture();
    this.onMove(e);
    const { x, y } = this.pointer;

    if (this.tool === 'erase') {
      const body = this.sandbox.bodyAt(x, y);
      if (body) {
        if (this.selected === body) this.selected = null;
        this.sandbox.remove(body);
        this.hooks.changed();
      }
      return;
    }

    if (this.tool === 'spring') {
      const body = this.sandbox.bodyAt(x, y);
      if (!body) {
        this.springFirst = null;
        return;
      }
      if (!this.springFirst) {
        this.springFirst = body;
        this.selected = body;
      } else if (this.springFirst !== body) {
        this.sandbox.linkSpring(this.springFirst, body, {});
        this.springFirst = null;
        this.selected = null;
        this.hooks.changed();
      }
      return;
    }

    if (this.tool !== 'move') {
      const body = this.sandbox.spawn(this.tool, x, y, { angle: this.ghostAngle });
      if (body) {
        this.selected = body;
        this.hooks.spawned(body);
        this.hooks.changed();
      }
      return;
    }

    // Move tool: grab a body, or clear the selection on empty space.
    const body = this.sandbox.bodyAt(x, y);
    if (body) {
      const local = body.worldToLocal(x, y);
      this.drag = { body, localX: local.x, localY: local.y };
      this.selected = body;
      body.wake();
    } else {
      this.selected = null;
    }
  }

  onUp() {
    if (this.drag) {
      this.drag.body.vx *= 0.4;
      this.drag.body.vy *= 0.4;
      this.drag = null;
    }
  }

  onWheel(e) {
    e.preventDefault();
    const dir = e.deltaY > 0 ? 1 : -1;
    if (this.tool !== 'move' && PARTS[this.tool]) {
      this.ghostAngle += dir * ROTATE_STEP;
    } else if (this.selected) {
      this.selected.angle += dir * ROTATE_STEP;
      this.selected.wake();
      this.hooks.changed();
    }
  }

  onDoubleClick(e) {
    this.onMove(e);
    const body = this.sandbox.bodyAt(this.pointer.x, this.pointer.y);
    if (body && body.isBomb) this.hooks.detonate(body);
  }

  onKey(e) {
    if (e.code === 'Space') {
      e.preventDefault();
      this.hooks.togglePause();
    } else if (e.code === 'KeyC') {
      this.hooks.clearAll();
    } else if (e.code === 'KeyQ' || e.code === 'KeyE') {
      const dir = e.code === 'KeyQ' ? -1 : 1;
      if (this.selected) {
        this.selected.angle += dir * ROTATE_STEP;
        this.selected.wake();
        this.hooks.changed();
      } else {
        this.ghostAngle += dir * ROTATE_STEP;
      }
    } else if ((e.code === 'Delete' || e.code === 'Backspace') && this.selected) {
      this.sandbox.remove(this.selected);
      this.selected = null;
      this.hooks.changed();
    } else if (e.code === 'KeyX') {
      const body = this.sandbox.bodyAt(this.pointer.x, this.pointer.y);
      if (body && body.isBomb) this.hooks.detonate(body);
    }
  }

  /** Called once per frame by the loop: move the dragged body to the pointer. */
  applyDrag(paused) {
    if (!this.drag) return;
    const body = this.drag.body;
    if (!this.sandbox.bodies.includes(body)) {
      this.drag = null;
      return;
    }
    const anchor = body.localToWorld(this.drag.localX, this.drag.localY);
    if (paused) {
      body.x += this.pointer.x - anchor.x;
      body.y += this.pointer.y - anchor.y;
      body.vx = 0;
      body.vy = 0;
      body.va = 0;
      body.wake();
      return;
    }
    const gain = 14;
    const maxSpeed = 1700;
    body.wake();
    body.vx = Math.max(-maxSpeed, Math.min(maxSpeed, (this.pointer.x - anchor.x) * gain));
    body.vy = Math.max(-maxSpeed, Math.min(maxSpeed, (this.pointer.y - anchor.y) * gain));
    body.va *= 0.82;
  }
}
