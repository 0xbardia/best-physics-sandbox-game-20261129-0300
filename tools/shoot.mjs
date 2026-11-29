// Takes the real screenshots listed in shots.json with Playwright and fails on any console/page error.
import { chromium } from '/home/bountybot/makefun-claude/node_modules/playwright/index.mjs';
import { readFileSync, mkdirSync, statSync } from 'node:fs';
import { serve } from './static-server.mjs';

const shots = JSON.parse(readFileSync(new URL('../shots.json', import.meta.url), 'utf8'));
const only = process.argv[2];
mkdirSync(new URL('../screenshots/', import.meta.url), { recursive: true });
const server = await serve(8123);
const browser = await chromium.launch();
const errors = [];
for (const s of shots) {
  if (only && !s.name.includes(only)) continue;
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`${s.name} console ${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`${s.name} pageerror: ${e.message}`));
  await page.goto('http://localhost:8123/index.html' + s.query);
  await page.waitForFunction('window.__shotReady === true', null, { timeout: 20000 });
  await page.waitForTimeout(150);
  const out = new URL('../screenshots/' + s.name, import.meta.url).pathname;
  await page.screenshot({ path: out, type: s.name.endsWith('png') ? 'png' : 'jpeg', quality: 86 });
  console.log(s.name, statSync(out).size, 'bytes');
  await page.close();
}
await browser.close(); server.close();
if (errors.length) { console.log('ERRORS\n' + errors.join('\n')); process.exit(1); }
console.log('no console errors');
