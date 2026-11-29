import { build, simulate } from './harness.mjs';
export function trace(level, parts, secs, opts = {}, every = 0.5, pick = (b) => !b.fixed) {
  const { g, bad } = build(level, parts); if (bad.length) console.log('bad', bad);
  simulate(g, secs, { ...opts, onStep: (gg, t) => {
    if (Math.abs((t / every) - Math.round(t / every)) < 1e-6) console.log(t.toFixed(1), gg.run.world.bodies.filter(pick).map((b) => `${b.part}${b.tag ? ':' + b.tag : ''}(${b.x | 0},${b.y | 0}${b.awake ? '' : 'z'})`).join(' '));
  } });
  console.log(g.mode, g.result && g.result.reason);
}
