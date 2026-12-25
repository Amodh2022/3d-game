// Each pad turns held keys and touches into the { l r u d j k s z } state the simulation reads.
// Presses are remembered until the simulation takes them, so none are lost between steps.
const ONE = { KeyA: 'l', KeyD: 'r', KeyW: 'u', KeyS: 'd', KeyJ: 'j', KeyK: 'k', KeyL: 's', Space: 'z' };
const TWO = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd', Comma: 'j', Period: 'k', Slash: 's', ShiftRight: 'z', Numpad1: 'j', Numpad2: 'k', Numpad3: 's', Numpad0: 'z' };

export class Pads {
  constructor() {
    this.pads = [0, 1].map(() => ({ held: new Set(), hit: new Set() })); this.two = false; this.on = false;
    const find = c => ONE[c] ? [0, ONE[c]] : TWO[c] ? [this.two ? 1 : 0, TWO[c]] : null;
    addEventListener('keydown', e => { const m = find(e.code); if (!m || !this.on || e.ctrlKey || e.metaKey) return; e.preventDefault(); if (!e.repeat) this.down(...m); });
    addEventListener('keyup', e => { const k = ONE[e.code] || TWO[e.code]; if (k) for (const i of [0, 1]) this.pads[i].held.delete(k); });
    addEventListener('blur', () => this.clear());
  }
  down(i, k) { this.pads[i].held.add(k); this.pads[i].hit.add(k); }
  up(i, k) { this.pads[i].held.delete(k); }
  clear() { for (const p of this.pads) { p.held.clear(); p.hit.clear(); } }
  take(i) {
    const { held, hit } = this.pads[i], o = {};
    for (const k of 'lrd') o[k] = held.has(k) || hit.has(k) ? 1 : 0; for (const k of 'ujksz') o[k] = hit.has(k) ? 1 : 0;
    hit.clear(); return o;
  }
  touch(stick, knob, buttons) {
    let id = null; const dirs = new Set();
    const move = e => {
      const r = stick.getBoundingClientRect(), x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = (e.clientY - r.top - r.height / 2) / (r.height / 2), n = new Set();
      if (x > 0.3) n.add('r'); if (x < -0.3) n.add('l'); if (y < -0.5) n.add('u'); if (y > 0.45) n.add('d');
      for (const k of n) if (!dirs.has(k)) { this.down(0, k); dirs.add(k); } for (const k of [...dirs]) if (!n.has(k)) { this.up(0, k); dirs.delete(k); }
      const l = Math.max(1, Math.hypot(x, y)); knob.style.transform = `translate(${x / l * 34}px, ${y / l * 34}px)`;
    };
    const end = e => { if (e.pointerId !== id) return; id = null; for (const k of dirs) this.up(0, k); dirs.clear(); knob.style.transform = ''; };
    stick.addEventListener('pointerdown', e => { e.preventDefault(); if (id !== null) return; id = e.pointerId; try { stick.setPointerCapture(id); } catch { /* synthetic */ } move(e); });
    stick.addEventListener('pointermove', e => { if (e.pointerId === id) move(e); }); stick.addEventListener('pointerup', end); stick.addEventListener('pointercancel', end);
    for (const b of buttons) { const k = b.dataset.k; b.addEventListener('pointerdown', e => { e.preventDefault(); this.down(0, k); b.classList.add('on'); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, () => { this.up(0, k); b.classList.remove('on'); }); }
  }
}
