// Joints solved with sequential impulses: weld (point + angle lock), pin (hinge, optional motor),
// rope (max length), spring (soft distance) and the mouse grab. Welds and pins track their stress
// (load / strength) and wear out when overloaded, which is what makes bridges and towers breakable.
import { localToWorld, wakeBody } from './body.js';

const BETA = 0.25;

export function makeJoint(o) {
  const a = o.a, b = o.b;
  const [wx, wy] = o.kind === 'rope' || o.kind === 'spring' ? [o.ax, o.ay] : [o.x, o.y];
  const dxA = wx - a.x, dyA = wy - a.y;
  const la = [dxA * a.cos + dyA * a.sin, -dxA * a.sin + dyA * a.cos];
  let lb;
  if (o.kind === 'rope' || o.kind === 'spring') { const dx = o.bx - b.x, dy = o.by - b.y; lb = [dx * b.cos + dy * b.sin, -dx * b.sin + dy * b.cos]; }
  else { const dx = wx - b.x, dy = wy - b.y; lb = [dx * b.cos + dy * b.sin, -dx * b.sin + dy * b.cos]; }
  return {
    id: o.id ?? 0, kind: o.kind, a, b, la, lb, ref: b.angle - a.angle, len: o.len || 0,
    maxF: o.maxF || 1e9, maxT: o.maxT || 1e9, stress: 0, fatigue: 0, peak: 0,
    px: 0, py: 0, pl: 0, lam: 0, motorImp: 0, motor: !!o.motor, hz: o.hz || 3, damp: o.damp || 0.3,
    broken: false, ra: [0, 0], rb: [0, 0], k: null, mass: 0, gamma: 0, soft: 0, nx: 0, ny: 0, tx: 0, ty: 0,
    target: [0, 0], maxImp: 0,
  };
}

function anchorWorld(j) {
  return [localToWorld(j.a, j.la[0], j.la[1]), localToWorld(j.b, j.lb[0], j.lb[1])];
}
export function jointPoints(j) { return anchorWorld(j); }

function applyImp(j, px, py, ra, rb) {
  const a = j.a, b = j.b;
  a.vx -= a.invMass * px; a.vy -= a.invMass * py; a.w -= a.invI * (ra[0] * py - ra[1] * px);
  b.vx += b.invMass * px; b.vy += b.invMass * py; b.w += b.invI * (rb[0] * py - rb[1] * px);
}

function invertK(j, extra = 0) {
  const a = j.a, b = j.b, ra = j.ra, rb = j.rb;
  const k11 = a.invMass + b.invMass + a.invI * ra[1] * ra[1] + b.invI * rb[1] * rb[1] + extra;
  const k12 = -a.invI * ra[0] * ra[1] - b.invI * rb[0] * rb[1];
  const k22 = a.invMass + b.invMass + a.invI * ra[0] * ra[0] + b.invI * rb[0] * rb[0] + extra;
  const det = k11 * k22 - k12 * k12 || 1e-9;
  j.k = [k22 / det, -k12 / det, k11 / det];
}

export function prepareJoint(j, h) {
  const a = j.a, b = j.b;
  j.ra = [j.la[0] * a.cos - j.la[1] * a.sin, j.la[0] * a.sin + j.la[1] * a.cos];
  j.rb = [j.lb[0] * b.cos - j.lb[1] * b.sin, j.lb[0] * b.sin + j.lb[1] * b.cos];
  const cx = b.x + j.rb[0] - a.x - j.ra[0], cy = b.y + j.rb[1] - a.y - j.ra[1];
  j.cx = cx; j.cy = cy;
  if (j.kind === 'weld' || j.kind === 'pin') {
    invertK(j);
    j.kAng = 1 / (a.invI + b.invI || 1e-9);
    j.bx = (BETA / h) * cx; j.by = (BETA / h) * cy;
    j.cAng = b.angle - a.angle - j.ref;
  } else if (j.kind === 'rope' || j.kind === 'spring') {
    const d = Math.hypot(cx, cy) || 1e-6;
    j.nx = cx / d; j.ny = cy / d; j.dd = d;
    const rna = j.ra[0] * j.ny - j.ra[1] * j.nx, rnb = j.rb[0] * j.ny - j.rb[1] * j.nx;
    const km = a.invMass + b.invMass + a.invI * rna * rna + b.invI * rnb * rnb || 1e-9;
    j.mass = 1 / km;
    if (j.kind === 'spring') {
      const w = 2 * Math.PI * j.hz, m = j.mass;
      const kk = m * w * w, dc = 2 * m * j.damp * w;
      j.gamma = 1 / (h * (dc + h * kk) || 1e-9);
      j.soft = h * kk * j.gamma;
      j.mass = 1 / (km + j.gamma);
    }
  } else if (j.kind === 'mouse') {
    const w = 2 * Math.PI * 5, m = 1 / (a.invMass + b.invMass || 1e-9), kk = m * w * w, dc = 2 * m * 0.9 * w;
    j.gamma = 1 / (h * (dc + h * kk));
    j.soft = h * kk * j.gamma;
    invertK(j, j.gamma);
    j.maxImp = j.mouseMax * h;
  }
  j.peak = 0; j.motorImp = 0;
}

