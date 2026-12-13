import * as T from 'three';
import {clamp,col,PI,smooth,TAU,vec} from './shared';
import type {RingPlayer} from './ringSim';

type Side=0|1;
type V=T.Vector3;
const {sin,cos}=Math;
const white=col(0xfffefa),dust=col(0xfff1c6);
const earth=col(0x492c28),X=vec(1,0,0),Y=vec(0,1,0),Z=vec(0,0,1);
const durations={throw:.19,turn:.34,catch:.21,parry:.32,dash:.37,kick:.20,slash:.18,clash:.37};
type Flash={kind:keyof typeof durations;side:Side;p:V;yaw:number;age:number};
const spacing=1/84,trailLength=18;
function ribbon(){
 return {live:false,back:false,clock:0,fade:0,last:vec(),
         samples:Array.from({length:trailLength},()=>vec())}
}

// All strokes, feathered edges and glints share a single depth-tested batch.
// The scene owns this mesh for its whole lifetime, including instant replays.
export function makeRingGlow(scene:T.Scene,rival=false){
 const edge=[col(0xef4825),col(rival?0x9e1145:0x3145d7)];
 const body=[col(0xff9a15),col(rival?0xff2047:0x159dff)];
 const silk=[col(0xffed81),col(rival?0xffaa74:0x77f6ff)];
 const geo=new T.BufferGeometry(),cap=8192;
 const pos=new T.BufferAttribute(new Float32Array(cap*3),3).setUsage(T.DynamicDrawUsage);
 const rgba=new T.BufferAttribute(new Float32Array(cap*4),4).setUsage(T.DynamicDrawUsage);
 const index=new T.BufferAttribute(new Uint16Array(cap*6),1).setUsage(T.DynamicDrawUsage);
 geo.setAttribute('position',pos);geo.setAttribute('color',rgba);geo.setIndex(index);
 const ink=new T.Mesh(geo,new T.MeshBasicMaterial({transparent:true,side:T.DoubleSide,
   depthWrite:false,forceSinglePass:true,vertexColors:true,toneMapped:false,fog:false}));
 ink.visible=false;ink.frustumCulled=false;ink.renderOrder=7;ink.name='回旋星环 · 流光';
 scene.add(ink);
 const right=vec(1,0,0),up=vec(0,.82,-.57),front=vec(0,.57,.82);
 const center=vec(),q=vec(),fwd=vec(),across=vec(),normal=vec(),prior=vec(),tip=vec();
 const paths=[ribbon(),ribbon()];
 const flashes:Flash[]=[];
 let v=0,i=0;
 function vertex(p:V,x:number,y:number,c:T.Color,a:number,u=right,w=up){
   if(v>=cap)return -1;
   pos.setXYZ(v,p.x+x*u.x+y*w.x,p.y+x*u.y+y*w.y,p.z+x*u.z+y*w.z);
   rgba.setXYZW(v,c.r,c.g,c.b,clamp(a));return v++
 }
 function tri(a:number,b:number,c:number){
   if(a<0||b<0||c<0||i+3>index.count)return;
   index.array[i++]=a;index.array[i++]=b;index.array[i++]=c
 }
 function band(a:number,b:number,count:number){
   if(a<0||b<0||Math.max(a,b)+count>cap)return;
   for(let j=0;j<count-1;j++){
     tri(a+j,b+j,a+j+1);tri(a+j+1,b+j,b+j+1)
   }
 }
 function bloom(p:V,r:number,c:T.Color,opacity:number,starAngle?:number,ground=false){
   const star=starAngle!==undefined;
   const n=star?8:16,mid=vertex(p,0,0,star?white:c,opacity);
   let last=-1;
   for(let j=0;j<=n;j++){
     const a=(starAngle??0)+TAU*j/n;
     const d=star?r*(j%2?.23:j%4?1:.74):r;
     const next=vertex(p,d*cos(a),d*sin(a),c,star?opacity:0,ground?X:right,ground?Z:up);
     if(j)tri(mid,last,next);
     last=next
   }
 }
 // Two-tone brush stroke with a thin hard leading edge.
 function arc(p:V,r:number,width:number,angle:number,sweep:number,color:T.Color,
              alpha:number,u=right,w=up,n=22){
   let a=-1;
   for(let j=0;j<=n;j++){
     const t=j/n,b=angle+t*sweep,x=cos(b),y=sin(b);
     const k=width*(sweep>=TAU?1:sin(PI*t));
     const h=vertex(p,x*(r-k),y*(r-k),color,0,u,w);
     vertex(p,x*(r-.2*k),y*(r-.2*k),color,alpha,u,w);
     vertex(p,x*r,y*r,white,.90*alpha,u,w);
     if(j)band(a,h,3);
     a=h
   }
 }
 // Sample in simulation time so changing replay speed or FPS does not change
 // trail length. Let a detached stroke die where it was, away from the wrist.
 function paint(side:Side,p:V|null,dt:number,age:number){
   const s=paths[side],h=s.samples;
   if(p){
     if(!s.live||dt>.20||p.distanceToSquared(s.last)>9){
       for(const a of h)a.copy(p);
       s.clock=0;s.last.copy(p)
     }
     s.live=true;s.fade=1;s.clock+=dt;
     while(s.clock>=spacing){
       s.clock-=spacing;
       for(let j=h.length-1;j>0;j--)h[j].copy(h[j-1]);
       h[0].lerpVectors(s.last,p,clamp(1-s.clock/dt))
     }
     s.last.copy(p);
     q.set(p.x,.032,p.z);
     bloom(q,.37,earth,.34,undefined,true);
     bloom(p,.53,body[side],.23)
   }else{
     s.live=false;s.fade=Math.max(0,s.fade-dt/.13);
     if(!s.fade)return
   }
   let prev=-1;
   prior.copy(up);
   for(let j=0;j<=h.length;j++){
     const here=j?h[j-1]:s.last;
     const next=h[Math.min(j,h.length-1)];
     normal.subVectors(j>1?h[j-2]:s.last,next).cross(front);
     // Keep the ribbon's two edges on the same side of one another as the
     // ring stalls at the crest and doubles back in the opposite direction.
     if(normal.lengthSq()<.00001)normal.copy(prior);
     else{
       normal.normalize();
       if(normal.dot(prior)<0)normal.negate();
       prior.copy(normal)
     }
     const t=j/h.length,alpha=(1-t*t)*s.fade;
     const r=(.18+.04*sin(t*PI))*(1-t)*s.fade;
     const start=vertex(here,-1.25*r,0,edge[side],0,normal);
     vertex(here,-.83*r,0,edge[side],.76*alpha,normal);
     vertex(here,-.38*r,0,body[side],.94*alpha,normal);
     vertex(here,-.14*r,0,silk[side],alpha,normal);
     vertex(here, .10*r,0,white,.98*alpha,normal);
     vertex(here, .50*r,0,s.back?silk[side]:body[side],.85*alpha,normal);
     vertex(here,1.3*r,0,body[side],0,normal);
     if(j)band(prev,start,7);
     const bend=1.28+.3*sin(t*5+age*12);
     const rail=vertex(here,bend*r,0,silk[side],.72*alpha,normal);
     vertex(here,(bend+.116)*r,0,white,.86*alpha,normal);
     if(j)band(prev+7,rail,2);
     prev=start
   }
   if(!p)return;
   const spin=age*(side?-13:13);
   for(let j=0;j<2;j++){
     arc(p,.41,.054,spin+j*PI,1.99,silk[side],.95,X,Z,13)
   }
   q.copy(p).addScaledVector(X,.39*cos(spin)).addScaledVector(Z,.39*sin(spin));
   bloom(q,.095,silk[side],.93,spin)
 }
 function dash(b:Flash,t:number,player:RingPlayer){
   const side=b.side,fade=smooth(1,.16,t);
   center.set(b.p.x,.045,b.p.z);
   const life=t*(2-t),r=.25+.63*life;
   arc(center,r,.112*fade,.7+life,4.87,silk[side],.77*fade,X,Z);
   // Follow displacement, even for sideways dashes or an early stop at a rock.
   fwd.set(player.x-b.p.x,0,player.z-b.p.z);
   const length=fwd.length();
   if(length<.075)return;
   fwd.multiplyScalar(1/length);across.set(fwd.z,0,-fwd.x);
   for(let j=0;j<5;j++){
     const offset=(j%2?1:-1)*(.13+.068*j);
     q.copy(center).addScaledVector(across,offset);
     q.y=.14+.149*j;
     const span=length*(1-t*t)*(.93-j*.058),thickness=.038-.002*j;
     tip.copy(q).addScaledVector(fwd,length-span);
     const tail=vertex(tip,0,-.116,body[side],0,across,Y);
     tip.addScaledVector(fwd,.67*span);
     const lo=vertex(tip,0,-thickness,silk[side],.78*fade,across,Y);
     const hi=vertex(tip,0,thickness,white,.97*fade,across,Y);
     tip.addScaledVector(fwd,.33*span);
     tri(tail,lo,hi);tri(lo,hi,vertex(tip,0,0,body[side],.53*fade))
     q.y=.094+life*.25;
     q.addScaledVector(fwd,-.14-.35*life);
     bloom(q,.11+.13*life,dust,.76*fade)
   }
 }
 function flash(b:Flash,t:number,player:RingPlayer){
   if(b.kind==='dash')return dash(b,t,player);
   const id=b.side,k=t*(2-t),fade=smooth(1,.08,t);
   fwd.set(sin(b.yaw),0,cos(b.yaw));across.set(fwd.z,0,-fwd.x);
   if(b.kind==='kick'||b.kind==='slash'){
     const kick=b.kind==='kick';
     center.set(b.p.x,kick?.71:.95,b.p.z);
     // Kick follows an upwards arc, while the ring swipe sweeps sideways.
     if(kick){
       across.multiplyScalar(.31).add(Y).normalize();
       fwd.addScaledVector(right,Math.sign(fwd.x||1)*.25).normalize()
     }
     arc(center,1.09+.13*k,.21,-1.23+.6*k,1.76,silk[id],.85*fade,fwd,across);
     arc(center,.98+.11*k,.08,-1.05+.6*k,1.62,body[id],.75*fade,fwd,across);
     return
   }
   center.copy(b.p).addScaledVector(front,.085);
   const turn=b.kind==='turn',caught=b.kind==='catch';
   if(turn||caught||b.kind==='throw'){
     const r=turn?.32+.41*k:caught?.52-.35*k:.25+.30*k;
     const spin=(id?-1:1)*2.1*k;
     bloom(center,r,body[id],.40*fade);
     for(let j=0;j<3;j++){
       const a=spin+j*TAU/3;
       arc(center,r,.10*fade,a,1.66,silk[id],fade,right,up,12);
       q.copy(center).addScaledVector(right,r*cos(a)).addScaledVector(up,r*sin(a));
       bloom(q,(turn?.117:.077)*fade,silk[id],fade,a)
     }
     if(turn)bloom(center,.32*fade,white,.93*fade,.26+k*.63);
     return
   }
   // Parry and mid-air ring clash have a distinct crystalline silhouette.
   const clash=b.kind==='clash',r=.29+.5*k;
   bloom(center,r,silk[id],.39*fade);
   arc(center,r,.10*fade,PI/8,TAU,silk[id],.95*fade,right,up,8);
   for(let j=0;j<8;j++){
     const a=j*PI/4+PI/8,d=r*(1.13+(j%2?.03:.24)*k);
     q.copy(center).addScaledVector(right,d*cos(a)).addScaledVector(up,d*sin(a)-t*t*.22);
     bloom(q,(j%2?.067:.11)*fade,clash?body[j%2]:silk[id],fade,a+k)
   }
   bloom(center,.36*fade,white,fade,.23)
 }
 function emit(kind:string,side:Side,x:number,y:number,z:number,yaw:number){
   // Regular contact already has a foreground impact in makeSpark().
   if(!Object.prototype.hasOwnProperty.call(durations,kind))return;
   if(kind==='throw'){paths[side].live=false;paths[side].back=false}
   if(kind==='turn')paths[side].back=true;
   if(flashes.length===18)flashes.shift();
   flashes.push({kind:kind as Flash['kind'],side,p:vec(x,y,z),yaw,age:-1})
 }
 function reset(){
   flashes.length=0;ink.visible=false;geo.setDrawRange(0,0);
   for(const s of paths){s.live=s.back=false;s.clock=s.fade=0}
 }
 function update(dt:number,players:RingPlayer[],discs:(V|null)[],camera?:T.Camera){
   v=i=0;
   if(camera){
     right.copy(X).applyQuaternion(camera.quaternion);
     up.copy(Y).applyQuaternion(camera.quaternion);
     front.copy(Z).applyQuaternion(camera.quaternion)
   }
   for(const p of players)paint(p.side,discs[p.side],dt,p.age);
   for(let j=flashes.length-1;j>=0;j--){
     const b=flashes[j];
     b.age=b.age<0?0:b.age+dt;
     const t=b.age/durations[b.kind];
     if(t>=1){flashes.splice(j,1);continue}
     flash(b,t,players[b.side])
   }
   ink.visible=i>0;geo.setDrawRange(0,i);
   if(i)for(const [attr,count] of [[pos,v*3],[rgba,v*4],[index,i]] as const){
     attr.clearUpdateRanges();attr.addUpdateRange(0,count);attr.needsUpdate=true
   }
 }
 return {emit,reset,update}
}
