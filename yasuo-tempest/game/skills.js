export const SKILLS = [
  { id: 'wind', name: '双重龙卷', tag: '斩钢闪', desc: '第三刀放出双龙卷；再升一级扩大风暴', color: '#6fe8ff' },
  { id: 'haste', name: '疾风连斩', tag: '剑术', desc: '攻速提升 22%，第五刀追加回旋斩', color: '#82dcff' },
  { id: 'dash', name: '无缝踏前斩', tag: '突进', desc: '突进冷却缩短，穿刺后再斩身后敌人', color: '#66f4d3' },
  { id: 'lightning', name: '雷刃连锁', tag: '雷电', desc: '每三次命中，闪电跳向附近多个敌人', color: '#dab1ff' },
  { id: 'crit', name: '无尽锋芒', tag: '暴击', desc: '暴击率 +18%；暴击爆开一道刀光', color: '#ffcb73' },
  { id: 'vamp', name: '饮血剑', tag: '续航', desc: '斩击回复生命；满血时凝成护盾', color: '#ff8099' },
  { id: 'orbit', name: '护体剑阵', tag: '剑阵', desc: '召唤两把环绕飞剑，持续切割敌群', color: '#b9f5ff' },
  { id: 'burst', name: '绝息风暴', tag: '大招', desc: '大招更快充能，落地引爆全场风刃', color: '#ffc76b' },
  { id: 'reach', name: '横扫千军', tag: '范围', desc: '刀刃范围 +25%，斩击伤害 +18%', color: '#a2ffa4' },
];
export function chooseCards(game) {
  const pool = SKILLS.filter(s => (game.skills[s.id] || 0) < 3);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(game.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, 3);
}
