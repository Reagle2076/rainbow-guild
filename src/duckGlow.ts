import * as T from 'three';
import {clamp,col,PI,smooth,TAU,vec} from './shared';

type V=T.Vector3;
type Comet={id:number;x:number;z:number;vx:number;vz:number;age:number};
const lifetime={vanish:.62,appear:.48,shot:.132,dust:.28,spark:.235};
type Burst={kind:keyof typeof lifetime;p:V;yaw:number;age:number};
const X=vec(1,0,0),Z=vec(0,0,1);
const {sin,cos}=Math;
const ink=col(0x151428),night=col(0x24243e),shade=col(0x272235);
const pearl=col(0xfffff4),sand=col(0xffda96);
const count=16;
const strips=[.43,.78,.883,.946,1],alpha=[1,1,.97,.80,0];
const circle=Array.from({length:count},(_,j)=>({x:cos(j*TAU/count),y:sin(j*TAU/count)}));

// One depth-tested batch for the full lifetime of the scene. The smoke is
// a volume of billows with soft edges, a shaded belly and a cool lit rim.
export function makeDuckGlow(scene:T.Scene,rival=false){
 const ash=col(rival?0x592443:0x403c60),rim=col(rival?0xf05e6d:0x9898cc);
 const copper=col(rival?0xbd1032:0xdc4b18),gold=col(rival?0xff3648:0xffab1a),lemon=col(rival?0xffb382:0xffed77);
 const geo=new T.BufferGeometry(),cap=12288;
 const pos=new T.BufferAttribute(new Float32Array(3*cap),3).setUsage(T.DynamicDrawUsage);
 const rgba=new T.BufferAttribute(new Float32Array(4*cap),4).setUsage(T.DynamicDrawUsage);
 const index=new T.BufferAttribute(new Uint16Array(6*cap),1).setUsage(T.DynamicDrawUsage);
 geo.setAttribute('position',pos);geo.setAttribute('color',rgba);geo.setIndex(index);
 const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({transparent:true,side:T.DoubleSide,
   depthWrite:false,forceSinglePass:true,vertexColors:true,toneMapped:false,fog:false}));
 mesh.name='鸭子侦探 · 夜雾流星';mesh.visible=false;mesh.frustumCulled=false;mesh.renderOrder=6;
 scene.add(mesh);
 const bursts:Burst[]=Array.from({length:24},()=>({kind:'dust',p:vec(),yaw:0,age:10}));
 const tails=Array.from({length:16},()=>({p:vec(),axis:vec(),size:0,fade:0}));
 const puffs=Array.from({length:48},()=>({p:vec(),r:0,opacity:0,shade:0,depth:0}));
 const right=vec(),up=vec(),front=vec(),q=vec(),head=vec(),dir=vec(),cross=vec(),tmp=col(0);
 let v=0,i=0,next=0,np=0;
 function vertex(p:V,x:number,y:number,c:T.Color,a:number,u=right,w=up){
   pos.setXYZ(v,p.x+u.x*x+w.x*y,p.y+u.y*x+w.y*y,p.z+u.z*x+w.z*y);
   rgba.setXYZW(v,c.r,c.g,c.b,clamp(a));return v++
 }
 function tri(a:number,b:number,c:number){
   index.array[i++]=a;index.array[i++]=b;index.array[i++]=c
 }
 function bridge(a:number,b:number,c:number,d:number){tri(a,b,c);tri(c,b,d)}
 function fan(p:V,r:number,c:T.Color,a:number,angle?:number,u=right,w=up){
   if(a<.003||r<.001||v+count+1>=cap)return;
   const glint=angle!==undefined;
   const center=vertex(p,0,0,glint?pearl:c,a),n=glint?8:count;
   for(let j=0;j<n;j++){
     let x=circle[j].x,y=circle[j].y;
     if(glint){
       const h=angle+j*PI/4,s=j%2?.24:j%4?.76:1;
       x=s*cos(h);y=s*sin(h)
     }
     vertex(p,r*x,r*y,c,glint?a:0,u,w);
     if(j)tri(center,v-2,v-1)
   }
   tri(center,v-1,center+1)
 }
 function curl(p:V,r:number,k:number,start:number,arc:number,c:T.Color,a:number,u=right,w=up){
   if(v+34>=cap||a<=0)return;
   for(let j=0;j<=16;j++){
     const t=j/16,b=start+t*arc,x=cos(b),y=sin(b),s=r*(.76+.24*t);
     const prev=vertex(p,s*x,s*y,c,a,u,w),inner=s-k*sin(PI*t);
     vertex(p,inner*x,inner*y,c,0,u,w);
     if(j)bridge(prev-2,prev-1,prev,prev+1)
   }
 }
 function billow(b:typeof puffs[number]){
   if(v+count*5+1>=cap)return;
   const mid=vertex(b.p,0,0,night,b.opacity);
   for(let layer=0;layer<5;layer++){
     const r=b.r*strips[layer];
     const a=b.opacity*alpha[layer];
     for(let j=0;j<count;j++){
       const {x,y}=circle[j];
       const light=clamp(.65*y-.45*x+.25+b.shade);
       tmp.copy(ink).lerp(ash,.025+light*(.19+.23*layer));
       if(layer>=2)tmp.lerp(rim,light*light*(layer===2?.14:.43));
       const k=vertex(b.p,x*r,y*r,tmp,a),last=j?k-1:k+count-1;
       if(!layer)tri(mid,last,k);
       else bridge(last-count,last,k-count,k)
     }
   }
 }
 function cloud(b:Burst,t:number){
   const exits=b.kind==='appear';
   const growth=exits?1:.30+.70*smooth(0,.15,t);
   const fade=1-smooth(exits?.065:.22,1,t),k=t*(2-t);
   q.set(b.p.x,.043,b.p.z);
   fan(q,1.31*growth,shade,.58*fade,undefined,X,Z);
   curl(q,.68+.58*k,.19*fade,b.yaw+2*k,4.7,night,.75*fade,X,Z);
   curl(q,.56+.52*k,.07*fade,b.yaw+2.7+2*k,2.4,gold,.78*fade,X,Z);
   // Lower wisps spin out along the ground. The crown lifts more slowly.
   // Open a hole in the centre of the arrival cloud to reveal the face.
   for(let j=0;j<16&&np<puffs.length;j++){
     const layer=j<6?0:j<12?1:2;
     const a=b.yaw+j*2.39996+(exits?-1:1)*k*(1.9-.38*layer);
     const scale=growth*(1-.83*smooth(.25+.016*j,1,t));
     const radius=(.39-.052*layer)*growth+(exits?.75:.36)*k;
     const h=.29+layer*.52+.12*cos(3.7*j)+(.39+.28*sin(3*j))*k;
     const s=puffs[np++];
     s.p.set(b.p.x+radius*cos(a),h,b.p.z+radius*sin(a));
     s.r=scale*(.468+.086*sin(7*j+.41))*(layer===1?1.15:1);
     // Peel away the near side first so the hat and eyes are visible
     // inside the trailing curls as the duck pops back out.
     const near=(s.p.x-b.p.x)*front.x+(s.p.z-b.p.z)*front.z;
     const clear=exits?smooth(.14,.52,t)*smooth(-.1,.32,near):0;
     s.opacity=fade*(exits?.83:.98)*(1-.98*clear);
     s.depth=s.p.dot(front);s.shade=.067*sin(1.7*j)+.033*layer
   }
 }
 function wisps(b:Burst,t:number){
   const exits=b.kind==='appear',k=t*(2-t),fade=smooth(1,.15,t);
   const spin=k*(exits?-2.8:2.8);
   for(let j=0;j<3;j++){
     const a=spin+2.09*j;
     q.set(b.p.x,.56+.33*j+.16*k,b.p.z).addScaledVector(front,.41);
     curl(q,.56+.52*k,.095*fade,a,1.73+.24*j,j===1?lemon:night,.88*fade)
   }
   for(let j=0;j<13;j++){
     const a=j*2.4+spin*.53,r=(.53+.54*k)*(.93+.23*sin(19*j));
     q.set(b.p.x+r*cos(a),.33+.13*j+.33*k,b.p.z+r*sin(a));
     if(j%3===0)fan(q,.10*fade,night,.87*fade);
     else{
       const size=.096*fade*(.84+.32*cos(j*22+13*t));
       q.addScaledVector(front,.16);
       fan(q,1.9*size,gold,.33*fade);fan(q,size,lemon,fade,a+spin)
     }
   }
 }
 function comet(t:typeof tails[number]){
   const opacity=t.fade;
   q.set(t.p.x,.05,t.p.z);fan(q,.21,shade,.45*opacity,undefined,X,Z);
   cross.crossVectors(t.axis,front).normalize();
   head.copy(t.p);
   if(v+80>=cap)return;
   for(let j=0;j<=9;j++){
     const u=j/9,r=(1-u)*.117,a=(1-u*u)*opacity;
     q.copy(head).addScaledVector(t.axis,-u*t.size);
     const base=vertex(q,-r*1.41,0,copper,0,cross);
     vertex(q,-r*.78,0,copper,a*.88,cross);
     vertex(q,-r*.42,0,gold,a,cross);
     vertex(q,0,0,pearl,a,cross);
     vertex(q,r*.43,0,lemon,a,cross);
     vertex(q,r*.79,0,gold,a*.91,cross);
     vertex(q,r*1.41,0,copper,0,cross);
     if(j)for(let l=base;l<base+6;l++)bridge(l-7,l-6,l,l+1)
   }
   fan(head,.36,gold,.42*opacity);
   fan(head,.16,copper,opacity);
   fan(head,.124,pearl,opacity);
   fan(head,.14,lemon,opacity,.38)
 }
 function flecks(b:Burst,t:number){
   const shot=b.kind==='shot',dust=b.kind==='dust';
   const fade=smooth(1,.03,t),k=t*(2-t);
   dir.set(sin(b.yaw),0,cos(b.yaw));
   head.copy(b.p).addScaledVector(front,.057);
   fan(head,(shot?.54:.38)*fade,dust?sand:gold,.68*fade);
   if(!dust){
     fan(head,(shot?.295:.34)*fade,gold,fade,b.yaw+.4*t);
     fan(head,(shot?.227:.29)*fade,lemon,fade,b.yaw+.79+.4*t);
     curl(head,.15+k*.37,.075*fade,t*3,4.9,lemon,.90*fade)
   }
   for(let j=0;j<(shot?5:9);j++){
     const a=j*2.4+.84*b.yaw,r=(.12+.40*k)*(1+.25*sin(5*j));
     q.copy(head).addScaledVector(right,r*cos(a)).addScaledVector(up,r*sin(a)-.21*t*t);
     if(shot)q.addScaledVector(dir,.17*k);
     if(dust)fan(q,.121*fade,j%3?sand:shade,.74*fade);
     else fan(q,(j%2?.064:.093)*fade,j%3?lemon:gold,fade,a+t*2)
   }
 }
 function reset(){
   mesh.visible=false;geo.setDrawRange(0,0);next=0;
   for(const b of bursts)b.age=10;
   for(const t of tails)t.fade=0
 }
 function emit(kind:string,x:number,y:number,z:number,yaw:number){
   if(!Object.prototype.hasOwnProperty.call(lifetime,kind))return;
   const b=bursts[next];next=(next+1)%bursts.length;
   b.kind=kind as Burst['kind'];b.age=-1;b.p.set(x,y,z);b.yaw=yaw
 }
 function update(dt:number,shots:readonly Comet[],camera:T.Camera){
   v=i=np=0;
   right.copy(X).applyQuaternion(camera.quaternion);
   up.set(0,1,0).applyQuaternion(camera.quaternion);
   front.copy(Z).applyQuaternion(camera.quaternion);
   for(const b of bursts){
     const end=lifetime[b.kind];if(b.age>=end)continue;
     b.age=b.age<0?0:b.age+dt;
     if(b.age<end&&(b.kind==='vanish'||b.kind==='appear'))cloud(b,b.age/end)
   }
   // Insertion sort the active prefix back to front, not the unused pool.
   for(let k=1;k<np;k++){
     const a=puffs[k];let idx=k;
     while(idx>0&&puffs[idx-1].depth>a.depth){puffs[idx]=puffs[idx-1];idx--}
     puffs[idx]=a
   }
   for(let k=0;k<np;k++)billow(puffs[k]);
   for(const b of bursts){
     const t=b.age/lifetime[b.kind];if(t>=1)continue;
     if(b.kind==='vanish'||b.kind==='appear')wisps(b,t);
     else flecks(b,t)
   }
   for(const t of tails)t.fade=Math.max(0,t.fade-dt/.075);
   for(const s of shots){
     const t=tails[Math.abs(s.id%tails.length)];
     t.p.set(s.x,.88,s.z);t.axis.set(s.vx,0,s.vz);
     t.size=Math.min(1.36,.06+Math.min(s.age,.083)*t.axis.length());
     t.axis.normalize();t.fade=1
   }
   for(const t of tails)if(t.fade>0)comet(t);
   geo.setDrawRange(0,i);mesh.visible=i>0;
   if(i){
     pos.clearUpdateRanges();pos.addUpdateRange(0,v*3);pos.needsUpdate=true;
     rgba.clearUpdateRanges();rgba.addUpdateRange(0,v*4);rgba.needsUpdate=true;
     index.clearUpdateRanges();index.addUpdateRange(0,i);index.needsUpdate=true
   }
 }
 return {emit,reset,update}
}
