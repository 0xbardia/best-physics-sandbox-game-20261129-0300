// All sound is synthesised with WebAudio at run time: no files. Mute with M.
export class Audio {
  constructor() { this.ctx = null; this.muted = false; this.master = null; this.noise = null; this.last = {}; this.rocketGain = null; this.motorOsc = null; }

  /** Create the audio graph on the first user gesture (browsers require it). */
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC(); this.master = this.ctx.createGain(); this.master.gain.value = this.muted ? 0 : 0.5; this.master.connect(this.ctx.destination);
      const n = this.ctx.sampleRate; this.noise = this.ctx.createBuffer(1, n, n);
      const d = this.noise.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      this.startLoops();
    } catch { this.ctx = null; }
  }

  toggleMute() { this.muted = !this.muted; if (this.master) this.master.gain.value = this.muted ? 0 : 0.5; return this.muted; }

  ok(name, gap) {
    if (!this.ctx || this.muted) return false;
    const t = this.ctx.currentTime;
    if (this.last[name] !== undefined && t - this.last[name] < gap) return false;
    this.last[name] = t; return true;
  }

  tone(type, f0, f1, dur, vol, delay = 0) {
    const c = this.ctx, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.02);
  }

  burst(filter, f0, f1, dur, vol, q = 1, delay = 0) {
    const c = this.ctx, t = c.currentTime + delay, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; s.playbackRate.value = 0.8 + Math.random() * 0.4; f.type = filter; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }

  startLoops() {
    const c = this.ctx;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; s.loop = true; f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 0.7; g.gain.value = 0;
    s.connect(f); f.connect(g); g.connect(this.master); s.start(); this.rocketGain = g;
    const o = c.createOscillator(), og = c.createGain(), lp = c.createBiquadFilter();
    o.type = 'sawtooth'; o.frequency.value = 70; lp.type = 'lowpass'; lp.frequency.value = 380; og.gain.value = 0;
    o.connect(lp); lp.connect(og); og.connect(this.master); o.start(); this.motorOsc = o; this.motorGain = og;
  }

  /** Per-frame loops: rocket roar and motor whine follow the live world. */
  updateLoops(world, active) {
    if (!this.ctx || !this.rocketGain) return;
    const t = this.ctx.currentTime;
    let firing = 0, speed = 0;
    if (active && world) { for (const b of world.bodies) { if (b.firing) firing++; if (b.motor && !b.fixed) speed = Math.max(speed, Math.abs(b.w)); } }
    this.rocketGain.gain.setTargetAtTime(this.muted ? 0 : Math.min(0.5, firing * 0.18), t, 0.05);
    this.motorGain.gain.setTargetAtTime(this.muted || !world || !active || !world.drive ? 0 : 0.07, t, 0.08);
    this.motorOsc.frequency.setTargetAtTime(55 + speed * 7, t, 0.08);
  }

  play(name, a = 0) {
    if (!this.ctx || this.muted) return;
    switch (name) {
      case 'place': if (this.ok(name, 0.04)) { this.tone('sine', 240, 110, 0.1, 0.35); this.burst('lowpass', 1800, 300, 0.05, 0.25); } break;
      case 'ui': if (this.ok(name, 0.03)) this.tone('triangle', 720, 960, 0.05, 0.12); break;
      case 'deny': if (this.ok(name, 0.1)) this.tone('square', 160, 110, 0.12, 0.1); break;
      case 'delete': if (this.ok(name, 0.04)) this.burst('highpass', 3000, 500, 0.12, 0.25); break;
      case 'impact': this.impact(a); break;
      case 'snap': if (this.ok(name, 0.05)) { this.burst('highpass', 2400, 600, 0.07, 0.5); this.tone('sawtooth', 320, 70, 0.1, 0.18); } break;
      case 'pop': if (this.ok(name, 0.05)) this.burst('bandpass', 2600, 900, 0.08, 0.5, 2); break;
      case 'fuse': if (this.ok(name, 0.1)) this.burst('highpass', 5000, 3000, 0.4, 0.15); break;
      case 'explode': this.burst('lowpass', 1600, 60, 1.1, 1.0); this.tone('sine', 110, 28, 0.7, 0.9); this.burst('bandpass', 900, 200, 0.4, 0.4, 0.6); break;
      case 'win': [523, 659, 784, 1047].forEach((f, i) => this.tone('triangle', f, f, 0.32, 0.22, i * 0.11)); break;
      case 'fail': [392, 330, 262, 196].forEach((f, i) => this.tone('sawtooth', f, f * 0.96, 0.3, 0.12, i * 0.14)); break;
      default: break;
    }
  }

  /** a: { speed, ma, mb }. Pitch and voice follow the materials, loudness follows speed. */
  impact(a) {
    if (!this.ok('impact', 0.035)) return;
    const v = Math.min(1, a.speed / 900), vol = 0.12 + v * 0.5, m = a.ma === 'steel' || a.mb === 'steel' || a.ma === 'anchor' || a.mb === 'anchor' ? 'steel' : a.ma === 'rubber' || a.mb === 'rubber' ? 'rubber' : a.ma === 'rock' || a.mb === 'rock' ? 'rock' : 'wood';
    if (m === 'steel') { for (const f of [820, 1290, 1910]) this.tone('sine', f * (0.95 + Math.random() * 0.1), f * 0.9, 0.12 + v * 0.3, vol * 0.4); this.burst('highpass', 3000, 1500, 0.04, vol * 0.4); }
    else if (m === 'rubber') this.tone('sine', 260 + v * 120, 90, 0.14, vol);
    else if (m === 'rock') { this.burst('lowpass', 900, 120, 0.16, vol); this.tone('sine', 90, 45, 0.12, vol * 0.8); }
    else { this.burst('bandpass', 520 + Math.random() * 200, 220, 0.1, vol * 1.2, 2); this.tone('sine', 160, 70, 0.09, vol * 0.6); }
  }
}
