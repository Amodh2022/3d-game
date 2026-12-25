// Every pose in the game. Strikes are { w: wind-up, i: impact, e: follow-through }; anything not named stays as the stance.
import { make, mirror, BASE } from './pose.js';

const s = (limb, w, i, e, o = {}) => ({ limb, w, i, e, ...o });
const flip = (t, limb) => ({ ...t, limb: limb || t.limb[0] + (t.limb[1] === 'L' ? 'R' : 'L'), w: mirror(t.w), i: mirror(t.i), e: t.e && mirror(t.e), c: t.c && mirror(t.c) });
export const STRIKE = {
  jab: s('HL', { hy: -36, Lf: .3, Lu: .04, hf: .02 }, { hf: .13, hy: -48, cy: -26, cp: 11, Lf: .74, Lu: .13, Ll: -.02, Le: 40, Lw: 88, lf: .38, rp: 26 }),
  cross: s('HR', { hy: -44, cy: -14, Rf: .1, Ru: .02, Rl: -.18, hu: .85 }, { hf: .17, hy: 14, cy: 34, cp: 14, cr: 4, Rf: .76, Ru: .13, Rl: .04, Re: 44, Rw: 88, Lf: .2, Lu: .06, Ll: .15, rp: 44, ry: -10, lf: .34, lk: 4 }, { hy: 20, cy: 38, Rf: .7, Rl: .1 }),
  hook: s('HL', { hy: -60, cy: -24, Lf: .14, Lu: .02, Ll: .36, Le: 64, hu: .83 }, { hf: .14, hy: 8, cy: 28, cr: -6, Lf: .52, Lu: .14, Ll: -.1, Le: 92, Lw: 88, Rf: .16, Ru: .1, Rl: -.06, rp: 30, ry: -30, ly: -44, lp: 24 }, { hy: 18, cy: 40, Lf: .3, Ll: -.36, Lu: .1, Le: 90 }),
  haymaker: s('HR', { hf: -.06, hy: -70, cy: -36, cp: -4, Rf: -.2, Ru: .1, Rl: -.42, Re: 80, Lf: .46, Lu: .1 }, { hf: .26, hy: 26, cy: 42, cp: 24, cr: 12, Rf: .64, Ru: .1, Rl: .02, Re: 92, Rw: 96, Lf: .02, Lu: -.1, Ll: .36, rp: 50, ry: 4, lf: .4 }, { hf: .3, hy: 44, cy: 54, cp: 36, Rf: .34, Ru: -.2, Rl: .4, Re: 80, rp: 58 }),
  upper: s('HR', { hu: .62, hf: .06, hy: -54, cy: -24, cp: 32, Rf: .14, Ru: -.5, Rl: -.2, Re: 24, Rw: -40, lp: 6 }, { hu: .92, hf: .24, hy: 16, cy: 32, cp: -4, cr: -4, Rf: .46, Ru: .18, Rl: .02, Re: 10, Rw: -110, rp: 48, ry: -4, lf: .34 }, { hu: .97, hf: .24, hy: 24, cy: 36, cp: -16, Rf: .26, Ru: .56, Rl: .08, Rw: -110, rp: 58, lp: 14 }),
  body: s('HR', { hu: .72, hy: -50, cy: -20, cp: 22, Rf: .06, Ru: -.26, Rl: -.16 }, { hu: .7, hf: .24, hy: 14, cy: 32, cp: 28, Rf: .64, Ru: -.22, Rl: .02, Re: 26, Rw: 40, rp: 46, ry: -8, lf: .38 }, { hy: 18, Rf: .56, Ru: -.2 }),
  elbow: s('ER', { hy: -62, cy: -26, Rf: .02, Ru: .04, Rl: -.26, Re: 60 }, { hf: .36, hy: 34, cy: 40, cp: 14, Rf: .22, Ru: .16, Rl: .3, Re: 98, Rw: 90, Lf: .1, Lu: 0, Ll: .3, lf: .46, rp: 44, ry: 10 }, { hf: .38, hy: 50, cy: 48, Rf: .08, Rl: .46 }),
  backfist: s('HR', { hu: .84, hy: -150, cy: -26, Rf: .1, Ru: .06, Rl: .2, lf: .2, ll: .04, ly: -110, lp: 20, rf: .12, rl: .2, ry: -160, lo: .4 }, { hu: .86, hf: .1, hy: -268, cy: -14, cp: 4, Rf: .76, Ru: .14, Rl: 0, Re: 70, Rw: 10, Lf: -.1, Lu: -.1, Ll: .2, rf: .3, rl: -.08, ry: -290, rp: 0, lf: -.22, ll: .1, ly: -260, lp: 26, lo: 1 }, { hy: -318, cy: -24, Rf: .44, Rl: -.5, Re: 70, rf: .2, ry: -330, lf: -.05, ly: -330 }, { spin: -360 }),
  chop: s('HR', { hu: .92, hy: -30, cp: -14, Rf: .02, Ru: .62, Rl: -.12, Re: 40, op: .7, Lf: .4 }, { hu: .78, hf: .2, hy: 10, cy: 20, cp: 30, Rf: .6, Ru: .02, Rl: 0, Re: 30, Rw: 0, op: .7, rp: 40, lf: .36 }, { hu: .74, cp: 38, Rf: .5, Ru: -.36, op: .7 }),
  palm: s('HR', { hu: .8, hy: -58, cy: -20, Rf: -.02, Ru: -.06, Rl: -.2, op: .9 }, { hu: .78, hf: .28, hy: 8, cy: 30, cp: 12, Rf: .72, Ru: -.02, Rl: .02, Re: 30, Rw: 70, Rb: 50, Lf: .04, Lu: -.3, Ll: .2, op: .9, lf: .44, rp: 20, ry: -24 }, { hf: .3, op: .9 }),
  twinpalm: s('HR', { hu: .74, hy: -40, cy: 0, Rf: .04, Ru: -.16, Rl: -.14, Lf: .06, Lu: -.14, Ll: .14, op: 1, cp: 16 }, { hu: .76, hf: .34, hy: -8, cy: 6, cp: 14, Rf: .7, Ru: -.02, Rl: -.1, Lf: .7, Lu: .04, Ll: .1, Rb: 55, Lb: 55, Re: 40, Le: 40, op: 1, lf: .48, rp: 30, ry: -20 }, { hf: .36, op: 1 }),
  hammerfist: s('HL', { hu: .94, hy: -70, cy: -20, Lf: -.1, Lu: .54, Ll: .1, Le: 60 }, { hu: .8, hf: .22, hy: -20, cy: 10, cp: 26, Lf: .58, Lu: .06, Ll: 0, Le: 60, Lw: 0, lf: .4 }, { hu: .74, cp: 36, Lf: .44, Lu: -.3 }),
  headbutt: s('HD', { hf: -.04, hp: -6, cp: -14, np: -14, Rf: .3, Lf: .4, Ru: -.06, Lu: -.06 }, { hf: .44, hu: .84, hp: 22, cp: 32, np: 20, Rf: .2, Lf: .24, Ru: -.16, Lu: -.16, Rl: -.24, Ll: .24, lf: .5, rp: 46, lo: .6 }, { hf: .46, cp: 38 }),
  shoulder: s('SH', { hu: .72, hf: -.08, hy: -60, cp: 20 }, { hu: .76, hf: .46, hy: -66, cy: -20, cp: 22, cr: -8, Lf: .02, Lu: -.3, Ll: .04, Rf: .2, Ru: -.06, Rl: 0, lf: .56, rp: 48 }, { hf: .5, cp: 28 }),
  lariat: s('HR', { hy: -80, cy: -40, Rf: -.3, Ru: .1, Rl: -.5, Re: 85 }, { hf: .3, hy: 10, cy: 24, cp: 8, Rf: .56, Ru: .16, Rl: -.2, Re: 95, Rw: 40, Lf: 0, Lu: -.1, Ll: .3, lf: .46, rp: 40, ry: -10 }, { hf: .42, hy: 50, cy: 60, Rf: .3, Rl: .5, Re: 90 }),

  frontkick: s('FR', { hu: .9, hf: .06, hy: -4, hp: -4, cp: 8, rf: .16, ru: .5, rl: -.06, rp: 0, ry: 0, lf: .1, ly: -20 }, { hu: .92, hf: .18, hy: 14, hp: -22, cp: 10, rf: .96, ru: .86, rl: 0, rp: -10, ry: 0, lf: .06, ly: -34, lp: 8, Lf: .3, Rf: .06, Ru: -.06, Rl: -.2 }, null, { c: { hu: .9, hf: .14, hy: 4, hp: -6, rf: .3, ru: .56, rl: -.04, rp: 0, ry: 0 } }),
  sidekick: s('FL', { hu: .9, hy: -76, hf: .02, lf: .1, lu: .62, ll: .04, lk: 24, rf: -.1, ry: -90, rp: 0 }, { hu: .92, hf: .12, hy: -104, hr: -36, cr: -10, cy: 14, lf: 1, lu: .98, ll: 0, lp: -30, ly: -80, rf: -.06, rl: -.04, ry: -124, rp: 6, Lf: .26, Lu: -.12, Rf: .1, Ru: .08, lk: 20 }, null, { c: { hu: .9, hy: -90, hr: -14, lf: .2, lu: .66, ll: .02, lk: 24, rf: -.08, ry: -110 } }),
  roundhouse: s('FR', { hu: .9, hf: .08, hy: 6, hr: 12, rf: -.02, ru: .66, rl: -.36, rk: 60, rp: 40, ly: 24, lf: .1, ll: .02, Rf: .1 }, { hu: .95, hf: .14, hy: 78, hp: 4, hr: 40, cr: 2, cy: -34, rf: .88, ru: 1.4, rl: 0, rp: 42, rk: 40, ry: 60, lf: .08, ll: .03, ly: 84, lp: 16, Lf: .22, Lu: .06, Ll: .06, Rf: -.24, Ru: -.24, Rl: -.34, Re: 40 }, { hu: .94, hy: 118, hr: 32, cy: -20, rf: .46, ru: 1.24, rl: .6, rp: 40, rk: 40, ry: 100, lf: .08, ly: 110, lp: 12 }),
  midkick: s('FR', { hu: .88, hf: .06, hy: 0, hr: 8, rf: -.04, ru: .46, rl: -.34, rk: 55, rp: 40, ly: 16, lf: .1 }, { hu: .92, hf: .14, hy: 70, hr: 26, cy: -30, rf: .84, ru: .98, rl: 0, rp: 42, rk: 40, ry: 50, lf: .08, ll: .03, ly: 74, lp: 14, Rf: -.2, Ru: -.24, Rl: -.3 }, { hy: 104, hr: 20, rf: .42, ru: .84, rl: .5, rp: 40, rk: 40, ly: 96, lf: .08 }),
  leadkick: s('FL', { hu: .9, hy: -56, lf: .06, lu: .5, ll: .28, lk: 50, lp: 40, rf: -.08, rl: -.05, ry: -70, rp: 0 }, { hu: .93, hf: .06, hy: -98, hr: -34, cy: 24, lf: .9, lu: 1.36, ll: 0, lp: 42, lk: 40, ly: -70, rf: -.08, rl: -.04, ry: -112, rp: 10, Lf: 0, Lu: -.2, Ll: .3, Rf: .2 }, { hy: -128, hr: -26, lf: .5, lu: 1.1, ll: -.5, lp: 40, lk: 40, rf: -.08, ry: -134 }),
  lowkick: s('FR', { hu: .86, hy: -20, rf: -.2, ru: .14, rl: -.28, rk: 40, rp: 30, lf: .16 }, { hu: .8, hf: .1, hy: 50, hr: 14, cy: -28, rf: .74, ru: .26, rl: .02, rp: 42, rk: 34, ry: 40, lf: .12, ly: 46, lp: 8, Rf: -.1, Ru: -.2, Rl: -.26 }, { hy: 72, rf: .46, ru: .2, rl: .42, rp: 40, rk: 30, lf: .12, ly: 60 }),
  toekick: s('FL', { hu: .84, lf: .1, lu: .1, ll: .1 }, { hu: .82, hf: 0, hy: -44, hp: -6, lf: .74, lu: .18, ll: 0, lp: -14, ly: -14, rf: -.24 }),
  sweep: s('FR', { hu: .44, hf: -.04, hy: -70, cp: 26, rf: -.3, rl: -.3, lf: .12, lp: 40, lk: 20, Lf: .3, Lu: -.3 }, { hu: .36, hf: -.02, hy: 50, hp: 10, hr: 18, cp: 24, rf: .84, ru: .06, rl: .02, rp: 34, ry: 40, rk: 20, lf: .08, ll: .04, lp: 58, ly: 30, lk: 34, Lf: .16, Lu: -.6, Ll: .3, Rf: -.1, Ru: -.2, Rl: -.4 }, { hu: .38, hy: 110, hr: 14, cp: 20, rf: .3, ru: .06, rl: .72, rp: 34, ry: 110, lf: .06, lp: 58, ly: 80, lk: 30 }),
  knee: s('KR', { hu: .84, hy: -40, rf: -.3, ru: .1, Rf: .5, Lf: .56, Ru: .1, Lu: .1 }, { hf: .4, hu: .95, hy: 16, hp: -20, cp: 24, rf: .4, ru: .56, rl: -.02, rp: 46, ry: 0, lf: .3, lp: 24, Lf: .2, Rf: .16, Lu: -.12, Ru: -.14, Ll: .14, Rl: -.1 }, { hu: .98, rf: .44, ru: .64 }),
  axe: s('FR', { hu: .94, hf: .02, hy: 8, hp: -14, cp: 6, rf: .5, ru: 1.66, rl: -.1, rp: -10, lf: .06, ly: -20, lp: 24 }, { hu: .9, hf: .2, hy: 12, hp: -8, cp: 12, rf: .82, ru: .98, rl: 0, rp: 10, lf: .1, ly: -20 }, { hu: .8, hf: .22, hy: 6, hp: 10, rf: .62, ru: .1, rl: 0, rp: 0, ry: 0, lf: .06 }),
  backkick: s('FR', { hu: .84, hy: -140, cp: 16, rf: -.02, ru: .4, rl: .02, rk: 0, lf: .1, ll: 0, ly: -120, lo: .5 }, { hu: .9, hf: .1, hy: -206, hp: 44, cp: -10, cy: -20, rf: 1, ru: .96, rl: 0, rp: -30, ry: -180, lf: .02, ll: .02, ly: -184, lp: 4, lo: .8, Lf: .1, Lu: -.2, Rf: .1, Ru: -.2 }, { hy: -250, rf: .4, ru: .5, rl: -.1, ry: -300, lf: .02, ly: -240 }, { spin: -360 }),
  hookkick: s('FR', { hu: .88, hy: -170, hp: 10, rf: -.1, ru: .5, rl: .3, lf: .08, ly: -150, lo: .5 }, { hu: .94, hf: .04, hy: -262, hr: 40, cr: 4, rf: .86, ru: 1.42, rl: -.02, rp: 30, rk: 0, ry: -270, lf: .02, ll: 0, ly: -250, lp: 14, Rf: -.2, Ru: -.2, Rl: -.3 }, { hy: -320, hr: 24, rf: .3, ru: 1, rl: -.7, ry: -320, lf: .02, ly: -300 }, { spin: -360 }),
  hopkick: s('FR', { hu: .56, hf: .02, cp: 26, hy: -20, Lu: -.3, Ru: -.4, Rf: 0, lk: 6 }, { hu: 1.2, hf: .2, hy: 18, hp: -20, cp: 14, rf: .84, ru: 1.42, rl: 0, rp: 0, ry: 0, lf: .06, lu: .56, ll: .06, lp: 40, ly: 0, Lf: .3, Lu: -.1, Rf: -.1, Ru: -.2, Rl: -.3 }, { hu: 1.32, hp: -34, rf: .5, ru: 1.86, lf: .1, lu: .7, lp: 40, ly: 0, ry: 0 }),
  flykick: s('FL', { hu: .66, hy: -50, cp: 20 }, { hu: 1.12, hf: .1, hy: -100, hr: -26, cy: 10, lf: 1, lu: 1.16, ll: 0, lp: -20, ly: -80, lk: 16, rf: .08, ru: .66, rl: -.06, rp: 40, ry: -60, rk: 40, Rf: -.1, Ru: .1, Lf: .2, Lu: -.2 }, { hu: 1.06, lf: .94, lu: 1.08, rf: .06, ru: .6, ry: -60, ly: -80 }),
  flip: s('FR', { hu: .56, cp: 24, Lu: -.3, Ru: -.3 }, { hu: 1.3, hf: .1, hy: 0, hp: -50, tp: -60, rf: .7, ru: 1.4, rl: 0, lf: .2, lu: .9, ll: .05, lp: 40, rp: 20, Lu: .3, Ru: .3, lo: 0 }, { hu: 1.25, tp: -230, hp: -10, rf: .3, ru: .5, lf: .2, lu: .5, lp: 40, rp: 40, lo: 0 }, { spinp: -360 }),
  stomp: s('FR', { hu: .92, hf: .1, hy: 0, rf: .3, ru: .62, rl: 0, rp: 0, ry: 0, lf: .06 }, { hu: .84, hf: .26, hy: 0, cp: 26, rf: .56, ru: .12, rl: 0, rp: 0, ry: 0, lf: 0 }),
};
for (const [n, m, limb] of [['jabR', 'jab'], ['hookR', 'hook'], ['upperL', 'upper'], ['bodyL', 'body'], ['elbowL', 'elbow'], ['frontkickL', 'frontkick'], ['lowkickL', 'lowkick'], ['kneeL', 'knee'], ['axeL', 'axe'], ['chopL', 'chop'], ['palmL', 'palm'], ['hopkickL', 'hopkick'], ['midkickL', 'midkick'], ['flykickR', 'flykick']]) STRIKE[n] = flip(STRIKE[m], limb);

