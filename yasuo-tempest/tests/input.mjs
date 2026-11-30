import assert from 'node:assert/strict';
const { chromium }=await import(process.env.YASUO_PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({executablePath:process.env.YASUO_CHROME,headless:true});
const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];
page.on('pageerror',e=>errors.push(e.message));
const css=(x,y)=>{const k=Math.min(390/720,844/1560);return {x:(390-720*k)/2+x*k,y:(844-1560*k)/2+y*k};};
async function enter(url){
  await page.goto(url);await page.waitForFunction(()=>window.__gameApp?.game.state==='upgrade');
  const r=await page.evaluate(()=>window.__gameApp.layout.cards[0]),p=css(r.x+r.w/2,r.y+r.h/2);
  await page.mouse.click(p.x,p.y);await page.waitForFunction(()=>window.__gameApp.game.state==='fight');
}
await enter('http://127.0.0.1:8792/');
const arena=await page.evaluate(()=>window.__gameApp.layout.arena);
const start=css(arena.x+arena.w*.5,arena.y+arena.h*.7);
await page.mouse.move(start.x,start.y);await page.mouse.down();await page.mouse.move(start.x+50,start.y+50,{steps:8});await page.mouse.up();
assert.equal(await page.evaluate(()=>window.__gameApp.game.hero.dashCD),0);
assert.equal(await page.evaluate(()=>window.__gameApp.game.destination),null,'Feed滑动不能触发导航');
await enter('http://127.0.0.1:8792/?standalone=1');
const initial=await page.evaluate(()=>({x:window.__gameApp.game.hero.x,y:window.__gameApp.game.hero.y,a:window.__gameApp.layout.arena,c:window.__gameApp.layout.camera}));
const from=css(initial.a.x+(initial.x-initial.c.x)*initial.a.k,initial.a.y+(initial.y-initial.c.y)*initial.a.k);
await page.mouse.move(from.x,from.y);await page.mouse.down();await page.mouse.move(from.x+80,from.y,{steps:10});
await page.waitForFunction(x=>window.__gameApp.game.hero.x>x+40,initial.x,{timeout:4000});await page.mouse.up();
assert.equal(await page.evaluate(()=>window.__gameApp.game.hero.dashCD),0);
// 技能在按下时立即生效，无需等待 pointerup。
const w=await page.evaluate(()=>window.__gameApp.layout.buttons[1]),p=css(w.x+w.w/2,w.y+w.h/2);
await page.mouse.move(p.x,p.y);await page.mouse.down();
assert.ok(await page.evaluate(()=>window.__gameApp.game.hero.wCD>0));await page.mouse.up();
assert.equal(errors.length,0,errors.join('\n'));
console.log(JSON.stringify({passed:true,feedSwipe:'no-dash-no-navigation',detailDrag:'moves',downFirst:true,errors}));await browser.close();
