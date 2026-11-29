// Draws one part with its material look: wood grain, steel rivets, crates, tires with spokes,
// TNT, balloons, rockets, the gold idol. Used for the world, the ghost preview and toolbar icons.
import { createRng } from './rng.js';
import { PARTS, partDef } from './parts-catalog.js';
import { geometry } from './builder.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
}

function lin(ctx, y0, y1, stops) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
  return g;
}

function rad(ctx, cx, cy, r0, r1, stops) {
  const g = ctx.createRadialGradient(cx, cy, r0, cx, cy, r1);
  stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
  return g;
}

function dot(ctx, x, y, r, fill, hi) {
  ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
  if (hi) { ctx.fillStyle = hi; ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.4, 0, 6.283); ctx.fill(); }
}

function wood(ctx, w, h, id) {
  roundRect(ctx, -w / 2, -h / 2, w, h, 3); ctx.fillStyle = lin(ctx, -h / 2, h / 2, ['#e2a867', '#c58a4c', '#9c6535']); ctx.fill();
  ctx.save(); ctx.clip();
  const rnd = createRng(id * 13 + 5);
  ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(86,48,18,0.38)';
  for (let i = 0; i < 4; i++) {
    const y = -h / 2 + 3 + rnd() * (h - 6), ph = rnd() * 6;
    ctx.beginPath();
    for (let x = -w / 2; x <= w / 2; x += 6) ctx.lineTo(x, y + Math.sin(x * 0.07 + ph) * 1.4);
    ctx.stroke();
  }
  if (w > 50) { ctx.fillStyle = 'rgba(80,42,14,0.5)'; ctx.beginPath(); ctx.ellipse(-w / 2 + 16 + rnd() * (w - 32), (rnd() - 0.5) * h * 0.4, 4, 2.4, 0, 0, 6.283); ctx.fill(); }
  ctx.fillStyle = 'rgba(255,238,200,0.45)'; ctx.fillRect(-w / 2, -h / 2, w, 2);
  ctx.restore();
  roundRect(ctx, -w / 2, -h / 2, w, h, 3); ctx.strokeStyle = '#5c3718'; ctx.lineWidth = 1.6; ctx.stroke();
  for (const s of [-1, 1]) dot(ctx, s * (w / 2 - 6), 0, 1.9, '#3b2a1c', 'rgba(255,255,255,0.5)');
}

function steel(ctx, w, h) {
  roundRect(ctx, -w / 2, -h / 2, w, h, 2.5); ctx.fillStyle = lin(ctx, -h / 2, h / 2, ['#dbe3ee', '#a4b0c0', '#6e7b8e']); ctx.fill();
  ctx.fillStyle = 'rgba(30,40,55,0.18)'; ctx.fillRect(-w / 2 + 3, -1, w - 6, 2);
  ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(-w / 2 + 2, -h / 2 + 1, w - 4, 1.5);
  roundRect(ctx, -w / 2, -h / 2, w, h, 2.5); ctx.strokeStyle = '#2d3645'; ctx.lineWidth = 1.8; ctx.stroke();
  for (let x = -w / 2 + 10; x < w / 2 - 4; x += 20) { dot(ctx, x, -h / 2 + 4.5, 1.8, '#475365', 'rgba(255,255,255,0.6)'); dot(ctx, x, h / 2 - 4.5, 1.8, '#475365', 'rgba(255,255,255,0.6)'); }
}

function crate(ctx, w, h, cargo) {
  const base = cargo ? ['#4a93b5', '#2f6f8f', '#1f4f68'] : ['#dba55a', '#c28f47', '#9a6c30'];
  roundRect(ctx, -w / 2, -h / 2, w, h, 3); ctx.fillStyle = lin(ctx, -h / 2, h / 2, base); ctx.fill();
  ctx.save(); ctx.clip();
  if (cargo) {
    ctx.fillStyle = '#f2c14e';
    for (let x = -w; x < w; x += 14) { ctx.beginPath(); ctx.moveTo(x, -h / 2); ctx.lineTo(x + 7, -h / 2); ctx.lineTo(x + 7 - h / 3, -h / 2 + h / 3); ctx.lineTo(x - h / 3, -h / 2 + h / 3); ctx.fill(); }
  } else {
    ctx.strokeStyle = '#8a5a28'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-w / 2, -h / 2); ctx.lineTo(w / 2, h / 2); ctx.moveTo(w / 2, -h / 2); ctx.lineTo(-w / 2, h / 2); ctx.stroke();
    ctx.strokeStyle = '#6e4721'; ctx.lineWidth = 3; ctx.strokeRect(-w / 2 + 4, -h / 2 + 4, w - 8, h - 8);
    ctx.fillStyle = 'rgba(255,240,200,0.3)'; ctx.fillRect(-w / 2, -h / 2, w, 2);
  }
  ctx.restore();
  roundRect(ctx, -w / 2, -h / 2, w, h, 3); ctx.strokeStyle = cargo ? '#12303f' : '#5c3b18'; ctx.lineWidth = 1.8; ctx.stroke();
  if (!cargo) for (const sx of [-1, 1]) for (const sy of [-1, 1]) dot(ctx, sx * (w / 2 - 5), sy * (h / 2 - 5), 1.6, '#3b2a1c');
}

