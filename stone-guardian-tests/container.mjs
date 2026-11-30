// Windows 等价无头验证：真实 CLI 容器，CDP 原生触摸；探针仅记录文字，不改变游戏规则。
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { layout } from '../stone-guardian/defense.js';
import { openTab, CDP } from './cdp.mjs';
const url = process.argv[2], scene = process.argv[3] || 'feed';
const full = process.argv.includes('--full');
const out = join(tmpdir(), 'sg-container-' + scene); mkdirSync(out, { recursive: true });
const tab = await openTab('about:blank'), c = new CDP(tab.webSocketDebuggerUrl);
await c.enable();
await c.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
await c.send('Page.addScriptToEvaluateOnNewDocument', { source: `
  window.__drawText=[];
  const fillRect=CanvasRenderingContext2D.prototype.fillRect;
  CanvasRenderingContext2D.prototype.fillRect=function(x,y,w,h){
    if(x===0&&y===0&&w===this.canvas.width&&h===this.canvas.height){window.__drawText=[];window.__drawPoints=[];}
    return fillRect.call(this,x,y,w,h);
  };
  const fill=CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText=function(text,...args){
    window.__drawText.push(String(text));
    const m=this.getTransform();(window.__drawPoints ||= []).push({text:String(text),
      x:args[0]*m.a+args[1]*m.c+m.e,y:args[0]*m.b+args[1]*m.d+m.f});
    if(window.__drawText.length>500)window.__drawText.splice(0,250);
    return fill.call(this,text,...args);
  };
` });
await c.navigate(url);
await c.eval(`new Promise((resolve,reject)=>{
  const timer=setInterval(()=>{const f=document.querySelector('iframe');
    if(f&&f.contentDocument?.querySelector('canvas')){clearInterval(timer);resolve();}},100);
  setTimeout(()=>{clearInterval(timer);reject(new Error('容器未出现canvas'));},15000);
})`);
await c.eval('new Promise(r=>setTimeout(r,800))');
async function read() {
  return c.eval(`(()=>{
    const f=document.querySelector('iframe'),w=f.contentWindow,canvas=f.contentDocument.querySelector('canvas');
    const logs=w.webPlatform?.logs||[],texts=w.__drawText||[];
    return {texts:texts.slice(-150),width:canvas.width,height:canvas.height,inner:[w.innerWidth,w.innerHeight],
      logs:logs.slice(-20),buttons:[...document.querySelectorAll('button')].map(b=>b.innerText),
      ready:document.body.innerText.slice(-1000)};
  })()`);
}
async function shot(name) { await c.screenshot(join(out, name + '.png')); }
async function getBox() {
  const v = await c.eval(`(()=>{
    const f=document.querySelector('iframe'),w=f.contentWindow,c=f.contentDocument.querySelector('canvas');
    const sys=w.webPlatform.getSystemInfoSync();
    return {sys,width:c.width,height:c.height};
  })()`);
  const scale = Math.min(v.width / 720, v.height / 1560), dpr = v.sys.pixelRatio;
  const ox = (v.width - 720 * scale) / 2, oy = (v.height - 1560 * scale) / 2;
  const cv = r => ({ left: (r.left * dpr - ox) / scale, top: (r.top * dpr - oy) / scale,
    right: (r.right * dpr - ox) / scale, bottom: (r.bottom * dpr - oy) / scale });
  const safe = cv(v.sys.safeArea);
  let boxes = [{left:Math.max(0,safe.left),top:Math.max(0,safe.top),
    right:Math.min(720,safe.right),bottom:Math.min(1560,safe.bottom)}];
  for (const avoid of v.sys.avoidAreas || []) {
    const a = cv(avoid); boxes = boxes.flatMap(r => {
      const left = Math.max(r.left, a.left), right = Math.min(r.right, a.right),
        top = Math.max(r.top, a.top), bottom = Math.min(r.bottom, a.bottom);
      if (left >= right || top >= bottom) return [r];
      return [{ ...r, right: left }, { ...r, left: right }, { ...r, bottom: top }, { ...r, top: bottom }];
    }).filter(r=>r.right-r.left>=400&&r.bottom-r.top>=900);
  }
  return boxes.sort((a,b)=>(b.right-b.left)*(b.bottom-b.top)-(a.right-a.left)*(a.bottom-a.top))[0];
}
async function tap(r) {
  const p = await c.eval(`(()=>{
    const f=document.querySelector('iframe'),w=f.contentWindow,c=f.contentDocument.querySelector('canvas');
    const fr=f.getBoundingClientRect(),cr=c.getBoundingClientRect(),s=Math.min(c.width/720,c.height/1560);
    const x=(c.width-720*s)/2+${r.x + r.w / 2}*s,y=(c.height-1560*s)/2+${r.y + r.h / 2}*s;
    return {x:fr.left+(cr.left+x*cr.width/c.width)*fr.width/w.innerWidth,
      y:fr.top+(cr.top+y*cr.height/c.height)*fr.height/w.innerHeight};
  })()`);
  await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...p, id: 1 }] });
  await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
