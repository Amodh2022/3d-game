import * as THREE from './three.js';
import { Fight, Fighter, NO_INPUT, J, ROUND } from './fight.js';
import { WEAPONS } from './moves.js';
import { Brain } from './ai.js';
import { FOES, BOONS } from './roster.js';
import { Body, LIGHT } from './body.js';
import { Arena, ARENAS } from './arena.js';
import { Fx } from './fx.js';
import { Sound } from './audio.js';
import { Pads } from './input.js';

const $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(34, 1, 0.1, 500);
const arena = new Arena(scene), fx = new Fx(scene), sound = new Sound(), pads = new Pads();
pads.touch($('stick'), $('knob'), [...document.querySelectorAll('#keys button')]);

const HERO = 0xffb52e, ROUNDS = 2;
let fight, bodies = [], brains = [null, null], accents = [];
const g = { screen: 'title', phase: 'demo', t: 0, pt: 0, acc: 0, slow: 1, slowT: 0, shake: 0, flash: 0, paused: false, two: false, round: 1, clash: 0, zoom: 0, result: null };

/* ---------- progress ---------- */
const FRESH = () => ({ stage: 0, loop: 0, boons: [], weapons: ['fists'], weapon: 'fists' });
let save = FRESH();
try { const s = JSON.parse(localStorage.getItem('blackwick.save')); if (s && Array.isArray(s.boons) && s.stage < FOES.length && s.weapons?.every(w => WEAPONS[w])) save = { ...save, ...s }; } catch { /* no storage */ }
const store = () => { try { localStorage.setItem('blackwick.save', JSON.stringify(save)); } catch { /* no storage */ } };
function hero() { const s = { hp: 100, power: 1, haste: 1, meterGain: 1, leech: 0, parry: 7, weapon: save.weapon, look: { band: 1, sash: 1 }, name: 'You' }; for (const id of save.boons) BOONS.find(b => b.id === id)?.apply(s); return s; }
function foe(i) { const f = { ...FOES[i] }; f.hp = Math.round(f.hp * (1 + save.loop * 0.2)); f.skill = Math.min(0.95, f.skill + save.loop * 0.14); f.agg = Math.min(0.95, f.agg + save.loop * 0.1); f.power *= 1 + save.loop * 0.1; return f; }

