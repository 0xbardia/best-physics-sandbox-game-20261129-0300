// Composes one frame: sky, water, terrain, build zone, goal, shadows, parts, links with stress
// glow, particles, the placement ghost and the screen-flash overlay.
import { LEVELS } from './levels.js';
import { describeBody, describePart, drawPart, drawShadow } from './render-parts.js';
import { drawBlueprintLinks, drawGhostTint, drawGoal, drawSky, drawTerrain, drawWater, drawWorldLinks, drawZone } from './render-scene.js';

const LAYER = { balloon: 0, rocket: 1, wheel: 3, motor: 3, bomb: 4, idol: 4, ball: 4 };
const layer = (type) => LAYER[type] ?? 2;

function collectParts(game, time) {
  const out = [];
  if (game.mode === 'build' || !game.run) {
    for (const p of game.bp.parts) if (p.type !== 'terrain') out.push(describePart(p));
  } else {
    for (const b of game.run.world.bodies) if (b.part && b.part !== 'terrain') out.push(describeBody(b, time));
  }
  out.sort((a, b) => layer(a.type) - layer(b.type) || a.id - b.id);
  return out;
}

export function drawFrame(ctx, cam, game, editor, fx, time) {
  const level = game.level, dpr = cam.dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const sky = Math.max(0, LEVELS.indexOf(level));
  drawSky(ctx, cam.w, cam.h, sky, time, cam.shakeX + cam.view.x0);
  cam.apply(ctx);
  drawWater(ctx, level, cam.view, time);
  const rocks = game.bp.parts.filter((p) => p.type === 'terrain');
  for (const p of rocks) drawTerrain(ctx, p, cam.view, rocks);
  const building = game.mode === 'build';
  if (building) drawZone(ctx, level, time);
  drawGoal(ctx, level, game.run, time);
  const parts = collectParts(game, time);
  for (const o of parts) drawShadow(ctx, o);
  if (building) drawBlueprintLinks(ctx, game.bp); else if (game.run) drawWorldLinks(ctx, game.run.world, time);
  for (const o of parts) drawPart(ctx, { ...o, t: time });
  if (game.run && !building) drawWorldLinks(ctx, { joints: game.run.world.joints.filter((j) => j.stress >= 0.3) }, time);
  fx.draw(ctx);
  if (building && editor) drawEditorOverlay(ctx, cam, editor);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (fx.flashT > 0) { ctx.fillStyle = `rgba(255,240,210,${fx.flashT * 1.6})`; ctx.fillRect(0, 0, cam.w, cam.h); }
  if (building && editor && editor.ghost && !editor.ghost.ev.ok && editor.ghost.ev.reason) {
    const [sx, sy] = cam.toScreen(editor.ghost.part.x, editor.ghost.part.y);
    ctx.font = '800 15px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.fillStyle = '#ff9a8a';
    ctx.strokeText(editor.ghost.ev.reason, sx, sy - 34); ctx.fillText(editor.ghost.ev.reason, sx, sy - 34);
  }
}

function drawEditorOverlay(ctx, cam, editor) {
  const g = editor.ghost;
  if (g) {
    const o = describePart({ ...g.part, id: 1 });
    drawPart(ctx, { ...o, alpha: g.ev.ok ? 0.75 : 0.45 });
    drawGhostTint(ctx, g.ev.ok, o.r ? 'circle' : 'box', o);
    if (g.ev.ok) for (const l of g.ev.links) { ctx.fillStyle = '#fff'; ctx.strokeStyle = '#2b9d5a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(l.x, l.y, 5, 0, 6.283); ctx.fill(); ctx.stroke(); }
  } else if (editor.hover) {
    const o = describePart(editor.hover);
    drawGhostTint(ctx, editor.tool !== 'delete', o.r ? 'circle' : 'box', o);
  }
  if (editor.pending) {
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.setLineDash([6, 5]); ctx.beginPath(); ctx.moveTo(editor.pending[0], editor.pending[1]); ctx.lineTo(editor.mouse[0], editor.mouse[1]); ctx.stroke(); ctx.setLineDash([]);
  }
}
