// Paints everything behind and around the parts: parallax sky, terrain, water, build zone, goal
// markers, links (welds, hinges, ropes, springs) with stress colouring, and the placement ghost.
import { createRng } from './rng.js';
import { stressColor } from './vec.js';
import { jointPoints } from './joints.js';
import { surfaceY } from './levels.js';

const SKIES = [
  { top: '#3b78c9', mid: '#8fc4ea', low: '#ffe9c2', sun: '#fff6d8', far: '#7fa6c8', near: '#5b86a8' },
  { top: '#3a2f6b', mid: '#d0668a', low: '#ffb877', sun: '#ffe2a0', far: '#8a5b86', near: '#5e3f6c' },
  { top: '#1f2d5c', mid: '#6d4b8d', low: '#f08a6a', sun: '#ffd09a', far: '#5a4577', near: '#3c2f58' },
];

function ridge(ctx, w, base, amp, seed, color, shift) {
  const rnd = createRng(seed);
  const ph = [rnd() * 6, rnd() * 6, rnd() * 6];
  ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, base + 400);
  for (let x = 0; x <= w + 20; x += 20) {
    const u = x + shift;
    ctx.lineTo(x, base - amp * (0.55 * Math.sin(u * 0.006 + ph[0]) + 0.3 * Math.sin(u * 0.017 + ph[1]) + 0.15 * Math.sin(u * 0.043 + ph[2]) + 0.6));
  }
  ctx.lineTo(w, base + 400); ctx.fill();
}

export function drawSky(ctx, w, h, skyIndex, time, camShift) {
  const s = SKIES[skyIndex % SKIES.length];
  const g = ctx.createLinearGradient(0, 0, 0, h * 0.8);
  g.addColorStop(0, s.top); g.addColorStop(0.55, s.mid); g.addColorStop(1, s.low);
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  const sx = w * 0.78 - camShift * 0.2, sy = h * 0.3;
  const sg = ctx.createRadialGradient(sx, sy, 4, sx, sy, 170);
  sg.addColorStop(0, s.sun); sg.addColorStop(0.2, 'rgba(255,240,200,0.55)'); sg.addColorStop(1, 'rgba(255,230,180,0)');
  ctx.fillStyle = sg; ctx.fillRect(sx - 180, sy - 180, 360, 360);
  const rnd = createRng(skyIndex * 31 + 7);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 6; i++) {
    const cx = ((rnd() * (w + 400) + time * (6 + i * 2.5) - camShift * 0.1) % (w + 400)) - 200, cy = 90 + rnd() * h * 0.28, cw = 70 + rnd() * 90;
    for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.ellipse(cx + k * cw * 0.28, cy - Math.sin(k * 1.4) * 8, cw * 0.32, cw * 0.14, 0, 0, 6.283); ctx.fill(); }
  }
  ridge(ctx, w, h * 0.62, 90, skyIndex + 3, s.far, camShift * 0.3);
  ridge(ctx, w, h * 0.7, 70, skyIndex + 9, s.near, camShift * 0.6);
}

