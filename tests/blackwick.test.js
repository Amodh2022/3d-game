import test from 'node:test';
import assert from 'node:assert/strict';
import { Fight, Fighter, NO_INPUT, WALL } from '../blackwick/fight.js';
import { Brain } from '../blackwick/ai.js';
import { WEAPONS } from '../blackwick/moves.js';
import { FOES } from '../blackwick/roster.js';
import { rng } from '../src/course.js';

const press = o => ({ ...NO_INPUT(), ...o });
function duel(a, b, dist = 1, run = 60, inA = {}, inB = {}, hold = {}) {
  const f = new Fight(new Fighter(a), new Fighter(b)), hits = [];
  f.f[0].x = -dist / 2; f.f[1].x = dist / 2;
  for (let i = 0; i < run; i++) hits.push(...f.step(press(i === 2 ? { ...hold, ...inA } : hold), press(inB)).filter(e => e.type === 'hit'));
  return { f, hits };
}
function match(a, b, brainA, brainB) {
  const f = new Fight(new Fighter(a), new Fighter(b)); let n = 0;
  while (!f.over && n++ < 9000) {
    f.step(brainA.think(f.f[0], f.f[1]), brainB.think(f.f[1], f.f[0]));
    for (const p of f.f) { assert.ok(Math.hypot(f.cx + p.x * Math.cos(f.angle), f.cz + p.x * Math.sin(f.angle)) <= WALL + 0.05 && p.y >= 0 && p.J.every(Number.isFinite), 'fighter left the world'); }
  }
  assert.ok(f.over); return f;
}

test('every grounded move connects at arm\'s length with every weapon', () => {
  for (const weapon of Object.keys(WEAPONS)) for (const [btn, name] of [[{ j: 1 }, 'strike'], [{ j: 1, r: 1 }, 'forward strike'], [{ j: 1, d: 1 }, 'rising'], [{ k: 1 }, 'kick'], [{ k: 1, r: 1 }, 'flying kick'], [{ k: 1, d: 1 }, 'sweep']])
    assert.equal(duel({ weapon }, {}, 0.95, 60, btn).hits.length, 1, `${weapon} ${name}`);
});
test('repeat presses chain three strikes', () => {
  for (const weapon of ['fists', 'sword']) {
    const f = new Fight(new Fighter({ weapon }), new Fighter({ hp: 500 })); f.f[0].x = -0.45; f.f[1].x = 0.45; const names = new Set();
    for (let i = 0; i < 90; i++) { f.step(press({ j: i % 6 === 0 ? 1 : 0 }), NO_INPUT()); if (f.f[0].move) names.add(f.f[0].move.name); if (names.size === 3) break; }
    assert.equal(names.size, 3, [...names].join());
  }
});
test('guarding: back blocks, sweeps beat standing guard, crouch guard stops sweeps', () => {
  const g = b => duel({}, {}, 0.95, 60, b, { r: 1 }).hits[0];
  assert.ok(g({ k: 1 }).blocked || g({ k: 1 }).parry); assert.ok(!g({ k: 1, d: 1 }).blocked);
  const low = duel({}, {}, 0.95, 60, { k: 1, d: 1 }, { r: 1, d: 1 }).hits[0]; assert.ok(low.blocked);
});
test('a late guard parries and staggers the attacker', () => {
  const f = new Fight(new Fighter({}), new Fighter({})); f.f[0].x = -0.5; f.f[1].x = 0.5; let parry = false;
  for (let i = 0; i < 40; i++) parry ||= f.step(press({ k: i === 1 ? 1 : 0 }), press({ r: i >= 6 ? 1 : 0 })).some(e => e.parry);
  assert.ok(parry); assert.equal(f.f[0].state, 'stagger');
});
test('shadow strike needs a full meter and passes through', () => {
  assert.equal(duel({}, {}, 2, 80, { s: 1 }).hits.length, 0);
  const { f, hits } = duel({ meter: 100 }, {}, 2, 80, { s: 1 }); assert.equal(hits.length, 1); assert.ok(f.f[0].x > f.f[1].x - 1.2);
});
test('a well-timed sidestep dodges a thrust but not a sweep', () => {
  const run = btn => {
    const f = new Fight(new Fighter({ weapon: 'sword' }), new Fighter({})); f.f[0].x = -0.6; f.f[1].x = 0.6; const ev = [];
    for (let i = 0; i < 60; i++) ev.push(...f.step(press(i === 1 ? btn : {}), press({ z: i === 5 ? 1 : 0 })));
    return [ev.filter(e => e.type === 'hit').length, Math.abs(f.angle)];
  };
  const [hits, swing] = run({ j: 1, r: 1 }); assert.equal(hits, 0); assert.ok(swing > 0.4); assert.equal(run({ k: 1, d: 1 })[0], 1);
});
test('launchers juggle: a second hit lands in the air', () => {
  const f = new Fight(new Fighter({}), new Fighter({ hp: 500 })); f.f[0].x = -0.4; f.f[1].x = 0.4; let air = 0;
  for (let i = 0; i < 110; i++) { const up = f.f[1].state === 'air'; const ev = f.step(press(i === 1 ? { j: 1, d: 1 } : up ? { j: i % 5 === 0 ? 1 : 0, r: i % 2 } : {}), NO_INPUT()); if (up) air += ev.filter(e => e.type === 'hit').length; }
  assert.ok(air >= 1);
});
test('the ladder gets harder and stays winnable', () => {
  const N = 50, rate = FOES.map((foe, i) => {
    let won = 0;
    for (let k = 0; k < N; k++) {
      const r = rng(k * 101 + i + 1), me = { weapon: i ? FOES[i - 1].weapon : 'fists', hp: 100 + i * 9, power: 1 + i * 0.06 };
      const f = match(me, foe, new Brain(0.45, 0.6, r), new Brain(foe.skill, foe.agg, r)); if (f.winner === f.f[0]) won++;
    }
    return won / N;
  });
  console.log('win rate of a middling player:', rate.join(' '));
  assert.ok(rate[0] > 0.85); assert.ok(rate[5] > 0.12 && rate[5] < 0.65); assert.ok(rate[0] > rate[3] && rate[2] > rate[5]);
});
