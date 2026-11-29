// Narrow phase: circle/circle, circle/box and box/box (SAT with reference-face clipping).
// A manifold is { a, b, nx, ny, pts:[{x,y,sep}] } with the normal pointing from a to b.
const MARGIN = 1.2;

function boxData(b) {
  const c = b.cos, s = b.sin, w = b.hw, h = b.hh;
  const loc = [[-w, -h], [w, -h], [w, h], [-w, h]];
  const V = loc.map(([x, y]) => [b.x + x * c - y * s, b.y + x * s + y * c]);
  const N = [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([x, y]) => [x * c - y * s, x * s + y * c]);
  return { V, N };
}

function maxSeparation(A, B) {
  let best = -Infinity, idx = 0;
  for (let i = 0; i < 4; i++) {
    const n = A.N[i], v = A.V[i];
    let m = Infinity;
    for (let j = 0; j < 4; j++) { const s = n[0] * (B.V[j][0] - v[0]) + n[1] * (B.V[j][1] - v[1]); if (s < m) m = s; }
    if (m > best) { best = m; idx = i; }
  }
  return [best, idx];
}

function boxBox(a, b) {
  const A = boxData(a), B = boxData(b);
  const [sa, ia] = maxSeparation(A, B);
  if (sa > MARGIN) return null;
  const [sb, ib] = maxSeparation(B, A);
  if (sb > MARGIN) return null;
  let R = A, I = B, ri = ia, flip = false;
  if (sb > sa + 0.1) { R = B; I = A; ri = ib; flip = true; }
  const rn = R.N[ri], rv0 = R.V[ri], rv1 = R.V[(ri + 1) % 4];
  let j = 0, md = Infinity;
  for (let k = 0; k < 4; k++) { const d = I.N[k][0] * rn[0] + I.N[k][1] * rn[1]; if (d < md) { md = d; j = k; } }
  let p1 = I.V[j], p2 = I.V[(j + 1) % 4];
  let tx = rv1[0] - rv0[0], ty = rv1[1] - rv0[1];
  const tl = Math.hypot(tx, ty); tx /= tl; ty /= tl;
  // clip incident segment to the side planes of the reference face
  const clip = (q1, q2, nx, ny, off) => {
    const d1 = nx * q1[0] + ny * q1[1] - off, d2 = nx * q2[0] + ny * q2[1] - off;
    if (d1 > 0 && d2 > 0) return null;
    if (d1 <= 0 && d2 <= 0) return [q1, q2];
    const t = d1 / (d1 - d2);
    const m = [q1[0] + (q2[0] - q1[0]) * t, q1[1] + (q2[1] - q1[1]) * t];
    return d1 > 0 ? [m, q2] : [q1, m];
  };
  let seg = clip(p1, p2, -tx, -ty, -(tx * rv0[0] + ty * rv0[1]));
  if (!seg) return null;
  seg = clip(seg[0], seg[1], tx, ty, tx * rv1[0] + ty * rv1[1]);
  if (!seg) return null;
  const pts = [];
  for (const p of seg) {
    const sep = rn[0] * (p[0] - rv0[0]) + rn[1] * (p[1] - rv0[1]);
    if (sep <= MARGIN) pts.push({ x: p[0] - rn[0] * sep * 0.5, y: p[1] - rn[1] * sep * 0.5, sep });
  }
  if (!pts.length) return null;
  return flip ? { a, b, nx: -rn[0], ny: -rn[1], pts } : { a, b, nx: rn[0], ny: rn[1], pts };
}

function circleCircle(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), sep = d - a.r - b.r;
  if (sep > MARGIN) return null;
  const nx = d > 1e-6 ? dx / d : 0, ny = d > 1e-6 ? dy / d : 1;
  return { a, b, nx, ny, pts: [{ x: a.x + nx * (a.r + sep * 0.5), y: a.y + ny * (a.r + sep * 0.5), sep }] };
}

function boxCircle(a, c) {
  const { V, N } = boxData(a);
  let best = -Infinity, bi = 0;
  for (let i = 0; i < 4; i++) { const s = N[i][0] * (c.x - V[i][0]) + N[i][1] * (c.y - V[i][1]); if (s > best) { best = s; bi = i; } }
  if (best > c.r + MARGIN) return null;
  const v1 = V[bi], v2 = V[(bi + 1) % 4];
  let nx = N[bi][0], ny = N[bi][1], sep = best - c.r;
  if (best > 0) {
    const ex = v2[0] - v1[0], ey = v2[1] - v1[1];
    const t = ((c.x - v1[0]) * ex + (c.y - v1[1]) * ey) / (ex * ex + ey * ey);
    if (t < 0 || t > 1) {
      const v = t < 0 ? v1 : v2;
      const dx = c.x - v[0], dy = c.y - v[1], d = Math.hypot(dx, dy);
      if (d > c.r + MARGIN) return null;
      nx = dx / (d || 1); ny = dy / (d || 1); sep = d - c.r;
    }
  }
  return { a, b: c, nx, ny, pts: [{ x: c.x - nx * c.r, y: c.y - ny * c.r, sep }] };
}

export function collide(a, b) {
  if (a.shape === 'box') return b.shape === 'box' ? boxBox(a, b) : boxCircle(a, b);
  return b.shape === 'box' ? boxCircle(b, a) : circleCircle(a, b);
}
