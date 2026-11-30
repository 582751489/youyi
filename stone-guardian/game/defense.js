import { TOTAL_WAVES, FEED_WAVES, HERO_TYPES, HERO_ORDER, HERO_FORMS, heroTalent, MONSTER_TYPES, WAVE_PLANS, DIFFICULTIES } from './game-config.js';
import { drawScene } from './presentation.js';

const VW = 600, VH = 700, MAX_PROJECTILES = 96, MAX_MONSTERS = 60;
const PATH = [[.5, 0], [.5, .14], [.15, .26], [.15, .43], [.85, .56], [.85, .73], [.5, .85], [.5, .98]];
const POSTS = [[.18, .66], [.8, .32], [.2, .17], [.82, .87]];
const SEGMENTS = PATH.slice(1).map((p, i) => Math.hypot((p[0] - PATH[i][0]) * VW, (p[1] - PATH[i][1]) * VH));
const PATH_LENGTH = SEGMENTS.reduce((a, b) => a + b, 0);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const session = {
  state: 'ready', started: false, settled: false, recorded: false,
  wave: 0, clearedWave: 0, statueHP: 10, maxHP: 10, shield: 0,
  level: 1, xp: 0, coins: 60, earned: 0, score: 0, kills: 0, leaks: 0, time: 0,
  newBest: false, difficulty: 0, selected: 0, targetMode: 'front',
  heroes: HERO_ORDER.map(type => ({ type, rank: 1, cd: 0, flash: 0, damage: 0, kills: 0 })),
  monsters: [], projectiles: [], spawns: [], texts: [], sparks: [], cards: [],
  ranks: {}, dmgMul: 1, rateMul: 1, rangeMul: 1, xpMul: 1, projCount: 1,
  fire: false, frost: false, charge: 0, furyT: 0,
  spawnClock: 0, bannerT: 0, banner: '', betweenT: 0, chest: null, chestIn: 0,
  monsterSeq: 1, paused: false, speed: 1, help: false, shake: 0,
  notice: '', noticeT: 0, seed: 1, sound: false, selectedT: 0, medal: 0, skillUses: 0,
  corpses: [], combo: 0, maxCombo: 0, comboT: 0, attackCount: 0, talentTriggers: 0,
};
let cache = null, boxKey = '';
let soundSink = null;
export function setSoundSink(fn) { soundSink = fn; }
function sound(kind) { if (session.sound) soundSink?.(kind); }
function rand() {
  session.seed = (Math.imul(session.seed, 1664525) + 1013904223) >>> 0;
  return session.seed / 4294967296;
}
export function inside(p, r) {
  return !!r && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}
