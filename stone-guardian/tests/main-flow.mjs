// 真实 main.js + SDK + 浏览器绘制与点按；仅宿主通信为测试替身，数值与时间不注入。
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CDP, openTab } from './cdp.mjs';
const out = join(tmpdir(), 'sg-main-flow');
mkdirSync(out, { recursive: true });
const tab = await openTab('about:blank'), c = new CDP(tab.webSocketDebuggerUrl);
await c.enable();
await c.send('Emulation.setDeviceMetricsOverride', { width: 720, height: 1560, deviceScaleFactor: 1, mobile: true });
await c.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
await c.send('Page.addScriptToEvaluateOnNewDocument', { source: `
  window.__host={events:{}, archive:null, writes:0};
  window.tt={
    onGameContainerEvent(name,fn){__host.events[name]=fn},
    onShow(fn){__host.show=fn},onHide(fn){__host.hide=fn},
    getSystemInfoSync(){return {}},
    callGameContainerMethod(o){o.success({data:{aid:'test-main-flow'}})},
    request(o){if(o.data.archive){__host.archive=o.data.archive;__host.writes++;}
      o.success({statusCode:200,data:o.data.archive?{update_time:Date.now()}:
        {exist:!!__host.archive,archive:__host.archive,update_time:Date.now()}})},
    vibrateShort(){},setPreferredFramesPerSecond(){}
  };
` });
await c.navigate('http://127.0.0.1:8899/');
await c.eval(`import('/defense.js').then(m=>window.__test=m)`);
const results = [];
async function snap() {
  return c.eval(`(()=>{
    const s=__test.session,L=__test.layout({left:56,top:196,right:576,bottom:1170});
    return {state:s.state,wave:s.wave,time:s.time,hp:s.statueHP,coins:s.coins,charge:s.charge,
      level:s.level,medal:s.medal,leaks:s.leaks,recorded:s.recorded,selected:s.selected,
      hero:s.heroes.map((h,i)=>({i,type:h.type,rank:h.rank,damage:h.damage,cost:__test.rankCost(h)})),
      cards:s.cards.map(c=>c.id),enemy:s.monsters.length,boss:s.monsters.some(m=>m.type==='boss'),
      chest:s.chest?L.world(s.chest.x,s.chest.y):null,scene:__gameApp.scene,
      writes:__host.writes,runs:__gameApp.store.runs,wins:__gameApp.store.wins,unlocked:__gameApp.store.unlocked};
  })()`);
}
async function tap(expression) {
  const p = await c.eval(`(()=>{
    const L=__test.layout({left:56,top:196,right:576,bottom:1170}),r=${expression};
    const canvas=document.querySelector('canvas'),s=Math.min(canvas.width/720,canvas.height/1560),cr=canvas.getBoundingClientRect();
    return {x:cr.left+((canvas.width-720*s)/2+(r.x+r.w/2)*s)*cr.width/canvas.width,
      y:cr.top+((canvas.height-1560*s)/2+(r.y+r.h/2)*s)*cr.height/canvas.height};
  })()`);
  await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...p, id: 1 }] });
  await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
