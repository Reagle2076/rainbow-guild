/** Common, deterministic motion model for the match and its short rollouts.
 * Seconds and metres, positive z points towards the audience.
 */
export type Pt={x:number;z:number};
export type Action='ready'|'free'|'throw'|'kick'|'slash'|'dash'|'parry'|'hurt'|'win'|'lose';
export const length:Record<Action,number>={ready:1.28,free:999,throw:25/60,kick:31/60,slash:25/60,parry:25/60,dash:17/60,hurt:16/60,win:1.5,lose:1};
export const contact={throw:11/60,kick:15/60,slash:11/60,parry:11/60};
export type Fence=Pt&{limit:number;inside:boolean};
export type Body=Pt&{vx:number;vz:number;action:Action;actTime:number;aim:number;mx:number;mz:number;fence?:Fence};
export type Disc=Pt&{dx:number;dz:number;t:number;back:boolean;landed:boolean;blocked:boolean;outHit:boolean;backHit:boolean;origin:Pt;turn:Pt;ownerAtTurn:Pt};
export const rocks=[{x:-2.65,z:-1.3},{x:2.65,z:1.3}];
export const step=.05, run=3.88, reach=6.55, hand=.74, rad=.70;
export const clamp=(n:number,lo=0,hi=1)=>n<lo?lo:n>hi?hi:n;
export const dist=(a:Pt,b:Pt)=>Math.sqrt((a.x-b.x)**2+(a.z-b.z)**2);
export const unit=(x:number,z:number)=>{const l=Math.sqrt(x*x+z*z)||1;return {x:x/l,z:z/l}};
export const toward=(a:Pt,b:Pt)=>unit(b.x-a.x,b.z-a.z);
export const dir=(a:number)=>({x:Math.sin(a),z:Math.cos(a)});
export const ahead=(a:Pt,u:Pt,k:number)=>({x:a.x+u.x*k,z:a.z+u.z*k});
export const face=(a:Pt,b:Pt)=>Math.atan2(b.x-a.x,b.z-a.z);
export const arc=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
export const dot=(a:Pt,b:Pt)=>a.x*b.x+a.z*b.z;
export function nearSegment(x:number,z:number,bx:number,bz:number){
 const dx=bx-x,dz=bz-z,den=dx*dx+dz*dz;
 const t=den<1e-10?0:clamp(-(x*dx+z*dz)/den);
 return Math.sqrt((x+t*dx)**2+(z+t*dz)**2)
}
export function lineDist(a:Pt,b:Pt,p:Pt){
 return nearSegment(a.x-p.x,a.z-p.z,b.x-p.x,b.z-p.z)
}
// A battle owns one immutable layout, independent of how many heroes
// remain alive. Dimensions change, character and skill distances do not.
export class Arena {
 readonly rx:number;
 readonly rz:number;
 readonly rocks:readonly Pt[];
 constructor(readonly sx=1,readonly sz=1){
   this.rx=6.72*sx;this.rz=3.92*sz;
   this.rocks=rocks.map(r=>({x:r.x*sx,z:r.z*sz}))
 }
 obstruct(a:Pt,b:Pt,r=.77){
   for(const rock of this.rocks)if(lineDist(a,b,rock)<r)return rock;
   return null
 }
 edge(p:Pt){return (p.x/this.rx)**2+(p.z/this.rz)**2}
 ground(p:Pt){
   const e=this.edge(p);
   if(e>1){const f=1/Math.sqrt(e);p.x*=f;p.z*=f}
   for(const r of this.rocks){
     const x=p.x-r.x,z=p.z-r.z,d=x*x+z*z;
     if(d<1e-14){p.x=r.x-Math.sign(r.x)*1.29;p.z=r.z}
     else if(d<1.29**2){const f=1.29/Math.sqrt(d);p.x=r.x+x*f;p.z=r.z+z*f}
   }
 }
}
export const clearing=new Arena();
export const obstruct=(a:Pt,b:Pt,r=.77)=>clearing.obstruct(a,b,r);
export const edge=(p:Pt)=>clearing.edge(p);
export const ground=(p:Pt)=>clearing.ground(p);
function ease(t:number){t=clamp(t);return t*t*(3-2*t)}
// All movement, including a dash, impact or a short AI rollout, is constrained
// to the same side of the circle as at its creation. Keep tangential motion.
export function confine(p:Pt,f:Fence,oldX:number,oldZ:number,arena=clearing){
 const d=dist(p,f);
 if(f.inside?d<=f.limit:d>=f.limit)return false;
 const k=f.limit/(d||1);
 p.x=f.x+(p.x-f.x)*k;p.z=f.z+(p.z-f.z)*k;
 // At a rock / ring intersection the radial projection may be invalid.
 // Revert just this step instead of pushing through the other boundary.
 if(d<1e-8||arena.edge(p)>1.00001||arena.rocks.some(r=>dist(r,p)<1.28999)){
   p.x=oldX;p.z=oldZ
 }
 return true
}
function progress(a:Action,t:number){
 if(a==='dash')return 2.43*ease((t-.019)/.244);
 if(a==='kick')return .98*ease((t-.046)/.209)-.41*ease((t-.273)/.216);
 if(a==='slash')return .36*ease(t/.19);
 if(a==='hurt')return -.86*ease(t/.24);
 return 0
}
export function advance(p:Body,dt:number,arena=clearing){
 const a=p.action,t=p.actTime,x=p.x,z=p.z;
 if(a==='free'||a==='throw'){
   const speed=run*(a==='throw'?.36:1);
   const f=Math.min(1,dt*13);
   p.x+=(p.vx+(p.mx*speed-p.vx)*f)*dt;
   p.z+=(p.vz+(p.mz*speed-p.vz)*f)*dt;
 }else if(a!=='ready'&&a!=='win'&&a!=='lose'){
   const k=progress(a,t+dt)-progress(a,t);
   p.x+=Math.sin(p.aim)*k;p.z+=Math.cos(p.aim)*k
 }
 arena.ground(p);
 const stopped=p.fence&&confine(p,p.fence,x,z,arena);
 p.vx=(p.x-x)/dt;p.vz=(p.z-z)/dt;p.actTime+=dt;
 if(a!=='win'&&a!=='lose'&&p.actTime>=length[a]-1e-8){
   p.action='free';p.actTime=0;
   if(a!=='throw')p.vx=p.vz=0
 }
 return stopped
}
export function launch(p:Pt,a:number):Disc{
 const dx=Math.sin(a),dz=Math.cos(a);
 return {x:p.x,z:p.z,dx,dz,t:0,back:false,landed:false,blocked:false,outHit:false,backHit:false,
   origin:{x:p.x,z:p.z},turn:{x:0,z:0},ownerAtTurn:{x:0,z:0}}
}
export function turn(d:Disc,p:Pt,parried=false){
 d.back=true;d.t=parried?.10:0;d.turn={x:d.x,z:d.z};d.ownerAtTurn={x:p.x,z:p.z};
 d.blocked=parried
}
export const along=(t:number)=>Math.min(reach,hand+12.8*Math.min(.8,t)-6.2*Math.min(.8,t)**2);
export function fly(d:Disc,p:Pt,dt:number,arena=clearing){
 const x=d.x,z=d.z;
 d.t+=dt;
 if(!d.back){
   const l=along(d.t);
   d.x=d.origin.x+l*d.dx;d.z=d.origin.z+l*d.dz;
   const stone=arena.obstruct({x,z},d,.855);
   if(stone){
     const u=(stone.x-x)*d.dx+(stone.z-z)*d.dz;
     const v=(stone.z-z)*d.dx-(stone.x-x)*d.dz;
     const cut=Math.max(0,u-Math.sqrt(Math.max(0,.855**2-v*v))-.002);
     d.x=x+cut*d.dx;d.z=z+cut*d.dz
   }
   if(stone||l>=reach||arena.edge(d)>1.15)turn(d,p)
 }else if(d.t>.10){
   const speed=Math.min(14,4.2+19*(d.t-.10)),u=toward(d,p);
   // Aim along the tangent around the stone if the direct return is blocked.
   const wall=arena.obstruct(d,p,.81);
   if(wall){
     const n=toward(d,wall),sin=Math.min(.999,.846/dist(d,wall)),cos=Math.sqrt(1-sin*sin);
     const s=n.x*u.z-n.z*u.x>0?1:-1;
     u.x=n.x*cos-s*n.z*sin;u.z=n.z*cos+s*n.x*sin
   }
   const k=Math.min(speed*Math.min(dt,d.t-.10),dist(d,p));
   d.x+=u.x*k;d.z+=u.z*k;
   if(dist(d,p)<.48)d.landed=true
 }
}
