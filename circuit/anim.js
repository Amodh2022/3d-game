// Fight state in, body motion out. Runs once per simulation step; the renderer blends between steps.
import * as THREE from './three.js';
import { make, sample, Blender, I, N, turned } from './pose.js';
import { STRIKE, HURT, FREE, SHOW, GRAB, stance } from './poses.js';
import { THROW, RING } from './sim.js';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), sm = t => { t = clamp(t); return t * t * (3 - 2 * t); }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), D = Math.PI / 180;
const BOUNCE = { boxer: [.022, 2.5], tkd: [.034, 2.9], grappler: [.012, 1.3], karate: [.008, 1.1], aikido: [.007, .9], street: [.018, 2.1], savate: [.009, 1.2] };
export class Animator {
  constructor(kit, height) {
    this.kit = kit; this.k = height; this.S = stance(kit.stance); this.blend = new Blender(this.S); this.tmp = new Float32Array(N); this.view = new Float32Array(N); this.cache = new Map(); this.key = ''; this.time = Math.random() * 9;
    this.now = { x: 0, y: 0, z: 0, yaw: 0 }; this.was = { ...this.now }; this.show = null; this.shake = 0; this.mood = {}; this.reach = []; this.hit = null; this.first = true; this.tip = null; this.walk = 0;
  }
  /** A pose built on this fighter's stance, remembered. */
  p(name, o) { let q = this.cache.get(name); if (!q) { q = make(o, this.S); this.cache.set(name, q); } return q; }
  strike(n) { const s = STRIKE[n], P = (k, o) => o && this.p(n + k, o); return { limb: s.limb, spin: s.spin, spinp: s.spinp, w: P('w', s.w), c: P('c', s.c), i: P('i', s.i), e: P('e', s.e ? { ...s.i, ...s.e } : null) || P('i', s.i) }; }
  /** The whole swing as keys: wind up, snap to contact on frame su, follow through, back to the stance. */
  swing(n, su, ac, total) {
    const id = [n, su, ac, total].join(); let k = this.cache.get(id); if (k) return k; const s = this.strike(n), end = Float32Array.from(this.S); if (s.spin) for (const a of ['hy', 'ly', 'ry']) end[I[a]] += s.spin; if (s.spinp) end[I.tp] += s.spinp;
    k = [{ t: 0, p: s.w }, { t: su * .42, p: s.w, e: 's' }]; if (s.c) k.push({ t: su * .74, p: s.c, e: 's' }); k.push({ t: su - .5, p: s.i, e: s.c ? 'l' : 'i' }, { t: su + ac * .5 + 1, p: s.i, e: 'l' }, { t: su + ac + Math.min(8, (total - su - ac) * .4), p: s.e, e: 'o' }, { t: total, p: end, e: 'x' }); this.cache.set(id, k); return k;
  }
  /** A foot pattern that keeps the planted foot still on the ground. d: metres walked, L: metres per cycle. */
  gait(out, d, L, lift, amount) {
    const base = [['l', .0], ['r', .5]]; for (const [c, o] of base) { const ph = ((d / L + o) % 1 + 1) % 1, duty = .62; let x, u = 0; if (ph < duty) x = .5 - ph / duty; else { const q = (ph - duty) / (1 - duty); x = -.5 + sm(q); u = Math.sin(q * Math.PI) * lift; } out[I[c + 'f']] += x * L * duty * amount; out[I[c + 'u']] += u * amount; if (u) out[I[c + 'p']] += 14 * amount * Math.sin(ph * 3); }
    out[I.hu] += (Math.cos(d / L * Math.PI * 4) * .012 - .02) * amount;
  }
  step(f, foe, sim, foeRig, dt = 1 / 60) {
    this.time += dt; const T = this.tmp, S = this.S, P = (n, o) => this.p(n, o), t = f.t, frozen = sim.stop > 0; Object.assign(this.was, this.now); let half = .05, key = f.st, y = f.y; const set = p => T.set(p), H = n => P('H' + n, HURT[n]), F = n => P('F' + n, FREE[n]), G = n => P('G' + n, GRAB[n]), keys = k => sample(k, t, T);
    this.reach = []; let yaw = f.yaw, x = f.x, z = f.z; const mood = { open: 0, pain: 0, yell: 0, blink: 0 }; let aim = 1;
    if (this.show) { const s = this.show; key = 'show' + s.pose; half = s.half || .16; set(P('W' + s.pose, SHOW[s.pose])); T[I.hu] += Math.sin(this.time * 2.1) * .004; T[I.cp] += Math.sin(this.time * 2.1) * 1.2; if (s.yaw !== undefined) yaw = s.yaw; if (s.yell) mood.yell = s.yell; if (s.pose === 'flex' || s.pose === 'raise') { T[I.Lu] += Math.sin(this.time * 5) * .012; T[I.Ru] += Math.sin(this.time * 5) * .02; } y = 0; aim = s.aim ?? .5; }
    else switch (f.st) {
      case 'idle': case 'walkF': case 'walkB': case 'run': case 'land': {
        const [a, w] = BOUNCE[this.kit.stance], b = Math.sin(this.time * w * 6.283); set(S); T[I.hu] += b * a - a * .4; T[I.cp] += Math.sin(this.time * 2.3) * 1.3; T[I.Lu] += Math.sin(this.time * w * 6.283 - .8) * a * .7; T[I.Ru] += Math.sin(this.time * w * 6.283 - 1.1) * a * .7; T[I.hl] += Math.sin(this.time * 1.4) * .012; if (a > .02) { T[I.rp] += b * 7; T[I.lp] += Math.max(0, b) * 9; }
        const v = f.st === 'run' ? 2 : f.st[0] === 'w' ? 1 : 0; this.walk += (v - this.walk) * .25; const d = f.walked / this.k;
        if (v === 2) { const q = (Math.sin(d / 1.5 * 6.283) + 1) / 2, A = F('runA'), B = F('runB'); for (let i = 0; i < N; i++) T[i] = B[i] + (A[i] - B[i]) * q; T[I.hu] += Math.abs(Math.cos(d / 1.5 * 6.283)) * .05; half = .06; } else if (this.walk > .02) { this.gait(T, d, .62, .07, Math.min(1, this.walk)); if (f.st === 'walkF') T[I.cp] += 3; if (f.st === 'walkB') T[I.cp] -= 3; }
        if (f.st === 'land') T[I.hu] -= .1 * (1 - t / 5); key = v === 2 ? 'run' : 'stand'; if (this.key === 'atk') half = .06; if (f.rage) { T[I.cp] += 5; T[I.hu] -= .02; mood.yell = .15; } break;
      }
      case 'crouch': set(F('crouch')); T[I.hu] += Math.sin(this.time * 3) * .006; half = .035; break;
      case 'dashF': keys([{ t: 0, p: S }, { t: 6, p: F('dashF'), e: 'o' }, { t: 16, p: S, e: 's' }]); half = .03; break; case 'dashB': keys([{ t: 0, p: S }, { t: 6, p: F('dashB'), e: 'o' }, { t: 19, p: S, e: 's' }]); half = .03; break;
      case 'step': { const fx = Math.sin(f.yaw), fz = Math.cos(f.yaw), s = (sim.right.x * fx + sim.right.z * fz >= 0 ? 1 : -1) * f.stepDir, k = F(s > 0 ? 'stepL' : 'stepR'); keys([{ t: 0, p: S }, { t: 6, p: k, e: 'o' }, { t: 12, p: k, e: 'l' }, { t: 22, p: S, e: 's' }]); half = .03; break; }
      case 'jump': keys([{ t: 0, p: F('jump0'), e: 's' }, { t: 5, p: F('jump0') }, { t: 12, p: F('jump1'), e: 'o' }, { t: 28, p: F('jump1') }, { t: 36, p: F('jump0'), e: 's' }]); half = .02; break;
      case 'atk': {
        const m = f.move; key = 'atk' + m.id + m.cmd + m.strike; half = m.depth > 1 ? .03 : .034; keys(this.swing(m.strike, m.su, m.ac, f.total)); const s = STRIKE[m.strike]; mood.yell = t > m.su - 7 && t < m.su + 12 ? (m.big ? .9 : .35) : 0; T[I.op] *= t > m.su - 8 && t < m.su + 10 ? 1 : .4; aim = 1;
        this.aimAt(f, foe, foeRig, s.limb, m, t); if (m.art && t < m.su) mood.yell = .8; break;
      }
      case 'art': { const A = sim.art; if (!A) { set(S); break; } const last = A.seq.length - 1, at = i => 8 + i * 17 + (i === last ? 26 : 0), i = A.i, n = A.seq[i], a0 = i ? at(i - 1) : 0, local = A.t - a0, su = at(i) - a0; key = 'art' + i; half = .03; T.set(sample(this.swing(n, su, 3, su + 24), local + (i ? 3 : 0) * (1 - local / su), T)); mood.yell = 1; this.aimAt(f, foe, foeRig, STRIKE[n].limb, { su, ac: 3, lv: 'm', rng: 2, force: 1 }, local); break; }
      case 'recover': { const e = this.strike(f.artEnd); sample([{ t: 0, p: e.i }, { t: 4, p: e.i }, { t: 13, p: e.e, e: 'o' }, { t: 40, p: this.swing(f.artEnd, 10, 3, 30).at(-1).p, e: 'x' }], t, T); half = .02; mood.yell = .8; break; }
      case 'block': { const b = H(f.blockLow ? 'blockL' : 'blockH'); keys([{ t: 0, p: b }, { t: f.len * .6, p: b }, { t: f.len + 4, p: f.blockLow ? F('crouch') : S, e: 's' }]); T[I.hf] -= .07 * Math.exp(-t / 5); T[I.cp] += 6 * Math.exp(-t / 4); half = .012; key = 'block' + (f.t < 2 ? this.time : ''); break; }
      case 'stun': case 'arted': {
        const h = f.hurt; key = f.st + h + (t < 2 ? this.time : ''); half = .013; mood.pain = 1; mood.blink = t < 9 ? .8 : 0; if (h === 'crumple') { keys([{ t: 0, p: H('mid') }, { t: 6, p: H('mid') }, { t: 30, p: H('crumple'), e: 's' }]); T[I.lo] = 0; } else { const p = H(h === 'heavy' ? 'heavy' : h), L = f.st === 'arted' ? 30 : f.len; keys([{ t: 0, p }, { t: Math.min(9, L * .35), p, e: 'l' }, { t: L + 2, p: S, e: 's' }]); } break;
      }
      case 'air': {
        const spin = f.hurt === 'spin', a = f.juggle ? H('floatHit') : H('float0'); let b = H('spun'); if (!spin) { const w = sm(.5 - f.vy / .07), up = H('float1'), dn = H('float2'); b = this.air ??= new Float32Array(N); for (let i = 0; i < N; i++) b[i] = up[i] + (dn[i] - up[i]) * w; } key = 'air' + f.juggle + f.hurt + f.bounced + (t < 2 ? this.time : ''); half = .016; mood.pain = 1; mood.open = .6; keys([{ t: 0, p: a }, { t: spin ? 2 : 4, p: a }, { t: spin ? 9 : f.hurt === 'slam' ? 8 : 18, p: b, e: 's' }]); if (spin) { T[I.ty] = -360 * sm(t / 44) * 1.5; } if (f.hurt === 'blast') { T[I.lf] += .1; T[I.rf] += .16; T[I.Lf] += .2; T[I.Rf] += .2; }
        const c = f.vy > 0 && f.juggle === 0 ? 1 : sm(f.y / .55), up = f.vy > 0 && f.juggle === 0 && t < 14 ? 1 - sm(t / 14) : 0; T[I.hu] = .15 + (.66 + .29 * up - .15) * c; y *= .84; if (c < 1 && f.vy <= 0) { const D0 = H('downU'); for (let i = 0; i < N; i++) if (i !== I.hu && i !== I.ty) T[i] += (D0[i] - T[i]) * (1 - c) * .75; } break;
      }
      case 'splat': keys([{ t: 0, p: H('splat') }, { t: 16, p: H('splat') }, { t: 46, p: H('slump'), e: 'i' }]); half = .014; mood.pain = 1; if (f.t < 2) key += this.time; break;
      case 'slump': set(H('slump')); half = .05; mood.pain = f.hp > 0 ? .6 : 0; mood.blink = f.hp > 0 ? 0 : 1; break;
      case 'down': set(H('downU')); { const b = Math.exp(-t / 7) * Math.abs(Math.sin(t * .36)); T[I.hu] += b * .1; T[I.lu] += b * .12; T[I.ru] += b * .16; T[I.cp] += b * 8; } half = .022; mood.pain = t < 30 ? 1 : .4; mood.blink = f.hp > 0 ? 0 : 1; mood.open = .7; break;
      case 'getup': keys([{ t: 0, p: H('downU') }, { t: 16, p: F('rise'), e: 's' }, { t: 30, p: S, e: 's' }]); half = .04; break;
      case 'roll': { const r = F('roll'), back = (f.rollX < 0) !== f.flip, s = make({}, S); if (back) s[I.tp] = -360; const m = Float32Array.from(r); m[I.tp] = back ? -210 : -40; keys([{ t: 0, p: H('downU') }, { t: 14, p: m, e: 's' }, { t: 34, p: s, e: 's' }]); half = .03; break; }
      case 'grab': keys([{ t: 0, p: S }, { t: 11, p: G('reach'), e: 'o' }, { t: 17, p: G('reach') }, { t: 34, p: S, e: 's' }]); half = .03; break;
      case 'throw': this.thrower(f, foe, foeRig, T, S, G, t); key = 'throw' + f.kind; half = .03; mood.yell = t > 30 ? .7 : .2; aim = f.kind === 'knee' ? 1 : 0; break;
      case 'held': {
        const TH = THROW[foe.kind], v = TH.at(foe.t), F0 = { x: Math.sin(foe.yaw), z: Math.cos(foe.yaw) }, fly = foe.kind !== 'knee' && (Math.abs(v.tp) > 14 || v.H > 1 || foe.kind === 'slam'); x = foe.x + F0.x * v.f; z = foe.z + F0.z * v.f; y = 0; yaw = foe.yaw + Math.PI; key = 'held' + foe.kind + fly; half = .045; mood.pain = foe.t > 16 ? 1 : .3; mood.open = .6;
        set(foe.kind === 'knee' ? H('clinch') : fly && foe.kind !== 'slam' ? G('limp') : H('held')); if (foe.kind === 'slam') { const A = H('held'), B = G('sit'), C = G('limp'), u = sm((foe.t - 12) / 20), w = sm((foe.t - 50) / 9); for (let i = 0; i < N; i++) { const q = A[i] + (B[i] - A[i]) * u; T[i] = q + (C[i] - q) * w; } } if (foe.kind === 'knee') { for (const [q] of TH.hits) if (foe.t >= q && foe.t < q + 12) { const j = Math.exp(-(foe.t - q) / 4); T[I.hf] -= .2 * j; T[I.cp] += 11 * j; T[I.hu] += .06 * j; } break; }
        // Carried at the thrower's height, whatever the size of the body
        if (fly) { const h = v.H * (this.k + (foeRig ? foeRig.k - this.k : 0) * Math.max(clamp(Math.abs(v.tp) / 60), clamp((v.H - .92) / .5))) / this.k, s = h - .92; T[I.hu] = h; T[I.lu] += s; T[I.ru] += s; T[I.tp] = v.tp; } break;
      }
      default: set(S);
    }
    const hang = (f.st === 'air' || f.st === 'down') && !f.flip && f.hurt !== 'trip' ? .24 * this.k : 0; this.hang = this.first ? hang : (this.hang || 0) + (hang - (this.hang || 0)) * (frozen ? .06 : .16); if (this.hang > .002) { x -= Math.sin(yaw) * this.hang; z -= Math.cos(yaw) * this.hang; const r = Math.hypot(x, z), R = RING + .06; if (r > R) { x *= R / r; z *= R / r; } }
    // Turning round after a throw changes which way the body faces; carry the pose over so nothing jumps
    const jump = wrap(yaw - this.was.yaw) / D; if (this.first) { this.blend.out.set(T); this.blend.prev.set(T); Object.assign(this.was, { x, y, z, yaw }); this.first = false; this.key = key; } else if (Math.abs(jump) > 90) { turned(this.blend.out, -jump); turned(this.blend.prev, -jump); this.was.yaw = yaw; this.blend.switch(half); }
    if (key !== this.key) { this.blend.switch(half); this.key = key; } if (Math.hypot(x - this.was.x, z - this.was.z) > .5) { this.was.x = x; this.was.z = z; this.was.y = y; }
    this.now.x = x; this.now.y = y; this.now.z = z; this.now.yaw = this.was.yaw + wrap(yaw - this.was.yaw); this.blend.push(T, frozen ? dt * .5 : dt); this.aim = aim; this.want = mood; this.want.open = Math.max(mood.open || 0, this.blend.out[I.op]);
    this.shake = frozen && ['stun', 'air', 'arted', 'splat', 'held', 'block'].includes(f.st) ? (f.st === 'block' ? .008 : .02) : 0; if (this.time > (this.nextBlink || 0)) this.nextBlink = this.time + 1.5 + Math.random() * 3; if (this.nextBlink - this.time < .1) this.want.blink = 1;
  }
  /** Draw the striking hand or foot to the place it actually lands. */
  aimAt(f, foe, rig, limb, m, t) {
    this.tip = limb; if (!'HF'.includes(limb[0]) || limb === 'HD' || !rig) return; const w = clamp(1 - (m.su - t) / 4) * clamp(1 - (t - m.su - m.ac - 1) / 6); if (w <= 0) return; const d = Math.hypot(foe.x - f.x, foe.z - f.z); if (d > m.rng + .35 || ['jump', 'step', 'dashB'].includes(foe.st) && !f.landed) return;
    const at = rig.at, low = foe.st === 'air' || foe.st === 'down' || foe.st === 'splat' || foe.st === 'slump', p = (low ? at.chest.clone().lerp(at.hip, .35) : m.lv === 'h' ? at.head.clone() : m.lv === 'l' ? at.kneeL.clone().lerp(at.footL, .45) : at.chest.clone().lerp(at.hip, .2)); if (limb[0] === 'F' && m.lv === 'm' && !low) p.y -= .06;
    const nx = f.x - p.x, nz = f.z - p.z, n = Math.hypot(nx, nz) || 1, r = m.lv === 'h' ? .1 : m.lv === 'l' ? .05 : .13; p.x += nx / n * r; p.z += nz / n * r; this.reach.push({ limb, point: p, w: w * (limb[0] === 'F' ? .8 : .92) });
  }
  thrower(f, foe, rig, T, S, G, t) {
    const k = f.kind; let keys; if (k === 'knee') keys = [{ t: 0, p: G('reach') }, { t: 14, p: G('hold'), e: 's' }, { t: 20, p: G('hold') }, { t: 26, p: G('knee'), e: 'i' }, { t: 30, p: G('knee') }, { t: 37, p: G('hold'), e: 's' }, { t: 42, p: G('knee'), e: 'i' }, { t: 45, p: G('knee') }, { t: 50, p: this.strike('elbow').w, e: 's' }, { t: 55, p: this.strike('elbow').i, e: 'i' }, { t: 62, p: this.strike('elbow').e, e: 'o' }, { t: 74, p: S, e: 's' }];
    else if (k === 'toss') keys = [{ t: 0, p: G('reach') }, { t: 10, p: G('hold'), e: 's' }, { t: 26, p: G('turn'), e: 's' }, { t: 46, p: G('over'), e: 'i' }, { t: 58, p: G('over') }, { t: 78, p: G('turnEnd'), e: 's' }]; else if (k === 'suplex') keys = [{ t: 0, p: G('reach') }, { t: 10, p: G('hold'), e: 's' }, { t: 22, p: G('lift'), e: 's' }, { t: 38, p: G('arch'), e: 'i' }, { t: 53, p: G('bridge'), e: 'i' }, { t: 66, p: G('bridge') }, { t: 88, p: G('turnEnd'), e: 's' }];
    else keys = [{ t: 0, p: G('reach') }, { t: 10, p: G('hold'), e: 's' }, { t: 22, p: G('lift'), e: 's' }, { t: 42, p: G('high'), e: 's' }, { t: 52, p: G('high') }, { t: 61, p: G('drop'), e: 'i' }, { t: 74, p: G('drop') }, { t: 92, p: S, e: 's' }];
    sample(keys, t, T); const rel = THROW[k].release; if (rig && t > 8 && t < (k === 'knee' ? 46 : rel)) { const w = clamp((t - 8) / 8) * .8, a = rig.at, c = k === 'knee' ? a.head.clone().lerp(a.chest, .45) : a.chest.clone().lerp(a.hip, k === 'slam' ? .85 : .25), sx = Math.cos(f.yaw) * .13, sz = -Math.sin(f.yaw) * .13; const s = k === 'toss' && t > 18 ? -1 : 1; this.reach.push({ limb: 'HL', w, point: new THREE.Vector3(c.x + sx * s, c.y, c.z + sz * s) }, { limb: 'HR', w, point: new THREE.Vector3(c.x - sx * s, c.y, c.z - sz * s) }); }
  }
  /** Blend between the last two steps and pose the body. look: world point for the eyes. */
  draw(body, alpha, look, dt, k) {
    const { prev, out } = this.blend, a = this.was, b = this.now, v = this.view, m = (p, q) => p + (q - p) * alpha; for (let i = 0; i < N; i++) v[i] = m(prev[i], out[i]); v[I.lo] *= this.aim ?? 1; const s = this.shake ? (Math.random() - .5) * 2 * this.shake : 0;
    body.rig.reach = this.reach; body.rig.solve(v, m(a.x, b.x) + s, m(a.y, b.y) * 1, m(a.z, b.z) + s, m(a.yaw, b.yaw), look); body.mood(this.want || {}, dt);
  }
}
