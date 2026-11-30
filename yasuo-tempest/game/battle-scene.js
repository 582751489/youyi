import { art } from './assets.js';
import { WORLD_SIZE, NODES, EDGES, SKINS } from './world.js';
const skinKeys=['hero','awakened','ascended','project','spirit','nightbringer'];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const inside=(p,r)=>r&&p.x>=r.x&&p.x<=r.x+r.w&&p.y>=r.y&&p.y<=r.y+r.h;
export function createBattleScene(detail) {
  let app,layout,press=null,move=null,keys=new Set();
  function arrange() {
    const b=app.box;if(!b){layout=null;return;}
    const w=b.right-b.left,h=b.bottom-b.top;
    const arena={x:b.left,y:b.top+156,w,h:Math.max(180,h-278),k:w/960};
    const bw=(w-30)/4,by=b.bottom-110;
    layout={arena,buttons:['Q','W','E','R'].map((key,i)=>({x:b.left+i*(bw+10),y:by,w:bw,h:106,key})),
      minimap:{x:b.right-Math.min(194,w*.33),y:by-Math.min(194,w*.33)-18,w:Math.min(194,w*.33),h:Math.min(194,w*.33)},
      restart:{x:b.right-100,y:b.top,w:100,h:48},cards:[]};
    const ch=128;
    layout.cards=[0,1,2].map(i=>({x:b.left+12,y:arena.y+arena.h/2-215+i*(ch+12),w:w-24,h:ch}));
  }
  function camera() {
    const r=layout.arena,h=app.game.hero,vw=r.w/r.k,vh=r.h/r.k;
    return {x:clamp(h.x-vw/2,0,WORLD_SIZE-vw),y:clamp(h.y-vh*.57,0,Math.max(0,WORLD_SIZE-vh)),w:vw,h:vh};
  }
  function worldPoint(p) {const a=layout.arena,c=camera();return {x:c.x+(p.x-a.x)/a.k,y:c.y+(p.y-a.y)/a.k};}
  function text(ctx,s,x,y,size=24,color='#d5e5e9',align='left') {
    ctx.fillStyle=color;ctx.font=`${size}px ${app.font}`;ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillText(s,x,y);
  }
  function panel(ctx,r,color='#091b25',stroke='#416169',radius=12) {
    ctx.beginPath();ctx.roundRect(r.x,r.y,r.w,r.h,radius);ctx.fillStyle=color;ctx.fill();
    ctx.strokeStyle=stroke;ctx.lineWidth=2;ctx.stroke();
  }
  function bar(ctx,x,y,w,h,ratio,color) {
    ctx.fillStyle='#07141b';ctx.fillRect(x,y,w,h);ctx.fillStyle=color;ctx.fillRect(x,y,w*clamp(ratio,0,1),h);
  }
  function sprite(ctx,image,cell,row,frame,x,y,size,facing=1,flash=0) {
    if(!image){ctx.fillStyle=row?'#b148a7':'#66d8db';ctx.beginPath();ctx.ellipse(x,y-size*.35,size*.25,size*.4,0,0,Math.PI*2);ctx.fill();return;}
    ctx.save();ctx.translate(x,y);ctx.scale(facing,1);
    ctx.drawImage(image,frame*cell,row*cell,cell,cell,-size/2,-size,size,size);
    if(flash>0){ctx.globalAlpha=.65;ctx.strokeStyle='#fff3c1';ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,-size*.4,size*.27,-1.1,1.1);ctx.stroke();}
    ctx.restore();
  }
  function circle(ctx,x,y,r,color,width=3) {ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();}
  function renderWorld(ctx) {
    const g=app.game,h=g.hero,r=layout.arena,c=camera();
    ctx.save();ctx.beginPath();ctx.rect(r.x,r.y,r.w,r.h);ctx.clip();
    ctx.fillStyle='#142b24';ctx.fillRect(r.x,r.y,r.w,r.h);
    const terrain=art.riftHD||art.rift;
    if(terrain)ctx.drawImage(terrain,c.x/WORLD_SIZE*terrain.width,c.y/WORLD_SIZE*terrain.height,c.w/WORLD_SIZE*terrain.width,c.h/WORLD_SIZE*terrain.height,r.x,r.y,r.w,r.h);
    ctx.translate(r.x-c.x*r.k,r.y-c.y*r.k);ctx.scale(r.k,r.k);
    // 只在同步首帧尚未加载纹理时绘制可读的道路。
    if(!terrain){ctx.strokeStyle='#59604a';ctx.lineWidth=350;ctx.lineCap='round';for(const [a,b]of EDGES){ctx.beginPath();ctx.moveTo(...NODES[a]);ctx.lineTo(...NODES[b]);ctx.stroke();}}
    if(g.route.length){
      ctx.strokeStyle='#c0f2c0';ctx.lineWidth=3;ctx.setLineDash([12,15]);ctx.beginPath();ctx.moveTo(h.x,h.y);
      for(const p of g.route)ctx.lineTo(p.x,p.y);ctx.stroke();ctx.setLineDash([]);
    }
    const visible=(x,y,margin=240)=>x>c.x-margin&&x<c.x+c.w+margin&&y>c.y-margin&&y<c.y+c.h+margin;
    for(const camp of g.camps)if(visible(camp.x,camp.y)){
      const color=camp.buff==='blue'?'#68ceff':camp.buff==='red'?'#ff8658':camp.buff==='dragon'?'#f0c881':'#c5a9ff';
      circle(ctx,camp.x,camp.y,camp.type>=2?160:115,color+'80',3);
      text(ctx,camp.name,camp.x,camp.y+56,25,color,'center');
      if(!camp.enemyId)text(ctx,camp.unlock&&g.level<camp.unlock?'12级苏醒':Math.ceil(camp.timer)+'秒刷新',camp.x,camp.y+86,23,'#e4e8db','center');
    }
    for(const mark of g.hazards)if(visible(mark.x,mark.y)){
      ctx.fillStyle=`rgba(255,50,60,${.12+.25*mark.age/mark.delay})`;ctx.beginPath();ctx.arc(mark.x,mark.y,mark.radius,0,Math.PI*2);ctx.fill();
      circle(ctx,mark.x,mark.y,mark.radius,'#ff655c',4);
      circle(ctx,mark.x,mark.y,mark.radius*clamp(mark.age/mark.delay,0,1),'#ffc5a0',3);
    }
    const shake=g.shake;ctx.translate(Math.sin(g.visualTime*87)*shake,Math.cos(g.visualTime*101)*shake*.6);
    for(const gem of g.gems)if(visible(gem.x,gem.y)){
      ctx.save();ctx.translate(gem.x,gem.y);ctx.rotate(Math.PI/4);ctx.fillStyle='#80f9dc';ctx.fillRect(-7,-7,14,14);ctx.restore();
    }
    const actors=g.enemies.filter(e=>visible(e.x,e.y)).map(e=>({e,y:e.y}));actors.push({y:h.y,hero:true});actors.sort((a,b)=>a.y-b.y);
    for(const actor of actors){
      if(actor.hero){
        ctx.fillStyle='#0007';ctx.beginPath();ctx.ellipse(h.x,h.y+4,43,17,0,0,Math.PI*2);ctx.fill();
        if(h.ult>0||h.dashTime>0){
          for(let i=3;i>0;i--){ctx.globalAlpha=.12*i;sprite(ctx,art[skinKeys[h.form]]||art.hero,224,1,Math.floor(g.visualTime*18)%4,h.x-h.facing*i*24,h.y,165,h.facing);}
          ctx.globalAlpha=1;
        }
        const attacking=h.swing>0||h.ult>0,frame=attacking?Math.min(3,Math.floor((.26-h.swing)*16)):Math.floor(g.visualTime*(h.moving?12:3))%4;
        sprite(ctx,art[skinKeys[h.form]]||art.hero,224,attacking?1:0,clamp(frame,0,3),h.x,h.y-(h.ult>0?38:0),165,h.facing,h.flash);
        if(h.wall>0)circle(ctx,h.x,h.y-40,100,'#96ecff',5);
        for(const [key,col]of [['blue','#5cbbff'],['red','#ff7857'],['baron','#c391ff']])if(g.buffs[key]>0){
          circle(ctx,h.x,h.y,48+(key==='baron'?16:0),col,3);
        }
        bar(ctx,h.x-52,h.y-171,104,8,h.hp/h.maxHP,'#76e6aa');
        if(h.shield>0)bar(ctx,h.x-52,h.y-161,104,4,h.shield/90,'#a9e4ff');
      } else {
        const e=actor.e,size=e.type===2?235:e.type===5?225:e.campId?165:125;
        ctx.fillStyle='#0006';ctx.beginPath();ctx.ellipse(e.x,e.y,size*.25,14,0,0,Math.PI*2);ctx.fill();
        let image=e.type>=3?art.jungle:art.enemies,row=e.type>=3?e.type-3:e.type;
        if(!image&&e.type>=3){image=art.enemies;row=e.type===5?2:0;}
        sprite(ctx,image,176,row,e.tell>0?3:Math.floor(e.age*9)%4,e.x,e.y-(e.lift>0?35:0),size,e.facing,e.flash);
        if(e.hp<e.maxHP||e.active)bar(ctx,e.x-size*.3,e.y-size-8,size*.6,7,e.hp/e.maxHP,e.campId?'#ffd288':'#eb6584');
        if(e.tell>0)circle(ctx,e.x,e.y,e.boss?180:85,'#ff7065',4);
      }
    }
    for(const p of g.projectiles)if(visible(p.x,p.y)){
      ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.a);ctx.strokeStyle='#b8f9ff';
      for(let i=0;i<3;i++){ctx.lineWidth=5-i;ctx.beginPath();ctx.ellipse(-i*22,0,28+i*7,p.r*(.5+i*.2),Math.sin(g.visualTime*20+i)*.4,0,Math.PI*2);ctx.stroke();}ctx.restore();
    }
    for(const ef of g.effects)if(visible(ef.x,ef.y,600)){
      const t=ef.age/ef.life;ctx.save();ctx.globalAlpha=1-t;const color=ef.gold?'#ffe098':'#b2f7ff';
      if(ef.kind==='number')text(ctx,String(ef.value),ef.x,ef.y-t*55,ef.critical?36:25,ef.hurt?'#ff8791':ef.critical?'#ffe49c':'#efffff','center');
      else if(ef.kind==='slash'){
        ctx.translate(ef.x,ef.y-45);ctx.rotate(ef.angle);ctx.strokeStyle=color;ctx.lineWidth=15*(1-t)+2;
        ctx.beginPath();ctx.ellipse(0,0,ef.radius,ef.radius*.5,0,-1.3+t*.4,1.3+t*.4);ctx.stroke();
      }else if(ef.kind==='trail'||ef.kind==='bolt'){
        ctx.strokeStyle=color;ctx.lineCap='round';ctx.lineWidth=ef.kind==='trail'?28*(1-t):4;ctx.beginPath();ctx.moveTo(ef.x,ef.y-40);ctx.lineTo(ef.tx,ef.ty-40);ctx.stroke();
      }else if(ef.kind==='nova'||ef.kind==='enemyhit'||ef.kind==='target'||ef.kind==='wall'){
        circle(ctx,ef.x,ef.y,(ef.radius||60)*(ef.kind==='wall'?1:.3+t*.7),ef.kind==='enemyhit'?'#ff806b':color,ef.kind==='nova'?12*(1-t)+2:4);
      }else {
        ctx.strokeStyle=color;ctx.lineWidth=3;
        for(let i=0;i<7;i++){const a=i*Math.PI*2/7+(ef.angle||0),len=(ef.size||32)*(t+.2);ctx.beginPath();ctx.moveTo(ef.x+Math.cos(a)*len*.4,ef.y-30+Math.sin(a)*len*.4);ctx.lineTo(ef.x+Math.cos(a)*len,ef.y-30+Math.sin(a)*len);ctx.stroke();}
      }ctx.restore();
    }
    if(g.skills.orbit){for(let i=0;i<=g.skills.orbit;i++){const a=g.time*3.8+i*Math.PI*2/(g.skills.orbit+1),x=h.x+Math.cos(a)*125,y=h.y+Math.sin(a)*125;
      ctx.save();ctx.translate(x,y);ctx.rotate(a+Math.PI/4);ctx.fillStyle='#baf6ff';ctx.fillRect(-4,-32,8,60);ctx.restore();}}
    ctx.restore();
  }
  function minimap(ctx) {
    const g=app.game,m=layout.minimap,c=camera(),k=m.w/WORLD_SIZE;
    panel(ctx,m,'#0a211e','#c4ae72',3);
    if(art.rift)ctx.drawImage(art.rift,m.x+2,m.y+2,m.w-4,m.h-4);
    ctx.save();ctx.beginPath();ctx.rect(m.x,m.y,m.w,m.h);ctx.clip();
    ctx.strokeStyle='#e4f6dc';ctx.lineWidth=1.5;ctx.strokeRect(m.x+c.x*k,m.y+c.y*k,c.w*k,c.h*k);
    for(const e of g.enemies)if(!e.campId){ctx.fillStyle='#ed6876';ctx.fillRect(m.x+e.x*k-1,m.y+e.y*k-1,2,2);}
    for(const camp of g.camps){
      ctx.fillStyle=!camp.enemyId?'#656b61':camp.buff==='blue'?'#58c6ff':camp.buff==='red'?'#ff7953':camp.buff==='dragon'?'#ffe08a':'#d395ff';
      ctx.beginPath();ctx.arc(m.x+camp.x*k,m.y+camp.y*k,camp.buff==='dragon'||camp.buff==='baron'?5:3.5,0,Math.PI*2);ctx.fill();
    }
    if(g.destination)circle(ctx,m.x+g.destination.x*k,m.y+g.destination.y*k,6,'#fff7ad',2);
    ctx.fillStyle='#c9ffef';ctx.beginPath();ctx.arc(m.x+g.hero.x*k,m.y+g.hero.y*k,4,0,Math.PI*2);ctx.fill();ctx.restore();
    text(ctx,'点小地图前往野区',m.x+m.w/2,m.y-13,18,'#c5d8ce','center');
  }
  function render(ctx) {
    ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#050e15';ctx.fillRect(0,0,app.canvas.width,app.canvas.height);
    app.applyDesignTransform(ctx);if(!layout)return;
    const b=app.box,g=app.game,h=g.hero,w=b.right-b.left;
    renderWorld(ctx);
    const top={x:b.left,y:b.top,w,h:146};panel(ctx,top,'#091b25','#5c7777');
    text(ctx,'疾风狂潮',b.left+18,b.top+27,32,'#f1ddb0');
    text(ctx,'Lv.'+g.level+' · '+SKINS[h.form],b.left+18,b.top+65,25,'#bbf6ed');
    text(ctx,g.kills+' 斩杀',b.left+w*.61,b.top+27,23,'#e0e9e6');
    panel(ctx,layout.restart,'#17303b','#5c7777',6);text(ctx,'重开',b.right-50,b.top+24,22,'#c4d5d8','center');
    bar(ctx,b.left+18,b.top+91,w-36,13,h.hp/h.maxHP,'#5cd69b');
    text(ctx,Math.ceil(h.hp)+' / '+h.maxHP,b.left+24,b.top+97,17,'#edfff5');
    bar(ctx,b.left+18,b.top+115,w-36,7,g.xp/g.nextXP,'#65cfe2');
    text(ctx,'经验 '+Math.floor(g.xp)+'/'+g.nextXP+'  ·  '+(6-g.level%6)+'级后换肤',b.left+18,b.top+135,18,'#a6c6cb');
    if(g.bannerTime>0){const r={x:b.left+8,y:layout.arena.y+12,w:w-16,h:55};panel(ctx,r,'#0a202be8','#769894');text(ctx,g.banner,r.x+r.w/2,r.y+28,25,'#f8e6b9','center');}
    else text(ctx,detail?'点地面走位 · 点怪突进 · QWER技能':'点地面走位 · 点怪突进',b.left+16,layout.arena.y+25,21,'#e1eadb');
    let y=layout.arena.y+85;
    for(const [key,name,col]of [['blue','蓝BUFF','#80ccff'],['red','红BUFF','#ffac8b'],['baron','男爵','#d0abff']])if(g.buffs[key]>0){text(ctx,name+' '+Math.ceil(g.buffs[key])+'s',b.left+14,y,23,col);y+=30;}
    const dragonNames={infernal:'火',ocean:'水',mountain:'土',cloud:'风'};
    if(g.dragonKills)text(ctx,'龙魂 '+Object.entries(g.dragons).filter(([,n])=>n).map(([k,n])=>dragonNames[k]+n).join(' '),b.left+14,y,22,'#ffe29f');
    if(g.combo>3)text(ctx,g.combo+' 连斩',b.left+16,layout.arena.y+layout.arena.h-35,30,'#ffe5aa');
    minimap(ctx);
    const names=['斩钢闪','风之障','踏前斩','绝息斩'],colors=['#72dce9','#a2dbe6','#90e6ce','#ebc77b'];
    layout.buttons.forEach((r,i)=>{
      const cd=[h.qCD,h.wCD,h.dashCD,h.energy<100?(100-h.energy)/10:0][i],enabled=g.state==='fight'&&cd<=0;
      panel(ctx,r,enabled?'#163945':'#10252f',enabled?colors[i]:'#40565f',10);
      text(ctx,r.key,r.x+19,r.y+22,22,colors[i]);text(ctx,names[i],r.x+r.w/2,r.y+55,Math.min(24,r.w/4.5),enabled?'#f0f8ef':'#8aa4ac','center');
      text(ctx,i===3?(h.energy>=100?'释放':Math.floor(h.energy)+'%'):cd>0?cd.toFixed(1)+'s':'就绪',r.x+r.w/2,r.y+84,21,enabled?colors[i]:'#758f9b','center');
      if(i===3)bar(ctx,r.x+8,r.y+r.h-8,r.w-16,3,h.energy/100,colors[i]);
    });
    if(g.state==='upgrade'){
      ctx.fillStyle='#03101aba';ctx.fillRect(layout.arena.x,layout.arena.y,layout.arena.w,layout.arena.h);
      text(ctx,'升级 · 选择一项强化',b.left+w/2,layout.cards[0].y-40,30,'#f2e1b4','center');
      g.cards.forEach((card,i)=>{const r=layout.cards[i];panel(ctx,r,'#102935',card.color,12);
        text(ctx,card.name,r.x+20,r.y+30,29,card.color);text(ctx,'等级 '+((g.skills[card.id]||0)+1),r.x+r.w-20,r.y+30,21,'#c2d6df','right');
        // 长描述按真实宽度折行，避免压到宿主按钮。
        let line='',lines=[];ctx.font=`22px ${app.font}`;for(const ch of card.desc){if(ctx.measureText(line+ch).width>r.w-40){lines.push(line);line='';}line+=ch;}lines.push(line);
        lines.slice(0,2).forEach((s,n)=>text(ctx,s,r.x+20,r.y+70+n*28,22,'#c2d6df'));
      });
    }else if(g.state==='dead'){
      const r={x:b.left+15,y:layout.arena.y+layout.arena.h*.35,w:w-30,h:235};panel(ctx,r,'#0c2029ed','#e0b57b');
      text(ctx,'疾风仍可再起',r.x+r.w/2,r.y+44,36,'#f4d8a5','center');
      text(ctx,'Lv.'+g.level+'  ·  '+g.kills+'斩杀  ·  '+g.dragonKills+'条龙',r.x+r.w/2,r.y+102,25,'#e6eff0','center');
      text(ctx,'红圈蓄力前突进躲开；刷红蓝增益续航',r.x+r.w/2,r.y+153,21,'#b9d0d6','center');
      text(ctx,'点击右上角重开',r.x+r.w/2,r.y+197,25,'#8aeadc','center');
    }
  }
  function cast(i){
    const g=app.game,h=g.hero;
    if(i===0)g.castQ();if(i===1)g.windWall();
    if(i===2){const e=g.enemies.filter(e=>!e.dead&&Math.hypot(e.x-h.x,e.y-h.y)<600).sort((a,b)=>Math.hypot(a.x-h.x,a.y-h.y)-Math.hypot(b.x-h.x,b.y-h.y))[0];g.dash(e?.x??h.x+Math.cos(h.slashAngle)*240,e?.y??h.y+Math.sin(h.slashAngle)*240);}
    if(i===3)g.ultimate();app.vibrate();app.invalidate();
  }
  function tap(p){
    const g=app.game;
    if(inside(p,layout.restart)){app.recordRun(true);g.reset();return;}
    if(g.state==='upgrade'){const i=layout.cards.findIndex(r=>inside(p,r));if(i>=0)g.select(i);return;}
    const i=layout.buttons.findIndex(r=>inside(p,r));if(i>=0){cast(i);return;}
    if(inside(p,layout.minimap)){const m=layout.minimap;g.navigate((p.x-m.x)/m.w*WORLD_SIZE,(p.y-m.y)/m.h*WORLD_SIZE);return;}
    if(inside(p,layout.arena)){
      const q=worldPoint(p),e=g.enemies.find(e=>Math.hypot(e.x-q.x,e.y-50-q.y)<85);
      if(e)g.dash(e.x,e.y);g.navigate(e?.x??q.x,e?.y??q.y);
    }
  }
  return {
    mount(a){app=a;arrange();},
    unmount(){press=null;move=null;keys.clear();},
    onLayout(){arrange();press=null;move=null;},
    cancelPress(){press=null;move=null;keys.clear();},
    getLayout(){return layout?{...layout,camera:camera()}:null;},
    onPointer(type,p,e){
      if(!layout)return;
      if(type==='pointerdown'){
        press={...p,id:e.pointerId,drag:false,arena:inside(p,layout.arena)&&!inside(p,layout.minimap),consumed:false};
        app.audio.unlock?.();
        const isButton=layout.buttons.some(r=>inside(p,r))||app.game.state==='upgrade'&&layout.cards.some(r=>inside(p,r));
        if(isButton||detail&&inside(p,layout.minimap)){tap(p);press.consumed=true;}
      }
      else if(type==='pointermove'&&press&&e.pointerId===press.id){
        if(Math.hypot(p.x-press.x,p.y-press.y)>18)press.drag=true;
        if(detail&&press.drag&&press.arena&&app.game.state==='fight'){
          const q=worldPoint(p),h=app.game.hero,d=Math.hypot(q.x-h.x,q.y-h.y);
          move=d>20?{x:(q.x-h.x)/d,y:(q.y-h.y)/d}:null;
        }
      }else if(type==='pointerup'&&press&&e.pointerId===press.id){if(!press.drag&&!press.consumed)tap(p);press=null;move=null;app.invalidate();}
      else if(type==='pointercancel'){press=null;move=null;}
    },
    onKey(type,e){
      if(!detail)return;const k=e.key.toLowerCase();
      if(['arrowup','arrowdown','arrowleft','arrowright','i','j','k','l','q','w','e','r','1','2','3'].includes(k))e.preventDefault();
      if(type==='keyup'){keys.delete(k);return;}keys.add(k);if(e.repeat)return;
      if(app.game.state==='upgrade'&&'123'.includes(k))app.game.select(+k-1);
      else if('qwer'.includes(k)&&k.length===1)cast('qwer'.indexOf(k));
    },
    update(dt){
      const dx=(keys.has('arrowright')||keys.has('l')?1:0)-(keys.has('arrowleft')||keys.has('j')?1:0);
      const dy=(keys.has('arrowdown')||keys.has('k')?1:0)-(keys.has('arrowup')||keys.has('i')?1:0);
      app.game.update(dt,dx||dy?{x:dx,y:dy}:move);
      for(const event of app.game.events.splice(0))app.audio.play?.(event);
      app.recordGrowth();app.recordRun();return true;
    },render
  };
}