/* ---------- staging ---------- */
function stage(a, b, brainA, brainB, place) {
  bodies.forEach(x => x.dispose()); arena.load(place);
  accents = [HERO, b.accent ?? ARENAS[place].foe]; fight = new Fight(new Fighter(a), new Fighter(b)); brains = [brainA, brainB];
  bodies = fight.f.map((f, i) => new Body(scene, f, accents[i])); g.acc = 0; shown = {};
  document.documentElement.style.setProperty('--foe', '#' + new THREE.Color(accents[1]).getHexString());
}
function show(screen) {
  g.screen = screen; document.body.dataset.screen = screen; pads.on = screen === 'fight'; pads.clear(); $('callL').textContent = $('callR').textContent = ''; $('big').className = '';
  const b = document.querySelector(`#${screen} .main`); if (b) setTimeout(() => b.focus({ preventScroll: true }), 60);
}
function title() {
  const i = save.stage || 3; stage({ ...hero(), weapon: 'sword', hp: 9999 }, { ...FOES[i], hp: 9999 }, new Brain(0.7, 0.9), new Brain(0.7, 0.9), save.stage ? FOES[save.stage].arena : 'gate');
  g.phase = 'demo'; const going = save.stage || save.loop; $('go').textContent = going ? `Continue, duel ${save.stage + 1}` : 'Begin the climb'; $('fresh').hidden = !going; show('title');
}
function prep() {
  const f = foe(save.stage); stage(hero(), f, null, null, f.arena); fight.f[0].x = -1.1; fight.f[1].x = 1.1; g.phase = 'pose'; g.two = pads.two = false;
  $('duelno').textContent = `Duel ${save.stage + 1} of ${FOES.length}, ${ARENAS[f.arena].place}`; $('foename').textContent = f.name; $('foeline').textContent = f.line;
  $('foearm').textContent = `Carries: ${WEAPONS[f.weapon].name.toLowerCase()}`;
  $('weapons').replaceChildren(...save.weapons.map(w => { const b = document.createElement('button'); b.className = 'pick'; b.setAttribute('aria-pressed', w === save.weapon); const n = document.createElement('b'), s = document.createElement('span'); n.textContent = WEAPONS[w].name; s.textContent = WEAPONS[w].note; b.append(n, s); b.onclick = () => { save.weapon = w; store(); sound.fx('ui'); prep(); }; return b; }));
  show('prep');
}
function begin(two) {
  sound.start(); sound.playing = true; g.two = pads.two = !!two; g.round = 1; g.result = null;
  if (two) { const arms = ['sword', 'staff', 'sickles', 'hammer', 'fists'], w = arms[Math.floor(Math.random() * 5)], places = Object.keys(ARENAS); stage({ ...hero(), hp: 100, power: 1, haste: 1, meterGain: 1, leech: 0, parry: 7, weapon: w, name: 'Player 1' }, { hp: 100, weapon: w, name: 'Player 2', look: { topknot: 1, sash: 2 } }, null, null, places[Math.floor(Math.random() * 6)]); }
  else { const f = foe(save.stage); stage(hero(), f, null, new Brain(f.skill, f.agg), f.arena); }
  $('nameL').textContent = fight.f[0].name; $('nameR').textContent = fight.f[1].name; show('fight'); intro();
}
function intro() {
  fight.place(); bodies.forEach(b => b.settle()); g.phase = 'intro'; g.pt = 0; g.slow = 1; g.slowT = 0; g.told = 0;
  const last = fight.f[0].wins === ROUNDS - 1 && fight.f[1].wins === ROUNDS - 1; big(last ? 'Last round' : `Round ${g.round}`); sound.fx('gong');
}
function big(text, cls = '') { const e = $('big'); e.textContent = text; e.className = ''; void e.offsetWidth; e.className = 'show ' + cls; }
function call(i, text, hot) { const e = $(i ? 'callR' : 'callL'); e.textContent = text; e.className = 'call'; void e.offsetWidth; e.className = 'call show' + (hot ? ' hot' : ''); }

function roundOver() {
  const [a, b] = fight.f;
  if (a.wins < ROUNDS && b.wins < ROUNDS || a.wins === b.wins) { g.round++; intro(); return; }
  const won = a.wins > b.wins; sound.playing = false;
  if (g.two) { $('endhead').textContent = `${won ? 'Player 1' : 'Player 2'} wins`; $('endtext').textContent = 'New weapons and a new arena are drawn for every match.'; $('again').textContent = 'Rematch'; $('again').onclick = () => begin(true); show('end'); return; }
  if (!won) { $('endhead').textContent = 'Snuffed out'; $('endtext').textContent = `${b.name} still stands. ${TIPS[b.weapon]}`; $('again').textContent = 'Try again'; $('again').onclick = prep; show('end'); return; }
  sound.fx('win'); const beat = FOES[save.stage], isNew = !save.weapons.includes(beat.weapon); if (isNew) save.weapons.push(beat.weapon);
  const left = save.stage === FOES.length - 1; save.stage++; if (left) { save.stage = 0; save.loop++; } store();
  $('wonhead').textContent = left ? 'The light holds' : `${beat.name} falls`;
  $('wontext').textContent = (left ? 'You put out the one who puts out candles. The road starts again, and everyone on it has been practising. ' : isNew ? `You take the ${WEAPONS[beat.weapon].name.toLowerCase()}. ` : '') + 'Choose one gift.';
  const pool = BOONS.slice().sort(() => Math.random() - 0.5).slice(0, 3);
  $('boons').replaceChildren(...pool.map(o => { const e = document.createElement('button'); e.className = 'pick'; const n = document.createElement('b'), s = document.createElement('span'); n.textContent = o.name; s.textContent = o.text; e.append(n, s); e.onclick = () => { save.boons.push(o.id); store(); sound.fx('ui'); prep(); }; return e; }));
  show('reward');
}
const TIPS = { fists: 'Hold back to guard, then hit while they recover.', sickles: 'Her combos end. Guard all three hits, then answer.', staff: 'Sidestep the thrust and he cannot reach you.', sword: 'Tap back just before a slash lands to parry it.', hammer: 'Do not guard the hammer for long. Step around it.' };

