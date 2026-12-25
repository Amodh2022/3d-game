// Browser check: node tests/blackwick.smoke.mjs [outDir] [part]. Parts: poses, ladder, input. Set THREE_DIR to serve three.js from disk.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(import.meta.dirname, '..'), out = process.argv[2] || '.', only = process.argv[3], types = { '.js': 'text/javascript', '.html': 'text/html' };
const server = http.createServer(async (q, r) => { try { let p = path.join(root, q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; r.setHeader('content-type', types[path.extname(p)] || 'text/plain'); r.end(await readFile(p)); } catch { r.statusCode = 404; r.end(); } }).listen(0);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), errors = [];
async function open(opts) {
  const page = await (await browser.newContext(opts)).newPage(); page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && !/ERR_|favicon|404/.test(m.text()) && errors.push(m.text()));
  if (process.env.THREE_DIR) await page.route('**/cdn.jsdelivr.net/npm/three@*/**', async r => r.fulfill({ contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: await readFile(path.join(process.env.THREE_DIR, r.request().url().split(/three@[^/]+\//)[1])) }));
  await page.goto(`http://localhost:${server.address().port}/blackwick/`); await page.waitForFunction(() => globalThis.blackwick, null, { timeout: 60000 }); return page;
}
const snap = (p, n) => p.screenshot({ path: `${out}/${n}.png` });
const check = (n, ok) => { console.log(ok ? 'ok  ' : 'FAIL', n); if (!ok) errors.push(n); };
// Freeze the loop and step by hand so every picture is of an exact frame
const run = (p, fn, arg) => p.evaluate(`(() => { const B = blackwick; B.g.paused = false; const go = (n, f) => { for (let i = 0; i < n; i++) { f && f(i); B.tick(1 / 60); if (B.stopIf && B.stopIf()) break; } }; (${fn})(B, go, ${JSON.stringify(arg)}); B.g.paused = true; B.render(); return { screen: B.g.screen, phase: B.g.phase, hp: B.fight.f.map(f => Math.round(f.hp)), wins: B.fight.f.map(f => f.wins) }; })()`);

if (!only || only === 'poses') {
  const p = await open({ viewport: { width: 640, height: 400 } }); await p.addStyleTag({ content: '#hud{display:none!important}' });
  const shots = [['fists', 'j', 7], ['fists', 'k', 11], ['fists', 'kk', 27], ['fists', 'vk', 13], ['fists', '>k', 17], ['fists', 'vj', 14], ['sword', 'j', 11], ['sword', '>j', 15], ['sword', 'vj', 14], ['sickles', 'j', 10], ['staff', '>j', 15], ['hammer', 'jjj', 85]];
  for (const [i, [w, seq, n]] of shots.entries()) {
    await run(p, `(B, go, [w, seq, n]) => { B.save.weapon = w; B.save.stage = [0,1,2,3,4,5][${i} % 6]; B.begin(false); B.brains = [null, null]; go(100); const f = B.fight.f; f[0].x = -0.62; f[1].x = 0.62; B.g.round = 1; go(20);
      const keys = seq.replace('v','').replace('>',''); go(n, i => { if (i % 12 === 0 && keys[i / 12]) { if (seq.includes('v')) B.pads.down(0, 'd'); if (seq.includes('>')) B.pads.down(0, 'r'); B.pads.down(0, keys[i / 12]); B.pads.up(0, 'd'); B.pads.up(0, 'r'); } }); }`, [w, seq, n]);
    await snap(p, `pose${String(i).padStart(2, '0')}`);
  }
}
if (!only || only === 'ladder') {
  const p = await open({ viewport: { width: 1280, height: 720 } }); await run(p, '(B, go) => go(150)'); await snap(p, 'b-title');
  for (let s = 0; s < 6; s++) {
    await run(p, '(B, go, s) => { B.save.stage = s; B.save.weapons = ["fists","sickles","staff","sword","hammer"].slice(0, Math.min(5, s + 1)); B.save.weapon = B.save.weapons.at(-1); B.prep(); go(70); }', s); await snap(p, `b-prep${s}`);
    await run(p, '(B, go) => { B.begin(false); B.brains = [new B.Brain(0.6, 0.9), new B.Brain(0.6, 0.9)]; go(230); const f = B.fight.f; let n = 0; while (n++ < 900 && !(f.some(q => q.state === "air" || (q.state === "attack" && q.connected && q.move.heavy)) )) go(1); go(5); }'); await snap(p, `b-fight${s}`);
  }
  const r = await run(p, '(B, go) => { B.brains = [new B.Brain(0.95, 1), null]; let n = 0; while (n++ < 9000 && B.g.phase !== "ko") go(1); go(50); }'); console.log(r); await snap(p, 'b-ko');
  const e = await run(p, '(B, go) => { let n = 0; while (n++ < 20000 && B.g.screen === "fight") go(1); go(60); }'); console.log(e); check('a won duel reaches the reward screen', e.screen === 'reward'); await snap(p, 'b-reward');
  await p.evaluate(() => { blackwick.g.paused = false; }); await p.click('#boons button'); check('choosing a gift leads to the next duel', await p.evaluate(() => blackwick.g.screen === 'prep' && blackwick.save.boons.length === 1));
  console.log('ms per tick', await p.evaluate(() => { blackwick.begin(false); const t = performance.now(); for (let i = 0; i < 240; i++) blackwick.tick(1 / 60); return ((performance.now() - t) / 240).toFixed(2); }));
}
if (!only || only === 'input') {
  const p = await open({ viewport: { width: 900, height: 520 } }), f = (i, k) => p.evaluate(([i, k]) => blackwick.fight.f[i][k], [i, k]), wait = (fn, n, pg = p) => pg.waitForFunction(fn, null, { timeout: 9000, polling: 30 }).then(() => check(n, true), () => check(n, false));
  await p.click('#go'); await p.click('#fight1'); await p.evaluate(() => { blackwick.brains = [null, null]; }); await p.waitForFunction(() => blackwick.g.phase === 'live', null, { timeout: 30000 }); await p.click('#mute');
  await p.keyboard.press('KeyJ'); await wait(() => blackwick.fight.f[0].move?.name === 'jab', 'J strikes'); await p.keyboard.press('Space'); await wait(() => Math.abs(blackwick.fight.angle) > 0.05, 'Space sidesteps, after Mute was clicked');
  const x = await f(0, 'x'); await p.keyboard.down('KeyD'); await p.waitForTimeout(700); await p.keyboard.up('KeyD'); check('D walks forward', await f(0, 'x') > x);
  await p.keyboard.press('Escape'); check('Escape pauses', await p.isVisible('#pausebox')); await snap(p, 'b-pause'); await p.click('#quit'); await p.waitForTimeout(200);
  await p.click('#versus'); await p.waitForFunction(() => blackwick.g.phase === 'live', null, { timeout: 30000 }); await p.keyboard.press('Period'); await wait(() => blackwick.fight.f[1].move?.name === 'kick', 'Player two kicks with period');
  const m = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); await m.waitForTimeout(800); await snap(m, 'b-phone0'); await m.tap('#go'); await m.waitForTimeout(500); await snap(m, 'b-phone1'); await m.tap('#fight1'); await m.evaluate(() => { blackwick.brains = [null, null]; }); await m.waitForFunction(() => blackwick.g.phase === 'live', null, { timeout: 30000 }); await m.waitForTimeout(400); await snap(m, 'b-phone2'); await m.tap('[data-k=k]'); await wait(() => blackwick.fight.f[0].move?.name === 'kick', 'Touch kick', m);
  const l = await open({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }); await l.tap('#go'); await l.waitForTimeout(400); await snap(l, 'b-land1'); await l.tap('#fight1'); await l.waitForTimeout(2500); await snap(l, 'b-land2');
}
await browser.close(); server.close(); console.log(errors.length ? 'ERRORS\n' + [...new Set(errors)].slice(0, 8).join('\n') : 'no page errors'); process.exit(errors.length ? 1 : 0);
