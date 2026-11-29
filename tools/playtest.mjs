// Drives the real page with mouse and keyboard: title, level select, placing parts by clicking,
// rotate/undo/delete, running, driving, results, next level, sandbox. Fails on any page error.
import { chromium } from '/home/bountybot/makefun-claude/node_modules/playwright/index.mjs';
import { serve } from './static-server.mjs';

const server = await serve(8124);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
const errors = [];
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errors.push(`console ${m.type()}: ${m.text()}`); });
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
await page.goto('http://localhost:8124/index.html');
await page.waitForTimeout(1500);
await page.screenshot({ path: '/tmp/title.png' });
const w2s = (x, y) => page.evaluate(([x, y]) => window.__rr.cam.toScreen(x, y), [x, y]);
const st = () => page.evaluate(() => ({ mode: window.__rr.game.mode, parts: window.__rr.game.bp.parts.length, cost: window.__rr.game.cost, res: window.__rr.game.result && window.__rr.game.result.reason, lvl: window.__rr.game.level && window.__rr.game.level.id }));
const check = (name, ok, extra = '') => { console.log(ok ? 'ok  ' : 'FAIL', name, extra); if (!ok) errors.push('check failed: ' + name); };

await page.click('.card[data-id="hills"]');
await page.waitForTimeout(200);
let s = await st(); check('level started in build', s.mode === 'build' && s.lvl === 'hills');
const place = async (x, y) => { const [sx, sy] = await w2s(x, y); await page.mouse.move(sx, sy); await page.mouse.down(); await page.mouse.up(); };
await page.keyboard.press('Digit1'); await place(200, 510);
await page.keyboard.press('Digit6'); await place(160, 516); await place(240, 516);
s = await st(); check('placed plank + 2 motors', s.parts === s.parts && s.cost === 15 + 90, JSON.stringify(s));
await page.keyboard.press('KeyZ'); s = await st(); check('undo', s.cost === 15 + 45);
await page.keyboard.press('Digit6'); await place(240, 516); s = await st(); check('re-place', s.cost === 105);
await page.keyboard.press('KeyR'); await page.keyboard.press('KeyR'); // rotate then right-click delete
const [dx, dy] = await w2s(200, 510); await page.mouse.move(dx, dy); await page.mouse.click(dx, dy, { button: 'right' });
s = await st(); check('right-click deletes under cursor', s.cost < 105, JSON.stringify(s));
await page.keyboard.press('KeyZ'); s = await st(); check('undo delete', s.cost === 105);
await page.keyboard.press('Space'); await page.waitForTimeout(100);
s = await st(); check('run mode', s.mode === 'run');
await page.keyboard.down('KeyD'); await page.waitForTimeout(9000); await page.keyboard.up('KeyD');
s = await st(); check('drove to the flag and won', s.mode === 'result' && /flag/i.test(s.res || ''), JSON.stringify(s));
await page.screenshot({ path: '/tmp/result.png' });
await page.keyboard.press('KeyN'); await page.waitForTimeout(200);
s = await st(); check('N goes to next level', s.lvl === 'tower' && s.mode === 'build');
await page.keyboard.press('Space'); await page.waitForTimeout(3500);
s = await st(); check('empty tower run fails cleanly', s.mode === 'result', JSON.stringify(s));
await page.keyboard.press('Backspace'); s = await st(); check('Backspace returns to build', s.mode === 'build');
await page.keyboard.press('Escape'); await page.waitForTimeout(100);
check('Esc opens menu', (await page.evaluate(() => !document.getElementById('title').hidden)));
await page.click('.card[data-id="sandbox"]'); await page.waitForTimeout(200);
await page.keyboard.press('Digit8'); await place(400, 500); await place(440, 500); await page.keyboard.press('Digit4');
for (let i = 0; i < 6; i++) await place(700 + i * 40, 520);
await page.keyboard.press('Space'); await page.keyboard.press('KeyE'); await page.waitForTimeout(2500);
await page.screenshot({ path: '/tmp/sandbox.png' });
s = await st(); check('sandbox ran', s.mode === 'run' || s.mode === 'result', JSON.stringify(s));
const nan = await page.evaluate(() => window.__rr.game.run.world.nanCount); check('no NaN bodies', nan === 0, 'nan=' + nan);
await page.keyboard.press('KeyM');
await browser.close(); server.close();
if (errors.length) { console.log('PROBLEMS\n' + errors.join('\n')); process.exit(1); }
console.log('playtest passed, no console errors');
