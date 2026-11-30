// 测试夹具与截图都不进入互动内容包；用 CDP 真触摸验证 Canvas UI。
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openTab, CDP } from './cdp.mjs';
const url = process.argv[2] || 'http://127.0.0.1:8899/__harness/detail-harness.html';
const out = process.argv[3] || join(tmpdir(), 'sg-mature-shots');
mkdirSync(out, { recursive: true });
const tab = await openTab('about:blank'), cdp = new CDP(tab.webSocketDebuggerUrl);
await cdp.enable();
await cdp.send('Emulation.setDeviceMetricsOverride', { width: 720, height: 1560, deviceScaleFactor: 1, mobile: true });
await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
await cdp.navigate(url);
await cdp.eval(`import('/defense.js').then(m => { window.__test = m; })`);
async function state() {
  return cdp.eval(`({state:__test.session.state, wave:__test.session.wave, selected:__test.session.selected,
    coins:__test.session.coins, hp:__test.session.statueHP, level:__test.session.level,
    paused:__test.session.paused, help:__test.session.help, types:__test.session.heroes.map(h=>h.type),
    ranks:__test.session.heroes.map(h=>h.rank), time:__test.session.time})`);
}
async function tapRect(expression, release = true) {
  const p = await cdp.eval(`(function(){const L=__test.layout(__harness.scene==='detail' ? __test.layout({left:56,top:196,right:576,bottom:1170}).box : {left:56,top:196,right:576,bottom:1170});const r=${expression};return __harness.toClient(r.x+r.w/2,r.y+r.h/2);})()`);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y, id: 1 }] });
  if (release) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
async function shot(name) { await cdp.screenshot(join(out, name + '.png')); }
async function waitState(name, limit = 30000) {
  await cdp.eval(`new Promise((resolve,reject)=>{const begin=performance.now();const t=setInterval(()=>{
    if(__test.session.state===${JSON.stringify(name)}){clearInterval(t);resolve();}
    else if(performance.now()-begin>${limit}){clearInterval(t);reject(new Error('state timeout '+__test.session.state));}
  },50);})`);
}
console.log('READY', await state()); await shot('01-ready');
await tapRect('L.readySlots[0].rect'); assert.equal((await state()).types[0], 'mage');
await tapRect('L.readySlots[0].rect'); await tapRect('L.readySlots[0].rect'); await tapRect('L.readySlots[0].rect');
assert.equal((await state()).types[0], 'archer');
await cdp.eval(`__harness.mount('detail')`);
await tapRect('L.helpButton'); assert.equal((await state()).help, true); await shot('02-help');
await tapRect('L.close'); assert.equal((await state()).help, false);
await cdp.eval(`__harness.mount('feed')`);
await tapRect('L.primary'); assert.equal((await state()).state, 'play');
await tapRect('L.controls[0]'); assert.equal((await state()).ranks[0], 2);
await tapRect('L.topButtons[2]'); assert.equal((await state()).paused, true); await shot('03-pause');
const t = (await state()).time;
await cdp.eval('new Promise(r=>setTimeout(r,300))'); assert.equal((await state()).time, t);
await tapRect('L.topButtons[2]'); assert.equal((await state()).paused, false);
await cdp.eval('new Promise(r=>setTimeout(r,4000))'); await shot('04-combat');
console.log('COMBAT', await state());
await waitState('levelup'); await shot('05-cards'); const beforeLevel = (await state()).level;
await tapRect('L.cards[0]'); assert.ok(['play', 'levelup'].includes((await state()).state));
await cdp.eval(`__harness.mount('detail')`); assert.equal(await cdp.eval('__harness.scene'), 'detail');
await shot('06-detail');
console.log('DETAIL', await state(), 'first upgrade level', beforeLevel);
console.log('EXCEPTIONS', cdp.errors); assert.equal(cdp.errors.length, 0);
console.log('UI TOUCH PASS', out);
cdp.close();