function ball(ctx, r) {
  dot(ctx, 0, 0, r, rad(ctx, -r * 0.35, -r * 0.4, r * 0.1, r * 1.1, ['#ff9bb0', '#e4405f', '#94203c']));
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, r * 0.62, 3.6, 5.2); ctx.stroke();
  ctx.strokeStyle = '#6d1229'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, r - 0.8, 0, 6.283); ctx.stroke();
  dot(ctx, -r * 0.4, -r * 0.45, r * 0.16, 'rgba(255,255,255,0.8)');
}

function wheel(ctx, r, ang, motor) {
  dot(ctx, 0, 0, r, '#1b1e24');
  ctx.fillStyle = '#343a45';
  for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283; ctx.save(); ctx.rotate(a); ctx.fillRect(r - 4.5, -2, 4.5, 4); ctx.restore(); }
  const rim = motor ? ['#ffd08a', '#f59a2a', '#b3600e'] : ['#eef2f7', '#aeb8c6', '#707c8e'];
  dot(ctx, 0, 0, r * 0.66, rad(ctx, -r * 0.2, -r * 0.2, 1, r * 0.7, rim));
  ctx.strokeStyle = motor ? '#7a420a' : '#4a5463'; ctx.lineWidth = Math.max(2, r * 0.1); ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283; ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 0.16, Math.sin(a) * r * 0.16); ctx.lineTo(Math.cos(a) * r * 0.58, Math.sin(a) * r * 0.58); ctx.stroke(); }
  ctx.lineCap = 'butt';
  dot(ctx, 0, 0, r * 0.2, '#2b303a', 'rgba(255,255,255,0.5)');
  if (motor) { ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.moveTo(-1, -5); ctx.lineTo(4, -5); ctx.lineTo(1, -0.5); ctx.lineTo(5, -0.5); ctx.lineTo(-3, 6); ctx.lineTo(-1, 1); ctx.lineTo(-4, 1); ctx.closePath(); ctx.fill(); }
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, r - 1, 0, 6.283); ctx.stroke();
}

