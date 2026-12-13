import {RingBrain,lag,type Sight,type Trail} from './ringBrain';
import {type Pt,advance,arc,step,dist,dir,face,edge,obstruct,dot,clamp,ahead,nearSegment,lineDist,toward} from './ringMotion';
import type {RingPlayer,RingEvent,Strike} from './ringSim';

export type PandaState={phase:'idle'|'write'|'send'|'ward'|'sweep';u:number;wardLeft:number};
export type PandaEvent='write'|'release'|'break'|'seal'|'rim'|'ink'|'stone'|'sweep'|'cancel';
export type Ward=Pt&{r:number;age:number;left:number};
export type Spell=Pt&{id:number;vx:number;vz:number;age:number};
type Send=(kind:RingEvent['kind'],p:RingPlayer,at?:Pt,info?:string,y?:number)=>void;
const ticks={idle:1,write:60,send:15,ward:16,sweep:33};
const brushReach=1.96,contactFrame=11,castRange=3.25;
const speed=16,life=.61,radius=2.45;
const paths=Array.from({length:16},(_,i)=>dir(i*Math.PI/8));
export function scriptCenter(p:Pt,yaw:number){
 return {x:p.x+1.02*Math.sin(yaw),z:p.z+1.02*Math.cos(yaw)+.16}
}