// ---- being hit ----
export const HURT = {
  high: { hf: -.1, hy: -22, hp: -8, cp: -16, cy: 16, np: -34, ny: 24, nr: -14, Lf: .3, Lu: -.12, Rf: .22, Ru: -.14, Ll: .2, Rl: -.24, rf: -.36, rp: 6, lo: .1 },
  highR: { hf: -.08, hy: -50, hp: -4, cp: -8, cy: -24, np: -14, ny: -44, nr: 18, Lf: .26, Lu: -.12, Rf: .2, Ru: -.2, Ll: .24, Rl: -.2, rf: -.34, lo: .1 },
  mid: { hf: -.2, hu: .8, hp: 18, cp: 40, np: 14, Lf: .3, Lu: -.3, Rf: .26, Ru: -.34, Ll: .02, Rl: -.04, rf: -.36, rp: 10, lo: .3 },
  low: { hf: -.04, hu: .74, hp: 14, cp: 22, hr: 14, np: 10, lf: .18, lu: .1, ll: .02, lp: 20, Lu: -.14, Ru: -.08, lo: .6 },
  heavy: { hf: -.26, hu: .8, hp: -12, cp: -24, cy: 20, np: -30, nr: -18, Lf: .4, Lu: .1, Ll: .34, Rf: .34, Ru: .06, Rl: -.4, Le: 40, Re: 40, rf: -.46, lf: .1, lu: .06, lp: -14, lo: 0 },
  crumple: { hf: -.02, hu: .5, hp: 22, cp: 46, np: 26, nr: 14, Lf: .1, Lu: -.52, Rf: .12, Ru: -.5, Ll: .14, Rl: -.12, lf: .06, lp: 60, rf: -.34, rp: 70, lo: 0 },
  blockH: { hf: -.06, hu: .83, hp: 4, cp: 12, Lf: .26, Lu: .17, Ll: .08, Rf: .24, Ru: .18, Rl: -.06, Le: 6, Re: 6, Lw: -20, Rw: -20, np: 8 },
  blockL: { hu: .56, hf: -.04, hp: 14, cp: 22, Lf: .34, Lu: -.12, Ll: .06, Rf: .26, Ru: .06, Rl: -.06, lp: 6, rp: 44, rf: -.3, Le: 6, Re: 8 },
  parry: { hf: .06, hy: -50, cy: 10, Lf: .5, Lu: .1, Ll: -.16, op: .8, Rf: .16, Ru: -.1 },
  float0: { hu: .95, tp: -30, hp: -14, cp: -30, np: -34, Lf: .3, Lu: .16, Ll: .34, Rf: .16, Ru: .26, Rl: -.38, Le: 40, Re: 40, lf: -.06, lu: .16, ll: .1, rf: -.26, ru: .26, rl: -.14, lp: 40, rp: 40, ly: 0, ry: 0, lo: 0, hy: -10 },
  // Going up, arms and legs trail towards the floor; coming down they trail upwards
  float1: { hu: .95, tp: -76, hp: -8, cp: -30, np: -30, Lf: -.2, Lu: .34, Ll: .32, Rf: -.26, Ru: .4, Rl: -.3, Le: 50, Re: 50, lf: -.34, lu: .3, ll: .12, rf: -.24, ru: .46, rl: -.12, lp: 44, rp: 44, ly: 0, ry: 0, lo: 0, hy: -6 },
  float2: { hu: .95, tp: -84, hp: 8, cp: -4, np: 6, Lf: .4, Lu: .14, Ll: .3, Rf: .34, Ru: .24, Rl: -.36, Le: 40, Re: 40, lf: .26, lu: .2, ll: .12, rf: .36, ru: .34, rl: -.12, lp: 40, rp: 40, ly: 0, ry: 0, lo: 0, hy: -6 },
  floatHit: { hu: .95, tp: -58, hp: 34, cp: 44, np: 24, Lf: .5, Lu: .02, Ll: .1, Rf: .5, Ru: -.06, Rl: -.1, lf: .62, lu: .5, ll: .1, rf: .5, ru: .34, rl: -.1, lp: 30, rp: 30, ly: 0, ry: 0, lo: 0, hy: -6 },
  spun: { hu: .95, tp: -84, tr: 0, hp: 6, cp: 10, Lf: .1, Lu: -.1, Ll: .4, Rf: .1, Ru: -.1, Rl: -.4, lf: .1, lu: .2, ll: .14, rf: .1, ru: .24, rl: -.14, lp: 30, rp: 30, ly: 0, ry: 0, lo: 0, hy: 0 },
  downU: { hu: .13, tp: -88, hp: 2, cp: 4, np: 6, cy: 6, hy: 0, Lf: .06, Lu: -.34, Ll: .4, Rf: .02, Ru: .1, Rl: -.42, Le: 80, Re: 80, op: .8, lf: .3, lu: -.42, ll: .17, rf: .02, ru: -.7, rl: -.14, lp: 24, rp: 34, ly: 14, ry: -14, lk: 16, lo: 0 },
  splat: { hu: .92, hf: -.06, hp: -6, cp: -14, np: -20, hy: 0, Lf: -.02, Lu: .1, Ll: .6, Rf: -.02, Ru: .04, Rl: -.6, Le: 70, Re: 70, op: .7, lf: -.1, ll: .16, lu: .05, rf: -.08, rl: -.16, ru: .02, ly: 0, ry: 0, lp: 30, rp: 30, lo: 0 },
  slump: { hu: .3, hf: -.1, hp: -4, cp: 18, np: 30, hy: 0, Lf: .1, Lu: -.5, Ll: .3, Rf: .1, Ru: -.5, Rl: -.3, op: .8, lf: .5, ll: .16, rf: .4, rl: -.16, ly: 14, ry: -14, lp: -20, rp: -20, lo: 0 },
  // Caught in a standing clinch: close to upright, head at the other fighter's chest, hands on their arms
  clinch: { hf: .02, hu: .93, hp: 7, cp: 9, np: 24, Lf: .3, Lu: .04, Ll: .16, Rf: .28, Ru: .02, Rl: -.16, Le: 30, Re: 30, lo: .05 },
  held: { hf: .06, hu: .8, hp: 20, cp: 30, np: 20, Lf: .4, Lu: -.1, Rf: .36, Ru: -.1, lo: .2 },
  flip0: { hu: 1.1, tp: 60, hp: 30, cp: 30, lf: .2, lu: .4, rf: .1, ru: .4, lp: 30, rp: 30, Lu: .3, Ru: .3, Lf: .4, Rf: .4, lo: 0, hy: 0, ly: 0, ry: 0 },
};
// ---- moving about ----
export const FREE = {
  crouch: { hu: .54, hf: 0, hp: 12, cp: 22, Lu: .03, Ru: .05, lf: .24, rf: -.28, rp: 46, lp: 4, lk: 8, rk: 6 },
  jump0: { hu: .6, cp: 26, hp: 12, Lu: -.3, Ru: -.34, Lf: 0, Rf: -.1 }, jump1: { hu: 1.0, lu: .34, ru: .4, lf: .16, rf: -.1, lp: 34, rp: 40, Lu: .1, Ru: .1, cp: 14 },
  dashF: { hf: .14, hu: .78, hp: 18, cp: 16, rf: -.4, rp: 50, lf: .4, lu: .06 }, dashB: { hf: -.14, hu: .8, hp: -8, cp: 14, lf: .34, lp: -10, lu: .05, rf: -.36, rp: 20 },
  stepL: { hu: .74, hl: .1, hr: 14, cr: -8, cp: 16, ll: .3, rl: -.2, rp: 40 }, stepR: { hu: .74, hl: -.1, hr: -14, cr: 8, cp: 16, ll: .1, rl: -.36, lp: 20 },
  runA: { hf: .1, hu: .84, hy: -10, hp: 20, cp: 14, cy: 16, lf: .42, lu: .1, ll: .06, ly: 0, lp: -10, rf: -.46, ru: .2, rl: -.06, ry: 0, rp: 60, Lf: .02, Lu: -.24, Ll: .16, Rf: .34, Ru: -.06, Rl: -.1 },
  runB: { hf: .1, hu: .84, hy: 10, hp: 20, cp: 14, cy: -16, rf: .42, ru: .1, rl: -.06, ry: 0, rp: -10, lf: -.46, lu: .2, ll: .06, ly: 0, lp: 60, Rf: .02, Ru: -.24, Rl: -.16, Lf: .34, Lu: -.06, Ll: .1 },
  roll: { hu: .3, hp: 60, cp: 60, np: 40, tp: -140, lf: .3, lu: .4, rf: .3, ru: .4, Lf: .3, Rf: .3, Lu: -.2, Ru: -.2, lo: 0, lp: 30, rp: 30 },
  rise: { hu: .46, hf: -.06, hp: 24, cp: 26, lf: .26, rf: -.3, rp: 66, Lu: -.3, Ru: -.2, lk: 10 },
};
export const GRAB = {
  reach: { hf: .16, hu: .82, hp: 10, cp: 18, hy: -10, cy: 0, Lf: .56, Lu: .02, Ll: .16, Rf: .56, Ru: .04, Rl: -.16, Le: 40, Re: 40, op: .9, lf: .4, rp: 34 },
  hold: { hf: .02, hu: .84, hp: 8, cp: 14, hy: -8, cy: 0, Lf: .44, Lu: 0, Ll: .16, Rf: .44, Ru: .06, Rl: -.16, Le: 40, Re: 40, op: .5 },
  knee: { hf: .2, hu: .95, hy: 10, hp: -16, cp: 24, rf: .4, ru: .52, rl: -.04, rp: 46, ry: 0, lf: .12, lp: 24, Lf: .34, Rf: .34, Lu: .04, Ru: .04, Ll: .12, Rl: -.12, op: .4 },
  turn: { hf: .3, hu: .66, hy: -178, hp: 26, cy: 0, cp: 26, lf: .3, ll: -.12, ly: -180, rf: .32, rl: .16, ry: -180, rp: 0, lp: 0, Lf: .06, Lu: .3, Ll: -.1, Rf: .1, Ru: .3, Rl: .14, lo: 0, op: .2 },
  over: { hf: .14, hu: .72, hy: -178, hp: 56, cy: 0, cp: 54, np: 10, lf: .2, ll: -.14, ly: -180, rf: .22, rl: .18, ry: -180, rp: 0, lp: 0, Lf: -.46, Lu: -.3, Ll: -.12, Rf: -.46, Ru: -.3, Rl: .14, lo: 0, op: .2 },
  turnEnd: { hf: 0, hu: .84, hy: -214, hp: 10, cy: 0, cp: 14, lf: -.2, ll: -.12, ly: -194, rf: .2, rl: .12, ry: -240, rp: 6, Lf: -.3, Lu: -.2, Ll: -.1, Rf: -.2, Ru: -.2, Rl: .1, lo: 0 },
  lift: { hf: .16, hu: .7, hy: 0, hp: 16, cy: 0, cp: 24, lf: .2, ll: .18, ly: 10, rf: .02, rl: -.18, ry: -10, rp: 0, Lf: .34, Lu: -.24, Ll: .16, Rf: .34, Ru: -.24, Rl: -.16, op: .4, lo: .4 },
  arch: { hf: .1, hu: .78, hy: 0, hp: -44, cy: 0, cp: -40, np: -30, lf: .2, ll: .18, ly: 10, rf: .1, rl: -.18, ry: -10, rp: 10, lp: 10, Lf: -.1, Lu: .5, Ll: .16, Rf: -.1, Ru: .5, Rl: -.16, op: .4, lo: 0 },
  bridge: { hf: 0, hu: .5, hy: 0, hp: -88, cy: 0, cp: -34, np: -30, lf: .34, ll: .18, ly: 10, rf: .3, rl: -.18, ry: -10, rp: 30, lp: 30, Lf: -.5, Lu: .1, Ll: .16, Rf: -.5, Ru: .1, Rl: -.16, op: .4, lo: 0 },
  high: { hf: 0, hu: .87, hy: 0, hp: 0, cy: 0, cp: -6, np: 6, lf: .16, ll: .22, ly: 14, rf: -.1, rl: -.22, ry: -20, rp: 0, Lf: .3, Lu: .1, Ll: .22, Rf: .3, Ru: .1, Rl: -.22, Le: 34, Re: 34, op: .8, lo: 0 },
  // Sitting on the thrower's shoulders, legs either side of the head
  sit: { hu: .92, hp: 0, cp: 14, np: 20, hy: 0, cy: 0, Lf: .34, Lu: -.2, Ll: .2, Rf: .34, Ru: -.2, Rl: -.2, Le: 40, Re: 40, lf: .46, lu: .56, ll: .27, rf: .46, ru: .54, rl: -.27, lp: 30, rp: 30, ly: 0, ry: 0, lk: 14, rk: 14, lo: 0, op: .6 },
  drop: { hf: .24, hu: .56, hy: 0, hp: 30, cy: 0, cp: 44, lf: .34, ll: .18, ly: 6, rf: -.16, rl: -.2, ry: -10, rp: 50, Lf: .5, Lu: -.46, Ll: .16, Rf: .5, Ru: -.46, Rl: -.16, op: .8, lo: 0 },
  limp: { hu: .92, hp: 20, cp: 20, np: 24, hy: 0, cy: 0, Lf: .24, Lu: -.3, Ll: .22, Rf: .24, Ru: -.3, Rl: -.22, lf: .12, lu: .06, ll: .12, rf: 0, ru: .1, rl: -.12, lp: 34, rp: 34, ly: 0, ry: 0, lo: 0, op: .6 },
  kick: { hf: .04, hu: .86, hy: -20 },
};
// ---- before and after ----
export const SHOW = {
  calm: { hu: .92, hf: 0, hy: -6, hp: 0, cy: 0, cp: 2, lf: .04, ll: .13, ly: 14, rf: -.02, rl: -.13, ry: -16, rp: 0, Lf: .06, Lu: -.5, Ll: .16, Rf: .06, Ru: -.5, Rl: -.16, Le: 40, Re: 40, Lw: 0, Rw: 0 },
  raise: { op: 0, hu: .93, hy: -10, cy: 6, cp: -8, np: -8, lf: .1, ll: .16, ly: 10, rf: -.06, rl: -.16, ry: -20, rp: 0, Rf: .04, Ru: .66, Rl: -.14, Re: 50, Rw: 0, Lf: .1, Lu: -.34, Ll: .3, Le: 70 },
  flex: { op: 0, hu: .9, hy: 0, cp: -6, cy: 0, lf: .06, ll: .22, ly: 20, rf: 0, rl: -.22, ry: -20, rp: 0, Lf: .02, Lu: .24, Ll: .3, Le: 92, Lw: -80, Rf: .02, Ru: .24, Rl: -.3, Re: 92, Rw: -80 },
  bow: { hu: .92, hy: 0, hp: 26, cy: 0, cp: 20, np: 6, lf: .02, ll: .07, ly: 10, rf: .02, rl: -.07, ry: -10, rp: 0, Lf: .02, Lu: -.52, Ll: .2, Rf: .02, Ru: -.52, Rl: -.2, Le: 30, Re: 30, op: 0, lo: .2 },
  arms: { hu: .92, hy: -14, cy: 4, cp: -6, np: -4, op: 0, lf: .06, ll: .18, ly: 18, rf: -.04, rl: -.18, ry: -24, rp: 0, Lf: .05, Lu: -.4, Ll: .23, Le: 84, Lw: 30, Rf: .05, Ru: -.4, Rl: -.23, Re: 84, Rw: 30 },
  point: { op: 0, hu: .92, hy: -40, cy: -10, cp: 0, lf: .16, ll: .1, rf: -.12, rl: -.12, rp: 0, Lf: .66, Lu: .08, Ll: 0, Le: 40, Lw: 80, Rf: .04, Ru: -.36, Rl: -.2, Re: 60 },
  tie: { op: 0, hu: .92, hy: -10, cy: 0, cp: 0, np: 6, lf: .06, ll: .1, rf: -.04, rl: -.12, ry: -20, rp: 0, Lf: .2, Lu: -.02, Ll: -.02, Rf: .06, Ru: -.5, Rl: -.18, Le: 40 },
  kneel: { op: 0, hu: .5, hy: 0, hp: 6, cp: 14, np: 16, lf: .3, ll: .1, ly: 0, rf: -.2, rl: -.12, rp: 74, ry: 0, Lf: .24, Lu: -.34, Ll: .1, Rf: .1, Ru: -.4, Rl: -.16 },
};
// ---- how each fighter stands ----
export const STANCE = {
  boxer: { Lf: .3, Lu: .1, Ll: .08, Rf: .2, Ru: .13, Rl: -.05, Le: 8, Re: 6, cp: 14, hu: .85 },
  tkd: { hy: -58, cy: 10, hu: .89, lf: .24, ll: .02, ly: -40, rf: -.24, rl: -.04, ry: -76, rp: 20, lp: 8, Lf: .34, Lu: -.14, Ll: .1, Rf: .18, Ru: .02, Rl: -.06, hp: 2, cp: 4 },
  grappler: { hu: .78, hy: -20, cy: 0, hp: 14, cp: 14, lf: .24, ll: .2, ly: 4, rf: -.2, rl: -.24, ry: -34, rp: 6, Lf: .46, Lu: 0, Ll: .16, Le: 36, Lw: 40, Rf: .36, Ru: -.02, Rl: -.2, Re: 36, Rw: 40, op: .9 },
  karate: { hu: .8, hy: -40, cy: 0, lf: .34, ll: .08, rf: -.34, rl: -.12, ry: -50, rp: 4, Lf: .48, Lu: -.02, Ll: .02, Le: 8, Rf: .14, Ru: -.24, Rl: -.12, Rw: -40, cp: 4, hp: 4 },
  aikido: { hu: .85, hy: -30, cy: -4, lf: .22, ll: .07, rf: -.2, rl: -.1, rp: 4, Lf: .46, Lu: -.12, Ll: .02, Rf: .32, Ru: -.24, Rl: -.04, op: 1, Lw: 10, Rw: 10, hp: 2, cp: 2 },
  street: { hu: .84, cp: 14, Lf: .4, Lu: .02, Ll: .1, Rf: .26, Ru: .05, Rl: -.12, op: .15, lk: 4 },
  savate: { hu: .9, hy: -52, cy: 8, hp: -2, cp: 0, lf: .2, ll: .05, ly: -20, rf: -.2, rl: -.06, ry: -70, rp: 4, Lf: .3, Lu: -.3, Ll: .12, Rf: .1, Ru: -.4, Rl: -.16, op: .6, np: -4 },
};
/** Fill a sparse pose from a stance. */
export const from = (stance, o) => make(o, stance);
export const stance = n => make(STANCE[n] || {}, BASE);
