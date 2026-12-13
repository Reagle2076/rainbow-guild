import {type Pt,dist,face,dir,arc,dot,ahead,toward,lineDist,clamp} from './ringMotion';
import {quakeArea,type Merc,type MercEvent,type Skill} from './mercTypes';
import {type Mind,clearLane,predict,incoming} from './mercTactics';
import {isMist} from './duckMind';

export type Hit={p:Merc;q:Merc;damage:number;type:string};
const dt=1/60;
type Shift={from:Pt;to:Pt;frames:number;t:number;lift:number};
const pos=({x,z}:Pt)=>({x,z});
const skills:Record<Skill,[number,string]>={
 idle:[0,''],basic:[24,'近身攻击'],heal:[24,'包扎'],shield:[16,'护身结'],guard:[34,'护卫横步'],
 bell:[24,'响钟'],grab:[30,'抱摔'],quake:[36,'小山崩'],bolt:[24,'鼓点'],chain:[28,'跳雷'],
 drum:[22,'引雷鼓'],flurry:[42,'三叶斩'],hide:[12,'藏锋']
};
const basic={stone:[13,1],fox:[10,.8],rabbit:[8,.85],turtle:[10,.9]};
export const hasKit=(p:Merc)=>p.role==='rabbit'||p.role==='turtle'||p.role==='stone'||p.role==='deer'||p.role==='fox';
const vulnerable=(p:Merc)=>p.panda?.phase==='write'||p.duck?.phase==='reload'||p.skill==='heal';
const eligible=(p:Merc)=>p.hp>0&&!isMist(p)&&!p.hidden;
function memory(){
 return {ticks:0,owner:-1,hideCD:0,beatClock:0,block:true,shift:null as Shift|null,landing:0,
   mark:{x:0,z:0},cuts:[] as number[]};
}

