// The blueprint is the player's construction as plain data (parts + joints). It decides what a new
// part snaps onto and welds to, prices things, and instantiates a PhysicsWorld from the data.
import { makeBody } from './body.js';
import { makeJoint } from './joints.js';
import { PhysicsWorld } from './physics-world.js';
import { partDef } from './parts-catalog.js';
import { boxPoly, circlePoly, clipPolygon, pointInPoly, polyArea, polyCentroid } from './polygon.js';

export const MAX_PARTS = 420;

export function createBlueprint() { return { parts: [], joints: [], nextId: 1 }; }
export function cloneBlueprint(bp) { return JSON.parse(JSON.stringify(bp)); }

export function geometry(part) {
  const d = partDef(part);
  if (d.shape === 'circle') return { shape: 'circle', r: part.r ?? d.r };
  return { shape: 'box', hw: (part.w ?? d.w) / 2, hh: (part.h ?? d.h) / 2 };
}

export function partPoly(part, grow = 0) {
  const g = geometry(part);
  return g.shape === 'circle' ? circlePoly(part.x, part.y, g.r + grow) : boxPoly(part.x, part.y, g.hw, g.hh, part.ang || 0, grow);
}

export const isFixture = (part) => !!(part.locked || part.free);
export function partCost(part) { return isFixture(part) ? 0 : partDef(part).cost || 0; }
export function blueprintCost(bp) {
  let c = 0;
  for (const p of bp.parts) c += partCost(p);
  for (const j of bp.joints) c += j.cost || 0;
  return c;
}

function computeGroups(bp) {
  const parent = new Map();
  const find = (x) => { while (parent.get(x) !== x) x = parent.get(x); return x; };
  for (const p of bp.parts) parent.set(p.id, p.id);
  for (const j of bp.joints) if ((j.kind === 'weld' || j.kind === 'pin') && parent.has(j.a) && parent.has(j.b)) parent.set(find(j.a), find(j.b));
  const out = new Map();
  for (const p of bp.parts) out.set(p.id, find(p.id));
  return out;
}

const strength = (a, b, key) => Math.min(partDef(a)[key] ?? 1e9, partDef(b)[key] ?? 1e9);

/** Work out how `part` would attach to what is already built. blocked = overlaps something it cannot join. */
export function computeLinks(bp, part) {
  const def = partDef(part);
  const poly0 = partPoly(part, 0), polyG = partPoly(part, 4);
  const groups = computeGroups(bp);
  const welds = [], pins = [], pendingBlock = [];
  let blocked = false;
  for (const q of bp.parts) {
    if (q.id === part.id) continue;
    const qd = partDef(q);
    if (def.fixed && qd.fixed) continue;
    const qp = partPoly(q, 0);
    const inf = clipPolygon(polyG, qp);
    if (inf.length < 3 || Math.abs(polyArea(inf)) < 0.5) continue;
    const real = clipPolygon(poly0, qp);
    const overlapping = real.length >= 3 && Math.abs(polyArea(real)) > 6;
    const c = polyCentroid(inf), area = Math.abs(polyArea(inf));
    const strong = part.locked && q.locked ? 6 : 1;
    if (def.link === 'axle') {
      if (qd.link === 'axle') { if (overlapping) blocked = true; continue; }
      if (qd.join && !qd.fixed && pointInPoly(part.x, part.y, qp)) pins.push({ q, d: Math.hypot(q.x - part.x, q.y - part.y), strong });
      else if (overlapping) pendingBlock.push(q);
    } else if (def.link === 'weld') {
      if (qd.link === 'axle') {
        if (pointInPoly(q.x, q.y, poly0)) pins.push({ wheel: q, d: 0, strong });
        else if (overlapping) blocked = true;
      } else if (qd.join) {
        welds.push({ kind: 'weld', a: q.id, b: part.id, x: c[0], y: c[1], area, maxF: strength(part, q, 'sF') * strong, maxT: strength(part, q, 'sT') * strong });
      } else if (overlapping) blocked = true;
    } else if (overlapping) blocked = true;
  }
  const links = welds.sort((x, y) => y.area - x.area).slice(0, 4);
  const chosen = pins.sort((x, y) => x.d - y.d).slice(0, 2);
  const pinned = new Set();
  for (const p of chosen) {
    if (p.wheel) {
      links.push({ kind: 'pin', a: part.id, b: p.wheel.id, x: p.wheel.x, y: p.wheel.y, maxF: strength(part, p.wheel, 'sF') * p.strong, maxT: 1e9 });
    } else {
      links.push({ kind: 'pin', a: p.q.id, b: part.id, x: part.x, y: part.y, maxF: Math.min(def.sF, (partDef(p.q).sF ?? 1e9) * 3) * p.strong, maxT: 1e9 });
      pinned.add(groups.get(p.q.id));
    }
  }
  for (const q of pendingBlock) if (!pinned.has(groups.get(q.id))) blocked = true;
  return { links, blocked };
}

