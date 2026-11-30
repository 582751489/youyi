import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const { chromium } = await import(process.env.YASUO_PLAYWRIGHT_MODULE || 'playwright');
const evidence = process.env.YASUO_EVIDENCE || '/tmp/yasuo-browser';
await mkdir(evidence, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.YASUO_CHROME, headless: true,
  args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto('http://127.0.0.1:8792/?standalone=1');
await page.waitForFunction(() => window.__gameApp?.ready && window.__gameApp?.game.state === 'upgrade');
const data = () => page.evaluate(() => {
  const a = window.__gameApp, g = a.game;
  return { scene: a.scene, ready: a.ready, state: g.state, level: g.level, kills: g.kills, time: g.time,
    form: g.hero.form, energy: g.hero.energy, ult: g.hero.ult, hp: g.hero.hp, cards: g.cards.map(c => c.id), layout: a.layout };
});
function cssPoint(r) {
  const scale = Math.min(390 / 720, 844 / 1560);
  return { x: (390 - 720 * scale) / 2 + (r.x + r.w / 2) * scale,
    y: (844 - 1560 * scale) / 2 + (r.y + r.h / 2) * scale };
}
async function click(r) { const p = cssPoint(r); await page.mouse.click(p.x, p.y); }
await page.screenshot({ path: evidence + '/01-first-upgrade.png' });
const first = await data(); assert.ok(first.time < 4); assert.ok(first.kills >= 6);
await click(first.layout.cards[0]);
await page.waitForFunction(() => window.__gameApp.game.state === 'fight');
await click((await data()).layout.buttons[0]);
await page.waitForFunction(() => window.__gameApp.game.hero.dashCD > 0 || window.__gameApp.game.state !== 'fight');
await page.screenshot({ path: evidence + '/02-dash.png' });
if (process.env.YASUO_QUICK) {
  console.log(JSON.stringify({ first, after: await data(), errors }, null, 2));
  await browser.close(); process.exit(errors.length ? 1 : 0);
}
const seenForms = new Set([0]), selected = [], start = Date.now();
let ultCount = 0, lastDash = 0, final;
while (Date.now() - start < 240000) {
  const d = await data();
  if (d.state === 'dead' || d.state === 'win') { final = d; break; }
  if (d.state === 'upgrade') {
    // Prefer different mechanics rather than taking every skill in a fixed order.
    const rank = ['lightning', 'wind', 'orbit', 'dash', 'haste', 'reach', 'vamp', 'burst', 'crit'];
    let choice = d.cards.map((id, i) => ({ i, n: rank.indexOf(id) + selected.filter(s => s === id).length * 4 }))
      .sort((a, b) => a.n - b.n)[0];
    selected.push(d.cards[choice.i]); await click(d.layout.cards[choice.i]);
  } else if (d.energy >= 100 && d.ult <= 0) {
    await click(d.layout.buttons[1]);
    await page.waitForFunction(() => window.__gameApp.game.hero.ult > 0 || window.__gameApp.game.state !== 'fight');
    ultCount++;
    if (ultCount === 1) await page.screenshot({ path: evidence + '/03-ultimate.png' });
  } else if (Date.now() - lastDash > 1050) {
    await click(d.layout.buttons[0]); lastDash = Date.now();
  }
  if (!seenForms.has(d.form)) {
    seenForms.add(d.form); await page.screenshot({ path: evidence + '/form-' + d.form + '.png' });
  }
  await page.waitForFunction(old => {
    const g = window.__gameApp.game;
    return g.state !== 'fight' || (g.hero.energy >= 100 && g.hero.ult <= 0) || g.time >= old + .3;
  }, d.time, { timeout: 10000 });
}
assert.ok(final, '真实浏览器战斗须有胜败结果');
assert.equal(errors.length, 0, errors.join('\n'));
assert.ok(seenForms.has(1) && seenForms.has(2), '应看到两个形态进阶');
assert.ok(ultCount > 0, '应实际点击大招');
await page.screenshot({ path: evidence + '/04-result.png' });
await click(final.layout.restart);
await page.waitForFunction(() => window.__gameApp.game.level === 1 && window.__gameApp.game.state === 'fight');
assert.ok((await data()).kills < 10, '重开须重置击杀');
await page.reload(); await page.waitForFunction(() => window.__gameApp?.ready);
await page.waitForFunction(kills => window.__gameApp.progress.best >= kills, final.kills);
const report = { firstUpgradeTime: first.time, selected, seenForms: [...seenForms], ultCount, final, errors,
  progress: await page.evaluate(() => window.__gameApp.progress) };
await writeFile(evidence + '/report.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2)); await browser.close();
