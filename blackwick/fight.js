// The fight itself: a fixed 60 Hz simulation with no rendering, so it runs in Node for tests.
import { MOVES, POSE, WEAPONS } from './moves.js';

export const WALL = 5.4, ROUND = 60, SWING = 0.95;
const DT = 1 / 60, G = 17;
const LEG = 0.45, UARM = 0.29, FARM = 0.29, TORSO = 0.5;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const mix = (a, b, k, out) => { for (let i = 0; i < a.length; i++) out[i] = a[i] + (b[i] - a[i]) * k; return out; };
export const NO_INPUT = () => ({ l: 0, r: 0, u: 0, d: 0, j: 0, k: 0, s: 0, z: 0 });

// Joint order used by the renderer
export const J = Object.fromEntries(['hip', 'chest', 'neck', 'head', 'shF', 'elF', 'haF', 'shB', 'elB', 'haB', 'hpF', 'knF', 'ftF', 'hpB', 'knB', 'ftB', 'tipF', 'tailF', 'tipB'].map((k, i) => [k, i * 3]));
const NJ = 19;

export class Fighter {
  constructor(o) {
    Object.assign(this, { weapon: 'fists', hp: 100, power: 1, haste: 1, size: 1, meterGain: 1, leech: 0, parry: 7 }, o);
    this.maxHp = this.hp; this.wins = 0; this.meter = o.meter || 0;
    this.J = new Float32Array(NJ * 3); this.prevJ = new Float32Array(NJ * 3); this.pose = new Float32Array(14); this.from = new Float32Array(14);
    this.goal = new Float32Array(14);
    this.reset(o.x || 0, o.face || 1);
  }
  get arm() { return WEAPONS[this.weapon]; }
  reset(x, face) {
    Object.assign(this, { x, y: 0, vx: 0, vy: 0, face, hp: this.maxHp, state: 'idle', t: 0, move: null, frame: 0, guard: 100, combo: 0, comboT: 0, walk: 0, buf: null, bufT: 0, blockT: 0, tapT: 99, tapDir: 0, juggle: 0, lastDir: 0, hitPose: POSE.hitMid, connected: false, safe: 0, flame: false, yaw: 0, splat: false });
    this.pose.set(POSE.idle); this.solve(); this.still();
  }
  // Nothing to interpolate: previous step equals this one
  still() { this.prevJ.set(this.J); this.pjx = this.jx; this.pface = this.jface; this.px = this.x; }
  set(state, t = 0) { this.state = state; this.t = 0; this.len = t; if (state !== 'attack') this.move = null; }
  get grounded() { return this.y <= 0 && this.vy <= 0; }
  get free() { return this.state === 'idle' || this.state === 'crouch' || this.state === 'block' || (this.state === 'step' && this.t > 13); }
  get might() { return this.power * (this.flame ? 1.15 : 1); }

  start(name) {
    this.move = MOVES[name]; this.frame = 0; this.state = 'attack'; this.t = 0; this.connected = false; this.buf = null; this.dodged = false;
    this.from.set(this.pose); this.sound = false;
  }
  // Which move a button means right now
  pick(btn, dir, down) {
    const armed = this.arm.len > 0;
    if (btn === 's') return this.meter >= 100 && this.grounded ? 'shadow' : null;
    if (!this.grounded) return btn === 'k' ? 'airkick' : armed ? 'airslash' : 'airpunch';
    if (btn === 'k') return down ? 'sweep' : dir > 0 ? 'flykick' : 'kick';
    if (down) return armed ? 'rising' : 'uppercut';
    if (dir > 0) return armed ? 'thrust' : 'lunge';
    return armed ? 'slash' : 'jab';
  }