function bomb(ctx, r, fuse, t) {
  const lit = fuse >= 0, blink = lit && Math.floor(t * 14) % 2 === 0;
  dot(ctx, 0, 0, r, rad(ctx, -r * 0.35, -r * 0.4, 1, r * 1.1, blink ? ['#fff', '#ffd0c0', '#ff7a5a'] : ['#f2685a', '#c9302a', '#7c1713']));
  ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(-r, -r * 0.34, r * 2, r * 0.68);
  ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r - 1, 0, 6.283); ctx.clip(); ctx.fillStyle = '#fff'; ctx.fillRect(-r, -r * 0.34, r * 2, r * 0.68); ctx.restore();
  ctx.fillStyle = '#9a1c16'; ctx.font = `900 ${Math.round(r * 0.78)}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('TNT', 0, 1);
  ctx.strokeStyle = '#4a0c09'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, r - 0.8, 0, 6.283); ctx.stroke();
  ctx.strokeStyle = '#5a4a38'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(0, -r); ctx.quadraticCurveTo(r * 0.2, -r * 1.4, r * 0.6, -r * 1.35); ctx.stroke();
  if (lit) { const s = 3 + Math.random() * 4; dot(ctx, r * 0.62, -r * 1.35, s, '#ffe27a'); dot(ctx, r * 0.62, -r * 1.35, s * 0.5, '#fff'); }
}

function balloon(ctx, r) {
  ctx.strokeStyle = 'rgba(40,40,60,0.55)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, r * 1.05); ctx.bezierCurveTo(-6, r * 1.4, 6, r * 1.6, 0, r * 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(0, 0, r * 0.84, r, 0, 0, 6.283);
  ctx.fillStyle = rad(ctx, -r * 0.3, -r * 0.4, 1, r * 1.1, ['#ffc2d6', '#ff5f93', '#c42a64']); ctx.fill();
  ctx.strokeStyle = '#8a1a46'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.fillStyle = '#c42a64'; ctx.beginPath(); ctx.moveTo(0, r * 0.98); ctx.lineTo(-4, r * 1.2); ctx.lineTo(4, r * 1.2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.ellipse(-r * 0.36, -r * 0.42, r * 0.14, r * 0.26, 0.5, 0, 6.283); ctx.fill();
}

function rocket(ctx, w, h, firing) {
  const hw = w / 2, hh = h / 2;
  ctx.fillStyle = '#d9392c'; ctx.beginPath(); ctx.moveTo(-hw, -hh); ctx.lineTo(-hw - 4, -hh - 8); ctx.lineTo(-hw + 12, -hh); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-hw, hh); ctx.lineTo(-hw - 4, hh + 8); ctx.lineTo(-hw + 12, hh); ctx.fill();
  roundRect(ctx, -hw, -hh, w - 8, h, 4); ctx.fillStyle = lin(ctx, -hh, hh, ['#f4f6fa', '#c7ced9', '#8a94a4']); ctx.fill(); ctx.strokeStyle = '#3a4352'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#d9392c'; ctx.beginPath(); ctx.moveTo(hw - 12, -hh); ctx.quadraticCurveTo(hw + 2, -hh * 0.2, hw + 2, 0); ctx.quadraticCurveTo(hw + 2, hh * 0.2, hw - 12, hh); ctx.closePath(); ctx.fill(); ctx.stroke();
  dot(ctx, 2, 0, 4.2, '#3b7fc4', 'rgba(255,255,255,0.8)'); ctx.strokeStyle = '#2a3342'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(2, 0, 4.2, 0, 6.283); ctx.stroke();
  ctx.fillStyle = firing ? '#ffd27a' : '#2c323d'; ctx.fillRect(-hw - 3, -hh * 0.55, 4, h * 0.55);
}

function anchor(ctx, w, h) {
  roundRect(ctx, -w / 2, -h / 2, w, h, 3); ctx.fillStyle = lin(ctx, -h / 2, h / 2, ['#5a6577', '#3d4655', '#2b323e']); ctx.fill();
  ctx.save(); roundRect(ctx, -w / 2, -h / 2, w, h, 3); ctx.clip(); ctx.strokeStyle = '#e8b52c'; ctx.lineWidth = 3; ctx.setLineDash([7, 7]); ctx.strokeRect(-w / 2 + 3, -h / 2 + 3, w - 6, h - 6); ctx.restore();
  roundRect(ctx, -w / 2, -h / 2, w, h, 3); ctx.strokeStyle = '#1a1f27'; ctx.lineWidth = 1.8; ctx.stroke();
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) dot(ctx, sx * (w / 2 - 9), sy * (h / 2 - 9), 2.4, '#9aa5b5', 'rgba(255,255,255,0.7)');
  ctx.strokeStyle = '#e8b52c'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(0, 8); ctx.moveTo(-5, 3); ctx.lineTo(0, 9); ctx.lineTo(5, 3); ctx.stroke();
}

function weight(ctx, w, h) {
  roundRect(ctx, -w / 2, -h / 2, w, h, 4); ctx.fillStyle = lin(ctx, -h / 2, h / 2, ['#6b7380', '#454c58', '#2c313a']); ctx.fill(); ctx.strokeStyle = '#14171c'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#c9d0db'; ctx.font = `900 ${Math.round(h * 0.38)}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('1T', 0, 2);
}

