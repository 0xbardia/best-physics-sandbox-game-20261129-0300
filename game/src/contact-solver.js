// Sequential-impulse contact solver with friction, restitution, speculative contacts and warm starting.
const SLOP = 0.6, PUSH = 0.22, MAX_PUSH = 260;

export function prepareContacts(manifolds, cache, h) {
  const list = [];
  for (const m of manifolds) {
    const a = m.a, b = m.b;
    const old = cache.get(a.id * 100003 + b.id);
    const mu = Math.sqrt(a.friction * b.friction), e = Math.max(a.restitution, b.restitution);
    const tx = -m.ny, ty = m.nx;
    for (const p of m.pts) {
      const rax = p.x - a.x, ray = p.y - a.y, rbx = p.x - b.x, rby = p.y - b.y;
      const rnA = rax * m.ny - ray * m.nx, rnB = rbx * m.ny - rby * m.nx;
      const rtA = rax * ty - ray * tx, rtB = rbx * ty - rby * tx;
      const k = a.invMass + b.invMass;
      const c = {
        a, b, nx: m.nx, ny: m.ny, tx, ty, x: p.x, y: p.y, rax, ray, rbx, rby, sep: p.sep, mu,
        mn: 1 / (k + a.invI * rnA * rnA + b.invI * rnB * rnB), mt: 1 / (k + a.invI * rtA * rtA + b.invI * rtB * rtB),
        pn: 0, pt: 0, rest: 0, vn0: 0,
      };
      const vx = b.vx - b.w * rby - a.vx + a.w * ray, vy = b.vy + b.w * rbx - a.vy - a.w * rax;
      c.vn0 = vx * m.nx + vy * m.ny;
      if (c.vn0 < -160) c.rest = -e * c.vn0;
      if (old) for (const o of old) if ((o.x - p.x) ** 2 + (o.y - p.y) ** 2 < 100) { c.pn = o.pn; c.pt = o.pt; break; }
      list.push(c);
    }
  }
  return list;
}

function apply(c, px, py) {
  const a = c.a, b = c.b;
  a.vx -= a.invMass * px; a.vy -= a.invMass * py; a.w -= a.invI * (c.rax * py - c.ray * px);
  b.vx += b.invMass * px; b.vy += b.invMass * py; b.w += b.invI * (c.rbx * py - c.rby * px);
}

export function warmStartContacts(list) {
  for (const c of list) apply(c, c.nx * c.pn + c.tx * c.pt, c.ny * c.pn + c.ty * c.pt);
}

export function solveContacts(list, h) {
  for (const c of list) {
    const a = c.a, b = c.b;
    let vx = b.vx - b.w * c.rby - a.vx + a.w * c.ray, vy = b.vy + b.w * c.rbx - a.vy - a.w * c.rax;
    const vt = vx * c.tx + vy * c.ty;
    let lt = -vt * c.mt;
    const maxF = c.mu * c.pn, nt = Math.max(-maxF, Math.min(maxF, c.pt + lt));
    lt = nt - c.pt; c.pt = nt;
    apply(c, c.tx * lt, c.ty * lt);
    vx = b.vx - b.w * c.rby - a.vx + a.w * c.ray; vy = b.vy + b.w * c.rbx - a.vy - a.w * c.rax;
    const vn = vx * c.nx + vy * c.ny;
    let bias = 0;
    if (c.sep > 0) bias = -c.sep / h;
    else if (c.sep < -SLOP) bias = Math.min(MAX_PUSH, (PUSH * (-c.sep - SLOP)) / h);
    const target = Math.max(bias, c.rest);
    const ln = (target - vn) * c.mn;
    const np = Math.max(0, c.pn + ln);
    const d = np - c.pn; c.pn = np;
    apply(c, c.nx * d, c.ny * d);
  }
}

export function storeContacts(list, cache) {
  cache.clear();
  for (const c of list) {
    const key = c.a.id * 100003 + c.b.id;
    let arr = cache.get(key);
    if (!arr) cache.set(key, (arr = []));
    arr.push({ x: c.x, y: c.y, pn: c.pn, pt: c.pt });
  }
}
