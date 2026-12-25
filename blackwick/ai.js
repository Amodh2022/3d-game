import { NO_INPUT } from './fight.js';

// Presses the same buttons a player would. skill (0-1) sets reactions, aggression sets the pace.
export class Brain {
  constructor(skill, aggression = 0.5, rnd = Math.random) { this.skill = skill; this.agg = aggression; this.rnd = rnd; this.wait = 30; this.plan = 'hold'; this.planT = 0; this.seen = null; this.guardT = 0; this.queue = []; this.gap = 0; }

  think(me, foe) {
    const inp = NO_INPUT(), r = this.rnd, dist = Math.abs(foe.x - me.x), reach = me.arm.reach * me.size;
    const go = d => { if (d * me.face > 0) inp.r = 1; else if (d * me.face < 0) inp.l = 1; };

    // Notice an attack after a human-ish delay, then choose once how to answer it
    const threat = foe.state === 'attack' && dist < foe.arm.reach * foe.size + 0.9;
    if (threat && foe.move !== this.seen && foe.frame > 9 - 7 * this.skill && me.state !== 'attack') {
      this.seen = foe.move; const x = r();
      if (x < 0.12 + 0.68 * this.skill) { this.guardT = foe.move.n - foe.frame + 4; if (r() > this.skill * 0.3) me.blockT = 30; this.low = foe.move.low && r() < 0.35 + this.skill * 0.6; }
      else if (x < 0.14 + 0.8 * this.skill) { this.queue = ['z', 'none', 'none', 'j']; }
      else if (x < 0.2 + 0.8 * this.skill) this.queue = ['back', 'none', 'back'];
    }
    if (!foe.move) this.seen = null;
    if (this.guardT > 0) { this.guardT--; if (foe.move) { go(-1); if (this.low) inp.d = 1; return inp; } this.guardT = 0; this.wait = Math.min(this.wait, 4 + (1 - this.skill) * 16); }

    // Play out a queued combo
    if (this.queue.length) {
      if (this.gap-- > 0) return inp;
      const q = this.queue[0];
      if (q === 'back') go(-1); else if (q === 'fwd') go(1);
      else if (q !== 'none') {
        if (me.state === 'attack' && !me.move.air && me.frame < (me.move.from || me.move.on[1]) - 3) return inp;
        for (const c of q) { if (c === '>') go(1); else if (c === 'v') inp.d = 1; else inp[c] = 1; }
        this.gap = 5;
      }
      this.queue.shift(); return inp;
    }
    if (!me.free) return inp;

    if (this.wait-- <= 0) {
      this.wait = 10 + r() * (62 - 48 * this.agg) * (1.3 - 0.6 * this.skill); this.planT = 0;
      const x = r();
      if (foe.state === 'down' || foe.state === 'getup') this.plan = x < 0.5 ? 'back' : 'hold';
      else if (me.meter >= 100 && dist < 3.4 && x < 0.3 + this.skill * 0.4) this.queue = ['s'];
      else if (foe.state === 'stagger' && dist < reach + 0.5) this.queue = ['j', 'j', 'j'];
      else if (dist < reach + 0.12) {
        this.queue = x < 0.34 ? ['j', 'j', 'j'].slice(0, 1 + Math.floor(r() * (1.6 + this.skill * 1.6))) : x < 0.5 ? ['k', 'k'].slice(0, r() < 0.3 + this.skill * 0.6 ? 2 : 1) : x < 0.62 ? ['vk'] : x < 0.72 ? ['vj', 'none'] : x < 0.8 ? ['>j'] : x < 0.8 + 0.08 * this.skill ? ['j', '>k'] : [];
        if (!this.queue.length) { this.plan = 'back'; this.wait = 16 + r() * 18; } else this.plan = r() < 0.4 ? 'back' : 'hold';
      } else if (dist < reach + 1.2 && x < 0.14 + this.agg * 0.3) this.queue = [['>k'], ['>j'], ['>u', 'none', r() < 0.5 ? 'j' : 'k']][Math.floor(r() * 2.6)];
      else if (dist < 3 && x < 0.06 + this.skill * 0.08) this.queue = [r() < 0.5 ? 'z' : 'vz'];
      else if (dist > 3 && x < 0.25) this.queue = ['fwd', 'none', 'fwd'];
      else this.plan = x < 0.12 ? 'back' : x < 0.22 ? 'hold' : 'fwd';
    }
    if (this.plan === 'fwd' && dist > reach - 0.05) go(1); else if (this.plan === 'back' && dist < 2.8) go(-1);
    return inp;
  }
}
