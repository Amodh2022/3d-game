// The fight. 60 steps a second, no graphics. Positions in metres on a round floor.
import { KITS } from './kits.js';

export const HP = 170, RING = 6.6, ROUND = 60, BUF = 9;
const G = 13 / 3600, dist = (a, b) => Math.hypot(b.x - a.x, b.z - a.z), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const IDLE = () => ({ x: 0, y: 0, b: 0 });      // x: screen left/right, y: down/up, b: buttons pressed now (1 LP, 2 RP, 4 LK, 8 RK, 16 heat, 32 throw, 64 art)
const FREE = new Set(['idle', 'walkF', 'walkB', 'crouch', 'run']), LEN = { dashF: 16, dashB: 20, step: 22, jump: 38, land: 5, getup: 30, roll: 34, crouch: 1e9 };

export class Fighter {
  constructor(id, o = {}) { this.kit = KITS[id]; this.id = id; Object.assign(this, { power: 1, max: HP, ...o }); this.wins = 0; this.reset(0, 0, 0); }
  reset(x, z, yaw) {
    Object.assign(this, { x, z, y: 0, yaw, vx: 0, vz: 0, vy: 0, hp: this.max, white: 0, st: 'idle', t: 0, len: 0, move: null, hitDone: false, stun: 0, hurt: 'high', side: 1, combo: 0, comboD: 0, juggle: 0, torn: false, heat: 0, heatOn: 0, artUsed: false, buf: null, tapF: 99, tapB: 99, tapU: 99, tapD: 99, px: 0, py: 0, ws: 0, crouchT: 0, chain: null, walked: 0, freeze: 0, armorHit: 0, dir: { f: 0, u: 0 }, splats: 0, inv: 0, flip: false, grab: null, landed: null, rest: 0, juggleT: 0, stepDir: 1, lastX: x, lastZ: z });
    this.heatLeft = 1; return this;
  }
  get low() { return this.st === 'crouch' || (this.st === 'block' && this.blockLow) || (this.st === 'atk' && this.move.ch && this.t >= this.move.ch && this.t < this.move.su + 6); }
  get air() { return this.st === 'air' || this.st === 'jump'; }
  get rage() { return this.hp > 0 && this.hp <= this.max * .25; }
  get free() { return FREE.has(this.st); }
  get total() { return this.move ? this.move.su + this.move.ac + this.move.rc : 0; }
  go(st, len = 0) { this.st = st; this.t = 0; this.len = len; if (st !== 'atk') { this.move = null; this.chain = null; } }
}

export class Sim {
  constructor(a, b, o = {}) { this.f = [a, b]; this.events = []; this.right = { x: 1, z: 0 }; this.o = { ring: RING, ...o }; this.round(); }
  round() { const [a, b] = this.f; a.reset(-1.15, 0, Math.PI / 2); b.reset(1.15, 0, -Math.PI / 2); this.right = { x: 1, z: 0 }; this.time = ROUND * 60; this.over = false; this.winner = null; this.stop = 0; this.live = true; this.n = 0; this.art = null; }
  emit(type, o) { this.events.push({ type, ...o }); }
  /** One step. Returns what happened, for sound and effects. */
  step(ia, ib) {
    this.events = []; this.n++; const [a, b] = this.f; this.read(a, b, ia); this.read(b, a, ib);
    if (this.stop > 0) { this.stop--; return this.events; }
    if (this.art) { this.artStep(); this.bounds(a); this.bounds(b); return this.events; }
    this.act(a, b); this.act(b, a); this.strike(a, b); this.strike(b, a); this.move(a, b); this.move(b, a); this.collide(a, b); this.bounds(a, b); this.bounds(b, a);
    // Keep "right" steady while the pair circles, so controls never flip under your thumb
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1, s = dx * this.right.x + dz * this.right.z >= 0 ? 1 : -1; if (d > .25) { this.right.x = dx / d * s; this.right.z = dz / d * s; }
    for (const f of this.f) { if (f.heatOn > 0 && f.st !== 'atk' && --f.heatOn === 0) this.emit('heatEnd', { who: f }); if (f.white > 0 && f.heatOn > 0) { const g = Math.min(f.white, .03); f.white -= g; f.hp += g; } }
    if (this.live && !this.over && !this.o.practice) { this.time--; if (a.hp <= 0 || b.hp <= 0 || this.time <= 0) this.finish(); }
    if (this.o.practice) for (const f of this.f) if (f.free && f.hp < f.max && ++f.rest > 50) { f.hp = Math.min(f.max, f.hp + 3); f.white = 0; f.heatLeft = 1; f.artUsed = false; } else if (!f.free) { f.rest = 0; f.hp = Math.max(1, f.hp); }
    return this.events;
  }
  finish() { const [a, b] = this.f; this.over = true; const ko = a.hp <= 0 || b.hp <= 0, d = a.hp / a.max - b.hp / b.max; this.winner = d > 0 ? a : d < 0 ? b : null; if (this.winner) this.winner.wins++; else { a.wins++; b.wins++; } this.emit('over', { ko, winner: this.winner }); }

