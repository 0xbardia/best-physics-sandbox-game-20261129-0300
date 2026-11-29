// Particles and screen shake: sparks, dust, debris, smoke, rocket flame, explosion fireballs
// and shockwave rings. Everything scales with impact speed so heavy hits read as heavy.
import { MATERIALS } from './parts-catalog.js';
import { createRng } from './rng.js';
import { jointPoints } from './joints.js';

const MAX_PARTICLES = 900;
const rnd = createRng(12345);
const puffs = new Map();
/** A cached soft round sprite in the given colour, so smoke and dust look like puffs, not discs. */
function puff(color) {
  let c = puffs.get(color);
  if (!c) {
    c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    gr.addColorStop(0, color); gr.addColorStop(0.55, color + 'aa'); gr.addColorStop(1, color + '00'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); puffs.set(color, c);
  }
  return c;
}
const R = (a, b) => a + (b - a) * rnd();

export class Effects {
  constructor() { this.list = []; this.shake = 0; this.flashT = 0; this.floorY = 540; this.time = 0; }

  reset() { this.list.length = 0; this.shake = 0; this.flashT = 0; }

  add(p) { if (this.list.length < MAX_PARTICLES) this.list.push(p); }

  spark(x, y, n, speed, color = '#ffe9a0', nx = 0, ny = -1) {
    for (let i = 0; i < n; i++) {
      const a = Math.atan2(ny, nx) + R(-1.3, 1.3), s = R(0.3, 1) * speed;
      this.add({ kind: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: R(0.25, 0.6), max: 0.6, size: R(1.2, 2.4), color, grav: 700 });
    }
  }

  dust(x, y, n, color, spread = 1) {
    for (let i = 0; i < n; i++) this.add({ kind: 'dust', x: x + R(-12, 12) * spread, y: y + R(-4, 4), vx: R(-50, 50) * spread, vy: R(-60, -10), life: R(0.5, 1.1), max: 1.1, size: R(8, 18), color, grav: -20 });
  }

  debris(x, y, n, colors, speed, vx0 = 0, vy0 = 0) {
    for (let i = 0; i < n; i++) {
      const a = R(0, 6.283), s = R(0.2, 1) * speed;
      this.add({ kind: 'debris', x, y, vx: Math.cos(a) * s + vx0, vy: Math.sin(a) * s - speed * 0.3 + vy0, life: R(0.9, 1.8), max: 1.8, size: R(3, 8), color: colors[i % colors.length], grav: 1100, rot: R(0, 6.283), vr: R(-12, 12) });
    }
  }

  explosion(x, y, r) {
    this.add({ kind: 'flash', x, y, life: 0.22, max: 0.22, size: r * 1.3, color: '#fff2c4' });
    this.add({ kind: 'ring', x, y, life: 0.55, max: 0.55, size: r * 1.15, color: '#ffd9a0' });
    this.add({ kind: 'ring', x, y, life: 0.9, max: 0.9, size: r * 0.8, color: '#ffffff' });
    for (let i = 0; i < 38; i++) { const a = R(0, 6.283), s = R(60, 380); this.add({ kind: 'fire', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, life: R(0.6, 1.5), max: 1.5, size: R(18, 42), color: '#ff9a3c', grav: -60 }); }
    for (let i = 0; i < 18; i++) { const a = R(0, 6.283), s = R(30, 200); this.add({ kind: 'smoke', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 90, life: R(1.6, 3), max: 3, size: R(20, 44), color: '#3b3a40', grav: -40 }); }
    this.spark(x, y, 40, 760, '#ffd27a', 0, -1);
    this.shake = Math.max(this.shake, 20); this.flashT = 0.18;
  }

  /** React to one physics event. */
  handle(e) {
    if (e.type === 'impact') {
      const sp = e.speed, n = Math.min(14, Math.floor(sp / 60)), m = MATERIALS[e.ma] || MATERIALS.wood, m2 = MATERIALS[e.mb] || MATERIALS.wood;
      const hard = e.ma === 'steel' || e.mb === 'steel' || e.ma === 'anchor' || e.mb === 'anchor';
      if (hard && sp > 200) this.spark(e.x, e.y, n, 260 + sp * 0.4, '#fff0b8', -e.nx, -e.ny);
      if (sp > 160) this.dust(e.x, e.y, Math.min(6, 1 + Math.floor(sp / 220)), m2.dust || m.dust, 0.8);
      if (sp > 420) this.debris(e.x, e.y, Math.min(5, Math.floor(sp / 220)), (m.debris || ['#999']), 160 + sp * 0.2);
      if (sp > 520) this.shake = Math.max(this.shake, Math.min(10, (sp - 400) / 90));
    } else if (e.type === 'shatter') {
      const m = MATERIALS[e.body.material] || MATERIALS.wood;
      this.debris(e.x, e.y, 12, m.debris, 340, e.body.vx * 0.3, e.body.vy * 0.3);
      this.dust(e.x, e.y, 5, m.dust, 1.5); this.spark(e.x, e.y, 10, 300, m.spark);
      this.shake = Math.max(this.shake, 6);
    } else if (e.type === 'break') {
      this.spark(e.x, e.y, 16, 380, '#ffd89a'); this.debris(e.x, e.y, 5, ['#c99358', '#a8743c', '#8c97a6'], 220);
      this.add({ kind: 'ring', x: e.x, y: e.y, life: 0.3, max: 0.3, size: 40, color: '#ffe0b0' });
      this.shake = Math.max(this.shake, 4);
    } else if (e.type === 'explode') this.explosion(e.x, e.y, e.r);
  }