export function evaluatePlacement(bp, part, level, budgetLeft) {
  const g = geometry(part);
  const ex = g.shape === 'circle' ? g.r : Math.abs(Math.cos(part.ang || 0)) * g.hw + Math.abs(Math.sin(part.ang || 0)) * g.hh;
  const ey = g.shape === 'circle' ? g.r : Math.abs(Math.sin(part.ang || 0)) * g.hw + Math.abs(Math.cos(part.ang || 0)) * g.hh;
  const z = level.zone;
  const res = computeLinks(bp, part);
  let reason = null;
  if (part.x - ex < z.x0 - 1 || part.x + ex > z.x1 + 1 || part.y - ey < z.y0 - 1 || part.y + ey > z.y1 + 1) reason = 'Outside the build zone';
  else if (bp.parts.length >= MAX_PARTS) reason = 'Part limit reached';
  else if (res.blocked) reason = 'Overlaps something it cannot attach to';
  else if (level.noBuild && level.noBuild.some((r) => part.x > r.x0 && part.x < r.x1 && part.y > r.y0 && part.y < r.y1)) reason = 'Reserved area';
  else if (partCost(part) > budgetLeft) reason = 'Not enough budget';
  return { ok: !reason, reason, links: res.links };
}

export function addPart(bp, part, links) {
  part.id = part.id || bp.nextId++;
  if (part.id >= bp.nextId) bp.nextId = part.id + 1;
  bp.parts.push(part);
  const res = links || computeLinks(bp, part).links;
  for (const l of res) bp.joints.push({ id: bp.nextId++, ...l, locked: part.locked, cost: 0 });
  return part;
}

export function addLink(bp, j) { j.id = bp.nextId++; bp.joints.push(j); return j; }

export function removePart(bp, id) {
  const i = bp.parts.findIndex((p) => p.id === id);
  if (i < 0) return null;
  const [p] = bp.parts.splice(i, 1);
  bp.joints = bp.joints.filter((j) => j.a !== id && j.b !== id);
  return p;
}

export function removeJoint(bp, id) { bp.joints = bp.joints.filter((j) => j.id !== id); }

export function findPartAt(bp, x, y) {
  for (let i = bp.parts.length - 1; i >= 0; i--) {
    const p = bp.parts[i];
    if (pointInPoly(x, y, partPoly(p, 0))) return p;
  }
  return null;
}

function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
  return Math.hypot(px - ax - dx * t, py - ay - dy * t);
}

export function findJointNear(bp, x, y, r = 14, kinds) {
  let best = null, bd = r;
  for (const j of bp.joints) {
    if (kinds && !kinds.includes(j.kind)) continue;
    const d = j.kind === 'rope' || j.kind === 'spring' ? segDist(x, y, j.ax, j.ay, j.bx, j.by) : Math.hypot(j.x - x, j.y - y);
    if (d < bd) { bd = d; best = j; }
  }
  return best;
}

export function bodyFromPart(p) {
  const d = partDef(p), g = geometry(p);
  const body = makeBody({
    shape: g.shape, x: p.x, y: p.y, angle: p.ang || 0, hw: g.hw, hh: g.hh, r: g.r, fixed: !!d.fixed,
    density: p.density ?? d.density, friction: d.friction, restitution: d.restitution, material: d.material,
    part: p.type, partId: p.id, hp: p.hp ?? d.hp, tough: p.tough ?? d.tough, thrust: d.thrust, lift: d.lift, linDamp: d.linDamp,
    motor: d.motor, motorTorque: d.motorTorque, motorAuto: p.auto || 0, bomb: !!d.bomb, balloon: !!d.lift,
    locked: !!p.locked, tag: p.tag,
  });
  if (p.locked && !d.fixed) { body.tough = 1e9; body.hp = body.maxHp = 1e9; }
  return body;
}

/** Turn a blueprint into a live PhysicsWorld. */
export function instantiate(bp) {
  const world = new PhysicsWorld();
  const bodies = new Map(), joints = new Map();
  for (const p of bp.parts) { const b = bodyFromPart(p); bodies.set(p.id, b); world.addBody(b); }
  for (const j of bp.joints) {
    const a = bodies.get(j.a), b = bodies.get(j.b);
    if (!a || !b) continue;
    const o = j.kind === 'rope' || j.kind === 'spring'
      ? { kind: j.kind, a, b, ax: j.ax, ay: j.ay, bx: j.bx, by: j.by, len: j.len, maxF: j.maxF ?? 14000, maxT: 1e9, id: j.id, hz: 2.6, damp: 0.12 }
      : { kind: j.kind, a, b, x: j.x, y: j.y, maxF: j.maxF, maxT: j.maxT, id: j.id, motor: j.kind === 'pin' && !!b.motor };
    const joint = makeJoint(o);
    world.addJoint(joint); joints.set(j.id, joint);
  }
  world.rebuildGroups();
  return { world, bodies, joints };
}
