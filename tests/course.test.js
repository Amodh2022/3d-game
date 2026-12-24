import test from 'node:test';
import assert from 'node:assert/strict';
import { makeCourse, radius, speedAt, wrap, TAU, STEER, MAX_SPIN, FIN, CRYSTAL, START_S, NECK } from '../src/course.js';

// Sweeps every reachable angle up the dragon. If the set ever empties, the course is impossible.
// Brambles are treated as jumpable; their spacing is checked separately.
function beatable(c) {
  const BINS = 180, ds = 1;
  let open = new Uint8Array(BINS).fill(1);
  const solid = [...c.fins.map(f => [f, FIN.half]), ...c.crystals.map(k => [k, CRYSTAL.half])];
  let spread = 0;
  for (let s = START_S; s < c.length - NECK; s += ds) {
    const r = radius(s, c.length);
    spread += Math.min(MAX_SPIN, STEER / r) * 0.8 * (ds / speedAt(c.level, s, c.length)) / (TAU / BINS);
    while (spread >= 1) {
      open = open.map((v, i) => v | open[(i + 1) % BINS] | open[(i + BINS - 1) % BINS]);
      spread--;
    }
    for (const [o, half] of solid) if (Math.abs(o.s - s) <= 1.6)
      for (let i = 0; i < BINS; i++) if (Math.abs(wrap(i * TAU / BINS - o.a)) * r < half + 0.15) open[i] = 0;
    if (!open.some(Boolean)) return s;
  }
  return true;
}

test('every generated course has a way through', () => {
  for (let level = 0; level < 12; level++) for (let seed = 1; seed <= 25; seed++)
    assert.equal(beatable(makeCourse(level, seed * 7919)), true, `level ${level} seed ${seed}`);
});

test('there is time to land between full rings', () => {
  for (let level = 0; level < 12; level++) for (let seed = 1; seed <= 25; seed++) {
    const c = makeCourse(level, seed), rings = c.thorns.filter(t => t.w >= Math.PI);
    for (let i = 1; i < rings.length; i++)
      assert.ok((rings[i].s - rings[i - 1].s) / speedAt(level, rings[i].s, c.length) > 0.95);
  }
});

test('the neck is clear and courses are repeatable', () => {
  const c = makeCourse(3, 42);
  assert.deepEqual(c, makeCourse(3, 42));
  for (const k of ['fins', 'thorns', 'crystals']) assert.ok(c[k].every(o => o.s < c.length - NECK));
});