export function drawWater(ctx, level, view, time) {
  const y = level.waterY;
  if (!y) return;
  const g = ctx.createLinearGradient(0, y, 0, y + 200);
  g.addColorStop(0, 'rgba(70,160,200,0.85)'); g.addColorStop(1, 'rgba(14,50,90,0.97)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-2000, y + 600);
  for (let x = -2000; x <= 3400; x += 20) ctx.lineTo(x, y + Math.sin(x * 0.03 + time * 2) * 3 + Math.sin(x * 0.011 - time) * 4);
  ctx.lineTo(3400, y + 600); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 2; ctx.beginPath();
  for (let x = -2000; x <= 3400; x += 20) { const yy = y + Math.sin(x * 0.03 + time * 2) * 3 + Math.sin(x * 0.011 - time) * 4; if (x === -2000) ctx.moveTo(x, yy); else ctx.lineTo(x, yy); }
  ctx.stroke();
}

function covers(q, x, y) {
  const dx = x - q.x, dy = y - q.y, c = Math.cos(q.ang || 0), sn = Math.sin(q.ang || 0);
  return Math.abs(dx * c + dy * sn) <= q.w / 2 && Math.abs(-dx * sn + dy * c) <= q.h / 2;
}

/** A rock block. Blocks that touch the view edge are stretched outward so the world seems endless. */
export function drawTerrain(ctx, p, view, all = []) {
  let hw = p.w / 2, hh = p.h / 2, cx = p.x, cy = p.y;
  if (!p.ang) {
    let x0 = p.x - hw, x1 = p.x + hw, y1 = p.y + hh;
    if (x0 <= view.x0 + 1) x0 = -3000; if (x1 >= view.x1 - 1) x1 = 4400; if (y1 >= view.y1) y1 = 3000;
    cx = (x0 + x1) / 2; hw = (x1 - x0) / 2; cy = (p.y - hh + y1) / 2; hh = (y1 - (p.y - hh)) / 2;
  }
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(p.ang || 0);
  // One world-space vertical gradient for every block, so overlapping slopes and slabs blend seamlessly.
  const sn = Math.sin(p.ang || 0), cs = Math.cos(p.ang || 0), d0 = 380 - cy, d1 = 760 - cy;
  const wg = ctx.createLinearGradient(d0 * sn, d0 * cs, d1 * sn, d1 * cs);
  wg.addColorStop(0, '#8d6d4f'); wg.addColorStop(0.45, '#6b5240'); wg.addColorStop(1, '#3a2e26');
  ctx.fillStyle = wg; ctx.fillRect(-hw, -hh, hw * 2, hh * 2);
  ctx.save(); ctx.beginPath(); ctx.rect(-hw, -hh, hw * 2, hh * 2); ctx.clip();
  const rnd = createRng((p.id || 1) * 17 + 4);
  ctx.fillStyle = 'rgba(0,0,0,0.13)';
  const rows = Math.min(14, Math.floor(hh / 14));
  for (let r = 0; r < rows; r++) { const yy = -hh + 26 + r * 30 + rnd() * 6; ctx.fillRect(-hw, yy, hw * 2, 2); }
  for (let i = 0; i < Math.min(60, hw / 10); i++) {
    const x = -hw + rnd() * hw * 2, y = -hh + 14 + rnd() * Math.min(hh * 2 - 20, 240), s = 3 + rnd() * 7;
    ctx.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(x, y, s * 1.4, s, 0, 0, 6.283); ctx.fill();
  }
  ctx.restore();
  const sn2 = Math.sin(p.ang || 0), cs2 = Math.cos(p.ang || 0);
  const from = p.ang ? -hw : Math.max(-hw, view.x0 - 60 - cx), to = p.ang ? hw : Math.min(hw, view.x1 + 60 - cx);
  for (let x = Math.floor(from / 11) * 11; x < to; x += 11) {
    const lx = x + 5.5, wx = cx + lx * cs2 + (-hh - 5) * -sn2, wy = cy + lx * sn2 + (-hh - 5) * cs2;
    if (all.some((q) => q !== p && covers(q, wx, wy))) continue;
    ctx.fillStyle = '#5fae4a'; ctx.fillRect(x, -hh, 11.5, 9);
    ctx.fillStyle = '#86d263'; ctx.fillRect(x, -hh, 11.5, 3.5);
    ctx.fillStyle = '#3f8a34'; ctx.beginPath(); ctx.moveTo(x, -hh + 8); ctx.lineTo(x + 5, -hh + 14 + ((x * 7) % 5 + 5) % 5); ctx.lineTo(x + 11, -hh + 8); ctx.fill();
  }
  ctx.restore();
}

export function drawZone(ctx, level, time) {
  const z = level.zone;
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(z.x0, z.y0, z.x1 - z.x0, z.y1 - z.y0);
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 2; ctx.setLineDash([10, 8]); ctx.lineDashOffset = -time * 14;
  ctx.strokeRect(z.x0, z.y0, z.x1 - z.x0, z.y1 - z.y0);
  ctx.setLineDash([]); ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.font = '700 13px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  ctx.fillText('BUILD ZONE', z.x0 + 8, z.y0 + 6);
  ctx.restore();
}

function flag(ctx, x, y, time, label) {
  ctx.strokeStyle = '#2b2f38'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 86); ctx.stroke();
  ctx.fillStyle = '#e63946'; ctx.beginPath(); ctx.moveTo(x, y - 86);
  for (let i = 0; i <= 8; i++) ctx.lineTo(x + i * 5.5, y - 86 + Math.sin(time * 5 + i * 0.7) * 3 * (i / 8));
  for (let i = 8; i >= 0; i--) ctx.lineTo(x + i * 5.5, y - 56 + Math.sin(time * 5 + i * 0.7) * 3 * (i / 8));
  ctx.fill();
  ctx.fillStyle = '#fff';
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2 === 0) ctx.fillRect(x + 2 + i * 10, y - 84 + j * 14 + Math.sin(time * 5 + i) * 1.2, 10, 14);
  ctx.fillStyle = '#ffd24a'; ctx.font = '800 14px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
  ctx.fillText(label, x + 24, y - 92);
}

export function drawGoal(ctx, level, run, time) {
  const g = level.goal;
  if (g.type === 'deliver' || g.type === 'reach') flag(ctx, g.x, surfaceY(level, g.x), time, g.type === 'deliver' ? 'DELIVER' : 'GOAL');
  else if (g.type === 'launch') {
    const pulse = 0.5 + 0.5 * Math.sin(time * 4);
    ctx.save(); ctx.strokeStyle = `rgba(255,214,90,${0.6 + pulse * 0.4})`; ctx.lineWidth = 3; ctx.setLineDash([12, 8]); ctx.lineDashOffset = -time * 20;
    ctx.fillStyle = `rgba(255,214,90,${0.08 + pulse * 0.08})`; ctx.fillRect(g.x0, g.y0, g.x1 - g.x0, g.y1 - g.y0); ctx.strokeRect(g.x0, g.y0, g.x1 - g.x0, g.y1 - g.y0);
    ctx.setLineDash([]); ctx.fillStyle = '#ffd24a'; ctx.font = '800 15px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('LANDING PAD', (g.x0 + g.x1) / 2, g.y0 - 8); ctx.restore();
  } else if (g.type === 'topple') {
    ctx.save(); ctx.strokeStyle = 'rgba(255,120,90,0.85)'; ctx.lineWidth = 2; ctx.setLineDash([8, 7]);
    ctx.beginPath(); ctx.moveTo(g.x0, g.downY - 20); ctx.lineTo(g.x1, g.downY - 20); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#ff9a7a'; ctx.font = '800 13px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('NOTHING ABOVE THIS LINE', (g.x0 + g.x1) / 2, g.downY - 28); ctx.restore();
  }
}

