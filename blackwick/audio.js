// Synthesised drums, drone, flute and impacts. No audio files.
const hz = n => 73.42 * Math.pow(2, n / 12), SCALE = [0, 2, 3, 7, 8, 12, 14, 15, 19];
export class Sound {
  constructor() { this.muted = false; this.heat = 0; this.playing = false; }
  start() {
    if (this.ctx) { this.ctx.resume().catch(() => {}); return; } const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC(); this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : 0.55; this.out.connect(c.createDynamicsCompressor()).connect(c.destination);
    this.music = c.createGain(); this.music.gain.value = 0.6; this.music.connect(this.out);
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.step = 0; this.next = c.currentTime + 0.1; this.n = 4; setInterval(() => this.tick(), 60);
  }
  mute(m) { this.muted = m; if (this.ctx) this.out.gain.setTargetAtTime(m ? 0 : 0.55, this.ctx.currentTime, 0.03); }
  pause(p) { if (this.ctx) (p ? this.ctx.suspend() : this.ctx.resume()).catch(() => {}); }
  env(t, v, d, to, a = 0.004) { const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + d); g.connect(to || this.out); return g; }
  tone(t, a, b, d, v, type = 'sine', to, at) { const o = this.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + d); o.connect(this.env(t, v, d, to, at)); o.start(t); o.stop(t + d + 0.05); return o; }
  hiss(t, a, b, d, v, q = 1, to) { const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(); s.buffer = this.noise; s.loop = true; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(a, t); f.frequency.exponentialRampToValueAtTime(b, t + d); s.connect(f).connect(this.env(t, v, d, to)); s.start(t, Math.random()); s.stop(t + d + 0.05); }
  tick() {
    const c = this.ctx; if (!this.playing || c.state !== 'running') { this.next = Math.max(this.next, c.currentTime + 0.05); return; } if (this.next < c.currentTime) this.next = c.currentTime + 0.02;
    while (this.next < c.currentTime + 0.18) {
      const s = this.step % 16, bar = Math.floor(this.step / 16), t = this.next, m = this.music, h = this.heat;
      if (s === 0 || s === 6 || s === 10 || (h > 0.5 && (s === 3 || s === 13))) { this.tone(t, s ? 92 : 112, 40, 0.42, s ? 0.55 : 0.95, 'sine', m); this.hiss(t, 380, 120, 0.08, 0.3, 1, m); }
      if (s === 4 || s === 12) this.hiss(t, 1900, 1100, 0.1, 0.26, 0.8, m); if (s % 2 === 0 && (h > 0.3 || bar % 2)) this.hiss(t, 6200, 5000, 0.03, s % 4 ? 0.1 : 0.05, 2, m);
      const root = [0, 0, -4, -2][Math.floor(bar / 2) % 4]; if (s === 0) { this.tone(t, hz(root), hz(root), 2.6, 0.2, 'sawtooth', m, 0.4); this.tone(t, hz(root + 7) * 1.003, hz(root + 7), 2.6, 0.08, 'sawtooth', m, 0.6); }
      if ([0, 3, 6, 8, 11, 14].includes(s) && bar > 1) this.tone(t, hz(root), hz(root), 0.18, 0.24, 'square', m);
      if (bar > 1 && s % 4 === 0 && Math.random() < 0.42) { this.n = Math.min(8, Math.max(0, this.n + Math.floor(Math.random() * 5) - 2)); const f = hz(24 + SCALE[this.n]); this.tone(t, f * 0.97, f, 0.7, 0.14, 'triangle', m, 0.05); this.hiss(t, f * 2, f * 2, 0.5, 0.05, 6, m); }
      this.next += 60 / (104 + h * 22) / 4; this.step++;
    }
  }
  fx(n) {
    if (!this.ctx || this.ctx.state !== 'running') return; const t = this.ctx.currentTime, T = (...a) => this.tone(t, ...a), H = (...a) => this.hiss(t, ...a), ring = (f, d, v) => [1, 2.76, 5.4, 8.93].forEach((k, i) => T(f * k, f * k * 0.998, d / (1 + i * 0.6), v / (1 + i), 'sine'));
    ({ swing: () => H(700, 2300, 0.13, 0.2, 1.2), blade: () => { H(1800, 5200, 0.14, 0.22, 2); }, light: () => { T(190, 60, 0.13, 0.75); H(1300, 350, 0.08, 0.6, 0.7); }, heavy: () => { T(150, 34, 0.34, 1); H(1700, 160, 0.2, 0.95, 0.5); T(70, 30, 0.5, 0.6); }, cut: () => { H(5200, 1500, 0.14, 0.6, 1.2); T(170, 55, 0.18, 0.7); }, block: () => { T(240, 130, 0.09, 0.45, 'triangle'); H(900, 500, 0.06, 0.4); }, clang: () => { ring(620, 0.35, 0.16); H(3500, 2000, 0.05, 0.3); }, parry: () => { ring(990, 1.3, 0.26); H(6000, 3000, 0.1, 0.4); }, break: () => { T(120, 30, 0.6, 1); H(2600, 180, 0.4, 0.8, 0.4); ring(210, 0.7, 0.2); }, step: () => H(420, 900, 0.12, 0.22), jump: () => H(300, 800, 0.14, 0.2), thud: () => { T(95, 34, 0.3, 0.9); H(300, 90, 0.2, 0.5); }, charge: () => { H(160, 2800, 0.42, 0.55, 1.5); T(55, 220, 0.42, 0.4, 'sawtooth'); }, vanish: () => { H(4200, 260, 0.35, 0.8, 0.7); T(300, 45, 0.4, 0.6); }, flame: () => { H(250, 1500, 0.8, 0.7, 0.6); T(65, 130, 0.8, 0.5, 'sawtooth'); }, gong: () => ring(98, 3.2, 0.42), ko: () => { ring(65, 3.8, 0.6); T(90, 24, 1.1, 1); H(900, 80, 0.7, 0.8, 0.4); }, ui: () => T(440, 330, 0.08, 0.2, 'triangle'), win: () => [0, 3, 7, 12, 15].forEach((k, i) => this.tone(t + i * 0.12, hz(24 + k), hz(24 + k), 1.2, 0.17, 'triangle')) })[n]?.();
  }
}