// Per fighter, never per profession. The same simulation drives both guilds.
export class MercSkills {
 private mem:ReturnType<typeof memory>[];
 private startHP=[0,0];
 constructor(private players:Merc[],private send:(e:MercEvent)=>void,
     private constrain:(p:Merc,x:number,z:number)=>void){
   this.mem=players.map(p=>{this.startHP[p.side]+=100;return memory()})
 }
 private effect(p:Merc,info:string,at:Pt=p,recipient?:Merc,damage?:number,from:Pt=p){
   this.send({kind:'magic',id:p.id,side:p.side,info,x:at.x,z:at.z,y:.93,yaw:p.aim,
     from:pos(from),victim:recipient?.id,damage})
 }
 private begin(p:Merc,skill:Skill,target:Merc,aim=face(p,target)){
   const m=this.mem[p.id];m.ticks=0;
   p.skill=skill;p.skillU=0;p.skillTarget=target.id;p.reason=skills[skill][1];
   p.mx=p.mz=p.vx=p.vz=0;p.look=p.aim=aim;
   if(skill!=='hide')p.hidden=0;
   if(skill==='basic')p.arm=p.arm?0:1
 }
 cancel(p:Merc){
   if(p.skill==='idle')return;
   p.skill='idle';p.skillTarget=-1;p.skillU=0;
   if(p.action==='free')p.reason='寻找机会'
 }
 finish(p:Merc){
   this.cancel(p);p.hidden=p.shield=p.y=0;p.drum=null;
   this.mem[p.id].shift=null
 }
 // No teleport through a rock or Tai Chi boundary. Restrict every step of
 // the curve as well, since a new seal may appear in midair.
 private shove(q:Merc,to:Pt,frames:number,lift=0){
   const from=pos(q),u=toward(from,to),d=dist(from,to);
   const land=pos(from);
   for(let i=1;i<=16;i++){
     const next=ahead(from,u,d*i/16);
     if(q.arena.edge(next)>1||q.arena.rocks.some(r=>dist(r,next)<1.29))break;
     Object.assign(land,next)
   }
   if(dist(from,land)<.05)return;
   this.mem[q.id].shift={from,to:land,t:0,frames,lift};
   if(lift)this.mem[q.id].landing=frames+17;
   q.mx=q.mz=q.vx=q.vz=0;
   return land
 }
 shift(p:Merc){
   const m=this.mem[p.id],s=m.shift;
   if(!s)return;
   const t=++s.t/s.frames,k=t*t*(3-2*t),x=p.x,z=p.z;
   p.x=s.from.x+(s.to.x-s.from.x)*k;p.z=s.from.z+(s.to.z-s.from.z)*k;
   p.y=s.lift*4*t*(1-t);
   this.constrain(p,x,z);
   p.vx=p.vz=0;
   if(t>=1){p.y=0;m.shift=null}
 }
 // Avoid conflicting rescues. A knot is consumed by one hit even if it
 // only absorbs a small fraction of its capacity.
 prevent(p:Merc,q:Merc,amount:number){
   const m=this.mem[q.id];
   if(q.skill==='guard'&&m.block&&Math.abs(arc(face(q,p)-q.aim))<1.38){
     const n=Math.min(25,amount);m.block=false;
     const a=this.players[q.skillTarget];
     if(a?.hp&&a!==q&&q.side!==p.side)q.stats.saved+=Math.min(n,a.hp);
     this.effect(q,'absorb',q,q,n,p);amount-=n
   }
   if(q.shield>0&&amount){
     const owner=this.players[m.owner],n=Math.min(16,amount);
     if(owner!==q&&q.side!==p.side)owner.stats.saved+=Math.min(q.hp,n);
     q.shield=0;this.effect(owner,'absorb',q,q,n,p);amount-=n
   }
   return amount
 }
 guarded(p:Merc){
   return p.skill==='guard'&&this.mem[p.id].block
 }
 react(q:Merc,p:Merc,type:string){
   this.cancel(q);
   const m=this.mem[q.id];if(!q.hp){this.finish(q);return}
   if(m.shift&&!m.shift.lift)m.shift=null;
   // The two opening cuts produce a short flinch. A full recoil would
   // push a stationary opponent beyond reach before the second swing.
   if(type==='flurry'&&this.mem[p.id].ticks<33&&!m.shift){
     this.shove(q,ahead(q,toward(p,q),.067),16)
   }else if(type==='grab'&&!m.landing){
     // Pick an open landing away from our casters, or near an actual
     // returning disc, without passing through scenery.
     const home=pos(q);
     let best=-Infinity,landing=home;
     for(let i=0;i<12;i++){
       const to=ahead(home,dir(i*Math.PI/6),3.2);
       q.arena.ground(to);
       if(q.arena.obstruct(home,to,1.28)||dist(to,home)>3.201)continue;
       let score=dist(p,to)*.43+dist(home,to)*.35;
       for(const a of this.players)if(a.hp&&a.side===p.side&&a!==p){
         if(vulnerable(a)||a.role==='rabbit')score+=Math.min(3,dist(a,to))*.72;
         if(a.disc?.back)score+=Math.max(0,1.5-lineDist(a.disc,a,to))*1.6;
         for(const g of a.spells)score+=Math.max(0,1.5-lineDist(g,{x:g.x+g.vx*.24,z:g.z+g.vz*.24},to))
       }
       if(score>best){best=score;landing=to}
     }
     const to=this.shove(q,landing,18,.96);
     if(to)this.effect(p,'grab',to,q,undefined,home)
   }else if(type==='bell')this.shove(q,ahead(q,toward(p,q),1.3),15)
 }
 // First scan a downrange route. Each link must be visible and have a
 // different recipient. A drum can bridge one gap and is never a victim.
 private links(p:Merc,q:Merc,live:Merc[],emit:boolean,hits?:Hit[]){
   const visited=[q];
   let from:Pt=q,drum=p.drum;
   const can=(a:Pt,b:Pt)=>dist(a,b)<=3&&!p.arena.obstruct(a,b)&&
     !live.some(f=>f!==p&&f.side===p.side&&!isMist(f)&&lineDist(a,b,f)<.48);
   while(visited.length<3){
     let next:Merc|undefined,gap=Infinity;
     for(const a of live)if(a.side!==p.side&&eligible(a)&&!visited.includes(a)&&can(from,a)){
       const d=dist(from,a);
       if(d<gap){next=a;gap=d}
     }
     if(!next&&drum&&can(from,drum)&&live.some(a=>a.side!==p.side&&eligible(a)&&!visited.includes(a)&&can(drum!,a))){
       if(emit){this.effect(p,'chain',drum,undefined,undefined,from);p.drum=null}
       from=drum;drum=null;continue
     }
     if(!next)break;
     if(emit){
       this.effect(p,'chain',next,next,undefined,from);
       hits!.push({p,q:next,damage:visited.length===1?12:8,type:'jump'})
     }
     visited.push(next);from=next
   }
   return visited.length
 }
 spark(p:Merc,q:Merc,chain:boolean,live:Merc[],hits:Hit[]){
   this.effect(p,'shock',q,q);
   if(chain&&q.side!==p.side)this.links(p,q,live,true,hits);
   if(chain)p.drum=null
 }
 // Highest-urgency target within reach, with self-care only as a last resort.
 private aid(p:Merc,live:Merc[],nearest:number){
   if(!p.meds||p.skillCD>0)return false;
   let best=0,patient:Merc|undefined,knot=false;
   for(const a of live){
     if(a.side!==p.side||!eligible(a)||a.shield||a===p&&p.hp>35)continue;
     const d=dist(p,a);
     if(d>5.6||p.arena.obstruct(p,a,.81))continue;
     if(live.some(b=>b!==p&&b.side===p.side&&b.skillTarget===a.id&&(b.skill==='heal'||this.guarded(b))))continue;
     const threat=incoming(a,live)||live.find(e=>e.side!==a.side&&e.target===a.id&&
        dist(a,e)<2.05&&(e.action==='kick'||e.action==='slash'||e.skill==='basic'||e.skill==='flurry'));
     const urgent=!!threat&&(a.hp<=36||vulnerable(a));
     if(!urgent&&(a.hp>55||a.hp>35&&!live.some(e=>e.side!==p.side&&e.target===a.id)))continue;
     const score=(urgent?160:0)+100-a.hp-d*8-(a===p?70:0);
     if(score>best){best=score;patient=a;knot=urgent}
   }
   if(!patient)return false;
   if(dist(p,patient)>2.8){
     if(nearest<1.9)return false;
     const v=toward(p,patient);
     p.mx=v.x;p.mz=v.z;p.look=face(p,patient);p.reason='赶去救援';return true
   }
   if(knot){
     this.begin(p,'shield',patient,patient===p?p.yaw:face(p,patient));
     patient.shield=1.2;this.mem[patient.id].owner=p.id;
     p.meds--;p.skillCD=3;this.effect(p,'shield',patient,patient)
   }else if(nearest>1.8||p===patient||patient.hp<25){
     this.begin(p,'heal',patient,patient===p?p.yaw:face(p,patient))
   }else return false;
   return true
 }
 private protect(p:Merc,live:Merc[]){
   let best=-Infinity,ally:Merc|undefined,intercept:Pt|undefined,angle=0;
   for(const a of live){
     if(a===p||a.side!==p.side||!eligible(a)||dist(a,p)>3.25||a.shield||
        live.some(b=>b!==p&&b.skillTarget===a.id&&this.guarded(b)))continue;
     const danger=incoming(a,live);
     if(!danger)continue;
     const point=ahead(a,toward(a,danger),1.16);
     const d=dist(p,point);
     if(d>1.76||d>dist(a,danger)*.54||p.arena.obstruct(p,point,1.18))continue;
     if(live.some(c=>c.side===p.side&&c.spells.some(s=>lineDist(s,{x:s.x+s.vx*.24,z:s.z+s.vz*.24},point)<.82)))continue;
     const score=(100-a.hp)*.05+(vulnerable(a)?2:0)-d;
     if(score>best){best=score;ally=a;intercept=point;angle=face(a,danger)}
   }
   if(!ally||!intercept)return false;
   const mark=ahead(p,toward(p,intercept),Math.min(1.6,dist(p,intercept)));
   this.begin(p,'guard',ally,angle);this.mem[p.id].block=true;p.skillCD=4;
   this.shove(p,mark,15);return true
 }
 private strategyDeer(p:Merc,foe:Merc,live:Merc[],focus:boolean){
   const canShoot=(a:Merc)=>dist(p,a)<6.06&&clearLane(p,p,predict(a,.25+dist(p,a)/16),live,.2,.63);
   let target=canShoot(foe)?foe:undefined,n=target?1:0;
   if(p.beats===2&&!focus){
     for(const a of live)if(a.side!==p.side&&eligible(a)&&canShoot(a)){
       const links=this.links(p,a,live,false);
       if(links>n){n=links;target=a}
     }
   }
   if(!target)return false;
   if(p.beats&&!p.drum&&n===1&&dist(p,target)>2.7&&this.links(p,target,live,false)===1){
     for(const b of live){
       if(b.side===p.side||!eligible(b)||b===target)continue;
       const gap=dist(b,target);if(gap<=3||gap>5.85)continue;
       const mid=ahead(target,toward(target,b),gap*.5);
       if(dist(p,mid)>3||p.arena.obstruct(p,mid)||p.arena.obstruct(target,b))continue;
       this.mem[p.id].mark=mid;
       this.begin(p,'drum',target,face(p,mid));return true
     }
   }
   p.target=target.id;
   const lead=predict(target,.2+dist(p,target)/16);
   this.begin(p,p.beats===2?'chain':'bolt',target,face(p,lead));return true
 }
 think(p:Merc,q:Merc,mind:Mind,live:Merc[],way:Pt,danger?:Pt){
   const m=this.mem[p.id],focus=mind.focus===q.id;
   let near=q;
   for(const a of live)if(a.side!==p.side&&eligible(a)&&dist(p,a)<dist(p,near))near=a;
   const gap=dist(p,near),d=dist(p,q),angle=face(p,q),clear=!p.arena.obstruct(p,q);
   const free=!p.lock;
   const move=(v:Pt,reason:string,pace=1,heading=angle)=>{
     p.mx=v.x*pace;p.mz=v.z*pace;p.reason=reason;p.look=heading
   };
   if(p.role==='rabbit'&&!focus&&this.aid(p,live,gap))return;
   if(p.role==='turtle'&&!p.skillCD){
     if(this.protect(p,live))return;
     if(gap<1.88&&!p.arena.obstruct(p,near)&&!live.some(a=>a.side===p.side&&a.disc?.back&&lineDist(a.disc,a,near)<.74)){
       this.begin(p,'bell',near);p.skillCD=4;return
     }
   }
   if(p.role==='stone'&&!p.skillCD){
     let victim=focus?q:near;
     for(const a of live)if(!focus&&a.side!==p.side&&eligible(a)&&dist(p,a)<1.76&&live.some(b=>
       b.side===p.side&&b!==p&&a.target===b.id&&dist(a,b)<2.13))victim=a;
     const targets=live.filter(a=>a.side!==p.side&&eligible(a)&&this.inQuake(p,a,angle));
     // Keep the grab for a lone pursuer about to enter arm's reach.
     // Otherwise use the entire visible lane, allowing for the wind-up.
     const lone=targets.length===1&&targets[0]===q&&gap>1.8
       ?predict(q,skills.quake[0]*dt*.5):null;
     if(targets.length>1||targets.some(a=>vulnerable(a))||
        lone&&dist(p,lone)>1.8&&this.inQuake(p,lone,angle)){
       this.begin(p,'quake',q);p.skillCD=4.5;return
     }
     if(dist(p,victim)<=1.8&&!p.arena.obstruct(p,victim)&&!this.mem[victim.id].landing){
       const spoils=live.some(a=>a.side===p.side&&a.disc?.back&&lineDist(a.disc,a,victim)<.7);
       if(!spoils){this.begin(p,'grab',victim);p.skillCD=4.5;return}
     }
   }
   if(p.role==='deer'){
     if(free&&this.strategyDeer(p,q,live,focus))return;
     move(way,'寻找连锁角度');return
   }
   if(p.role==='fox'){
     if(!m.hideCD&&d<5.2&&d>1.88&&(danger||d>3||p.hp<40)&&
        !live.some(a=>a.side===p.side&&a.hidden>.48)){
       this.begin(p,'hide',q);m.hideCD=6;p.hidden=1.2;
       this.effect(p,'hide');return
     }
     if(p.hidden>.38&&p.hp<30&&gap<2.7){
       move(toward(near,p),'藏锋撤步');return
     }
     if(p.hidden>.56&&d>2.42&&clear){
       const v=dir(angle+mind.orbit*.63);move(v,'藏锋绕侧');return
     }
     if(free&&!p.skillCD&&d<=2.26&&clear){
       this.begin(p,'flurry',q);m.cuts.length=0;p.skillCD=4.5;return
     }
   }
   if(free&&d<1.82&&clear){
     this.begin(p,'basic',q,face(p,predict(q,.1)));return
   }
   if(!focus&&gap>2.38&&(p.role==='turtle'||p.role==='rabbit'&&p.meds)){
     // Stay near a threatened ally, but off the direct casting lane.
     let buddy:Merc|undefined,best=-Infinity;
     for(const a of live){
       if(a===p||a.side!==p.side||!eligible(a)||a.role==='rabbit'||a.role==='turtle')continue;
       const s=(vulnerable(a)?5:0)+(100-a.hp)*.03-dist(a,p)*.55-dist(a,q)*.34;
       if(s>best){best=s;buddy=a}
     }
     if(buddy&&dist(buddy,q)>2.25){
       const guard=p.role==='turtle';
       const ang=face(buddy,q)+mind.orbit*(guard?.91:1.97);
       const goal=ahead(buddy,dir(ang),guard?1.66:1.48);
       p.arena.ground(goal);
       if(!p.arena.obstruct(p,goal,1.21)){
         move(toward(p,goal),guard?'侧身护卫':'跟随接应',Math.min(1,dist(p,goal)*1.6));return
       }
     }
   }
   move(way,focus?'集火':p.role==='fox'?'侧翼切入':'贴身接近')
 }
 private inQuake(p:Merc,a:Pt,heading:number){
   const v=dir(heading),r={x:a.x-p.x,z:a.z-p.z},z=dot(v,r);
   // Allow only floating point rotation error at the four inclusive edges.
   return z>=-1e-9&&z<=quakeArea.length+1e-9&&
     Math.abs(v.z*r.x-v.x*r.z)<=quakeArea.width*.5+1e-9&&!p.arena.obstruct(p,a)
 }
 private cut(p:Merc,q:Merc,live:Merc[],hits:Hit[]){
   const m=this.mem[p.id];
   const options=live.filter(a=>a.side!==p.side&&a.hp&&!isMist(a)&&(!a.hidden||a===q)&&
     dist(p,a)<=2.4&&!p.arena.obstruct(p,a));
   const valid=options.filter(a=>!m.cuts.includes(a.id));
   const pool=valid.length?valid:options;
   const foe=pool.includes(q)?q:pool.sort((a,b)=>dist(p,a)-dist(p,b))[0];
   if(!foe){this.cancel(p);p.lock=.45;return}
   m.cuts.push(foe.id);
   p.aim=p.look=face(p,foe);
   this.effect(p,'slash',foe,foe);
   hits.push({p,q:foe,damage:Math.round(9*(1+p.flames*.08)),type:'flurry'})
 }
 private resolve(p:Merc,q:Merc,live:Merc[],hits:Hit[],serial:()=>number){
   const name=p.skill,m=this.mem[p.id],d=dist(p,q);
   const canHit=q.hp>0&&!isMist(q)&&!p.arena.obstruct(p,q);
   if(name==='basic'){
     const [damage,cooldown]=basic[p.role as keyof typeof basic];
     p.lock=cooldown-.18;
     if(canHit&&d<=2.1&&Math.abs(arc(face(p,q)-p.aim))<1.06)
       hits.push({p,q,damage:Math.round(damage*(1+p.flames*.08)),type:name})
   }
   if(name==='bell'||name==='quake'){
     this.effect(p,name);
     for(const a of live)if(a.side!==p.side&&!isMist(a)&&
       (name==='bell'?dist(p,a)<=1.9&&!p.arena.obstruct(p,a):this.inQuake(p,a,p.aim)))
       hits.push({p,q:a,damage:name==='bell'?7:12,type:name})
   }
   if(name==='grab'&&canHit&&!this.mem[q.id].landing&&d<=2.02&&Math.abs(arc(face(p,q)-p.aim))<1.15)
     hits.push({p,q,damage:12,type:'grab'});
   if(name==='drum'&&p.beats){
     p.beats--;p.drum={...m.mark,left:3};p.lock=.31;this.effect(p,'drum',m.mark)
   }
   if(name==='chain'||name==='bolt'){
     const end=ahead(p,dir(p.aim),d),chain=name==='chain';
     if(canHit&&d<=6.45&&clearLane(p,p,end,live,0,.57)){
       p.shots.push({x:p.x,z:p.z,vx:16*Math.sin(p.aim),vz:16*Math.cos(p.aim),age:0,id:serial(),chain});
       if(chain)p.beats=0;
       p.lock=.8
     }
   }
 }
 update(p:Merc,live:Merc[],hits:Hit[],serial:()=>number){
   const m=this.mem[p.id];
   if(p.shield)p.shield=Math.max(0,p.shield-dt);
   if(m.landing)m.landing--;
   if(!hasKit(p))return;
   if(p.skillCD)p.skillCD=Math.max(0,p.skillCD-dt);
   if(p.drum&&(p.drum.left-=dt)<=0)p.drum=null;
   if(p.role==='deer'&&p.action!=='ready'&&p.beats<2&&++m.beatClock>=90){m.beatClock=0;p.beats++}
   if(p.role==='fox'){
     m.hideCD=Math.max(0,m.hideCD-dt);p.hidden=Math.max(0,p.hidden-dt);
     let hp=0;for(const a of live)if(a.side===p.side)hp+=a.hp;
     p.flames=Math.min(3,4-Math.ceil(4*hp/this.startHP[p.side]))
   }
   if(p.skill==='idle')return;
   const t=++m.ticks,frames=skills[p.skill][0],q=this.players[p.skillTarget];
   p.skillU=clamp(t/frames);
   if(p.skill==='heal'){
     if(!eligible(q)||q.hp>=100||dist(p,q)>2.8||p.arena.obstruct(p,q,.82)){
       this.cancel(p);return
     }
     if(t===frames){
       const n=Math.min(100-q.hp,24);
       q.hp+=n;p.meds--;p.skillCD=3;
       if(q!==p)p.stats.saved+=n;
       this.effect(p,'heal',q,q,n)
     }
   }else if(p.skill==='flurry'){
     if(t===9||t===21||t===33)this.cut(p,q,live,hits);
     if(t===frames)p.lock=.45
   }else if(t===frames/2)this.resolve(p,q,live,hits,serial);
   if(t>=frames)this.cancel(p)
 }
}

