import type {Beat,Cue,Move,Player,Side} from './contest';
import {clamp,mix,seeded,smooth} from './shared';
import {walkHeight} from './routes';

const cx=-.42,cz=.05,step=1/120;
const wrap=(angle:number)=>Math.atan2(Math.sin(angle),Math.cos(angle));
const attacking=(p:Player)=>p.move==='jab'||p.move==='charge';
const floor=(p:Player)=>p.move==='rise'||p.move==='down'||p.move==='lose';
const free=(p:Player)=>p.move==='step'||p.move==='watch'||p.move==='rush'||p.move==='retreat';
const direction=(a:Player,b:Player)=>Math.atan2(b.x-a.x,b.z-a.z);
const range=(a:Player,b:Player)=>Math.hypot(b.x-a.x,b.z-a.z);

export function born(side:Side):Player {
 const s=side?1:-1;
 return {side,x:cx+1.79*s,y:walkHeight(cx+1.79*s,cz),z:cz,yaw:-s*.45,vx:0,vz:0,
   time:0,duration:2.4,age:0,u:0,move:'ready',hp:100,direction:1,arm:side?0:1,mood:side?'calm':'eager',heavy:false}
}

type Strike='jab'|'charge';
type Outcome='miss'|'block'|'hit';
type Encounter={attack:Strike,result:Outcome,defense:Move};
function mind(){
 return {
   // Each player remembers both what was done to them and how their own moves fared.
   seen:[] as Encounter[],tried:[] as Encounter[],
   streak:0,confidence:0,stung:0,initiative:0,urge:0,readAt:Infinity,
   dx:0,dz:0,travel:0,heading:0,contact:false,foot:0,readyAt:0,
   pace:0,drift:0,replied:false,
 }
}
function remember(list:Encounter[],entry:Encounter){list.push(entry);if(list.length>4)list.shift()}