/* ---------- what the fight tells us ---------- */
const P = new THREE.Vector3(), D = new THREE.Vector3(), W = new THREE.Vector3(), W2 = new THREE.Vector3();
const spot = (x, y, z = 0.12) => { const c = Math.cos(fight.angle), s = Math.sin(fight.angle); return P.set(fight.cx + x * c - z * s, y, fight.cz + x * s + z * c); };
function react(e) {
  const i = fight.f.indexOf(e.who), live = g.screen === 'fight', fxs = n => live && sound.fx(n), jolt = v => { if (!calm) g.shake = Math.max(g.shake, v); };
  switch (e.type) {
    case 'swing': fxs(e.move.hit === 'w' ? 'blade' : 'swing'); break;
    case 'hit': {
      const t = fight.f.indexOf(e.target), p = spot(e.x, e.y).clone(), col = accents[i], dir = D.set(Math.cos(fight.angle) * e.who.face, 0.25, Math.sin(fight.angle) * e.who.face).clone(), blade = e.move.hit === 'w' && e.who.weapon !== 'staff';
      if (e.parry) { fx.burst(p, 2.4, 0xffffff, 0, 0.3); fx.burst(p, 2.6, accents[t], 1, 0.4); fx.spray(p, 26, 0xffffff, dir.negate(), 6, 0.02); fxs('parry'); g.slow = 0.35; g.slowT = 0.35; g.flash = 0.8; if (live) call(t, 'Parry', true); break; }
      if (e.blocked) { fx.burst(p, 0.8, 0xffffff, 0, 0.13); fx.spray(p, 8, 0xfff1d6, dir, 3.5, 0.014, 0.3); fxs(e.broken ? 'break' : blade ? 'clang' : 'block'); if (e.broken) { fx.burst(p, 2.2, col, 1, 0.4); jolt(0.6); if (live) call(i, 'Guard broken', true); } break; }
      const big = e.heavy || e.ko; fx.burst(p, big ? 2.3 : 1.25, col, 0, big ? 0.26 : 0.17); if (big) fx.burst(p, 2.6, 0xffffff, 1, 0.34);
      fx.spray(p, big ? 26 : 12, col, dir, big ? 7 : 5, big ? 0.026 : 0.019); fx.spray(p, big ? 16 : 7, 0x0b0810, dir, 4, 0.03, 0.7, 11);
      fxs(big ? 'heavy' : blade ? 'cut' : 'light'); if (blade && big) fxs('cut'); jolt(big ? 0.75 : 0.28); g.flash = Math.max(g.flash, big ? 0.7 : 0.3); if (!calm && big) g.zoom = 1;
      if (live) { if (e.who.combo > 1) call(i, `${e.who.combo} hits`, e.who.combo > 3); else if (e.crit) call(i, 'Head hit', true); else if (e.counter) call(i, 'Counter'); }
      break;
    }
    case 'dodge': fxs('step'); if (live && e.who.state === 'step') call(i, 'Sidestep', true); break;
    case 'step': case 'dash': fxs('step'); fx.spray(spot(e.who.x, 0.04).clone(), 7, arena.a.fog, D.set(0, 0.3, 0), 1.6, 0.035, 0.4, 2); break;
    case 'jump': fxs('jump'); break;
    case 'thud': fxs('thud'); jolt(0.35); fx.spray(spot(e.x, 0.05).clone(), 18, arena.a.fog, D.set(0, 0.5, 0), 2.6, 0.045, 0.6, 3); break;
    case 'land': fx.spray(spot(e.x, 0.04).clone(), 6, arena.a.fog, D.set(0, 0.3, 0), 1.6, 0.03, 0.35, 2); break;
    case 'wall': fxs('heavy'); jolt(0.8); fx.burst(spot(e.x, e.y).clone(), 2.4, 0xffffff, 1, 0.35); if (live) call(1 - i, 'Ring edge', true); break;
    case 'charge': fxs('charge'); g.slow = 0.55; g.slowT = 0.25; fx.burst(spot(e.who.x, 1).clone(), 3, accents[i], 1, 0.5); if (!calm) g.zoom = 1; break;
    case 'vanish': fxs('vanish'); fx.spray(spot(e.who.x, 0.9).clone(), 40, 0x0b0810, D.set(0, 0.2, 0), 3.4, 0.07, 0.6, -1); break;
    case 'flame': fxs('flame'); fx.burst(spot(e.who.x, 1.1).clone(), 3.2, accents[i], 1, 0.6); fx.spray(spot(e.who.x, 0.7).clone(), 30, accents[i], D.set(0, 1, 0), 3, 0.03, 0.8, -2); if (live) call(i, 'Last flame', true); break;
    case 'over': if (!live) break; g.phase = 'ko'; g.pt = 0; fxs('ko'); if (e.ko) { g.slow = 0.2; g.slowT = 1.5; } big(!e.winner ? 'Draw' : e.ko ? 'Snuffed' : 'Time', 'ko'); break;
  }
}

