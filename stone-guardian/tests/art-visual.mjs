// 美术专用渲染检查：注入展示战局，不作为实际通关证据。输出放系统临时目录。
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CDP, openTab } from './cdp.mjs';
const out = join(tmpdir(), 'sg-art-visual'); mkdirSync(out, { recursive: true });
const tab = await openTab('about:blank'), c = new CDP(tab.webSocketDebuggerUrl);
await c.enable();
await c.send('Emulation.setDeviceMetricsOverride', { width:720,height:1560,deviceScaleFactor:1,mobile:true });
await c.send('Page.addScriptToEvaluateOnNewDocument', { source: `
window.__host={events:{}};
window.tt={onGameContainerEvent(n,f){__host.events[n]=f},onShow(){},onHide(){},
getSystemInfoSync(){return{}},callGameContainerMethod(o){o.success({data:{aid:'art-test'}})},
request(o){o.success({statusCode:200,data:{exist:false}})},vibrateShort(){},setPreferredFramesPerSecond(){}};
` });
await c.navigate('http://127.0.0.1:8899/');
await c.eval(`Promise.all([import('/defense.js'),import('/art-assets.js')]).then(([m,a])=>{window.__test=m;window.__art=a;})`);
await c.eval(`new Promise((resolve,reject)=>{const start=performance.now();const t=setInterval(()=>{
if(Object.keys(__art.art).length===4&&document.fonts.check('28px StoneGuardianSans')){clearInterval(t);resolve();}
else if(performance.now()-start>10000){clearInterval(t);reject(new Error('art incomplete'))}},50)})`);
await c.screenshot(join(out,'01-ready.png'));
await c.eval(`__test.startRun({unlocked:0},42);__test.session.paused=true;`);
for (let rank=1;rank<=5;rank++) {
  await c.eval(`(()=>{
    const s=__test.session;s.paused=false;s.state='play';s.wave=${rank*2};s.bannerT=0;s.spawns=[];s.monsters=[];
    s.heroes.forEach(h=>{h.rank=${rank};h.evolveT=0;h.flash=0});
    const types=['grunt','swift','armored','elite','boss'];
    types.forEach((type,i)=>s.monsters.push({id:i+1,type,x:[300,220,90,350,500][i],y:[85,135,260,340,440][i],
      progress:.2,hp:900,maxHp:1000,r:20,speed:0,visualTier:${Math.min(3,Math.ceil(rank/2))},phase:${rank===5?2:1},
      hitT:0,slowT:0,burnT:0,markT:0,face:1}));
    s.coins=500;s.time=30;s.charge=100;
    __test.draw(document.querySelector('canvas').getContext('2d'),{
      canvas:document.querySelector('canvas'),box:{left:56,top:196,right:576,bottom:1170},font:'StoneGuardianSans,sans-serif',
      store:{},applyDesignTransform(c){c.setTransform(1,0,0,1,0,0)}
    },'detail',false);
    s.paused=true;
  })()`);
  await c.screenshot(join(out,`rank-${rank}.png`));
}
assert.equal(c.errors.length,0);
console.log('ART LOADING AND FIVE STAGES PASS',out);
writeFileSync(join(out,'report.json'),JSON.stringify({ok:true,errors:c.errors,warnings:c.consoleErrors},null,2));
c.close();
