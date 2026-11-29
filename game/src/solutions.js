// Reference builds, one per level: [type, x, y, degrees]. They feed the demo screenshots (shots.js)
// and the headless solvability check (tools/verify-levels.mjs), so every level is proven winnable.
const deck = [360, 480, 600, 720, 840].map((x) => ['wood', x, 370]);

export const SOLUTIONS = {
  crossing: { parts: [...deck, ['wood', 365, 425, -45], ['wood', 835, 425, 45]] },
  hills: { parts: [['wood', 200, 510], ['wood', 200, 490], ['motor', 150, 516], ['motor', 250, 516], ['wheel', 200, 516]], drive: 1 },
  tower: { parts: [0, 1, 2, 3, 4].map((i) => ['crate', 800, 520 - i * 40]).concat([['bomb', 800, 300], ['bomb', 800, 260]]), ignite: 0.6 },
  idol: { parts: [['crate', 120, 520], ['bomb', 120, 440]], ignite: 1.5 },
  shelter: { parts: [['steel', 650, 470, 90], ['steel', 750, 470, 90], ['steel', 700, 350], ['wood', 620, 350], ['wood', 780, 350]] },
  leap: { parts: [['crate', 200, 420], ['rocket', 160, 420, -10], ['rocket', 240, 420, -10], ['balloon', 200, 375], ['balloon', 150, 375]], thrust: true },
};

/** Place a reference build into a Game in build mode. Returns the placement rejections. */
export function applySolution(game, id) {
  const sol = SOLUTIONS[id], bad = [];
  for (const [type, x, y, deg] of sol.parts) {
    const r = game.place({ type, x, y, ang: ((deg || 0) * Math.PI) / 180 });
    if (!r.ok) bad.push(`${type}@${x},${y}: ${r.reason}`);
  }
  return bad;
}

/** The controls a script of this solution applies at time t of a run. */
export function solutionInput(id, game, t) {
  const sol = SOLUTIONS[id];
  if (sol.ignite !== undefined && game.run && !game.run.ignited && t >= sol.ignite) { game.run.ignited = true; game.igniteAll(); }
  return { drive: sol.drive || 0, thrust: !!sol.thrust };
}
