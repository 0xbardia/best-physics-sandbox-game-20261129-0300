// The build-mode editor: which part or tool is selected, grid snapping with axle snapping for
// wheels, the ghost preview and what each click does. It edits through Game, never directly.
import { findPartAt, geometry, isFixture, removePart } from './builder.js';
import { GRID, PARTS, TOOLS, partDef } from './parts-catalog.js';
import { snap, worldToLocalPoint } from './vec.js';

const ROT_STEP = Math.PI / 4;

export class Editor {
  constructor(game) {
    this.game = game; this.tool = 'part'; this.partId = 'wood'; this.rot = 0; this.mouse = [0, 0];
    this.ghost = null; this.pending = null; this.holding = null; this.hover = null;
  }

  reset() { this.pending = null; this.holding = null; this.ghost = null; this.tool = 'part'; this.rot = 0; if (!this.game.level.allow.includes(this.partId)) this.partId = this.game.level.allow[0]; }

  selectPart(id) { if (!this.game.level.allow.includes(id)) return false; this.tool = 'part'; this.partId = id; this.pending = null; this.cancelHold(); return true; }
  selectTool(id) { this.tool = id; this.pending = null; if (id !== 'grab') this.cancelHold(); }
  rotate(steps, fine = false) { this.rot = (this.rot + steps * (fine ? Math.PI / 12 : ROT_STEP) + Math.PI * 4) % (Math.PI * 2); }

  cancel() { this.pending = null; this.cancelHold(); }
  cancelHold() { if (this.holding) { this.game.undo(); this.holding = null; } }

  heldType() { return this.tool === 'part' ? this.partId : this.tool === 'grab' && this.holding ? this.holding.type : null; }

  /** Snap a world point for the part type (grid, or onto a hub line for wheels). */
  snapPart(type, wx, wy) {
    const def = PARTS[type], part = { type, x: wx, y: wy, ang: this.rot }, g = geometry(part);
    if (def.link === 'axle') {
      let best = null, bd = 1e9;
      for (const q of this.game.bp.parts) {
        const qd = partDef(q);
        if (!qd.join || qd.fixed || qd.link === 'axle') continue;
        const qg = geometry(q);
        if (qg.shape !== 'box') continue;
        const [lx, ly] = worldToLocalPoint(q, wx, wy);
        if (Math.abs(lx) > qg.hw + g.r * 0.6 || Math.abs(ly) > qg.hh + g.r + 4) continue;
        const cl = Math.max(-qg.hw + 8, Math.min(qg.hw - 8, snap(lx, GRID / 2)));
        const c = Math.cos(q.ang || 0), s = Math.sin(q.ang || 0), px = q.x + cl * c, py = q.y + cl * s;
        const d = Math.hypot(px - wx, py - wy);
        if (d < bd) { bd = d; best = [px, py]; }
      }
      if (best) return best;
    }
    const a = this.rot, ca = Math.abs(Math.cos(a)), sa = Math.abs(Math.sin(a));
    const ex = g.shape === 'circle' ? g.r : ca * g.hw + sa * g.hh, ey = g.shape === 'circle' ? g.r : sa * g.hw + ca * g.hh;
    const axis = Math.abs(a % (Math.PI / 2)) < 0.01 || Math.abs((a % (Math.PI / 2)) - Math.PI / 2) < 0.01;
    if (g.shape === 'circle' || axis) return [Math.round((wx - ex) / GRID) * GRID + ex, Math.round((wy - ey) / GRID) * GRID + ey];
    return [snap(wx, GRID / 2), snap(wy, GRID / 2)];
  }

  /** Called whenever the mouse moves or the selection changes. */
  update(wx, wy) {
    this.mouse = [wx, wy];
    const type = this.heldType();
    this.hover = null;
    if (this.game.mode !== 'build') { this.ghost = null; return; }
    if (type) {
      const [x, y] = this.snapPart(type, wx, wy);
      const part = { type, x, y, ang: this.rot };
      this.ghost = { part, ev: this.game.check(part) };
    } else {
      this.ghost = null;
      const p = findPartAt(this.game.bp, wx, wy);
      this.hover = p || null;
    }
  }

  /** Left click in build mode. Returns { kind, ok, reason } for sound and toasts. */
  click(wx, wy) {
    const game = this.game;
    if (game.mode !== 'build') return null;
    if (this.tool === 'part' || (this.tool === 'grab' && this.holding)) {
      if (!this.ghost) return null;
      const part = { ...this.ghost.part };
      if (this.holding && this.holding.density) part.density = this.holding.density;
      const r = game.place(part);
      if (r.ok && this.holding) this.holding = null;
      this.update(wx, wy);
      return { kind: 'place', ok: r.ok, reason: r.reason };
    }
    if (this.tool === 'grab') {
      const p = findPartAt(game.bp, wx, wy);
      if (!p) return null;
      if (isFixture(p)) return { kind: 'deny', ok: false, reason: 'Part of the level' };
      game.snapshot(); removePart(game.bp, p.id);
      this.holding = { type: p.type }; this.rot = p.ang || 0;
      this.update(wx, wy);
      return { kind: 'pick', ok: true };
    }
    if (this.tool === 'delete') return this.erase(wx, wy);
    if (this.tool === 'hinge') { const r = game.hingeAt(wx, wy); return { kind: r.ok ? 'place' : 'deny', ...r }; }
    if (this.tool === 'rope' || this.tool === 'spring') {
      if (!this.pending) {
        if (!findPartAt(game.bp, wx, wy)) return { kind: 'deny', ok: false, reason: 'Start on a part' };
        this.pending = [wx, wy]; return { kind: 'ui', ok: true };
      }
      const r = game.connect(this.tool, this.pending, [wx, wy]);
      this.pending = null;
      return { kind: r.ok ? 'place' : 'deny', ...r };
    }
    return null;
  }

  erase(wx, wy) {
    const r = this.game.deleteAt(wx, wy);
    this.update(wx, wy);
    if (!r) return null;
    return { kind: r.ok ? 'delete' : 'deny', ok: r.ok, reason: r.reason };
  }

  /** Key 1-9, 0, - choose the nth allowed part. */
  partForKey(key) {
    const order = '1234567890-', i = order.indexOf(key);
    return i >= 0 ? this.game.level.allow[i] || null : null;
  }

  static get tools() { return TOOLS; }
}
