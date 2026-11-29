// The simulation: bodies, joints, broad phase, substepped solver, sleeping islands, explosions.
// It is DOM-free so it also runs under Node for tuning. Gameplay reads `events` after each step.
import { updateBody, wakeBody } from './body.js';
import { collide } from './collision.js';
import { prepareContacts, solveContacts, storeContacts, warmStartContacts } from './contact-solver.js';
import { checkJointStress, prepareJoint, settleStress, solveJoint, warmStartJoint, jointPoints } from './joints.js';

const SUBSTEPS = +(globalThis.process?.env?.SUB || 3), ITERATIONS = +(globalThis.process?.env?.IT || 24), GRAVITY = 900;

export class PhysicsWorld {
  constructor() {
    this.bodies = []; this.joints = []; this.mouse = null; this.events = [];
    this.time = 0; this.cache = new Map(); this.pairs = new Set(); this.manifolds = [];
    this.drive = 0; this.thrust = false; this.dirty = true; this.nanCount = 0; this.contactCount = 0;
  }

  addBody(b) { this.bodies.push(b); return b; }
  addJoint(j) { this.joints.push(j); this.dirty = true; return j; }

  removeJoint(j) {
    const i = this.joints.indexOf(j);
    if (i >= 0) { this.joints.splice(i, 1); this.dirty = true; wakeBody(j.a); wakeBody(j.b); }
  }

  removeBody(b) {
    const i = this.bodies.indexOf(b);
    if (i < 0) return;
    this.bodies.splice(i, 1);
    for (const j of this.joints.filter((q) => q.a === b || q.b === b)) this.removeJoint(j);
    for (const o of this.bodies) if (!o.fixed && Math.abs(o.x - b.x) + Math.abs(o.y - b.y) < 260) wakeBody(o);
    if (this.mouse && this.mouse.b === b) this.mouse = null;
  }

  /** Rebuild which bodies share a rigid assembly (they never collide with each other) and which pairs are jointed. */
  rebuildGroups() {
    const parent = new Map();
    const find = (x) => { while (parent.get(x) !== x) { parent.set(x, parent.get(parent.get(x))); x = parent.get(x); } return x; };
    for (const b of this.bodies) parent.set(b, b);
    this.pairs.clear();
    for (const j of this.joints) {
      this.pairs.add(Math.min(j.a.id, j.b.id) * 100003 + Math.max(j.a.id, j.b.id));
      if ((j.kind === 'weld' || j.kind === 'pin') && !j.a.fixed && !j.b.fixed) parent.set(find(j.a), find(j.b));
    }
    const ids = new Map();
    for (const b of this.bodies) {
      const r = find(b);
      if (b.fixed) { b.group = 0; continue; }
      if (!ids.has(r)) ids.set(r, ids.size + 1);
      b.group = ids.get(r);
    }
    const count = new Map();
    for (const b of this.bodies) count.set(b.group, (count.get(b.group) || 0) + 1);
    for (const b of this.bodies) if (count.get(b.group) < 2) b.group = 0;
    this.dirty = false;
  }

  step(dt) {
    if (this.dirty) this.rebuildGroups();
    const h = dt / SUBSTEPS;
    for (let s = 0; s < SUBSTEPS; s++) this.substep(h);
    for (const j of this.joints) settleStress(j);
    this.updateSleep(dt);
    this.time += dt;
    for (const b of this.bodies) { b.flash = Math.max(0, b.flash - dt * 4); }
  }