  // ---- controls ----
  read(f, o, i) {
    const toward = (o.x - f.x) * this.right.x + (o.z - f.z) * this.right.z >= 0 ? 1 : -1, x = i.x * toward, y = i.y; f.dir.f = x; f.dir.u = y;
    f.tapF++; f.tapB++; f.tapU++; f.tapD++; f.dash = 0; f.stepIn = 0;
    if (x > 0 && f.px <= 0) { if (f.tapF < 15) f.dash = 1; f.tapF = 0; } if (x < 0 && f.px >= 0) { if (f.tapB < 15) f.dash = -1; f.tapB = 0; }
    if (y > 0 && f.py <= 0) f.tapU = 0; if (y < 0 && f.py >= 0) f.tapD = 0;
    if (y === 0 && f.py > 0 && f.tapU < 9) f.stepIn = 1; if (y === 0 && f.py < 0 && f.tapD < 9) f.stepIn = -1;
    f.px = x; f.py = y; if (f.dash) f.dashB = [f.dash, 8]; if (f.stepIn) f.stepB = [f.stepIn, 6]; if (f.dashB && --f.dashB[1] < 0) f.dashB = null; if (f.stepB && --f.stepB[1] < 0) f.stepB = null;
    if (i.cmd) f.buf = { cmd: i.cmd, t: BUF }; else if (i.b) {
      let b = i.b | (f.buf && f.buf.b && f.buf.t > BUF - 4 && !f.buf.used ? f.buf.b : 0); f.buf = { b, x, y, t: BUF, ff: f.st === 'dashF' || f.st === 'run' || f.tapF < 10 && f.dash > 0 };
    } else if (f.buf && --f.buf.t <= 0) f.buf = null;
  }
  /** What the buffered press means for this fighter right now. */
  want(f, o) {
    const q = f.buf; if (!q) return null; const k = f.kit; if (q.cmd) return q.cmd === 'throw1' ? { throw: '13' } : q.cmd === 'throw2' ? { throw: '24' } : q.cmd === 'heat' ? this.heatMove(f) : q.cmd === 'art' ? this.artMove(f) : k.cmd[q.cmd] || null;
    const b = q.b; if (b & 64 || (b & 3) === 3 && q.x > 0 && q.y < 0) { const m = this.artMove(f); if (m) return m; } if (b & 16 || (b & 6) === 6) { const m = this.heatMove(f); if (m) return m; if (b & 16) return null; }
    if (b & 32) return { throw: q.x < 0 ? '24' : '13' }; if ((b & 5) === 5) return { throw: '13' }; if ((b & 10) === 10) return { throw: '24' };
    const n = (b & 3) === 3 && k.cmd['1+2'] ? '1+2' : b & 1 ? '1' : b & 2 ? '2' : b & 4 ? '3' : '4', x = q.x > 0 ? 'f' : q.x < 0 ? 'b' : '', y = q.y > 0 ? 'u' : q.y < 0 ? 'd' : '', tries = [];
    if (o.st === 'down' && y === 'd' && dist(f, o) < 1.7) tries.push('g+4'); if (q.ff && !y) tries.push('ff+' + n); if (f.ws > 0 && !y) tries.push('ws+' + n); if (x && y) tries.push(y + x + '+' + n); if (y) tries.push((y === 'u' ? 'uf' : 'd') + '+' + n); if (x) tries.push(x + '+' + n); tries.push(n, n[0]);
    for (const t of tries) if (k.cmd[t]) return k.cmd[t]; return null;
  }
  heatMove(f) { return f.heatOn > 0 ? f.kit.smashM : f.heatLeft ? f.kit.heat : null; }
  artMove(f) { return f.rage && !f.artUsed ? f.kit.artM : null; }
  start(f, o, m) {
    f.buf = null; f.dashB = f.stepB = null; if (m.throw) { f.go('grab', 34); f.grab = m.throw; f.face = 1; return; }
    f.go('atk'); f.move = m; f.hitDone = false; f.chain = null; f.armorHit = 0; f.landed = null; f.ws = 0; if (m.ignite) { f.heatLeft = 0; this.emit('ignite', { who: f }); } if (m.art) { f.artUsed = true; this.emit('artStart', { who: f }); this.stop = 26; } if (m.smash) { f.heatOn = 0; this.emit('smash', { who: f }); }
  }
  // ---- states ----
  act(f, o) {
    f.t++; const d = dist(f, o), { f: x, u: y } = f.dir, sp = f.kit.speed, can = this.live && !this.over; if (f.inv > 0) f.inv--; if (f.ws > 0) f.ws--;
    const F = { x: Math.sin(f.yaw), z: Math.cos(f.yaw) }, L = { x: Math.cos(f.yaw), z: -Math.sin(f.yaw) }, push = (a, s = 0) => { f.vx = F.x * a + L.x * s; f.vz = F.z * a + L.z * s; }, to = Math.atan2(o.x - f.x, o.z - f.z), turn = k => { f.yaw = wrap(f.yaw + clamp(wrap(to - f.yaw), -k, k)); };
    const attack = () => { if (!can) return false; const m = this.want(f, o); if (!m) return false; this.start(f, o, m); return true; };
    switch (f.st) {
      case 'idle': case 'walkF': case 'walkB': case 'crouch': case 'run': {
        turn(.16); push(0); if (!can) { if (f.st !== 'idle') f.go('idle'); return; } if (attack()) return;
        if (f.dashB) { const q = f.dashB[0]; f.dashB = null; f.go(q > 0 ? 'dashF' : 'dashB', LEN[q > 0 ? 'dashF' : 'dashB']); this.emit('dash', { who: f }); return; }
        if (f.stepB) { f.stepDir = f.stepB[0]; f.stepB = null; f.go('step', LEN.step); this.emit('step', { who: f }); return; }
        if (y > 0 && f.tapU > 8) { f.go('jump', LEN.jump); f.jx = x; this.emit('jump', { who: f }); return; }
        if (y < 0) { if (f.st !== 'crouch') f.go('crouch'); f.crouchT++; if (x > 0) push(.012 * sp); return; } if (f.st === 'crouch') { if (f.crouchT > 8) f.ws = 9; f.crouchT = 0; f.go('idle'); }
        if (f.st === 'run') { if (x > 0 && d > 1.1) { push(.072 * sp); return; } f.go('idle'); }
        const s = x > 0 ? 'walkF' : x < 0 ? 'walkB' : 'idle'; if (f.st !== s) f.go(s); if (x > 0) push(.03 * sp); if (x < 0) push(-.024 * sp); return;
      }
      case 'dashF': turn(.1); push(.085 * sp * (1 - f.t / 20)); if (f.t > 4 && attack()) return; if (f.t > 6 && x < 0) { f.go('walkB'); return; } if (f.t >= f.len) f.go(x > 0 && d > 1.3 ? 'run' : 'idle'); return;
      case 'dashB': turn(.1); push(-.11 * sp * (1 - f.t / f.len)); if (f.t > 9 && attack()) return; if (f.t >= f.len) f.go('idle'); return;
      case 'step': { const k = Math.sin(Math.PI * Math.min(1, f.t / 16)), s = (this.right.x * F.x + this.right.z * F.z >= 0 ? 1 : -1) * f.stepDir; push(.006, s * .066 * k * sp); turn(.2); if (f.t > 9 && attack()) return; if (f.t > 11 && x < 0) { f.go('walkB'); return; } if (f.t >= f.len) f.go('idle'); return; }
      case 'jump': if (f.t < 5) { push(0); return; } push(f.jx * .03); f.y = Math.max(0, .95 * Math.sin(Math.PI * (f.t - 5) / 30)); if (f.t >= 35) { f.y = 0; f.go('land', LEN.land); this.emit('land', { who: f }); } return;
      case 'land': push(0); if (f.t >= f.len) f.go('idle'); return;
      case 'atk': {
        const m = f.move, T = f.total; if (f.t < m.su * .55) turn(m.trk ? .12 : .05); else if (m.trk && f.t < m.su) turn(.07 * m.trk); const w = m.fw / Math.max(4, m.su - 3), go = f.t > 3 && f.t <= m.su && d > .78; const chase = (o.st === 'air' || o.st === 'splat') && f.t <= m.su && d > .95 ? Math.min(.055, (d - .9) * .25) : 0; push(go || chase ? Math.max(w, chase) : 0);
        if (f.t === Math.max(1, m.su - 6)) this.emit('swing', { who: f, move: m });
        // Strings: a press during the hit is remembered and starts the next one
        if (f.buf && f.t > 2 && !m.throw) { const n = this.nextOf(f, m); if (n) { f.chain = n; f.buf = null; } } if (f.chain && f.t >= m.su + m.ac + 1) { const n = f.chain; f.chain = null; f.t = 0; f.move = n; f.hitDone = false; f.landed = null; return; }
        if (f.t >= T) { f.go('idle'); attack(); } return;
      }
      case 'grab': push(f.t < 12 ? .03 : 0); if (f.t < 10) turn(.08); if (f.t === 12 && !this.over) this.grabTry(f, o, d); if (f.t >= f.len) f.go('idle'); return;
      case 'block': case 'stun': f.vx *= .82; f.vz *= .82; if (f.st === 'stun' && f.hurt === 'crumple' && f.t > 34) { this.down(f); return; } if (f.t >= f.len) { f.juggle = 0; f.comboD = 0; f.go('idle'); if (f.dir.f >= 0) attack(); } return;
      case 'air': { f.vy -= G * (1 + f.juggle * .09); f.y += f.vy; if (f.y <= 0 && f.vy < 0) { f.y = 0; if (f.hurt === 'slam' && !f.bounced) { f.bounced = true; f.vy = .032; this.emit('thud', { who: f, hard: 1 }); return; } this.down(f); } return; }
      case 'splat': f.vx = f.vz = 0; if (f.t >= f.len) { f.go('slump', 46); } return;
      case 'slump': f.vx = f.vz = 0; if (f.t >= f.len) { if (f.hp <= 0) f.t = f.len; else f.go('getup', LEN.getup); } return;
      case 'down': f.vx *= .86; f.vz *= .86; if (f.hp <= 0 || this.over) return; if (f.t > 16 && (x || y || f.buf || f.t > 60)) { f.juggle = 0; f.comboD = 0; if (x) { f.go('roll', LEN.roll); f.rollX = x; } else f.go('getup', LEN.getup); f.inv = 20; } return;
      case 'getup': push(0); if (!f.flip || f.t > 8) turn(.2); if (f.t >= f.len) { f.go('idle'); f.flip = false; f.juggle = 0; f.comboD = 0; attack(); } return;
      case 'roll': push(f.rollX * (f.flip ? -1 : 1) * .055 * Math.sin(Math.PI * Math.min(1, f.t / (f.len - 8)))); if (!f.flip || f.t > f.len - 14) turn(.24); if (f.t >= f.len) { f.go('idle'); f.flip = false; } return;
      case 'held': case 'throw': f.vx = f.vz = 0; if (f.st === 'throw') this.throwStep(f, o); return;
      default: push(0);
    }
  }
  nextOf(f, m) { const q = f.buf; if (q.cmd) return m.next[q.cmd]; const b = q.b; return ((b & 3) === 3 && m.next['1+2']) || (b & 1 && m.next['1']) || (b & 2 && m.next['2']) || (b & 4 && m.next['3']) || (b & 8 && m.next['4']) || null; }
  // ---- hits ----
  strike(f, o) {
    const m = f.move; if (f.st !== 'atk' || f.hitDone || f.t < m.su || f.t >= m.su + m.ac) return; const F = { x: Math.sin(f.yaw), z: Math.cos(f.yaw) }, dx = o.x - f.x, dz = o.z - f.z, fwd = dx * F.x + dz * F.z, lat = Math.abs(dx * F.z - dz * F.x), reach = m.rng + (o.air || o.st === 'splat' ? .22 : .06);
    const miss = why => { if (!f.whiffed || f.whiffed !== m) { f.whiffed = m; this.emit('whiff', { who: f, by: o, why }); } };
    if (fwd < -.1 || fwd > reach) return; if (lat > (m.trk ? .5 + .5 * m.trk : .36)) { miss('step'); return; }
    if (o.inv > 0 || o.st === 'held' || o.st === 'throw') return; if (o.st === 'down' || o.st === 'slump') { if (m.lv !== 'l' && !m.otg && !(o.st === 'down' && o.t < 9 && m.lv === 'm') && o.st !== 'slump') return; if (o.otg) return; }
    if (o.st === 'air' && o.y > 1.55) return; if (o.st === 'jump' && o.y > .35 && m.lv === 'l') { miss('over'); return; } if (o.st === 'atk' && o.move.cl && o.t >= o.move.cl && o.t < o.move.su + 9 && m.lv === 'l') { miss('over'); return; }
    if (o.low && m.lv === 'h' && !o.air) { miss('under'); return; }
    f.hitDone = true; const p = { x: o.x - F.x * .16, z: o.z - F.z * .16, y: o.st === 'air' ? o.y + .75 : o.st === 'down' ? .25 : m.lv === 'h' ? 1.55 : m.lv === 'm' ? 1.2 : .4 };
    // Guard: hold back. Standing stops highs and mids, crouching stops lows
    const neutral = o.free || o.st === 'block', back = o.dir.f < 0 || o.guard, lowG = o.dir.u < 0; if (neutral && back && !o.air && (lowG ? m.lv !== 'm' : m.lv !== 'l')) {
      const left = m.su + m.ac + m.rc - f.t; o.go('block', Math.max(6, left + m.bl)); o.blockLow = lowG; this.shove(o, F, m.big ? .07 : .045); f.landed = 'block'; let chip = f.heatOn > 0 || m.art || m.smash ? m.d * .22 : 0; if (chip) { chip = Math.min(chip, o.hp - 1); o.hp -= chip; o.white += chip * .8; }
      this.stop = m.big ? 7 : 4; this.emit('block', { who: f, target: o, move: m, p, adv: m.bl }); if (m.ignite) this.ignite(f); return;
    }
    // Armour: some big moves swing straight through one hit
    if (o.st === 'atk' && o.move.armor && o.armorHit < o.move.armor && o.t > 6 && o.t < o.move.su && m.lv !== 'l' && !m.art) { o.armorHit++; const d = m.d * .6; o.hp = Math.max(1, o.hp - d); o.white += d; this.stop = 8; this.emit('armor', { who: f, target: o, p, move: m }); return; }
    this.land(f, o, m, p, F);
  }
  shove(o, F, v) { o.vx = F.x * v; o.vz = F.z * v; }
  land(f, o, m, p, F) {
    const counter = o.st === 'atk' && o.t < o.move.su + o.move.ac, punish = o.st === 'atk' && !counter, airborne = o.st === 'air', grounded = o.st === 'down' || o.st === 'slump', splat = o.st === 'splat', wasCombo = airborne || splat || grounded || o.st === 'stun'; f.combo = wasCombo ? f.combo + 1 : 1; if (f.combo === 1) { o.comboD = 0; o.juggle = 0; o.torn = false; o.splats = 0; o.otg = false; }
    let scale = airborne || splat ? [1, .75, .62, .52, .45, .4, .36][Math.min(6, o.juggle)] : f.combo > 2 ? .8 : 1; if (grounded) scale = .5; if (counter) scale *= 1.2; if (f.rage) scale *= 1.12; if (f.heatOn > 0) scale *= 1.08;
    let d = Math.round(m.d * f.power * scale * 10) / 10; o.hp = Math.max(0, o.hp - d); if (airborne || splat) o.white = Math.min(o.max - o.hp, o.white + d * .3); o.comboD += d; const effect = counter && m.co ? m.co : m.hi, big = !!m.big || counter && !!m.co; f.landed = 'hit';
    const e = { who: f, target: o, move: m, p, d, counter, punish, effect, big, combo: f.combo, total: o.comboD, air: airborne }; this.stop = m.art || m.smash ? 18 : counter && big ? 15 : big ? 10 : 5; if (o.hp <= 0) this.stop = 20;
    o.side = m.strike.endsWith('L') || ['jab', 'hook', 'sidekick', 'leadkick', 'toekick', 'hammerfist', 'flykick'].includes(m.strike) ? -1 : 1; if (m.ignite) this.ignite(f); this.emit('hit', e);
    if (m.art && o.hp > 0 || m.art) { if (!airborne || o.y < .9) { this.artBegin(f, o); return; } }
    const fly = (vy, v, hurt = 'float', cap = 1.35) => { o.go('air'); o.flip = false; if (airborne) vy = Math.min(vy, Math.sqrt(2 * G * (1 + o.juggle * .09) * Math.max(.06, cap - o.y))); o.vy = vy; o.hurt = hurt; o.bounced = false; o.y = Math.max(o.y, .05); this.shove(o, F, v); o.yaw = Math.atan2(-F.x, -F.z); };
    if (airborne) { o.juggle++; if (m.tor && !o.torn) { o.torn = true; fly(.092, .016, 'spin', 1.4); this.emit('tornado', { who: f, target: o }); } else if (typeof effect === 'string' && effect !== 'stag' && effect !== 'launch' && effect !== 'crumple') fly(effect === 'floor' ? -.07 : .04, effect === 'blast' ? .075 : .04, effect === 'floor' ? 'slam' : 'blast'); else fly(Math.max(.04, .068 - o.juggle * .0045), .012); return; }
    if (splat) { o.juggle++; if (o.juggle > 5 || big) { o.go('slump', 50); } else { o.len = Math.min(o.len + 6, o.t + 26); } return; }
    if (grounded) { o.otg = true; if (o.st === 'down') { o.t = 0; o.vy = 0; } return; }
    if (o.hp <= 0 && !(typeof effect === 'string' && effect !== 'stag' && effect !== 'crumple')) { fly(.045, .05, 'blast'); return; }
    if (o.air) { fly(.06, .03); return; }
    const left = m.su + m.ac + m.rc - f.t; switch (effect) {
      case 'launch': fly(.098, .012); this.emit('launch', { who: f, target: o }); break; case 'kd': fly(.05, .045, 'blast'); break; case 'blast': fly(.046, .095, 'blast'); break; case 'floor': fly(-.05, .015, 'slam'); break; case 'trip': fly(.035, .012, 'trip'); break;
      case 'crumple': o.go('stun', 60); o.hurt = 'crumple'; this.shove(o, F, .01); break; case 'stag': o.go('stun', left + 13); o.hurt = 'heavy'; this.shove(o, F, .075); break;
      default: o.go('stun', Math.max(8, left + effect)); o.hurt = m.lv === 'h' ? (o.side > 0 ? 'high' : 'highR') : m.lv === 'm' ? 'mid' : 'low'; this.shove(o, F, m.next && Object.keys(m.next).length ? .022 : .05);
    }
  }
  ignite(f) { if (f.heatOn <= 0) { f.heatOn = 600; this.emit('heatOn', { who: f }); } }
  down(f) { f.y = 0; f.vy = 0; f.go('down'); f.otg = false; this.emit('thud', { who: f }); }
  // ---- throws: 1 breaks a 1+3 throw, 2 breaks a 2+4 throw ----
  grabTry(f, o, d) {
    if (d > 1.12 || o.low || o.air || o.inv > 0 || !(o.free || o.st === 'block' || o.st === 'dashF' || o.st === 'step' || o.st === 'grab' || o.st === 'atk')) { this.emit('whiff', { who: f, by: o, why: o.low ? 'under' : 'far' }); return; }
    if (o.st === 'grab') { this.breakThrow(f, o); return; } const [kind, name] = f.kit.throws[f.grab]; f.go('throw', THROW[kind].len); f.kind = kind; f.throwName = name; o.go('held', 1e9); o.kind = kind; o.buf = null; f.hits = 0; this.emit('grab', { who: f, target: o, key: f.grab === '13' ? 1 : 2, name }); f.yaw = Math.atan2(o.x - f.x, o.z - f.z); o.yaw = wrap(f.yaw + Math.PI);
    const F = { x: Math.sin(f.yaw), z: Math.cos(f.yaw) }; o.x = f.x + F.x * .72; o.z = f.z + F.z * .72;
    // With a wall in the way, the pair shuffles inwards first
    const e = THROW[kind].at(1e3).f, ex = f.x + F.x * e, ez = f.z + F.z * e, r = Math.hypot(ex, ez), over = r - (this.o.ring - .5); f.drift = over > 0 ? { x: -ex / r * over / 16, z: -ez / r * over / 16 } : null;
  }
  breakThrow(f, o) { for (const q of [f, o]) { q.go('block', 22); q.blockLow = false; q.y = 0; } const F = { x: Math.sin(f.yaw), z: Math.cos(f.yaw) }; this.shove(o, F, .06); this.shove(f, { x: -F.x, z: -F.z }, .06); this.emit('break', { who: o, target: f, p: { x: (f.x + o.x) / 2, y: 1.3, z: (f.z + o.z) / 2 } }); }
  throwStep(f, o) {
    const T = THROW[f.kind], key = f.grab === '13' ? 1 : 2; if (f.t < 23 && o.buf && (o.buf.b & key || o.buf.cmd === 'break')) { o.buf = null; this.breakThrow(f, o); return; }
    const F = { x: Math.sin(f.yaw), z: Math.cos(f.yaw) }, v = T.at(f.t); if (o.st === 'held') { if (f.drift && f.t <= 16) { f.x += f.drift.x; f.z += f.drift.z; } o.x = f.x + F.x * v.f; o.z = f.z + F.z * v.f; o.lastX = o.x; o.lastZ = o.z; }
    for (const [t, d] of T.hits) if (f.t === t) { const dmg = d * f.power; o.hp = Math.max(0, o.hp - dmg); const p = { x: o.x, y: t === T.hits.at(-1)[0] && T.end === 'down' ? .2 : 1.1, z: o.z }; this.stop = 8; this.emit('hit', { who: f, target: o, move: { strike: 'body', lv: 'm', name: f.throwName }, p, d: dmg, big: true, throw: 1, combo: 0, total: dmg }); }
    if (f.t >= T.release && o.st === 'held') { o.y = 0; if (T.end === 'down') { this.down(o); o.yaw = wrap(f.yaw + Math.PI); o.flip = !!T.swap; } else { o.go('air'); o.vy = .05; o.hurt = 'blast'; this.shove(o, F, .06); } o.inv = 14; }
    if (f.t >= f.len) { if (T.swap) f.yaw = wrap(f.yaw + Math.PI); f.go('idle'); }
  }
  // ---- the comeback move ----
  artBegin(f, o) { this.art = { f, o, t: 0, seq: f.kit.art, i: 0 }; f.go('art'); o.go('arted'); o.y = 0; f.yaw = Math.atan2(o.x - f.x, o.z - f.z); o.yaw = wrap(f.yaw + Math.PI); this.stop = 46; this.emit('art', { who: f, target: o, name: f.kit.artName }); }
  artStep() {
    const A = this.art, { f, o } = A; A.t++; f.t++; o.t++; const F = { x: Math.sin(f.yaw), z: Math.cos(f.yaw) }, d = dist(f, o), want = 1.08, k = (d - want) * .2; f.x += F.x * k; f.z += F.z * k; const beat = 17, last = A.seq.length - 1, at = 8 + A.i * beat + (A.i === last ? 26 : 0);
    if (A.t === at) { const fin = A.i === last, dmg = (fin ? 20 : 7) * f.power; o.hp = Math.max(fin ? 0 : 1, o.hp - dmg); o.comboD += dmg; f.combo++; o.side = -o.side; o.hurt = ['high', 'mid', 'highR'][A.i % 3]; o.t = 0; this.stop = fin ? 22 : 4; const p = { x: o.x - F.x * .15, y: A.i % 3 === 1 ? 1.1 : 1.5, z: o.z - F.z * .15 }; this.emit('hit', { who: f, target: o, move: { strike: A.seq[A.i], lv: 'm', name: f.kit.artName }, p, d: dmg, big: fin || A.i % 2 === 0, art: 1, combo: f.combo, total: o.comboD, fin });
      if (fin) { this.art = null; f.go('recover', 40); f.artEnd = A.seq[last]; o.go('air'); o.vy = .062; o.hurt = 'blast'; o.juggle = 6; o.torn = true; this.shove(o, F, .11); if (o.hp <= 0 && this.live && !this.over && !this.o.practice) this.finish(); } else A.i++; }
  }
  // ---- bodies ----
  move(f) { if (f.st === 'recover' && f.t >= f.len) f.go('idle'); const s = f.st; if (s === 'held') return; f.x += f.vx; f.z += f.vz; if (s !== 'air' && s !== 'block' && s !== 'stun' && s !== 'down') { f.vx = f.vz = 0; } f.walked += Math.hypot(f.x - f.lastX, f.z - f.lastZ) * ((f.x - f.lastX) * Math.sin(f.yaw) + (f.z - f.lastZ) * Math.cos(f.yaw) >= 0 ? 1 : -1); f.lastX = f.x; f.lastZ = f.z; }
  collide(a, b) {
    for (const [f, o] of [[a, b], [b, a]]) if ((f.st === 'down' || f.st === 'slump') && f.t > 2 && !o.air && !['down', 'slump', 'throw', 'held', 'roll', 'getup', 'splat'].includes(o.st)) { const d = dist(f, o), min = f.flip ? 1.15 : .98; if (d < min && d > .01) { const k = Math.min(.035, min - d) / d; o.x += (o.x - f.x) * k; o.z += (o.z - f.z) * k; } }
    if ([a, b].some(f => f.st === 'held' || f.st === 'throw' || f.st === 'down' || f.st === 'roll' || f.y > .8)) return; const d = dist(a, b), min = a.st === 'air' || b.st === 'air' ? .5 : .74 + (a.kit.stance === 'grappler' ? .05 : 0) + (b.kit.stance === 'grappler' ? .05 : 0); if (d < min) { const nx = d > .01 ? (b.x - a.x) / d : 1, nz = d > .01 ? (b.z - a.z) / d : 0, p = (min - d) / 2; a.x -= nx * p; a.z -= nz * p; b.x += nx * p; b.z += nz * p; } }
  bounds(f, o) {
    const r = Math.hypot(f.x, f.z), R = this.o.ring; if (r <= R) return; const nx = f.x / r, nz = f.z / r, out = f.vx * nx + f.vz * nz; f.x = nx * R; f.z = nz * R; f.lastX = f.x; f.lastZ = f.z;
    if (f.st === 'air' && out > .03 && f.splats < 1 && f.y < 1.7 && f.vy < .06) { f.splats++; f.go('splat', 46); f.y = 0; f.vy = 0; f.yaw = Math.atan2(-nx, -nz); f.hp = Math.max(f.hp > 0 ? 1 : 0, f.hp - 5); f.comboD += 5; this.stop = 10; this.emit('wall', { who: f, p: { x: f.x, y: 1.2, z: f.z } }); } else if (f.st === 'air') { f.vx -= nx * out * 1.2; f.vz -= nz * out * 1.2; }
  }
}
/** Where a thrown body is, relative to the thrower: f metres ahead, H hip height, tp degrees tumbled forwards. A smooth curve through the keys. */
const path = keys => t => {
  let i = 0; while (i < keys.length - 2 && keys[i + 1][0] <= t) i++; const a = keys[i], b = keys[i + 1], p = keys[i - 1], n = keys[i + 2], h = b[0] - a[0], u = clamp((t - a[0]) / h, 0, 1), v = u * u, w = v * u;
  const m = j => (2 * w - 3 * v + 1) * a[j] + (w - 2 * v + u) * h * (p ? (b[j] - p[j]) / (b[0] - p[0]) : 0) + (3 * v - 2 * w) * b[j] + (w - v) * h * (n ? (n[j] - a[j]) / (n[0] - a[0]) : (b[j] - a[j]) / h); return { f: m(1), H: m(2), tp: m(3) };
};
export const THROW = {
  knee: { len: 74, release: 56, hits: [[26, 10], [42, 12], [55, 12]], end: 'air', at: path([[0, .72, .92, 0], [74, .72, .92, 0]]) },
  toss: { len: 78, release: 51, hits: [[50, 34]], end: 'down', swap: 1, at: path([[0, .72, .92, 0], [14, .52, .93, 6], [25, .3, 1.12, 52], [33, .02, 1.3, 108], [40, -.45, 1.18, 170], [46, -.86, .7, 228], [50, -1.12, .24, 262]]) },
  suplex: { len: 88, release: 55, hits: [[54, 38]], end: 'down', swap: 1, at: path([[0, .72, .92, 0], [14, .5, .92, 0], [24, .36, 1.12, 20], [32, .12, 1.4, 66], [40, -.45, 1.42, 132], [47, -1.08, 1.02, 194], [54, -1.62, .42, 244]]) },
  slam: { len: 92, release: 62, hits: [[61, 40]], end: 'down', at: path([[0, .72, .92, 0], [14, .54, .94, 2], [24, .44, 1.18, 8], [34, .3, 1.52, 10], [40, .25, 1.6, 6], [48, .25, 1.61, -6], [55, .62, 1.22, -50], [61, 1.05, .24, -88]]) },
};
