// DOM interface: the HUD (goal, budget bar, run button), the bottom toolbar of parts and tools,
// the result card, the title screen with level select, and toasts. It only reads state and
// calls the handlers main.js gives it.
import { LEVELS, SANDBOX } from './levels.js';
import { PARTS, TOOLS } from './parts-catalog.js';
import { describePart, drawPart } from './render-parts.js';
import { starsFor } from './goals.js';

const KEYS = '1234567890-';
const starsHtml = (n, total = 3) => '★'.repeat(n) + `<i>${'★'.repeat(total - n)}</i>`;

function partIcon(type) {
  const c = document.createElement('canvas'); c.width = c.height = 92;
  const ctx = c.getContext('2d'), p = describePart({ type, x: 0, y: 0, id: 3 }), size = Math.max(p.w, p.h, p.r * 2) || 40;
  const s = Math.min(1.6, 76 / size);
  ctx.translate(46, 46); ctx.scale(s, s); drawPart(ctx, { ...p });
  return c;
}

function toolIcon(id) {
  const c = document.createElement('canvas'); c.width = c.height = 92;
  const x = c.getContext('2d'); x.translate(46, 46); x.lineCap = 'round'; x.lineJoin = 'round';
  x.strokeStyle = '#fff'; x.fillStyle = '#fff'; x.lineWidth = 6;
  if (id === 'grab') { x.beginPath(); x.moveTo(-26, 0); x.lineTo(26, 0); x.moveTo(0, -26); x.lineTo(0, 26); x.stroke(); for (const [a, b] of [[-26, 0], [26, 0], [0, -26], [0, 26]]) { x.beginPath(); x.arc(a, b, 6, 0, 6.3); x.fill(); } }
  else if (id === 'delete') { x.strokeStyle = '#ff6a5a'; x.lineWidth = 9; x.beginPath(); x.moveTo(-22, -22); x.lineTo(22, 22); x.moveTo(22, -22); x.lineTo(-22, 22); x.stroke(); }
  else if (id === 'hinge') { x.fillStyle = '#ffd24a'; x.strokeStyle = '#222'; x.lineWidth = 5; x.beginPath(); x.arc(0, 0, 18, 0, 6.3); x.fill(); x.stroke(); x.fillStyle = '#222'; x.beginPath(); x.arc(0, 0, 6, 0, 6.3); x.fill(); }
  else if (id === 'rope') { x.strokeStyle = '#e8d3a0'; x.lineWidth = 7; x.beginPath(); x.moveTo(-28, -16); x.bezierCurveTo(-4, 30, 4, 30, 28, -16); x.stroke(); }
  else { x.lineWidth = 6; x.beginPath(); x.moveTo(-30, 0); for (let i = 1; i <= 6; i++) x.lineTo(-30 + i * 10, i % 2 ? -16 : 16); x.lineTo(30, 0); x.stroke(); }
  return c;
}

