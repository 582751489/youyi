import { art } from './art-assets.js';
import { HERO_ORDER, HERO_TYPES } from './game-config.js';
const TAU = Math.PI * 2;
let monsterFlashImage = null;
function ellipse(c, x, y, rx, ry, color) {
  c.fillStyle = color; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fill();
}
function sprite(c, name, col, row, sw, sh, x, feet, height, face = 1, tilt = 0) {
  const image = name === 'monsterFlash' ? monsterFlashImage : art[name];
  if (!image) return false;
  const width = height * sw / sh;
  c.save(); c.translate(x, feet); c.scale(face, 1); c.rotate(tilt);
  c.drawImage(image, col * sw, row * sh, sw, sh, -width / 2, -height, width, height);
  c.restore(); return true;
}
export function drawHeroArt(c, x, feet, h, height, time = 0, portrait = false) {
  const rank = h.rank || 1, color = HERO_TYPES[h.type].color;
  if (!art.heroes) return false;
  if (!portrait) {
    ellipse(c, x, feet - 2, height * .26, height * .075, '#0a180b88');
    if (rank >= 4) {
      ellipse(c, x, feet - 3, height * .32, height * .10, color + '28');
      c.strokeStyle = color + '88'; c.lineWidth = 1.5;
      c.beginPath(); c.ellipse(x, feet - 3, height * .32, height * .10, 0, 0, TAU); c.stroke();
    }
    if (h.talentT > 0) {
      c.strokeStyle = color; c.lineWidth = 3;
      c.beginPath(); c.ellipse(x, feet - 3, height * (.30 + (1 - h.talentT / .7) * .3), height * .12, 0, 0, TAU); c.stroke();
    }
    if (h.evolveT > 0) {
      const t = h.evolveT / 1.4;
      const glow = c.createLinearGradient(x, feet - height * 1.4, x, feet);
      glow.addColorStop(0, color + '00'); glow.addColorStop(1, color + '88');
      c.globalAlpha = Math.min(1, t * 2);
      c.fillStyle = glow; c.fillRect(x - height * .38, feet - height * 1.4, height * .76, height * 1.4);
      for (let i = 0; i < 8; i++) {
        const a = i * TAU / 8 + time * 2;
        ellipse(c, x + Math.cos(a) * height * .35, feet - (1 - t) * height - i % 3 * 12, 2.5, 4, color);
      }
      c.globalAlpha = 1;
    }
  }
  const bob = portrait ? 0 : Math.sin(time * 2.6 + HERO_ORDER.indexOf(h.type)) * 1.2;
  const recoil = portrait ? 0 : (h.flash || 0) * .12 * (h.type === 'cannon' ? 2 : 1);
  const face = portrait ? 1 : (h.face || 1) * (h.type === 'cannon' ? -1 : 1);
  sprite(c, 'heroes', rank - 1, HERO_ORDER.indexOf(h.type), 112, 144, x, feet + bob, height, face, recoil);
  return true;
}
export function drawMonsterArt(c, x, feet, m, height, time) {
  const tier = m.visualTier || 1;
  if (!art.monsters) return false;
  ellipse(c, x, feet - 2, height * .27, height * .07, '#10100baa');
  if (m.phase === 2 || m.evolveT > 0) ellipse(c, x, feet - 3, height * .34, height * .10, '#fc682b55');
  const walk = Math.sin(time * (m.type === 'swift' ? 14 : 8) + m.id) * .022;
  const alpha = c.globalAlpha;
  sprite(c, 'monsters', ['grunt', 'swift', 'armored', 'elite', 'boss'].indexOf(m.type), tier - 1,
    104, 128, x, feet + Math.abs(walk) * 45, height, (m.face || 1) * (m.type === 'swift' ? -1 : 1), walk);
  if (m.hitT > 0 && typeof document !== 'undefined') {
    if (!monsterFlashImage) {
      // 只在首次命中后生成一张透明白色蒙版，不在首帧路径上分配。
      monsterFlashImage = document.createElement('canvas');
      monsterFlashImage.width = art.monsters.width; monsterFlashImage.height = art.monsters.height;
      const mask = monsterFlashImage.getContext('2d');
      mask.fillStyle = '#fff'; mask.fillRect(0, 0, monsterFlashImage.width, monsterFlashImage.height);
      mask.globalCompositeOperation = 'destination-in'; mask.drawImage(art.monsters, 0, 0);
    }
    c.globalAlpha = alpha * Math.min(1, m.hitT / .12) * .65;
    sprite(c, 'monsterFlash', ['grunt', 'swift', 'armored', 'elite', 'boss'].indexOf(m.type), tier - 1,
      104, 128, x, feet + Math.abs(walk) * 45, height, (m.face || 1) * (m.type === 'swift' ? -1 : 1), walk);
  }
  c.globalAlpha = alpha;
  return true;
}
export function drawAmbient(c, L, time, wave) {
  const f = L.field;
  c.save(); c.beginPath(); c.rect(f.x, f.y, f.w, f.h); c.clip();
  // 固定数量、解析运动轨迹，不分配粒子对象，也不改变战斗随机种子。
  for (let i = 0; i < 9; i++) {
    const x = f.x + ((i * 79 + time * (i % 2 ? 5 : -3)) % f.w + f.w) % f.w;
    const y = f.y + (i * 103 % f.h) + Math.sin(time * .6 + i) * 14;
    const glow = .20 + (Math.sin(time * 1.8 + i * 2) + 1) * .16;
    c.globalAlpha = glow; ellipse(c, x, y, 4, 4, wave >= 8 ? '#ffe2a1' : '#d3ffaa');
    c.globalAlpha = glow + .2; ellipse(c, x, y, 1.5, 1.5, '#ffffd5');
  }
  if (wave >= 8) {
    c.globalAlpha = .06; c.fillStyle = '#854939'; c.fillRect(f.x, f.y, f.w, f.h);
  }
  c.restore();
}
export function drawProp(c, kind, x, feet, height) {
  const index = ['guardian', 'chest', 'portal', 'pedestal'].indexOf(kind);
  return sprite(c, 'props', index % 2, Math.floor(index / 2), 144, 176, x, feet, height);
}
let mapCache = null, mapKey = '';
export function drawMap(c, L) {
  const f = L.field, key = [f.w, f.h, !!art.forest].join(',');
  if (typeof document === 'undefined') return;
  if (key !== mapKey) {
    mapKey = key; mapCache = document.createElement('canvas');
    mapCache.width = Math.ceil(f.w); mapCache.height = Math.ceil(f.h);
    const g = mapCache.getContext('2d');
    g.fillStyle = '#425737'; g.fillRect(0, 0, f.w, f.h);
    if (art.forest) g.drawImage(art.forest, 0, 0, f.w, f.h);
    const pts = L.path.map(p => [p.x - f.x, p.y - f.y]);
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const [width, color] of [[54, '#182918bb'], [48, '#516043'], [40, '#9b9b76'], [34, '#b0a889']]) {
      g.beginPath(); g.moveTo(...pts[0]); for (const p of pts.slice(1)) g.lineTo(...p);
      g.lineWidth = width; g.strokeStyle = color; g.stroke();
    }
    let distance = 0;
    for (let j = 1; j < pts.length; j++) {
      const a = pts[j - 1], b = pts[j], len = Math.hypot(b[0] - a[0], b[1] - a[1]), angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
      for (let d = 10; d < len; d += 22) {
        const n = Math.floor((distance + d) / 22), x = a[0] + (b[0] - a[0]) * d / len, y = a[1] + (b[1] - a[1]) * d / len;
        g.save(); g.translate(x, y); g.rotate(angle);
        g.fillStyle = n % 3 ? '#9f9e81' : '#bcb698'; g.strokeStyle = '#646e50'; g.lineWidth = 1.4;
        g.beginPath(); g.moveTo(-8, -16); g.lineTo(9, -14); g.lineTo(10, 14); g.lineTo(-9, 16); g.closePath(); g.fill(); g.stroke();
        g.strokeStyle = '#d4c9a777'; g.beginPath(); g.moveTo(-5, -12); g.lineTo(6, -11); g.stroke();
        if (n % 4 === 0) { g.fillStyle = '#637846'; g.fillRect(-8, 10, 9, 4); }
        g.restore();
      }
      distance += len;
    }
  }
  c.drawImage(mapCache, f.x, f.y, f.w, f.h);
}
