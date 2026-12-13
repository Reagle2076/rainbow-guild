import {type Pt,dist,dot,dir,ahead,face,unit,clamp,toward,lineDist,confine} from './ringMotion';
import {isMist} from './duckMind';
import type {Merc} from './mercTypes';
export const meleeRole=(p:Merc)=>p.role==='chestnut'||p.role==='stone'||p.role==='fox'||p.role==='turtle'||p.role==='rabbit';

export function memory(orbit:number,temper:number){
 return {orbit,focus:-1,until:0,ticks:0,mark:{x:0,z:0},sweep:0,lastSeal:-1,stunnedBy:-1,
   idle:0,nextGuard:0,old:{x:0,z:0},smokeTarget:-1,waitReload:0,temper}
}
export type Mind=ReturnType<typeof memory>;
const directions=Array.from({length:16},(_,i)=>dir(i*Math.PI/8));
export function predict(p:Merc,delay:number,q:Pt={x:0,z:0}){
 // At normal running speed even .48 s falls short of the 1.9 m cap.
 // Keep the original hypot rounding for faster movement (dash, recoil).
 const t=p.vx*p.vx+p.vz*p.vz<15?Math.min(.48,delay):Math.min(.48,delay,1.9/Math.hypot(p.vx,p.vz));
 q.x=p.x+p.vx*t;q.z=p.z+p.vz*t;
 p.arena.ground(q);
 if(p.fence)confine(q,p.fence,p.x,p.z,p.arena);
 return q
}
// Reserve the moving corridor to the chosen foe. Recheck it at the
// actual release frame because another mercenary may have run across.
export function clearLane(p:Merc,from:Pt,to:Pt,all:Merc[],delay:number,width:number){
 if(p.arena.obstruct(from,to,.85))return false;
 return partnersClear(p,from,to,all,delay,width)
}
function partnersClear(p:Merc,from:Pt,to:Pt,all:Merc[],delay:number,width:number){
 const d=dist(from,to),ux=(to.x-from.x)/(d||1),uz=(to.z-from.z)/(d||1);
 const projected={x:0,z:0};
 for(const a of all){
   if(a.side!==p.side||a===p||isMist(a))continue;
   const ahead=(a.x-from.x)*ux+(a.z-from.z)*uz;
   if(ahead<-.2||ahead>d+1)continue;
   const gap=lineDist(from,to,a);
   if(gap<width*.88)return false;
   // Ellipse projection contracts in normalized coordinates. In metres
   // the 1.9 m forecast can grow by at most the arena aspect ratio, plus
   // one rock radius. Never prune an additional seal projection.
   if(!a.fence&&gap>width+1.9*(p.arena.rx/p.arena.rz)+1.3)continue;
   predict(a,delay+Math.max(0,ahead)/16,projected);
   if(lineDist(from,to,projected)<width)return false
 }
 return true
}
export function chooseTarget(p:Merc,m:Mind,all:Merc[]){
 let best=-Infinity,foe:Merc|undefined;
 for(const q of all){
   if(p.side===q.side||isMist(q)||q.hidden>0)continue;
   if(q.id===m.focus)return q;
   const d=dist(p,q),close=d<2.32;
   let score=-d+(q.id===p.target?1.18:0)+(100-q.hp)*.016;
   if(q.hp<=16)score+=1.3;
   if(p.role==='fox'){
     const escort=all.some(a=>a!==q&&a.side===q.side&&dist(q,a)<2.4);
     score+=(escort?0:1.75)+(100-q.hp)*.023
   }
   if(p.role==='deer'&&p.beats===2&&all.some(a=>a!==q&&a.side===q.side&&dist(q,a)<3))score+=1.3;
   if(q.panda?.phase==='write'||q.duck?.phase==='reload')score+=1.1;
   if(close)score+=3;
   // At most one partner is this enemy's target (+2.8), and only
   // one focus bonus (+.4) can apply. Leave a margin for rounding.
   if(score+3.21<best)continue;
   if(p.arena.obstruct(p,q,.87))score-=2;
   if(!meleeRole(p)&&!clearLane(p,p,q,all,.18,.73))score-=1.6;
   let crowd=0;
   for(const a of all){
     if(a===p||a.side!==p.side)continue;
     if(a.target===q.id)crowd++;
     // Peel for the back line, especially a partner who cannot move.
     if(a.id===q.target&&dist(a,q)<3.12)
       score+=(a.hp<32||a.panda?.phase==='write'||a.duck?.phase==='reload'?2.8:.65)
   }
   score+=crowd===1?.4:-Math.max(0,crowd-2)*.94;
   if(score>best){best=score;foe=q}
 }
 return foe
}
// Read visible attacks, including the return leg and committed wind-ups.
// Return the earliest plausible interception in the next third of a second.
export function incoming(p:Merc,all:Merc[]){
 let time=.34,danger:Pt|undefined;
 function test(a:Pt,v:Pt,speed:number,delay=0){
   const d=dist(a,p);
   if(d>speed*(time-delay)+.9)return;
   const t=Math.max(.01,delay+(d-.67)/speed);
   if(t>=time||p.arena.obstruct(a,p))return;
   if(lineDist(a,ahead(a,v,d+.9),predict(p,t))<.8){time=t;danger=a}
 }
 for(const q of all){
   if(q===p)continue;
   const f=q.disc;
   if(f&&!f.blocked&&!(f.back?f.backHit:f.outHit))
     test(f,f.back?toward(f,q):{x:f.dx,z:f.dz},f.back?12:11);
   for(const s of q.shots)test(s,unit(s.vx,s.vz),16);
   for(const s of q.spells)test(s,unit(s.vx,s.vz),16);
   if(p.side===q.side)continue;
   if(q.action==='throw'&&q.actTime>.09&&q.held)test(q,dir(q.aim),12,.18-q.actTime);
   if(q.duck?.phase==='aim'&&q.duck.u>.6)test(q,dir(q.aim),16,.22*(1-q.duck.u));
   if(q.panda?.phase==='write'&&q.panda.u>.92)test(q,dir(q.aim),16,1-q.panda.u)
 }
 return danger
}
// Compare possible paths at a short horizon. Preserve momentum unless a
// route is obstructed, a partner needs room or another angle enables a cast.
export function steer(p:Merc,q:Merc,m:Mind,all:Merc[],danger:Pt|undefined,quiet:number){
 const melee=meleeRole(p),ring=p.role==='ring';
 const range=melee?1.21:ring?(p.held?4.22:2.55):p.panda?5.8:p.role==='deer'?4.15:p.duck?.ammo?4.05:5.7;
 const intent=p.order,foe=predict(q,.34),goal=intent??foe;
 const wanted=intent?0:Math.max(1.23,range-(ring?clamp((quiet-3)/4)*2.65:0));
 const side=dir(face(p,q)+Math.PI/2*m.orbit);
 const escape=danger?ahead(p,toward(danger,p),2):undefined;
 const cover=p.duck?.phase==='reload';
 // Make use of the shoulder room in a team battle. Heroes still close
 // for a strike and may cross paths when taking a direct order.
 const spacing=1.65+.75*(p.arena.sz-1);
 const direct=toward(p,goal),b={x:0,z:0};
 let best=-Infinity,way=direct;
 for(let i=-1;i<directions.length;i++){
   const v=i===-1?direct:directions[i];
   b.x=p.x+v.x*1.26;b.z=p.z+v.z*1.26;
   p.arena.ground(b);
   if(p.fence)confine(b,p.fence,p.x,p.z,p.arena);
   const d=dist(b,goal),advance=dist(p,b);
   let score=-Math.abs(d-wanted)*(intent?8:melee?4.1:2.35)-p.arena.edge(b)*.74;
   if(advance<.82)score-=3.8*(.82-advance);
   score+=dot(m.old,v)*.62+dot(side,v)*(melee||intent?.18:1.04);
   // Everything left after avoidance and cover is a penalty. A route
   // whose upper bound cannot beat the incumbent never needs a lane
   // projection or a full scan of the other bodies. Preserve tie order.
   const avoidance=danger?lineDist(danger,escape!,b)*6:0;
   if(!cover&&score+avoidance<=best)continue;
   const blocked=p.arena.obstruct(b,goal,melee||intent?1.22:.85);
   if(blocked)score+=cover?1.5:-2.2;
   if(!intent&&!melee&&!cover&&(blocked||!partnersClear(p,b,foe,all,.26,p.panda?1.08:.79)))score-=3.4;
   if(danger)score+=avoidance;
   if(score<=best)continue;
   for(const a of all){
     if(a===p||isMist(a))continue;
     if(a.side===p.side){
       score-=Math.max(0,spacing-dist(b,a))*2.6;
       if(a.target===q.id&&!meleeRole(a)&&lineDist(a,q,b)<.8&&dist(b,q)>1.3)score-=1.65
     }else if(!melee&&!intent){
       const reach=meleeRole(a)?3:2;
       score-=Math.max(0,reach-dist(b,a))*(p.panda?4.3:2.28)
     }
     if(score<=best)break
   }
   if(score>best){best=score;way=v}
 }
 m.old=way;
 return way
}
export function wardCenter(p:Merc,q:Merc,all:Merc[]){
 // Score actual separation of attackers and casters. Prefer a position
 // that does not strand a friendly melee runner on the wrong side.
 let best=0,place:Pt|undefined;
 for(const anchor of [p,predict(q,.25)]){
   for(const u of directions){
     const c=ahead(anchor,u,.72);
     const ownerIn=dist(c,p)<2.45,targetIn=dist(c,q)<2.45;
     if(ownerIn===targetIn)continue;
     let score=2-p.arena.edge(c);
     for(const a of all){
       if(a===p)continue;
       if(a.ward&&dist(c,a.ward)<3.1){score-=5;continue}
       if(a.side!==p.side&&(dist(c,a)<2.45)!==ownerIn)score+=meleeRole(a)?1.5:.5;
       if(a.side===p.side&&meleeRole(a)&&(dist(c,a)<2.45)!==targetIn)score-=2
     }
     if(score>best){best=score;place=c}
   }
 }
 return place
}
