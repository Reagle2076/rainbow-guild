import type {MercBattle,Merc,MercEvent,Role} from './mercTypes';
import type {Side,Move} from './contest';
import {type Action,type Pt,type Fence,Arena,length,advance,dist,dir,arc,face,toward,ahead,confine,launch,turn,fly,lineDist,nearSegment,clamp} from './ringMotion';
import {behind,isMist} from './duckMind';
import {scriptCenter} from './pandaMind';
import {memory,type Mind,chooseTarget,clearLane,predict,incoming,steer,wardCenter} from './mercTactics';

const dt=1/60;
const durations={idle:1,write:60,send:15,sweep:33,ward:16,smoke:33,aim:13,fire:13,reload:96};
import {MercSkills,hasKit,type Hit} from './mercSkills';
function meleePower(p:Merc){
 const heavy=p.action==='kick';
 return p.role==='chestnut'?(heavy?10:7):(heavy?9:12)
}
function enter(p:Merc,action:Action,aim:number){
 p.action=action;p.aim=aim;p.actTime=0;
 if(action==='dash')p.dashCD=3.4;
 if(action!=='throw')p.mx=p.mz=p.vx=p.vz=0
}
function sync(p:Merc,time:number){
 const a=p.action,c=p.role==='chestnut';
 let move:Move=a==='free'?'watch':a==='throw'||a==='slash'?'jab':a==='kick'?(c?'charge':'guard'):a==='parry'?'guard':a==='dash'?'dodge':a;
 if(a==='free'&&p.vx*p.vx+p.vz*p.vz>.07)move=c?'rush':'step';
 const theta=a==='free'||a==='dash'?p.look:p.aim;
 p.yaw+=arc(theta-p.yaw)*(a==='free'||a==='dash'?.25:.52);
 p.age=time;p.duration=length[a];p.time=p.actTime;p.move=move;p.actU=p.u=clamp(p.actTime/p.duration);
 p.direction=p.vx*Math.cos(p.yaw)-p.vz*Math.sin(p.yaw)>0?1:-1;
 p.mood=a==='win'?'smug':a==='ready'?'eager':a==='lose'||a==='hurt'?'surprised':a==='free'?'calm':'angry'
}
function start(id:number,role:Role,side:Side,at:Pt,arena:Arena):Merc{
 const sign=side?-1:1,aim=sign*Math.PI/2;
 return {arena,id,role,side,x:at.x,z:at.z,y:0,yaw:aim,aim,look:aim,vx:0,vz:0,mx:0,mz:0,
   action:'ready',actTime:0,actU:0,dashCD:0,lock:0,catchAge:20,
   move:'ready',time:0,u:0,duration:length.ready,age:0,hp:100,direction:sign,arm:side,
   mood:'eager',heavy:false,held:role==='ring',disc:null,reason:'准备',
   duck:role==='duck'?{phase:'idle',u:0,ammo:6,evaded:false}:undefined,
   panda:role==='panda'?{phase:'idle',u:0,wardLeft:0}:undefined,
   skill:'idle',skillTarget:-1,skillU:0,skillCD:0,hidden:0,shield:0,flames:0,drum:null,
   meds:role==='rabbit'?2:0,beats:role==='deer'?1:0,
   ward:null,shots:[],spells:[],order:null,target:-1,stats:{damage:0,tanked:0,control:0,saved:0}}
}
// Use the original clearing up to 3v3. Open the flanks more than the
// approach so that the extra room is useful without a long opening march.
export function battlefield(count:number){
 const extra=Math.max(0,count-6);
 const crowd=Math.min(4,extra),reserve=Math.max(0,extra-4);
 return new Arena(1+.105*crowd+Math.min(.38,.048*reserve),
                  1+.135*crowd+Math.min(.32,.048*reserve))
}

