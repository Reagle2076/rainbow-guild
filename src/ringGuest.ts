import {Duel} from './duel';
import type {Player} from './contest';
import type {RingPlayer} from './ringSim';
import {arc,dist,face,ground,obstruct,toward} from './ringMotion';

// Let the orange duelist play one seat. The original controller owns his
// timers, moves, memory, recoil, punch tests and damage, but not the arena.
export class GuestDuel extends Duel {
 readonly punches={started:0,landed:0,missed:0,interrupted:0,byDisc:0};
 private lastWindup=Infinity;
 private detour=0;
 private body(p:RingPlayer){
   const move=p.move;
   p.action=move==='jab'?'slash':move==='charge'?'kick':move==='dodge'?'dash':
     move==='guard'?'parry':move==='hurt'||move==='down'||move==='rise'?'hurt':'free';
   p.actU=p.u;p.actTime=p.time;p.aim=p.yaw;
 }
 // Hold the original pace. Only steer a running approach around the two
 // fixed rocks, keeping the previous tangent until a direct route is clear.
 private route(p:Player,q:Player){
   const r=obstruct(p,q,1.26);
   if(!r){this.detour=0;return q}
   const a=face(p,r),d=dist(p,r),delta=arc(face(p,q)-a);
   if(!this.detour)this.detour=delta>=0?1:-1;
   const bearing=a+this.detour*Math.asin(Math.min(.999,1.32/d));
   const range=dist(p,q);
   return {...q,x:p.x+range*Math.sin(bearing),z:p.z+range*Math.cos(bearing)}
 }
 stepOrange(p:RingPlayer,q:RingPlayer,dt:number){
   const x=p.x,z=p.z;
   if(p.move==='ready'){
     this.age=p.age;this.walk(p,q,'rush',this.r(.53,.83),this.r(2.7,3.6))
   }
   // The old duelist recognises a melee tell, not the location of a
   // projectile. Never treat a throw animation as an incoming punch.
   const melee=q.action==='slash'||q.action==='kick';
   const opponent:Player=melee?{...q,move:'jab',duration:q.action==='kick'?.25/.46:11/60/.46,time:q.actTime}:
     q.move==='jab'||q.move==='guard'?{...q,move:'watch'}:q;
   if(melee&&q.actTime<this.lastWindup){
     this.readWindup(p,'jab');this.memories[1].contact=false
   }
   this.lastWindup=melee?q.actTime:Infinity;
   for(let j=0;j<2;j++){
     this.age+=dt/2;this.elapsed+=dt/2;this.quiet+=dt/2;
     const before=p.move;
     this.choose(p,opponent);
     if(p.move!==before&&(p.move==='jab'||p.move==='charge'))this.punches.started++;
     this.move(p,p.move==='rush'?this.route(p,opponent):opponent,dt/2);ground(p)
   }
   p.age=this.age;p.vx=(p.x-x)/dt;p.vz=(p.z-z)/dt;
   this.body(p)
 }
 // The ring fighter's dash has no invulnerable frames, and his kick
 // reuses the guard pose. Do not accidentally grant either a free block.
 punch(p:RingPlayer,q:RingPlayer){
   if(p.move!=='charge'&&p.move!=='jab'||this.memories[p.side].contact)return false;
   const hp=q.hp,old=q.move;
   if(old==='guard'||old==='dodge')q.move='watch';
   this.resolve(p,q);
   if(hp===q.hp){
     if(this.memories[p.side].contact)this.punches.missed++;
     q.move=old;return false
   }
   this.punches.landed++;
   q.action='hurt';q.actTime=q.actU=0;q.aim=q.yaw;q.mx=q.mz=0;
   return true
 }
 recover(p:RingPlayer,q:RingPlayer,dt:number){
   const x=p.x,z=p.z;
   for(let j=0;j<2;j++){
     if(p.u>=1){
       if(p.move==='down')this.enter(p,'rise',.86);
       else {
         p.action='free';p.move='watch';p.actTime=p.time=p.actU=p.u=0;
         p.vx=p.vz=0;return
       }
     }
     this.move(p,q,dt/2);ground(p)
   }
   p.vx=(p.x-x)/dt;p.vz=(p.z-z)/dt;p.actTime=p.time;p.actU=p.u
 }
 receive(p:RingPlayer,q:RingPlayer,type:string,damage:number){
   const other=this.memories[q.side];
   if(type==='kick'||type==='slash'){
     const guarded=p.move==='guard'&&p.u>.048&&p.u<.91;
     const dodged=p.move==='dodge'&&p.u>.095&&p.u<.89;
     const m=this.memories[p.side];
     m.seen.push({attack:'jab',result:dodged?'miss':guarded?'block':'hit',defense:p.move});
     if(m.seen.length>4)m.seen.shift();
     other.contact=true;
     if(guarded||dodged){m.initiative=this.age+.76;return guarded?'block':'dodge'}
   }
   if(p.move==='down'||p.move==='rise')return 'miss';
   if((p.move==='jab'||p.move==='charge')&&!this.memories[p.side].contact){
     this.punches.interrupted++;
     if(type==='out'||type==='return')this.punches.byDisc++
   }
   const u=toward(q,p);
   this.impact(q,p,type==='kick',u.x,u.z,damage);
   this.quiet=0;this.body(p);
   return 'hit'
 }
}