  control(inp, foe, ev) {
    const dir = (inp.r - inp.l) * this.face;
    for (const b of ['s', 'j', 'k']) if (inp[b]) { this.buf = b; this.bufT = 10; this.bufDir = dir; this.bufDown = inp.d; }
    if (this.bufT > 0) this.bufT--; else this.buf = null;
    if (inp.z) { this.zT = 12; this.zDown = inp.d; } else if (this.zT > 0) this.zT--;
    this.tapT++;
    const tap = dir && dir !== this.lastDir; let dash = 0;
    if (tap) { if (this.tapDir === dir * this.face && this.tapT < 15) dash = dir; this.tapDir = dir * this.face; this.tapT = 0; }
    this.lastDir = dir;

    if (this.free) {
      if (Math.abs(foe.x - this.x) > 0.08) this.face = foe.x > this.x ? 1 : -1;
      if (this.buf) { const m = this.pick(this.buf, this.bufDir, this.bufDown); this.buf = null; if (m) { if (m === 'shadow') { this.meter = 0; ev.push({ type: 'charge', who: this }); } this.start(m); return; } }
      if (inp.u) { this.vy = 6; this.vx = dir * this.face * 2.7; this.set('jump'); ev.push({ type: 'jump', who: this }); return; }
      if (this.zT > 0 && this.state !== 'step') { this.zT = 0; this.set('step', 20); this.stepDir = this.zDown ? 1 : -1; this.vx = 0; ev.push({ type: 'step', who: this }); return; }
      if (dash) { this.set('dash', 17); this.dashDir = dash; this.vx = dash * this.face * 5.6; if (dash < 0) this.safe = 10; ev.push({ type: 'dash', who: this }); return; }
      if (this.state === 'step') return;
      const wants = dir < 0 || (inp.d && dir < 0);
      this.blockT = wants ? this.blockT + 1 : 0;
      this.crouching = !!inp.d;
      // Back both retreats and guards, as long as an attack is coming the guard goes up.
      const threat = foe.state === 'attack' && Math.abs(foe.x - this.x) < 3.2;
      this.state = wants && (threat || inp.d) ? 'block' : inp.d ? 'crouch' : 'idle';
      const sp = this.state === 'idle' ? (dir > 0 ? 2.3 : dir < 0 ? -1.7 : 0) * this.haste : 0;
      this.vx += (sp * this.face - this.vx) * 0.35;
    } else if (this.state === 'jump') {
      if (this.buf && this.buf !== 's') this.start(this.pick(this.buf, 0, 0));
    } else if (this.state === 'attack') {
      const m = this.move;
      if (m.next && this.frame >= m.from && this.frame < m.n - 3 && this.buf === (m.name.includes('kick') ? 'k' : 'j') && !this.bufDown && this.bufDir <= 0) this.start(m.next);
      else if (this.connected && this.frame >= m.on[1] && this.buf && (!m.heavy || m.launch) && !m.air) {     // cancel a landed light into another command
        const n = this.pick(this.buf, this.bufDir, this.bufDown);
        if (n && n !== m.name && !(m.next && (n === 'jab' || n === 'slash'))) { if (n === 'shadow') { this.meter = 0; ev.push({ type: 'charge', who: this }); } this.start(n); }
      }
    }
  }

  advance(foe, ev) {
    this.t++; if (this.safe > 0) this.safe--;
    if (this.comboT > 0 && --this.comboT === 0) this.combo = 0;
    if (this.state !== 'block') this.guard = Math.min(100, this.guard + 0.35);
    let goal = POSE.idle, rate = 0.22;
    const g = this.goal;
    switch (this.state) {
      case 'idle': {
        const v = this.vx * this.face; g.set(POSE.idle);
        this.walk += v * DT * 6.2;
        const amt = clamp(Math.abs(v) / 1.7, 0, 1), s = Math.sin(this.walk), c = Math.cos(this.walk);
        g[9] += s * 0.24 * amt; g[10] += Math.max(0, c) * 0.13 * amt; g[11] -= s * 0.24 * amt; g[12] += Math.max(0, -c) * 0.13 * amt;
        g[1] += Math.sin(this.t * 0.075) * 0.014 - amt * 0.02; g[6] += Math.sin(this.t * 0.075 + 1) * 0.02; g[2] += v * 0.05;
        if (this.arm.w) g[13] = this.arm.w; goal = g; rate = 0.3; break;
      }
      case 'crouch': goal = POSE.crouch; break;
      case 'block': goal = this.crouching ? POSE.crouchBlock : POSE.block; rate = 0.4; break;
      case 'blockstun': goal = this.crouching ? POSE.crouchBlock : POSE.block; rate = 0.5; if (this.t >= this.len) this.set('idle'); break;
      case 'jump': goal = this.vy > 0 ? POSE.rise : POSE.fall; break;
      case 'step': goal = POSE.step; rate = 0.35; if (this.t >= this.len) this.set('idle'); break;
      case 'dash': goal = this.dashDir > 0 ? POSE.dashF : POSE.dashB; rate = 0.4; this.vx *= 0.93; if (this.t >= this.len) this.set('idle'); break;
      case 'hit': goal = this.t < this.len * 0.55 ? this.hitPose : POSE.idle; rate = this.t < 5 ? 0.55 : 0.18; if (this.t >= this.len) this.set('idle'); break;
      case 'stagger': goal = POSE.stagger; rate = 0.16; if (this.t >= this.len) { this.set('idle'); this.guard = 100; } break;
      case 'air': goal = POSE.air; rate = 0.2; break;
      case 'down': goal = POSE.down; rate = 0.4; if (this.t >= 34 && this.hp > 0) this.set('getup'); break;
      case 'getup': goal = this.t < 13 ? POSE.getup : POSE.idle; rate = 0.2; this.safe = 6; if (this.t >= 24) this.set('idle'); break;
      case 'win': goal = POSE.win; rate = 0.09; break;
      case 'attack': this.attack(foe, ev); break;
    }
    if (this.state !== 'attack') mix(this.pose, goal, rate, this.pose);

    // Physics
    const sliding = ['hit', 'blockstun', 'stagger', 'down', 'win', 'crouch', 'block', 'getup'].includes(this.state);
    if (sliding && this.y <= 0) this.vx *= 0.86;
    this.x += this.vx * DT;
    if (this.y > 0 || this.vy > 0) {
      this.y += this.vy * DT; this.vy -= G * DT;
      if (this.y <= 0) {
        this.y = 0; this.vy = 0;
        if (this.state === 'air') { this.set('down'); this.vx *= 0.5; ev.push({ type: 'thud', who: this, x: this.x }); }
        else if (this.state === 'jump' || this.move?.air) { this.set('idle'); this.vx *= 0.3; ev.push({ type: 'land', who: this, x: this.x }); }
      }
    }
    this.solve();
  }

