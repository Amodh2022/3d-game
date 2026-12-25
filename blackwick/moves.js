// Poses and moves. A pose is where the hips, hands and feet are; knees and elbows come from IK.
// Facing is +x. Hands are relative to the shoulders, feet to the ground under the fighter.
// w is the weapon angle in radians (0 = straight ahead, PI/2 = up).
export const KEYS = ['hx', 'hy', 'lean', 'tw', 'head', 'hfx', 'hfy', 'hbx', 'hby', 'ffx', 'ffy', 'fbx', 'fby', 'w'];
const IDLE = { hx: 0, hy: 0.83, lean: 0.12, tw: 0.35, head: 0, hf: [0.36, -0.06], hb: [0.2, -0.16], ff: [0.3, 0], fb: [-0.34, 0], w: 0.9 };
export const P = (o = {}, base = IDLE) => {
  const p = { ...base, ...o };
  return [p.hx, p.hy, p.lean, p.tw, p.head, ...p.hf, ...p.hb, ...p.ff, ...p.fb, p.w];
};
export const POSE = {
  idle: P(),
  crouch: P({ hy: 0.5, lean: 0.4, ff: [0.32, 0], fb: [-0.3, 0], hf: [0.34, 0.02], w: 0.5 }),
  block: P({ hx: -0.05, hy: 0.79, lean: -0.02, head: 0.15, hf: [0.27, 0.12], hb: [0.22, 0.02], w: 1.75 }),
  crouchBlock: P({ hy: 0.48, lean: 0.25, head: 0.2, hf: [0.28, 0.1], hb: [0.24, 0], w: 1.6 }),
  rise: P({ hy: 0.9, lean: 0.2, ff: [0.2, 0.25], fb: [-0.15, 0.05], hf: [0.3, 0.1], hb: [-0.1, 0.1] }),
  fall: P({ hy: 0.86, lean: 0.1, ff: [0.25, 0.12], fb: [-0.25, 0.2], hf: [0.35, 0.15], hb: [-0.25, 0.15] }),
  hitHigh: P({ hx: -0.14, hy: 0.8, lean: -0.42, head: -0.6, tw: -0.4, hf: [0.2, -0.3], hb: [0.1, -0.1], w: 0.1 }),
  hitMid: P({ hx: -0.2, hy: 0.76, lean: 0.62, head: 0.3, hf: [0.24, -0.3], hb: [0.2, -0.35], w: -0.2 }),
  hitLow: P({ hx: -0.05, hy: 0.66, lean: 0.5, head: 0.1, ff: [0.1, 0.1], hf: [0.3, -0.25], w: 0 }),
  air: P({ hy: 0.72, lean: -0.95, head: -0.4, ff: [0.62, 0.62], fb: [0.45, 0.35], hf: [0.1, 0.35], hb: [-0.2, 0.3], w: 2.2 }),
  down: P({ hx: -0.1, hy: 0.13, lean: -1.5, head: -0.05, ff: [0.72, 0], fb: [0.6, 0.02], hf: [-0.15, 0.02], hb: [0.3, -0.05], w: 3.0 }),
  getup: P({ hy: 0.42, lean: 0.75, ff: [0.3, 0], fb: [-0.35, 0], hf: [0.2, -0.4], hb: [0.1, -0.45], w: 0.2 }),
  stagger: P({ hx: -0.18, hy: 0.74, lean: -0.25, head: 0.5, hf: [0.1, -0.42], hb: [-0.15, -0.4], w: -1.1 }),
  dashF: P({ hx: 0.12, hy: 0.72, lean: 0.6, ff: [0.5, 0.05], fb: [-0.5, 0.05], hf: [0.1, -0.35], hb: [-0.2, -0.3], w: 2.7 }),
  dashB: P({ hx: -0.12, hy: 0.7, lean: 0.1, ff: [0.42, 0.06], fb: [-0.35, 0.05], w: 1.3 }),
  step: P({ hy: 0.68, lean: 0.22, tw: 0.9, ff: [0.16, 0.05], fb: [-0.18, 0.02], hf: [0.3, 0.02], hb: [0.16, -0.05], w: 1.4 }),
  win: P({ hy: 0.9, lean: -0.05, head: -0.1, ff: [0.16, 0], fb: [-0.18, 0], hf: [0.12, 0.5], hb: [-0.1, -0.5], w: 1.57 }),
  charge: P({ hy: 0.62, lean: 0.45, tw: -0.5, hf: [-0.12, -0.2], hb: [0.22, -0.1], ff: [0.42, 0], fb: [-0.44, 0], w: 3.2 }),
};