export function warmStartJoint(j) {
  if (j.kind === 'weld' || j.kind === 'pin') {
    applyImp(j, j.px, j.py, j.ra, j.rb);
    if (j.kind === 'weld') { j.a.w -= j.a.invI * j.pl; j.b.w += j.b.invI * j.pl; }
  } else if (j.kind === 'rope' || j.kind === 'spring') {
    applyImp(j, j.nx * j.lam * (j.kind === 'rope' ? -1 : 1), j.ny * j.lam * (j.kind === 'rope' ? -1 : 1), j.ra, j.rb);
  } else { applyImp(j, j.px, j.py, j.ra, j.rb); }
}

export function solveJoint(j, h) {
  const a = j.a, b = j.b, ra = j.ra, rb = j.rb;
  const relV = () => [b.vx - b.w * rb[1] - a.vx + a.w * ra[1], b.vy + b.w * rb[0] - a.vy - a.w * ra[0]];
  if (j.kind === 'weld' || j.kind === 'pin') {
    if (j.kind === 'weld') {
      const cd = b.w - a.w + (BETA / h) * j.cAng;
      const l = -cd * j.kAng;
      j.pl += l; a.w -= a.invI * l; b.w += b.invI * l;
    } else if (j.motor && j.motorTarget !== undefined) {
      const cd = b.w - a.w - j.motorTarget;
      let l = -cd / (a.invI + b.invI || 1e-9);
      const old = j.motorImp; j.motorImp = Math.max(-j.motorMax * h, Math.min(j.motorMax * h, old + l)); l = j.motorImp - old;
      a.w -= a.invI * l; b.w += b.invI * l;
    }
    const v = relV();
    const rx = v[0] + j.bx, ry = v[1] + j.by;
    const ix = -(j.k[0] * rx + j.k[1] * ry), iy = -(j.k[1] * rx + j.k[2] * ry);
    j.px += ix; j.py += iy;
    applyImp(j, ix, iy, ra, rb);
  } else if (j.kind === 'rope' || j.kind === 'spring') {
    const v = relV();
    const cdot = v[0] * j.nx + v[1] * j.ny;
    const C = j.dd - j.len;
    if (j.kind === 'rope') {
      const bias = C > 0 ? (BETA / h) * C : C / h;
      const l0 = j.lam; j.lam = Math.max(0, l0 + (cdot + bias) * j.mass);
      const l = -(j.lam - l0);
      // tension pulls b toward a: impulse on b along -n
      applyImp(j, j.nx * l, j.ny * l, ra, rb);
    } else {
      const l = -j.mass * (cdot + j.soft * C + j.gamma * j.lam);
      j.lam += l;
      applyImp(j, j.nx * l, j.ny * l, ra, rb);
    }
  } else {
    const v = relV();
    const rx = v[0] + j.soft * (b.x + rb[0] - j.target[0]) + j.gamma * j.px;
    const ry = v[1] + j.soft * (b.y + rb[1] - j.target[1]) + j.gamma * j.py;
    let ix = -(j.k[0] * rx + j.k[1] * ry), iy = -(j.k[1] * rx + j.k[2] * ry);
    const ox = j.px, oy = j.py;
    j.px += ix; j.py += iy;
    const m = Math.hypot(j.px, j.py);
    if (m > j.maxImp) { j.px *= j.maxImp / m; j.py *= j.maxImp / m; }
    ix = j.px - ox; iy = j.py - oy;
    b.vx += b.invMass * ix; b.vy += b.invMass * iy; b.w += b.invI * (rb[0] * iy - rb[1] * ix);
  }
}

/** After a substep: measure load against strength, wear out overloaded joints. Returns true when it should break. */
export function checkJointStress(j, h) {
  if (j.kind !== 'weld' && j.kind !== 'pin' && j.kind !== 'rope') return false;
  const f = j.kind === 'rope' ? j.lam / h : Math.hypot(j.px, j.py) / h;
  const t = j.kind === 'weld' ? Math.abs(j.pl) / h : 0;
  const ratio = Math.max(f / j.maxF, t / j.maxT);
  if (ratio > j.peak) j.peak = ratio;
  if (ratio > 0.8) j.fatigue += (ratio - 0.8) * h * 7; else if (ratio < 0.6) j.fatigue = Math.max(0, j.fatigue - h * 0.8);
  return j.fatigue >= 1 || ratio > 14;
}

export function settleStress(j) {
  const target = Math.max(j.peak, j.fatigue * 0.9);
  j.stress += (target - j.stress) * 0.35;
}

export function makeMouseJoint(body, wx, wy) {
  const b = body;
  const dummy = { x: wx, y: wy, angle: 0, cos: 1, sin: 0, invMass: 0, invI: 0, vx: 0, vy: 0, w: 0, fixed: true };
  const j = makeJoint({ kind: 'mouse', a: dummy, b, x: wx, y: wy });
  j.kind = 'mouse'; j.target = [wx, wy]; j.maxImp = 1e9; j.mouseMax = b.mass * 900 * 14;
  wakeBody(b);
  return j;
}