  attack(foe, ev) {
    const m = this.move, sp = (m.shadow ? 1 : this.arm.speed * this.haste) * (m.hit === 'w' || m.shadow || this.weapon === 'fists' ? 1 : 1 / Math.max(1, this.arm.speed));
    const before = this.frame; this.frame += sp; const f = this.frame;
    if (before < m.on[0] - 3 && f >= m.on[0] - 3) ev.push({ type: 'swing', who: this, move: m });
    if (!m.air) {
      let v = m.go && f >= m.go[0] && f <= m.go[1] ? m.go[2] : 0;
      if (m.shadow && v) { if (before < m.go[0]) { this.dashFace = this.face; ev.push({ type: 'vanish', who: this }); } }
      else if (v && (foe.x - this.x) * this.face < 0.62 && !m.name.startsWith('fly')) v = 0;
      this.vx = v * this.face * (m.shadow ? 1 : sp);
    }
    // Pose from keyframes, easing into each one
    let a = this.from, fa = 0, b = null, fb = m.n;
    for (const [t, p] of m.keys) { if (f < t) { b = p; fb = t; break; } a = p; fa = t; }
    if (!b) b = m.air ? POSE.fall : POSE.idle;
    const u = clamp((f - fa) / (fb - fa), 0, 1), e = f < m.on[1] ? u * u * (3 - 2 * u) : 1 - (1 - u) ** 2;
    mix(a, b, e, this.pose);
    if (f >= m.n) { this.set(this.y > 0 ? 'jump' : 'idle'); }
  }