/* ---------- HUD ---------- */
let shown = {};
const set = (k, v, fn) => { if (shown[k] !== v) { shown[k] = v; fn(v); } };
function hud() {
  fight.f.forEach((f, i) => { const s = 'LR'[i];
    set('h' + s, Math.round(f.hp / f.maxHp * 500) / 500, v => $('hp' + s).style.setProperty('--v', v)); set('m' + s, Math.round(f.meter), v => $('mt' + s).style.setProperty('--v', v / 100));
    set('r' + s, f.meter >= 100, v => $('mt' + s).classList.toggle('full', v)); set('f' + s, f.flame && f.hp > 0, v => $('hp' + s).classList.toggle('low', v));
    set('w' + s, f.wins, v => [...$('win' + s).children].forEach((c, k) => c.classList.toggle('lit', k < v))); });
  set('t', Math.ceil(fight.time), v => { $('time').textContent = v; $('time').classList.toggle('hurry', v <= 10); });
  set('s', fight.f[0].meter >= 100, v => $('shadowkey').classList.toggle('full', v));
}

/* ---------- camera ---------- */
const eye = new THREE.Vector3(0, 1.2, 7), look = new THREE.Vector3(0, 1, 0), wantE = new THREE.Vector3(), wantL = new THREE.Vector3(); let cut = true;
function film(dt) {
  const [a, b] = fight.f, tall = innerWidth < innerHeight, sep = Math.abs(a.x - b.x), mid = (a.x + b.x) / 2, tan = Math.tan(camera.fov * Math.PI / 360);
  let d = Math.max(1.42 / tan, (sep / 2 + 0.95) / (tan * camera.aspect)), ang = fight.angle, y = 1.02, ly = 1.02 + Math.max(a.y, b.y) * 0.22, m = mid, off = 0; d = Math.min(d, 15);
  if (g.phase === 'intro') { const u = 1 - Math.min(1, g.pt / 1.5); if (!calm) { ang += u * u * 0.9; d *= 1 - 0.25 * u; y += u * 0.5; } }
  if (g.phase === 'ko' && !calm) { const u = Math.min(1, g.pt / 1.1), l = fight.winner === a ? b : a; ang += 0.55 * u * (g.round % 2 ? 1 : -1); d *= 1 - 0.36 * u; m = mid + (l.x - mid) * 0.35 * u; ly -= 0.16 * u; y -= 0.45 * u; }
  if (g.phase === 'done') { const w = fight.winner; if (w) { m = w.x; ang += 0.4 * w.face; d = 1.2 / tan * (tall ? 1.7 : 1); y = 0.75; ly = 1.12; } if (!tall) off = -0.75; }
  if (g.phase === 'demo') { ang += 0.35 * Math.sin(g.t * 0.13); d = Math.max(d, 4.4); if (!tall) { off = -1.35; d *= 1.12; } y = 0.8; }
  if (g.phase === 'pose') { m = tall ? 0.2 : b.x; ang += 0.38; d = tall ? 9 : 4.6; y = 0.7; ly = 1.05; if (!tall) off = -1.05; }
  if (tall) ly -= g.screen === 'fight' ? 0.5 : 1.5;
  g.zoom = Math.max(0, g.zoom - dt * 4); d *= 1 - 0.07 * g.zoom;
  const c = Math.cos(fight.angle), s = Math.sin(fight.angle), cx = fight.cx + m * c, cz = fight.cz + m * s, ca = Math.cos(ang), sa = Math.sin(ang);
  wantL.set(cx + ca * off, ly, cz + sa * off); wantE.set(cx + ca * off - sa * d, y, cz + sa * off + ca * d);
  const k = cut ? 1 : 1 - Math.exp(-dt * (g.phase === 'live' ? 7 : 5)); cut = false; eye.lerp(wantE, k); look.lerp(wantL, k);
  camera.position.copy(eye); g.shake = Math.max(0, g.shake - dt * 3.2); if (g.shake) { const q = g.shake * g.shake * 0.13; camera.position.x += (Math.random() - 0.5) * q; camera.position.y += (Math.random() - 0.5) * q; }
  camera.position.y = Math.max(0.2, camera.position.y); camera.lookAt(look);
}

