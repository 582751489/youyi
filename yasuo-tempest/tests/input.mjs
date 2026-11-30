import assert from 'node:assert/strict';
const { chromium } = await import(process.env.YASUO_PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ executablePath: process.env.YASUO_CHROME, headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
const point = (x, y) => {
  const k = Math.min(390 / 720, 844 / 1560);
  return { x: (390 - 720 * k) / 2 + x * k, y: (844 - 1560 * k) / 2 + y * k };
};
async function enter(url) {
  await page.goto(url);
  await page.waitForFunction(() => window.__gameApp?.game.state === 'upgrade');
  const r = await page.evaluate(() => window.__gameApp.layout.cards[0]);
  const p = point(r.x + r.w / 2, r.y + r.h / 2);
  await page.mouse.click(p.x, p.y);
  await page.waitForFunction(() => window.__gameApp.game.state === 'fight');
}
await enter('http://127.0.0.1:8792/');
const arena = await page.evaluate(() => window.__gameApp.layout.arena);
const from = point(arena.x + arena.w / 2, arena.y + arena.h / 2);
await page.mouse.move(from.x, from.y);
await page.mouse.down();
await page.mouse.move(from.x + 60, from.y + 85, { steps: 12 });
await page.mouse.up();
assert.equal(await page.evaluate(() => window.__gameApp.game.hero.dashCD), 0, 'Feed 滑动不得触发突进');

await enter('http://127.0.0.1:8792/?standalone=1');
const drag = await page.evaluate(() => {
  const a = window.__gameApp, h = a.game.hero;
  const e = [...a.game.enemies].sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y)
    - Math.hypot(b.x - h.x, b.y - h.y))[0];
  const dx = h.x - (e?.x ?? h.x - 50), dy = h.y - (e?.y ?? h.y - 50), length = Math.hypot(dx, dy) || 1;
  return { x: h.x, y: h.y, dx: dx / length, dy: dy / length, arena: a.layout.arena };
});
const start = point(drag.arena.x + drag.x * drag.arena.k, drag.arena.y + drag.y * drag.arena.k);
const end = point(drag.arena.x + (drag.x + drag.dx * 150) * drag.arena.k,
  drag.arena.y + (drag.y + drag.dy * 150) * drag.arena.k);
await page.mouse.move(start.x, start.y); await page.mouse.down();
await page.mouse.move(end.x, end.y, { steps: 12 });
await page.waitForFunction(origin => {
  const h = window.__gameApp.game.hero;
  return (h.x - origin.x) * origin.dx + (h.y - origin.y) * origin.dy > 40;
}, drag, { timeout: 4000 });
await page.mouse.up();
assert.equal(await page.evaluate(() => window.__gameApp.game.hero.dashCD), 0, '详情拖动是走位，不是突进');
assert.equal(errors.length, 0, errors.join('\n'));
console.log(JSON.stringify({ passed: true, feedSwipe: 'does-not-dash', detailDrag: 'moves-toward-finger', errors }));
await browser.close();
