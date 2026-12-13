import {RingBrain,lag,type Sight,type Trail} from './ringBrain';
import {type Pt,advance,arc,step,dist,clearing,dir,face,edge,obstruct,dot,clamp,ahead,nearSegment,lineDist} from './ringMotion';
import type {RingPlayer,RingEvent,Strike} from './ringSim';

const ticks={idle:1,aim:13,fire:13,reload:96,smoke:33};
const speed=16,life=.43,offset=1.04,appearAt=24,revealAt=28;
const paths=Array.from({length:16},(_,i)=>dir(i*Math.PI/8));
type Phase=keyof typeof ticks;
export type DuckState={phase:Phase;u:number;ammo:number;evaded:boolean};
type Star=Pt & {id:number;vx:number;vz:number;age:number};
type Send=(kind:RingEvent['kind'],p:RingPlayer,at?:Pt,info?:string,y?:number)=>void;
export function isMist(p:RingPlayer){
 return p.duck?.phase==='smoke'&&p.duck.u>=2/ticks.smoke&&p.duck.u<revealAt/ticks.smoke
}

// The skill resolves against the target's facing when the smoke opens.
// Prefer a clear, roomy spot directly behind. Sweep the rear half-circle
// near boundaries and reject candidates pushed into scenery or the target.
export function behind(target:Pt,yaw:number,arena=clearing){
 const forward=dir(yaw);
 let best=-Infinity,spot:Pt|undefined;
 for(const r of [2.78,2.38,1.92,1.5,1.2]){
   for(const a of [0,.28,-.28,.6,-.6,.96,-.96,1.28,-1.28,1.5,-1.5]){
     const v=dir(yaw+Math.PI+a),to=ahead(target,v,r);
     arena.ground(to);
     const depth=-dot(forward,{x:to.x-target.x,z:to.z-target.z});
     if(depth<.12||dist(to,target)<1.17||arena.edge(to)>1.0001)continue;
     const value=depth-.6*arena.edge(to)-.35*Math.abs(a)-(arena.obstruct(to,target,.86)?4:0);
     if(value>best){best=value;spot=to}
   }
 }
 return spot
}

