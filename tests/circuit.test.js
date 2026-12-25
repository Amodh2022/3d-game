import test from 'node:test'; import assert from 'node:assert/strict';
import { Sim, Fighter, IDLE, HP, RING } from '../circuit/sim.js'; import { KITS, ROSTER } from '../circuit/kits.js'; import { Brain } from '../circuit/ai.js'; import { STRIKE, STANCE, SHOW } from '../circuit/poses.js';
const rnd = s => () => (s = Math.imul(s ^ s >>> 15, 2246822519) + 0x6D2B79F5 | 0, ((s ^ s >>> 14) >>> 0) / 4294967296);
const duel = (a = 'haru', b = 'rook', gap = 1.1) => { const s = new Sim(new Fighter(a), new Fighter(b), { practice: false }); s.f[0].x = -gap / 2; s.f[1].x = gap / 2; return s; };
const run = (s, n, a = () => IDLE(), b = () => IDLE()) => { const ev = []; for (let i = 0; i < n; i++) ev.push(...s.step(a(i, s), b(i, s)).map(e => ({ ...e, at: s.n }))); return ev; };
const press = (b, o = {}, at = 0) => i => i === at ? { x: 0, y: 0, ...o, b } : IDLE(), cmd = (c, at = 0) => i => i === at ? { ...IDLE(), cmd: c } : IDLE();

