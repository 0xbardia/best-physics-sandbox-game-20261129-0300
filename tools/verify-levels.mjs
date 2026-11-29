// Plays every reference build headlessly and checks it wins, and that an empty build does not.
import { Game } from '../game/src/game-state.js';
import { LEVELS } from '../game/src/levels.js';
import { SOLUTIONS, applySolution, solutionInput } from '../game/src/solutions.js';

let failed = 0;
for (const lv of LEVELS) {
  const g = new Game(); g.loadLevel(lv.id);
  const bad = applySolution(g, lv.id);
  g.startRun();
  for (let i = 0; i < 60 * 40 && g.mode === 'run'; i++) g.step(1 / 60, solutionInput(lv.id, g, i / 60));
  const ok = g.result && g.result.won && !bad.length;
  if (!ok) failed++;
  const e = new Game(); e.loadLevel(lv.id); e.startRun();
  for (let i = 0; i < 60 * 40 && e.mode === 'run'; i++) e.step(1 / 60, {});
  const emptyWins = e.result && e.result.won;
  if (emptyWins) failed++;
  console.log(ok ? 'WIN ' : 'FAIL', lv.id.padEnd(9), 'cost', g.cost, 'stars', g.result && g.result.stars, 't', g.run.t.toFixed(1), bad.join(';'), 'empty build:', emptyWins ? 'WINS (bad)' : (e.result ? e.result.reason : 'unresolved'), 'nan', g.run.world.nanCount);
}
process.exit(failed ? 1 : 0);
