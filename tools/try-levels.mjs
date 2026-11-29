import { build, simulate } from './harness.mjs';
const D = (k, lv, parts, secs, opts) => { const { g, bad } = build(lv, parts); const r = simulate(g, secs, opts); console.log(k, 'cost', g.cost, bad.join(';'), r.result && r.result.won, r.result && r.result.reason, 't', r.t.toFixed(1)); return g; };
const thr = { keys: () => ({ thrust: true }) };
for (const y of [300, 260, 220]) D('rocketCrate y'+y, 'tower', [['crate', 700, y], ['rocket', 730, y]], 12, thr);
D('rocket2', 'tower', [['crate', 700, 300], ['rocket', 730, 300], ['crate', 660, 300], ['rocket',690,280]], 12, thr);
D('rocketSteel', 'tower', [['steel', 600, 300], ['rocket', 690, 300],['rocket',690, 320]], 12, thr);
D('leap1', 'leap', [['crate', 200, 420], ['rocket', 240, 400, -45]], 20, thr);
D('leap2', 'leap', [['crate', 200, 400], ['rocket', 232, 400,-30]], 20, thr);
D('leapCar', 'leap', [['wood', 200, 410], ['motor', 160, 416], ['motor', 240, 416],['rocket',255,410]], 20, { keys: () => ({ thrust: true, drive: 1 }) });
