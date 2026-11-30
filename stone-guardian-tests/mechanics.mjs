import assert from 'node:assert/strict';
import { session as s, startRun, tick, layout, useSkill, handleAction, returnToCamp, cycleSlot } from '../stone-guardian/defense.js';
import { createScene as createFeedScene } from '../stone-guardian/scenes/feed.js';
const box = { left: 56, top: 196, right: 576, bottom: 1170 };
const archive = { unlocked: 2, best: 0, records: 0, recordRun(...args) { this.records++; this.result = args; } };
let checks = 0;
function test(name, fn) { fn(); checks++; console.log('PASS', name); }
function reset() {
  s.difficulty = 0; s.speed = 1; startRun(archive, 42);
  s.spawns = []; s.projectiles = []; s.monsters = [];
  s.heroes.forEach(h => { h.cd = 999; });
  archive.records = 0;
}
function enemy(type = 'armored', hp = 1000) {
  return { id: 1, type, x: 300, y: 200, progress: .2, r: 20, hp, maxHp: hp,
    speed: 0, slowT: 0, slow: 0, markT: 0, burnT: 0, burnDps: 0, burnOwner: 0, hitT: 0, phase: 1 };
}
function projectile(type, damage = 100) {
  s.projectiles.push({ target: 1, x: 300, y: 200, oldX: 300, oldY: 200,
    speed: 100000, life: 2, type, damage, owner: 0, color: '#fff' });
}
function shot(type, marked = false, frozen = false, hp = 1000) {
  reset(); const m = enemy('armored', hp); m.markT = marked ? 5 : 0; m.slowT = frozen ? 5 : 0;
  s.monsters = [m]; projectile(type); tick(.01, archive, 'detail');
  return { damage: s.heroes[0].damage, m, texts: s.texts.map(t => t.text) };
}
test('护甲与破甲实际不同，游侠标记只提高队友伤害', () => {
  const arrow = shot('archer').damage, cannon = shot('cannon').damage;
  assert.ok(arrow < cannon); assert.equal(cannon, 100);
  assert.equal(shot('archer', true).damage, arrow);
  assert.ok(Math.abs(shot('cannon', true).damage - 115) < .001);
});
test('冰火碎裂提高伤害，浮字与实际伤害一致', () => {
  const plain = shot('mage').damage, frozen = shot('mage', true, true);
  assert.ok(Math.abs(frozen.damage - plain * 1.45 * 1.15) < .001);
  assert.ok(frozen.texts.includes(String(Math.round(frozen.damage))));
});
test('伤害统计只记有效生命，不计过量伤害', () => {
  const result = shot('cannon', false, false, 7);
  assert.equal(result.damage, 7); assert.equal(result.m.hp, 0); assert.equal(s.kills, 1);
});
test('灼烧按秒计伤，20/60/120Hz一致且结束后不多扣血', () => {
  const values = [];
  for (const hz of [20, 60, 120]) {
    reset(); const m = enemy(); m.burnT = 1; m.burnDps = 10; s.monsters = [m];
    for (let n = 0; n < hz * 2; n++) tick(1 / hz, archive, 'detail');
    values.push(1000 - m.hp); assert.equal(m.burnT, 0);
  }
  values.forEach(v => assert.ok(Math.abs(v - 10) < 1e-8));
});
test('首领半血只狂怒一次，召唤四护卫并加速', () => {
  reset(); s.wave = 10; const m = enemy('boss'); m.hp = 400; m.speed = 10;
  s.monsters = [m]; s.monsterSeq = 2; tick(.01, archive, 'detail');
  assert.equal(m.phase, 2); assert.equal(m.speed, 12.8); assert.equal(s.monsters.length, 5);
  tick(.01, archive, 'detail'); assert.equal(s.monsters.length, 5);
});
test('实际击杀首领触发胜利、无漏金章与恰好一次结算', () => {
  reset(); s.wave = 10; s.level = 20; s.monsters = [enemy('boss', 50)]; s.charge = 100;
  assert.equal(useSkill(), true);
  while (s.state === 'levelup') { throw new Error('本用例不应依赖升级选择'); }
  tick(.01, archive, 'detail');
  assert.equal(s.state, 'win'); assert.equal(s.medal, 3); assert.equal(archive.result[5], 3);
  tick(.01, archive, 'detail'); assert.equal(archive.records, 1);
});
test('同一种子、帧序列和操作产生同样结果', () => {
  const outcomes = [];
  for (let i = 0; i < 2; i++) {
    reset(); startRun(archive, 18); s.speed = 1;
    for (let j = 0; j < 200; j++) tick(.05, archive, 'detail');
    outcomes.push(JSON.stringify({ seed: s.seed, hp: s.statueHP, coins: s.coins,
      enemies: s.monsters, cards: s.cards.map(c => c.id), damage: s.heroes.map(h => h.damage) }));
  }
  assert.equal(outcomes[0], outcomes[1]);
});
test('Feed上滑或取消开局不消费点按，手册只在详情开放', () => {
  reset(); s.state = 'ready'; const scene = createFeedScene();
  const app = { box, store: archive, invalidate() {}, vibrate() {} };
  scene.mount(app); const L = layout(box), p = { x: L.primary.x + 30, y: L.primary.y + 30 };
  scene.onPointer('pointerdown', p, { pointerId: 1, clientX: p.x, clientY: p.y, timeStamp: 0 });
  scene.onPointer('pointermove', p, { pointerId: 1, clientX: p.x, clientY: p.y - 100, timeStamp: 50 });
  scene.onPointer('pointerup', p, { pointerId: 1, clientX: p.x, clientY: p.y, timeStamp: 100 });
  assert.equal(s.state, 'ready');
  scene.onPointer('pointerdown', p, { pointerId: 2, clientX: p.x, clientY: p.y, timeStamp: 200 });
  scene.onPointer('pointercancel', p, { pointerId: 2, clientX: p.x, clientY: p.y, timeStamp: 250 });
  assert.equal(s.state, 'ready');
  const help = { x: L.helpButton.x + 20, y: L.helpButton.y + 20 };
  assert.equal(handleAction(help, app, 'feed'), false); assert.equal(s.help, false);
  assert.equal(handleAction(help, app, 'detail'), true); assert.equal(s.help, true);
  scene.unmount();
});
test('支持的安全区内核心热区至少88像素，卡片和底栏无重叠', () => {
  for (const [width, height] of [[400, 900], [520, 974], [660, 1310]]) {
    const b = { left: 30, top: 190, right: 30 + width, bottom: 190 + height }, L = layout(b);
    const groups = [L.slots.map(s => s.rect), L.controls, L.cards, L.topButtons, L.readySlots.map(s => s.rect)];
    for (const group of groups) {
      for (const r of group) {
        assert.ok(r.w >= 88 && r.h >= 88);
        assert.ok(r.x >= b.left && r.y >= b.top && r.x + r.w <= b.right + .001 && r.y + r.h <= b.bottom + .001);
      }
      for (let i = 0; i < group.length; i++) for (let j = i + 1; j < group.length; j++) {
        const a = group[i], c = group[j];
        assert.ok(a.x + a.w <= c.x || c.x + c.w <= a.x || a.y + a.h <= c.y || c.y + c.h <= a.y);
      }
    }
    assert.ok(L.next.y >= L.field.y + L.field.h * .24 + 85);
    assert.ok(L.slots[0].rect.y + 104 <= L.controls[0].y);
  }
});
test('终局回整备重置局内资源，可换阵容且不提前出怪', () => {
  reset(); s.state = 'win'; s.heroes[0].rank = 5; s.ranks.fire = 2; s.coins = 600;
  returnToCamp(archive);
  assert.equal(s.state, 'ready'); assert.equal(s.started, false); assert.equal(s.wave, 0);
  assert.deepEqual(s.spawns, []); assert.deepEqual(s.ranks, {});
  assert.equal(s.coins, 60); assert.equal(s.heroes[0].rank, 1);
  const oldType = s.heroes[0].type; assert.equal(cycleSlot(0), true); assert.notEqual(s.heroes[0].type, oldType);
});
console.log('ALL MECHANICS CHECKS PASS', checks);
