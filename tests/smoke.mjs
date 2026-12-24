// Browser smoke test: node tests/smoke.mjs [outDir] [tour|input]. Needs Playwright; set THREE_DIR to serve three.js from disk.
// A simple bot plays the real game, stepping the simulation directly, and screenshots each stage.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(import.meta.dirname, '..'), out = process.argv[2] || '.', types = { '.js': 'text/javascript', '.html': 'text/html' };
const server = http.createServer(async (q, r) => {
  try { const p = path.join(root, q.url === '/' ? 'index.html' : q.url.split('?')[0]); r.setHeader('content-type', types[path.extname(p)] || 'text/plain'); r.end(await readFile(p)); } catch { r.statusCode = 404; r.end(); }
}).listen(0);
const url = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const errors = [];
async function open(opts) {
  const page = await (await browser.newContext(opts)).newPage();
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && !/ERR_|favicon|404/.test(m.text()) && errors.push(m.text()));
  if (process.env.THREE_DIR) await page.route('**/cdn.jsdelivr.net/npm/three@*/**', async r => r.fulfill({ contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: await readFile(path.join(process.env.THREE_DIR, r.request().url().split(/three@[^/]+\//)[1])) }));
  await page.goto(url); await page.waitForFunction(() => globalThis.longback, null, { timeout: 60000 }); return page;
}
const shot = async (n, p) => { await p.waitForTimeout(700); await p.screenshot({ path: `${out}/${n}.png` }); };
const only = process.argv[3];

if (only !== 'input') {
const page = await open({ viewport: { width: 1280, height: 720 } });
await shot('menu', page);

// The bot looks ahead, steers for the clearest angle, jumps brambles and dodges fire.
await page.evaluate(() => {
  const { g, input } = longback, wrap = a => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
  globalThis.bot = () => {
    input.keys.clear();
    if (g.state === 'leap') { if (g.st > 1.73) input.act = true; return; }
    if (g.state !== 'run') return;
    const look = g.speed || 50, R = Math.max(3, longback.dragon.R[Math.floor(g.s / 4)]);
    let bestA = g.a, bestC = 1e9;
    for (let i = -30; i <= 30; i++) {
      const a = g.a + i * Math.PI / 30; let cost = Math.abs(i) * 0.12;
      for (const o of [...g.course.fins, ...g.course.crystals]) {
        const d = o.s - g.s; if (o.done || d < -1 || d > look * 1.3) continue;
        const gap = Math.abs(wrap(o.a - a)) * R; if (gap < 2.4) cost += (2.6 - gap) * 60 / (1 + d / 14);
      }
      if (g.lane && Math.abs(wrap(g.lane.a - a)) * R < g.lane.w / 2 + 1) cost += 60;
      if (cost < bestC) { bestC = cost; bestA = a; }
    }
    const d = wrap(bestA - g.a); if (Math.abs(d) > 0.05) input.keys.add(d > 0 ? 'r' : 'l');
    if (!g.air && g.course.thorns.some(o => o.s - g.s > 0 && o.s - g.s < look * 0.22 && Math.abs(wrap(o.a - g.a)) < o.w + 0.3)) { input.jump = true; }
  };
  globalThis.until = (fn, max = 60 * 90) => { let n = 0; while (!fn(g) && n++ < max) { bot(); longback.step(1 / 60); } g.paused = true; requestAnimationFrame(() => { g.paused = false; longback.step(0.001); g.paused = true; }); return { state: g.state, level: g.level, s: Math.round(g.s), hearts: g.hearts, score: Math.round(g.score), n }; };
});
// Render one frame of the frozen moment, then hold it.
const go = async (name, fn) => {
  const r = await page.evaluate(`(() => { const r = until(${fn}); longback.g.paused = false; setTimeout(() => { longback.g.paused = true; }, 120); return r; })()`);
  console.log(name, JSON.stringify(r)); await shot(name, page); return r;
};
await page.click('#play');
await go('fins', 'g => g.s > 330 && g.state === "run" && !g.air');
await go('jump', 'g => g.air && g.h > 2.8 && g.s > 340');
await go('fire', 'g => g.lane && g.lane.t > g.lane.warn + 0.5');
await go('neck', 'g => g.s > g.course.length - 120');
await go('leap', 'g => g.state === "leap" && g.st > 1.1');
await go('freed', 'g => g.state === "freed" && g.st > 0.9');
for (let l = 1; l < 5; l++) {
  const r = await go('level' + l, `g => g.level === ${l} && g.s > 620 && !g.lane`);
  if (r.state === 'over') { await page.evaluate(n => { longback.loadLevel(n, 5); longback.enter('run'); longback.g.hearts = 99; }, l); await go('level' + l, `g => g.s > 620`); }
}
await page.evaluate(() => { longback.g.hearts = 3; longback.input.keys.add('b'); longback.g.meter = 1; longback.g.paused = false; });
await page.waitForTimeout(500); await shot('boost', page);
await page.evaluate(() => { longback.input.keys.clear(); globalThis.bot = () => {}; }); await go('over', 'g => g.state === "over" && g.st > 1');
console.log('ms per simulation step', await page.evaluate(() => { longback.loadLevel(4, 5); longback.enter('run'); longback.g.hearts = 99; const t = performance.now(); for (let i = 0; i < 300; i++) longback.step(1 / 60); return ((performance.now() - t) / 300).toFixed(2); }));
}

if (only !== 'tour') {
const phone = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
await shot('phone-menu', phone); await phone.tap('#play'); await phone.waitForTimeout(6000); await shot('phone-run', phone);
// Real input events, on the phone page and a fresh desktop page
const check = (name, ok) => { console.log(ok ? 'ok  ' : 'FAIL', name); if (!ok) errors.push(name); };
const keys = await open({ viewport: { width: 900, height: 500 } }), read = (p, k) => p.evaluate(k => longback.g[k], k);
await keys.click('#play'); await keys.click('#mute');
const grounded = p => p.waitForFunction(() => { const { g } = longback; g.hearts = 99; g.safe = 9; return g.state === 'run' && !g.air; }, null, { timeout: 20000 });
await grounded(keys); const a0 = await read(keys, 'a');
await keys.keyboard.press('Space'); await keys.waitForFunction(() => longback.g.air, null, { timeout: 5000 }).then(() => check('Space jumps, after Mute was clicked', true), () => check('Space jumps, after Mute was clicked', false));
await keys.keyboard.down('ArrowRight'); await keys.waitForTimeout(500); check('Right steers right', await read(keys, 'va') > 0 && await read(keys, 'a') !== a0); await keys.keyboard.up('ArrowRight');
await keys.keyboard.press('KeyP'); const s0 = await read(keys, 's'); await keys.waitForTimeout(300); check('P pauses', await keys.isVisible('#pausebox') && s0 === await read(keys, 's'));
await keys.click('#resume'); await keys.waitForTimeout(300); check('Resume continues', await read(keys, 's') > s0);
await phone.evaluate(() => { if (longback.g.state !== 'run') longback.play(); }); await grounded(phone); await phone.touchscreen.tap(195, 500); await phone.waitForFunction(() => longback.g.air, null, { timeout: 5000 }).then(() => check('Tap jumps', true), () => check('Tap jumps', false));
}
await browser.close(); server.close();
console.log(errors.length ? 'ERRORS\n' + [...new Set(errors)].join('\n') : 'no page errors'); process.exit(errors.length ? 1 : 0);
