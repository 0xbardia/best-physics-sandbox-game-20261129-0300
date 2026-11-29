import { build, simulate } from './harness.mjs';
const deck = (type) => [360, 480, 600, 720, 840].map((x) => [type, x, 370]);
const variants = {
  flatWood: deck('wood'),
  strutWood: [...deck('wood'), ['wood', 365, 425, -45], ['wood', 835, 425, 45]],
  strutSteel: [...deck('wood'), ['steel', 365, 425, -45], ['steel', 835, 425, 45]],
  strut2: [...deck('wood'), ['wood', 365, 425, -45], ['wood', 835, 425, 45], ['wood', 440, 480, -45],  ['wood', 760, 480, 45]],
  steelDeckStrut: [...deck('steel').slice(0,5)],
  woodArch: [...deck('wood'), ['wood', 365, 425, -45], ['wood', 835, 425, 45],['short', 440, 440, -45], ['short', 760, 440, 45],['short',600,440,0]],
};
for (const [k, parts] of Object.entries(variants)) {
  const { g, bad } = build('crossing', parts);
  const r = simulate(g, 12);
  console.log(k, 'cost', g.cost, bad, r.result && r.result.won, r.result && r.result.reason, 'stress', r.maxStress.toFixed(2), 'joints', r.broken, g.bp.joints.length);
}
