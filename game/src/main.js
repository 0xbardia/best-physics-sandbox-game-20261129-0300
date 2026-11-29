// Boot and the single loop: input is read each frame, the game advances in fixed 1/60 s steps,
// effects and audio follow the physics events, and the renderer paints. The title screen runs a
// looping demo of the reference builds behind it. ?shot=NAME&seed=N stages a screenshot scene.
import { Audio } from './audio.js';
import { createCamera } from './camera.js';
import { Editor } from './editor.js';
import { Effects } from './effects.js';
import { Game } from './game-state.js';
import { createInput } from './input.js';
import { LEVELS, VIEW } from './levels.js';
import { drawFrame } from './renderer.js';
import { shotFor } from './shots.js';
import { applySolution, solutionInput } from './solutions.js';
import { createUI } from './ui.js';

const STEP = 1 / 60, MAX_STEPS = 4;
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const cam = createCamera();
const game = new Game(), demo = new Game(), editor = new Editor(game), fx = new Effects(), audio = new Audio();
let cur = demo, time = 0, prevMode = 'title', demoIndex = 0, input;
const DEMOS = ['tower', 'idol', 'hills', 'leap', 'crossing'];

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  cam.dpr = dpr; canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr);
  fitView();
}
function fitView() { cam.fit(innerWidth, innerHeight, (cur.level && cur.level.view) || VIEW); }
addEventListener('resize', () => resize());

const toWorld = (x, y) => cam.toWorld(x, y);

resize();

// ---- flow ------------------------------------------------------------------------------------
function enterLevel(id) {
  game.loadLevel(id); editor.reset(); fx.reset(); cur = game; prevMode = 'build'; fitView();
  ui.setLevel(game.level); ui.showTitle(false); editor.selectPart(game.level.allow[0]); editor.update(...toWorld(input.state.x, input.state.y));
  ui.setStatus(`${game.level.name}. ${game.level.goalText}`);
}

function startDemo() {
  const id = DEMOS[demoIndex++ % DEMOS.length];
  demo.loadLevel(id); applySolution(demo, id); demo.startRun(); fx.reset(); cur = demo; fitView();
}

function showMenu() {
  game.mode = 'title'; ui.showTitle(true, game.stars); fx.reset(); startDemo(); audio.updateLoops(null, false);
}

function backToBuild() {
  if (game.mode !== 'run' && game.mode !== 'result') return;
  game.stopRun(); fx.reset(); editor.update(...toWorld(input.state.x, input.state.y));
}

function toggleRun() {
  if (game.mode === 'build') { game.startRun(); fx.reset(); audio.play('ui'); }
  else backToBuild();
}

const handlers = {
  run: toggleRun, reset: () => { backToBuild(); audio.play('ui'); }, menu: showMenu,
  mute: () => { audio.unlock(); audio.toggleMute(); },
  isMuted: () => audio.muted,
  selectPart: (id) => { audio.unlock(); backToBuild(); editor.selectPart(id); audio.play('ui'); editor.update(...editor.mouse); },
  selectTool: (id) => { audio.unlock(); backToBuild(); editor.selectTool(id); audio.play('ui'); editor.update(...editor.mouse); },
  start: (id) => { audio.unlock(); audio.play('ui'); enterLevel(id); },
  next: () => { const n = game.result && game.result.next; if (n) enterLevel(n); },
};
const ui = createUI(handlers);

function feedback(r) {
  if (!r) return;
  audio.play(r.kind === 'pick' ? 'ui' : r.kind);
  if (r.ok === false && r.reason) ui.toast(r.reason, true);
}

// ---- input -----------------------------------------------------------------------------------
input = createInput(canvas, {
  move(x, y) { const [wx, wy] = toWorld(x, y); if (game.mode === 'build') editor.update(wx, wy); else if (game.mode !== 'title') game.dragTo(wx, wy); },
  down(x, y) {
    audio.unlock(); if (game.mode === 'title') return;
    const [wx, wy] = toWorld(x, y);
    if (game.mode === 'build') feedback(editor.click(wx, wy));
    else if (!game.igniteAt(wx, wy)) game.grab(wx, wy); else audio.play('fuse');
  },
  up() { if (game.mode !== 'build') game.release(); },
  rightClick(x, y) { if (game.mode === 'build') { const [wx, wy] = toWorld(x, y); feedback(editor.erase(wx, wy)); } },
  wheel(d) { if (game.mode === 'build') { editor.rotate(d, true); editor.update(...editor.mouse); } },
  key(code, e) {
    audio.unlock();
    if (game.mode === 'title') { if (code === 'Enter' || code === 'Space') handlers.start(LEVELS[0].id); else if (code === 'KeyS') handlers.start('sandbox'); return; }
    const building = game.mode === 'build';
    switch (code) {
      case 'Space': toggleRun(); break;
      case 'Backspace': backToBuild(); break;
      case 'Escape': if (!building) backToBuild(); else if (editor.pending || editor.holding) editor.cancel(); else showMenu(); break;
      case 'KeyM': audio.toggleMute(); break;
      case 'KeyN': handlers.next(); break;
      case 'Enter': if (game.mode === 'result') { if (game.result.won && game.result.next) handlers.next(); else backToBuild(); } break;
      case 'KeyE': if (game.mode !== 'build' && game.igniteAll()) audio.play('fuse'); break;
      default: if (building) buildKey(code, e);
    }
  },
});