  substep(h) {
    const bodies = this.bodies;
    const dead = [], boom = [];
    for (const b of bodies) {
      if (b.fixed) continue;
      if (!Number.isFinite(b.x + b.y + b.vx + b.vy + b.w + b.angle)) { dead.push(b); this.nanCount++; continue; }
      if (b.bomb && b.fuse >= 0) { b.fuse -= h; b.awake = true; if (b.fuse <= 0) boom.push(b); }
      if (!b.awake) continue;
      b.vy += GRAVITY * b.gravityScale * h;
      if (b.thrust && this.thrust) {
        b.vx += Math.cos(b.angle) * b.thrust * b.invMass * h; b.vy += Math.sin(b.angle) * b.thrust * b.invMass * h;
        b.firing = true;
      } else b.firing = false;
      if (b.lift) { b.vy -= b.lift * b.invMass * h; if (b.vy < -330) b.vy = -330; }
      const ld = 1 / (1 + h * b.linDamp), ad = 1 / (1 + h * b.angDamp);
      b.vx *= ld; b.vy *= ld; b.w *= ad;
      const sp = Math.hypot(b.vx, b.vy);
      if (sp > 2600) { b.vx *= 2600 / sp; b.vy *= 2600 / sp; }
      if (b.w > 40) b.w = 40; else if (b.w < -40) b.w = -40;
      if (b.y > 1500 || b.y < -3000) dead.push(b);
    }
    // broad phase: sort and sweep on x
    bodies.sort((p, q) => p.minX - q.minX);
    const manifolds = [];
    for (let i = 0; i < bodies.length; i++) {
      const a = bodies[i];
      for (let j = i + 1; j < bodies.length; j++) {
        const b = bodies[j];
        if (b.minX > a.maxX) break;
        if (b.minY > a.maxY || a.minY > b.maxY) continue;
        if (a.fixed && b.fixed) continue;
        if ((!a.awake || a.fixed) && (!b.awake || b.fixed)) continue;
        if (a.group && a.group === b.group) continue;
        if (this.pairs.has(Math.min(a.id, b.id) * 100003 + Math.max(a.id, b.id))) continue;
        const m = a.shape === 'circle' && b.shape === 'box' ? collide(b, a) : collide(a, b);
        if (m) manifolds.push(m);
      }
    }
    this.manifolds = manifolds;
    const contacts = prepareContacts(manifolds, this.cache, h);
    this.contactCount = contacts.length;
    const joints = this.joints, mouse = this.mouse;
    const active = [];
    for (const j of joints) {
      if (!((j.a.awake && !j.a.fixed) || (j.b.awake && !j.b.fixed))) continue;
      if (j.motor) {
        const w = j.b;
        j.motorTarget = w.motorAuto ? w.motorAuto : this.drive * w.motor;
        j.motorMax = Math.abs(j.motorTarget) > 0 ? w.motorTorque || 30000 : 800;
      }
      prepareJoint(j, h); active.push(j);
    }
    if (mouse) { prepareJoint(mouse, h); }
    for (const j of active) warmStartJoint(j);
    if (mouse) warmStartJoint(mouse);
    warmStartContacts(contacts);
    for (let it = 0; it < ITERATIONS; it++) {
      for (const j of active) solveJoint(j, h);
      if (mouse) solveJoint(mouse, h);
      solveContacts(contacts, h);
    }
    storeContacts(contacts, this.cache);
    // impacts and damage
    for (const b of bodies) b.dmgDv = 0;
    let impacts = 0;
    for (const c of contacts) {
      const da = c.pn * c.a.invMass, db = c.pn * c.b.invMass;
      if (da > c.a.dmgDv) c.a.dmgDv = da;
      if (db > c.b.dmgDv) c.b.dmgDv = db;
      if (c.vn0 < -140 && impacts < 4 && c.pn > 0) {
        impacts++;
        this.events.push({ type: 'impact', x: c.x, y: c.y, speed: -c.vn0, nx: c.nx, ny: c.ny, ma: c.a.material, mb: c.b.material, a: c.a, b: c.b });
      }
    }
    for (const b of bodies) {
      if (b.fixed || !b.awake) continue;
      b.x += b.vx * h; b.y += b.vy * h; b.angle += b.w * h;
      updateBody(b);
      if (b.dmgDv > b.tough) {
        b.hp -= (b.dmgDv - b.tough) * 0.22; b.flash = 1;
        if (b.bomb && b.dmgDv > b.tough * 1.2 && b.fuse < 0) b.fuse = 0.03;
        if (b.hp <= 0 && !b.bomb) dead.push(b);
      }
    }
    if (this.time > 0.25) for (const j of active) if (checkJointStress(j, h)) this.breakJoint(j);
    if (mouse) mouse.peak = 0;
    for (const b of dead) { if (this.bodies.includes(b)) { this.events.push({ type: 'shatter', x: b.x, y: b.y, body: b }); this.removeBody(b); } }
    for (const b of boom) if (this.bodies.includes(b)) this.detonate(b);
  }

