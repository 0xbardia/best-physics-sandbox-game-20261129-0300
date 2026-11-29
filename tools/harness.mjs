// Headless helpers: build a level from a list of placements with the real rules, then run it.
import { Game } from '../game/src/game-state.js';

export function build(levelId, parts, { verbose = false } = {}) {
  const g = new Game(); g.loadLevel(levelId);
  const bad = [];
  for (const p of parts) {
    const r = g.place({ type: p[0], x: p[1], y: p[2], ang: ((p[3] || 0) * Math.PI) / 180 });
    if (!r.ok) bad.push(`${p[0]}@${p[1]},${p[2]}: ${r.reason}`);
  }
  if (verbose && bad.length) console.log('REJECTED', bad);
  return { g, bad };
}

export function simulate(g, seconds, { keys = (t) => ({}), onStep, ignite = null } = {}) {
  g.startRun();
  let maxStress = 0, worst = 0;
  for (let i = 0; i < seconds * 60 && g.mode === 'run'; i++) {
    const t = i / 60;
    if (ignite !== null && Math.abs(t - ignite) < 1 / 120) g.igniteAll();
    g.step(1 / 60, keys(t));
    if (onStep) onStep(g, t);
    for (const j of g.run.world.joints) if (j.stress > maxStress) maxStress = j.stress;
  }
  return { mode: g.mode, result: g.result, maxStress, t: g.run.t, broken: g.run.world.joints.length, nan: g.run.world.nanCount };
}