function formation(arena:Arena,size:number,sign:number,rand:()=>number){
 const points:Pt[]=[];
 const columns=Math.ceil(size/5);
 for(let c=0;c<columns;c++){
   const n=Math.min(5,size-points.length);
   for(let j=0;j<n;j++){
     // Keep the familiar front/back stagger for small squads. Reserve
     // columns for large hires get their own space, away from the rocks.
     const shift=n>1?(j%2?.94:-.38):0;
     const x=columns===1?(4.29+shift+.08*rand())*arena.sx:
       arena.rx*(.79-(columns-1-c)*Math.min(.265,.55/(columns-1)))+.2*shift+.08*rand();
     const z=((n*.5-.5-j)*1.24+.16*(rand()-.5))*arena.sz;
     const p={x:sign*x,z:sign*z};
     arena.ground(p);
     points.push(p)
   }
 }
 return points
}
export class MercMatch implements MercBattle{
 readonly arena:Arena;
 players:Merc[]=[];
 age=0;over=false;winner=-1;finishedAt=0;
 private minds:Mind[]=[];
 private skills:MercSkills;
 private nextId=()=>++this.serial;
 private alive:Merc[]=[];
 // Actor ids stay stable after elimination. Keep the swept-collision
 // snapshots and contact queue for the lifetime of this match.
 private previous:Pt[]=[];
 private hits:Hit[]=[];
 private boundaries=new Map<Merc,Fence[]>();
 private frame=0;private elapsed=0;private serial=0;private quiet=0;
 constructor(team:Role[],enemies:Role[],seed:number,private send:(e:MercEvent)=>void=()=>{}){
   this.arena=battlefield(team.length+enemies.length);
   const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
   for(const side of [0,1] as const){
     const party=side?enemies:team,sign=side?1:-1;
     const coords=formation(this.arena,party.length,sign,rand);
     for(let i=0;i<party.length;i++){
       const id=this.players.length;
       const at=coords[i];
       this.arena.ground(at);
       this.players.push(start(id,party[i],side,at,this.arena));
       this.minds.push(memory(rand()>.5?1:-1,rand()))
     }
   }
   this.skills=new MercSkills(this.players,this.send,(p,x,z)=>this.restrict(p,x,z));
   this.alive=this.players.slice();
   this.previous=this.players.map(p=>({x:p.x,z:p.z}));
   for(let j=0;j<12;j++)this.separate()
 }
 command(ids:number[],dest:Pt,targetId=-1){
   if(this.over||!Number.isFinite(dest.x+dest.z))return;
   const q=this.players[targetId],focus=q?.side===1&&q.hp>0?q.id:-1;
   if(focus>=0&&q.hidden)return;
   const squad=this.alive.filter(p=>p.side===0&&ids.includes(p.id));
   squad.forEach((p,i)=>{
     const m=this.minds[p.id],angle=i*2.4;
     if(p.skill==='heal'&&targetId!==-2)this.skills.cancel(p);
     if(targetId===-2){p.order=null;p.target=-1;m.focus=-1;p.reason='自主行动';return}
     const at=ahead(dest,dir(angle),Math.sqrt(i)*.78*this.arena.sx);
     this.arena.ground(at);p.order=focus===-1?at:null;m.focus=focus;
     m.until=Math.max(length.ready,this.age)+4*this.arena.sx;
     if(focus!==-1)p.target=focus;
     p.reason=focus===-1?'转移':'集火'
   })
 }
 private event(kind:MercEvent['kind'],p:Merc,at:Pt=p,info='',y=.88,damage?:number){
   this.send({kind,id:p.id,side:p.side,x:at.x,z:at.z,y,yaw:p.aim,info,damage,
     victim:kind==='hit'?(at as Merc).id:undefined})
 }
 private phase(p:Merc,name:keyof typeof durations){
   const state=(p.panda??p.duck)!;
   state.phase=name;state.u=0;this.minds[p.id].ticks=0;
   if(name==='write'||name==='ward'||name==='smoke'||name==='sweep')p.mx=p.mz=p.vx=p.vz=0
 }
 private think(p:Merc){
   if(p.action!=='free'||p.skill!=='idle'||p.y>0)return;
   const m=this.minds[p.id];
   if(p.order&&(dist(p,p.order)<.54||this.age>m.until))p.order=null;
   const q=chooseTarget(p,m,this.alive);
   if(!q&&!p.order){p.mx=p.mz=0;return}
   if(q)p.target=q.id;
   const f=q??p,d=dist(p,f),angle=face(p,f),state=p.panda??p.duck;
   if(state?.phase==='smoke'||state?.phase==='ward'||state?.phase==='send'||state?.phase==='sweep'&&m.ticks<11)return;
   const danger=incoming(p,this.alive);
   const way=steer(p,f,m,this.alive,danger,this.quiet);
   const walk=(reason:string,pace=1)=>{
     p.mx=way.x*pace;p.mz=way.z*pace;p.reason=reason;
     p.look=p.order?face(p,p.order):angle
   };
   if(p.order||!q){
     if(p.panda?.phase==='write'){this.event('cancel',p,scriptCenter(p,p.yaw),'转移',1.16);this.phase(p,'idle')}
     if(p.duck?.phase==='aim')this.phase(p,'idle');
     walk('转移');return
   }
   const open=!this.arena.obstruct(p,q,.82),free=!p.lock;
   if(hasKit(p)){this.skills.think(p,q,m,this.alive,way,danger);return}
   if(p.panda){
     const s=p.panda;
     let near=q;
     for(const b of this.alive)if(b.side!==p.side&&!b.hidden&&!isMist(b)&&dist(p,b)<dist(p,near))near=b;
     const gap=dist(p,near),threat=gap<2.58||dist(p,predict(near,.19))<2.39;
     if(s.phase==='write'){
       if(!threat){
         const from=scriptCenter(p,p.yaw);
         if(s.u<.94)p.aim=face(from,predict(q,(1-s.u)+dist(from,q)/20));
         return
       }
       this.event('cancel',p,scriptCenter(p,p.yaw),'近身',1.16);this.phase(p,'idle')
     }
     if(free&&s.phase==='idle'&&threat&&gap<2.11&&m.sweep<=this.age&&!this.arena.obstruct(p,near)){
       p.look=p.aim=face(p,near);p.reason='横笔解围';this.phase(p,'sweep');m.sweep=this.age+1.15;return
     }
     m.idle+=.05;
     if(free&&s.phase==='idle'&&!threat&&!danger&&d>3.18&&d<9.5){
       if(!p.dashCD&&d<7.4){
         const c=wardCenter(p,q,this.alive);
         if(c){m.mark=c;p.look=p.aim=angle;p.reason='太极阵';this.phase(p,'ward');return}
       }
       if(open&&(q.role!=='ring'||!q.held||d>6.9||m.idle>1.8)&&clearLane(p,p,q,this.alive,.45,1.08)){
         p.look=p.aim=angle;this.phase(p,'write');p.reason='凝神落笔';m.idle=0;this.event('write',p);return
       }
     }
     walk(threat?'拉开身位':'寻找落笔位置');return
   }
   if(p.duck){
     const s=p.duck;
     if(!p.dashCD&&(danger||d<2&&q.action!=='hurt')){
       if(s.phase==='reload')m.waitReload=m.ticks;
       m.smokeTarget=q.id;this.phase(p,'smoke');p.dashCD=5;s.evaded=!!danger;
       p.reason='黑烟绕背';this.event('vanish',p,p,'',0);return
     }
     if(free&&s.phase==='idle'&&s.ammo&&d<7.45&&open){
       const lead=predict(q,.18+d/23);
       if(Math.abs(arc(face(p,lead)-p.yaw))<1.17&&clearLane(p,p,lead,this.alive,.21,.65)){
         p.aim=face(p,lead);this.phase(p,'aim')
       }
     }
     walk(s.phase==='reload'?'换弹走位':s.phase==='aim'?'举枪':'侧翼支援',s.phase==='aim'?.34:s.phase==='fire'?.63:1);
     if(s.phase==='aim'||s.phase==='fire')p.look=p.aim;
     return
   }
   const ring=p.role==='ring';
   if(ring&&danger&&p.held&&free&&m.nextGuard<this.age&&this.quiet<4){
     p.reason='格挡';enter(p,'parry',face(p,danger));m.nextGuard=this.age+1.06;return
   }
   if(free&&open&&d<(ring?(p.held?2.16:2.55):2.08+m.temper*.52)){
     const heavy=ring?!p.held:d>1.73+m.temper*.46||q.action==='hurt'||q.panda?.phase==='write';
     p.reason=ring?(heavy?'飞踹':'挥环'):(heavy?'踢腿':'出拳');
     enter(p,heavy?'kick':'slash',face(p,predict(q,.1)));p.arm=p.arm?0:1;
     return
   }
   if(ring&&free&&!p.dashCD&&(danger||d>2.65&&d<4.64&&open&&(!p.held||q.panda?.phase==='write'||q.duck?.phase==='reload'))){
     const a=danger?Math.atan2(way.x,way.z):angle;
     const to=ahead(p,dir(a),2.43);this.arena.ground(to);
     if(!this.arena.obstruct(p,to,1.14)&&dist(p,to)>1.65){
       p.look=angle;p.reason=danger?'瞬步闪避':'瞬步追击';enter(p,'dash',a);this.event('dash',p,p,p.reason,0);return
     }
   }
   walk(m.focus===q.id?'集火':ring?(danger?'侧步避让':'寻找空隙'):'贴身追击');
   if(ring&&free&&p.held&&d<6.94&&open){
     const lead=predict(q,.14+d/19);
     if(clearLane(p,p,lead,this.alive,.17,.81)){
       p.reason='投环';enter(p,'throw',face(p,lead));p.look=p.aim
     }
   }
 }
 private seal(p:Merc){
   const w=p.ward={...this.minds[p.id].mark,r:2.45,age:0,left:3.4};
   this.boundaries.set(p,this.players.map(b=>{
     const d=dist(b,w),inside=d<=w.r;
     return {x:w.x,z:w.z,inside,limit:inside?Math.max(w.r-.32,d):Math.min(w.r+.32,d)}
   }));
   p.dashCD=8;p.panda!.wardLeft=w.left;this.event('seal',p,w,dist(p,w)<=w.r?'护身':'困敌',0)
 }
 private restrict(p:Merc,oldX:number,oldZ:number,credit=false){
   this.arena.ground(p);
   if(!this.boundaries.size)return;
   let credited=false;
   for(const [owner,fences] of this.boundaries){
     const f=fences[p.id];
     if(confine(p,f,oldX,oldZ,this.arena)&&credit){
       const m=this.minds[p.id];
       if(!credited&&owner.side!==p.side&&p.action!=='hurt'){
         owner.stats.control+=dt;credited=true
       }
       if(this.age-m.lastSeal>.52){
         this.event('rim',p,ahead(f,toward(f,p),2.45),f.inside?'出阵':'入阵',.08);m.lastSeal=this.age
       }
     }
   }
   for(const fs of this.boundaries.values()){
     const f=fs[p.id];
     if((dist(f,p)-f.limit)*(f.inside?1:-1)>1e-6){p.x=oldX;p.z=oldZ;break}
   }
 }
 private separate(){
   // Filtering preserves id order. Visit each pair once, in exactly the
   // same order as before, and keep the two positional corrections local.
   const live=this.alive;
   for(let i=0;i<live.length;i++){
     const a=live[i];
     if(isMist(a))continue;
     for(let j=i+1;j<live.length;j++){
       const b=live[j],dx=a.x-b.x,dz=a.z-b.z;
       const d2=dx*dx+dz*dz;
       if(d2>1.12*1.12||isMist(b))continue;
       const d=Math.sqrt(d2);if(d>=1.12)continue;
       const w=(1.12-d)*.5;
       const x=(d?dx/d:Math.sin(a.id))*w,z=(d?dz/d:Math.cos(a.id))*w;
       const ax=a.x,az=a.z,bx=b.x,bz=b.z;
       a.x+=x;a.z+=z;this.restrict(a,ax,az);
       b.x-=x;b.z-=z;this.restrict(b,bx,bz)
     }
   }
 }
 private canRelease(p:Merc,width:number){
   const q=this.players[p.target];
   if(!q?.hp||isMist(q))return false;
   const from=p.panda?scriptCenter(p,p.yaw):p;
   const end=ahead(from,dir(p.aim),dist(from,q));
   return (!p.panda||!this.arena.obstruct(p,from))&&clearLane(p,from,end,this.alive,0,width)
 }
 private cast(p:Merc,prev:Pt,hits:Hit[]){
   const m=this.minds[p.id],s=p.panda??p.duck;
   if(!s)return;
   if(s.phase==='idle'){
     if(p.duck&&!p.duck.ammo&&p.action==='free'){
       this.phase(p,'reload');m.ticks=m.waitReload;m.waitReload=0;this.event('reload',p)
     }
     return
   }
   s.u=++m.ticks/durations[s.phase];
   if(s.phase==='sweep'&&m.ticks===11){
     this.event('sweep',p);this.melee(p,'brush',1.96,8,hits)
   }
   if(s.phase==='smoke'&&m.ticks===24){
     const q=this.players[m.smokeTarget],to=q?.hp?behind(q,q.yaw,this.arena):undefined;
     if(to){
       p.x=to.x;p.z=to.z;this.restrict(p,prev.x,prev.z);
       prev.x=p.x;prev.z=p.z;p.aim=p.look=p.yaw=face(p,q)
     }
     this.event('appear',p,p,to?(p.duck?.evaded?'evade':'behind'):'stay',0)
   }
   if(s.u<1)return;
   const v=dir(p.aim);
   if(s.phase==='write'){
     const start=scriptCenter(p,p.yaw);
     if(this.canRelease(p,1.04)){
       this.event('release',p,start,'',1.16);
       p.spells.push({...start,id:++this.serial,age:0,vx:16*v.x,vz:16*v.z});
       this.phase(p,'send');return
     }
     this.event('cancel',p,start,'避让',1.16);p.lock=.27
   }
   if(s.phase==='ward')this.seal(p);
   if(s.phase==='aim'&&this.canRelease(p,.57)){
     p.shots.push({x:p.x,z:p.z,id:++this.serial,vx:16*v.x,vz:16*v.z,age:0});
     p.duck!.ammo--;this.event('shot',p,ahead(p,v,1.04));this.phase(p,'fire');return
   }
   if(s.phase==='reload'){p.duck!.ammo=6;this.event('loaded',p)}
   this.phase(p,'idle')
 }
 private melee(p:Merc,type:string,range:number,damage:number,hits:Hit[]){
   let best=Infinity,foe:Merc|undefined;
   for(const q of this.alive){
     if(p.side===q.side||isMist(q))continue;
     const d=dist(p,q),a=Math.abs(arc(face(p,q)-p.aim));
     if(d>range||a>1.09||this.arena.obstruct(p,q))continue;
     const cost=d+a-(q.id===p.target?.56:0);
     if(cost<best){best=cost;foe=q}
   }
   if(foe)hits.push({p,q:foe,damage,type});
   else this.event('miss',p)
 }
 private trace(p:Merc,a:Pt,b:Pt,old:Pt[],radius:number,type:string,damage:number,hits:Hit[]){
   let first=Infinity,who:Merc|undefined,blocked=false;
   for(const q of this.alive){
     if(q===p||isMist(q))continue;
     const prev=old[q.id];
     const gap=nearSegment(a.x-prev.x,a.z-prev.z,b.x-q.x,b.z-q.z);
     const block=q.held&&(q.action==='parry'||q.action==='slash')&&q.actTime>=.105&&q.actTime<=.27
       &&Math.abs(arc(face(q,a)-q.aim))<1.10;
     if(gap>(block?1.19:this.skills.guarded(q)?1.05:radius)||this.arena.obstruct(q,b,.7))continue;
     const d=dist(a,q);
     if(d<first){first=d;who=q;blocked=block}
   }
   if(!who)return 'clear';
   if(blocked){
     this.event('parry',who,b,type);
     const rest=ahead(b,toward(a,b),3.2);
     if(who.side!==p.side){
       const ally=this.alive.find(f=>f!==who&&f.side===who!.side&&!isMist(f)&&lineDist(b,rest,f)<radius&&!this.arena.obstruct(b,f));
       if(ally)who.stats.saved+=Math.min(ally.hp,damage)
     }
   }else{
     hits.push({p,q:who,damage,type});
     if(type==='bolt'||type==='chain')this.skills.spark(p,who,type==='chain',this.alive,hits);
     if(type==='glyph')this.event('ink',p,b,'',1.16);
     if(type==='star')this.event('spark',p,b)
   }
   return blocked?'block':'hit'
 }
 private contact(p:Merc,old:Pt[],hits:Hit[]){
   const a=p.action,t=Math.round(p.actTime*60);
   if(a==='throw'&&t===11&&p.held&&this.canRelease(p,.77)){
     p.disc=launch(p,p.aim);p.held=false;this.event('throw',p,p,p.reason)
   }
   if(a==='kick'&&t===15||a==='slash'&&t===11){
     const heavy=a==='kick',c=p.role==='chestnut';
     p.lock=c?.57+this.minds[p.id].temper*.22:.54;this.event(c?'swing':a,p);
     this.melee(p,c?(heavy?'kick':'jab'):a,heavy?1.72:1.86,meleePower(p),hits)
   }
   const f=p.disc;
   if(f){
     const prev={x:f.x,z:f.z},back=f.back;
     fly(f,p,dt,this.arena);
     if(!f.blocked&&!(back?f.backHit:f.outHit)){
       const result=this.trace(p,prev,f,old,.7,back?'return':'out',back?12:13,hits);
       if(result==='block')turn(f,p,true);
       else if(result==='hit'){
         if(back)f.backHit=true;
         else f.outHit=true
       }
     }
     if(!back&&f.back)this.event('turn',p,f);
     if(f.landed){p.disc=null;p.held=true;p.catchAge=0;p.lock=Math.max(p.lock,.29);this.event('catch',p)}
   }
   const list=p.panda?p.spells:p.shots;
   for(let i=list.length-1;i>=0;i--){
     const s=list[i],glyph=list===p.spells,deer=p.role==='deer',chain=deer&&p.shots[i].chain;
     const from={x:s.x,z:s.z},time=dt+(!glyph&&!deer&&!s.age?1.04/16:0);
     s.x+=s.vx*time;s.z+=s.vz*time;s.age+=dt;
     if(this.arena.obstruct(from,s))this.event(glyph?'stone':'dust',p,from);
     else if(this.trace(p,from,s,old,glyph?1.01:.51,glyph?'glyph':deer?(chain?'chain':'bolt'):'star',glyph?25:deer?(chain?18:8):10,hits)==='clear'&&s.age<(glyph?.61:deer?.375:.43)&&this.arena.edge(s)<1.36)continue;
     if(chain)p.drum=null;
     list.splice(i,1)
   }
 }
 private damage({p,q,type,damage}:Hit){
   if(!q.hp)return;
   const m=this.minds[q.id],amount=Math.min(q.hp,this.skills.prevent(p,q,damage));
   if(!amount)return;
   q.hp-=amount;
   if(p.side!==q.side){
     this.quiet=0;p.stats.damage+=amount;
     const ally=this.players[q.target];
     // Distinguish interrupting an actual attack on a partner from
     // just absorbing an attack while a partner is able to follow up.
     if(ally?.hp&&ally!==p&&ally.side===p.side&&
       (q.action==='slash'&&q.actTime<.18||q.action==='kick'&&q.actTime<.25)&&dist(q,ally)<2.35&&
       !isMist(ally)&&!this.arena.obstruct(q,ally)&&Math.abs(arc(face(q,ally)-q.aim))<1.09)
       p.stats.saved+=Math.min(ally.hp,meleePower(q));
     if(this.alive.some(a=>a!==q&&a.side===q.side&&a.hp&&a.target===p.id&&dist(a,p)<6.5&&!this.arena.obstruct(a,p)))
       q.stats.tanked+=amount;
     m.stunnedBy=p.id
   }else m.stunnedBy=-1;
   this.event('hit',p,q,type,1,amount);
   if(q.panda?.phase==='write')this.event('break',q,scriptCenter(q,q.yaw),'',1.16);
   if(q.panda||q.duck&&q.duck.phase!=='reload')this.phase(q,'idle');
   this.skills.react(q,p,type);
   q.heavy=['kick','slash','glyph','brush','grab','quake','chain'].includes(type);
   enter(q,q.hp?'hurt':'lose',q.hp?face(q,p):q.yaw);q.lock=.25;
   if(!q.hp){
     q.disc=null;q.shots=[];q.spells=[];q.order=null;q.target=-1;q.reason='离场'
   }
 }
 private tick(){
   this.age=++this.frame*dt;
   if(this.over){for(const p of this.players){p.actTime+=dt;sync(p,this.age)}return}
   if(this.frame===77)this.event('go',this.players[0]);
   this.quiet+=dt;
   for(const [p] of this.boundaries){
     const w=p.ward!;
     w.age+=dt;p.panda!.wardLeft=w.left=Math.max(0,3.4-w.age);
     if(w.left<1e-8){p.ward=null;p.panda!.wardLeft=0;this.boundaries.delete(p)}
   }
   if(this.age>=length.ready)for(const p of this.alive)
     if(this.frame%3===Math.floor(this.minds[p.id].temper*3))this.think(p);
   const old=this.previous,hits=this.hits;
   hits.length=0;
   for(const p of this.alive){old[p.id].x=p.x;old[p.id].z=p.z}
   for(const p of this.players){
     if(!p.hp){p.actTime+=dt;continue}
     const m=this.minds[p.id];
     if(p.action==='hurt'&&m.stunnedBy>=0)this.players[m.stunnedBy].stats.control+=dt;
     p.dashCD=Math.max(0,p.dashCD-dt);p.lock=Math.max(0,p.lock-dt);p.catchAge+=dt;
     advance(p,dt,this.arena);this.skills.shift(p);this.restrict(p,old[p.id].x,old[p.id].z,true);
     this.cast(p,old[p.id],hits);
     this.skills.update(p,this.alive,hits,this.nextId)
   }
   this.separate();this.separate();
   for(const p of this.alive)this.contact(p,old,hits);
   for(const h of hits)this.damage(h);
   if(hits.length)this.alive=this.alive.filter(p=>p.hp);
   const a=this.alive.find(p=>p.side===0),b=this.alive.find(p=>p.side===1);
   if(!a||!b||this.age>=90){
     this.over=true;this.finishedAt=this.age;this.winner=a&&b?-1:a?0:b?1:-1;
     this.boundaries.clear();
     for(const p of this.players){
       this.skills.finish(p);p.shots=[];p.spells=[];p.ward=null;p.order=null;p.disc=null;
       if(p.panda)p.panda.wardLeft=0;
       if(!p.hp)continue;
       if(p.duck||p.panda)this.phase(p,'idle');
       p.held=p.role==='ring';enter(p,this.winner===-1?'free':'win',p.yaw)
     }
     if(this.winner>=0)this.event('win',(a??b)!)
   }
   for(const p of this.players)sync(p,this.age)
 }
 update(seconds:number){
   if(!(seconds>0&&Number.isFinite(seconds)))return;
   this.elapsed+=seconds;
   while(this.elapsed>=dt-1e-9){this.elapsed-=dt;this.tick()}
 }
}