function idol(ctx, r, t) {
  ctx.save(); ctx.shadowColor = 'rgba(255,214,90,0.9)'; ctx.shadowBlur = 14 + Math.sin(t * 4) * 4;
  ctx.fillStyle = '#e8b428'; for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * r * 0.34 - 4, -r * 0.8); ctx.lineTo(i * r * 0.34, -r * 1.25 + Math.abs(i) * 3); ctx.lineTo(i * r * 0.34 + 4, -r * 0.8); ctx.fill(); }
  dot(ctx, 0, 0, r, rad(ctx, -r * 0.35, -r * 0.4, 1, r * 1.1, ['#fff3a8', '#f2c230', '#a8741a'])); ctx.restore();
  ctx.strokeStyle = '#6a4408'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, r - 0.7, 0, 6.283); ctx.stroke();
  ctx.fillStyle = '#5a3a06'; ctx.fillRect(-r * 0.52, -r * 0.28, r * 0.34, r * 0.2); ctx.fillRect(r * 0.18, -r * 0.28, r * 0.34, r * 0.2);
  ctx.strokeStyle = '#5a3a06'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, r * 0.12, r * 0.38, 0.35, 2.8); ctx.stroke();
}

function boulder(ctx, r, id) {
  const rnd = createRng(id * 3 + 1);
  dot(ctx, 0, 0, r, rad(ctx, -r * 0.3, -r * 0.4, 1, r * 1.1, ['#b3a698', '#7d6f62', '#4a4038']));
  ctx.strokeStyle = 'rgba(30,24,20,0.55)'; ctx.lineWidth = 1.5;
  for (let i = 0; i < 3; i++) { const a = rnd() * 6.283; ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 0.2, Math.sin(a) * r * 0.2); ctx.lineTo(Math.cos(a + 0.4) * r * 0.8, Math.sin(a + 0.4) * r * 0.8); ctx.stroke(); }
  ctx.strokeStyle = '#2a221c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, r - 1, 0, 6.283); ctx.stroke();
}

/**
 * o: { type, x, y, ang, w, h, r, id, firing, fuse, t, alpha, flash }. Draws centred on (x, y).
 */
export function drawPart(ctx, o) {
  const d = PARTS[o.type] || PARTS.crate;
  ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.ang || 0);
  if (o.alpha !== undefined) ctx.globalAlpha = o.alpha;
  const w = o.w, h = o.h, r = o.r, id = o.id || 1, t = o.t || 0;
  switch (o.type) {
    case 'wood': case 'short': wood(ctx, w, h, id); break;
    case 'steel': steel(ctx, w, h); break;
    case 'crate': crate(ctx, w, h, false); break;
    case 'cargo': crate(ctx, w, h, true); break;
    case 'ball': ball(ctx, r); break;
    case 'wheel': ctx.rotate(0); wheel(ctx, r, 0, false); break;
    case 'motor': wheel(ctx, r, 0, true); break;
    case 'bomb': bomb(ctx, r, o.fuse ?? -1, t); break;
    case 'balloon': balloon(ctx, r); break;
    case 'rocket': rocket(ctx, w, h, o.firing); break;
    case 'anchor': anchor(ctx, w, h); break;
    case 'weight': weight(ctx, w, h); break;
    case 'idol': idol(ctx, r, t); break;
    case 'boulder': boulder(ctx, r, id); break;
    default: crate(ctx, w || 40, h || 40, false);
  }
  if (o.flash > 0) {
    ctx.globalAlpha = Math.min(0.7, o.flash * 0.7); ctx.fillStyle = '#fff';
    if (d.shape === 'circle') { ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.283); ctx.fill(); } else ctx.fillRect(-w / 2, -h / 2, w, h);
  }
  ctx.restore();
}

export function drawShadow(ctx, o, dx = 5, dy = 8) {
  ctx.save(); ctx.translate(o.x + dx, o.y + dy); ctx.rotate(o.ang || 0); ctx.fillStyle = 'rgba(8,14,30,0.26)';
  if (o.r) { ctx.beginPath(); ctx.arc(0, 0, o.r, 0, 6.283); ctx.fill(); } else ctx.fillRect(-o.w / 2, -o.h / 2, o.w, o.h);
  ctx.restore();
}

/** Description of a blueprint part for drawPart. */
export function describePart(p) {
  const g = geometry(p);
  return { type: p.type, x: p.x, y: p.y, ang: p.ang || 0, w: (g.hw || 0) * 2, h: (g.hh || 0) * 2, r: g.r || 0, id: p.id || 1 };
}

/** Description of a live body for drawPart. */
export function describeBody(b, t) {
  return { type: b.part, x: b.x, y: b.y, ang: b.angle, w: b.hw * 2, h: b.hh * 2, r: b.r, id: b.partId, firing: b.firing, fuse: b.fuse, flash: b.flash, t };
}

export { partDef };
