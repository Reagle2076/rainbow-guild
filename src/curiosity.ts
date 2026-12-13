import {clamp, mix, smooth, seeded} from './shared';
import {stops,findRoute,walkHeight,type Point} from './routes';

export type Action='hello'|'travel'|'sniff'|'stretch'|'listen'|'peek'|'admire'|'offer'|'look';
export const wrap=(v:number)=>Math.atan2(Math.sin(v),Math.cos(v));
function approachAngle(a:number,b:number,dt:number,rate:number){
 const delta=wrap(b-a);
 return wrap(a+clamp(delta*(1-Math.exp(-dt*9)), -dt*rate,dt*rate))
}
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);

type Place = {facing:number,rest:Action,duration:number,interest:number};
// Headings face the actual flowers, sails, stonework and water.
const places:Record<string,Place>={
 center:{facing:.1,rest:'stretch',duration:3.3,interest:1.04},
 mill:{facing:-1.93,rest:'admire',duration:3.6,interest:1.02},
 arch:{facing:.31,rest:'look',duration:3.1,interest:.99},
 flowers:{facing:-.32,rest:'sniff',duration:3.9,interest:1.03},
 west:{facing:-.21,rest:'listen',duration:3.1,interest:.91},
 bank:{facing:1.14,rest:'peek',duration:3.65,interest:1.10},
 bridge:{facing:.36,rest:'peek',duration:3.15,interest:1.13},
 farBank:{facing:-2.84,rest:'admire',duration:3.4,interest:.97},
 meadow:{facing:.2,rest:'look',duration:3.04,interest:.94},
};
const initialVisit:Record<string,number>={center:0};
const butterflyPlaces=['meadow','flowers','bank','west'];

