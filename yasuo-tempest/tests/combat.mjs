import assert from 'node:assert/strict';
import { Combat } from '../game/combat.js';
import { CAMP_DEFS, skinAtLevel, isWalkable, findRoute } from '../game/world.js';
const reports=[];
// 每处营地都实际走一遍，验证导航输出与碰撞相容。
for(const camp of CAMP_DEFS){
  const g=new Combat(42);g.enemies=[];g.camps=[];g.spawnClock=Infinity;
  assert.ok(findRoute(g.hero,camp).length,camp.id+'必须连通');
  assert.ok(g.navigate(camp.x,camp.y));
  for(let i=0;i<1400&&g.route.length;i++)g.update(.05);
  assert.ok(Math.hypot(g.hero.x-camp.x,g.hero.y-camp.y)<18,camp.id+'必须可走到');
  assert.ok(isWalkable(g.hero.x,g.hero.y));
}
// 6/12/18/24/30 换五套不同皮肤，36级后继续每六级换。
{
  const g=new Combat(12);
  const forms=[];
  for(let lv=2;lv<=42;lv++){
    g.gainXP(g.nextXP);
    assert.equal(g.hero.form,skinAtLevel(lv));
    if(lv%6===0)forms.push(g.hero.form);
    if(g.state==='upgrade'){
      const time=g.time,x=g.hero.x;g.update(.05);
      assert.equal(g.time,time);assert.equal(g.hero.x,x);
      const id=g.cards[0].id;g.select(0);assert.ok(g.skills[id]<=3);
    }
  }
  assert.deepEqual(forms,[1,2,3,4,5,1,2]);
  g.reset(12);assert.equal(g.level,1);assert.equal(g.hero.form,0);assert.deepEqual(g.buffs,{blue:0,red:0,baron:0});
}
// 清营奖励只发一次；刷新与脱战回位；男爵不能提前出现。
{
  const g=new Combat(1),c=g.camps.find(c=>c.id==='blue-south');
  const e=g.enemies.find(e=>e.id===c.enemyId);
  assert.equal(g.enemies.some(e=>e.campId==='baron'),false);
  g.hero.x=c.x;g.hero.y=c.y;g.hurtEnemy(e,10000);
  const n=g.kills;g.hurtEnemy(e,10000);assert.equal(g.kills,n);assert.equal(c.kills,1);
  assert.equal(g.buffs.blue,60);assert.equal(c.timer,45);
  g.enemies=[];g.spawnClock=Infinity;g.gems=[];g.camps=[c];g.hitstop=0;g.hero.invuln=Infinity;
  for(let i=0;i<902;i++)g.update(.05);
  assert.ok(c.enemyId,'蓝营必须重生');
  const again=g.enemies.find(e=>e.id===c.enemyId);
  again.hp=again.maxHP/2;again.active=true;
  g.hero.x=640;g.hero.y=4140;
  for(let i=0;i<100;i++)g.update(.05);
  assert.equal(again.active,false);assert.equal(again.hp,again.maxHP);
  g.level=12;const baron={...CAMP_DEFS.find(c=>c.id==='baron'),kills:0,timer:0,enemyId:0};g.camps.push(baron);g.update(.05);
  assert.ok(baron.enemyId);
}
// 红蓝、龙和男爵都改变真实战斗数值。
{
  const a=new Combat(10),b=new Combat(10);
  a.castQ();b.buffs.blue=60;b.castQ();assert.ok(b.hero.qCD<a.hero.qCD);
  a.hero.invuln=0;b.hero.invuln=0;b.dragons.mountain=1;
  a.hurtHero(50);b.hurtHero(50);assert.ok(b.hero.hp>a.hero.hp);
  a.hero.hp=b.hero.hp=100;a.hero.invuln=b.hero.invuln=10;
  b.dragons.ocean=1;b.hitstop=a.hitstop=0;a.update(.05);b.update(.05);assert.ok(b.hero.hp>a.hero.hp);
  const plain=new Combat(77),fire=new Combat(77),e=plain.enemies[0],f=fire.enemies[0];
  fire.dragons.infernal=1;fire.buffs.baron=60;plain.hurtEnemy(e,10);fire.hurtEnemy(f,10);assert.ok(f.maxHP-f.hp>e.maxHP-e.hp);
  const c=fire.camps.find(c=>c.id==='dragon');
  for(let i=0;i<4;i++)fire.grantCamp(c);
  assert.deepEqual(fire.dragons,{infernal:2,ocean:1,mountain:1,cloud:1});
  const red=new Combat(5);red.buffs.red=60;const target=red.enemies.find(e=>!e.campId);target.hp=target.maxHP=1000;
  red.hurtEnemy(target,1);const before=target.hp;red.hitstop=0;red.update(.05);assert.ok(target.hp<before,'红BUFF灼烧');
  const control=new Combat(3),cloud=new Combat(3);cloud.dragons.cloud=1;
  control.update(.05,{x:1,y:0});cloud.update(.05,{x:1,y:0});assert.ok(cloud.hero.x>control.hero.x);
}
// 主动技能冷却、无敌帧、路线伤害与资源约束。
{
  const g=new Combat(99);g.enemies=[];
  g.spawn(1,790,4140);g.spawn(1,700,2800);
  const [near,remote]=g.enemies,before=remote.hp;
  assert.ok(g.dash(880,4140));assert.equal(g.dash(880,4140),false);
  assert.ok(near.hp<near.maxHP);assert.equal(remote.hp,before);
  assert.equal(g.ultimate(),false);g.hero.energy=100;assert.ok(g.ultimate());assert.equal(g.hero.energy,0);assert.equal(g.ultimate(),false);
  assert.ok(g.windWall());assert.equal(g.windWall(),false);assert.ok(g.hero.shield>0);
}
// 长时刷怪没有91秒强制结束；不同构筑均保持有限数组和可见成长。
for(let seed=1;seed<=12;seed++){
  const g=new Combat(seed);let first=null,lv6=null,lv12=null;
  for(let i=0;i<18000&&g.state!=='dead';i++){
    if(g.state==='upgrade'){
      first??=g.time;if(g.level===6)lv6=g.time;if(g.level===12)lv12=g.time;
      const rank=seed%2?['vamp','lightning','haste','reach','orbit']:['wind','dash','crit','burst','vamp'];
      const choice=g.cards.map((c,i)=>({i,r:rank.includes(c.id)?rank.indexOf(c.id):10})).sort((a,b)=>a.r-b.r)[0];g.select(choice.i);
    }
    if(g.hero.energy>=100)g.ultimate();
    if(g.hero.qCD<=0)g.castQ();if(g.hero.wCD<=0)g.windWall();
    if(g.hero.dashCD<=0&&g.hero.ult<=0){
      const nearest=g.enemies.filter(e=>!e.campId).sort((a,b)=>Math.hypot(a.x-g.hero.x,a.y-g.hero.y)-Math.hypot(b.x-g.hero.x,b.y-g.hero.y))[0];
      if(nearest)g.dash(nearest.x,nearest.y);
    }
    g.update(1/60);
    assert.ok(Number.isFinite(g.hero.hp)&&isWalkable(g.hero.x,g.hero.y));
    assert.ok(g.enemies.length<=78&&g.effects.length<=110&&g.projectiles.length<=24&&g.hazards.length<=15);
  }
  assert.ok(first<4&&lv6<25&&lv12<90,'快节奏成长');
  assert.notEqual(g.state,'win');
  reports.push({seed,time:+g.time.toFixed(1),level:g.level,kills:g.kills,result:g.state,first,lv6,lv12});
}
assert.ok(reports.some(r=>r.time>120),'可以持续探索，不强制90秒结束');
console.log(JSON.stringify({passed:true,camps:CAMP_DEFS.length,reports},null,2));