/* ---------- loop ---------- */
const SEG = { hf: ['elF', 'haF'], hb: ['elB', 'haB'], ff: ['knF', 'ftF'], fb: ['knB', 'ftB'], w: ['haF', 'tipF'], all: ['haF', 'tipF'] };
function simulate() {
  const [a, b] = fight.f, free = g.phase === 'live' || g.phase === 'demo';
  const ia = !free ? NO_INPUT() : brains[0] ? brains[0].think(a, b) : pads.take(0), ib = !free ? NO_INPUT() : brains[1] ? brains[1].think(b, a) : g.two ? pads.take(1) : NO_INPUT();
  for (const e of fight.step(ia, ib)) react(e);
  if (g.phase === 'demo') { fight.time = ROUND; for (const f of fight.f) { f.hp = f.maxHp; f.meter = Math.min(100, f.meter + 0.1); } }
  fight.f.forEach((f, i) => { const m = f.move; if (m && f.frame > m.on[0] - 4 && f.frame < m.on[1] + 3) { let [p, q] = SEG[m.hit]; if (m.hit === 'all' && !f.arm.len) p = 'shF', q = 'haF'; bodies[i].trail.push(bodies[i].world(fight, J[p], W), bodies[i].world(fight, J[q], W2)); } });
}
function tick(dt) {
  g.t += dt; g.pt += dt;
  if (g.slowT > 0) { g.slowT -= dt; if (g.slowT <= 0) g.slow = 1; }
  let ts = g.slow; const [a, b] = fight.f;
  // When both are nearly out and swing at once, hold the moment
  if (g.phase === 'live' && !calm) { const near = a.flame && b.flame && a.state === 'attack' && b.state === 'attack' && Math.abs(a.x - b.x) < 1.9; g.clash += ((near ? 1 : 0) - g.clash) * Math.min(1, dt * 10); ts *= 1 - 0.65 * g.clash; }
  if (g.phase === 'demo') ts *= 0.8;
  if (g.phase === 'intro') { if (g.pt > 1.15 && !g.told) { g.told = 1; big('Fight', 'go'); } if (g.pt > 1.5) { g.phase = 'live'; pads.clear(); } }
  if (g.phase === 'ko' && g.pt > 2.1) { fight.celebrate(); g.phase = 'done'; g.pt = 0; }
  if (g.phase === 'done' && g.screen === 'fight' && g.pt > 1.7) roundOver();
  g.acc += dt * ts * 60; let n = 0; while (g.acc >= 1 && n++ < 5) { simulate(); g.acc -= 1; } if (n > 5) g.acc = 0;
  g.flash = Math.max(0, g.flash - dt * 4); LIGHT.boost.value = 1 + g.flash * 1.4;
  bodies.forEach((x, i) => { const f = fight.f[i], sm = f.move?.shadow && f.frame > 20 && f.frame < 33; x.show(!sm && !(i === 0 && g.phase === 'pose' && innerWidth >= innerHeight)); if (sm) fx.spray(x.world(fight, J.chest, W).clone(), 5, Math.random() < 0.4 ? accents[i] : 0x0b0810, D.set(0, 0, 0), 1.4, 0.075, 0.5, -0.5); if (f.flame && f.hp > 0 && Math.random() < dt * 26) fx.spray(x.world(fight, J.chest, W).clone(), 1, accents[i], D.set(0, 1, 0), 1.1, 0.02, 0.7, -2.5); x.update(fight, Math.min(1, g.acc), dt * Math.max(0.3, ts), g.t); });
  fx.update(dt * Math.max(0.35, ts), camera); film(dt); arena.update(g.t, camera.position, look); if (g.screen === 'fight') hud();
  sound.heat = g.phase === 'live' ? 0.3 + 0.7 * (1 - Math.min(a.hp / a.maxHp, b.hp / b.maxHp)) : 0.2;
}
let last = 0, slow = 0, ratio = Math.min(devicePixelRatio || 1, 2);
function loop(now) {
  requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now; if (g.paused) return;
  tick(Math.min(0.05, Math.max(0.001, raw))); renderer.render(scene, camera);
  slow = raw > 0.023 && raw < 0.2 ? slow + 1 : Math.max(0, slow - 1); if (slow > 50 && ratio > 0.75) { ratio = Math.max(0.75, ratio * 0.8); slow = 0; size(); }
}
function size() { renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.fov = innerWidth < innerHeight ? 42 : 34; camera.updateProjectionMatrix(); }
addEventListener('resize', size); size();