// track: follows a sidestep. Everything else can be stepped around.
// keys: [frame, pose]; on: active frames; hit: limb that connects; go: [from, to, speed]; next: chain on repeat press
const M = {
  jab: { n: 21, on: [5, 9], hit: 'hf', dmg: 5, stun: 17, push: 1.4, next: 'cross', from: 8, keys: [[5, P({ hx: 0.08, lean: 0.2, tw: 0.95, hf: [0.6, 0.02] })], [9, P({ hx: 0.08, lean: 0.2, tw: 0.95, hf: [0.58, 0.02] })]], go: [1, 6, 1.6] },
  cross: { n: 26, on: [6, 10], hit: 'hb', dmg: 7, stun: 19, push: 1.7, next: 'hammerfist', from: 10, keys: [[3, P({ tw: 0.8, hb: [0, -0.05] })], [7, P({ hx: 0.16, hy: 0.8, lean: 0.3, tw: -0.95, hb: [0.6, 0.02], hf: [0.12, -0.08], fb: [-0.4, 0.04] })], [11, P({ hx: 0.16, hy: 0.8, lean: 0.3, tw: -0.95, hb: [0.58, 0.02], hf: [0.12, -0.08] })]], go: [1, 7, 2.2] },
  hammerfist: { n: 42, on: [13, 18], hit: 'hf', dmg: 12, stun: 26, push: 4.2, heavy: 1, over: 1, keys: [[8, P({ hx: -0.05, hy: 0.88, lean: -0.15, tw: -0.8, hf: [-0.12, 0.48], hb: [0.3, 0] })], [15, P({ hx: 0.22, hy: 0.7, lean: 0.5, tw: 1, hf: [0.56, 0], hb: [-0.1, -0.2], ff: [0.5, 0] })], [24, P({ hx: 0.22, hy: 0.7, lean: 0.5, tw: 0.9, hf: [0.45, -0.25], ff: [0.5, 0] })]], go: [7, 15, 2.8] },
  lunge: { n: 38, on: [13, 18], hit: 'hb', dmg: 11, stun: 24, push: 4, heavy: 1, keys: [[8, P({ hx: -0.1, hy: 0.72, lean: 0.1, tw: 0.9, hb: [-0.2, -0.12], ff: [0.35, 0.12] })], [14, P({ hx: 0.3, hy: 0.7, lean: 0.42, tw: -1, hb: [0.6, 0.06], hf: [0, -0.15], ff: [0.62, 0], fb: [-0.5, 0] })], [20, P({ hx: 0.3, hy: 0.7, lean: 0.42, tw: -1, hb: [0.58, 0.05], hf: [0, -0.15], ff: [0.62, 0], fb: [-0.5, 0] })]], go: [7, 15, 5.4] },
  uppercut: { n: 38, on: [9, 15], hit: 'hf', dmg: 10, stun: 28, push: 1.1, launch: 6.1, heavy: 1, keys: [[6, P({ hx: 0.05, hy: 0.48, lean: 0.45, tw: -0.6, hf: [0.12, -0.35] })], [12, P({ hx: 0.18, hy: 0.93, lean: -0.12, tw: 1, head: -0.3, hf: [0.4, 0.42], fb: [-0.28, 0.06] })], [20, P({ hx: 0.12, hy: 0.92, lean: -0.15, tw: 0.9, head: -0.3, hf: [0.28, 0.5] })]], go: [5, 12, 2.4] },
  kick: { n: 31, on: [8, 13], hit: 'fb', dmg: 8, stun: 20, push: 3, next: 'roundhouse', from: 14, keys: [[5, P({ hy: 0.86, lean: -0.05, tw: -0.4, fb: [0.2, 0.55], ff: [0.12, 0] })], [9, P({ hx: 0.1, hy: 0.88, lean: -0.28, tw: -0.7, fb: [0.98, 0.95], ff: [0.05, 0], hf: [0.15, -0.15], hb: [-0.1, -0.1] })], [14, P({ hx: 0.1, hy: 0.88, lean: -0.25, tw: -0.7, fb: [0.94, 0.92], ff: [0.05, 0] })], [21, P({ fb: [0.25, 0.4], ff: [0.05, 0] })]], go: [2, 9, 1.6] },
  roundhouse: { track: 1, n: 42, on: [10, 17], hit: 'fb', dmg: 12, stun: 26, push: 4.6, heavy: 1, keys: [[6, P({ hy: 0.86, lean: -0.1, tw: -0.6, fb: [0.1, 0.75], ff: [0.08, 0] })], [12, P({ hx: 0.1, hy: 0.9, lean: -0.62, tw: -1.2, head: 0.4, fb: [0.86, 1.42], ff: [0.02, 0], hf: [0.2, -0.2], hb: [-0.35, -0.05] })], [18, P({ hx: 0.08, hy: 0.88, lean: -0.55, tw: -1.2, head: 0.4, fb: [0.9, 1.1], ff: [0.02, 0] })], [28, P({ fb: [0.3, 0.3], ff: [0, 0] })]], go: [3, 12, 2.2] },
  sweep: { track: 1, n: 41, on: [10, 16], hit: 'ff', dmg: 7, stun: 20, push: 1.4, low: 1, trip: 1, keys: [[6, P({ hy: 0.44, lean: 0.3, tw: -0.6, ff: [0.25, 0.08], fb: [-0.25, 0], hb: [0, -0.4] })], [12, P({ hx: 0.02, hy: 0.38, lean: -0.25, tw: 0.6, ff: [0.98, 0.07], fb: [-0.18, 0], hf: [0.15, -0.1], hb: [-0.35, -0.4] })], [18, P({ hx: 0.02, hy: 0.38, lean: -0.2, tw: 0.6, ff: [0.94, 0.06], fb: [-0.18, 0], hb: [-0.35, -0.4] })]], go: [6, 12, 1.8] },
  flykick: { n: 46, on: [12, 24], hit: 'ff', dmg: 13, stun: 28, push: 5, heavy: 1, trip: 1, keys: [[7, P({ hy: 0.62, lean: 0.3, ff: [0.3, 0], fb: [-0.3, 0] })], [14, P({ hy: 1.12, lean: -0.5, tw: 0.7, ff: [0.95, 1.12], fb: [0.12, 0.72], hf: [0.2, -0.1], hb: [-0.3, 0.05] })], [24, P({ hy: 1.02, lean: -0.42, tw: 0.7, ff: [0.95, 1.0], fb: [0.12, 0.6], hf: [0.2, -0.1], hb: [-0.3, 0.05] })], [32, P({ hy: 0.6, lean: 0.3 })]], go: [8, 25, 5.6] },
  airkick: { n: 60, on: [4, 40], hit: 'ff', dmg: 9, stun: 22, push: 2.6, over: 1, air: 1, keys: [[5, P({ hy: 0.86, lean: -0.15, ff: [0.72, 0.28], fb: [0, 0.5], hf: [0.1, 0.1], hb: [-0.3, 0.1] })], [40, P({ hy: 0.86, lean: -0.1, ff: [0.7, 0.24], fb: [0, 0.5], hf: [0.1, 0.1], hb: [-0.3, 0.1] })]] },
  airpunch: { n: 60, on: [6, 16], hit: 'hf', dmg: 8, stun: 22, push: 2, over: 1, air: 1, keys: [[4, P({ hy: 0.86, tw: -0.5, hf: [0, 0.4], ff: [0.2, 0.35], fb: [-0.2, 0.3] })], [9, P({ hy: 0.86, lean: 0.55, tw: 0.9, hf: [0.52, -0.22], ff: [0.1, 0.3], fb: [-0.3, 0.35] })]] },

  // With a weapon in hand
  slash: { n: 29, on: [8, 13], hit: 'w', dmg: 8, stun: 18, push: 1.7, next: 'backslash', from: 13, keys: [[6, P({ hx: -0.04, hy: 0.85, lean: 0, tw: -0.6, hf: [-0.05, 0.36], w: 2.5 })], [12, P({ hx: 0.14, hy: 0.78, lean: 0.34, tw: 0.9, hf: [0.5, -0.16], ff: [0.42, 0], w: -0.45 })], [17, P({ hx: 0.14, hy: 0.78, lean: 0.34, tw: 0.95, hf: [0.4, -0.32], ff: [0.42, 0], w: -0.95 })]], go: [4, 12, 2] },
  backslash: { track: 1, n: 30, on: [6, 12], hit: 'w', dmg: 8, stun: 19, push: 1.7, next: 'cleave', from: 13, keys: [[4, P({ hx: 0.08, hy: 0.76, lean: 0.36, tw: 0.8, hf: [0.2, -0.4], ff: [0.42, 0], w: -1.3 })], [11, P({ hx: 0.16, hy: 0.84, lean: 0.12, tw: 0.4, hf: [0.5, 0.18], ff: [0.42, 0], w: 0.75 })], [16, P({ hx: 0.14, hy: 0.86, lean: 0, tw: 0, hf: [0.22, 0.4], ff: [0.42, 0], w: 1.9 })]], go: [3, 11, 2] },
  cleave: { n: 47, on: [14, 20], hit: 'w', dmg: 15, stun: 28, push: 4.6, heavy: 1, over: 1, trip: 1, keys: [[10, P({ hx: 0, hy: 0.94, lean: -0.22, tw: -0.7, hf: [-0.05, 0.46], ff: [0.36, 0.16], w: 2.9 })], [17, P({ hx: 0.28, hy: 0.62, lean: 0.66, tw: 0.9, hf: [0.5, -0.12], ff: [0.62, 0], fb: [-0.46, 0], w: -0.35 })], [28, P({ hx: 0.28, hy: 0.62, lean: 0.62, tw: 0.9, hf: [0.42, -0.24], ff: [0.62, 0], fb: [-0.46, 0], w: -0.6 })]], go: [9, 17, 3.4] },
  thrust: { n: 40, on: [13, 18], hit: 'w', dmg: 12, stun: 24, push: 3.6, heavy: 1, keys: [[8, P({ hx: -0.12, hy: 0.74, lean: 0.05, tw: -0.8, hf: [0, -0.08], ff: [0.35, 0.1], w: 0.08 })], [14, P({ hx: 0.3, hy: 0.7, lean: 0.4, tw: 1, hf: [0.58, 0.04], hb: [-0.2, -0.1], ff: [0.62, 0], fb: [-0.52, 0], w: 0.02 })], [21, P({ hx: 0.3, hy: 0.7, lean: 0.4, tw: 1, hf: [0.56, 0.03], hb: [-0.2, -0.1], ff: [0.62, 0], fb: [-0.52, 0], w: 0 })]], go: [7, 14, 4.8] },
  rising: { n: 39, on: [9, 16], hit: 'w', dmg: 11, stun: 28, push: 1.1, launch: 6.1, heavy: 1, keys: [[6, P({ hx: 0.02, hy: 0.46, lean: 0.55, tw: 0.4, hf: [0.05, -0.36], w: -0.9 })], [13, P({ hx: 0.18, hy: 0.92, lean: -0.08, tw: 0.8, head: -0.25, hf: [0.42, 0.34], w: 1.2 })], [21, P({ hx: 0.12, hy: 0.92, lean: -0.18, tw: 0.4, head: -0.25, hf: [0.12, 0.48], w: 2.2 })]], go: [5, 12, 2.4] },
  airslash: { n: 60, on: [6, 15], hit: 'w', dmg: 10, stun: 23, push: 2.2, over: 1, air: 1, keys: [[4, P({ hy: 0.88, lean: -0.1, tw: -0.6, hf: [-0.05, 0.42], ff: [0.2, 0.35], fb: [-0.2, 0.3], w: 2.6 })], [12, P({ hy: 0.84, lean: 0.55, tw: 0.9, hf: [0.46, -0.25], ff: [0.1, 0.3], fb: [-0.3, 0.35], w: -0.9 })]] },
  // Turn to smoke and cut straight through
  shadow: { track: 1, n: 62, on: [20, 34], hit: 'all', dmg: 27, stun: 34, push: 3.5, heavy: 1, trip: 1, shadow: 1, keys: [[14, POSE.charge], [19, POSE.charge], [24, P({ hx: 0.3, hy: 0.62, lean: 0.7, tw: 1, hf: [0.58, 0], hb: [-0.3, -0.1], ff: [0.62, 0.02], fb: [-0.6, 0.05], w: 0 })], [44, P({ hx: 0.3, hy: 0.6, lean: 0.6, tw: 1, hf: [0.5, -0.2], hb: [-0.35, 0], ff: [0.62, 0], fb: [-0.56, 0], w: -0.7 })]], go: [20, 34, 15] },
};
for (const k in M) M[k].name = k;
export const MOVES = M;

export const WEAPONS = {
  fists: { name: 'Bare hands', len: 0, speed: 1.08, dmg: 1, note: 'Fast, short reach', reach: 1.02 },
  sickles: { name: 'Twin sickles', len: 0.4, speed: 1.2, dmg: 0.82, dual: 1, note: 'Fastest combos', reach: 1.25 },
  staff: { name: 'Ferry staff', len: 0.98, tail: 0.7, grip: 0.5, speed: 1, dmg: 0.88, w: 0.75, note: 'Longest reach', reach: 1.65 },
  sword: { name: 'Long sword', len: 0.86, tail: 0.2, grip: 0.14, speed: 1.02, dmg: 1.02, note: 'Good at everything', reach: 1.55 },
  hammer: { name: 'Bell hammer', len: 0.84, tail: 0.32, grip: 0.36, speed: 0.76, dmg: 1.6, w: 2.1, guard: 2, note: 'Slow, breaks guards', reach: 1.5 },
};