async function hostButton(text) {
  const r = await c.eval(`(()=>{
    const b=[...document.querySelectorAll('button')].find(b=>
      (b.innerText+' '+b.getAttribute('aria-label')).includes(${JSON.stringify(text)}));
    if(!b)return null;const r=b.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};
  })()`);
  assert.ok(r, '宿主按钮 ' + text);
  await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...r, id: 1 }] });
  await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await c.eval('new Promise(r=>setTimeout(r,500))');
}
async function tapLabel(text) {
  const p=await c.eval(`(()=>{
    const f=document.querySelector('iframe'),w=f.contentWindow,c=f.contentDocument.querySelector('canvas');
    const pos=w.__drawPoints.find(p=>p.text===${JSON.stringify(text)});
    if(!pos)return null;const fr=f.getBoundingClientRect(),cr=c.getBoundingClientRect();
    return {x:fr.left+(cr.left+pos.x*cr.width/c.width)*fr.width/w.innerWidth,
      y:fr.top+(cr.top+pos.y*cr.height/c.height)*fr.height/w.innerHeight};
  })()`);
  assert.ok(p,'实际文字热区 '+text);
  await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...p,id:1}]});
  await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
}
const initial = await read(); console.log('INITIAL', initial.texts);
assert.ok(initial.texts.includes('石像守卫战'));
await shot('01-cold');
let L = layout(await getBox()); console.log('BOX', L.box);
await tap(L.primary); await c.eval('new Promise(r=>setTimeout(r,300))');
let after = await read(); console.log('START', JSON.stringify(after.texts.slice(-50)));
assert.ok(after.texts.includes('训练'));
await tapLabel('训练'); await tapLabel('暂停');
await c.eval('new Promise(r=>setTimeout(r,200))');
await shot('02-paused'); after = await read();
assert.ok(after.texts.some(t=>t.includes('已暂停')||t.includes('休息一下')));
// 模拟器会抑制短间隔同点触摸，按独立点按而非浏览器双击手势验证。
await c.eval('new Promise(r=>setTimeout(r,500))');
await tapLabel(scene === 'feed' ? '继续' : '继续守卫');
await c.eval('new Promise(r=>setTimeout(r,200))');
after = await read(); console.log('RESUMED', after.texts);
assert.ok(!after.texts.some(t=>t.includes('已暂停')||t.includes('休息一下')));
await tapLabel('1×');
if (scene === 'feed') {
  await hostButton('进入详情'); L = layout(await getBox());
  await shot('03-detail');
  await hostButton('关闭详情'); L = layout(await getBox()); await shot('04-return-feed');
}
if (full) {
  const start = Date.now(); let last = '', entered = false, boss = false, fedBack = false;
  const priorities = { '战意铭文': 9, '疾风誓约': 9, '远见之眼': 6, '分裂箭矢': 10,
    '余烬契约': 8, '永冻之心': 7, '猎手直觉': 7, '霜纹传导': 6, '磐石之誓': 2,
    '智慧火种': 10, '丰收契约': 9, '星火共鸣': 5 };
  while (Date.now() - start < 240000) {
    const r = await read(), t = r.texts;
    if (t.includes('守卫成功') || t.includes('防线失守')) break;
    if (t.includes('三波守住了')) {
      await shot('05-feed-end'); await hostButton('进入详情'); entered = true; L = layout(await getBox());
    } else if (t.includes('铭文觉醒')) {
      const candidates = t.filter(s=>s in priorities).sort((a,b)=>priorities[b]-priorities[a]);
      assert.ok(candidates.length); await tapLabel(candidates[0]);
    } else {
      const wave = t.find(s=>/· \d+\/10$/.test(s)) || '';
      if (wave !== last) { console.log('WAVE', wave, t.find(s=>/^金币 /.test(s))); last = wave; }
      const rankLines = t.filter(s=>/^[IV]+ · \d[级阶]$/.test(s));
      const ranks = rankLines.map((s,i)=>({i,rank:Number(s.match(/(\d)[级阶]/)[1])})).sort((a,b)=>a.rank-b.rank);
      const candidate = ranks.find(s=>s.rank<5);
      if (candidate) {
        await tap(L.slots[candidate.i].rect);
        const selected = (await read()).texts;
        const money = selected.find(s=>/^金币 \d+$/.test(s)), cost = selected.find(s=>/^\d+ 金币$/.test(s));
        if (money && cost && Number(money.split(' ')[1]) >= Number(cost.split(' ')[0])) await tapLabel('训练');
      }
      if (t.includes('点击释放') && (t.some(s=>/敌人 [4-9]|敌人 \d{2}/.test(s)) || t.includes('黑曜君主'))) await tapLabel('星陨');
      if (t.includes('点取补给')) {
        const p=L.world(310,340); await tap({x:p.x-20,y:p.y-20,w:40,h:40});
      }
      const next = t.find(s=>/^迎接第 \d+ 波$/.test(s));
      if (next) await tapLabel(next);
      if (t.some(s=>s.includes('黑曜君主')) && !boss) { await shot('06-boss'); boss = true; }
      if (entered && /· [4-9]\/10$/.test(wave) && !fedBack) {
        await hostButton('关闭详情'); await shot('07-feed-preserved');
        await hostButton('进入详情'); L=layout(await getBox()); fedBack=true;
      }
    }
    await c.eval('new Promise(r=>setTimeout(r,250))');
  }
  const terminal = await read(); console.log('TERMINAL', terminal.texts);
  assert.ok(terminal.texts.includes('守卫成功'), '真实打包产物需要实际十波通关');
  assert.ok(boss && entered && fedBack);
  await shot('08-win');
  await tapLabel('整备再战'); await c.eval('new Promise(r=>setTimeout(r,300))');
  assert.ok((await read()).texts.includes('开始守卫'), '终局回整备可重玩');
  await shot('09-replay-ready');
}
assert.equal(c.errors.length, 0);
const report = { ok: true, scene, initial, final: await read(), errors: c.errors, console: c.consoleErrors };
writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2));
console.log('ALL CONTAINER PASS', scene, out);
c.close();