function pause(p) { if (p && g.screen !== 'fight') return; g.paused = p; $('pausebox').hidden = !p; sound.pause(p); pads.clear(); pads.on = !p && g.screen === 'fight'; if (p) $('resume').focus(); }
$('go').onclick = () => { sound.start(); sound.fx('ui'); prep(); };
let sure = 0; $('fresh').onclick = e => { if (!sure) { sure = 1; e.currentTarget.textContent = 'Erase progress?'; return; } sure = 0; e.currentTarget.textContent = 'Start over'; save = FRESH(); store(); prep(); };
$('versus').onclick = () => begin(true); $('fight1').onclick = () => begin(false); $('home').onclick = $('home2').onclick = title;
$('resume').onclick = () => pause(false); $('quit').onclick = () => { pause(false); sound.playing = false; title(); }; $('pause').onclick = e => { e.currentTarget.blur(); pause(true); };
$('mute').onclick = e => { sound.mute(!sound.muted); e.currentTarget.setAttribute('aria-pressed', sound.muted); e.currentTarget.blur(); };
addEventListener('keydown', e => { if (e.code === 'Escape' || e.code === 'KeyP') pause(!g.paused); if (e.code === 'KeyM') $('mute').click(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });

title(); $('go').disabled = false; requestAnimationFrame(loop);
globalThis.blackwick = { g, pads, begin, prep, title, tick, simulate, get fight() { return fight; }, get save() { return save; }, set brains(b) { brains = b; }, Brain, render: () => renderer.render(scene, camera) };
