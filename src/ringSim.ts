import type {Player,Side,Move} from './contest';
import {RingBrain,type Sight} from './ringBrain';
import {GuestDuel} from './ringGuest';
import {DuckMind,type DuckState,isMist} from './duckMind';
import {PandaMind,type PandaState,type PandaEvent} from './pandaMind';
import {type Action,type Pt,arc,clamp,dist,ground,obstruct,face,nearSegment,launch,turn,fly,advance,length,confine} from './ringMotion';
export type RingPlayer=Player & Sight & {actU:number;catchAge:number;reason:string;look:number;duck?:DuckState;panda?:PandaState};
export type RingEvent={kind:PandaEvent|'go'|'throw'|'parry'|'dash'|'kick'|'slash'|'hit'|'catch'|'turn'|'win'|'charge'|'swing'|'block'|'dodge'|'miss'|'vanish'|'appear'|'shot'|'dust'|'spark'|'reload'|'loaded';side:Side;x:number;z:number;y:number;yaw:number;info:string};
export type Strike={p:RingPlayer;q:RingPlayer;damage:number;type:string};
const dt=1/60;
function sight(p:RingPlayer):Sight{
 const {action,aim,actTime,x,z,vx,vz,held,dashCD,lock,hp}=p;
 return {action,aim,actTime,x,z,vx,vz,mx:0,mz:0,held,dashCD,lock,hp,fence:p.fence,disc:p.disc?{...p.disc}:null}
}
function separate(a:RingPlayer,b:RingPlayer){
 for(let i=0;i<(a.fence?12:5);i++){
   const d=dist(a,b);if(d>=1.1399)break;
   const f=(1.14-d)/2/(d||1),x=(a.x-b.x)*f,z=(a.z-b.z)*f;
   const ax=a.x,az=a.z,bx=b.x,bz=b.z;
   a.x+=x;a.z+=z;b.x-=x;b.z-=z;ground(a);ground(b);
   if(a.fence)confine(a,a.fence,ax,az);
   if(b.fence)confine(b,b.fence,bx,bz)
 }
}
function enter(p:RingPlayer,a:Action,aim:number){
 p.action=a;p.actTime=0;p.aim=aim;
 if(a==='dash')p.dashCD=3.4;
 if(a==='hurt'||a==='win'||a==='lose'){p.mx=p.mz=p.vx=p.vz=0}
}
function sync(p:RingPlayer,time:number){
 const a=p.action;
 let move:Move=a==='free'?'watch':a==='throw'||a==='slash'?'jab':a==='kick'||a==='parry'?'guard':a==='dash'?'dodge':a;
 const u=Math.min(1,p.actTime/length[a]);
 if(a==='free'&&p.vx*p.vx+p.vz*p.vz>.07)move='step';
 const heading=a==='free'||a==='dash'?p.look:p.aim;
 p.yaw+=arc(heading-p.yaw)*(a==='free'||a==='dash'?.25:.52);
 p.age=time;p.duration=length[a];p.time=p.actTime;p.move=move;p.actU=p.u=u;
 p.direction=p.vx*Math.cos(p.yaw)-p.vz*Math.sin(p.yaw)>0?1:-1;
 p.mood=a==='win'?'smug':a==='ready'?'eager':a==='lose'||a==='hurt'?'surprised':a==='free'?'calm':'angry'
}
export class RingMatch{
 players:RingPlayer[]=[];
 brains:RingBrain[]=[];
 private tape:Sight[][]=[];
 private guest?:GuestDuel;
 private detective?:DuckMind;
 private tao?:PandaMind;
 get ward(){return this.tao?.ward??null}
 get spells(){return this.tao?.spells??[]}
 get shots(){return this.detective?.shots??[]}
 get punches(){return this.guest?.punches}
 private frame=0;
 private elapsed=0;
 age=0;
 finishedAt=0;
 over=false;
 winner=-1;
 constructor(public seed:number,private send:(e:RingEvent)=>void=()=>{},pair:'rings'|'versus'|'swap'|'duck'|'panda'='rings'){
   let word=(seed^0x704819d)>>>0;
   const rnd=()=>{word=(Math.imul(word,1664525)+1013904223)>>>0;return word/4294967296};
   for(const side of [0,1] as const){
     const sign=side?-1:1,aim=sign*Math.PI/2;
     const p:RingPlayer={side,x:-sign*(4.08+.82*rnd()),z:sign*.52+1.86*(rnd()-.5),y:0,yaw:aim,aim,look:aim,
       vx:0,vz:0,mx:0,mz:0,action:'ready',actTime:0,actU:0,dashCD:0,lock:0,catchAge:20,
       move:'ready',time:0,u:0,duration:length.ready,age:0,hp:100,direction:sign,arm:side,
       mood:'eager',heavy:false,held:true,disc:null,reason:''};
     ground(p);
     this.players.push(p);this.brains.push(new RingBrain(Math.floor(rnd()*4294967296)))
   }
   if(pair==='panda'){
     this.tao=new PandaMind(seed,this.players[0],this.event.bind(this));
     this.brains[0]=this.tao
   }else if(pair==='duck'){
     this.detective=new DuckMind(seed,this.players[0],this.event.bind(this));
     this.brains[0]=this.detective
   }else if(pair!=='rings'){
     const [a,b]=this.players;
     if(pair==='swap'){
       [a.x,b.x]=[b.x,a.x];[a.z,b.z]=[b.z,a.z];
       a.aim=a.look=a.yaw=face(a,b);b.aim=b.look=b.yaw=face(b,a)
     }
     a.held=false;a.dashCD=Infinity;a.arm=1;
     this.guest=new GuestDuel(seed,beat=>{
       if(beat.cue==='charge'||beat.cue==='swing'||beat.cue==='miss'||beat.cue==='dodge')
         this.event(beat.cue,a,a,beat.heavy?'charge':'jab')
     })
   }
 }
 private event(kind:RingEvent['kind'],p:RingPlayer,at:Pt=p,info='',y=.88){
   this.send({kind,side:p.side,x:at.x,z:at.z,y,yaw:p.aim,info})
 }
 private decide(){
   const now=this.players.map(sight);
   if(this.detective)now[0].cast=this.detective.observe();
   if(this.tao)now[0].cast=this.tao.observe();
   this.tape.push(now);
   if(this.tape.length>5)this.tape.shift();
   if(this.age<length.ready)return;
   // Own snapshot is live, rival snapshot is four decision steps old.
   // Commit after both brains return so neither learns the other's next move.
   const orders=this.brains.map((b,i)=>(this.guest||this.detective||this.tao)&&i===0?null:b.decide(now[i],this.tape[0][1-i]));
   this.detective?.think(this.tape[0][1]);
   this.tao?.think(this.tape[0][1]);
   for(const p of this.players){
     if(p.action!=='free')continue;
     const o=orders[p.side];
     if(!o)continue;
     p.mx=o.way.x;p.mz=o.way.z;p.reason=o.reason;
     p.look=face(p,this.tape[0][1-p.side]);
     if(o.action!=='free'){
       enter(p,o.action,o.aim);
       if(o.action==='dash')this.event('dash',p,p,p.reason,0)
     }
   }
 }
 private contact(p:RingPlayer,q:RingPlayer,before:Pt,hits:Strike[]){
   const tick=Math.round(p.actTime*60),a=p.action;
   if(a==='throw'&&tick===11&&p.held){
     p.disc=launch(p,p.aim);p.held=false;
     this.event('throw',p,p,p.reason)
   }
   if((a==='kick'&&tick===15)||(a==='slash'&&tick===11)){
     p.lock=.54;this.event(a,p);
     if(!isMist(q)&&dist(p,q)<(a==='kick'?1.72:1.86)&&Math.abs(arc(face(p,q)-p.aim))<1.09&&!obstruct(p,q,.77))
       hits.push({p,q,damage:a==='kick'?9:12,type:a})
   }
   const f=p.disc;
   if(!f)return;
   const back=f.back,old={x:f.x,z:f.z};
   fly(f,p,dt);
   const closest=nearSegment(old.x-before.x,old.z-before.z,f.x-q.x,f.z-q.z);
   if(!f.blocked&&!(back?f.backHit:f.outHit)){
     const defend=q.held&&(q.action==='parry'||q.action==='slash')&&q.actTime>=.105&&q.actTime<=.27
       &&Math.abs(arc(face(q,old)-q.aim))<1.10;
     if(defend&&closest<1.24&&!obstruct(q,f,.72)){
       turn(f,p,true);this.event('parry',q,f);
     }else if(closest<.70&&!obstruct(q,f,.70)){
       if(isMist(q))q.duck!.evaded=true;
       else{
         if(back)f.backHit=true;else f.outHit=true;
         hits.push({p,q,damage:back?12:13,type:back?'return':'out'})
       }
     }
   }
   if(!back&&f.back&&!f.blocked)this.event('turn',p,f);
   if(f.landed){
     p.held=true;p.disc=null;p.catchAge=0;p.lock=Math.max(p.lock,.29);
     this.event('catch',p)
   }
 }
 private tick(){
   this.age=++this.frame*dt;
   if(this.over){
     for(const p of this.players){
       if(p.disc){
         fly(p.disc,p,dt);
         if(p.disc.landed){
           p.held=true;p.disc=null;p.catchAge=0;
           if(p.hp)this.event('catch',p)
         }
       }
       p.actTime+=dt;sync(p,this.age)
     }
     return
   }
   if(this.frame===77)this.event('go',this.players[0]);
   if(this.frame%3===0)this.decide();
   const [a,b]=this.players,prev=this.players.map(p=>({x:p.x,z:p.z}));
   for(const p of this.players){
     p.dashCD=Math.max(0,p.dashCD-dt);p.lock=Math.max(0,p.lock-dt);p.catchAge+=dt;
     if(this.guest&&this.frame>=77&&p===a)this.guest.stepOrange(a,b,dt);
     else if(this.guest&&p===b&&b.action==='hurt')this.guest.recover(b,a,dt);
     else if(advance(p,dt))this.tao?.rim(p)
   }
   this.detective?.step(b,prev[0]);
   if(!isMist(a))separate(a,b);
   this.tao?.step(b);
   const hits:Strike[]=[];
   if(this.detective)this.detective.trace(b,prev[1],hits);
   else if(this.tao)this.tao.trace(b,prev[1],hits);
   else if(!this.guest)this.contact(a,b,prev[1],hits);
   this.contact(b,a,prev[0],hits);
   if(this.guest&&this.guest.punch(a,b))this.event('hit',a,b,a.move,1);
   for(const {p,q,damage,type} of hits){
     if(this.guest&&q===a){
       const outcome=this.guest.receive(a,b,type,damage);
       if(outcome==='block')this.event('block',a,a,type);
       if(outcome==='hit')this.event('hit',p,q,type,1);
       continue
     }
     q.hp=Math.max(0,q.hp-damage);
     if(q.duck)this.detective!.interrupt();
     if(q.panda)this.tao!.interrupt();
     this.event('hit',p,q,type,1);
     q.heavy=type==='kick'||type==='slash';
     const recoil=type==='kick'?p.aim+Math.PI:face(q,p);
     enter(q,'hurt',recoil);q.lock=.25
   }
   if(!a.hp||!b.hp){
     this.winner=!a.hp&&!b.hp?-1:a.hp?0:1;this.finishedAt=this.age;this.over=true;
     this.detective?.finish();
     this.tao?.finish(b);
     for(const p of this.players){
       if(p.disc&&!p.disc.back)turn(p.disc,p,true);
       enter(p,p.hp?'win':'lose',p.yaw)
     }
     if(this.winner>=0)this.event('win',this.players[this.winner])
   }
   for(const p of this.players){
     if(this.guest&&!this.over&&this.frame>=77&&(p===a||p.action==='hurt')){
       p.age=this.age;continue
     }
     sync(p,this.age)
   }
 }
 update(seconds:number){
   this.elapsed+=seconds;
   while(this.elapsed>=dt-1e-9){this.elapsed-=dt;this.tick()}
 }
}