export class DuckMind extends RingBrain{
 shots:Star[]=[];
 private serial=0;
 private elapsed=0;
 private pausedReload=0;
 private orbit=1;
 private lastWay={x:0,z:0};
 private state:DuckState={phase:'idle',u:0,ammo:6,evaded:false};
 constructor(seed:number,private p:RingPlayer,private send:Send){
   super(seed);
   p.held=false;p.duck=this.state;
   this.orbit=seed%2?1:-1
 }
 // This is the entire extra information visible to the rival. Never expose
 // the destination or a future decision in the delayed observation tape.
 observe(){
   const p=this.p,s=this.state;
   const trails:Trail[]=this.shots.map(f=>({x:f.x,z:f.z,vx:f.vx,vz:f.vz,start:0,end:life-f.age}));
   if(s.phase==='aim'){
     const v=dir(p.aim),t=(ticks.aim-this.elapsed)/60;
     trails.push({...ahead(p,v,offset),vx:v.x*speed,vz:v.z*speed,start:t,end:t+life})
   }
   return {hidden:s.phase==='smoke'&&this.elapsed<revealAt,empty:!s.ammo,trails}
 }
 private change(phase:Phase){
   this.elapsed=0;this.state.phase=phase;this.state.u=0
 }
 think(seen:Sight){
   const p=this.p,s=this.state,models=this.track(p,seen,false);
   if(p.action!=='free'||s.phase==='smoke')return;
   const foe=models[0].path[lag],theta=face(p,foe),hazards=this.hazards(seen,models);
   // Test the current course first. A returning disc can threaten this
   // course even when its outward leg already missed or touched us.
   if(p.dashCD<=0&&hazards.length){
     let danger=0,tooLate=0;
     for(const h of hazards){
       const b={...p};
       for(let j=1;j<=7;j++){
         const a=h.path[j-1],v=h.path[j],x=b.x,z=b.z;
         advance(b,step);
         if(!a||!v)continue;
         const gap=nearSegment(a.x-x,a.z-z,v.x-b.x,v.z-b.z);
         if(j===1&&gap<.69){tooLate+=h.w;break}
         if(gap<.78&&!obstruct(b,v,.70)){danger+=h.w;break}
       }
     }
     if(danger>.42&&tooLate<.42){
       if(s.phase==='reload')this.pausedReload=this.elapsed;
       this.change('smoke');s.evaded=false;p.dashCD=5;
       p.mx=p.mz=p.vx=p.vz=0;p.reason='黑烟避镖';
       this.send('vanish',p,p,'',0);
       return
     }
   }
   const empty=!s.ammo,range=empty?5.8:seen.held?4.7:3.72;
   const swing=dir(theta+this.orbit*Math.PI/2);
   let best=-Infinity,way=this.lastWay;
   for(const u of paths){
     this.stats.plans++;
     const b={...p,mx:u.x,mz:u.z};
     let risk=0,close=0;
     for(let j=1;j<=11;j++){
       const x=b.x,z=b.z;
       advance(b,step);
       for(const h of hazards){
         const a=h.path[j-1],v=h.path[j];
         if(!a||!v)continue;
         const gap=nearSegment(a.x-x,a.z-z,v.x-b.x,v.z-b.z);
         risk+=h.w*clamp((1.1-gap)/.56)
       }
       close=Math.max(close,clamp((2.55-dist(b,models[0].path[lag+j]))/1.2))
     }
     const rival=models[0].path[lag+11];
     const cover=!!obstruct(b,rival,.86);
     const value=-Math.abs(dist(b,rival)-range)*2.1-risk*12-close*6-1.6*edge(b)
       +1.25*dot(this.lastWay,u)+1.2*dot(swing,u)+(cover?(empty?3.5:-4):0)
       -(dist(p,b)<.6?4:0);
     if(value>best){best=value;way=u}
   }
   this.lastWay=way;
   p.look=s.phase==='aim'||s.phase==='fire'?p.aim:theta;
   p.reason=empty?'换弹走位':hazards.length?'侧步避镖':'寻找空隙';
   if(s.phase==='idle'&&s.ammo&&p.lock<=0&&dist(p,foe)<7.46){
     // Estimate where the duck will be when the pose finishes. Compare
     // candidate angles by the combined weight of the trajectories hit.
     const from={...p,mx:way.x*.34,mz:way.z*.34};
     for(let j=0;j<ticks.aim;j++)advance(from,1/60);
     const frame=lag+Math.round((ticks.aim/60+Math.max(0,dist(from,foe)-offset)/speed)/step);
     const targets=models.map(m=>m.path[frame]);
     let score=0,angle=theta;
     for(const t of targets){
       this.stats.tests++;
       const d=dist(from,t);
       if(d>offset+life*speed||obstruct(from,t,.8))continue;
       const aim=face(from,t),v=dir(aim),end=ahead(from,v,offset+life*speed);
       let value=0;
       for(let j=0;j<targets.length;j++){
         const q=targets[j];
         value+=models[j].w*clamp((.69-lineDist(from,end,q))/.48)
       }
       if(value>score){score=value;angle=aim}
     }
     if(score>.24&&Math.abs(arc(angle-p.yaw))<1.12){
       p.look=p.aim=angle;this.change('aim');p.reason='举枪'
     }
   }
   const pace=s.phase==='aim'?.34:s.phase==='fire'?.63:1;
   p.mx=way.x*pace;p.mz=way.z*pace
 }
 private reload(){
   this.change('reload');
   if(this.pausedReload){
     this.elapsed=this.pausedReload;this.state.u=this.elapsed/ticks.reload;this.pausedReload=0
   }else this.send('reload',this.p)
 }
 step(target:RingPlayer,prev:Pt){
   const p=this.p,s=this.state;
   if(s.phase==='idle'){
     if(!s.ammo&&p.action==='free')this.reload();
     return
   }
   s.u=++this.elapsed/ticks[s.phase];
   if(s.phase==='smoke'&&this.elapsed===appearAt){
     const to=behind(target,target.yaw);
     if(to){
       p.x=prev.x=to.x;p.z=prev.z=to.z;
       p.aim=p.look=p.yaw=face(p,target);this.orbit*=-1
     }
     this.send('appear',p,p,to?(s.evaded?'evade':'behind'):'stay',0)
   }
   if(s.u<1)return;
   if(s.phase==='aim'){
     const v=dir(p.aim);
     const f={id:++this.serial,x:p.x,z:p.z,vx:v.x*speed,vz:v.z*speed,age:0};
     this.shots.push(f);s.ammo--;this.change('fire');
     this.send('shot',p,ahead(p,v,offset))
   }else if(s.phase==='fire'&&!s.ammo)this.reload();
   else{
     if(s.phase==='reload'){s.ammo=6;this.send('loaded',p)}
     this.change('idle')
   }
 }
 trace(q:RingPlayer,prev:Pt,hits:Strike[]){
   const p=this.p;
   for(let i=this.shots.length-1;i>=0;i--){
     const f=this.shots[i],old={x:f.x,z:f.z};
     const dt=Math.min(1/60,life-f.age)+(f.age===0?offset/speed:0);
     f.age+=1/60;f.x+=f.vx*dt;f.z+=f.vz*dt;
     const gap=nearSegment(old.x-prev.x,old.z-prev.z,f.x-q.x,f.z-q.z);
     const block=q.held&&(q.action==='parry'||q.action==='slash')&&q.actTime>=.105&&q.actTime<=.27
       &&Math.abs(arc(face(q,old)-q.aim))<1.10;
     if(obstruct(old,f))this.send('dust',p,old);
     else if(block&&gap<1.18)this.send('parry',q,f,'star');
     else if(gap<.51){
       hits.push({p,q,damage:10,type:'star'});this.send('spark',p,f)
     }else if(f.age<life&&edge(f)<1.35)continue;
     this.shots.splice(i,1)
   }
 }
 interrupt(){
   if(this.state.phase!=='reload')this.change('idle')
 }
 finish(){this.shots.length=0;this.change('idle')}
}