test('every fighter is complete and every move uses a real animation', () => {
  assert.equal(ROSTER.length, 8); for (const r of ROSTER) { const k = KITS[r.id]; assert.ok(k, r.id); assert.ok(STANCE[k.stance]); assert.ok(SHOW[k.win] && SHOW[k.intro]); assert.ok(k.moves.length >= 24, `${r.id} has ${k.moves.length}`); for (const m of k.moves) assert.ok(STRIKE[m.strike], m.strike); for (const s of [...k.art, ...k.smash]) assert.ok(STRIKE[s], s); for (const c of ['1', '2', '3', '4', 'df+2']) assert.ok(k.cmd[c], r.id + c); for (const c of k.juggle) assert.ok(k.cmd[c.split(',')[0]], r.id + ' ' + c); assert.ok(k.moves.some(m => m.tor), r.id + ' spin'); }
});
test('every opening move lands on a still opponent inside its range', () => {
  for (const id in KITS) for (const m of Object.values(KITS[id].cmd)) { if (m.otg) continue; const s = duel(id, 'rook', Math.min(1.05, m.rng)); s.f[1].kit = KITS.rook; const ev = run(s, 60, cmd(m.cmd)); const h = ev.find(e => e.type === 'hit'); assert.ok(h, `${id} ${m.cmd}`); assert.equal(h.move.name, m.name); assert.ok(h.d > 0); }
});
test('each limb has its own button and a jab is out in ten frames', () => {
  for (const [b, c] of [[1, '1'], [2, '2'], [4, '3'], [8, '4']]) { const s = duel(); run(s, 1, press(b)); assert.equal(s.f[0].move.cmd, c); }
  const s = duel(), ev = run(s, 30, press(1)); assert.equal(ev.find(e => e.type === 'hit').at, 11);
  const t = duel(); run(t, 1, press(2, { x: 1, y: -1 })); assert.equal(t.f[0].move.cmd, 'df+2');
});
test('strings chain into a combo and guarding stops them', () => {
  const s = duel(), keys = i => i === 0 ? { ...IDLE(), b: 1 } : i === 14 ? { ...IDLE(), b: 2 } : i === 34 ? { ...IDLE(), b: 8 } : IDLE(), ev = run(s, 90, keys), h = ev.filter(e => e.type === 'hit'); assert.deepEqual(h.map(e => e.move.cmd), ['1', '1,2', '1,2,4']); assert.equal(h.at(-1).combo, 3);
  const g = duel(), e2 = run(g, 90, keys, () => ({ ...IDLE(), x: 1 })); assert.equal(e2.filter(e => e.type === 'hit').length, 0); assert.ok(e2.some(e => e.type === 'block')); assert.equal(g.f[1].hp, HP);
});
test('highs, mids and lows need the right answer', () => {
  const at = (c, b) => run(duel(), 50, cmd(c, 4), () => ({ ...IDLE(), ...b })).filter(e => ['hit', 'block', 'whiff'].includes(e.type)).map(e => e.type)[0]; assert.equal(at('1', { y: -1 }), 'whiff'); assert.equal(at('df+1', { y: -1 }), 'hit'); assert.equal(at('df+1', { x: 1 }), 'block'); assert.equal(at('d+4', { x: 1 }), 'hit'); assert.equal(at('d+4', { x: 1, y: -1 }), 'block');
});
test('a sidestep beats a straight punch but not a tracking kick', () => {
  const step = i => i < 3 ? { ...IDLE(), y: 1 } : IDLE(), go = c => run(duel('haru', 'rook', 1.3), 50, cmd(c, 3), step).some(e => e.type === 'hit'); assert.equal(go('f+2'), false); assert.equal(go('df+4'), true);
});
test('launchers lead to air combos, a spin, and scaled damage', () => {
  for (const id in KITS) { const s = duel(id, 'haru', 1.0), br = new Brain(1, rnd(3)); let first = true; const ev = run(s, 260, (i, q) => first && i === 0 ? (first = false, { ...IDLE(), cmd: 'df+2' }) : br.think(q.f[0], q.f[1], q)); const c = Math.max(...ev.filter(e => e.type === 'hit').map(e => e.combo)), t = Math.max(...ev.filter(e => e.type === 'hit').map(e => e.total)); assert.ok(c >= 4, `${id} combo ${c}`); assert.ok(t > 38 && t < 105, `${id} damage ${t}`); }
});
test('throws connect, can be broken, and miss a crouching opponent', () => {
  for (const id in KITS) for (const b of [5, 10]) { const s = duel(id, 'rook', .9), ev = run(s, 140, press(b)); assert.ok(ev.some(e => e.type === 'grab')); assert.ok(HP - s.f[1].hp >= 30, id); assert.ok(['idle', 'getup', 'down', 'splat', 'slump'].includes(s.f[1].st), s.f[1].st); }
  const s = duel(), ev = run(s, 80, press(5), press(1, {}, 20)); assert.ok(ev.some(e => e.type === 'break')); assert.equal(s.f[1].hp, HP); assert.ok(!run(duel(), 60, press(5), () => ({ ...IDLE(), y: -1 })).some(e => e.type === 'grab'));
});
test('a wall hit extends the combo, ignite lasts ten seconds, and the comeback move needs low health', () => {
  const s = duel(); s.f[0].x = RING - 1.7; s.f[1].x = RING - .7; assert.ok(run(s, 90, cmd('ff+2')).some(e => e.type === 'wall'));
  const h = duel(); run(h, 40, press(16)); assert.ok(h.f[0].heatOn > 500); const n = duel(); run(n, 3, press(64)); assert.notEqual(n.f[0].move?.art, 1); const a = duel(); a.f[0].hp = 30; const ev = run(a, 260, press(64)); assert.ok(ev.some(e => e.type === 'art')); assert.ok(HP - a.f[1].hp > 45); assert.ok(HP - a.f[1].hp < 90, String(HP - a.f[1].hp));
});
test('full matches finish, stay in the ring, and better brains win', () => {
  const ids = Object.keys(KITS); let len = 0, n = 0, up = 0; const wins = Object.fromEntries(ids.map(i => [i, 0])); for (let g = 0; g < 112; g++) { const a = ids[g % 8], b = ids[(g + 1 + Math.floor(g / 8) % 7) % 8], even = g < 56, s = new Sim(new Fighter(a), new Fighter(b)), A = new Brain(even ? .6 : .9, rnd(g + 1)), B = new Brain(even ? .6 : .15, rnd(g + 99)); let i = 0; while (!s.over && i++ < 5000) { s.step(A.think(s.f[0], s.f[1], s), B.think(s.f[1], s.f[0], s)); for (const f of s.f) { assert.ok(Math.hypot(f.x, f.z) <= RING + .3); assert.ok(Number.isFinite(f.x + f.y + f.yaw + f.hp)); } } assert.ok(s.over); if (even) { len += i / 60; n++; if (s.winner) wins[s.winner.id]++; } else if (s.winner === s.f[0]) up++; }
  console.log('# average round', (len / n).toFixed(1), 's; strong beats weak', up, 'of 56; wins of 14:', JSON.stringify(wins)); assert.ok(len / n > 12 && len / n < 50); assert.ok(up > 46);
});
test('prints combos for tuning', { skip: !process.env.SHOW }, () => { for (const id in KITS) for (const seed of [3, 4, 5]) { const s = duel(id, 'haru', 1.0), br = new Brain(1, rnd(seed)); let on = false; const ev = run(s, 300, (i, q) => { if (i === 0) return { ...IDLE(), cmd: 'df+2' }; if (['idle', 'getup'].includes(q.f[1].st) && i > 60) on = true; return on ? IDLE() : br.think(q.f[0], q.f[1], q); }); const h = ev.filter(e => e.type === 'hit' || e.type === 'wall'); console.log(id, h.map(e => e.type === 'wall' ? 'WALL' : `${e.move.cmd}(${e.combo}:${e.total})`).join(' ')); } });