  // Forward kinematics plus two-bone IK, into world-space joints
  solve() {
    this.prevJ.set(this.J); this.pjx = this.jx ?? this.x; this.pface = this.jface ?? this.face; this.jx = this.x; this.jface = this.face;
    const [hx, hy, lean, tw, head, hfx, hfy, hbx, hby, ffx, ffy, fbx, fby, w] = this.pose, A = this.arm, out = this.J, f = this.face, S = this.size;
    const put = (k, x, y, z) => { const i = J[k]; out[i] = this.x + f * x * S; out[i + 1] = this.y + Math.max(0.03, y) * S; out[i + 2] = f * z * S; };
    const sx = Math.sin(lean), sy = Math.cos(lean), cx = hx + sx * TORSO, cy = hy + sy * TORSO;
    put('hip', hx, hy, 0); put('chest', cx, cy, 0);
    put('neck', cx + sx * 0.1, cy + sy * 0.1, 0);
    const hl = lean * 0.45 + head * 0.7; put('head', cx + sx * 0.1 + Math.sin(hl) * 0.15 + 0.015, cy + sy * 0.1 + Math.cos(hl) * 0.15, 0);
    const limb = (ax, ay, tx, ty, l1, l2, bend) => {
      let dx = tx - ax, dy = ty - ay, d = Math.hypot(dx, dy) || 1e-4; const max = (l1 + l2) * 0.995;
      if (d > max) { dx *= max / d; dy *= max / d; d = max; }
      const c = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), h = Math.sqrt(1 - c * c) * l1, ux = dx / d, uy = dy / d;
      return [ax + ux * c * l1 - uy * h * bend, ay + uy * c * l1 + ux * h * bend, ax + dx, ay + dy];
    };
    const tx = Math.sin(tw) * 0.17, tz = Math.cos(tw) * 0.18, bow = -1;
    let [ex, ey, x, y] = limb(cx + tx, cy, cx + tx * 0.5 + hfx, cy + hfy, UARM, FARM, -bow * -1);
    put('shF', cx + tx, cy, -tz); put('elF', ex, ey, -tz - 0.05); put('haF', x, y, -tz * 0.75);
    const dx = Math.cos(w), dy = Math.sin(w), len = A.len || 0;
    put('tipF', x + dx * len, y + dy * len, -tz * 0.6); put('tailF', x - dx * (A.tail || 0.05), y - dy * (A.tail || 0.05), -tz * 0.7);
    let bx = cx - tx * 0.5 + hbx, by = cy + hby;
    if (A.grip && this.move?.hit !== 'hb' && this.state !== 'down') { bx = x - dx * A.grip; by = y - dy * A.grip; }
    [ex, ey, x, y] = limb(cx - tx, cy, bx, by, UARM, FARM, -bow * -1);
    put('shB', cx - tx, cy, tz); put('elB', ex, ey, tz + 0.05); put('haB', x, y, A.grip ? -tz * 0.5 : tz * 0.75);
    const w2 = w * 0.8 + 0.35; put('tipB', x + Math.cos(w2) * len, y + Math.sin(w2) * len, tz * 0.7);
    for (const [s, px, py, z] of [['F', ffx, ffy, -0.09], ['B', fbx, fby, 0.09]]) {
      [ex, ey, x, y] = limb(hx, hy, px, py + 0.07, LEG, LEG, 1);
      put('hp' + s, hx, hy, z); put('kn' + s, ex, ey, z * 1.5); put('ft' + s, x, y, z * 1.4);
    }
  }
}

function segDist(ax, ay, bx, by, cx, cy, dx, dy) {     // 2D segment to segment, by sampling the first
  let best = 9, at = 0; const vx = dx - cx, vy = dy - cy, l2 = vx * vx + vy * vy || 1e-6;
  for (let i = 0; i <= 6; i++) {
    const u = i / 6, px = ax + (bx - ax) * u, py = ay + (by - ay) * u, t = clamp(((px - cx) * vx + (py - cy) * vy) / l2, 0, 1);
    const d = Math.hypot(px - cx - vx * t, py - cy - vy * t); if (d < best) { best = d; at = u; }
  }
  return [best, at];
}

export class Fight {
  constructor(a, b) { this.f = [a, b]; this.angle = 0; this.cx = this.cz = 0; this.time = ROUND; this.stop = 0; this.over = false; this.events = []; this.place(); }
  place() { this.f[0].reset(-1.5, 1); this.f[1].reset(1.5, -1); this.angle = this.cx = this.cz = 0; this.time = ROUND; this.over = false; this.stop = 0; }

