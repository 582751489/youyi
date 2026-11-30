import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { session as s, startRun, tick, chooseCard, nextWave, resumeFromFeed, trainHero, useSkill, heroStats,
  layout, cycleSlot, xpNeed, togglePause, toggleHelp, rankCost } from '../stone-guardian/defense.js';
import { HERO_ORDER } from '../stone-guardian/game-config.js';
import { createScene as feedScene } from '../stone-guardian/scenes/feed.js';
import { createScene as detailScene } from '../stone-guardian/scenes/detail.js';

function store() {
  return { best: 0, bestWave: 0, coins: 0, unlocked: 2, records: 0,
    recordRun(score, wave, coins, won, difficulty) {
      this.records++; this.best = Math.max(this.best, score); this.bestWave = Math.max(this.bestWave, wave);
      this.coins += coins; this.won = won; this.difficulty = difficulty;
    } };
}
function reset(types = HERO_ORDER, difficulty = 0, seed = 1) {
  s.state = 'ready'; s.heroes = types.map(type => ({ type, rank: 1, cd: 0, flash: 0, damage: 0, kills: 0 }));
  s.difficulty = difficulty;
  const archive = store(); startRun(archive, seed); return archive;
}
layout({ left: 56, top: 196, right: 576, bottom: 1170 });
let checks = 0;
function check(name, fn) { fn(); checks++; console.log('PASS', name); }
check('初始阵容保留，重开清空局内等级与强化', () => {
  reset(); s.state = 'ready'; cycleSlot(0);
  const chosen = s.heroes[0].type; startRun(store(), 1);
  assert.equal(s.heroes[0].type, chosen); s.heroes[0].rank = 4; s.ranks.fire = 2;
  startRun(store(), 2); assert.equal(s.heroes[0].rank, 1); assert.deepEqual(s.ranks, {});
});
check('经验溢出每次扣经验和增加等级，无免费领卡', () => {
  const a = reset(); s.xp = 400; tick(.01, a, 'detail');
  let count = 0, beforeLevel = s.level;
  while (s.state === 'levelup' && count < 30) { chooseCard(0); count++; }
  assert.ok(count < 30); assert.ok(s.xp < xpNeed()); assert.ok(s.level > beforeLevel);
  assert.equal(count, s.level - 1);
});
check('训练扣准确金币，满级与余额不足不可购买', () => {
  reset(); const before = s.coins, cost = rankCost(s.heroes[0]); assert.equal(trainHero(), true);
  assert.equal(s.coins, before - cost); assert.equal(s.heroes[0].rank, 2);
  const rank = s.heroes[0].rank; assert.equal(trainHero(), false); assert.equal(s.heroes[0].rank, rank);
  s.coins = 9999; s.heroes[0].rank = 5; assert.equal(trainHero(), false); assert.equal(s.coins, 9999);
});
check('暂停与手册完全冻结战斗，关闭后恢复', () => {
  const a = reset(); togglePause(); const t = s.time; tick(.05, a, 'detail'); assert.equal(s.time, t);
  togglePause(); tick(.05, a, 'detail'); assert.ok(s.time > t);
  toggleHelp(); const t2 = s.time; tick(.05, a, 'detail'); assert.equal(s.time, t2); toggleHelp();
});
check('安全区切换不改变射程、怪物进度与战斗位置', () => {
  const a = reset(); for (let i = 0; i < 25; i++) tick(.05, a, 'detail');
  const m = s.monsters[0], progress = m.progress, stats = heroStats(s.heroes[0]);
  layout({ left: 30, top: 190, right: 690, bottom: 1500 });
  assert.equal(m.progress, progress); assert.deepEqual(heroStats(s.heroes[0]), stats);
  layout({ left: 56, top: 196, right: 576, bottom: 1170 });
});
check('未充满技能不消耗，充满只释放一次', () => {
  reset(); assert.equal(useSkill(), false); s.charge = 100; assert.equal(useSkill(), true);
  assert.equal(s.charge, 0); assert.equal(useSkill(), false);
});
check('已满级或不适用的卡不进候选池', () => {
  const a = reset(['cannon', 'cannon', 'cannon', 'cannon']);
  s.ranks = { dmg: 4, rate: 4, range: 2, fire: 2, repair: 3, xp: 2, bounty: 2, charge: 3 };
  s.xp = 999; tick(.01, a, 'detail');
  assert.notEqual(s.state, 'levelup'); assert.ok(s.xp < xpNeed());
});
check('第4波返回Feed完全冻结，回详情接续同一波', () => {
  const archive = reset(), box = { left: 56, top: 196, right: 576, bottom: 1170 };
  const app = { box, store: archive, vibrate() {}, invalidate() {} };
  s.wave = 3; s.state = 'between'; nextWave();
  const before = { wave: s.wave, time: s.time, spawnClock: s.spawnClock, coins: s.coins };
  const feed = feedScene(); feed.mount(app); assert.equal(feed.update(.05), false);
  assert.deepEqual({ wave: s.wave, time: s.time, spawnClock: s.spawnClock, coins: s.coins }, before);
  feed.unmount(); const detail = detailScene(); detail.mount(app); detail.update(.05);
  assert.equal(s.wave, 4); assert.ok(s.time > before.time);
});

