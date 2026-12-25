// Poses are plain numbers so moves can be blended, mirrored and tested without any graphics.
// Local frame: f forward (towards the opponent), u up, l to the fighter's own left. Metres for a 1.8 m body; degrees.
export const FIELDS = [
  'hf', 'hu', 'hl', 'hy', 'hp', 'hr',             // hips: position, yaw (+ turns left), pitch (+ leans forward), roll (+ leans left)
  'cy', 'cp', 'cr', 'ny', 'np', 'nr',             // chest on top of the hips, head on top of where it looks
  'Lf', 'Lu', 'Ll', 'Le', 'Lw', 'Lb',             // left hand from the shoulder line, elbow swivel (0 down, 90 out), wrist roll (0 thumb up, 90 palm down), wrist bend
  'Rf', 'Ru', 'Rl', 'Re', 'Rw', 'Rb',
  'lf', 'lu', 'll', 'ly', 'lp', 'lk',             // left foot from the ground point under the body, foot yaw, pitch (+ toes down), knee swivel (+ out)
  'rf', 'ru', 'rl', 'ry', 'rp', 'rk',
  'tp', 'ty', 'tr', 'op', 'lo'];                  // whole-body tumble about the hips, open hands, how much the head looks at the opponent
export const I = Object.fromEntries(FIELDS.map((k, i) => [k, i])), N = FIELDS.length;
const ANGLE = new Set(['hy', 'ty', 'tp', 'tr', 'ly', 'ry']), NEG = ['hl', 'hy', 'hr', 'cy', 'cr', 'ny', 'nr', 'ty', 'tr'];
export const BASE = {
  hf: 0, hu: .87, hl: -.02, hy: -34, hp: 7, hr: 0, cy: -8, cp: 9, cr: 0, ny: 0, np: 0, nr: 0,
  Lf: .36, Lu: .06, Ll: .06, Le: 14, Lw: 20, Lb: 0, Rf: .2, Ru: .07, Rl: -.1, Re: 14, Rw: 20, Rb: 0,
  lf: .25, lu: 0, ll: .07, ly: -14, lp: 0, lk: 0, rf: -.27, ru: 0, rl: -.13, ry: -58, rp: 14, rk: 0, tp: 0, ty: 0, tr: 0, op: 0, lo: 1 };
export function make(o = {}, base = BASE) { const p = new Float32Array(N); for (let i = 0; i < N; i++) { const k = FIELDS[i]; p[i] = o[k] ?? (base instanceof Float32Array ? base[i] : base[k]); } return p; }
/** Same pose with left and right swapped. */
export function mirror(o) {
  const m = {}; for (const [k, v] of Object.entries(o)) {
    let q = k; if (k.length === 2 && 'LRlr'.includes(k[0])) q = { L: 'R', R: 'L', l: 'r', r: 'l' }[k[0]] + k[1];
    m[q] = NEG.includes(k) || (q !== k && (k[1] === 'l' || (k[1] === 'y' && 'lr'.includes(k[0])))) ? -v : v;
  } return m;
}
export const EASE = { s: t => t * t * (3 - 2 * t), i: t => t * t, o: t => 1 - (1 - t) * (1 - t), x: t => t * t * t * (t * (6 * t - 15) + 10), l: t => t, b: t => { const c = 1.4; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; } };
/** keys: [{ t, p: Float32Array, e: ease into this key }] */
export function sample(keys, t, out) {
  let i = 0; while (i < keys.length - 1 && keys[i + 1].t <= t) i++;
  const a = keys[i], b = keys[i + 1]; if (!b || t <= a.t) { out.set(a.p); return out; }
  const k = EASE[b.e || 's'](Math.min(1, (t - a.t) / (b.t - a.t))); for (let n = 0; n < N; n++) out[n] = a.p[n] + (b.p[n] - a.p[n]) * k; return out;
}
/** The same stance seen after the body's own facing has turned by deg. */
export function turned(p, deg) {
  const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180); for (const k of ['h', 'L', 'R', 'l', 'r']) { const a = I[k + 'f'], b = I[k + 'l'], f = p[a], l = p[b]; p[a] = f * c - l * s; p[b] = f * s + l * c; }
  for (const k of ['hy', 'ly', 'ry']) p[I[k]] += deg; return p;
}
/** Plays target poses and hides every cut by letting the old difference die away. */
export class Blender {
  constructor(p) { this.out = Float32Array.from(p); this.prev = Float32Array.from(p); this.off = new Float32Array(N); this.half = .05; this.cut = false; }
  /** Call when the source of the motion changes; the next pose starts from where the body is now. */
  switch(half = .05) { this.cut = true; this.half = half; }
  push(target, dt) {
    this.prev.set(this.out);
    if (this.cut) { for (let i = 0; i < N; i++) { let d = this.out[i] - target[i]; if (ANGLE.has(FIELDS[i])) { const n = 360 * Math.round(d / 360); d -= n; this.prev[i] -= n; } this.off[i] = d; } this.cut = false; }
    const k = Math.pow(.5, dt / this.half); for (let i = 0; i < N; i++) { this.off[i] *= k; this.out[i] = target[i] + this.off[i]; } return this.out;
  }
}
