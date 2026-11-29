// A rigid body: an oriented box or a circle with mass, velocity and gameplay flags.
let nextBodyId = 1;

export function makeBody(o) {
  const b = {
    id: nextBodyId++, shape: o.shape, x: o.x, y: o.y, angle: o.angle || 0, vx: 0, vy: 0, w: 0,
    hw: o.hw || 0, hh: o.hh || 0, r: o.r || 0, fixed: !!o.fixed,
    friction: o.friction ?? 0.6, restitution: o.restitution ?? 0.1,
    material: o.material || 'wood', part: o.part || null, partId: o.partId ?? 0,
    hp: o.hp ?? 100, maxHp: o.hp ?? 100, tough: o.tough ?? 700,
    awake: true, sleepT: 0, group: 0, cos: 1, sin: 0,
    gravityScale: o.gravityScale ?? 1, linDamp: o.linDamp ?? 0.02, angDamp: o.angDamp ?? 0.05,
    thrust: o.thrust || 0, lift: o.lift || 0, firing: false, motorTorque: o.motorTorque || 30000, motor: o.motor || 0, motorAuto: o.motorAuto || 0,
    bomb: !!o.bomb, fuse: -1, balloon: !!o.balloon, locked: !!o.locked, tag: o.tag || null,
    fx: 0, fy: 0, ft: 0, dmgDv: 0, minX: 0, maxX: 0, minY: 0, maxY: 0, flash: 0,
  };
  const area = b.shape === 'circle' ? Math.PI * b.r * b.r : 4 * b.hw * b.hh;
  const mass = b.fixed ? 0 : area * (o.density ?? 1) * 0.001;
  b.mass = mass;
  b.invMass = mass > 0 ? 1 / mass : 0;
  const inertia = b.shape === 'circle' ? 0.5 * mass * b.r * b.r : (mass * (4 * b.hw * b.hw + 4 * b.hh * b.hh)) / 12;
  b.invI = inertia > 0 ? 1 / inertia : 0;
  updateBody(b);
  return b;
}

/** Refresh the cached rotation and bounding box after the pose changes. */
export function updateBody(b) {
  b.cos = Math.cos(b.angle); b.sin = Math.sin(b.angle);
  let ex, ey;
  if (b.shape === 'circle') ex = ey = b.r;
  else { ex = Math.abs(b.cos) * b.hw + Math.abs(b.sin) * b.hh; ey = Math.abs(b.sin) * b.hw + Math.abs(b.cos) * b.hh; }
  b.minX = b.x - ex - 2; b.maxX = b.x + ex + 2; b.minY = b.y - ey - 2; b.maxY = b.y + ey + 2;
}

export function wakeBody(b) { if (!b.fixed) { b.awake = true; b.sleepT = 0; } }

export function localToWorld(b, lx, ly) {
  return [b.x + lx * b.cos - ly * b.sin, b.y + lx * b.sin + ly * b.cos];
}
export function worldToLocal(b, wx, wy) {
  const dx = wx - b.x, dy = wy - b.y;
  return [dx * b.cos + dy * b.sin, -dx * b.sin + dy * b.cos];
}

export function pointInBody(b, px, py) {
  const [lx, ly] = worldToLocal(b, px, py);
  return b.shape === 'circle' ? lx * lx + ly * ly <= b.r * b.r : Math.abs(lx) <= b.hw && Math.abs(ly) <= b.hh;
}
