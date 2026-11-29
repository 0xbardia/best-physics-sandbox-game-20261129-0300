// Win and fail rules. judgeRun() looks at the live world once per step and returns
// null while play goes on, or { won, reason } when the run is decided.
const HOLD = { deliver: 0.6, reach: 0.25, topple: 0.4, launch: 0.8 };

const tagged = (world, tag) => world.bodies.filter((b) => b.tag === tag);
const playerBodies = (world) => world.bodies.filter((b) => !b.fixed && !b.locked && b.partId);

/** Counts the tagged bodies when a run begins so a vanished one can be noticed. */
export function countTags(world) {
  const n = {};
  for (const b of world.bodies) if (b.tag) n[b.tag] = (n[b.tag] || 0) + 1;
  return n;
}

function hold(run, key, ok, dt, need) {
  run.holds[key] = ok ? (run.holds[key] || 0) + dt : 0;
  return run.holds[key] >= need;
}

function allSleeping(world) {
  return world.bodies.every((b) => b.fixed || !b.awake || b.balloon);
}

export function goalProgress(level, run) {
  const g = level.goal, w = run.world;
  if (g.type === 'deliver') { const c = tagged(w, 'cargo')[0]; return c ? Math.max(0, Math.min(1, c.x / g.x)) : 0; }
  if (g.type === 'topple') { const n = run.tagCount.tower || 1; return 1 - tagged(w, 'tower').filter((b) => b.y < g.downY).length / n; }
  if (g.type === 'reach') { const m = Math.max(0, ...playerBodies(w).map((b) => b.x)); return Math.min(1, m / g.x); }
  if (g.type === 'survive') return Math.min(1, run.t / g.time);
  return 0;
}

export function judgeRun(level, run, dt) {
  const g = level.goal, w = run.world, t = run.t;
  if (g.type === 'none') return null;
  if (w.nanCount > 6) return { won: false, reason: 'The simulation glitched. Try a sturdier build.' };
  if (g.type === 'deliver') {
    const c = tagged(w, 'cargo')[0];
    if (!c || c.y > 760) return { won: false, reason: 'The cargo fell into the canyon.' };
    if (hold(run, 'win', c.x >= g.x, dt, HOLD.deliver)) return { won: true, reason: 'Cargo delivered.' };
    if (t > g.limit) return { won: false, reason: 'The cart never made it across.' };
    if (t > 3 && allSleeping(w)) return { won: false, reason: 'The cart is stuck.' };
  } else if (g.type === 'reach') {
    const ps = playerBodies(w);
    if (!ps.length) return { won: false, reason: 'You have nothing left to drive.' };
    if (hold(run, 'win', ps.some((b) => b.x >= g.x), dt, HOLD.reach)) return { won: true, reason: 'You reached the flag.' };
    if (ps.every((b) => b.y > 760)) return { won: false, reason: 'Everything fell into the water.' };
    if (t > g.limit) return { won: false, reason: 'Out of time.' };
    if (t > 4 && allSleeping(w)) return { won: false, reason: 'Your build stopped short of the flag.' };
  } else if (g.type === 'topple') {
    const up = tagged(w, 'tower').filter((b) => b.y < g.downY);
    if (hold(run, 'win', up.length === 0, dt, HOLD.topple)) return { won: true, reason: 'The tower is down.' };
    if (t > g.limit) return { won: false, reason: 'The tower is still standing.' };
    if (t > 2 && allSleeping(w)) return { won: false, reason: 'The tower is still standing.' };
  } else if (g.type === 'launch') {
    const idol = tagged(w, 'idol')[0];
    if (!idol || idol.y > g.failY) return { won: false, reason: 'The idol was lost.' };
    const inside = idol.x > g.x0 && idol.x < g.x1 && idol.y > g.y0 && idol.y < g.y1 + 20 && Math.hypot(idol.vx, idol.vy) < 60;
    if (hold(run, 'win', inside, dt, HOLD.launch)) return { won: true, reason: 'The idol sits on the ledge.' };
    if (t > g.limit) return { won: false, reason: 'Out of time.' };
    if (t > 2.5 && allSleeping(w)) return { won: false, reason: 'The idol landed short.' };
  } else if (g.type === 'survive') {
    const idol = tagged(w, 'idol')[0];
    if (!idol || idol.y > g.failY) return { won: false, reason: 'The idol was crushed.' };
    if (t >= g.time) return { won: true, reason: 'The idol survived the rockfall.' };
  }
  return null;
}

export function starsFor(level, spent) {
  if (level.sandbox) return 0;
  return spent <= level.stars[0] ? 3 : spent <= level.stars[1] ? 2 : 1;
}