// Continuous body motion is separate from route selection. Short-term memories
// make repeated visits less attractive, and fatigue changes the choice of pace.
export class Islander {
 x=stops.center.x;z=stops.center.z;y=walkHeight(this.x,this.z);
 yaw=-.19;lookYaw=.17;lookPitch=-.19;
 speed=0;distance=0;turn=0;accel=0;energy=1;age=0;
 target='center';activity:Action='hello';elapsed=0;duration=3.45;
 private route:Point[]=[];
 private visits={...initialVisit};
 private lastStop='center';
 private random:()=>number;
 private pace=0;
 private nextButterfly=0;
 private surprised=false;
 private interest='meadow';
 private watchUntil=0;
 private viewerAngle=0;
 private scan=1;
 private greetingCooldown=0;
 private blinkAt=.64;
 blink=0;lookAtViewer=0;
 butterfly={x:2.24,y:.71,z:2.8};
 constructor(seed=Math.random()*4294967296){
   this.random=seeded(seed);
   this.interest=this.random()<.54?'meadow':'flowers'
 }
 get u(){return clamp(this.elapsed/this.duration)}
 get onBridge(){return smooth(6.11,6.53,this.x)*smooth(9.56,9.12,this.x)}
 get landing(){return this.activity==='offer'?smooth(.16,.44,this.u)*smooth(.923,.695,this.u):0}
 // A small social response only. No path or command is supplied by the pointer.
 notice(cameraYaw:number){
   if(this.age<this.greetingCooldown||this.activity==='offer'||this.activity==='hello')return;
   this.viewerAngle=cameraYaw;
   this.watchUntil=this.age+(this.activity==='travel'?1.65:2.65);
   this.greetingCooldown=this.age+3.0;
   if(this.activity!=='travel'){
     this.activity='hello';this.elapsed=0;this.duration=2.65;
   }
 }
 private decide(){
   let winner='',score=-Infinity;
   for(const [name,spot] of Object.entries(stops)){
     if(name===this.target)continue;
     const past=this.visits[name];
     const novelty=past===undefined?1.18:clamp((this.age-past)/42,0,1.08);
     const d=distance(this,spot);
     const hasFlutter=this.age>this.nextButterfly&&this.interest===name&&d<7.7;
     const across=this.target==='bridge'&&name==='farBank'&&this.lastStop!=='farBank';
     const atStream=this.target==='bank'&&name==='bridge';
     const view=this.x<3&&(name==='bridge'||name==='bank')&&this.visits.bridge===undefined;
     const rest=(1-this.energy)*(name==='center'||name==='flowers'?1.09:0);
     const value=places[name].interest*novelty+rest+this.random()*.93
       +Number(hasFlutter)*2.65+Number(across)*1.41+Number(atStream)*.67+Number(view)*.59
       -Math.abs(4.5-d)*.064-Number(this.lastStop===name)*.74;
     if(value>score){winner=name;score=value}
   }
   this.lastStop=this.target;this.target=winner;
   this.route=findRoute(this,stops[winner]);
   this.surprised=this.age>this.nextButterfly&&winner===this.interest;
   this.pace=(this.energy>.51&&distance(this,stops[winner])>3.1?2.36:1.22)*(.93+this.random()*.16);
   this.scan=this.random()>.5?1:-1;
   this.activity='travel';this.elapsed=0;this.duration=.7
 }
 private arrive(){
    const place=places[this.target];
    this.activity=this.surprised?'offer':place.rest;
    if(this.activity==='look'&&this.random()<.42)this.activity='hello';
    this.visits[this.target]=this.age;
    this.elapsed=0;
    this.duration=this.surprised?5.25:place.duration*(.89+this.random()*.22);
    this.speed=0;
 }
 private walk(dt:number){
   const next=this.route[0];
   if(!next){this.arrive();return}
   const d=distance(this,next),turnTo=Math.atan2(next.x-this.x,next.z-this.z);
   const delta=wrap(turnTo-this.yaw);
   const align=1-smooth(.25,1.18,Math.abs(delta));
   const last=this.route.length===1;
   const brake=Math.sqrt(Math.max(0,8.7*d+(last?0:.65)));
   const max=mix(this.pace,1.13,this.onBridge);
   const desired=Math.min(max,brake)*align;
   this.speed+=clamp(desired-this.speed,-dt*5.7,dt*4.25);
   const advance=Math.min(d,this.speed*dt);
   if(d>.00001){
     this.x+=(next.x-this.x)*advance/d;this.z+=(next.z-this.z)*advance/d;
     this.distance+=advance;
   }
   this.energy=clamp(this.energy-advance*(this.speed>1.6?.052:.025));
   this.yaw=approachAngle(this.yaw,turnTo,dt,4.55);
   if(d<=advance+.00001){
      this.x=next.x;this.z=next.z;this.route.shift();
      if(last)this.arrive()
   }
 }
 private look(dt:number){
   const t=this.elapsed,u=this.u,place=places[this.target],gaze=this.activity;
   const viewer=this.watchUntil>this.age;
   const next=this.route[0];
   let heading=place.facing,offset=.17*Math.sin(2.35*t),pitch=-.045;
   if(gaze==='travel'&&next){
     heading=Math.atan2(next.x-this.x,next.z-this.z);offset=0;
     if(this.onBridge>.3){pitch=.16;offset=.13*Math.sin(t*3)}
     if(this.surprised&&!viewer){
       const wing=this.butterfly,d=distance(this,wing);
       const focus=smooth(4.5,1.25,d);
       offset=clamp(wrap(Math.atan2(wing.x-this.x,wing.z-this.z)-heading),-.7,.7)*focus;
       pitch=mix(pitch,Math.atan2(this.y+1.23-wing.y,Math.max(d,.5)),focus);
     }
   }else if(gaze==='hello'){
     heading=viewer?this.viewerAngle:-.16;pitch=-.20;offset=.13;
   }else if(gaze==='offer'){
     heading=.13;
     // Track the flutter until the wings reach the outstretched glove.
     const wing=this.butterfly;
     const azimuth=wrap(Math.atan2(wing.x-this.x,wing.z-this.z)-heading);
     const down=Math.atan2(this.y+1.23-wing.y,Math.max(distance(this,wing),.47));
     offset=mix(clamp(azimuth,-.71,.55),-.55,this.landing);
     pitch=mix(down,.31,this.landing);
   }else if(gaze==='peek'||gaze==='sniff'){
     pitch=.42*smooth(.05,.4,u)*smooth(.97,.71,u);offset=.13*Math.sin(t*3.25);
   }else if(gaze==='admire'){
     pitch=-.39*smooth(0,.35,u);offset=Math.sin(t*1.6)*.24;
     if(this.target==='farBank'){
       heading+=1.36*smooth(.48,.91,u);
       pitch*=smooth(.92,.56,u)
     }
   }else if(gaze==='stretch')pitch=-.24*Math.sin(u*Math.PI);
   else offset=.59*(smooth(.05,.28,u)-2*smooth(.43,.64,u)+smooth(.74,.97,u))*this.scan;
   if(gaze!=='travel')this.yaw=approachAngle(this.yaw,heading,dt,3.8);
   if(viewer&&gaze==='travel'){heading=this.viewerAngle;pitch=-.14}
   this.lookAtViewer=mix(this.lookAtViewer,viewer?1:0,1-Math.exp(-dt*6));
   this.lookYaw=approachAngle(this.lookYaw,clamp(wrap(heading-this.yaw)+offset,-.71,.71),dt,5.6);
   this.lookPitch=mix(this.lookPitch,clamp(pitch,-.43,.46),1-Math.exp(-dt*6));
 }
 step(dt:number){
   this.age+=dt;this.elapsed+=dt;
   const angle=this.yaw,pace=this.speed;
   if(this.activity==='travel')this.walk(dt);
   else{
     this.energy=clamp(this.energy+dt*(this.activity==='stretch'?.145:.027));
     if(this.elapsed>=this.duration){
       if(this.activity==='offer'){
         this.nextButterfly=this.age+21+this.random()*13;
         const keys=butterflyPlaces.filter(v=>v!==this.target);
         this.interest=keys[Math.floor(this.random()*keys.length)];
       }
       this.decide()
     }
   }
   this.y=walkHeight(this.x,this.z);
   const wing=this.butterfly,watch=stops[this.interest];
   const q=1-Math.exp(-dt*1.74),a=this.age;
   const leave=this.activity==='offer'?smooth(.66,.93,this.u):0;
   wing.x=mix(wing.x,watch.x-.59+.56*Math.sin(1.48*a)-.65*leave,q);
   wing.y=mix(wing.y,.91+.31*Math.cos(a*2.52)+.14*Math.sin(a*4.8)+1.08*leave,q);
   wing.z=mix(wing.z,watch.z+.49+.39*Math.sin(a*1.19)+.18*leave,q);
   this.look(dt);
   const s=1-Math.exp(-dt*12);
   this.turn=mix(this.turn,wrap(this.yaw-angle)/dt,s);
   this.accel=mix(this.accel,(this.speed-pace)/dt,s);
   const t=this.age-this.blinkAt;
   this.blink=smooth(0,.074,t)*smooth(.163,.088,t);
   if(t>.18)this.blinkAt=this.age+1.75+this.random()*3.32;
 }
}