async function delay(ms) { await c.eval(`new Promise(r=>setTimeout(r,${ms}))`); }
async function shot(name) { await c.screenshot(join(out, name + '.png')); }
async function scene(name) { await c.eval(`__host.events.sceneChange({scene:${JSON.stringify(name)}})`); await delay(100); }
async function check(name, value) { assert.ok(value, name); results.push(name); console.log('PASS', name); }
await delay(350);
await check('真实main首屏Ready且Feed可玩', await c.eval('__gameApp.ready&&__gameApp.scene==="feed"'));
await shot('01-ready');
await tap('L.primary'); await tap('L.topButtons[0]');
await delay(250);
const beforeHide = await snap(); await c.eval('__host.hide()'); await delay(350);
await check('宿主切后台停止实际游戏计时', (await snap()).time === beforeHide.time);
await c.eval('__host.show()');
let switched = false, returned = false, bossShot = false, cardsShot = false, last = '';
const start = Date.now();
while (Date.now() - start < 220000) {
  const s = await snap();
  if (s.state + s.wave !== last) { console.log('STATE', JSON.stringify(s)); last = s.state + s.wave; }
  if (s.state === 'win' || s.state === 'over') break;
  if (s.state === 'feedend') {
    await check('Feed三波结束且尚未结算存档', s.wave === 3 && s.runs === 0);
    await shot('02-feed-end'); await scene('detail'); switched = true;
  } else if (s.state === 'levelup') {
    if (!cardsShot) { await shot('03-cards'); cardsShot = true; }
    const scores = { dmg: 9, rate: 9, range: 6, multi: 10, fire: 8, frost: 7, crit: 7, chain: 6,
      repair: s.hp <= 6 ? 14 : 2, xp: s.wave <= 4 ? 10 : 3, bounty: s.wave <= 4 ? 9 : 3, charge: 5 };
    const values = s.cards.map(id => scores[id]);
    await tap(`L.cards[${values.indexOf(Math.max(...values))}]`);
  } else {
    if (s.wave >= 4 && s.scene === 'detail' && !returned) {
      await scene('feed'); const frozen = await snap(); await delay(350);
      await check('第4波回Feed冻结并保留完整战局', (await snap()).time === frozen.time);
      await shot('04-return-feed'); await scene('detail'); returned = true;
    }
    const candidate = s.hero.sort((a,b)=>a.rank-b.rank||a.damage-b.damage).find(h=>h.rank<5&&h.cost<=s.coins);
    if (candidate) { await tap(`L.slots[${candidate.i}].rect`); await tap('L.controls[0]'); }
    if (s.charge >= 100 && (s.enemy >= 4 || s.boss)) await tap('L.controls[2]');
    if (s.chest) await tap(`({x:${s.chest.x}-20,y:${s.chest.y}-20,w:40,h:40})`);
    if (s.state === 'between' && s.scene === 'detail') await tap('L.next');
    if (s.boss && !bossShot) { await shot('05-boss'); bossShot = true; }
  }
  await delay(150);
}
const won = await snap();
await check('真实点按十波通关与云档恰好结算一次', won.state === 'win' && won.wave === 10 && won.runs === 1 && won.wins === 1);
await check('Feed往返与首领已实际经过', switched && returned && bossShot);
await shot('06-win');
await delay(500);
await check('终局保存后不重复累计', (await snap()).runs === 1);
await tap('L.primary'); await check('结算回整备可重新选阵容', (await snap()).state === 'ready');
await tap('L.readySlots[0].rect'); await tap('L.readySlots[0].rect');
await check('整备确实可更换职业', (await snap()).hero[0].type === 'frost');
await shot('07-camp');
await tap('L.primary');
const replay = await snap();
await check('重开第一波清空局内训练与强化', replay.wave === 1 && replay.level === 1 && replay.hero.every(h=>h.rank===1));
const failStart = Date.now();
last = '';
while (Date.now() - failStart < 180000) {
  const s = await snap();
  if (s.state === 'win' || s.state === 'over') break;
  if (s.state === 'levelup') await tap('L.cards[0]');
  if (s.state === 'between') await tap('L.next');
  if (s.state + s.wave !== last) { console.log('PASSIVE', s.state, s.wave, s.hp); last = s.state + s.wave; }
  await delay(200);
}
const lost = await snap();
await check('未训练的真实失败局有结算和恢复入口', lost.state === 'over' && lost.hp === 0 && lost.runs === 2);
await shot('08-loss');
await tap('L.primary'); await check('失败后可回整备再次开始', (await snap()).state === 'ready');
await check('浏览器无未捕获异常', c.errors.length === 0);
writeFileSync(join(out, 'report.json'), JSON.stringify({ ok: true, results, won, lost, errors: c.errors, console: c.consoleErrors }, null, 2));
console.log('ALL MAIN FLOW PASS', results.length, out);
c.close();
