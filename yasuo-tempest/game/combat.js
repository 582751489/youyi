import { chooseCards } from './skills.js';
import { WORLD_SIZE, CAMP_DEFS, skinAtLevel, SKINS, walkPoint, moveActor, findRoute } from './world.js';
export const WIDTH = WORLD_SIZE, HEIGHT = WORLD_SIZE;
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export class Combat {
  constructor(seed = Date.now()) { this.reset(seed); }
  reset(seed = Date.now()) {
    this.seed = seed >>> 0 || 1;
    this.time = 0; this.visualTime = 0; this.level = 1; this.xp = 0; this.nextXP = 6;
    this.kills = 0; this.combo = 0; this.comboTime = 0; this.bestCombo = 0;
    this.state = 'fight'; this.skills = {}; this.cards = [];
    this.enemies = []; this.effects = []; this.projectiles = []; this.gems = []; this.events = []; this.hazards = [];
    this.hitstop = 0; this.shake = 0; this.spawnClock = 0; this.bossStage = 0; this.finalKilled = false;
    this.nextId = 1; this.swingCount = 0; this.hitCount = 0; this.orbitClock = 0;
    this.banner = '拔刀 · 杀出重围'; this.bannerTime = 2.3; this.summarySaved = false;
    this.route = []; this.destination = null; this.buffs = {blue:0,red:0,baron:0};
    this.dragons = {infernal:0,ocean:0,mountain:0,cloud:0}; this.dragonKills = 0;
    this.camps = CAMP_DEFS.map(c => ({...c, timer:0, kills:0, enemyId:0}));
    this.hero = { x: 640, y: 4140, hp: 160, maxHP: 160, shield: 0, energy: 0, facing: 1,
      attack: .08, swing: 0, slashAngle: 0, dashCD: 0, dashTime: 0, dashVX: 0, dashVY: 0,
      invuln: 1.5, flash: 0, ult: 0, ultTick: 0, form: 0, moving: false, qCD:0, wCD:0, wall:0 };
    for (const c of this.camps) if (!c.unlock) this.spawnCamp(c);
    for (let i = 0; i < 12; i++) {
      const a = i * TAU / 12;
      const p=walkPoint(640 + Math.cos(a) * 180, 4140 + Math.sin(a) * 180);
      this.spawn(1, p.x, p.y);
    }
  }
  random() {
    let x = this.seed; x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
    this.seed = x >>> 0; return this.seed / 4294967296;
  }
  emit(kind) { if (this.events.length < 16) this.events.push(kind); }
  effect(kind, x, y, extra = {}) {
    if (this.effects.length >= 110) this.effects.shift();
    this.effects.push({ kind, x, y, age: 0, life: .4, ...extra });
  }
  spawn(type, x, y, boss = 0) {
    if (this.enemies.length >= 78) return;
    if (x === undefined) {
      const a=this.random()*TAU,r=520+this.random()*250;
      const p=walkPoint(this.hero.x+Math.cos(a)*r,this.hero.y+Math.sin(a)*r);x=p.x;y=p.y;
    }
    const hp = boss ? [0, 1400, 2500, 5200][boss] : type === 1 ? 75 + this.time * .65 : 27 + this.time * .38;
    this.enemies.push({ id: this.nextId++, x, y, type, boss, hp, maxHP: hp, age: this.random(),
      speed: boss ? 75 : type === 1 ? 82 : 112 + this.time * .3,
      atk: 1 + this.random() * .5, flash: 0, lift: 0, vx: 0, vy: 0, tell: 0,
      facing: x > this.hero.x ? -1 : 1, dead: false, special: 1.1 });
    return this.enemies[this.enemies.length-1];
  }
  spawnCamp(c) {
    const e=this.spawn(c.type,c.x,c.y,c.type===5?1:c.type===2?3:0);
    if (!e) return;
    e.campId=c.id;e.home={x:c.x,y:c.y};e.hp=e.maxHP=c.hp*(1+c.kills*.18);
    e.speed=c.type>=2?95:115;e.active=false;e.returning=false;c.enemyId=e.id;
  }
  navigate(x,y) {
    if(this.state!=='fight')return false;
    this.destination=walkPoint(x,y);this.route=findRoute(this.hero,this.destination);
    this.effect('target',this.destination.x,this.destination.y,{life:1,radius:45});
    return this.route.length>0;
  }
  castQ() {
    const h=this.hero;if(this.state!=='fight'||h.qCD>0)return false;
    h.qCD=2.2/(this.buffs.blue>0?1.35:1);h.attack=0;
    this.slash();
    const a=h.slashAngle;
    if(this.projectiles.length<24)this.projectiles.push({x:h.x,y:h.y,a,age:0,life:1.2,speed:540,r:65,hit:new Set()});
    h.swing=.26;this.emit('wind');return true;
  }
  windWall() {
    const h=this.hero;if(this.state!=='fight'||h.wCD>0)return false;
    h.wCD=8/(this.buffs.blue>0?1.35:1);h.wall=2;h.shield=Math.min(90,h.shield+30);
    this.effect('wall',h.x,h.y,{life:2,radius:170});this.emit('wind');return true;
  }
  grantCamp(c) {
    c.kills++;c.timer=c.respawn;c.enemyId=0;
    if(c.buff==='dragon') {
      const key=['infernal','ocean','mountain','cloud'][this.dragonKills++%4];
      this.dragons[key]++;
      this.banner=['炼狱龙 · 伤害提升12%','海洋龙 · 持续回复生命','山脉龙 · 护盾与减伤','云端龙 · 移速与突进提升'][ (this.dragonKills-1)%4 ];
      if(key==='mountain')this.hero.shield+=35;
    } else if(c.buff) {this.buffs[c.buff]=60;this.banner=c.name+' · 增益60秒';}
    else this.banner=c.name+' · 已清理';
    this.bannerTime=2.8;this.hero.hp=Math.min(this.hero.maxHP,this.hero.hp+25);
    this.emit('bosskill');
  }
  gainXP(amount) {
    this.xp += amount;
    if (this.state === 'fight' && this.xp >= this.nextXP) this.levelUp();
  }
  levelUp() {
    this.xp -= this.nextXP; this.level++; this.nextXP = 6 + this.level * 5;
    const h = this.hero;
    h.hp = Math.min(h.maxHP, h.hp + 15); h.invuln = Math.max(h.invuln, .6);
    const form = skinAtLevel(this.level);
    if (form !== h.form) {
      h.form = form; this.banner = '换肤觉醒 · '+SKINS[form];
      this.bannerTime = 2.7; this.effect('nova', h.x, h.y, { life: 1, radius: 270, gold: form === 2 });
      this.emit('evolve');
    } else this.emit('level');
    this.cards = chooseCards(this);
    if (this.cards.length) this.state = 'upgrade';
  }
  select(index) {
    if (this.state !== 'upgrade' || !this.cards[index]) return false;
    const skill = this.cards[index];
    this.skills[skill.id] = (this.skills[skill.id] || 0) + 1;
    this.cards = []; this.state = 'fight';
    this.banner = skill.name + ' · 已掌握'; this.bannerTime = 1.4; this.emit('select');
    if (this.xp >= this.nextXP) this.levelUp();
    return true;
  }
  hurtEnemy(e, damage, angle = 0, lift = 0, proc = true) {
    if (e.dead) return;
    const critical = this.random() < .08 + (this.skills.crit || 0) * .18;
    const actual = Math.round(damage * (critical ? 1.85 : 1)*(1+this.dragons.infernal*.12+(this.buffs.baron>0?.25:0)));
    if(e.campId)e.active=true;
    if(proc&&this.buffs.red>0)e.burn=3;
    e.hp -= actual; e.flash = .11; e.lift = Math.max(e.lift, lift);
    const push = e.boss ? 24 : 80;
    e.vx += Math.cos(angle) * push; e.vy += Math.sin(angle) * push;
    this.hitstop = Math.max(this.hitstop, .025); this.shake = Math.max(this.shake, critical ? 9 : 4);
    this.effect('number', e.x, e.y - 64, { value: actual, critical, life: .62 });
    this.effect('spark', e.x, e.y - 40, { angle, gold: this.hero.form === 2, life: .22 });
    if (this.hero.ult <= 0) this.hero.energy = Math.min(100, this.hero.energy + .8 + (this.skills.burst || 0) * .25);
    this.hitCount++;
    if (this.skills.vamp) {
      const heal = Math.min(1.2, actual * .004 * this.skills.vamp);
      if (this.hero.hp >= this.hero.maxHP) this.hero.shield = Math.min(35, this.hero.shield + heal);
      else this.hero.hp = Math.min(this.hero.maxHP, this.hero.hp + heal);
    }
    if (critical && this.skills.crit) this.effect('slash', e.x, e.y, { angle: angle + 1, radius: 82, gold: true });
    if (e.hp <= 0) {
      e.dead = true; this.kills++; this.combo++; this.comboTime = 2.3;
      this.bestCombo = Math.max(this.bestCombo, this.combo);
      this.hero.energy = Math.min(100, this.hero.energy + (this.hero.ult > 0 ? .5 : 3));
      this.hero.hp = Math.min(this.hero.maxHP, this.hero.hp + .3);
      const camp=this.camps.find(c=>c.id===e.campId);
      if (this.gems.length < 90) this.gems.push({ x: e.x, y: e.y, value: (camp?camp.xp:e.type === 1 ? 2 : 1)*(this.buffs.baron>0?1.5:1), age: 0 });
      this.effect('death', e.x, e.y - 32, { life: .38, gold: !!e.boss, size: e.boss ? 80 : 30 });
      if (camp) this.grantCamp(camp);
    }
    if (proc && this.skills.lightning && this.hitCount % 3 === 0) {
      let from = e; const used = new Set([e.id]);
      for (let n = 0; n < 2 + this.skills.lightning; n++) {
        let target = null, near = 245;
        for (const other of this.enemies) if (!other.dead && !used.has(other.id) && dist(from, other) < near) {
          target = other; near = dist(from, other);
        }
        if (!target) break;
        used.add(target.id);
        this.effect('bolt', from.x, from.y - 40, { tx: target.x, ty: target.y - 40, life: .22 });
        this.hurtEnemy(target, 18 + this.level * 2, Math.atan2(target.y - from.y, target.x - from.x), 0, false);
        from = target;
      }
    }
  }
  slash() {
    const h = this.hero;
    let target = null, near = Infinity;
    for (const e of this.enemies) if (!e.dead && dist(h, e) < near) { target = e; near = dist(h, e); }
    if (!target || near > 175 + (this.skills.reach || 0) * 30) return;
    const angle = Math.atan2(target.y - h.y, target.x - h.x);
    h.slashAngle = angle; h.facing = Math.cos(angle) >= 0 ? 1 : -1;
    h.swing = .24; this.swingCount++; this.emit('slash');
    const radius = 130 + (this.skills.reach || 0) * 32;
    const damage = (33 + this.level * 4) * (1 + (this.skills.reach || 0) * .18);
    this.effect('slash', h.x, h.y, { angle, radius, life: .22, gold: h.form === 2 });
    for (const e of this.enemies) if (!e.dead && dist(h, e) < radius) this.hurtEnemy(e, damage, angle);
    if (this.swingCount % 3 === 0) {
      const count = this.skills.wind ? 2 + (this.skills.wind >= 3 ? 1 : 0) : 1;
      for (let i = 0; i < count; i++) {
        const a = angle + (i - (count - 1) / 2) * .36;
        if (this.projectiles.length < 24) this.projectiles.push({ x: h.x, y: h.y, a, age: 0, life: 1.4,
          speed: 390, r: 45 + (this.skills.wind || 0) * 13, hit: new Set() });
      }
      this.emit('wind');
    }
    if (this.skills.haste && this.swingCount % 5 === 0) {
      this.effect('nova', h.x, h.y, { radius: radius + 45, life: .4, gold: h.form === 2 });
      for (const e of this.enemies) if (!e.dead && dist(h, e) < radius + 45) this.hurtEnemy(e, damage * .55, angle, .4, false);
    }
  }
  dash(x, y) {
    const h = this.hero;
    if (this.state !== 'fight' || h.dashCD > 0 || h.ult > 0) return false;
    let dx = x - h.x, dy = y - h.y, length = Math.hypot(dx, dy);
    if (length < 10) { dx = h.facing; dy = 0; length = 1; }
    const a = Math.atan2(dy, dx), travel = Math.min(245 + (this.skills.dash || 0) * 22+this.dragons.cloud*20, Math.max(160, length));
    h.dashTime = .17; h.dashVX = dx / length * travel / .17; h.dashVY = dy / length * travel / .17;
    h.dashCD = 1.05 / ((1 + (this.skills.dash || 0) * .3)*(this.buffs.blue>0?1.35:1)); h.invuln = Math.max(h.invuln, .32);
    h.facing = dx >= 0 ? 1 : -1; h.swing = .23; h.slashAngle = a;
    const end=walkPoint(h.x+dx/length*travel,h.y+dy/length*travel);
    this.effect('trail', h.x, h.y, { tx:end.x,ty:end.y, life: .35, gold: h.form === 2 });
    for (const e of this.enemies) {
      const ex = e.x - h.x, ey = e.y - h.y, along = ex * Math.cos(a) + ey * Math.sin(a);
      const across = Math.abs(-ex * Math.sin(a) + ey * Math.cos(a));
      if (!e.dead && along > -70 && along < travel + 55 && across < 80)
        this.hurtEnemy(e, 48 + this.level * 6, a, .35);
    }
    if (this.skills.dash) {
      this.effect('nova', h.x, h.y, { radius: 155, life: .3, gold: h.form === 2 });
      for (const e of this.enemies) if (!e.dead && dist(h, e) < 155) this.hurtEnemy(e, 28 + this.level * 3, a, .35, false);
    }
    this.shake = 10; this.emit('dash'); return true;
  }
  ultimate() {
    const h = this.hero;
    if (this.state !== 'fight' || h.energy < 100 || h.ult > 0) return false;
    h.energy = 0; h.ult = 1.05; h.ultTick = 0; h.invuln = 1.4;
    this.banner = '狂风绝息斩'; this.bannerTime = 1.4; this.shake = 16;
    this.effect('nova', h.x, h.y, { life: 1.05, radius: 490, gold: h.form === 2 });
    for (const e of this.enemies) if (!e.dead && dist(h, e) < 510) e.lift = 1.2;
    this.emit('ult'); return true;
  }
  hurtHero(amount) {
    const h = this.hero;
    if (h.invuln > 0 || h.ult > 0) return;
    amount=Math.round(amount/(1+this.dragons.mountain*.12)*(h.wall>0?.25:1));
    const block = Math.min(h.shield, amount); h.shield -= block; h.hp -= amount - block;
    h.invuln = .48; h.flash = .18; this.shake = 12; this.emit('hurt');
    this.effect('number', h.x, h.y - 120, { value: '-' + amount, hurt: true, life: .7 });
    if (h.hp <= 0) { h.hp = 0; this.state = 'dead'; this.emit('dead'); }
  }
  update(dt, move = null) {
    dt = Math.min(.05, Math.max(0, dt)); this.visualTime += dt;
    this.bannerTime = Math.max(0, this.bannerTime - dt);
    this.shake = Math.max(0, this.shake - dt * 42);
    for (const ef of this.effects) ef.age += dt;
    this.effects = this.effects.filter(e => e.age < e.life);
    if (this.state !== 'fight') return;
    if (this.hitstop > 0) { this.hitstop -= dt; return; }
    this.time += dt;
    const h = this.hero;
    for (const key of ['attack', 'swing', 'dashCD', 'invuln', 'flash','qCD','wCD','wall']) h[key] = Math.max(0, h[key] - dt);
    for(const key of Object.keys(this.buffs))this.buffs[key]=Math.max(0,this.buffs[key]-dt);
    h.hp=Math.min(h.maxHP,h.hp+dt*(this.dragons.ocean*2+(this.buffs.red>0?1.2:0)));
    h.energy=Math.min(100,h.energy+dt*(this.buffs.blue>0?.4:0));
    for(const c of this.camps){
      if(c.enemyId)continue;
      c.timer=Math.max(0,c.timer-dt);
      if(!c.timer&&(!c.unlock||this.level>=c.unlock))this.spawnCamp(c);
    }
    this.comboTime -= dt; if (this.comboTime <= 0) this.combo = 0;
    if (h.ult > 0) {
      h.ult -= dt; h.ultTick -= dt; h.swing = .18;
      if (h.ultTick <= 0) {
        h.ultTick = .16; this.shake = 14;
        this.effect('slash', h.x, h.y - 70, { angle: this.random() * TAU, radius: 290, life: .2, gold: h.form === 2 });
        for (const e of this.enemies) if (!e.dead && dist(h, e) < 520)
          this.hurtEnemy(e, 30 + this.level * 5 + (this.skills.burst || 0) * 14, this.random() * TAU, .55, false);
        if (h.ult <= .16) {
          this.effect('nova', h.x, h.y, { radius: 550, life: .6, gold: h.form === 2 });
          this.emit('impact');
        }
      }
    }
    h.moving = false;
    if (h.dashTime > 0) {
      h.dashTime -= dt; moveActor(h,h.dashVX * dt,h.dashVY * dt); h.moving = true;
    } else if (h.ult <= 0) {
      let vx = 0, vy = 0;
      if (move) { vx = move.x; vy = move.y;this.route=[];this.destination=null; }
      else if(this.route.length){
        const p=this.route[0],d=dist(h,p);
        if(d<14){h.x=p.x;h.y=p.y;this.route.shift();if(!this.route.length)this.destination=null;}
        else {vx=(p.x-h.x)/d;vy=(p.y-h.y)/d;}
      }
      else {
        let target = null, near = Infinity;
        for (const e of this.enemies) if (!e.dead && (!e.campId||e.active) && dist(h, e) < near && dist(h,e)<650) { target = e; near = dist(h, e); }
        if (target && near > 88) { vx = (target.x - h.x) / near; vy = (target.y - h.y) / near; }
      }
      const length = Math.hypot(vx, vy);
      if (length > .05) {
        const speed=(this.route.length||move?365:310)*(1+this.dragons.cloud*.1);
        moveActor(h,vx / Math.max(1, length) * speed * dt,vy / Math.max(1, length) * speed * dt);
        if (Math.abs(vx) > .1) h.facing = vx > 0 ? 1 : -1;
        h.moving = true;
      }
      if (h.attack <= 0) { this.slash(); h.attack = .34 / (1 + (this.skills.haste || 0) * .22 + Math.floor(this.level/6) * .1); }
    }
    for (const e of this.enemies) {
      if (e.dead) continue;
      e.age += dt; e.flash = Math.max(0, e.flash - dt); e.lift = Math.max(0, e.lift - dt);
      if(e.campId){
        if(dist(h,e.home)<480&&!e.returning)e.active=true;
        if(dist(h,e.home)>650||dist(e,e.home)>420){e.active=false;e.returning=true;e.tell=0;e.burn=0;}
        if(e.returning){
          const d=dist(e,e.home);e.hp=Math.min(e.maxHP,e.hp+e.maxHP*dt*.35);
          if(d<15){e.x=e.home.x;e.y=e.home.y;e.hp=e.maxHP;e.returning=false;}
          else moveActor(e,(e.home.x-e.x)/d*220*dt,(e.home.y-e.y)/d*220*dt);
          continue;
        }
        if(!e.active)continue;
      }
      if(e.burn>0){e.burn-=dt;e.burnTick=(e.burnTick||0)-dt;if(e.burnTick<=0){e.burnTick=.5;this.hurtEnemy(e,10+this.level*1.5,0,0,false);}}
      if (e.boss) {
        e.special -= dt;
        if (e.special <= 0) {
          e.special = 2.8 - e.boss * .25;
          for (let i = -1; i <= 1; i++) if (this.hazards.length < 15) this.hazards.push({
            x: h.x + i * 125, y: h.y + Math.abs(i) * 40,
            age: 0, delay: .85, radius: 110, source: e.id, damage: 24 + e.boss * 6 });
          this.emit('danger');
        }
      }
      if (!e.boss && e.type === 1 && this.time > 18) {
        e.special -= dt;
        if (e.special <= 0) {
          e.special = 3.6;
          if (this.hazards.length < 15) this.hazards.push({ x: h.x, y: h.y,
            age: 0, delay: .75, radius: 80, source: e.id, damage: 13 });
        }
      }
      moveActor(e,e.vx * dt,e.vy * dt);
      e.vx *= Math.max(0, 1 - dt * 8); e.vy *= Math.max(0, 1 - dt * 8);
      if (e.lift > 0) continue;
      const distance = dist(e, h); const a = Math.atan2(h.y - e.y, h.x - e.x);
      e.facing = h.x > e.x ? 1 : -1;
      if (e.tell > 0) {
        e.tell -= dt;
        if (e.tell <= 0) {
          this.effect('enemyhit', e.x, e.y, { radius: e.boss ? 180 : 90, life: .35 });
          if (distance < (e.boss ? 185 : 95)) this.hurtHero(e.boss ? 26 : e.type ? 13 : 7);
          e.atk = e.boss ? 1.8 : 1.1;
        }
      } else {
        if (distance > (e.boss ? 120 : 48)) {
          moveActor(e,Math.cos(a) * e.speed * dt,Math.sin(a) * e.speed * dt);
        }
        e.atk -= dt;
        if (e.atk <= 0 && distance < (e.boss ? 230 : 82)) e.tell = e.boss ? .72 : .38;
      }
    }
    for (const mark of this.hazards) {
      mark.age += dt;
      if (mark.age >= mark.delay && !mark.fired) {
        mark.fired = true;
        this.effect('enemyhit', mark.x, mark.y, { radius: mark.radius, life: .36 });
        if (Math.hypot(h.x - mark.x, h.y - mark.y) < mark.radius) this.hurtHero(mark.damage);
      }
    }
    this.hazards = this.hazards.filter(mark => mark.age < mark.delay + .35 && this.enemies.some(e => !e.dead && e.id === mark.source));
    // Lightweight separation keeps enemy silhouettes and telegraphs readable.
    for (let i = 0; i < this.enemies.length; i++) {
      const a = this.enemies[i]; if (a.dead) continue;
      for (let j = i + 1; j < this.enemies.length; j++) {
        const b = this.enemies[j]; if (b.dead) continue;
        const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
        if (len > .01 && len < 42) {
          const push = (42 - len) * .5;
          moveActor(a,-dx / len * push,-dy / len * push);moveActor(b,dx / len * push,dy / len * push);
        }
      }
    }
    for (const p of this.projectiles) {
      p.age += dt; p.x += Math.cos(p.a) * p.speed * dt; p.y += Math.sin(p.a) * p.speed * dt;
      for (const e of this.enemies) if (!e.dead && !p.hit.has(e.id) && dist(p, e) < p.r + 25) {
        p.hit.add(e.id); this.hurtEnemy(e, 40 + this.level * 4, p.a, .65);
      }
    }
    this.projectiles = this.projectiles.filter(p => p.age < p.life);
    this.orbitClock -= dt;
    if (this.skills.orbit && this.orbitClock <= 0) {
      this.orbitClock = .25;
      const count = 1 + this.skills.orbit;
      for (let i = 0; i < count; i++) {
        const a = this.time * 3.8 + i * TAU / count;
        const sword = { x: h.x + Math.cos(a) * 125, y: h.y + Math.sin(a) * 125 };
        for (const e of this.enemies) if (!e.dead && dist(sword, e) < 70) this.hurtEnemy(e, 16 + this.level * 2, a, 0, false);
      }
    }
    for (const gem of this.gems) {
      gem.age += dt; const length = dist(gem, h);
      if (length < 280 || gem.age > 1.2) {
        const rate = Math.min(1, dt * 8);
        gem.x += (h.x - gem.x) * rate; gem.y += (h.y - gem.y) * rate;
      }
      if (dist(gem, h) < 28) { gem.collected = true; this.gainXP(gem.value); }
    }
    this.gems = this.gems.filter(g => !g.collected);
    this.enemies = this.enemies.filter(e => !e.dead);
    this.enemies = this.enemies.filter(e => e.campId || dist(e,h)<1400);
    if (this.state !== 'fight') return;
    this.spawnClock -= dt;
    if (this.spawnClock <= 0) {
      this.spawnClock = Math.max(.35, .72 - this.time * .002);
      const count = this.level>12?4:3;
      for (let i = 0; i < count; i++) this.spawn(this.random()<.5?1:0);
    }
  }
}