function notice(str, color = '#e6bf77') {
  session.notice = str;
  session.noticeColor = color;
  session.noticeT = 2.4;
}
function floating(x, y, value, color, big = false) {
  if (session.texts.length >= 32) session.texts.shift();
  session.texts.push({ x, y, text: String(value), color, big, t: 0 });
}
function spark(x, y, color, size = 35, kind = 'burst') {
  if (session.sparks.length >= 48) session.sparks.shift();
  session.sparks.push({ x, y, color, size, kind, t: 0 });
}
function locate(progress) {
  let d = clamp(progress, 0, 1) * PATH_LENGTH;
  for (let i = 0; i < SEGMENTS.length; i++) {
    if (d <= SEGMENTS[i] || i === SEGMENTS.length - 1) {
      const t = clamp(d / SEGMENTS[i], 0, 1);
      return { x: (PATH[i][0] + (PATH[i + 1][0] - PATH[i][0]) * t) * VW,
        y: (PATH[i][1] + (PATH[i + 1][1] - PATH[i][1]) * t) * VH };
    }
    d -= SEGMENTS[i];
  }
}
export function xpNeed() { return 26 + (session.level - 1) * 20; }
export function rankCost(hero) { return HERO_TYPES[hero.type].cost + (hero.rank - 1) * 65; }
export function heroStats(hero) {
  const cfg = HERO_TYPES[hero.type];
  return { range: cfg.range * session.rangeMul,
    rate: cfg.rate / session.rateMul / (1 + (hero.rank - 1) * .08) / (session.furyT > 0 ? 1.5 : 1),
    damage: cfg.damage * session.dmgMul * (1 + (hero.rank - 1) * .3),
    speed: cfg.projectileSpeed, color: cfg.color, kind: cfg.kind };
}
export function startRun(store = {}, seed, prepareOnly = false) {
  const lineup = session.heroes.map(h => h.type);
  const difficulty = clamp(session.difficulty, 0, Math.min(2, store.unlocked || 0));
  Object.assign(session, {
    state: 'play', started: true, settled: false, recorded: false, wave: 0, clearedWave: 0,
    statueHP: 10, maxHP: 10, shield: 0, level: 1, xp: 0, coins: 60, earned: 0,
    score: 0, kills: 0, leaks: 0, time: 0, newBest: false, difficulty, medal: 0, skillUses: 0,
    dmgMul: 1, rateMul: 1, rangeMul: 1, xpMul: 1, projCount: 1, fire: false, frost: false,
    charge: 35, furyT: 0, spawnClock: 0, bannerT: 0, betweenT: 0, monsterSeq: 1,
    selected: 0, targetMode: 'front', paused: false, help: false, shake: 0, noticeT: 0,
    monsters: [], projectiles: [], spawns: [], texts: [], sparks: [], cards: [], ranks: {},
    corpses: [], combo: 0, maxCombo: 0, comboT: 0, attackCount: 0, talentTriggers: 0,
    chest: null, chestIn: 0, seed: seed === undefined ? (Date.now() ^ (Math.random() * 0xffffffff)) >>> 0 : seed >>> 0,
    heroes: lineup.map(type => ({ type, rank: 1, cd: 0, flash: 0, shots: 0, talentT: 0, damage: 0, kills: 0, targetMode: type === 'cannon' ? 'strong' : 'front' })),
  });
  if (prepareOnly) { session.state = 'ready'; session.started = false; }
  else startWave(1);
}
export function returnToCamp(store) { startRun(store, undefined, true); }
function startWave(n) {
  session.wave = n;
  session.state = 'play';
  session.spawnClock = 0;
  session.projectiles.length = 0;
  session.banner = n === 10 ? '黑曜君主降临' : '第 ' + n + ' 波';
  session.bannerT = 1.8;
  session.chest = null;
  session.chestIn = n === 2 || n === 5 || n === 8 ? 5 : 0;
  const groups = WAVE_PLANS[n];
  const types = [];
  // 混合出怪，避免先清完一种怪物才看见另一种，且保留首个精英/Boss登场。
  for (const g of groups) for (let i = 0; i < g.count; i++) types.push(g.type);
  for (let i = types.length - 1; i > 1; i--) {
    const j = 1 + Math.floor(rand() * i);
    [types[i], types[j]] = [types[j], types[i]];
  }
  const gap = Math.max(.38, .92 - n * .04);
  session.spawns = types.map((type, i) => ({ type, t: .7 + i * gap }));
  sound(n === 5 || n === 10 ? 'boss' : 'wave');
}
export function resumeFromFeed() {
  if (session.state === 'feedend') { session.state = 'between'; session.betweenT = 0; }
}
export function nextWave() {
  if (session.state !== 'between') return false;
  startWave(session.wave + 1);
  return true;
}
function spawn(type, progress = 0) {
  if (session.monsters.length >= MAX_MONSTERS) return;
  const cfg = MONSTER_TYPES[type], d = DIFFICULTIES[session.difficulty];
  const hp = Math.round(cfg.hp * (1 + (session.wave - 1) * .085) * d.hp);
  const pos = locate(progress);
  session.monsters.push({ id: session.monsterSeq++, type, ...pos, progress, r: cfg.r,
    hp, maxHp: hp, speed: cfg.speed * d.speed * (1 + (session.wave - 1) * .018),
    visualTier: type === 'boss' ? 2 : session.wave <= 3 ? 1 : session.wave <= 7 ? 2 : 3,
    face: 1, evolveT: 0, freezeT: 0, windup: 0, castClock: 9,
    slowT: 0, slow: 0, markT: 0, burnT: 0, burnDps: 0, burnOwner: 0, hitT: 0, phase: 1 });
}
const CARDS = [
  { id: 'dmg', title: '战意铭文', desc: '全体伤害 +18%', tag: '通用', cap: 4, apply() { session.dmgMul *= 1.18; } },
  { id: 'rate', title: '疾风誓约', desc: '全体攻速 +15%', tag: '通用', cap: 4, apply() { session.rateMul *= 1.15; } },
  { id: 'range', title: '远见之眼', desc: '全体射程 +12%', tag: '覆盖', cap: 2, apply() { session.rangeMul *= 1.12; } },
  { id: 'multi', title: '分裂箭矢', desc: '游侠多打 1 个目标，副箭 55% 伤害', tag: '游侠', cap: 2, eligible: () => has('archer'), apply() { session.projCount++; } },
  { id: 'fire', title: '余烬契约', desc: '炎术与重炮附加 3 秒灼烧', tag: '炎术 / 重炮', cap: 2, eligible: () => has('mage') || has('cannon'), apply() { session.fire = true; } },
  { id: 'frost', title: '永冻之心', desc: '霜卫减速再加 10%，持续 +1 秒', tag: '霜卫', cap: 2, eligible: () => has('frost'), apply() { session.frost = true; } },
  { id: 'crit', title: '猎手直觉', desc: '游侠暴击率 +15%，暴击双倍伤害', tag: '游侠', cap: 3, eligible: () => has('archer'), apply() {} },
  { id: 'chain', title: '霜纹传导', desc: '霜卫命中额外减速 1 名近邻', tag: '霜卫', cap: 2, eligible: () => has('frost'), apply() {} },
  { id: 'repair', title: '磐石之誓', desc: '回复 3 点生命，获得 1 层护盾', tag: '守卫', cap: 3, eligible: () => session.statueHP < session.maxHP || session.shield < 2,
    apply() { session.statueHP = Math.min(session.maxHP, session.statueHP + 3); session.shield = Math.min(2, session.shield + 1); } },
  { id: 'xp', title: '智慧火种', desc: '后续经验 +22%', tag: '成长', cap: 2, eligible: () => session.wave < 8, apply() { session.xpMul *= 1.22; } },
  { id: 'bounty', title: '丰收契约', desc: '后续击杀金币 +25%', tag: '经济', cap: 2, eligible: () => session.wave < 8, apply() {} },
  { id: 'charge', title: '星火共鸣', desc: '技能充能效率 +25%', tag: '守卫技能', cap: 3, apply() {} },
];
function has(type) { return session.heroes.some(h => h.type === type); }
function rollCards() {
  const pool = CARDS.filter(c => (session.ranks[c.id] || 0) < c.cap && (!c.eligible || c.eligible()));
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  // 每轮至少提供一种直接提升战力的选项，避免连续抽到三张经济/修复卡。
  const attack = pool.find(c => ['dmg', 'rate', 'multi', 'fire', 'crit'].includes(c.id));
  if (!attack) return pool.slice(0, 3);
  return [attack, ...pool.filter(c => c !== attack).slice(0, 2)];
}
function checkLevel() {
  if (session.state !== 'play' || session.xp < xpNeed()) return;
  const cards = rollCards();
  if (!cards.length) { session.xp = Math.min(session.xp, xpNeed() - 1); return; }
  session.xp -= xpNeed();
  session.level++;
  session.cards = cards;
  session.state = 'levelup';
  sound('upgrade');
}
export function chooseCard(index) {
  if (session.state !== 'levelup' || !session.cards[index]) return false;
  const card = session.cards[index];
  session.ranks[card.id] = (session.ranks[card.id] || 0) + 1;
  card.apply();
  session.cards = [];
  session.state = 'play';
  notice(card.title + '已生效');
  sound('confirm');
  // 每次溢出升级都真实扣除经验并增加等级，杜绝免费连续领卡。
  checkLevel();
  return true;
}
export function cycleSlot(index) {
  if (session.state !== 'ready') return false;
  const h = session.heroes[index];
  if (!h) return false;
  h.type = HERO_ORDER[(HERO_ORDER.indexOf(h.type) + 1) % HERO_ORDER.length];
  session.selected = index;
  notice(HERO_TYPES[h.type].name + ' · ' + HERO_TYPES[h.type].role);
  sound('select');
  return true;
}
export function selectSlot(index) {
  if (!session.heroes[index]) return false;
  session.selected = index;
  session.selectedT = 3.5;
  sound('select');
  return true;
}
export function trainHero() {
  if (!['play', 'between'].includes(session.state)) return false;
  const h = session.heroes[session.selected], cost = rankCost(h);
  if (h.rank >= 5) { notice('这名英雄已达 5 级'); return false; }
  if (session.coins < cost) { notice('还差 ' + (cost - session.coins) + ' 金币', '#fb8190'); sound('deny'); return false; }
  session.coins -= cost; h.rank++; h.flash = .4; h.evolveT = 1.4; session.selectedT = 3.5;
  notice(HERO_FORMS[h.type][h.rank - 1] + ' · ' + h.rank + '阶进化');
  if (h.rank === 3 || h.rank === 5) notice('觉醒 ' + heroTalent(h).name + ' · ' + heroTalent(h).short);
  sound('upgrade');
  return true;
}
export function changeTarget() {
  if (!['play', 'between'].includes(session.state)) return false;
  const h = session.heroes[session.selected];
  h.targetMode = h.targetMode === 'strong' ? 'front' : 'strong';
  notice(HERO_TYPES[h.type].name + '优先攻击' + (h.targetMode === 'strong' ? '高血量目标' : '临近终点目标'));
  return true;
}
export function cycleDifficulty(store) {
  if (!['ready', 'win', 'over'].includes(session.state)) return false;
  const unlocked = clamp(store.unlocked || 0, 0, 2);
  if (!unlocked) { notice('守卫难度通关后解锁试炼'); return false; }
  session.difficulty = (session.difficulty + 1) % (unlocked + 1);
  notice(DIFFICULTIES[session.difficulty].name + ' · 敌人生命 ×' + DIFFICULTIES[session.difficulty].hp);
  return true;
}
export function togglePause() {
  if (!['play', 'between', 'levelup'].includes(session.state)) return false;
  session.paused = !session.paused;
  session.help = false;
  return true;
}
export function toggleHelp() {
  session.help = !session.help;
  return true;
}
export function toggleSpeed() {
  session.speed = session.speed === 1 ? 2 : 1;
  return true;
}
export function toggleSound() {
  session.sound = !session.sound;
  sound('confirm');
  return true;
}
export function useSkill() {
  if (session.state !== 'play') return false;
  if (session.charge < 100) { notice('守卫技能充能 ' + Math.floor(session.charge) + '%'); return false; }
  session.charge = 0; session.furyT = 4; session.shake = .24; session.skillUses++;
  for (const m of session.monsters.slice()) {
    if (m.windup > 0) {
      m.windup = 0; m.castClock = 9;
      floating(m.x, m.y - 35, '蓄力打断', '#ffe6a3', true);
    }
    hit(m, 95 + session.level * 14, 'skill', -1);
    if (m.hp > 0) { m.slowT = Math.max(m.slowT, 3); m.slow = Math.max(m.slow, .55); }
  }
  spark(300, 370, '#e6bf77', 340);
  notice('星陨守卫 · 全场打击与减速');
  sound('skill');
  checkLevel();
  return true;
}
function targetFor(hero, post, exclude = []) {
  let best = null;
  const fresh = hero.type === 'frost' && session.monsters.some(m =>
    m.slowT < .5 && !exclude.includes(m.id) && Math.hypot(m.x - post.x, m.y - post.y) <= heroStats(hero).range);
  for (const m of session.monsters) {
    if (exclude.includes(m.id) || Math.hypot(m.x - post.x, m.y - post.y) > heroStats(hero).range) continue;
    if (fresh && m.slowT >= .5) continue;
    const value = hero.targetMode === 'strong' ? m.hp : m.progress;
    if (!best || value > (hero.targetMode === 'strong' ? best.hp : best.progress)) best = m;
  }
  return best;
}
function fireHero(hero, i) {
  const post = { x: POSTS[i][0] * VW, y: POSTS[i][1] * VH }, stats = heroStats(hero);
  const primary = targetFor(hero, post);
  if (!primary) return false;
  hero.face = primary.x >= post.x ? 1 : -1;
  hero.shots = (hero.shots || 0) + 1; session.attackCount++;
  const empowered = hero.rank >= 5 && hero.shots % (hero.type === 'frost' ? 4 : 3) === 0;
  if (empowered) {
    hero.talentT = .7; session.talentTriggers++;
    spark(post.x, post.y, stats.color, 48, 'rune');
  }
  const ids = [];
  const count = hero.type === 'archer' ? session.projCount + (hero.rank >= 3 ? 1 : 0) : 1;
  for (let j = 0; j < count; j++) {
    const target = j === 0 ? primary : targetFor(hero, post, ids);
    if (!target) break;
    ids.push(target.id);
    const crit = hero.type === 'archer' && (empowered || rand() < (session.ranks.crit || 0) * .15);
    if (session.projectiles.length >= MAX_PROJECTILES) break;
    session.projectiles.push({ x: post.x, y: post.y, oldX: post.x, oldY: post.y, target: target.id,
      type: hero.type, rank: hero.rank, owner: i, damage: stats.damage * (j ? .55 : 1) * (crit ? 2 : 1),
      speed: stats.speed, color: stats.color, life: 2.5, age: 0, oldAge: 0, crit, empowered });
  }
  hero.flash = .14;
  sound(hero.type === 'cannon' ? 'cannon' : hero.type === 'mage' ? 'fireball' : hero.type === 'frost' ? 'ice' : 'shot');
  return true;
}
function hit(m, amount, kind, owner) {
  if (m.hp <= 0 || !session.monsters.includes(m)) return 0;
  const armor = kind === 'cannon' || kind === 'skill' || kind === 'burn' ? 0 : MONSTER_TYPES[m.type].armor;
  const damage = Math.min(m.hp, Math.max(0, amount * (1 - armor) * (m.markT > 0 && kind !== 'archer' ? 1.15 : 1)));
  m.hp -= damage; m.hitT = .12;
  if (owner >= 0) session.heroes[owner].damage += damage;
  if (m.hp <= 0) kill(m, owner);
  return damage;
}
function kill(m, owner) {
  const idx = session.monsters.indexOf(m);
  if (idx < 0) return;
  session.monsters.splice(idx, 1);
  if (session.corpses.length >= 12) session.corpses.shift();
  session.corpses.push({ ...m, hitT: 0, t: 0 });
  session.combo = session.comboT > 0 ? session.combo + 1 : 1;
  session.comboT = 1.6; session.maxCombo = Math.max(session.maxCombo, session.combo);
  const cfg = MONSTER_TYPES[m.type];
  const money = Math.round(cfg.reward * (1 + (session.ranks.bounty || 0) * .25));
  session.coins += money; session.earned += money; session.kills++;
  session.score += Math.round(cfg.reward * 10 * DIFFICULTIES[session.difficulty].score);
  session.xp += Math.round(cfg.xp * session.xpMul);
  session.charge = Math.min(100, session.charge + 4 * (1 + (session.ranks.charge || 0) * .25));
  if (owner >= 0) session.heroes[owner].kills++;
  if (m.type === 'elite' || m.type === 'boss' || session.kills % 3 === 0)
    floating(m.x, m.y - 16, '+' + money, '#e6bf77');
  if (session.combo === 3 || session.combo % 5 === 0) floating(m.x, m.y - 44, session.combo + ' 连斩', '#ffe4a0', true);
  spark(m.x, m.y, cfg.color, cfg.r * 1.7);
  sound(m.type === 'boss' || m.type === 'elite' ? 'bosskill' : 'kill');
}
function applyHit(p, m) {
  const cfg = HERO_TYPES[p.type], x = m.x, y = m.y;
  const rank = p.rank || 1;
  const shatter = p.type === 'mage' && m.slowT > 0;
  const damage = p.damage * (shatter ? 1.45 : 1) * (p.empowered && p.type === 'mage' ? 1.35 : 1);
  const actual = hit(m, damage, p.type, p.owner);
  floating(x, y - 12, Math.round(actual), p.crit ? '#ffe4a0' : '#f5eee1', p.crit);
  if (p.type === 'archer' && m.hp > 0) m.markT = 3;
  if (shatter) { spark(x, y, '#dec9ff', 60); sound('confirm'); }
  if (p.type === 'frost') {
    m.slow = Math.max(m.slow, .32 + (session.ranks.frost || 0) * .1);
    m.slowT = Math.max(m.slowT, 3.2 + (session.ranks.frost || 0));
    if (p.empowered && m.hp > 0) { m.freezeT = Math.max(m.freezeT || 0, .7); spark(x, y, '#b9f4ff', 55, 'frost'); }
    let count = (session.ranks.chain || 0) + (rank >= 3 ? 1 : 0);
    for (const other of session.monsters) {
      if (!count || other === m || Math.hypot(other.x - x, other.y - y) > 110) continue;
      other.slow = Math.max(other.slow, .32); other.slowT = Math.max(other.slowT, 3.2); count--;
      spark(other.x, other.y, '#8dcfff', 25);
    }
  }
  const splash = p.type === 'mage' ? cfg.splash * (rank >= 3 ? 1.25 : 1) * (p.empowered ? 1.25 : 1) :
    p.type === 'cannon' ? (rank >= 3 ? 48 : cfg.splash) * (p.empowered ? 1.5 : 1) : 0;
  if (splash) {
    for (const other of session.monsters.slice()) {
      if (other !== m && Math.hypot(other.x - x, other.y - y) <= splash) {
        hit(other, damage * (p.type === 'mage' ? .75 : .5), p.type, p.owner);
        if (p.empowered && p.type === 'cannon' && other.hp > 0) other.freezeT = Math.max(other.freezeT || 0, .35);
      }
    }
    if (p.empowered && p.type === 'cannon' && m.hp > 0) m.freezeT = Math.max(m.freezeT || 0, .35);
    spark(x, y, cfg.color, splash, p.type === 'mage' ? 'fire' : 'shell');
  } else {
    spark(x, y, cfg.color, p.type === 'archer' ? 17 : 24, p.type === 'archer' ? 'slash' : 'frost');
  }
  if ((p.type === 'mage' || p.type === 'cannon') && session.fire && m.hp > 0) {
    m.burnT = 3; m.burnDps = p.damage * .12 * session.ranks.fire; m.burnOwner = p.owner;
  }
}
function updateProjectiles(dt) {
  for (let i = session.projectiles.length - 1; i >= 0; i--) {
    const p = session.projectiles[i];
    const target = session.monsters.find(m => m.id === p.target);
    p.oldAge = p.age || 0; p.age = p.oldAge + dt;
    p.life -= dt;
    if (!target || p.life <= 0) { session.projectiles.splice(i, 1); continue; }
    const dx = target.x - p.x, dy2 = target.y - p.y, d = Math.hypot(dx, dy2);
    p.oldX = p.x; p.oldY = p.y;
    // 到达判定覆盖这一帧运动距离，低帧率和高速弹体不会穿过目标。
    if (d <= p.speed * dt + target.r) {
      applyHit(p, target); session.projectiles.splice(i, 1);
    } else { p.x += dx / d * p.speed * dt; p.y += dy2 / d * p.speed * dt; }
  }
}
function updateMonsters(dt) {
  for (const m of session.monsters.slice()) {
    m.hitT = Math.max(0, m.hitT - dt);
    m.markT = Math.max(0, m.markT - dt);
    m.slowT = Math.max(0, m.slowT - dt);
    if (m.slowT === 0) m.slow = 0;
    if (m.burnT > 0) {
      const burning = Math.min(dt, m.burnT);
      m.burnT = Math.max(0, m.burnT - dt);
      hit(m, m.burnDps * burning, 'burn', m.burnOwner);
    }
    if (m.hp <= 0) continue;
    if (m.type === 'boss' && m.phase === 1 && m.hp <= m.maxHp * .5) {
      m.phase = 2; m.speed *= 1.28; m.visualTier = 3; m.evolveT = 1.4; m.windup = 1.8; m.castClock = 9;
      session.banner = '君主狂怒 · 护卫来袭'; session.bannerT = 2;
      for (let j = 0; j < 4; j++) spawn('grunt', Math.max(0, m.progress - .025 * (j + 1)));
      sound('boss');
    }
    // 冻结按实际剩余时间扣除，低帧率也不会多冻结一整帧。
    const frozen = Math.min(dt, m.freezeT || 0);
    m.freezeT = Math.max(0, (m.freezeT || 0) - dt);
    const mobileDt = dt - frozen;
    if (m.type === 'boss' && m.phase === 2) {
      if (m.windup > 0) {
        m.windup = Math.max(0, m.windup - mobileDt);
        if (!m.windup) {
          for (const h of session.heroes) h.cd = Math.max(h.cd, .9);
          spark(m.x, m.y, '#ff8767', 190, 'shell');
          session.shake = .16; notice('君主冲击 · 英雄短暂被震退', '#fb8190');
          sound('boss');
        }
      } else {
        m.castClock = Math.max(0, (m.castClock || 9) - mobileDt);
        if (!m.castClock) m.windup = 1.8;
      }
    }
    m.progress += m.speed * (1 - m.slow) * mobileDt / PATH_LENGTH;
    const p = locate(m.progress); m.face = p.x < m.x ? -1 : p.x > m.x ? 1 : m.face;
    m.x = p.x; m.y = p.y; m.evolveT = Math.max(0, (m.evolveT || 0) - dt);
    if (m.progress >= 1) {
      const damage = MONSTER_TYPES[m.type].statueDmg;
      const absorbed = Math.min(session.shield, damage);
      session.shield -= absorbed;
      session.statueHP = Math.max(0, session.statueHP - (damage - absorbed));
      session.leaks++; session.shake = .3;
      session.monsters.splice(session.monsters.indexOf(m), 1);
      floating(300, 610, absorbed === damage ? '护盾抵挡' : '-' + (damage - absorbed), '#fb8190', true);
      sound('hurt');
      if (session.statueHP === 0) { settle('over'); return; }
    }
  }
}
function settle(state) {
  if (session.settled) return;
  session.state = state; session.settled = true; session.projectiles.length = 0;
  session.paused = false; session.help = false;
  session.medal = state === 'win' ? (session.leaks === 0 ? 3 : session.statueHP >= 6 ? 2 : 1) : 0;
  sound(state === 'win' ? 'win' : 'lose');
}
function finishRun(store) {
  if (session.recorded) return;
  session.recorded = true;
  const prev = store.best || 0;
  store.recordRun(session.score, session.clearedWave, session.earned, session.state === 'win', session.difficulty, session.medal);
  session.newBest = session.score > prev;
}
function clearWave(mode) {
  session.clearedWave = session.wave;
  const reward = 20 + session.wave * 4;
  session.coins += reward; session.earned += reward;
  session.score += 100 * session.wave;
  notice('第 ' + session.wave + ' 波守住 · +' + reward + ' 金币');
  if (session.wave >= TOTAL_WAVES) { settle('win'); return; }
  session.state = mode === 'feed' && session.wave >= FEED_WAVES ? 'feedend' : 'between';
  session.betweenT = mode === 'feed' ? 4 : 0;
  session.projectiles.length = 0; session.chest = null;
  sound('clear');
}
export function tapChest() {
  if (!session.chest || session.state !== 'play') return false;
  session.chest = null;
  const reward = 35 + session.wave * 3;
  session.coins += reward; session.earned += reward;
  session.charge = Math.min(100, session.charge + 25);
  notice('补给收下 · +' + reward + ' 金币 · +25 充能');
  sound('chest');
  return true;
}
export function tick(realDt, store, mode) {
  const elapsed = clamp(realDt, 0, .05);
  if (session.paused || session.help) return false;
  session.noticeT = Math.max(0, session.noticeT - elapsed);
  session.shake = Math.max(0, session.shake - elapsed);
  session.selectedT = Math.max(0, session.selectedT - elapsed);
  session.bannerT = Math.max(0, session.bannerT - elapsed);
  session.comboT = Math.max(0, session.comboT - elapsed * session.speed);
  if (!session.comboT) session.combo = 0;
  for (const h of session.heroes) {
    h.evolveT = Math.max(0, (h.evolveT || 0) - elapsed);
    h.flash = Math.max(0, h.flash - elapsed);
    h.talentT = Math.max(0, (h.talentT || 0) - elapsed);
  }
  for (let i = session.corpses.length - 1; i >= 0; i--) {
    session.corpses[i].t += elapsed;
    if (session.corpses[i].t >= .45) session.corpses.splice(i, 1);
  }
  for (const array of [session.texts, session.sparks]) for (let i = array.length - 1; i >= 0; i--) {
    array[i].t += elapsed;
    if (array[i].t >= (array === session.texts ? .85 : .55)) array.splice(i, 1);
  }
  let active = session.texts.length > 0 || session.sparks.length > 0 || session.corpses.length > 0 || session.noticeT > 0 || session.selectedT > 0 || session.heroes.some(h => h.evolveT > 0 || h.flash > 0);
  if (session.state === 'between') {
    if (mode === 'feed') {
      // 从详情页切回 Feed 不让后续第 4 波在信息流偷偷继续。
      if (session.wave >= FEED_WAVES) { session.state = 'feedend'; return true; }
      session.betweenT = session.betweenT || 4;
      session.betweenT -= elapsed;
      if (session.betweenT <= 0) nextWave();
      return true;
    }
    return active;
  }
  if (session.state !== 'play') return active;
  // 双倍速用两个固定上限子步，碰撞精度与普通速度一致。
  for (let step = 0; step < session.speed; step++) {
    if (session.state !== 'play') break;
    const dt = elapsed;
    session.time += dt; session.spawnClock += dt;
    session.charge = Math.min(100, session.charge + dt * 1.2 * (1 + (session.ranks.charge || 0) * .25));
    session.furyT = Math.max(0, session.furyT - dt);
    while (session.spawns.length && session.spawns[0].t <= session.spawnClock) spawn(session.spawns.shift().type);
    updateMonsters(dt);
    if (session.state === 'over') { finishRun(store); break; }
    for (let i = 0; i < session.heroes.length; i++) {
      const hero = session.heroes[i];
      hero.cd = Math.max(0, hero.cd - dt);
      if (!hero.cd && fireHero(hero, i)) hero.cd = heroStats(hero).rate;
    }
    updateProjectiles(dt);
    if (session.chestIn > 0) {
      session.chestIn -= dt;
      if (session.chestIn <= 0) session.chest = { x: 310, y: 340, t: 14, phase: 0 };
    }
    if (session.chest) {
      session.chest.t -= dt; session.chest.phase += dt * 3;
      if (session.chest.t <= 0) session.chest = null;
    }
    checkLevel();
    // 最后一个怪物带来升级时先让玩家选卡，之后再结算波次。
    if (session.state === 'play' && !session.monsters.length && !session.spawns.length) {
      clearWave(mode);
      if (session.state === 'win') finishRun(store);
    }
  }
  return true;
}
export function resetLayout() { cache = null; boxKey = ''; }
export function layout(box) {
  const key = [box.left, box.top, box.right, box.bottom].join(',');
  if (cache && key === boxKey) return cache;
  boxKey = key;
  const w = box.right - box.left, h = box.bottom - box.top;
  const headerH = 154, footerH = 344;
  const field = { x: box.left + 4, y: box.top + headerH, w: w - 8, h: Math.max(170, h - headerH - footerH) };
  const world = (x, y) => ({ x: field.x + x / VW * field.w, y: field.y + y / VH * field.h });
  const path = PATH.map(p => world(p[0] * VW, p[1] * VH));
  const posts = POSTS.map(p => world(p[0] * VW, p[1] * VH));
  const slotW = (w - 24) / 4, slotY = box.bottom - 206;
  const slots = posts.map((p, i) => ({ ...p, w: slotW, h: 104,
    rect: { x: box.left + i * (slotW + 8), y: slotY, w: slotW, h: 104 } }));
  const third = (w - 16) / 3;
  const controls = Array.from({ length: 3 }, (_, i) => ({ x: box.left + i * (third + 8), y: box.bottom - 94, w: third, h: 88 }));
  const primary = { x: box.left + 16, y: box.top + h * .72, w: w - 32, h: 108 };
  const cardH = clamp(h * .13, 132, 158), cardGap = 18;
  const cardTop = box.top + Math.max(170, (h - (cardH * 3 + cardGap * 2)) * .5);
  const cards = Array.from({ length: 3 }, (_, i) => ({ x: box.left + 12, y: cardTop + i * (cardH + cardGap), w: w - 24, h: cardH }));
  const topBtnW = 88;
  const topButtons = Array.from({ length: 3 }, (_, i) => ({ x: box.right - (3 - i) * topBtnW, y: box.top, w: topBtnW, h: 88 }));
  const secondary = { x: box.left + 16, y: primary.y + 120, w: (w - 44) / 2, h: 88 };
  const helpButton = { x: secondary.x + secondary.w + 12, y: secondary.y, w: secondary.w, h: 88 };
  const close = { x: box.left + 16, y: box.bottom - 114, w: w - 32, h: 100 };
  const next = { x: box.left + 16, y: field.y + Math.max(field.h * .43, field.h * .24 + 170), w: w - 32, h: 104 };
  const readySlots = slots.map(s => ({ ...s, rect: { ...s.rect, y: primary.y - 138 } }));
  return cache = { box, field, path, posts, slots, controls, primary, cards, topButtons, secondary, helpButton,
    close, next, readySlots, world, cx: (box.left + box.right) / 2, width: w, height: h };
}
function ensureLayout() { return cache || layout({ left: 56, top: 196, right: 576, bottom: 1170 }); }
export function primaryRect(box) { return layout(box).primary; }
export function slotAt(p) {
  return ensureLayout().slots.findIndex(s => inside(p, s.rect) || Math.hypot(p.x - s.x, p.y - s.y) <= 46);
}
export function cardAt(p) { return session.state === 'levelup' ? ensureLayout().cards.findIndex(r => inside(p, r)) : -1; }
export function chestHit(p) {
  if (!session.chest) return false;
  const pos = ensureLayout().world(session.chest.x, session.chest.y);
  return Math.abs(p.x - pos.x) <= 48 && Math.abs(p.y - pos.y) <= 48;
}
// 返回是否消费点按；Feed 的状态主按钮仍由 Feed 场景处理 down/up。
export function handleAction(p, app, mode) {
  const L = layout(app.box);
  if (mode === 'feed' && session.wave > FEED_WAVES) return false;
  if (session.help || session.paused) {
    if (mode === 'feed') {
      if (inside(p, L.topButtons[2])) return togglePause();
      return false;
    }
    if (inside(p, L.close)) { session.help = false; session.paused = false; return true; }
    return false;
  }
  const panel = ['ready', 'over', 'win', 'feedend'].includes(session.state);
  if (panel) {
    if (mode === 'detail' && inside(p, L.helpButton)) return toggleHelp();
    if (inside(p, L.secondary) && session.state !== 'feedend') return cycleDifficulty(app.store);
    if (session.state === 'ready') {
      const i = L.readySlots.findIndex(s => inside(p, s.rect));
      if (i >= 0) return cycleSlot(i);
    }
    return false;
  }
  if (session.state === 'levelup') {
    const idx = cardAt(p);
    return idx >= 0 ? chooseCard(idx) : false;
  }
  for (let i = 0; i < 3; i++) if (inside(p, L.topButtons[i])) {
    return i === 0 ? toggleSpeed() : i === 1 ? toggleSound() : togglePause();
  }
  if (session.state === 'between' && inside(p, L.next)) return nextWave();
  if (session.state === 'play' && chestHit(p)) return tapChest();
  const slot = slotAt(p);
  if (slot >= 0) return selectSlot(slot);
  for (let i = 0; i < 3; i++) if (inside(p, L.controls[i])) {
    if (i === 0) return trainHero() || true;
    if (i === 1) return changeTarget();
    if (i === 2) return useSkill() || true;
  }
  return false;
}
export function draw(ctx, app, mode, pressed) {
  drawScene(ctx, app, mode, pressed, session, app.box ? layout(app.box) : null, { xpNeed: xpNeed(), rankCost, heroStats });
}
