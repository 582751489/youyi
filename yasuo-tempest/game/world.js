export const WORLD_SIZE = 4800;
export const SKINS = ['经典疾风', '银甲风刃', '黑金龙刃', '源计划', '灵魂莲华', '黑夜使者'];
export function skinAtLevel(level) { return level < 6 ? 0 : 1 + (Math.floor(level / 6) - 1) % 5; }
// 三路、河道及野区支路共用一张导航图；地图构建脚本也读取这些坐标。
export const NODES = [
  [640,4140],[430,3550],[330,2350],[330,850],[850,380],[2350,350],[4050,340],[4140,640],
  [1140,3600],[1800,2900],[2440,2330],[3130,1650],[3690,1020],
  [1300,4470],[2350,4450],[3850,4400],[4450,3850],[4470,2700],[4470,1250],
  [300,600],[950,850],[1550,1100],[2250,1750],[2750,2400],[3500,2900],[4220,3400],[4500,4200],
  [700,2800],[2050,3400],[1100,2100],[1650,2830],[3350,1050],[4160,1640],[3650,2200],
  [3200,2830],[1550,1560]
];
export const EDGES = [
  [0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,7],
  [0,8],[8,9],[9,10],[10,11],[11,12],[12,7],
  [0,13],[13,14],[14,15],[15,16],[16,17],[17,18],[18,7],
  [19,20],[20,21],[21,22],[22,23],[23,24],[24,25],[25,26],
  [3,19],[10,22],[10,23],[16,26],
  [1,27],[2,27],[27,29],[29,21],[29,30],[30,9],[30,28],[28,8],[28,14],
  [12,31],[31,21],[31,32],[32,18],[32,33],[33,11],[33,24],
  [34,24],[34,23],[35,21],[35,22]
];
export const CAMP_DEFS = [
  {id:'blue-south',name:'蓝BUFF',x:700,y:2800,type:3,hp:850,xp:18,respawn:45,buff:'blue'},
  {id:'red-south',name:'红BUFF',x:2050,y:3400,type:4,hp:950,xp:18,respawn:45,buff:'red'},
  {id:'kog-south',name:'大嘴巢穴',x:1100,y:2100,type:1,hp:580,xp:13,respawn:28},
  {id:'cho-south',name:'大虫子巢穴',x:1650,y:2830,type:0,hp:680,xp:15,respawn:30},
  {id:'blue-north',name:'蓝BUFF',x:3350,y:1050,type:3,hp:850,xp:18,respawn:45,buff:'blue'},
  {id:'red-north',name:'红BUFF',x:4160,y:1640,type:4,hp:950,xp:18,respawn:45,buff:'red'},
  {id:'kog-north',name:'大嘴巢穴',x:3650,y:2200,type:1,hp:580,xp:13,respawn:28},
  {id:'dragon',name:'元素巨龙',x:3200,y:2830,type:5,hp:2500,xp:42,respawn:55,buff:'dragon'},
  {id:'baron',name:'纳什男爵',x:1550,y:1560,type:2,hp:6000,xp:60,respawn:70,buff:'baron',unlock:12}
];
const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
function project(p,a,b) {
  const dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((p.x-a[0])*dx+(p.y-a[1])*dy)/(dx*dx+dy*dy)));
  return {x:a[0]+dx*t,y:a[1]+dy*t};
}
export function walkPoint(x,y) {
  const p={x:Math.max(100,Math.min(4700,x)),y:Math.max(100,Math.min(4700,y))};
  let nearest=p,best=Infinity;
  for(const [a,b] of EDGES) {
    const q=project(p,NODES[a],NODES[b]),d=distance(p,q);
    if(d<=175)return p;
    if(d<best){best=d;nearest=q;}
  }
  for(const c of CAMP_DEFS) {
    const d=distance(p,c),r=c.type>=2?230:200;
    if(d<r)return p;
  }
  return nearest;
}
export function isWalkable(x,y) { return distance({x,y},walkPoint(x,y))<1; }
export function moveActor(actor,dx,dy) {
  const p=walkPoint(actor.x+dx,actor.y+dy);
  if(distance(p,{x:actor.x+dx,y:actor.y+dy})<1){actor.x=p.x;actor.y=p.y;return;}
  if(isWalkable(actor.x+dx,actor.y))actor.x+=dx;
  if(isWalkable(actor.x,actor.y+dy))actor.y+=dy;
}
function clear(a,b) {
  const n=Math.ceil(distance(a,b)/65);
  for(let i=1;i<=n;i++)if(!isWalkable(a.x+(b.x-a.x)*i/n,a.y+(b.y-a.y)*i/n))return false;
  return true;
}
export function findRoute(start,target) {
  const end=walkPoint(target.x,target.y);
  if(clear(start,end))return [end];
  const pts=NODES.map(([x,y])=>({x,y})),s=pts.length,t=s+1;pts.push({...start},end);
  const graph=pts.map(()=>[]);
  function edge(a,b){const d=distance(pts[a],pts[b]);graph[a].push([b,d]);graph[b].push([a,d]);}
  EDGES.forEach(([a,b])=>edge(a,b));
  for(let i=0;i<s;i++){if(clear(start,pts[i]))edge(s,i);if(clear(end,pts[i]))edge(t,i);}
  const ds=pts.map(()=>Infinity),prev=[],used=new Set();ds[s]=0;
  for(let n=0;n<pts.length;n++){
    let u=-1;for(let i=0;i<ds.length;i++)if(!used.has(i)&&(u<0||ds[i]<ds[u]))u=i;
    if(u<0||!Number.isFinite(ds[u]))break;if(u===t)break;used.add(u);
    for(const [v,d] of graph[u])if(ds[u]+d<ds[v]){ds[v]=ds[u]+d;prev[v]=u;}
  }
  if(!Number.isFinite(ds[t]))return [];
  const path=[];for(let u=t;u!==s;u=prev[u])path.unshift(pts[u]);
  const result=[];let from=start;
  for(let i=0;i<path.length;){let j=path.length-1;while(j>i&&!clear(from,path[j]))j--;result.push(path[j]);from=path[j];i=j+1;}
  return result;
}
