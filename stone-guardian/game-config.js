// 战斗使用固定 600×700 逻辑场地，渲染随安全区缩放，切场景不会改变难度。
export const TOTAL_WAVES = 10;
export const FEED_WAVES = 3;
export const HERO_ORDER = ['archer', 'mage', 'frost', 'cannon'];
export const HERO_FORMS = {
  archer: ['林地斥候', '银肩猎手', '逐风游侠', '翡翠领主', '森冠神射'],
  mage: ['火种学徒', '余烬术士', '赤袍导师', '炎冠贤者', '焚天女王'],
  frost: ['雪原守卫', '寒钢骑士', '冰晶卫士', '霜冠统领', '极寒王卫'],
  cannon: ['木轮轻炮', '双轴重炮', '履带战炮', '钢铁堡垒', '熔金巨炮'],
};
export const HERO_TALENTS = {
  archer: [
    { name: '追风双矢', desc: '同时攻击两个目标', short: '双目标齐射' },
    { name: '森冠猎杀', desc: '每三次齐射必定暴击', short: '三次齐射必暴击' },
  ],
  mage: [
    { name: '扩散火环', desc: '火球爆炸范围扩大25%', short: '爆炸范围+25%' },
    { name: '焚天陨火', desc: '每三次攻击释放强化陨火', short: '三次攻击释放陨火' },
  ],
  frost: [
    { name: '冰晶传导', desc: '额外减速一名近邻', short: '减速传导一名近邻' },
    { name: '极寒禁锢', desc: '每四次攻击冻结敌人0.7秒', short: '四次攻击冻结敌人' },
  ],
  cannon: [
    { name: '震荡炮弹', desc: '爆炸范围扩大至48', short: '爆炸范围扩大' },
    { name: '熔金轰击', desc: '每三次攻击爆炸增强并震晕', short: '三次攻击强化震晕' },
  ],
};
export function heroTalent(hero, next = false) {
  if (next) return hero.rank < 3 ? HERO_TALENTS[hero.type][0] : hero.rank < 5 ? HERO_TALENTS[hero.type][1] : null;
  return hero.rank >= 5 ? HERO_TALENTS[hero.type][1] : hero.rank >= 3 ? HERO_TALENTS[hero.type][0] : null;
}
export const HERO_TYPES = {
  archer: { name: '游侠', role: '速射 · 收割', color: '#6fe5be', range: 255, rate: .58, damage: 21, projectileSpeed: 700, kind: 'arrow', cost: 38 },
  mage: { name: '炎术', role: '范围 · 群伤', color: '#ffad69', range: 250, rate: 1.35, damage: 42, projectileSpeed: 460, kind: 'fire', splash: 76, cost: 44 },
  frost: { name: '霜卫', role: '减速 · 控场', color: '#8dcfff', range: 260, rate: 1.16, damage: 22, projectileSpeed: 540, kind: 'frost', slow: .32, cost: 38 },
  cannon: { name: '重炮', role: '破甲 · 重击', color: '#e6bf77', range: 235, rate: 2.35, damage: 48, projectileSpeed: 430, kind: 'shell', splash: 32, cost: 48 },
};
export const MONSTER_TYPES = {
  grunt: { name: '暗影', hp: 68, speed: 78, r: 18, color: '#aa8fc7', reward: 7, xp: 5, statueDmg: 1, armor: 0 },
  swift: { name: '疾行', hp: 48, speed: 126, r: 15, color: '#fb8190', reward: 8, xp: 6, statueDmg: 1, armor: 0 },
  armored: { name: '铁卫', hp: 220, speed: 60, r: 22, color: '#8596aa', reward: 14, xp: 10, statueDmg: 2, armor: .48 },
  elite: { name: '裂隙使者', hp: 950, speed: 57, r: 30, color: '#d990c7', reward: 50, xp: 30, statueDmg: 3, armor: .18 },
  boss: { name: '黑曜君主', hp: 2550, speed: 43, r: 39, color: '#e59470', reward: 160, xp: 65, statueDmg: 5, armor: .25 },
};
export const WAVE_PLANS = {
  1: [{ type: 'grunt', count: 7 }],
  2: [{ type: 'grunt', count: 7 }, { type: 'swift', count: 4 }],
  3: [{ type: 'armored', count: 3 }, { type: 'grunt', count: 7 }],
  4: [{ type: 'swift', count: 10 }, { type: 'armored', count: 3 }],
  5: [{ type: 'elite', count: 1 }, { type: 'grunt', count: 8 }, { type: 'swift', count: 4 }],
  6: [{ type: 'armored', count: 7 }, { type: 'grunt', count: 6 }],
  7: [{ type: 'swift', count: 12 }, { type: 'armored', count: 5 }],
  8: [{ type: 'elite', count: 2 }, { type: 'armored', count: 5 }, { type: 'swift', count: 6 }],
  9: [{ type: 'swift', count: 14 }, { type: 'armored', count: 7 }],
  10: [{ type: 'boss', count: 1 }, { type: 'elite', count: 2 }, { type: 'grunt', count: 10 }],
};
export const WAVE_NAMES = ['', '初临之影', '疾行突袭', '铁甲前锋', '交错攻势', '裂隙使者', '钢铁洪流', '追风之夜', '双生裂隙', '最后防线', '黑曜君主'];
export const WAVE_HINTS = ['', '游侠收割，炎术清理集群', '霜卫减速，炎术命中触发碎裂', '铁卫减伤 48%，重炮无视护甲', '点击阵位训练，提升单名英雄', '精英带领护卫，留好守卫技能', '游侠标记令其他英雄伤害 +15%', '优先攻击临近终点的敌人', '两名精英，兼顾伤害与控制', '守卫技能能打断整波攻势', '君主半血召唤护卫并加速'];
export const DIFFICULTIES = [
  { name: '守卫', hp: 1, speed: 1, score: 1 },
  { name: '试炼', hp: 1.35, speed: 1.08, score: 1.4 },
  { name: '深渊', hp: 1.8, speed: 1.15, score: 2 },
];
