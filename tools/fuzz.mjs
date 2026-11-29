// Chaos test: random heavy sandbox builds with TNT, rockets and wheels. Reports NaN removals and step time.
import { Game } from '../game/src/game-state.js';
import { PART_ORDER } from '../game/src/parts-catalog.js';
import { createRng } from '../game/src/rng.js';

let worst = 0, nans = 0;
for (let seed = 1; seed <= 12; seed++) {
  const rnd = createRng(seed), g = new Game(); g.loadLevel('sandbox');
  let placed = 0;
  for (let i = 0; i < 400 && placed < 140; i++) {
    const type = PART_ORDER[Math.floor(rnd() * PART_ORDER.length)];
    const r = g.place({ type, x: Math.round(rnd() * 66) * 20 + 40, y: Math.round(rnd() * 20) * 20 + 140, ang: Math.floor(rnd() * 8) * Math.PI / 4 });
    if (r.ok) placed++;
  }
  g.startRun(); g.igniteAll();
  let t0 = performance.now(), maxStep = 0;
  for (let i = 0; i < 60 * 15; i++) { const a = performance.now(); g.step(1 / 60, { drive: i % 200 < 100 ? 1 : -1, thrust: i % 300 < 150 }); maxStep = Math.max(maxStep, performance.now() - a); }
  const w = g.run.world; nans += w.nanCount; worst = Math.max(worst, maxStep);
  const bad = w.bodies.filter((b) => !Number.isFinite(b.x + b.y)).length;
  console.log('seed', seed, 'placed', placed, 'bodies left', w.bodies.length, 'nan', w.nanCount, 'nonfinite', bad, 'maxStep ms', maxStep.toFixed(1), 'avg', ((performance.now() - t0) / 900).toFixed(2));
}
console.log('total nan', nans, 'worst step ms', worst.toFixed(1));
