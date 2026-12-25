// Plays a fighter through the same inputs a person uses. level 0..1 changes reactions, choices and combos.
import { IDLE } from './sim.js';
const dist = (a, b) => Math.hypot(b.x - a.x, b.z - a.z);
export class Brain {
  constructor(level = .5, rnd = Math.random) { this.l = level; this.r = rnd; this.plan = null; this.wait = 0; this.seq = []; this.mode = 'idle'; this.modeT = 0; this.guardFor = null; }
  think(me, foe, sim) {
    const o = IDLE(), r = this.r, l = this.l, d = dist(me, foe), fwd = ((foe.x - me.x) * sim.right.x + (foe.z - me.z) * sim.right.z) >= 0 ? 1 : -1, go = (f, u = 0) => { o.x = f * fwd; o.y = u; }, cmd = c => { o.cmd = c; }; this.t = (this.t || 0) + 1;
    if (me.st === 'held') { if (this.heldFor !== foe.t - me.t && me.t === 1) this.willBreak = r() < .12 + l * .6 ? 6 + Math.floor(r() * 10) : 0; if (this.willBreak && me.t === this.willBreak) cmd('break'); return o; }
    // Finish strings that are landing
    if (me.st === 'atk') { if (this.seq.length && me.t > me.move.su && me.landed && !me.chain) { const n = this.seq[0]; if (me.landed === 'hit' || r() < .5) { if (me.move.next[n]) { cmd(n); this.seq.shift(); } else this.seq = []; } else this.seq = []; } return o; }
    if (me.st === 'down') { if (me.t > 18 + (1 - l) * 34 * r()) go(r() < .5 ? 0 : r() < .6 ? -1 : 1, 1); return o; }
    const run = c => { const [a, ...s] = c.split(','); this.seq = s; cmd(a); this.wait = 0; };
    // Guard what is coming, if it is seen in time
    const threat = (foe.st === 'atk' && foe.t < foe.move.su + foe.move.ac && d < foe.move.rng + foe.move.fw + .35) || foe.st === 'recover'; if (threat) {
      if (this.seen !== foe.move || foe.t < this.seenT) { this.seen = foe.move; const p = .16 + l * .72 - (foe.move && foe.move.lv === 'l' ? .34 - l * .16 : 0) + (foe.move && foe.move.depth > 1 ? .12 : 0); this.block = r() < p; this.lowRead = foe.move && foe.move.lv === 'l'; this.dodge = !this.block && r() < l * .3; } this.seenT = foe.t;
      if (me.free || me.st === 'block') { if (this.block) { go(-1, this.lowRead ? -1 : 0); return o; } if (this.dodge && me.free && foe.t < 6 && !foe.move.trk) { o.y = foe.t % 2 ? 1 : 0; return o; } }
    } else this.seenT = 1e9;
    if (!me.free && me.st !== 'dashF' && me.st !== 'step') { if (me.st === 'block') go(-1); return o; } const k = me.kit, has = c => k.cmd[c], can = me.free || me.t > 9;
    // Combos on an airborne or crumpled opponent
    if ((foe.st === 'air' && foe.hurt !== 'trip' && foe.hurt !== 'slam') || foe.st === 'splat' || (foe.st === 'stun' && foe.hurt === 'crumple')) {
      if (foe.st === 'air' && foe.y < .25 && foe.vy < 0) return o; if (d > 1.7) { go(me.free && me.st !== 'run' ? this.t % 3 ? 1 : 0 : 1); return o; }
      if (!can) return o; if (this.skill === undefined || foe.juggle === 0) this.skill = r() < .25 + l * .75; if (!this.skill && foe.juggle > 0) return o; const [a, b, c] = k.juggle; if (foe.st === 'air' && foe.vy > .03 && foe.y < .7) return o; run(foe.st !== 'air' ? c : foe.juggle === 0 ? a : !foe.torn && foe.juggle < 4 ? b : c); return o;
    }
    // Punish and use comeback tools
    if (foe.st === 'atk' && foe.t >= foe.move.su + foe.move.ac && d < 1.5) { const left = foe.total - foe.t; if (left > 16 && r() < l * .5) { run('df+2'); return o; } if (left > 11 && r() < .1 + l * .35) { run(this.longest(k, '1')); return o; } }
    if (me.rage && !me.artUsed && d < 1.7 && r() < .004 + l * .02) { cmd('art'); return o; } if ((me.heatLeft && me.hp < me.max * .75 || me.heatOn > 0 && me.heatOn < 240) && d < 1.7 && r() < .004 + l * .012) { cmd('heat'); return o; }
    if (--this.wait > 0) { this.stride(me, foe, d, go, o); return o; }
    this.wait = Math.round(5 + r() * (40 - l * 30)); this.guardIdle = r() < .2 + l * .3; const q = r();
    if (d > 2.6) { if (q < .6) this.set('in', 40); else if (q < .8 && has('ff+3')) { this.set('rush', 14); } else if (q < .92) this.set('side', 2); else this.set('hold', 14); }
    else if (d > 1.62) { if (q < .4) this.set('in', 16); else if (q < .62) run(this.pick(['f+3', '3', 'df+3', 'f+2', 'df+4'], k)); else if (q < .72) this.set('side', 2); else if (q < .78) this.set('out', 14); else this.set('rush', 9); }
    else { const op = q < .3 ? this.longest(k, r() < .7 ? '1' : '2') : q < .43 ? this.pick(['df+1', 'df+1,2', 'df+1,4', 'd+1'], k) : q < .56 ? this.pick(['d+4', 'd+3', 'd+2', 'db+4', '1,2,3'], k) : q < .64 ? this.pick(['df+2', 'uf+4'], k) : q < .74 ? 'throw' + (r() < .5 ? 1 : 2) : q < .9 ? this.pick(k.moves.filter(m => m.depth === 1 && !/^(ws|ff|uf|g)/.test(m.cmd)).map(m => m.cmd), k) : null;
      if (op && op.startsWith('throw')) { if (l > .15) cmd(op); } else if (op) run(op); else this.set(r() < .5 ? 'out' : 'side', r() < .5 ? 12 : 2); }
    this.stride(me, foe, d, go, o); return o;
  }
  set(m, t) { this.mode = m; this.modeT = t; }
  pick(a, k) { const c = a.filter(x => k.cmd[x.split(',')[0]]); return c[Math.floor(this.r() * c.length)] || '1'; }
  longest(k, s) { const c = k.moves.filter(m => m.cmd.startsWith(s + ',') || m.cmd === s); return c[Math.floor(this.r() * c.length)].cmd; }
  stride(me, foe, d, go, o) {
    if (this.modeT <= 0) { if (this.guardIdle && d < 2) go(-1); return; } this.modeT--; switch (this.mode) {
      case 'in': go(d > 1.25 ? 1 : 0); break; case 'out': go(-1); break; case 'side': o.y = this.modeT ? this.sd = this.sd || (this.r() < .5 ? 1 : -1) : 0; if (!this.modeT) this.sd = 0; break;
      case 'rush': if (me.free && me.st !== 'run') go(this.modeT % 3 ? 1 : 0); else go(1); if (this.modeT === 0) { const c = ['ff+2', 'ff+3', 'ff+4', 'ff+1'].filter(x => me.kit.cmd[x]); if (this.r() < .5) o.cmd = c[Math.floor(this.r() * c.length)]; } break; }
  }
}
