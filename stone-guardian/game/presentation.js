import { HERO_TYPES, HERO_FORMS, heroTalent, MONSTER_TYPES, WAVE_NAMES, WAVE_HINTS, WAVE_PLANS, DIFFICULTIES, TOTAL_WAVES } from './game-config.js';
import { art } from './art-assets.js';
import { drawHeroArt, drawMonsterArt, drawProp, drawMap, drawAmbient } from './art-render.js';

const P = { bg: '#13251b', ink: '#253122', panel: '#293c2d', edge: '#76825a', gold: '#edc77f',
  white: '#fff1d5', muted: '#b9c2a1', green: '#83db9b', red: '#f58c77', blue: '#8dcfff' };
const TAU = Math.PI * 2;
const ROMAN = ['I', 'II', 'III', 'IV'];
const MEDALS = ['未通关', '坚守铜章', '稳守银章', '无漏金章'];
function rect(c, x, y, w, h, r = 12) {
  r = Math.min(r, w / 2, h / 2);
  c.beginPath(); c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function fillRect(c, r, color, radius = 14, stroke) {
  c.fillStyle = color; rect(c, r.x, r.y, r.w, r.h, radius); c.fill();
  if (stroke) {
    c.strokeStyle = '#0d1c14'; c.lineWidth = 6; c.stroke();
    c.strokeStyle = stroke; c.lineWidth = 2; c.stroke();
    c.strokeStyle = '#e5d19b24'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(r.x + radius, r.y + 5); c.lineTo(r.x + r.w - radius, r.y + 5); c.stroke();
  }
}
function circle(c, x, y, r, color) { c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
function poly(c, pts, color, stroke) {
  c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) c.lineTo(p[0], p[1]);
  c.closePath(); c.fillStyle = color; c.fill();
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = 2; c.stroke(); }
}
function line(c, pts, color, width = 2) {
  c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.strokeStyle = color; c.lineWidth = width; c.stroke();
}
function label(c, font, str, x, y, size = 28, color = P.white, width, align = 'center') {
  c.font = size + 'px ' + font; c.textAlign = align; c.textBaseline = 'middle'; c.fillStyle = color;
  c.fillText(String(str), x, y, width);
}
function bar(c, x, y, w, h, t, color) {
  fillRect(c, { x, y, w, h }, '#12251a', h / 2);
  if (t > 0) fillRect(c, { x, y, w: Math.max(h, w * Math.min(1, t)), h }, color, h / 2);
}
function button(c, font, r, title, subtitle, style = 'normal', pressed = false) {
  const gold = style === 'gold', disabled = style === 'disabled';
  fillRect(c, { x: r.x, y: r.y + (pressed ? 3 : 0), w: r.w, h: r.h },
    gold ? (pressed ? '#c8a361' : P.gold) : disabled ? '#233026' : P.panel, 16, gold ? '#ffe0a5' : P.edge);
  c.strokeStyle = gold ? '#9f762d55' : '#a9ba7b18'; c.lineWidth = 1;
  for (let i = 0; i < 3; i++) line(c, [[r.x + 14, r.y + 15 + i * 24], [r.x + 38, r.y + 13 + i * 24]], c.strokeStyle, 1);
  label(c, font, title, r.x + r.w / 2, r.y + (subtitle ? r.h * .36 : r.h / 2),
    36, gold ? '#182733' : disabled ? '#849798' : P.white, r.w - 16);
  if (subtitle) label(c, font, subtitle, r.x + r.w / 2, r.y + r.h * .74, 28, gold ? '#354843' : P.muted, r.w - 16);
}
function gem(c, x, y, size, color) {
  poly(c, [[x, y - size], [x + size * .6, y], [x, y + size], [x - size * .6, y]], color);
  line(c, [[x, y - size], [x - size * .17, y], [x, y + size]], '#ffffff77', 2);
}
function hero(c, x, y, type, size, flash = false, rank = 1) {
  if (drawHeroArt(c, x, y + size * .65, { type, rank }, size * 2.9, 0, true)) return;
  const color = flash ? '#fff' : HERO_TYPES[type].color;
  c.save(); c.translate(x, y); c.scale(size / 38, size / 38);
  c.fillStyle = '#06101788'; c.beginPath(); c.ellipse(0, 22, 31, 11, 0, 0, TAU); c.fill();
  if (type === 'archer') {
    poly(c, [[-25, 24], [-18, -8], [0, -31], [18, -8], [25, 24]], '#285b51', color);
    poly(c, [[-14, -1], [0, -15], [14, -1], [10, 13], [-9, 13]], '#dfc7a1');
    poly(c, [[-20, 0], [0, -31], [20, 0], [0, -15]], color);
    line(c, [[21, -19], [31, 0], [23, 25]], '#e6bf77', 4);
    line(c, [[21, -19], [23, 25]], '#f3eee1', 1.5);
    line(c, [[8, 5], [37, -3]], '#dfc7a1', 3);
    poly(c, [[37, -3], [30, -7], [32, 1]], P.gold);
  } else if (type === 'mage') {
    poly(c, [[-24, 26], [-12, -10], [12, -10], [24, 26]], '#7b4b45', color);
    circle(c, 0, -6, 12, '#dfc7a1');
    poly(c, [[-23, -12], [5, -38], [19, -12]], color);
    line(c, [[25, 25], [25, -26]], '#b9a789', 5);
    poly(c, [[25, -16], [14, -28], [22, -44], [35, -27]], '#ed774b');
    gem(c, 25, -27, 10, '#ffe5a5');
  } else if (type === 'frost') {
    poly(c, [[-24, 26], [-19, -9], [0, -28], [19, -9], [24, 26]], '#376277', color);
    poly(c, [[-18, -9], [0, -28], [18, -9], [11, 6], [-11, 6]], color);
    line(c, [[-9, -4], [9, -4]], '#173c54', 4);
    poly(c, [[0, 4], [25, 10], [17, 29], [0, 33], [-17, 29], [-25, 10]], '#203f54', color);
    gem(c, 0, 18, 13, color);
  } else {
    fillRect(c, { x: -29, y: 9, w: 58, h: 22 }, '#53616a', 6, color);
    circle(c, -18, 28, 8, '#28343e'); circle(c, 18, 28, 8, '#28343e');
    circle(c, 0, 5, 24, '#495966'); circle(c, 0, 5, 15, color);
    poly(c, [[-10, 0], [-10, -34], [10, -34], [10, 0]], '#84939b', color);
    fillRect(c, { x: -13, y: -38, w: 26, h: 10 }, '#24343b', 3, color);
  }
  if (type !== 'cannon') { circle(c, -4, -4, 2.5, '#20313b'); circle(c, 4, -4, 2.5, '#20313b'); }
  c.restore();
}
function statue(c, x, y, scale = 1, hp = 10, shield = 0) {
  if (art.props) {
    drawProp(c, 'guardian', x, y + 46 * scale, 170 * scale);
    if (shield) {
      c.strokeStyle = '#a4e1ed88'; c.lineWidth = 3;
      c.beginPath(); c.ellipse(x, y - 22 * scale, 61 * scale, 90 * scale, 0, 0, TAU); c.stroke();
    }
    if (hp <= 3) { circle(c, x, y + 44 * scale, 24 * scale, '#fb6b5044'); }
    return;
  }
  c.save(); c.translate(x, y); c.scale(scale, scale);
  c.fillStyle = '#0b111bcc'; c.beginPath(); c.ellipse(0, 46, 52, 15, 0, 0, TAU); c.fill();
  poly(c, [[-45, 30], [45, 30], [54, 46], [-54, 46]], '#5a727c', '#9aacb1');
  poly(c, [[-32, 29], [-27, -23], [0, -45], [27, -23], [32, 29]], '#7c929b', '#b1c0be');
  poly(c, [[-24, -30], [-20, -64], [0, -79], [20, -64], [24, -30], [0, -16]], '#a6b5b5');
  poly(c, [[-25, -50], [0, -81], [25, -50], [0, -58]], '#526a79', '#c7d0c5');
  line(c, [[-14, -43], [-5, -43]], '#83e0ca', 4); line(c, [[5, -43], [14, -43]], '#83e0ca', 4);
  gem(c, 0, -3, 18, hp > 3 ? '#6fe5be' : '#fb8190');
  line(c, [[-20, 16], [-10, 26], [13, 26]], '#4f6974', 3);
  if (hp < 5) line(c, [[15, -35], [3, -17], [12, 0], [0, 23]], '#253d4a', 3);
  if (shield) {
    c.strokeStyle = '#8dcfff99'; c.lineWidth = 3; c.beginPath(); c.ellipse(0, -13, 56, 82, 0, 0, TAU); c.stroke();
  }
  c.restore();
}
function backdrop(c, app) {
  c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = P.bg; c.fillRect(0, 0, app.canvas.width, app.canvas.height);
  if (art.forest) {
    c.drawImage(art.forest, 0, 0, app.canvas.width, app.canvas.height);
    c.fillStyle = '#11271c99'; c.fillRect(0, 0, app.canvas.width, app.canvas.height);
  }
}
function battlefield(c, app, s, L) {
  const f = L.field;
  fillRect(c, f, '#425737', 18, '#a29a69');
  c.save(); rect(c, f.x, f.y, f.w, f.h, 18); c.clip(); drawMap(c, L); c.restore();
  drawAmbient(c, L, s.time, s.wave);
  if (s.monsters.some(m => m.progress > .78)) {
    const pts = L.path.slice(-3).map(p => [p.x, p.y]);
    line(c, pts, '#ef704b55', 46);
  }
  const entry = L.path[0];
  drawProp(c, 'portal', entry.x, entry.y + 42, 114);
  const selected = L.posts[s.selected], h = s.heroes[s.selected];
  if (s.selectedT > 0 && h && selected) {
    const r = HERO_TYPES[h.type].range * s.rangeMul;
    c.fillStyle = HERO_TYPES[h.type].color + '0c'; c.strokeStyle = HERO_TYPES[h.type].color + '66'; c.lineWidth = 2;
    c.save(); rect(c, f.x, f.y, f.w, f.h, 20); c.clip();
    c.beginPath(); c.ellipse(selected.x, selected.y, r / 600 * f.w, r / 700 * f.h, 0, 0, TAU); c.fill(); c.stroke();
    c.restore();
  }
  for (let i = 0; i < L.posts.length; i++) {
    const p = L.posts[i], h2 = s.heroes[i], color = HERO_TYPES[h2.type].color;
    drawProp(c, 'pedestal', p.x, p.y + 28, 65);
    if (i === s.selected) {
      c.strokeStyle = color; c.lineWidth = 2;
      c.beginPath(); c.ellipse(p.x, p.y + 16, 33, 11, 0, 0, TAU); c.stroke();
    }
  }
}
function actors(c, app, s, L) {
  const scale = Math.min(1, L.field.w / 512), items = [];
  for (const m of s.corpses) {
    const p = L.world(m.x, m.y), height = (m.type === 'boss' ? 144 : m.type === 'elite' ? 102 : m.type === 'armored' ? 76 : 64) * scale;
    c.globalAlpha = 1 - m.t / .45;
    drawMonsterArt(c, p.x, p.y + 14, m, height * (1 - m.t * .35), s.time);
  }
  c.globalAlpha = 1;
  L.posts.forEach((p, i) => items.push({ y: p.y + 22, draw() {
    const h = s.heroes[i], height = Math.min((94 + h.rank * 3) * scale, p.y + 22 - L.field.y - 8);
    if (!drawHeroArt(c, p.x, p.y + 22, h, height, s.time)) hero(c, p.x, p.y - 2, h.type, 30, h.flash > 0);
    for (let j = 0; j < 5; j++) gem(c, p.x - 20 + j * 10, p.y + 36, 3.4, j < h.rank ? HERO_TYPES[h.type].color : '#3c4b35');
    if (h.evolveT > 0) label(c, app.font, HERO_FORMS[h.type][h.rank - 1], p.x, p.y - height - 8, 25, P.gold, 148);
  } }));
  s.monsters.forEach(m => items.push({ y: L.world(m.x, m.y).y + 12, draw() { monster(c, app, m, L, s.time); } }));
  const end = L.path[L.path.length - 1];
  items.push({ y: end.y + 22, draw() { statue(c, end.x, end.y - 18, .68 * scale, s.statueHP, s.shield); } });
  items.sort((a, b) => a.y - b.y).forEach(item => item.draw());
  bar(c, end.x - 52, end.y + 24, 104, 8, s.statueHP / s.maxHP, s.statueHP <= 3 ? P.red : P.green);
  fillRect(c, { x: end.x - 63, y: end.y + 35, w: 126, h: 34 }, '#1c3028ec', 8);
  label(c, app.font, s.statueHP + '/' + s.maxHP + (s.shield ? ' 盾' + s.shield : ''), end.x, end.y + 52, 26, P.white, 118);
}
function monster(c, app, m, L, time = 0) {
  const pos = L.world(m.x, m.y), cfg = MONSTER_TYPES[m.type];
  const x = pos.x, y = pos.y, r = cfg.r * L.field.w / 600;
  const height = (m.type === 'boss' ? 144 : m.type === 'elite' ? 102 : m.type === 'armored' ? 76 : 64) *
    Math.min(1, L.field.w / 512) * (1 + ((m.visualTier || 1) - 1) * .055);
  if (drawMonsterArt(c, x, y + 14, m, height, time)) {
    if (m.slowT > 0) {
      c.strokeStyle = P.blue; c.lineWidth = 2;
      c.beginPath(); c.ellipse(x, y + 12, height * .27, 9, 0, 0, TAU); c.stroke();
      gem(c, x - height * .3, y, 7, P.blue);
    }
    if (m.burnT > 0) gem(c, x + height * .3, y - 10, 9, '#ffad69');
    if (m.freezeT > 0) {
      c.strokeStyle = '#d2f8ff'; c.lineWidth = 2.5;
      c.beginPath(); c.ellipse(x, y - height * .25, height * .32, height * .43, 0, 0, TAU); c.stroke();
      gem(c, x, y - height * .4, 13, '#b8f2ff88');
    }
    if (m.windup > 0) {
      c.strokeStyle = '#ffad75'; c.lineWidth = 3;
      c.beginPath(); c.ellipse(x, y + 12, 45 + (1 - m.windup / 1.8) * 24, 19, 0, 0, TAU); c.stroke();
      bar(c, x - 34, y + 29, 68, 6, 1 - m.windup / 1.8, '#ffad75');
    }
    if (m.markT > 0) { line(c, [[x - 8, y - height + 6], [x, y - height + 14], [x + 8, y - height + 6]], P.green, 3); }
    if (m.hp < m.maxHp || m.type === 'boss' || m.type === 'elite')
      bar(c, x - height * .28, y + 10 - height, height * .56, 6, Math.max(0, m.hp / m.maxHp), P.red);
    return;
  }
  const color = m.hitT > 0 ? P.white : cfg.color;
  c.fillStyle = '#07131b88'; c.beginPath(); c.ellipse(x, y + r * .9, r * 1.2, r * .45, 0, 0, TAU); c.fill();
  if (m.type === 'swift') {
    poly(c, [[x, y - r * 1.3], [x + r, y], [x + r * .45, y + r], [x - r, y + r * .5], [x - r * .65, y - r]], color);
    line(c, [[x - r * 1.5, y], [x - r * 2, y + 4]], '#fb819066', 3);
  } else if (m.type === 'armored') {
    poly(c, [[x, y - r * 1.2], [x + r, y - r * .5], [x + r, y + r * .7], [x, y + r], [x - r, y + r * .7], [x - r, y - r * .5]], color, '#bac4ca');
    line(c, [[x, y - r], [x, y + r * .9]], '#394e5c', 3);
    poly(c, [[x - r * .7, y - 3], [x + r * .7, y - 3], [x + r * .55, y + 5], [x - r * .55, y + 5]], '#253b46');
  } else if (m.type === 'elite' || m.type === 'boss') {
    poly(c, [[x - r, y + r], [x - r * 1.1, y - r * .3], [x - r * .4, y - r], [x, y - r * .7],
      [x + r * .4, y - r], [x + r * 1.1, y - r * .3], [x + r, y + r]], color, P.gold);
    poly(c, [[x - r * .75, y - r * .3], [x - r, y - r * 1.65], [x - r * .3, y - r]], P.gold);
    poly(c, [[x + r * .75, y - r * .3], [x + r, y - r * 1.65], [x + r * .3, y - r]], P.gold);
    gem(c, x, y + r * .25, r * .35, m.phase === 2 ? '#fff4ba' : '#532f4a');
  } else {
    circle(c, x, y, r, color);
    poly(c, [[x - r, y + r * .55], [x - r * .5, y + r * 1.3], [x, y + r * .7], [x + r * .5, y + r * 1.3], [x + r, y + r * .55]], color);
    poly(c, [[x - r * .7, y - r * .6], [x - r * .7, y - r * 1.2], [x - r * .1, y - r * .8]], color);
  }
  line(c, [[x - r * .5, y - 2], [x - r * .15, y - 2]], '#192e35', 3);
  line(c, [[x + r * .15, y - 2], [x + r * .5, y - 2]], '#192e35', 3);
  if (m.slowT > 0) {
    c.strokeStyle = P.blue; c.lineWidth = 2; c.beginPath(); c.arc(x, y, r + 5, 0, TAU); c.stroke();
    gem(c, x - r - 4, y, 6, P.blue);
  }
  if (m.burnT > 0) gem(c, x + r + 4, y - 2, 8, '#ffad69');
  if (m.markT > 0) {
    line(c, [[x - r - 4, y - r - 5], [x - r - 4, y - r - 13], [x - r + 4, y - r - 13]], P.green, 2);
    line(c, [[x + r + 4, y - r - 5], [x + r + 4, y - r - 13], [x + r - 4, y - r - 13]], P.green, 2);
  }
  bar(c, x - r - 3, y - r - 12, r * 2 + 6, 6, Math.max(0, m.hp / m.maxHp), m.type === 'armored' ? '#bac4ca' : P.red);
}
function projectiles(c, s, L) {
  for (const p of s.projectiles) {
    const a = L.world(p.oldX, p.oldY), b = L.world(p.x, p.y);
    const muzzle = { archer: 45, mage: 58, frost: 42, cannon: 18 }[p.type];
    const age = p.age === undefined ? 1 : p.age;
    const previous = p.oldAge === undefined ? age : p.oldAge;
    a.y -= Math.max(0, 1 - previous / .18) * muzzle / 700 * L.field.h;
    b.y -= Math.max(0, 1 - age / .18) * muzzle / 700 * L.field.h;
    const power = (1 + ((p.rank || 1) - 1) * .18) * (p.empowered ? 1.45 : 1);
    line(c, [[a.x, a.y], [b.x, b.y]], p.color + '88', (p.type === 'cannon' ? 5 : 3) * power);
    if (p.type === 'archer') {
      const dx = b.x - a.x, dy = b.y - a.y, angle = Math.atan2(dy, dx);
      line(c, [[b.x - Math.cos(angle) * 20 * power, b.y - Math.sin(angle) * 20 * power], [b.x, b.y]], '#edce91', 2 * power);
      c.save(); c.translate(b.x, b.y); c.rotate(angle);
      poly(c, [[7 * power, 0], [-4, -4 * power], [-2, 0], [-4, 4 * power]], p.color); c.restore();
    } else if (p.type === 'mage') {
      circle(c, b.x, b.y, 10 * power, '#ff702455');
      circle(c, b.x, b.y, 6 * power, '#ff9b43'); circle(c, b.x + 1, b.y - 1, 3 * power, '#fff0ab');
    } else if (p.type === 'frost') {
      gem(c, b.x, b.y, 9 * power, '#99eaff');
      line(c, [[b.x - 6 * power, b.y], [b.x + 6 * power, b.y]], '#efffff', 2);
    } else {
      circle(c, b.x, b.y, 8 * power, '#343c32'); circle(c, b.x - 2, b.y - 2, 3 * power, '#ffe4a0');
    }
  }
}
function effects(c, app, s, L) {
  for (const e of s.sparks) {
    const pos = L.world(e.x, e.y), t = e.t / .55, radius = e.size * L.field.w / 600;
    c.globalAlpha = 1 - t; c.strokeStyle = e.color; c.lineWidth = 3;
    if (e.kind === 'slash') {
      line(c, [[pos.x - radius * t, pos.y - radius * t], [pos.x + radius * t, pos.y + radius * t]], '#fff1c4', 3 * (1 - t));
    } else {
      c.beginPath(); c.ellipse(pos.x, pos.y, Math.max(1, radius * t), Math.max(1, radius * t * .6), 0, 0, TAU); c.stroke();
    }
    for (let j = 0; j < (e.kind === 'fire' ? 8 : 5); j++) {
      const a = j * TAU / (e.kind === 'fire' ? 8 : 5);
      const xx = pos.x + Math.cos(a) * radius * t, yy = pos.y + Math.sin(a) * radius * t * .65;
      if (e.kind === 'frost') gem(c, xx, yy, 6 * (1 - t), '#c9f7ff');
      else if (e.kind === 'shell') poly(c, [[xx - 3, yy], [xx, yy - 5], [xx + 4, yy + 2]], '#cbb085');
      else circle(c, xx, yy - (e.kind === 'fire' ? t * 20 : 0), (e.kind === 'fire' ? 6 : 3) * (1 - t), e.color);
    }
  }
  c.globalAlpha = 1;
  for (const e of s.texts) {
    const pos = L.world(e.x, e.y);
    c.globalAlpha = Math.min(1, (1 - e.t / .85) * 2);
    label(c, app.font, e.text, pos.x, pos.y - e.t * 42, e.big ? 36 : 28, e.color);
  }
  c.globalAlpha = 1;
  if (s.chest) {
    const p = L.world(s.chest.x, s.chest.y), bob = Math.sin(s.chest.phase) * 4;
    circle(c, p.x, p.y, 43, '#e6bf7719');
    if (!drawProp(c, 'chest', p.x, p.y + 28 + bob, 74))
      fillRect(c, { x: p.x - 27, y: p.y - 21 + bob, w: 54, h: 42 }, '#9e7749', 8, P.gold);
    label(c, app.font, '点取补给', p.x, p.y + 48, 28, P.gold, 160);
  }
}
function hud(c, app, s, L, mode, metrics) {
  const x = L.box.left, y = L.box.top, available = L.width - 264;
  const boss = s.monsters.find(m => m.type === 'boss');
  fillRect(c, { x: x - 4, y: y - 4, w: L.width + 8, h: 153 }, '#1e332bee', 16, '#88966a');
  fillRect(c, { x: x - 4, y: L.box.bottom - 259, w: L.width + 8, h: 263 }, '#1c3029f2', 16, '#88966a');
  label(c, app.font, DIFFICULTIES[s.difficulty].name + ' · ' + Math.max(1, s.wave) + '/' + TOTAL_WAVES,
    x + 4, y + 31, 34, P.gold, available - 8, 'left');
  label(c, app.font, boss?.phase === 2 ? '黑曜君主 · 狂怒' : WAVE_NAMES[Math.max(1, s.wave)], x + 4, y + 74, 28, boss ? P.red : P.muted, available - 8, 'left');
  const labels = [s.speed + '×', s.sound ? '音开' : '音关', s.paused ? '继续' : '暂停'];
  for (let i = 0; i < 3; i++) {
    const r = L.topButtons[i];
    fillRect(c, { ...r, x: r.x + 4, y: r.y + 3, w: r.w - 8, h: r.h - 10 }, '#304432', 12, '#88966a');
    label(c, app.font, labels[i], r.x + r.w / 2, r.y + r.h / 2 - 2, 28, i === 0 && s.speed === 2 ? P.gold : P.muted, r.w - 12);
  }
  label(c, app.font, '金币 ' + s.coins, x + 4, y + 111, 30, P.gold, L.width * .42, 'left');
  const enemies = s.monsters.length + s.spawns.length;
  label(c, app.font, 'Lv.' + s.level + '  ·  敌人 ' + enemies, L.box.right - 4, y + 111, 28, P.muted, L.width * .58, 'right');
  bar(c, x + 4, y + 136, L.width - 8, 8, boss ? boss.hp / boss.maxHp : s.xp / metrics.xpNeed, boss ? '#f29469' : P.green);
  const selectedHero = s.heroes[s.selected];
  const canTrain = selectedHero.rank < 5 && s.coins >= metrics.rankCost(selectedHero);
  const talent = heroTalent(selectedHero), nextTalent = heroTalent(selectedHero, true), stats = metrics.heroStats(selectedHero);
  label(c, app.font, HERO_FORMS[selectedHero.type][selectedHero.rank - 1] + ' · ' +
    Math.round(stats.damage) + ' 伤害 · ' + (1 / stats.rate).toFixed(1) + ' 次/秒',
    L.cx, L.box.bottom - 270, 26, P.white, L.width - 12);
  const hint = boss?.windup > 0 ? (s.charge >= 100 ? '首领蓄力！释放星陨打断冲击' : '首领蓄力 · 即将震退英雄') :
    s.noticeT > 0 ? s.notice : s.charge >= 100 ? '星陨已就绪 · 留给密集敌群或首领' :
    s.wave <= 2 && canTrain ? '金币够了 · 点英雄，再点训练提升战力' :
    s.wave <= 2 ? '击杀积攒经验 · 升级选择一枚铭文' :
    canTrain && nextTalent ? (selectedHero.rank < 3 ? '3' : '5') + '阶觉醒 ' + nextTalent.name :
    talent ? talent.name + ' · ' + talent.short : HERO_TYPES[selectedHero.type].role;
  label(c, app.font, hint, L.cx, L.box.bottom - 241, 28, boss?.windup > 0 ? P.red : s.noticeT > 0 ? s.noticeColor || P.gold : P.muted, L.width - 8);
  for (let i = 0; i < 4; i++) {
    const slot = L.slots[i], h = s.heroes[i], cfg = HERO_TYPES[h.type], r = slot.rect;
    fillRect(c, r, i === s.selected ? '#3d5134' : '#293a2c', 13, i === s.selected ? cfg.color : '#677553');
    hero(c, r.x + r.w * .22, r.y + 42, h.type, Math.min(23, r.w * .17), h.flash > 0, h.rank);
    label(c, app.font, cfg.name, r.x + r.w * .70, r.y + 31, 28, P.white, r.w * .52);
    label(c, app.font, ROMAN[i] + ' · ' + h.rank + '阶', r.x + r.w / 2, r.y + 77, 28, i === s.selected ? cfg.color : P.muted, r.w - 12);
    for (let j = 0; j < 5; j++) gem(c, r.x + r.w / 2 - 24 + j * 12, r.y + 96, 3, j < h.rank ? cfg.color : '#56624a');
    if (h.rank < 5 && s.coins >= metrics.rankCost(h)) circle(c, r.x + r.w - 11, r.y + 11, 4, P.gold);
  }
  const h = s.heroes[s.selected], cost = metrics.rankCost(h);
  button(c, app.font, L.controls[0], h.rank === 5 ? '已满级' : '训练',
    h.rank === 5 ? 'Lv.5' : cost + ' 金币', h.rank === 5 || s.coins < cost ? 'disabled' : 'gold');
  button(c, app.font, L.controls[1], '索敌', h.targetMode === 'strong' ? '强敌优先' : '终点优先');
  button(c, app.font, L.controls[2], '星陨', Math.floor(s.charge) >= 100 ? (s.state === 'play' ? '点击释放' : '迎敌后释放') : Math.floor(s.charge) + '% 充能',
    s.charge >= 100 && s.state === 'play' ? 'gold' : 'disabled');
}
function shade(c, app) {
  c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#12261ce0'; c.fillRect(0, 0, app.canvas.width, app.canvas.height);
  app.applyDesignTransform(c);
}
function cardPanel(c, app, s, L) {
  shade(c, app);
  label(c, app.font, '铭文觉醒', L.cx, L.cards[0].y - 104, 52, P.gold, L.width);
  label(c, app.font, '等级 ' + s.level + ' · 选择一项，本局生效', L.cx, L.cards[0].y - 45, 28, P.muted, L.width);
  for (let i = 0; i < s.cards.length; i++) {
    const card = s.cards[i], r = L.cards[i], rank = (s.ranks[card.id] || 0) + 1;
    fillRect(c, r, P.panel, 20, i === 0 ? P.gold : '#7f9262');
    const cardHero = card.tag === '游侠' ? 'archer' : card.tag.includes('炎术') ? 'mage' : card.tag === '霜卫' ? 'frost' : null;
    if (cardHero) hero(c, r.x + 33, r.y + r.h * .47, cardHero, 19, false, 4);
    else gem(c, r.x + 35, r.y + r.h / 2, 18, i === 0 ? P.gold : P.green);
    label(c, app.font, card.title, r.x + 66, r.y + 36, 38, P.white, r.w - 90, 'left');
    label(c, app.font, card.tag + '  ·  ' + rank + '/' + card.cap, r.x + 66, r.y + 75, 28, P.gold, r.w - 86, 'left');
    label(c, app.font, card.desc, r.x + 22, r.y + r.h - 26, 28, P.muted, r.w - 44, 'left');
  }
  label(c, app.font, '战斗已暂停 · 点选后继续', L.cx, L.cards[2].y + L.cards[2].h + 42, 28, P.muted, L.width);
}
function helpPanel(c, app, s, L) {
  shade(c, app);
  const y = L.box.top;
  label(c, app.font, s.help ? '守卫手册' : '休息一下', L.cx, y + 58, 48, P.gold, L.width);
  label(c, app.font, '战斗与计时已暂停', L.cx, y + 112, 28, P.muted, L.width);
  const rows = [
    ['01  自动迎敌', '英雄自动攻击，怪物到终点扣生命'],
    ['02  训练阵位', '金币训练，三阶与五阶觉醒职业能力'],
    ['03  调整索敌', '终点优先保家，强敌优先破首领'],
    ['04  释放星陨', '充能满后全场打击，减速并增攻'],
    ['05  构筑铭文', '升级三选一，搭配阵容专长'],
    ['06  元素协同', '游侠标记增伤，冰火触发碎裂'],
  ];
  const step = Math.min(115, (L.height - 280) / 6);
  rows.forEach((row, i) => {
    const yy = y + 182 + i * step;
    label(c, app.font, row[0], L.box.left + 20, yy, 34, P.white, L.width - 40, 'left');
    label(c, app.font, row[1], L.box.left + 20, yy + 41, 28, P.muted, L.width - 40, 'left');
  });
  button(c, app.font, L.close, s.state === 'ready' ? '我明白了' : '继续守卫', '', 'gold');
}
function panel(c, app, s, L, mode, pressed) {
  c.fillStyle = '#14291bb0'; c.fillRect(L.box.left - 8, L.box.top, L.width + 16, L.height);
  fillRect(c, { x: L.box.left, y: L.box.top + 20, w: L.width, h: L.height - 42 }, '#1f342be8', 26, '#8a9a69');
  const ready = s.state === 'ready', win = s.state === 'win', feed = s.state === 'feedend';
  const top = L.box.top, titleY = top + L.height * .11;
  label(c, app.font, ready ? '石像守卫战' : feed ? '三波守住了' : win ? '守卫成功' : '防线失守',
    L.cx, titleY, 56, P.gold, L.width - 12);
  label(c, app.font, ready ? '四名英雄，一座不能失守的石像' : feed ? '完整战局保留你的阵容与强化' :
    s.newBest ? '新纪录 · ' + DIFFICULTIES[s.difficulty].name : DIFFICULTIES[s.difficulty].name + ' · 第 ' + s.wave + ' 波',
    L.cx, titleY + 63, 28, P.muted, L.width - 24);
  const sy = top + L.height * .32;
  statue(c, L.cx, sy, Math.min(1.1, L.height / 780), s.statueHP, win ? 1 : 0);
  const contentY = top + L.height * .43;
  if (ready) {
    label(c, app.font, '五阶进化 · 三阶与五阶觉醒', L.cx, contentY, 30, P.white, L.width - 16);
    label(c, app.font, '点按下方英雄，更换初始阵容', L.cx, contentY + 45, 28, P.muted, L.width - 24);
    label(c, app.font, mode === 'feed' ? '先试 3 波，详情页接着挑战 10 波' : '守住 10 波，解锁更高难度',
      L.cx, contentY + 90, 28, P.muted, L.width - 24);
    for (let i = 0; i < 4; i++) {
      const h = s.heroes[i], r = L.readySlots[i].rect, cfg = HERO_TYPES[h.type];
      fillRect(c, r, P.panel, 14, cfg.color);
      hero(c, r.x + r.w / 2, r.y + 37, h.type, 26, false, h.rank);
      label(c, app.font, cfg.name, r.x + r.w / 2, r.y + 81, 28, P.white, r.w - 10);
    }
  } else {
    const seconds = Math.floor(s.time), health = s.statueHP + '/' + s.maxHP;
    const data = [
      ['得分', s.score], ['击杀', s.kills], ['守住', s.clearedWave + ' 波'],
      ['生命', health], ['最高连斩', s.maxCombo], ['时间', Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')],
    ];
    const step = 74, col = L.width / 3;
    data.forEach((row, i) => {
      const xx = L.box.left + col * (i % 3 + .5), yy = contentY + Math.floor(i / 3) * step;
      label(c, app.font, row[0], xx, yy, 28, P.muted, col - 12);
      label(c, app.font, row[1], xx, yy + 35, 32, P.white, col - 12);
    });
    let best = 0;
    for (let i = 1; i < 4; i++) if (s.heroes[i].damage > s.heroes[best].damage) best = i;
    label(c, app.font, '主力 ' + HERO_TYPES[s.heroes[best].type].name + ' · 造成 ' + Math.round(s.heroes[best].damage) + ' 伤害',
      L.cx, contentY + 167, 28, P.gold, L.width - 20);
    const advice = s.heroes.every(h => h.rank <= 2) ? '建议：用金币训练英雄，提升持续伤害' :
      s.skillUses === 0 ? '建议：充能满后释放星陨，拦截漏怪' :
      !s.heroes.some(h => h.type === 'frost') ? '建议：加入霜卫，延长敌人受击时间' :
      '建议：终点索敌保家，冰火协同清群';
    label(c, app.font, feed ? '点宿主「进入详情」接续第 4 波' : win ?
      MEDALS[s.medal] + ' · ' + (s.medal === 3 ? '无敌人漏过防线' : s.medal === 2 ? '剩余生命至少 6 点' : '守住完整十波') :
      advice, L.cx, contentY + 209, 28, win ? P.gold : P.muted, L.width - 20);
  }
  button(c, app.font, L.primary, ready ? '开始守卫' : feed ? '再试三波' : '整备再战',
    '', 'gold', pressed);
  if (!feed) button(c, app.font, L.secondary, DIFFICULTIES[s.difficulty].name, '', 'normal');
  if (mode === 'detail') button(c, app.font, L.helpButton, '怎么玩', '', 'normal');
  const status = { loading: '读取进度', saving: '保存中', saved: '进度已保存', offline: '进度暂留本次会话' };
  const record = (app.store.medals || [0, 0, 0])[s.difficulty];
  label(c, app.font, ready ? ((app.store.runs || 0) ? MEDALS[record] + ' · 最高 ' + (app.store.best || 0) :
    '通关解锁试炼 · 无漏怪获得金章') : feed ? '试玩进度保留，完整结算在第 10 波' :
    '累计通关 ' + (app.store.wins || 0) + ' 次 · ' + (status[app.store.syncStatus] || '本次战报'),
    L.cx, L.box.bottom - 24, 28, P.muted, L.width - 20);
}
function between(c, app, s, L, mode) {
  const y = L.field.y + L.field.h * .24;
  fillRect(c, { x: L.box.left + 8, y: y - 49, w: L.width - 16, h: 194 }, '#253b2bee', 18, P.edge);
  label(c, app.font, '下一波 · ' + WAVE_NAMES[s.wave + 1], L.cx, y - 13, 36, P.gold, L.width - 40);
  const plan = WAVE_PLANS[s.wave + 1];
  label(c, app.font, plan.map(g => MONSTER_TYPES[g.type].name + '×' + g.count).join('  '), L.cx, y + 35, 28, P.muted, L.width - 32);
  const tier = s.wave + 1 <= 3 ? 1 : s.wave + 1 <= 7 ? 2 : 3;
  plan.forEach((g, i) => {
    const xx = L.cx + (i - (plan.length - 1) / 2) * 105;
    drawMonsterArt(c, xx, y + 122, { type: g.type, visualTier: g.type === 'boss' ? 2 : tier, id: i, face: 1, hitT: 0 }, 65, 0);
  });
  if (mode === 'detail') {
    button(c, app.font, L.next, '迎接第 ' + (s.wave + 1) + ' 波', '', 'gold');
    label(c, app.font, WAVE_HINTS[s.wave + 1], L.cx, L.next.y + L.next.h + 32, 28, P.white, L.width - 20);
  } else label(c, app.font, Math.ceil(s.betweenT) + ' 秒后迎敌 · 可训练英雄', L.cx, L.next.y + 42, 30, P.white, L.width - 20);
}
export function drawScene(c, app, mode, pressed, s, L, metrics) {
  backdrop(c, app);
  if (!L) return;
  app.applyDesignTransform(c);
  if (mode === 'feed' && s.wave > 3) {
    shade(c, app);
    statue(c, L.cx, L.box.top + L.height * .35, 1.1, s.statueHP, s.shield);
    label(c, app.font, '完整挑战进行中', L.cx, L.box.top + L.height * .54, 44, P.gold, L.width - 20);
    label(c, app.font, '第 ' + s.wave + ' 波 · 进度已保留', L.cx, L.box.top + L.height * .61, 30, P.white, L.width - 20);
    label(c, app.font, '点宿主「进入详情」继续守卫', L.cx, L.box.top + L.height * .69, 28, P.muted, L.width - 20);
    return;
  }
  const panelState = ['ready', 'over', 'win', 'feedend'].includes(s.state);
  if (panelState) {
    panel(c, app, s, L, mode, pressed);
    if (s.help && mode === 'detail') helpPanel(c, app, s, L);
  } else {
    c.save();
    if (s.shake > 0) c.translate(Math.sin(s.time * 67) * s.shake * 12, Math.cos(s.time * 53) * s.shake * 6);
    battlefield(c, app, s, L);
    actors(c, app, s, L);
    projectiles(c, s, L); effects(c, app, s, L);
    c.restore();
    hud(c, app, s, L, mode, metrics);
    if (s.bannerT > 0 && s.state === 'play' && !s.monsters.some(m => m.windup > 0)) {
      const yy = L.field.y + L.field.h * .46;
      fillRect(c, { x: L.box.left + 12, y: yy - 35, w: L.width - 24, h: 70 }, '#253c2bdc', 15, P.edge);
      label(c, app.font, s.banner, L.cx, yy, 40, P.gold, L.width - 44);
    }
    if (s.state === 'between') between(c, app, s, L, mode);
    if (s.state === 'levelup') cardPanel(c, app, s, L);
    if ((s.paused || s.help) && mode === 'detail') helpPanel(c, app, s, L);
    if (s.paused && mode === 'feed') {
      label(c, app.font, '已暂停 · 点右上角继续', L.cx, L.field.y + L.field.h * .46, 32, P.gold, L.width - 24);
    }
  }
  if (panelState && s.noticeT > 0 && !s.help && !s.paused) {
    const y = panelState ? L.box.top + 19 : L.box.bottom - 283;
    fillRect(c, { x: L.box.left + 2, y: y - 24, w: L.width - 4, h: 49 }, '#2a402cf2', 10, '#8e9b69');
    label(c, app.font, s.notice, L.cx, y, 28, s.noticeColor || P.gold, L.width - 22);
  }
  c.globalAlpha = 1;
}
