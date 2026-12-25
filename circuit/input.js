// Keyboard, touch and gamepads, all turned into { x, y, b } for the simulation. Presses are kept until a step reads them.
export const LP = 1, RP = 2, LK = 4, RK = 8, IGN = 16, THR = 32, ART = 64;
const MOVE1 = { KeyA: 'l', KeyD: 'r', KeyW: 'u', KeyS: 'd' }, MOVE2 = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd' };
const SOLO = { KeyU: LP, KeyI: RP, KeyJ: LK, KeyK: RK, KeyO: IGN, KeyL: THR, KeyP: ART }, DUO1 = { KeyT: LP, KeyY: RP, KeyG: LK, KeyH: RK, KeyR: IGN, KeyB: THR, KeyF: ART }, DUO2 = { KeyI: LP, KeyO: RP, KeyK: LK, KeyL: RK, KeyU: IGN, KeyM: THR, KeyJ: ART, Numpad4: LP, Numpad5: RP, Numpad1: LK, Numpad2: RK, Numpad6: IGN, Numpad3: THR, Numpad0: ART };
export const KEYS = { solo: { [LP]: 'U', [RP]: 'I', [LK]: 'J', [RK]: 'K', [IGN]: 'O', [THR]: 'L', [ART]: 'P' }, one: { [LP]: 'T', [RP]: 'Y', [LK]: 'G', [RK]: 'H', [IGN]: 'R', [THR]: 'B', [ART]: 'F' }, two: { [LP]: 'I', [RP]: 'O', [LK]: 'K', [RK]: 'L', [IGN]: 'U', [THR]: 'M', [ART]: 'J' } };
const PADMAP = { 2: LP, 3: RP, 0: LK, 1: RK, 4: THR, 5: IGN, 6: ART, 7: ART };
export class Pads {
  constructor() {
    this.p = [0, 1].map(() => ({ held: new Set(), hit: new Set(), b: 0, down: new Set(), pad: { x: 0, y: 0 }, old: [] })); this.two = false; this.on = false; this.onNav = null; this.touching = false;
    const find = c => MOVE1[c] ? [0, MOVE1[c]] : MOVE2[c] ? [this.two ? 1 : 0, MOVE2[c]] : this.two ? DUO1[c] ? [0, DUO1[c]] : DUO2[c] ? [1, DUO2[c]] : null : SOLO[c] ? [0, SOLO[c]] : null;
    addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey) return; const m = find(e.code); if (!m || !this.on) return; e.preventDefault(); if (!e.repeat) this.press(...m); }); addEventListener('keyup', e => { for (const [q, i] of [[MOVE1, [0]], [MOVE2, [0, 1]]]) if (q[e.code]) for (const k of i) this.p[k].held.delete(q[e.code]); }); addEventListener('blur', () => this.clear());
  }
  press(i, k) { if (typeof k === 'number') { this.p[i].b |= k; this.p[i].down.add(k); } else { this.p[i].held.add(k); this.p[i].hit.add(k); } }
  release(i, k) { this.p[i].held.delete(k); }
  clear() { for (const p of this.p) { p.held.clear(); p.hit.clear(); p.b = 0; } }
  take(i) { const p = this.p[i], h = k => p.held.has(k) || p.hit.has(k) ? 1 : 0, o = { x: h('r') - h('l') || p.pad.x, y: h('u') - h('d') || p.pad.y, b: p.b }; p.hit.clear(); p.b = 0; return o; }
  /** Gamepads: call once a frame. Returns menu actions pressed by any pad. */
  poll() {
    const nav = []; let gs = []; try { gs = [...navigator.getGamepads()].filter(Boolean); } catch { return nav; } for (const p of this.p) p.pad = { x: 0, y: 0 };
    gs.slice(0, 2).forEach((g, n) => { const i = this.two ? (gs.length > 1 ? n : 1) : 0, p = this.p[i], q = this.p[n], ax = g.axes, B = k => g.buttons[k]?.pressed, x = (B(15) || ax[0] > .45 ? 1 : 0) - (B(14) || ax[0] < -.45 ? 1 : 0), y = (B(12) || ax[1] < -.5 ? 1 : 0) - (B(13) || ax[1] > .5 ? 1 : 0), now = g.buttons.map(b => b.pressed); if (x || y) p.pad = { x, y }; const was = q.old; for (const k in PADMAP) if (now[k] && !was[k] && this.on) p.b |= PADMAP[k];
      const d = [x, y].join(); if (d !== q.dir) { if (x) nav.push(x > 0 ? 'right' : 'left'); if (y) nav.push(y > 0 ? 'up' : 'down'); } q.dir = d; if (now[0] && !was[0]) nav.push('ok'); if (now[1] && !was[1]) nav.push('back'); if (now[9] && !was[9]) nav.push('start'); q.old = now; }); return nav;
  }
  touch(stick, knob, buttons) {
    let id = null; const dirs = new Set(); const move = e => { const r = stick.getBoundingClientRect(), x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = (e.clientY - r.top - r.height / 2) / (r.height / 2), n = new Set(); if (x > .3) n.add('r'); if (x < -.3) n.add('l'); if (y < -.45) n.add('u'); if (y > .42) n.add('d'); for (const k of n) if (!dirs.has(k)) { this.press(0, k); dirs.add(k); } for (const k of [...dirs]) if (!n.has(k)) { this.release(0, k); dirs.delete(k); } const l = Math.max(1, Math.hypot(x, y)); knob.style.transform = `translate(${x / l * 36}px, ${y / l * 36}px)`; };
    const end = e => { if (e.pointerId !== id) return; id = null; for (const k of dirs) this.release(0, k); dirs.clear(); knob.style.transform = ''; }; stick.addEventListener('pointerdown', e => { e.preventDefault(); if (id !== null) return; id = e.pointerId; try { stick.setPointerCapture(id); } catch { /* synthetic */ } move(e); }); stick.addEventListener('pointermove', e => { if (e.pointerId === id) move(e); }); stick.addEventListener('pointerup', end); stick.addEventListener('pointercancel', end);
    for (const b of buttons) { const k = +b.dataset.b; b.addEventListener('pointerdown', e => { e.preventDefault(); if (this.on) this.press(0, k); b.classList.add('on'); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, () => b.classList.remove('on')); }
  }
}
