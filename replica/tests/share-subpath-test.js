// Browser test: replica served under a sub-path (like http://menlo/products/cto-review/). Clicks «שיתוף» and checks the URL.
// Usage: PW_CORE=<playwright-core> node share-subpath-test.js http://127.0.0.1:8731/products/cto-review/
const { chromium } = require(process.env.PW_CORE);
const BASE = process.argv[2];
let fails = 0; const ok = (n, c, x) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' – ' + x : '')); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true });
  const ctx = await b.newContext();
  await ctx.addInitScript(() => { window.__copied = []; Object.defineProperty(navigator, 'clipboard', { value: { writeText: t => { window.__copied.push(t); return Promise.resolve(); } } }); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  async function share(url, sel) {
    await p.goto(url); await p.waitForLoadState('networkidle'); await p.waitForTimeout(600);
    await p.evaluate(() => window.__copied = []);
    await p.locator(sel || '.item .share-btn').first().click(); await p.waitForTimeout(200);
    const t = (await p.evaluate(() => window.__copied))[0] || ''; return t.split('\n').pop();
  }
  // 1. home = 29.11 from data/updates (not built in) -> day view link
  let u = await share(BASE);
  ok('home share (server-updated day 29.11)', /^http:\/\/127\.0\.0\.1:8731\/products\/cto-review\/day\/\?d=2026-11-29#item-/.test(u), u);
  await p.goto(u); await p.waitForLoadState('networkidle'); await p.waitForTimeout(800);
  const id = decodeURIComponent(new URL(u).hash.slice(1));
  ok('shared day-view link opens the item', await p.locator('[id="' + id + '"]').count() === 1 && (await p.evaluate(() => location.pathname)) === '/products/cto-review/day/', id);
  // 2. built-in day
  u = await share(BASE + '2026-11-26/index.html');
  ok('built-in day share', /^http:\/\/127\.0\.0\.1:8731\/products\/cto-review\/2026-11-26\/#item-/.test(u), u);
  const r = await p.goto(u); ok('built-in day link resolves (200)', r.status() === 200);
  // 3. watchlist share
  u = await share(BASE + '2026-11-26/index.html', '#watchlist .share-btn');
  ok('watchlist share', /\/products\/cto-review\/2026-11-26\/#watch-1$/.test(u), u);
  // 4. no update link / page
  await p.goto(BASE); await p.waitForTimeout(500);
  ok('no «טעינת עדכון» in nav/page', !(await p.content()).includes('טעינת עדכון'));
  await p.goto(BASE + 'admin/index.html'); await p.waitForTimeout(800);
  ok('no «טעינת עדכון» on admin page', !(await p.content()).includes('טעינת עדכון'));
  const r404 = await p.goto(BASE + 'admin/import/'); ok('/admin/import/ is gone (404)', r404.status() === 404);
  ok('no page errors', errs.length === 0, errs.join(' | '));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();