  step(inA, inB) {
    const ev = this.events = [], [a, b] = this.f;
    if (this.stop > 0) {             // hit-stop, but keep listening for buttons
      this.stop--; [[a, inA], [b, inB]].forEach(([f, i]) => { for (const k of ['s', 'j', 'k']) if (i[k]) { f.buf = k; f.bufT = 14; f.bufDir = (i.r - i.l) * f.face; f.bufDown = i.d; } });
      a.still(); b.still(); return ev;
    }
    a.px = a.x; b.px = b.x;
    a.control(this.over ? NO_INPUT() : inA, b, ev); b.control(this.over ? NO_INPUT() : inB, a, ev);
    a.advance(b, ev); b.advance(a, ev);
    this.turn(a, b); this.turn(b, a); this.bounds(a, ev); this.bounds(b, ev);
    // Keep bodies apart unless one is overhead or passing through as smoke
    const gap = b.x - a.x, min = 0.5 * (a.size + b.size) / 2 + 0.08, ghost = a.move?.shadow || b.move?.shadow;
    if (Math.abs(gap) < min && Math.abs(a.y - b.y) < 0.75 && !ghost && a.state !== 'down' && b.state !== 'down') {
      const push = (min - Math.abs(gap)) / 2 * (gap >= 0 ? 1 : -1) * 0.6; a.x -= push; b.x += push; this.bounds(a, ev); this.bounds(b, ev);
    }
    this.strike(a, b, ev); this.strike(b, a, ev);
    if (!this.over) {
      this.time -= DT;
      for (const f of this.f) if (!f.flame && f.hp > 0 && f.hp < f.maxHp * 0.25) { f.flame = true; f.meter = Math.min(100, f.meter + 40); ev.push({ type: 'flame', who: f }); }
      const ko = a.hp <= 0 || b.hp <= 0;
      if (ko || this.time <= 0) {
        this.over = true; this.time = Math.max(0, this.time);
        const ra = a.hp / a.maxHp, rb = b.hp / b.maxHp;
        this.winner = Math.abs(ra - rb) < 1e-6 ? null : ra > rb ? a : b;
        if (this.winner) this.winner.wins++; else { a.wins++; b.wins++; }
        ev.push({ type: 'over', ko, winner: this.winner });
      }
    }
    return ev;
  }

  // The duel lives on a line between the fighters. Sidestepping swings that line around the opponent,
  // while anyone mid-attack keeps facing where they started. That gap is what makes a sidestep dodge.
  turn(f, foe) {
    if (f.state === 'step' && f.t <= 16) {
      const gap = f.x - foe.x || 0.01;
      if (f.t === 1 && Math.abs(this.angle + f.stepDir * 1.1 / gap) > SWING) f.stepDir *= -1;
      const d = clamp(f.stepDir * 0.107 * Math.sin((f.t / 17) * Math.PI) / gap, -0.12, 0.12), n = clamp(this.angle + d, -SWING, SWING);
      this.cx += foe.x * (Math.cos(this.angle) - Math.cos(n)); this.cz += foe.x * (Math.sin(this.angle) - Math.sin(n));
      this.angle = n;
    }
    if (f.state !== 'attack' || f.move.shadow) f.yaw += (this.angle - f.yaw) * 0.3;
    else if (f.move.track) f.yaw += (this.angle - f.yaw) * 0.12;
  }
  // Round arena: how far each fighter can go along the current line
  bounds(f, ev) {
    const c = Math.cos(this.angle), s = Math.sin(this.angle), p = this.cx * c + this.cz * s, q = this.cx ** 2 + this.cz ** 2 - p * p;
    const r = Math.sqrt(Math.max(1, WALL * WALL - q)), x = clamp(f.x, -p - r, -p + r);
    if (x !== f.x && f.state === 'air' && Math.abs(f.vx) > 2 && !f.splat) {
      f.splat = true; f.vx *= -0.35; f.vy = Math.max(f.vy, 2.4); f.hp = f.hp > 0 ? Math.max(1, f.hp - 5) : 0; ev.push({ type: 'wall', who: f, x, y: f.J[J.chest + 1] });
    }
    if (f.free) f.splat = false;
    f.x = x;
  }
  celebrate() { const w = this.winner; if (w && w.free) w.set('win'); }

