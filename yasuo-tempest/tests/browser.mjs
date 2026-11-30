import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const { chromium } = await import(process.env.YASUO_PLAYWRIGHT_MODULE || 'playwright');
const evidence=process.env.YASUO_EVIDENCE||'/tmp/yasuo-rift-browser';
await mkdir(evidence,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.YASUO_CHROME,headless:true,args:['--autoplay-policy=no-user-gesture-required']});
const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.goto('http://127.0.0.1:8792/?standalone=1');
await page.waitForFunction(()=>window.__gameApp?.ready&&window.__gameApp?.game.state==='upgrade');
function css(x,y){const k=Math.min(390/720,844/1560);return {x:(390-720*k)/2+x*k,y:(844-1560*k)/2+y*k};}
async function click(r){const p=css(r.x+r.w/2,r.y+r.h/2);await page.mouse.click(p.x,p.y);}
const data=()=>page.evaluate(()=>{
  const a=window.__gameApp,g=a.game;
  return {state:g.state,time:g.time,level:g.level,kills:g.kills,form:g.hero.form,hp:g.hero.hp,hero:{x:g.hero.x,y:g.hero.y},
    energy:g.hero.energy,ult:g.hero.ult,qCD:g.hero.qCD,wCD:g.hero.wCD,dashCD:g.hero.dashCD,
    cards:g.cards.map(c=>c.id),skills:g.skills,buffs:g.buffs,dragons:g.dragons,route:g.route.length,
    camps:g.camps.map(c=>({id:c.id,x:c.x,y:c.y,kills:c.kills,enemyId:c.enemyId})),layout:a.layout};
});
const first=await data();assert.ok(first.time<4);
await page.screenshot({path:evidence+'/01-first-upgrade.png'});
await click(first.layout.cards[0]);
await page.waitForFunction(()=>window.__gameApp.game.state==='fight');
await click((await data()).layout.buttons[2]);
assert.ok((await data()).dashCD>0);
if(process.env.YASUO_QUICK){await page.screenshot({path:evidence+'/02-rift.png'});console.log(JSON.stringify({first,after:await data(),errors},null,2));await browser.close();process.exit(errors.length?1:0);}
const objectives=['blue-south','red-south','dragon','baron'],cleared=[],seenForms=new Set([0]),selected=[];
let objective=0,navigated=false,ultCount=0,steps=0,lastE=0,previousPosition=first.hero,maxMove=0;
const started=Date.now();
while(Date.now()-started<300000){
  const d=await data();
  if(d.state==='dead')throw new Error('打野验证途中阵亡: '+JSON.stringify(d));
  maxMove=Math.max(maxMove,Math.hypot(d.hero.x-previousPosition.x,d.hero.y-previousPosition.y));
  if(!seenForms.has(d.form)){seenForms.add(d.form);await page.screenshot({path:evidence+'/skin-'+d.form+'.png'});}
  if(d.state==='upgrade'){
    const rank=['vamp','lightning','orbit','haste','reach','wind','dash','crit','burst'];
    const i=d.cards.map((id,i)=>({i,r:rank.indexOf(id)+(d.skills[id]||0)*3})).sort((a,b)=>a.r-b.r)[0].i;
    selected.push(d.cards[i]);await click(d.layout.cards[i]);continue;
  }
  if(objective<objectives.length){
    const c=d.camps.find(c=>c.id===objectives[objective]);
    if(c.kills){
      cleared.push({id:c.id,time:d.time,level:d.level,buffs:d.buffs,dragons:d.dragons});
      await page.screenshot({path:evidence+'/camp-'+c.id+'.png'});
      objective++;navigated=false;
    }else if(!navigated||(d.route===0&&Math.hypot(d.hero.x-c.x,d.hero.y-c.y)>350)){
      const m=d.layout.minimap,p=css(m.x+c.x/4800*m.w,m.y+c.y/4800*m.h);
      await page.mouse.click(p.x,p.y);navigated=true;
    }
  }
  if(d.energy>=100&&d.ult<=0){await click(d.layout.buttons[3]);ultCount++;}
  else if(d.qCD<=0)await click(d.layout.buttons[0]);
  else if(d.wCD<=0)await click(d.layout.buttons[1]);
  else if(d.dashCD<=0&&Date.now()-lastE>800&&d.route===0){await click(d.layout.buttons[2]);lastE=Date.now();}
  steps++;
  if(objective===objectives.length&&seenForms.size===6)break;
  await page.waitForFunction(t=>{const g=window.__gameApp.game;return g.state!=='fight'||g.time>=t+.2;},d.time,{timeout:10000});
}
const final=await data();
assert.equal(objective,objectives.length,'真实点小地图打完蓝、红、龙、男爵');
assert.equal(seenForms.size,6,'看到所有六套动画皮肤');
assert.ok(maxMove>2000,'角色跨越地图，镜头跟随');
assert.ok(final.layout.camera.x>0||final.layout.camera.y>0);
assert.ok(cleared.find(c=>c.id==='blue-south').buffs.blue>0);
assert.ok(cleared.find(c=>c.id==='red-south').buffs.red>0);
assert.ok(cleared.find(c=>c.id==='dragon').dragons.infernal>0);
assert.ok(cleared.find(c=>c.id==='baron').buffs.baron>0);
assert.ok(ultCount>0);assert.equal(errors.length,0,errors.join('\n'));
await page.screenshot({path:evidence+'/03-final.png'});
await click(final.layout.restart);
await page.waitForFunction(()=>window.__gameApp.game.level===1);
await page.reload();await page.waitForFunction(()=>window.__gameApp?.ready&&window.__gameApp.progress.best>0);
const progress=await page.evaluate(()=>window.__gameApp.progress);
assert.ok(progress.best>=final.kills);assert.equal(progress.forms,5);
const report={passed:true,firstUpgradeTime:first.time,cleared,seenForms:[...seenForms],ultCount,maxMove,selected,steps,final,progress,errors};
await writeFile(evidence+'/report.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));await browser.close();