  /** Continuous effects from the live world: flames, fuse sparks, wheel dust, overstressed welds. */
  emitFromWorld(world, dt) {
    for (const b of world.bodies) {
      if (b.firing) {
        const dx = Math.cos(b.angle), dy = Math.sin(b.angle), tx = b.x - dx * (b.hw + 4), ty = b.y - dy * (b.hw + 4);
        for (let i = 0; i < 3; i++) this.add({ kind: 'flame', x: tx, y: ty, vx: -dx * R(260, 480) + R(-40, 40) + b.vx * 0.3, vy: -dy * R(260, 480) + R(-40, 40) + b.vy * 0.3, life: R(0.18, 0.4), max: 0.4, size: R(9, 17), color: '#ffb23c', grav: 0 });
        if (rnd() < 0.5) this.add({ kind: 'smoke', x: tx, y: ty, vx: -dx * 90 + R(-30, 30), vy: -dy * 90 + R(-40, 0), life: R(0.7, 1.3), max: 1.3, size: R(10, 20), color: '#6a6a72', grav: -30 });
      }
      if (b.bomb && b.fuse >= 0) this.add({ kind: 'spark', x: b.x + b.r * 0.62, y: b.y - b.r * 1.35, vx: R(-90, 90), vy: R(-200, -60), life: 0.35, max: 0.35, size: 2, color: '#ffd45a', grav: 500 });
    }
    for (const m of world.manifolds) {
      const w = m.a.material === 'tire' ? m.a : m.b.material === 'tire' ? m.b : null;
      if (!w) continue;
      const o = w === m.a ? m.b : m.a;
      if (!o.fixed) continue;
      const sp = Math.hypot(w.vx, w.vy);
      if (sp > 120 && rnd() < Math.min(0.7, sp / 600)) this.add({ kind: 'dust', x: m.pts[0].x + R(-6, 6), y: m.pts[0].y - 2, vx: -w.vx * 0.12 + R(-20, 20), vy: R(-70, -20), life: R(0.4, 0.8), max: 0.8, size: R(6, 12), color: MATERIALS[o.material]?.dust || '#a79576', grav: -30 });
    }
    for (const j of world.joints) if (j.stress > 0.85 && rnd() < 0.2) { const p = jointPoints(j)[0]; this.spark(p[0], p[1], 2, 200, '#ff9a6a'); }
  }

  update(dt) {
    this.time += dt;
    this.shake = Math.max(0, this.shake - dt * 30 - this.shake * dt * 2.5);
    this.flashT = Math.max(0, this.flashT - dt);
    const L = this.list; let w = 0;
    for (let i = 0; i < L.length; i++) {
      const p = L[i]; p.life -= dt;
      if (p.life <= 0) continue;
      if (p.kind !== 'ring' && p.kind !== 'flash') {
        p.vy += p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.kind === 'dust' || p.kind === 'smoke' || p.kind === 'fire') { p.vx *= 1 - dt * 1.8; p.vy *= 1 - dt * 1.2; p.size += dt * (p.kind === 'smoke' ? 14 : 22); }
        if (p.kind === 'debris') { p.rot += p.vr * dt; if (p.y > this.floorY && p.vy > 0) { p.y = this.floorY; p.vy *= -0.35; p.vx *= 0.7; p.vr *= 0.6; } }
        if (p.kind === 'spark' && p.y > this.floorY && p.vy > 0) { p.y = this.floorY; p.vy *= -0.3; p.vx *= 0.6; }
      }
      L[w++] = p;
    }
    L.length = w;
  }

  draw(ctx) {
    for (const p of this.list) {
      const k = p.life / p.max;
      if (p.kind === 'spark') { ctx.strokeStyle = p.color; ctx.globalAlpha = Math.min(1, k * 1.5); ctx.lineWidth = p.size; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03); ctx.stroke(); }
      else if (p.kind === 'debris') { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.globalAlpha = Math.min(1, k * 2); ctx.fillStyle = p.color; ctx.fillRect(-p.size, -p.size * 0.45, p.size * 2, p.size * 0.9); ctx.restore(); }
      else if (p.kind === 'dust' || p.kind === 'smoke') { ctx.globalAlpha = Math.min(1, k * (p.kind === 'smoke' ? 0.8 : 0.9)); ctx.drawImage(puff(p.color.length === 4 ? '#' + [...p.color.slice(1)].map((h) => h + h).join('') : p.color), p.x - p.size * 1.4, p.y - p.size * 1.4, p.size * 2.8, p.size * 2.8); }
      else if (p.kind === 'ring') { const s = p.size * (1 - k * k) + 4; ctx.globalAlpha = k * 0.9; ctx.strokeStyle = p.color; ctx.lineWidth = 2 + 10 * k; ctx.beginPath(); ctx.arc(p.x, p.y, s, 0, 6.283); ctx.stroke(); }
    }
    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.list) {
      const k = p.life / p.max;
      if (p.kind === 'flame' || p.kind === 'fire') {
        const r = p.size * (0.5 + k * 0.6), g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
        g.addColorStop(0, `rgba(255,${Math.round(150 + 100 * k)},${Math.round(60 + 140 * k * k)},${0.9 * Math.min(1, k * 1.6)})`); g.addColorStop(0.5, `rgba(255,110,30,${0.5 * k})`); g.addColorStop(1, 'rgba(255,60,0,0)');
        ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
      } else if (p.kind === 'flash') {
        const r = p.size * (1 + (1 - k) * 0.4), g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
        g.addColorStop(0, `rgba(255,250,220,${k})`); g.addColorStop(0.4, `rgba(255,190,90,${k * 0.6})`); g.addColorStop(1, 'rgba(255,120,30,0)');
        ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
      }
    }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  }
}