function spring(ctx, x0, y0, x1, y1, color) {
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, n = Math.max(4, Math.round(L / 9));
  ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(x0, y0);
  for (let i = 1; i < n; i++) { const t = i / n, s = i % 2 ? 1 : -1; ctx.lineTo(x0 + dx * t + nx * 7 * s, y0 + dy * t + ny * 7 * s); }
  ctx.lineTo(x1, y1); ctx.stroke();
}

/** Links of a blueprint (build mode): small bolts for welds, rings for hinges, lines for ropes. */
export function drawBlueprintLinks(ctx, bp) {
  for (const j of bp.joints) {
    if (j.kind === 'rope') { ctx.strokeStyle = '#e8d3a0'; ctx.lineWidth = 3; ctx.setLineDash([6, 3]); ctx.beginPath(); ctx.moveTo(j.ax, j.ay); ctx.lineTo(j.bx, j.by); ctx.stroke(); ctx.setLineDash([]); }
    else if (j.kind === 'spring') spring(ctx, j.ax, j.ay, j.bx, j.by, '#f0f4fa');
    else if (j.kind === 'pin') { ctx.strokeStyle = '#1e232b'; ctx.fillStyle = '#ffd24a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(j.x, j.y, 5.5, 0, 6.283); ctx.fill(); ctx.stroke(); }
    else if (!j.locked) { ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(j.x, j.y, 3, 0, 6.283); ctx.fill(); ctx.stroke(); }
  }
}

/** Links of a live world: ropes and springs between bodies, hinges, and stress glows on loaded joints. */
export function drawWorldLinks(ctx, world, time) {
  for (const j of world.joints) {
    const [pa, pb] = jointPoints(j);
    if (j.kind === 'rope') { ctx.strokeStyle = j.stress > 0.6 ? stressColor(j.stress) : '#e8d3a0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(pa[0], pa[1]); ctx.lineTo(pb[0], pb[1]); ctx.stroke(); }
    else if (j.kind === 'spring') spring(ctx, pa[0], pa[1], pb[0], pb[1], '#f0f4fa');
    else if (j.kind === 'pin') { ctx.strokeStyle = '#1e232b'; ctx.fillStyle = '#ffd24a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(pa[0], pa[1], 5, 0, 6.283); ctx.fill(); ctx.stroke(); }
  }
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const j of world.joints) {
    if ((j.kind !== 'weld' && j.kind !== 'pin') || j.stress < 0.3) continue;
    const [pa] = jointPoints(j), s = Math.min(1.4, j.stress), r = 18 + s * 22;
    const col = stressColor(s).replace('rgb', 'rgba').replace(')', `,${0.25 + 0.4 * Math.min(1, s)})`);
    const g = ctx.createRadialGradient(pa[0], pa[1], 1, pa[0], pa[1], r);
    g.addColorStop(0, col); g.addColorStop(1, 'rgba(255,60,40,0)'); ctx.fillStyle = g; ctx.fillRect(pa[0] - r, pa[1] - r, r * 2, r * 2);
  }
  ctx.restore();
  for (const j of world.joints) {
    if (j.kind !== 'weld' || j.stress < 0.15) continue;
    const [pa] = jointPoints(j);
    ctx.fillStyle = stressColor(j.stress); ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(pa[0], pa[1], 3 + Math.min(1, j.stress) * 3, 0, 6.283); ctx.fill(); ctx.stroke();
  }
}

/** The ghost preview: valid tint green, invalid red, with the links it would make. */
export function drawGhostTint(ctx, ok, shape, g) {
  ctx.save(); ctx.translate(g.x, g.y); ctx.rotate(g.ang || 0);
  ctx.fillStyle = ok ? 'rgba(80,255,140,0.28)' : 'rgba(255,70,70,0.38)'; ctx.strokeStyle = ok ? 'rgba(120,255,170,0.95)' : 'rgba(255,100,100,0.95)'; ctx.lineWidth = 2.5; ctx.setLineDash([6, 4]);
  if (shape === 'circle') { ctx.beginPath(); ctx.arc(0, 0, g.r + 2, 0, 6.283); ctx.fill(); ctx.stroke(); }
  else { ctx.fillRect(-g.w / 2 - 2, -g.h / 2 - 2, g.w + 4, g.h + 4); ctx.strokeRect(-g.w / 2 - 2, -g.h / 2 - 2, g.w + 4, g.h + 4); }
  ctx.restore();
}
