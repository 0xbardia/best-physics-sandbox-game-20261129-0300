// Game rules and state, DOM-free so it also runs under Node: modes (title, build, run, result),
// the player's blueprint with undo, starting and stopping a run, spawns, win and fail, stars.
import {
  addLink, addPart, blueprintCost, bodyFromPart, cloneBlueprint, createBlueprint, evaluatePlacement, findJointNear,
  findPartAt, instantiate, isFixture, removeJoint, removePart,
} from './builder.js';
import { countTags, goalProgress, judgeRun, starsFor } from './goals.js';
import { getLevel, nextLevelId } from './levels.js';
import { makeMouseJoint } from './joints.js';

const STORE_KEY = 'rubble-rigging-stars';
const MAX_UNDO = 60;

function loadStars() {
  try { return JSON.parse(globalThis.localStorage?.getItem(STORE_KEY) || '{}'); } catch { return {}; }
}

export class Game {
  constructor() {
    this.mode = 'title'; this.level = null; this.bp = createBlueprint(); this.undoStack = [];
    this.run = null; this.result = null; this.drive = 0; this.stars = loadStars(); this.message = '';
  }

  loadLevel(id) {
    this.level = getLevel(id);
    this.bp = createBlueprint(); this.undoStack = []; this.run = null; this.result = null; this.mode = 'build';
    for (const p of this.level.parts) addPart(this.bp, { ...p });
    this.baseCount = this.bp.parts.length;
    return this.level;
  }

  get cost() { return blueprintCost(this.bp); }
  get budgetLeft() { return this.level.budget - this.cost; }

  // ---- editing -----------------------------------------------------------------------------
  snapshot() { this.undoStack.push(cloneBlueprint(this.bp)); if (this.undoStack.length > MAX_UNDO) this.undoStack.shift(); }
  undo() { if (this.mode !== 'build' || !this.undoStack.length) return false; this.bp = this.undoStack.pop(); return true; }
  check(part) { return evaluatePlacement(this.bp, part, this.level, this.budgetLeft); }

  place(part) {
    part.id = this.bp.nextId;
    const ev = this.check(part);
    if (!ev.ok) return ev;
    this.snapshot(); addPart(this.bp, part, ev.links);
    return ev;
  }

  deleteAt(x, y) {
    if (this.mode !== 'build') return null;
    const p = findPartAt(this.bp, x, y);
    if (p) {
      if (isFixture(p)) return { ok: false, reason: 'Part of the level' };
      this.snapshot(); removePart(this.bp, p.id); return { ok: true, part: p };
    }
    const j = findJointNear(this.bp, x, y, 14, ['rope', 'spring', 'pin']);
    if (j) { this.snapshot(); removeJoint(this.bp, j.id); return { ok: true, joint: j }; }
    return null;
  }

  /** Turn the weld under the cursor into a free hinge. */
  hingeAt(x, y) {
    const j = findJointNear(this.bp, x, y, 16, ['weld']);
    if (!j) return { ok: false, reason: 'Click on a weld' };
    const a = this.bp.parts.find((p) => p.id === j.a), b = this.bp.parts.find((p) => p.id === j.b);
    if (j.locked || (a && isFixture(a)) || (b && isFixture(b) && b.type !== 'terrain')) return { ok: false, reason: 'That joint is part of the level' };
    if (this.budgetLeft < 5) return { ok: false, reason: 'Not enough budget' };
    this.snapshot(); j.kind = 'pin'; j.maxT = 1e9; j.cost = 5;
    return { ok: true };
  }

  /** Rope or spring between two points. Returns a result with ok/reason. */
  connect(kind, p1, p2) {
    const a = findPartAt(this.bp, p1[0], p1[1]), b = findPartAt(this.bp, p2[0], p2[1]);
    if (!a || !b || a === b) return { ok: false, reason: 'Pick two different parts' };
    const len = Math.max(20, Math.hypot(p2[0] - p1[0], p2[1] - p1[1]));
    const cost = kind === 'rope' ? 5 : 10;
    if (this.budgetLeft < cost) return { ok: false, reason: 'Not enough budget' };
    this.snapshot();
    addLink(this.bp, { kind, a: a.id, b: b.id, ax: p1[0], ay: p1[1], bx: p2[0], by: p2[1], len, cost, maxF: 14000 });
    return { ok: true };
  }

  // ---- running -----------------------------------------------------------------------------
  startRun() {
    if (this.mode !== 'build') return;
    const inst = instantiate(this.bp);
    this.run = { ...inst, t: 0, holds: {}, spawned: 0, tagCount: countTags(inst.world), drag: null, events: [] };
    this.mode = 'run'; this.result = null; this.drive = 0;
  }

  stopRun() {
    if (this.mode === 'run' || this.mode === 'result') { this.mode = 'build'; this.run = null; this.result = null; }
  }

  igniteAll() {
    if (this.mode !== 'run') return 0;
    let n = 0;
    for (const b of this.run.world.bodies) if (b.bomb && b.fuse < 0) { b.fuse = 0.35 + n * 0.12; n++; }
    return n;
  }

  igniteAt(x, y) {
    const b = this.run && this.run.world.bodyAt(x, y, (q) => q.bomb);
    if (b && b.fuse < 0) { b.fuse = 0.4; return true; }
    return false;
  }

  grab(x, y) {
    const w = this.run.world, b = w.bodyAt(x, y, (q) => !q.fixed);
    if (!b) return false;
    w.mouse = makeMouseJoint(b, x, y); this.run.drag = b; return true;
  }
  dragTo(x, y) { const m = this.run && this.run.world.mouse; if (m) m.target = [x, y]; }
  release() { if (this.run) { this.run.world.mouse = null; this.run.drag = null; } }

  /** Advance one fixed step. Returns the physics events produced (impacts, breaks, explosions...). */
  step(dt, input = {}) {
    if (this.mode !== 'run' && this.mode !== 'result') return [];
    const run = this.run, w = run.world;
    w.drive = input.drive || 0; w.thrust = !!input.thrust;
    run.t += dt;
    const spawns = this.level.spawns || [];
    while (run.spawned < spawns.length && spawns[run.spawned].t <= run.t) {
      const s = spawns[run.spawned++];
      const b = bodyFromPart({ type: s.type, x: s.x, y: s.y, ang: 0, locked: true });
      b.vx = s.vx || 0; b.vy = s.vy || 0; b.w = (s.vx || 1) * 0.02; w.addBody(b);
    }
    const prev = w.nanCount;
    w.step(dt);
    if (w.nanCount > prev) this.message = 'unstable';
    const events = w.events; w.events = [];
    if (this.mode === 'run') {
      const verdict = judgeRun(this.level, run, dt);
      if (verdict) this.finish(verdict);
    }
    return events;
  }

  finish(verdict) {
    const spent = this.cost, stars = verdict.won ? starsFor(this.level, spent) : 0;
    this.mode = 'result';
    this.result = { ...verdict, stars, spent, time: this.run.t, next: verdict.won ? nextLevelId(this.level.id) : null };
    if (verdict.won) {
      const best = this.stars[this.level.id] || 0;
      if (stars > best) { this.stars[this.level.id] = stars; try { globalThis.localStorage?.setItem(STORE_KEY, JSON.stringify(this.stars)); } catch { /* storage off */ } }
    }
  }

  progress() { return this.run && this.level ? goalProgress(this.level, this.run) : 0; }
}
