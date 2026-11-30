import assert from 'node:assert/strict';
import { session as s, startRun, trainHero, tick, heroStats } from '../stone-guardian/defense.js';
const store = { unlocked:0, recordRun(){} };
startRun(store,42);
s.coins=10000;
let previous=heroStats(s.heroes[0]).damage;
for(let rank=2;rank<=5;rank++){
  assert.equal(trainHero(),true);
  assert.equal(s.heroes[0].rank,rank);
  assert.equal(s.heroes[0].evolveT,1.4);
  assert.ok(heroStats(s.heroes[0]).damage>previous);previous=heroStats(s.heroes[0]).damage;
}
assert.equal(trainHero(),false);
s.state='between';s.noticeT=0;s.selectedT=0;s.texts=[];s.sparks=[];
assert.equal(tick(.05,store,'detail'),true);
assert.ok(s.heroes[0].evolveT<1.4);
for(const [wave,tier] of [[1,1],[3,1],[4,2],[7,2],[8,3],[10,3]]){
  startRun(store,42);s.wave=wave;s.heroes.forEach(h=>h.cd=999);
  s.spawns=[{type:'grunt',t:0}];tick(.01,store,'detail');
  assert.equal(s.monsters[0].visualTier,tier);
}
startRun(store,42);s.wave=10;s.heroes.forEach(h=>h.cd=999);
s.spawns=[{type:'boss',t:0}];tick(.01,store,'detail');
const boss=s.monsters[0];assert.equal(boss.visualTier,2);
boss.hp=boss.maxHp*.5;tick(.01,store,'detail');
assert.equal(boss.visualTier,3);assert.equal(boss.phase,2);
assert.ok(boss.evolveT>1);assert.equal(s.monsters.length,5);
console.log('PASS 五阶真实训练绑定战力与进化动画、满阶上限、波间动画保活');
console.log('PASS 第1/3/4/7/8/10波怪物阶级与首领半血换形及四护卫');
