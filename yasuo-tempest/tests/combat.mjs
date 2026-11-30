import assert from 'node:assert/strict';
import { Combat } from '../game/combat.js';
import { SKILLS } from '../game/skills.js';

// Input changes gameplay, resources obey cooldowns, and a slain target never grants double rewards.
{
  const g = new Combat(42), e = g.enemies[0];
  g.hero.invuln = 0;
  const initial = g.hero.hp;
  g.hurtHero(10); g.hurtHero(10);
  assert.equal(g.hero.hp, initial - 10);
  assert.ok(g.dash(e.x, e.y));
  assert.equal(g.dash(e.x, e.y), false);
  assert.equal(g.ultimate(), false);
  g.hero.energy = 100; g.hero.dashTime = 0;
  assert.ok(g.ultimate());
  assert.equal(g.hero.energy, 0);
  assert.equal(g.ultimate(), false);
  g.hurtEnemy(e, 10000);
  const killed = g.kills;
  g.hurtEnemy(e, 10000);
  assert.equal(g.kills, killed);
}
// Upgrade freezes combat; choices consume exactly one rank and produce both visual forms.
{
  const g = new Combat(12);
  g.gainXP(6);
  assert.equal(g.state, 'upgrade');
  const time = g.time, x = g.hero.x;
  for (let i = 0; i < 90; i++) g.update(1 / 60);
  assert.equal(g.time, time); assert.equal(g.hero.x, x);
  assert.equal(new Set(g.cards.map(c => c.id)).size, 3);
  const id = g.cards[0].id;
  assert.equal(g.select(4), false); assert.ok(g.select(0));
  assert.equal(g.skills[id], 1); assert.equal(g.state, 'fight');
  while (g.level < 8) { g.gainXP(g.nextXP); g.select(0); }
  assert.equal(g.hero.form, 2);
  g.reset(12);
  assert.equal(g.level, 1); assert.equal(g.hero.form, 0); assert.equal(g.kills, 0);
  assert.deepEqual(g.skills, {});
}
// Dash must damage enemies on its route, but not the opposite side of the arena.
{
  const g = new Combat(99);
  g.enemies = [];
  g.spawn(1, 500, 500); g.spawn(1, 90, 90);
  const [onPath, remote] = g.enemies, a = onPath.hp, b = remote.hp;
  g.dash(610, 500);
  assert.ok(onPath.hp < a); assert.equal(remote.hp, b);
}
// Seeded full matches exercise different builds, two boss stages and the final boss.
const reports = [];
const routes = [
  ['wind', 'haste', 'reach', 'orbit'],
  ['dash', 'burst', 'crit', 'lightning'],
  ['vamp', 'orbit', 'lightning', 'reach'],
];
for (let seed = 1; seed <= 24; seed++) {
  const g = new Combat(seed), route = routes[(seed - 1) % routes.length];
  let first = null, awakened = null, ascended = null, frames = 0;
  for (; frames < 24000 && !['dead', 'win'].includes(g.state); frames++) {
    if (g.state === 'upgrade') {
      first ??= g.time;
      if (g.level === 4) awakened = g.time;
      if (g.level === 8) ascended = g.time;
      const option = g.cards.map((card, i) => ({ i, rank: route.includes(card.id)
        ? route.indexOf(card.id) : 10 + (g.skills[card.id] || 0) })).sort((a, b) => a.rank - b.rank)[0];
      g.select(option.i);
    }
    if (g.hero.energy >= 100) g.ultimate();
    if (g.hero.dashCD <= 0 && g.hero.ult <= 0) {
      // Dodge a warning underfoot, otherwise slash through the nearest enemy.
      const hazard = g.hazards.find(m => Math.hypot(m.x - g.hero.x, m.y - g.hero.y) < m.radius && !m.fired);
      if (hazard) g.dash(g.hero.x < 360 ? g.hero.x + 240 : g.hero.x - 240, g.hero.y);
      else {
        const nearest = [...g.enemies].sort((a, b) => Math.hypot(a.x - g.hero.x, a.y - g.hero.y)
          - Math.hypot(b.x - g.hero.x, b.y - g.hero.y))[0];
        if (nearest) g.dash(nearest.x, nearest.y);
      }
    }
    g.update(1 / 60);
    assert.ok(Number.isFinite(g.hero.hp) && Number.isFinite(g.hero.x) && Number.isFinite(g.hero.y));
    assert.ok(g.enemies.length <= 78 && g.effects.length <= 110 && g.projectiles.length <= 24 && g.hazards.length <= 15);
    assert.ok(Object.values(g.skills).every(n => n >= 1 && n <= 3));
    assert.ok(g.cards.every(s => SKILLS.some(v => v.id === s.id)));
  }
  assert.ok(['win', 'dead'].includes(g.state), 'Match must resolve');
  assert.ok(first < 4 && awakened < 16 && ascended < 45, 'Fast visible progression');
  reports.push({ seed, route: (seed - 1) % routes.length, result: g.state, seconds: +g.time.toFixed(1),
    actualSeconds: +(frames / 60).toFixed(1), level: g.level, kills: g.kills,
    first: +first.toFixed(2), awakened: +awakened.toFixed(1), ascended: +ascended.toFixed(1) });
}
const wins = reports.filter(r => r.result === 'win').length;
assert.ok(wins > 0, 'At least one route can beat the final boss');
console.log(JSON.stringify({ passed: true, matches: reports.length, wins, reports }, null, 2));