function buildKey(code, e) {
  const digit = code.startsWith('Digit') ? code.slice(5) : code === 'Minus' ? '-' : null;
  if (digit) { const id = editor.partForKey(digit); if (id) { editor.selectPart(id); audio.play('ui'); } }
  else if (code === 'KeyR') editor.rotate(e.shiftKey ? -1 : 1, e.shiftKey);
  else if (code === 'KeyZ') { if (game.undo()) audio.play('delete'); }
  else if (code === 'KeyX') feedback(editor.erase(...editor.mouse));
  else if (code === 'KeyQ') editor.selectTool('grab');
  else if (code === 'KeyH') editor.selectTool('hinge');
  else if (code === 'KeyJ') editor.selectTool('rope');
  else if (code === 'KeyK') editor.selectTool('spring');
  else return;
  editor.update(...editor.mouse);
}

// ---- simulation ------------------------------------------------------------------------------
function controls() {
  const k = input.isDown;
  return { drive: (k('KeyD') || k('ArrowRight') ? 1 : 0) - (k('KeyA') || k('ArrowLeft') ? 1 : 0), thrust: k('KeyW') || k('ArrowUp') };
}

function simStep(scripted) {
  const g = cur;
  if (g.mode === 'run' || g.mode === 'result') {
    const events = g.step(STEP, scripted ? scripted(g) : controls());
    for (const e of events) { fx.handle(e); soundFor(e); }
    fx.emitFromWorld(g.run.world, STEP);
  }
  fx.update(STEP);
  if (g.mode !== prevMode) {
    if (g.mode === 'result') { audio.play(g.result.won ? 'win' : 'fail'); ui.setStatus(`${g.result.won ? 'Cleared' : 'Failed'}: ${g.result.reason}`); }
    prevMode = g.mode;
  }
}

function soundFor(e) {
  if (e.type === 'impact') audio.play('impact', e);
  else if (e.type === 'explode') audio.play('explode');
  else if (e.type === 'break') audio.play('snap');
  else if (e.type === 'shatter') audio.play(e.body.balloon ? 'pop' : 'snap');
}

let last = performance.now(), acc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  acc += Math.min(0.1, (now - last) / 1000); last = now;
  let n = 0;
  const title = game.mode === 'title';
  while (acc >= STEP && n++ < MAX_STEPS) {
    if (title) demoStep(); else simStep();
    acc -= STEP;
  }
  if (acc >= STEP) acc = 0;
  render(title);
  audio.updateLoops(cur.run ? cur.run.world : null, !title && cur.mode === 'run');
}

function demoStep() {
  if (cur !== demo || demo.mode === 'build') startDemo();
  const id = demo.level.id;
  simStep((g) => solutionInput(id, g, g.run.t));
  if (demo.mode === 'result' && demo.run.t > 0 && (demo.run.resultT = (demo.run.resultT || 0) + STEP) > 2.5) startDemo();
  else if (demo.run && demo.run.t > 14) startDemo();
}

function render(title) {
  const g = title ? demo : game;
  fx.floorY = 540;
  const sh = fx.shake; cam.shakeX = (Math.random() - 0.5) * sh; cam.shakeY = (Math.random() - 0.5) * sh;
  time += 1 / 60;
  drawFrame(ctx, cam, g, title ? null : editor, fx, time);
  if (!title) ui.update(game, editor);
}

// ---- screenshot hook -------------------------------------------------------------------------
function runShot(name) {
  const s = shotFor(name);
  ui.showTitle(false); enterLevel(s.level);
  if (s.build) for (const [type, x, y] of s.build) game.place({ type, x, y, ang: 0 }); else applySolution(game, s.level);
  if (s.ghost) { editor.selectPart(s.ghost.type); editor.rot = s.ghost.rot || 0; editor.update(s.ghost.x, s.ghost.y); }
  const id = s.level;
  if (s.steps || s.untilResult || s.untilBreak) {
    game.startRun(); fx.reset();
    const script = (g) => solutionInput(id, g, g.run.t);
    const joints0 = game.run.world.joints.length;
    for (let i = 0; i < (s.steps || 3000) && !(s.untilResult && game.mode === 'result') && !(s.untilBreak && game.run.world.joints.length < joints0); i++) simStep(script);
    for (let i = 0; i < (s.extra || 0); i++) simStep(script);
  }
  time = 3.2;
  let painted = 0;
  const paint = () => { cam.shakeX = cam.shakeY = 0; drawFrame(ctx, cam, game, game.mode === 'build' ? editor : null, fx, time); ui.update(game, editor); if (++painted < 3) requestAnimationFrame(paint); else window.__shotReady = true; };
  requestAnimationFrame(paint);
}

window.__rr = { game, cam, editor, fx, audio };
if (shot) runShot(shot);
else { showMenu(); requestAnimationFrame(frame); }