function cardScore(card, types, seed) {
  const key = card.id;
  const injured = s.statueHP <= 6;
  const score = { dmg: 9, rate: 9, range: 6, multi: 10, fire: 8, frost: 7, crit: 7,
    chain: 6, repair: injured ? 14 : 2, xp: s.wave <= 4 ? 10 : 3, bounty: s.wave <= 4 ? 9 : 3, charge: 5 };
  if (types.every(t => t === 'archer') && key === 'multi') return 13;
  return score[key] + ((seed + s.level) % 3) * .01;
}
function run(types, difficulty, seed, policy = 'smart', mode = 'detail') {
  const archive = reset(types, difficulty, seed);
  let iterations = 0, selections = 0, skills = 0, waveHealth = [], lastCleared = 0;
  let peakMonsters = 0, peakProjectiles = 0, returnedToDetail = false;
  while (!['win', 'over'].includes(s.state) && iterations++ < 24000) {
    if (s.state === 'levelup') {
      let pick = 0;
      if (policy === 'smart') {
        const vals = s.cards.map(c => cardScore(c, types, seed)); pick = vals.indexOf(Math.max(...vals));
      } else if (policy === 'weak') pick = s.cards.findIndex(c => ['repair', 'range', 'xp', 'bounty'].includes(c.id));
      chooseCard(Math.max(0, pick)); selections++;
    }
    if (['smart', 'trainer'].includes(policy) && ['play', 'between'].includes(s.state)) {
      const heroes = s.heroes.map((h, i) => ({ h, i })).sort((a, b) => a.h.rank - b.h.rank || a.h.damage - b.h.damage);
      const candidate = heroes.find(({ h }) => h.rank < 5 && rankCost(h) <= s.coins);
      if (candidate) { s.selected = candidate.i; trainHero(); }
      if (policy === 'smart' && s.state === 'play' && s.charge >= 100 && (s.monsters.length >= 4 || s.monsters.some(m => m.type === 'boss' || m.type === 'elite'))) {
        useSkill(); skills++;
      }
    }
    if (s.clearedWave !== lastCleared) { waveHealth.push([s.clearedWave, s.statueHP]); lastCleared = s.clearedWave; }
    if (s.state === 'feedend') {
      assert.equal(archive.records, 0); assert.equal(s.wave, 3);
      resumeFromFeed(); mode = 'detail'; returnedToDetail = true;
    }
    if (s.state === 'between' && mode === 'detail') nextWave();
    tick(.05, archive, mode);
    peakMonsters = Math.max(peakMonsters, s.monsters.length);
    peakProjectiles = Math.max(peakProjectiles, s.projectiles.length);
    for (const m of s.monsters) assert.ok(Number.isFinite(m.hp) && Number.isFinite(m.progress));
  }
  assert.ok(iterations < 24000, '对局不能死锁');
  assert.equal(archive.records, 1, '结算恰好一次');
  assert.ok(peakMonsters <= 60 && peakProjectiles <= 96);
  const result = { types: types.join(','), difficulty, seed, policy, state: s.state, hp: s.statueHP,
    wave: s.wave, time: Math.round(s.time), score: s.score, level: s.level, selections, skills,
    leaks: s.leaks, coins: s.coins, earned: s.earned, ranks: s.heroes.map(h => h.rank), waveHealth, peakMonsters, peakProjectiles };
  tick(.05, archive, mode); assert.equal(archive.records, 1);
  if (returnedToDetail) assert.ok(s.wave > 3);
  return result;
}
const feed = run(HERO_ORDER, 0, 17, 'smart', 'feed');
console.log('FEED→DETAIL', JSON.stringify(feed));
checks++;
const results = [];
const strategies = [
  ['均衡+操作', HERO_ORDER, 'smart'],
  ['均衡只训练随手选卡', HERO_ORDER, 'trainer'],
  ['均衡无训练技能', HERO_ORDER, 'passive'],
  ['全游侠+操作', Array(4).fill('archer'), 'smart'],
  ['全重炮+操作', Array(4).fill('cannon'), 'smart'],
  ['全炎术+操作', Array(4).fill('mage'), 'smart'],
  ['双输出双控制+操作', ['mage', 'mage', 'frost', 'cannon'], 'smart'],
  ['全霜卫+操作', Array(4).fill('frost'), 'smart'],
];
for (let difficulty = 0; difficulty < 3; difficulty++) {
  for (const [name, types, policy] of strategies) {
    const group = [];
    for (let seed = 1; seed <= 12; seed++) {
      const result = run(types, difficulty, seed, policy); result.strategy = name;
      results.push(result); group.push(result);
    }
    const wins = group.filter(r => r.state === 'win');
    console.log(JSON.stringify({ difficulty, strategy: name, wins: wins.length, total: group.length,
      avgHP: +(group.reduce((a, r) => a + r.hp, 0) / group.length).toFixed(2),
      avgTime: Math.round(group.reduce((a, r) => a + r.time, 0) / group.length),
      avgWave: +(group.reduce((a, r) => a + r.wave, 0) / group.length).toFixed(2) }));
  }
}
const out = process.argv[2];
if (out) writeFileSync(out, JSON.stringify({ checks, feed, results }, null, 2));
console.log('ALL LOGIC CHECKS PASS', checks, '完整对局', results.length + 1);