export class PandaMind extends RingBrain{
 ward:Ward|null=null;
 spells:Spell[]=[];
 private state:PandaState={phase:'idle',u:0,wardLeft:0};
 private serial=0;
 private elapsed=0;
 private waited=0;
 private disengage=0;
 private nextSweep=0;
 private orbit=1;
 private lastWay={x:0,z:0};
 private mark:Pt={x:0,z:0};
 private lastTouch=[-1,-1];
 constructor(seed:number,private p:RingPlayer,private send:Send){
   super(seed);
   p.held=false;p.panda=this.state;
   this.orbit=seed%2?1:-1
 }
 observe(){
   const p=this.p,s=this.state;
   const trails:Trail[]=this.spells.map(f=>({x:f.x,z:f.z,vx:f.vx,vz:f.vz,start:0,end:life-f.age}));
   // The release direction only becomes legible during the final stroke.
   if(s.phase==='write'&&s.u>=.94){
     const t=(ticks.write-this.elapsed)/60,v=dir(p.aim);
     trails.push({...scriptCenter(p,p.yaw),vx:v.x*speed,vz:v.z*speed,start:t,end:t+life})
   }
   return {hidden:false,empty:s.phase==='write'||s.phase==='ward',trails}
 }
 private change(phase:PandaState['phase']){
   this.elapsed=0;this.state.phase=phase;this.state.u=0;
   if(phase==='write'||phase==='ward'||phase==='sweep')this.p.mx=this.p.mz=this.p.vx=this.p.vz=0
 }
 // Pick between warding our own space and boxing the opponent in. The centre
 // is committed during the gesture; a moving rival can beat the seal.
 private chooseWard(foe:Pt,seen:Sight){
   const p=this.p;
   const trap=seen.dashCD>.5||seen.action==='dash'||dist(p,foe)>5.15;
   const anchor=trap?foe:p;
   const other=trap?p:foe;
   let best=-Infinity;
   for(const shift of [0,.5,1.05])for(const u of paths){
     const c=ahead(anchor,u,shift);
     const gap=dist(c,other);
     if(gap<radius+.54)continue;
     const score=-3*edge(c)-.84*shift+Math.min(1,gap-radius)*.87;
     if(score>best){best=score;this.mark=c}
   }
   if(best===-Infinity)return false;
   p.look=p.aim=face(p,foe);p.reason=trap?'困敌':'护身';
   this.change('ward');return true
 }
 think(seen:Sight){
   const p=this.p,s=this.state,models=this.track(p,seen,false);
   if(p.action!=='free'||s.phase==='ward'||s.phase==='send')return;
   // The feet are free on the follow-through, so knocking the opponent
   // back actually buys a window to move away.
   const recovering=s.phase==='sweep';
   if(recovering&&this.elapsed<contactFrame)return;
   const foe=models[0].path[lag],d=dist(p,foe),theta=face(p,foe);
   // Judge pressure from the same delayed sightings as our ranged aim.
   // A predicted dash can reach us before the next brush stroke. Never
   // treat the ward as protection against a blow that's already in reach.
   let closing=0,contact=0,ax=0,az=0;
   for(const m of models){
     const hit=m.path[lag+3],gap=dist(p,hit);
     if(Math.min(gap,dist(p,m.path[lag+6]))<2.24)closing+=m.w;
     if(gap<brushReach+.12&&!obstruct(p,hit)){
       const v=toward(p,hit);
       contact+=m.w;ax+=v.x*m.w;az+=v.z*m.w
     }
   }
   // A dash can close most of the gap inside our 200ms observation delay.
   // Rehearse one straight approach, including rocks and a live seal, before
   // committing to another stroke. No knowledge of the rival's command.
   let rush=false;
   if(seen.dashCD<=.2&&seen.action==='free'&&Math.min(d,dist(p,seen))<4.05){
     const into={...foe,action:'dash' as const,actTime:0,aim:face(foe,p)};
     if(!this.ward||this.ward.left<.25)into.fence=undefined;
     for(let j=0;j<5;j++)advance(into,step);
     rush=dist(p,into)<2.06&&!obstruct(p,into)
   }
   const close=rush||d<=2.52||dist(p,seen)<2.06||closing>.36;
   if(close){
     this.disengage=21;
     if(s.phase==='write'){
       this.send('cancel',p,scriptCenter(p,p.yaw),'近身',1.16);
       this.change('idle');this.waited=0
     }
   }
   if(s.phase==='write'){
     if(s.u<.94){
       // Keep the calligraphy still; use the last visible movement to
       // compare likely destinations before committing to the last stroke.
       const start=scriptCenter(p,p.yaw);
       const flight=Math.max(0,dist(start,foe)-.5)/speed;
       const frame=lag+Math.min(22,Math.round(((ticks.write-this.elapsed)/60+flight)/step));
       const ends=models.map(m=>m.path[frame]);
       let best=-Infinity;
       for(const q of ends){
         this.stats.tests++;
         const aim=face(start,q),end=ahead(start,dir(aim),life*speed);
         let score=-.2*Math.abs(arc(aim-p.look))-(obstruct(start,q,.8)?2:0);
         for(let j=0;j<ends.length;j++)score+=models[j].w*clamp((1.08-lineDist(start,end,ends[j]))/.74);
         if(score>best){best=score;p.aim=aim}
       }
     }
     return
   }
   const hazards=this.hazards(seen,models);
   let risk=0;
   for(const h of hazards){
     for(let j=1;j<h.path.length;j++){
       const a=h.path[j-1],v=h.path[j];
       if(a&&v&&lineDist(a,v,p)<.91&&!obstruct(p,v,.72)){risk+=h.w;break}
     }
   }
   const clear=!obstruct(p,foe,.85);
   const armed=seen.held&&seen.action!=='throw';
   const apart=!!p.fence&&!!foe.fence&&p.fence.inside!==foe.fence.inside;
   if(!recovering)p.look=theta;
   this.waited+=step;
   // A stationary cast is risky against a held ring. Prefer a missed throw,
   // a distant target, or the end of the opponent's movement skill.
   if(!this.disengage&&p.lock<=0&&risk<.32){
     if(p.dashCD<=0&&!this.ward&&d>3.1&&d<7.4&&this.chooseWard(foe,seen))return;
     const window=!armed&&(!seen.disc?.back||dist(foe,seen.disc)>3.1);
     const safe=window||(apart&&d>6.74&&this.waited>1.3)||(seen.action==='hurt'&&d>4.5);
     if(clear&&d>=castRange&&d<9.5&&(safe||this.waited>3.15)){
       p.look=p.aim=theta;p.reason=!armed?'趁飞镖离手':'拉开距离';
       this.waited=0;this.change('write');this.send('write',p,p,p.reason,1.16);return
     }
   }
   const swing=dir(theta+this.orbit*Math.PI/2);
   let best=-Infinity,way=this.lastWay,escape=0;
   for(const v of paths){
     this.stats.plans++;
     const b={...p,mx:v.x,mz:v.z};
     let danger=0,exposure=0,early=0;
     for(let j=1;j<=12;j++){
       const x=b.x,z=b.z;
       advance(b,step);
       for(const h of hazards){
         const a=h.path[j-1],u=h.path[j];
         if(!a||!u)continue;
         const gap=nearSegment(a.x-x,a.z-z,u.x-b.x,u.z-b.z);
         danger+=h.w*clamp((1.23-gap)/.56)
       }
       const separation=dist(b,models[0].path[lag+j]);
       if(j===5)early=separation;
       exposure=Math.max(exposure,clamp((2.75-separation)/1.26))
     }
     const rival=models[0].path[lag+12],gap=dist(b,rival);
     const value=(this.disengage?early*3.4+gap*1.95:-1.52*Math.abs(gap-(armed?6.95:5.35)))
       -danger*10-exposure*6-1.6*edge(b)
       +dot(this.lastWay,v)*1.12+dot(swing,v)*1.7-(obstruct(b,rival,.85)&&!this.disengage?4:0)
       -(dist(p,b)<.65?3.5:0);
     if(value>best){best=value;way=v;escape=early}
   }
   // If a sidestep will not open a useful gap, check the approach with
   // one sweep. It still has to connect after the visible wind-up.
   if(close&&!this.nextSweep&&!p.lock&&d<2.19&&contact>.58&&(d<1.78||escape<2.35)){
     p.look=p.aim=Math.atan2(ax,az);p.reason='横笔解围';
     this.change('sweep');this.nextSweep=69;this.disengage=57;
     return
   }
   this.lastWay=way;p.mx=way.x;p.mz=way.z;
   p.reason=this.disengage?'拉开身位':risk>.3?'避开飞镖':'寻找落笔位置'
 }
 private seal(q:RingPlayer){
   const p=this.p;
   const w=this.ward={...this.mark,r:radius,age:0,left:3.4};
   for(const b of [p,q]){
     const d=dist(b,w),inside=d<=w.r;
     b.fence={x:w.x,z:w.z,inside,limit:inside?Math.max(w.r-.32,d):Math.min(w.r+.32,d)}
   }
   this.state.wardLeft=w.left;p.dashCD=8;this.lastTouch=[-1,-1];
   this.send('seal',p,w,p.fence?.inside===q.fence?.inside?'同阵':p.fence?.inside?'护身':'困敌',0)
 }
 rim(b:RingPlayer){
   const w=this.ward;
   if(!w||w.age-this.lastTouch[b.side]<.5)return;
   this.lastTouch[b.side]=w.age;
   this.send('rim',b,ahead(w,toward(w,b),w.r),b.fence?.inside?'出阵':'入阵',.08)
 }
 private clear(q:RingPlayer){
   this.ward=null;this.state.wardLeft=0;this.p.fence=q.fence=undefined
 }
 step(q:RingPlayer){
   const p=this.p,s=this.state,w=this.ward;
   if(this.nextSweep)this.nextSweep--;
   if(this.disengage)this.disengage--;
   if(w){
     w.age+=1/60;s.wardLeft=w.left=Math.max(0,3.4-w.age);
     if(w.left<1e-8)this.clear(q)
   }
   if(s.phase==='idle')return;
   s.u=++this.elapsed/ticks[s.phase];
   if(s.u<1)return;
   if(s.phase==='write'){
     const start=scriptCenter(p,p.yaw),v=dir(p.aim);
     this.change('send');p.look=p.aim;
     this.send('release',p,start,'',1.16);
     if(obstruct(p,start,.77))this.send('stone',p,start,'',1.16);
     else this.spells.push({...start,id:++this.serial,vx:v.x*speed,vz:v.z*speed,age:0})
   }else{
     if(s.phase==='ward')this.seal(q);
     this.change('idle')
   }
 }
 trace(q:RingPlayer,prev:Pt,hits:Strike[]){
   const p=this.p;
   if(this.state.phase==='sweep'&&this.elapsed===contactFrame){
     this.send('sweep',p,p,'',.82);
     if(dist(p,q)<=brushReach&&Math.abs(arc(face(p,q)-p.aim))<1.09&&!obstruct(p,q))
       hits.push({p,q,damage:8,type:'brush'})
   }
   for(let i=this.spells.length-1;i>=0;i--){
     const f=this.spells[i],old={x:f.x,z:f.z};
     f.age+=1/60;f.x+=f.vx/60;f.z+=f.vz/60;
     const gap=nearSegment(old.x-prev.x,old.z-prev.z,f.x-q.x,f.z-q.z);
     const block=q.held&&(q.action==='parry'||q.action==='slash')&&q.actTime>=.105&&q.actTime<=.27
       &&Math.abs(arc(face(q,old)-q.aim))<1.10;
     if(obstruct(old,f,.77))this.send('stone',p,old,'',1.16);
     else if(block&&gap<1.22)this.send('parry',q,f,'glyph',1.16);
     else if(gap<1.01){
       hits.push({p,q,damage:25,type:'glyph'});this.send('ink',p,f,'',1.16)
     }else if(f.age<life&&edge(f)<1.36)continue;
     this.spells.splice(i,1)
   }
 }
 interrupt(){
   const p=this.p;
   if(this.state.phase==='write')this.send('break',p,scriptCenter(p,p.yaw),'',1.16);
   this.change('idle');this.orbit*=-1
 }
 finish(q:RingPlayer){this.spells.length=0;this.clear(q);this.change('idle')}
}