export class Duel {
 players=[born(0),born(1)];
 memories=[mind(),mind()];
 private random:()=>number;
 private clock=0;
 private accumulator=0;
 private freeze=0;
 private slow=0;
 protected quiet=0;
 private started=false;
 winner:Side|null=null;
 elapsed=0;
 age=0;
 phase:'ready'|'play'|'finish'|'result'='ready';
 constructor(seed=Math.random()*4294967296,private fire:(beat:Beat)=>void=()=>{}){
   this.random=seeded(seed);
   for(const m of this.memories){
     m.urge=this.r(-.11,.11);
     m.drift=this.random()>.5?1:-1;
   }
 }
 protected r(a:number,b:number){return mix(a,b,this.random())}
 private signal(cue:Cue,p:Player,heavy=p.heavy,other?:Player){
   const h=cue==='hit'?.97:cue==='block'?.91:0;
   const scale=cue==='block'?.52:.67;
   this.fire({cue,side:p.side,heavy,x:other?mix(p.x,other.x,scale):p.x,
     z:other?mix(p.z,other.z,scale):p.z,y:p.y+h})
 }
 protected enter(p:Player,move:Move,duration:number,heavy=false){
   const m=this.memories[p.side];
   p.move=move;p.duration=duration;p.time=p.u=0;p.heavy=heavy;
   m.travel=0;m.contact=false;m.dx=m.dz=0;
   if(move==='watch')p.mood=m.stung>=2?(p.side?'scared':'angry'):p.side?'calm':'eager';
 }
 protected walk(p:Player,q:Player,move:'rush'|'step'|'watch'|'retreat',seconds:number,pace=0){
   const m=this.memories[p.side];
   this.enter(p,move,seconds);
   p.direction=Math.abs(p.z-cz)>1.05?Math.sign(cz-p.z):m.drift;
   m.pace=pace;
   if(move==='step')m.drift*=-1;
   if(move==='retreat')p.mood=m.stung>0?'scared':'calm';
   if(move==='rush')p.mood=m.stung>1?'angry':'eager';
   if(move==='watch'&&floor(q)&&m.streak>0)p.mood='smug';
 }
 private attack(p:Player,q:Player,kind:Strike){
   const m=this.memories[p.side];
   const heavy=kind==='charge';
   this.enter(p,kind,heavy?1.32:.69,heavy);
   p.arm=p.arm?0:1;
   m.heading=direction(p,q);
   // A launch has a limited reach. It cannot track a dodge after takeoff.
   m.travel=clamp(range(p,q)-1.04,.12,heavy?1.43:.68);
   p.mood=m.stung>1||heavy?'angry':'eager';
   m.initiative=0;
   if(heavy)this.signal('charge',p);
   this.readWindup(q,kind);
 }
 protected readWindup(q:Player,kind:Strike){
   const observer=this.memories[q.side];
   const familiarity=observer.seen.filter(a=>a.attack===kind).length;
   observer.readAt=this.age+this.r(.125,.33)+(q.side?-.046:0)-familiarity*.019;
   observer.replied=false;
 }
 // Only a player whose last commitment is over can respond to a telegraph.
 // Repeated attacks are identified sooner, but a successful read can still fail.
 private defend(p:Player,q:Player){
   const m=this.memories[p.side];
   if(!attacking(q)||this.memories[q.side].contact||this.age<m.readAt||m.replied)return false;
   const heavy=q.move==='charge';
   const until=(heavy?.62:.46)*q.duration-q.time;
   if(until<.015||until>.425)return false;
   m.replied=true;
   const repeats=m.seen.filter(a=>a.attack===q.move).length;
   const respect=m.seen.filter(a=>a.attack===q.move&&a.result==='hit').length;
   const likely=(p.side?.427:.365)+.074*repeats+.045*respect+(heavy?.14:0)+
      (p.side&&p.hp<34?.095:0)-(!p.side&&m.stung>=2?.12:0)-.26*smooth(36,51,this.elapsed);
   if(this.random()>likely){
     if(!p.side&&until>.345&&this.age>=m.readyAt&&range(p,q)<1.64&&this.random()<.57){
       this.attack(p,q,'jab');return true
     }
     return false;
   }
   const dodge=this.random()<(heavy?.64:.3)+(p.side?.105:0);
   p.direction=Math.abs(p.z-cz)>.58?Math.sign(cz-p.z):this.random()>.5?-1:1;
   this.enter(p,dodge?'dodge':'guard',dodge?.63:.64);
   m.heading=direction(p,q);p.mood='calm';
   if(dodge)this.signal('dodge',p,heavy);
   return true
 }
 private plan(p:Player,q:Player){
   const d=range(p,q),m=this.memories[p.side];
   const blue=p.side===1,close=d<1.69,opening=m.initiative>this.age;
   const hurt=m.stung>=2,frustrated=hurt&&!blue;
   const pressure=(blue?.48:.73)+m.urge+(frustrated?.2:0)+m.confidence*.12;
   if(floor(q)){
     if(d<1.98)this.walk(p,q,'retreat',.43,1.56);
     else this.walk(p,q,'watch',this.r(.31,.6));
     return
   }
   const blocked=m.tried.filter(t=>t.result==='block').length;
   const whiffed=m.tried.filter(t=>t.result==='miss'&&t.attack==='charge').length;
   const heavyBias=clamp(.24+(close?0:.19)+blocked*.154-whiffed*.20-(frustrated?.075:0),.09,.86);
   const urgent=this.quiet>2.42;
   if(d<2.49&&this.age>=m.readyAt&&(opening||urgent||this.random()<pressure)){
     if(close||this.random()<heavyBias){
       this.attack(p,q,close&&(opening||this.random()>heavyBias)?'jab':'charge');return
     }
   }
   // The patient duelist tries to create a little space after being cornered.
   if((d<1.52||(d<2&&blue&&hurt))&&!urgent&&!opening&&this.random()<(blue?.42:.27)){
     this.walk(p,q,'retreat',this.r(.34,.61),this.r(1.6,2.44));return
   }
   if(d>1.63&&(urgent||opening||d>3.1||this.random()<pressure+.15)){
     this.walk(p,q,'rush',this.r(.45,.83),this.r(2.45,3.8));return
   }
   if(this.random()<.57)this.walk(p,q,'step',this.r(.30,.68),this.r(.78,1.46));
   else this.walk(p,q,'watch',this.r(.22,.53));
 }
 private settle(p:Player,q:Player){
   const m=this.memories[p.side];
   switch(p.move){
     case 'down':this.enter(p,'rise',.86);this.signal('rise',p);return;
     case 'rise':m.initiative=this.age+.5;this.walk(p,q,'watch',.16);return;
     case 'hurt':
       if(p.side&&this.random()<.59)this.walk(p,q,'retreat',this.r(.29,.50),1.69);
       else this.walk(p,q,'watch',this.r(.11,.28));
       return;
     case 'jab':case 'charge':
       m.readyAt=this.age+this.r(.16,.42);
       if(m.streak>1&&this.random()<.43){this.walk(p,q,'watch',.48);p.mood='smug'}
       else if(this.random()<(p.side?.51:.32))this.walk(p,q,'retreat',this.r(.28,.54),1.86);
       else this.walk(p,q,'step',this.r(.26,.45),.88);
       return;
     default:this.plan(p,q);
   }
 }
 protected resolve(p:Player,q:Player){
   if(!attacking(p))return;
   const m=this.memories[p.side],n=this.memories[q.side];
   const heavy=p.move==='charge';
   if(m.contact||p.u<(heavy?.62:.46))return;
   m.contact=true;
   const dodge=q.move==='dodge'&&q.u>.095&&q.u<.89;
   const guard=q.move==='guard'&&q.u>.048&&q.u<.91;
   const far=range(p,q)>(heavy?1.43:1.35)||Math.abs(wrap(direction(p,q)-m.heading))>.67;
   const result:Outcome=far||dodge||floor(q)?'miss':guard?'block':'hit';
   const memory:Encounter={attack:heavy?'charge':'jab',result,defense:q.move};
   remember(m.tried,memory);remember(n.seen,memory);
   this.signal(result,p,heavy,result==='miss'?undefined:q);
   this.quiet=0;
   if(result==='miss'){
     p.mood='surprised';m.streak=0;
     if(!floor(q)){n.initiative=this.age+.83;q.mood='smug'}
     return
   }
   const nx=Math.sin(m.heading),nz=Math.cos(m.heading);
   if(result==='block'){
     n.initiative=this.age+.76;m.streak=0;
     n.dx=nx*(heavy?2.45:1.18);n.dz=nz*(heavy?2.45:1.18);
     m.dx=-nx*1.72;m.dz=-nz*1.72;
     p.mood='surprised';this.freeze=.048;
     return
   }
   this.impact(p,q,heavy,nx,nz,(heavy?13:8)+Math.floor(this.random()*3));
 }
 protected impact(p:Player,q:Player,heavy:boolean,nx:number,nz:number,damage:number){
   const m=this.memories[p.side],n=this.memories[q.side];
   m.streak++;m.stung=0;n.stung++;n.streak=0;
   n.confidence=Math.max(-1,n.confidence-.43);m.confidence=Math.min(1,m.confidence+.35);
   if(attacking(q)&&!n.contact){
     remember(n.tried,{attack:q.heavy?'charge':'jab',result:'miss',defense:p.move});
   }
   q.hp=Math.max(0,q.hp-damage);
   const fell=q.hp===0||heavy&&(n.stung>=2||this.random()<.56);
   this.enter(q,fell?'down':'hurt',fell?.82:heavy?.57:.39,heavy);
   q.mood=heavy||n.stung>1?'scared':'surprised';
   n.dx=nx*(fell?6.7:heavy?5.4:3.37);n.dz=nz*(fell?6.7:heavy?5.4:3.37);
   m.dx=-nx*.71;m.dz=-nz*.71;
   this.freeze=heavy?.088:.052;
   if(fell)this.slow=.21;
   if(!q.hp){
     this.winner=p.side;this.phase='finish';this.clock=0;
     this.freeze=.115;this.slow=.48;
     this.signal('finish',p,true,q)
   }
 }
 protected move(p:Player,q:Player,dt:number){
   const m=this.memories[p.side],prev=p.u;
   p.time+=dt;p.u=clamp(p.time/p.duration);
   let turnTo=direction(p,q);
   if(p.move==='ready'||p.move==='win'||p.move==='lose'){
     turnTo=(p.side?-1:1)*.45;
   }
   let along=0,across=0,angle=turnTo;
   if(attacking(p)){
     const heavy=p.move==='charge',swing=heavy?.49:.30,connect=heavy?.62:.46;
     const windup=heavy?.17:.048;
     if(prev<swing&&p.u>=swing)this.signal('swing',p);
     if(p.u<swing&&heavy){
       m.heading+=wrap(turnTo-m.heading)*dt*6.2;
       m.travel=clamp(range(p,q)-1.04,.12,1.43)
     }
     angle=turnTo=m.heading;
     const reach=(v:number)=>-windup*smooth(0,swing-.035,v)+
        (m.travel+windup)*smooth(swing-.049,connect,v)-.077*smooth(connect+.05,.98,v);
     along=reach(p.u)-reach(prev)
   }else if(p.move==='dodge'){
     const side=(v:number)=>.88*smooth(.05,.64,v)-.12*smooth(.64,1,v);
     across=p.direction*(side(p.u)-side(prev));
     along=-.37*(smooth(0,.71,p.u)-smooth(0,.71,prev));
     angle=m.heading
   }else if(p.move==='down'){
     if(prev<.60&&p.u>=.60)this.signal('land',p);
   }else if(p.move==='rush'||p.move==='step'||p.move==='retreat'){
     const speed=m.pace*dt*(.27+.73*smooth(0,.24,p.u))*(1-.53*smooth(.75,1,p.u));
     if(p.move==='rush')along=Math.min(speed,Math.max(0,range(p,q)-1.34));
     else if(p.move==='step')across=speed*p.direction;
     else along=-speed;
     m.foot+=Math.abs(across)+Math.abs(along);
     if(m.foot>(p.move==='rush'?.59:.43)){m.foot=0;this.signal('foot',p)}
   }
   if(free(p))turnTo+=(p.side?1:-1)*.18;
   p.yaw+=wrap(turnTo-p.yaw)*(1-Math.exp(-dt*(floor(p)?4.5:12)));
   const sign=p.side?-1:1;
   p.x+=Math.sin(angle)*along-Math.cos(angle)*across*sign+m.dx*dt;
   p.z+=Math.cos(angle)*along+Math.sin(angle)*across*sign+m.dz*dt;
   m.dx*=Math.exp(-dt*5.25);m.dz*=Math.exp(-dt*5.25)
 }
 private spread(){
   const [a,b]=this.players;
   // Keep the approaches legible from the spectator stands. Both fighters
   // use the central lawn, clear of garden props, and keep their own side.
   for(const p of this.players){
     p.x=clamp(p.x,cx-3.68,cx+3.68);p.z=clamp(p.z,cz-1.6,cz+1.92);
   }
   const margin=Math.max(.82,.99-.28*Math.abs(b.z-a.z));
   const squeeze=margin-(b.x-a.x);
   if(squeeze>0){
     const x=clamp((a.x+b.x)/2,cx-3.68+margin/2,cx+3.68-margin/2);
     a.x=x-margin/2;b.x=x+margin/2
   }
 }
 protected choose(p:Player,q:Player){
   if(free(p)&&this.defend(p,q))return;
   if(p.u>=1||p.move==='rush'&&range(p,q)<1.46)this.settle(p,q);
 }
 private tick(dt:number){
   this.clock+=dt;this.age+=dt;
   const [a,b]=this.players;
   const ax=a.x,az=a.z,bx=b.x,bz=b.z;
   if(this.phase==='ready'&&this.clock>=2.4){
     this.phase='play';this.clock=0;
     this.signal('go',a);
     this.walk(a,b,'rush',this.r(.53,.83),this.r(2.7,3.6));
     if(this.random()<.57)this.walk(b,a,'step',this.r(.34,.6),1.21);
     else this.walk(b,a,'watch',this.r(.26,.5));
   }
   if(this.phase==='play'){
     this.elapsed+=dt;this.quiet+=dt;
     for(const p of this.players){
       const q=this.players[1-p.side];
       this.choose(p,q);
     }
   }else if(this.phase==='finish'){
     const p=this.players[this.winner!],q=this.players[1-this.winner!];
     if(p.u>=1&&attacking(p))this.walk(p,q,'retreat',.42,1.48);
     if(this.clock>=1.12){
       this.phase='result';this.clock=0;
       this.enter(p,'win',3.3);this.enter(q,'lose',3.3);
       this.signal('win',p,true)
     }
   }
   for(const p of this.players){
     p.age=this.age;
     this.move(p,this.players[1-p.side],dt);
   }
   this.spread();
   for(const p of this.players){
     p.y=walkHeight(p.x,p.z);
     p.vx=(p.x-(p.side?bx:ax))/dt;p.vz=(p.z-(p.side?bz:az))/dt;
   }
   if(this.phase==='play'){
     // Ties are settled by initiative without giving left/right a fixed priority.
     const first=attacking(a)&&attacking(b)&&this.random()<.5?1:0;
     this.resolve(this.players[first],this.players[1-first]);
     if(this.winner===null)this.resolve(this.players[1-first],this.players[first]);
   }
 }
 advance(seconds:number){
   if(!this.started){this.signal('ready',this.players[0]);this.started=true}
   const previous=this.age;
   this.accumulator+=seconds;
   while(this.accumulator>=step-1e-10){
     this.accumulator-=step;
     if(this.freeze>0){this.freeze-=step;continue}
     const factor=this.slow>0?.48:1;this.slow=Math.max(0,this.slow-step);
     this.tick(step*factor)
   }
   return this.age-previous
 }
}