  breakJoint(j) {
    const [p] = jointPoints(j);
    this.events.push({ type: 'break', x: p[0], y: p[1], kind: j.kind, a: j.a, b: j.b });
    this.removeJoint(j);
  }

  detonate(b) {
    this.events.push({ type: 'explode', x: b.x, y: b.y, r: 220 });
    this.removeBody(b);
    this.explode(b.x, b.y, 220, 1000);
  }

  explode(x, y, R, power) {
    for (const o of this.bodies.slice()) {
      if (o.fixed) continue;
      const dx = o.x - x, dy = o.y - y, d = Math.hypot(dx, dy) || 1;
      if (d > R + 30) continue;
      const f = Math.max(0, 1 - d / (R + 30));
      if (o.bomb && o.fuse < 0) o.fuse = 0.05 + d / 2500;
      const dv = power * f * f * 1.6 + power * 0.12 * f;
      const k = 1 / (1 + o.mass * 0.12);
      o.vx += (dx / d) * dv * k; o.vy += (dy / d) * dv * k - 90 * f; o.w += ((dx * 0.01 + 1) * (dy > 0 ? 1 : -1) * f * 8) / (1 + o.mass * 0.2);
      o.hp -= f * 150; o.flash = 1; wakeBody(o);
      if (o.hp <= 0 && !o.bomb) { this.events.push({ type: 'shatter', x: o.x, y: o.y, body: o }); this.removeBody(o); }
    }
    for (const j of this.joints.slice()) {
      const [p] = jointPoints(j);
      const d = Math.hypot(p[0] - x, p[1] - y);
      if (d < R * 0.55 || (d < R * 0.9 && j.maxF < 20000)) this.breakJoint(j);
    }
  }

  updateSleep(dt) {
    const parent = new Map();
    const find = (x) => { while (parent.get(x) !== x) { parent.set(x, parent.get(parent.get(x))); x = parent.get(x); } return x; };
    for (const b of this.bodies) if (!b.fixed) parent.set(b, b);
    const union = (a, b) => { if (a.fixed || b.fixed) return; parent.set(find(a), find(b)); };
    for (const m of this.manifolds) union(m.a, m.b);
    for (const j of this.joints) union(j.a, j.b);
    for (const b of this.bodies) {
      if (b.fixed) continue;
      const slow = b.vx * b.vx + b.vy * b.vy < 144 && Math.abs(b.w) < 0.3;
      if (b.awake) b.sleepT = slow && b.fuse < 0 && !(b.balloon) && !b.firing ? b.sleepT + dt : 0;
      if (this.mouse && this.mouse.b === b) b.sleepT = 0;
    }
    const minT = new Map();
    for (const b of this.bodies) {
      if (b.fixed) continue;
      const r = find(b);
      const t = b.awake ? b.sleepT : 1;
      minT.set(r, Math.min(minT.has(r) ? minT.get(r) : 9, t));
    }
    for (const b of this.bodies) {
      if (b.fixed) continue;
      if (minT.get(find(b)) >= 0.5) { if (b.awake) { b.awake = false; b.vx = b.vy = b.w = 0; } }
      else if (!b.awake) { b.awake = true; b.sleepT = 0; }
    }
  }

  /** Top of the highest fixed box under (x, y): used by debris and dust to land on something. */
  floorBelow(x, y) {
    let best = Infinity;
    for (const b of this.bodies) if (b.fixed && b.shape === 'box' && x >= b.minX && x <= b.maxX && b.minY >= y - 4 && b.minY < best) best = b.minY + 2;
    return best;
  }

  bodyAt(px, py, filter) {
    let found = null;
    for (let i = this.bodies.length - 1; i >= 0; i--) {
      const b = this.bodies[i];
      if (px < b.minX || px > b.maxX || py < b.minY || py > b.maxY) continue;
      const dx = px - b.x, dy = py - b.y, lx = dx * b.cos + dy * b.sin, ly = -dx * b.sin + dy * b.cos;
      const inside = b.shape === 'circle' ? lx * lx + ly * ly <= b.r * b.r : Math.abs(lx) <= b.hw && Math.abs(ly) <= b.hh;
      if (inside && (!filter || filter(b))) { if (!found || (found.fixed && !b.fixed)) found = b; }
    }
    return found;
  }
}