  strike(a, d, ev) {
    const m = a.move; if (!m || a.connected || a.frame < m.on[0] || a.frame > m.on[1] + 0.99) return;
    if (d.state === 'down' || d.state === 'getup' || d.safe > 0 || d.hp <= 0) return;
    const j = a.J, segs = []; const P = (p, q, r) => segs.push([j[J[p]], j[J[p] + 1], j[J[q]], j[J[q] + 1], r]);
    if (m.hit === 'hf') P('shF', 'haF', 0.09); if (m.hit === 'hb') P('shB', 'haB', 0.09);
    if (m.hit === 'ff') { P('hpF', 'knF', 0.08); P('knF', 'ftF', 0.1); } if (m.hit === 'fb') { P('hpB', 'knB', 0.08); P('knB', 'ftB', 0.1); }
    if (m.hit === 'w') { P('shF', 'haF', 0.08); P('haF', 'tipF', 0.07); if (a.arm.dual) P('haB', 'tipB', 0.07); if (a.weapon === 'hammer') segs.push([j[J.tipF], j[J.tipF + 1], j[J.tipF], j[J.tipF + 1], 0.2]); }
    if (Math.abs(Math.sin(this.angle - a.yaw) * (a.x - d.x)) > (m.track ? 0.95 : 0.36)) { if (!a.dodged) { a.dodged = true; ev.push({ type: 'dodge', who: d, by: a }); } return; }
    let hit = null; const t = d.J, S = d.size;
    if (m.hit === 'all') { if (Math.abs(a.x - d.x) < 0.7 && d.y < 1.2) hit = { x: d.x, y: t[J.chest + 1], part: 'body' }; }
    else for (const [ax, ay, bx, by, r] of segs) {
      for (const [part, p, q, pr] of [['head', 'head', 'head', 0.16], ['body', 'hip', 'chest', 0.19], ['leg', 'hpF', 'knF', 0.11], ['leg', 'knF', 'ftF', 0.09], ['leg', 'hpB', 'knB', 0.11], ['leg', 'knB', 'ftB', 0.09]]) {
        const [dist, u] = segDist(ax, ay, bx, by, t[J[p]], t[J[p] + 1], t[J[q]], t[J[q] + 1]);
        if (dist < r + pr * S && (!hit || part === 'head')) hit = { x: ax + (bx - ax) * u, y: ay + (by - ay) * u, part };
      }
    }
    if (!hit) return;
    a.connected = true;
    const facing = (a.x - d.x) * d.face > -0.1, guarding = (d.state === 'block' || d.state === 'blockstun') && facing;
    const guarded = guarding && !(m.low && !d.crouching) && !(m.over && d.crouching);
    const e = { type: 'hit', who: a, target: d, move: m, ...hit, heavy: !!m.heavy }; ev.push(e);
    const away = m.shadow ? a.face : d.x >= a.x ? 1 : -1;
    if (guarded && d.state === 'block' && d.blockT <= d.parry && !m.shadow) {
      e.parry = true; a.set('stagger', 46); a.vx = -away * 1.5; d.meter = Math.min(100, d.meter + 22 * d.meterGain); d.set('idle'); this.stop = 12; return;
    }
    let dmg = m.dmg * a.might * (m.hit === 'w' || m.shadow ? a.arm.dmg : 1);
    if (guarded) {
      e.blocked = true; d.hp = Math.max(1, d.hp - dmg * (m.shadow ? 0.45 : 0.12)); d.guard -= dmg * 2.3 * (m.hit === 'w' && a.arm.guard || 1);
      d.vx = away * m.push * 0.8; this.stop = 4; d.meter = Math.min(100, d.meter + 3 * d.meterGain);
      if (d.guard <= 0) { e.broken = true; d.set('stagger', 58); d.guard = 40; this.stop = 10; } else d.set('blockstun', 13);
      return;
    }
    if (hit.part === 'head' && m.heavy) { dmg *= 1.35; e.crit = true; }
    if (d.state === 'air') dmg *= Math.pow(0.65, ++d.juggle); else d.juggle = 0;
    if (d.state === 'attack' && d.frame < d.move.on[0]) { dmg *= 1.2; e.counter = true; }
    a.combo++; a.comboT = 50; if (a.combo > 3) dmg *= Math.max(0.5, 1 - (a.combo - 3) * 0.12);
    d.hp = Math.max(0, d.hp - dmg); e.dmg = dmg; a.hp = Math.min(a.maxHp, a.hp + dmg * a.leech);
    a.meter = Math.min(100, a.meter + (m.shadow ? 0 : dmg * 1.35 * a.meterGain)); d.meter = Math.min(100, d.meter + dmg * 0.75 * d.meterGain);
    this.stop = m.heavy ? 9 : 5; d.hitPose = hit.part === 'head' ? POSE.hitHigh : hit.part === 'leg' ? POSE.hitLow : POSE.hitMid;
    d.vx = away * m.push / d.size; d.comboT = 0; d.combo = 0;
    if (d.hp <= 0) { e.ko = true; d.set('air'); d.vy = 4.4; d.y = Math.max(d.y, 0.02); d.vx = away * 3.8; this.stop = 14; }
    else if (m.launch) { d.set('air'); d.vy = m.launch / d.size; d.y = Math.max(d.y, 0.02); }
    else if (m.trip || d.y > 0) { d.set('air'); d.vy = m.low ? 2.2 : 3; d.y = Math.max(d.y, 0.02); }
    else d.set('hit', m.stun);
  }
}