export function createUI(h) {
  const $ = (id) => document.getElementById(id);
  const el = { hud: $('hud'), toolbar: $('toolbar'), result: $('result'), title: $('title'), toast: $('toast'), status: $('status') };
  let toastTimer = 0, lastKey = '';
  const cache = {};
  const set = (key, node, html) => { if (cache[key] !== html) { cache[key] = html; node.innerHTML = html; } };

  el.hud.innerHTML = `<div class="goal"><div class="tag" id="h-tag"></div><div class="goaltext" id="h-goal"></div></div>
    <div class="budget"><div class="row"><span class="label">BUDGET</span><span class="stars" id="h-stars"></span><span class="money" id="h-money"></span></div>
    <div class="bar"><div class="fill" id="h-fill"></div><div id="h-ticks"></div></div></div>
    <div class="actions"><button class="btn run" id="b-run"></button><button class="btn" id="b-reset">RESET<small>BACKSPACE</small></button><button class="btn" id="b-menu">MENU<small>ESC</small></button><button class="btn" id="b-mute">SOUND<small>M</small></button></div>
    <div class="progress" id="h-prog"></div>`;
  $('b-run').onclick = () => h.run(); $('b-reset').onclick = () => h.reset(); $('b-menu').onclick = () => h.menu(); $('b-mute').onclick = () => h.mute();

  function setLevel(lv) {
    lastKey = ''; Object.keys(cache).forEach((k) => delete cache[k]);
    $('h-tag').textContent = lv.sandbox ? 'SANDBOX' : `LEVEL ${LEVELS.indexOf(lv) + 1} · ${lv.name}`;
    $('h-goal').textContent = lv.goalText;
    $('h-ticks').innerHTML = lv.sandbox ? '' : [lv.stars[0], lv.stars[1]].map((s, i) => `<div class="tick" style="left:${(s / lv.budget) * 100}%"><b>${i ? '★★' : '★★★'}</b></div>`).join('');
    const slots = lv.allow.map((id, i) => {
      const d = PARTS[id];
      return `<button class="slot" data-part="${id}" title="${d.blurb}"><span class="key">${KEYS[i]}</span><span class="ic"></span><span class="nm">${d.name}</span><span class="cost">$${d.cost}</span></button>`;
    }).join('');
    const tools = TOOLS.map((t) => `<button class="slot tool" data-tool="${t.id}" title="${t.blurb}"><span class="key">${t.key}</span><span class="ic"></span><span class="nm">${t.name.split(' ')[0]}</span><span class="cost">${t.cost ? '$' + t.cost : '&nbsp;'}</span></button>`).join('');
    el.toolbar.innerHTML = `<div class="hint" id="t-hint"></div><div class="row">${tools}<div class="sep"></div>${slots}</div>`;
    el.toolbar.querySelectorAll('.slot').forEach((b) => {
      b.querySelector('.ic').replaceWith(b.dataset.part ? partIcon(b.dataset.part) : toolIcon(b.dataset.tool));
      b.onclick = () => (b.dataset.part ? h.selectPart(b.dataset.part) : h.selectTool(b.dataset.tool));
    });
  }

  function toast(msg, bad = false) {
    el.toast.textContent = msg; el.toast.className = 'show' + (bad ? ' bad' : '');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.toast.className = bad ? 'bad' : ''; }, 1600);
  }

  function update(game, editor) {
    const lv = game.level;
    if (!lv) return;
    const running = game.mode === 'run' || game.mode === 'result';
    const cost = game.cost, left = lv.budget - cost;
    set('money', $('h-money'), `$${left}<small> left</small>`);
    $('h-fill').style.width = `${Math.min(100, (cost / lv.budget) * 100)}%`;
    set('stars', $('h-stars'), lv.sandbox ? '' : starsHtml(starsFor(lv, cost)));
    const run = $('b-run');
    set('run', run, running ? 'STOP<small>SPACE</small>' : 'RUN<small>SPACE</small>'); run.classList.toggle('stop', running);
    $('h-prog').style.width = running ? `${Math.round(game.progress() * 100)}%` : '0%';
    set('mute', $('b-mute'), `${h.isMuted() ? 'MUTED' : 'SOUND'}<small>M</small>`);
    el.toolbar.querySelectorAll('.slot').forEach((b) => {
      const sel = b.dataset.part ? editor.tool === 'part' && editor.partId === b.dataset.part : editor.tool === b.dataset.tool;
      b.classList.toggle('sel', sel && !running);
      b.classList.toggle('dim', running || (b.dataset.part ? PARTS[b.dataset.part].cost > left : false));
    });
    let hint = lv.hint;
    if (running) hint = game.run.world.bodies.some((b) => b.bomb) ? '<b>E</b> lights TNT · <b>A / D</b> drive motors · <b>W</b> fires rockets · drag bodies with the mouse' : '<b>A / D</b> drive motors · <b>W</b> fires rockets · drag bodies with the mouse';
    else if (editor.tool === 'rope' || editor.tool === 'spring') hint = editor.pending ? 'Click a second part to finish the link · Esc cancels' : 'Click a first part, then a second part';
    else if (editor.tool === 'hinge') hint = 'Click a weld dot to turn it into a free hinge';
    else if (editor.ghost && !editor.ghost.ev.ok) hint = `<b>Cannot place:</b> ${editor.ghost.ev.reason}`;
    set('hint', $('t-hint'), `<span>${hint}</span><span class="keys">R rotate · Z undo · X / right-click delete · Space run · M mute</span>`);
    const res = game.result, rk = res ? `${lv.id}${res.won}${res.stars}` : '';
    if (rk === lastKey) return;
    lastKey = rk;
    if (!res) { el.result.hidden = true; return; }
    el.result.hidden = false; el.result.className = res.won ? 'win' : 'fail';
    const nextBtn = res.won && res.next ? '<button class="btn run" id="r-next">NEXT LEVEL<small>N</small></button>' : '';
    el.result.innerHTML = `<h2>${lv.sandbox ? 'DONE' : res.won ? 'LEVEL CLEARED' : 'NOT QUITE'}</h2>${res.won && !lv.sandbox ? `<div class="big">${starsHtml(res.stars)}</div>` : ''}
      <p>${res.reason}${res.won ? ` Spent $${res.spent} of $${lv.budget} in ${res.time.toFixed(1)}s.` : ' Tweak your build and try again.'}</p>
      <div class="btns">${nextBtn}<button class="btn ${res.won && res.next ? '' : 'run'}" id="r-retry">${res.won ? 'EDIT' : 'TRY AGAIN'}<small>BACKSPACE</small></button><button class="btn" id="r-menu">MENU</button></div>`;
    const nb = $('r-next'); if (nb) nb.onclick = () => h.next();
    $('r-retry').onclick = () => h.reset(); $('r-menu').onclick = () => h.menu();
  }

  function showTitle(show, stars = {}) {
    el.title.hidden = !show; el.hud.style.visibility = el.toolbar.style.visibility = show ? 'hidden' : 'visible';
    if (!show) return;
    const card = (lv, i) => `<button class="card ${lv.sandbox ? 'sandbox' : ''}" data-id="${lv.id}"><div class="n">${lv.sandbox ? 'FREE PLAY' : 'LEVEL ' + (i + 1)}</div><div class="t">${lv.name}</div><div class="d">${lv.short}</div><div class="s">${lv.sandbox ? '&nbsp;' : starsHtml(stars[lv.id] || 0)}</div></button>`;
    el.title.innerHTML = `<h1>RUBBLE <span>&amp;</span> RIGGING</h1><div class="sub">Build it. Run it. Watch it hold, or watch it fall.</div>
      <div class="cards">${LEVELS.map(card).join('')}${card(SANDBOX, 0)}</div>
      <div class="foot">Mouse: place, drag, right-click delete · Keys: 1-0 parts, R rotate, Space run, A/D drive, W rockets, E ignite, Z undo, M mute</div>`;
    el.title.querySelectorAll('.card').forEach((b) => { b.onclick = () => h.start(b.dataset.id); });
  }

  return { setLevel, update, toast, showTitle, setStatus: (t) => { el.status.textContent = t; } };
}
