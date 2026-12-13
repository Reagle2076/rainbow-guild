import * as T from 'three';
import {PI,TAU,clamp,smooth,mix,seeded,col,vec} from './shared';
import {walkHeight} from './routes';
import type {Beat,Player} from './contest';

type V=T.Vector3;
type Hue=T.Color;
const ivory=col(0xfffce4),white=col(0xffffff),sun=col(0xffde52),flame=col(0xff7822),
      ice=col(0x9ffff9),azure=col(0x2ad5fa),blue=col(0x2a6bda),turf=col(0x76ad37),
      sand=col(0xdf9c57),dust=col(0xffefc6),lime=col(0xbde252);
const trim=[flame,blue],light=[sun,azure],pale=[ivory,ice];
const confetti=[sun,col(0xff5d54),ice,col(0x03c3a6),col(0xff89bd),ivory,azure];
const X=vec(1,0,0),Y=vec(0,1,0),Z=vec(0,0,1);
const {sin,cos}=Math;
const jitter=Float32Array.from({length:1024},seeded(40781));
const noise=(i:number)=>jitter[i&1023];

// Draw gradients directly into a single, reusable triangle batch. Arcs are
// oriented in world space, glints face the viewer, and both respect scene depth.
function makeInk(){
 const geometry=new T.BufferGeometry(),capacity=12288;
 const pos=new T.BufferAttribute(new Float32Array(3*capacity),3).setUsage(T.DynamicDrawUsage);
 const rgba=new T.BufferAttribute(new Float32Array(4*capacity),4).setUsage(T.DynamicDrawUsage);
 const ids=new T.BufferAttribute(new Uint16Array(6*capacity),1).setUsage(T.DynamicDrawUsage);
 geometry.setAttribute('position',pos);geometry.setAttribute('color',rgba);geometry.setIndex(ids);
 const material=new T.MeshBasicMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,
   vertexColors:true,toneMapped:false,fog:false,forceSinglePass:true});
 const mesh=new T.Mesh(geometry,material);
 mesh.renderOrder=9;mesh.frustumCulled=false;mesh.visible=false;
 let count=0,n=0;
 const right=vec(),up=vec(),front=vec();
 function open(camera:T.PerspectiveCamera){
   count=n=0;
   right.copy(X).applyQuaternion(camera.quaternion);
   up.copy(Y).applyQuaternion(camera.quaternion);
   front.copy(Z).applyQuaternion(camera.quaternion);
 }
 function close(){
   mesh.visible=n>0;
   geometry.setDrawRange(0,n);
   if(n===0)return;
   for(const [a,k] of [[pos,count*3],[rgba,count*4],[ids,n]] as const){
     a.clearUpdateRanges();a.addUpdateRange(0,k);a.needsUpdate=true
   }
 }
 function point(p:V,x:number,y:number,color:Hue,opacity:number,u=right,v=up){
   if(count>=capacity)return -1;
   pos.setXYZ(count,p.x+x*u.x+y*v.x,p.y+x*u.y+y*v.y,p.z+x*u.z+y*v.z);
   rgba.setXYZW(count,color.r,color.g,color.b,clamp(opacity));
   return count++;
 }
 function tri(a:number,b:number,c:number){
   if(a<0||b<0||c<0||n+3>ids.count)return;
   ids.array[n++]=a;ids.array[n++]=b;ids.array[n++]=c;
 }
 function quad(a:number,b:number,c:number,d:number){
   tri(a,b,c);tri(c,d,a)
 }
 // Paired rails give each brush stroke a hard outer edge and softer interior.
 function arc(p:V,rx:number,ry:number,width:number,angle:number,sweep:number,
              c:Hue,opacity:number,u=right,v=up,segments=24){
   const closed=Math.abs(sweep)>=TAU-.001;
   let a=0,b=0;
   for(let j=0;j<=segments;j++){
     const q=j/segments,t=angle+sweep*q;
     const w=width*(closed?1:Math.pow(sin(PI*q),.68));
     const outer=point(p,rx*cos(t),ry*sin(t),c,opacity,u,v);
     const inner=point(p,(rx-w)*cos(t),(ry-w)*sin(t),c,.18*opacity,u,v);
     if(j)quad(a,b,inner,outer);
     a=outer;b=inner
   }
 }
 function glow(p:V,r:number,c:Hue,opacity:number,aspect=1){
   const mid=point(p,0,0,c,opacity);
   let prev=0;
   for(let j=0;j<=14;j++){
     const next=point(p,r*cos(j*TAU/14),r*aspect*sin(j*TAU/14),c,0);
     if(j)tri(mid,prev,next);
     prev=next
   }
 }
 function glint(p:V,r:number,angle:number,c:Hue,opacity:number){
   const mid=point(p,0,0,white,opacity);
   let prev=0;
   for(let j=0;j<=8;j++){
     const a=angle+j*PI/4,s=r*(j%2?.28:j%4?.99:.72);
     const next=point(p,cos(a)*s,sin(a)*s,c,opacity);
     if(j)tri(mid,prev,next);
     prev=next
   }
 }
 return {mesh,open,close,right,up,front,point,tri,quad,arc,glow,glint}
}

type Burst=Beat & {age:number,life:number,index:number};
const lifetime:Partial<Record<Beat['cue'],number>>={
 hit:.48,block:.39,dodge:.49,foot:.28,land:.56,miss:.23,win:2.68
};
function ribbon(){
 return {last:0,arm:-1,heavy:false,points:Array.from({length:20},()=>({p:vec(),age:99}))}
}

export function makeSpark(groundAt=walkHeight){
 const root=new T.Group();
 root.userData.dynamic=true;root.name='风与星芒';
 const {mesh,open,close,right,up,front,point,tri,quad,arc,glow,glint}=makeInk();
 root.add(mesh);
 const events:Burst[]=[],trails=[ribbon(),ribbon()];
 let serial=0;
 const origin=vec(),p=vec(),q=vec(),axis=vec(),side=vec(),normal=vec();
 function emit(b:Beat){
   const life=lifetime[b.cue];
   if(!life)return;
   if(events.length>=22)events.shift();
   events.push({...b,age:-1,life,index:(serial++*107)&1023})
 }
 function reset(){
   events.length=serial=0;mesh.visible=false;
   for(const t of trails){
     t.arm=-1;t.last=0;
     for(const sample of t.points)sample.age=99
   }
 }
 // Foot plants lift stone dust on the medallion and blades on the grass.
 function ground(b:Burst,t:number){
   const slam=b.cue==='land',skid=b.cue==='dodge';
   const scale=slam?1.14:skid?.72:.34,amount=slam?12:skid?7:3;
   const fade=1-smooth(.2,1,t),travel=t*(2-t);
   const grass=Math.hypot(b.x+.42,b.z-.05)>1.86;
   const base=groundAt(b.x,b.z)+.058;
   origin.set(b.x,base,b.z);
   if(slam||skid){
     const r=scale*(.18+.78*travel);
     arc(origin,r,r,.069*fade,.4,TAU,ivory,.82*fade,X,Z,38);
     if(slam)arc(origin,r*.81,r*.81,.032*fade,1.3,4.5,sun,.65*fade,X,Z);
   }
   for(let j=0;j<amount;j++){
     const k=b.index+j*4,a=j*TAU/amount+noise(k)*.76;
     const d=scale*(.14+travel*(.33+.48*noise(k+1)));
     p.set(b.x+cos(a)*d,base+t*scale*(.12+.1*noise(k+3)),b.z+sin(a)*d);
     const r=(.044+.104*scale)*(.62+noise(k+2))*(.55+sin(PI*t)*.72);
     glow(p,r,dust,.72*fade,.71);
     if(j%2&&!grass)continue;
     p.y+=t*(1-t)*(.56+.72*scale)*noise(k+2);
     const turn=a+t*5,s=(.017+.018*scale)*fade;
     const x=cos(turn)*s,y=sin(turn)*s,c=grass?(j%2?turf:lime):sand;
     quad(point(p,x,y,c,fade),point(p,.48*y,-.48*x,c,fade),
          point(p,-x,-y,c,fade),point(p,-.38*y,.38*x,grass?lime:sun,fade));
   }
 }
 // A sheet of wind opens in the space actually vacated by a dodge.
 function wind(b:Burst,t:number,f:Player){
   const miss=b.cue==='miss',alpha=1-smooth(.28,.92,t);
   if(alpha<=0)return;
   const length=miss?.48:Math.hypot(f.x-b.x,f.z-b.z);
   if(length<.075)return;
   if(miss)axis.set(sin(f.yaw),0,cos(f.yaw));
   else axis.set(f.x-b.x,0,f.z-b.z).normalize();
   const base=groundAt(b.x,b.z);
   for(let i=0;i<3;i++){
     const y=miss?.83+i*.086:.25+.29*i;
     const span=length*(1-t)*(.62+.16*i);
     origin.set(b.x,base+y,b.z).addScaledVector(axis,miss?.56+t*.36:length-span*.77);
     origin.addScaledVector(front,.18);
     arc(origin,span,.067+.04*i,.038,3.37,2.7,i===1?pale[b.side]:white,.78*alpha,axis,Y,12)
   }
 }
 // Paint the real leading glove trajectory instead of predicting a swing
 // from the actor's heading. Samples remain in world space during recoil.
 function swing(dt:number,f:Player,hand:V){
   const id=f.side,trail=trails[id],charge=f.move==='charge',jab=f.move==='jab';
   const {points}=trail;
   if(dt>0)for(const h of points)h.age+=dt;
   if((jab&&f.u>.21&&f.u<.62)||(charge&&f.u>.4&&f.u<.72)){
     const last=points[trail.last];
     if(f.arm!==trail.arm||last.p.distanceToSquared(hand)>.95){
       for(const h of points)h.age=99
     }
     if(last.age>1/151){
       trail.last=(trail.last+1)%points.length;
       const h=points[trail.last];
       h.p.copy(hand);h.age=0;trail.arm=f.arm;trail.heavy=charge
     }
   }
   const life=trail.heavy?.21:.136,head=points[trail.last];
   if(head.age>=life)return;
   let prev=-1;
   for(let j=0;j<points.length;j++){
     const h=points[(trail.last+points.length-j)%points.length];
     if(h.age>life)break;
     const v=h.age/life;
     const r=(trail.heavy?.133:.092)*(1-v*v)*(.74+.26*sin(v*PI));
     const a=.87*(1-v);
     p.copy(h.p).addScaledVector(front,.071);
     const i=point(p,0,-r,trim[id],a*.53);
     point(p,0,-.45*r,light[id],a);
     point(p,0,.33*r,ivory,a);
     point(p,0,r,light[id],a*.12);
     point(p,0,r*1.27,pale[id],a*.94);
     point(p,0,r*1.42,pale[id],0);
     if(prev>=0)for(const rail of [0,1,2,4])quad(i+rail,i+rail+1,prev+rail+1,prev+rail);
     prev=i
   }
 }
 function gather(f:Player,hand:V){
   if(f.move!=='charge'||f.u>=.65)return;
   const t=f.u/.65,id=f.side;
   const heat=smooth(0,.39,t)*smooth(1,.89,t);
   const spin=t*6.32*(id===0?1:-1);
   origin.copy(hand).addScaledVector(front,.085);
   glow(origin,.37,light[id],heat*.58);
   for(let j=0;j<2;j++){
     const r=.18+.13*(1-t)+.014*sin(j+20*t);
     arc(origin,r,r,.034,spin+j*PI,2.43,j===0?light[id]:white,.98*heat);
   }
   for(let j=0;j<7;j++){
     const v=(t*1.67+j*.381)%1,a=j*2.39+spin*.39;
     const r=.14+.36*(1-v);
     p.copy(origin).addScaledVector(right,cos(a)*r).addScaledVector(up,sin(a)*r);
     glint(p,.028+.033*v,a,pale[id],heat*sin(PI*v))
   }
   if(t>.64)glint(origin,.16,spin,ivory,heat*smooth(.64,.84,t))
 }
 // A foreshortened crystal guard. The centre bows towards the attacker,
 // with two offset rims and a faceted, mostly transparent interior.
 function shield(b:Burst,t:number,f:Player){
   const k=t*(2-t),r=(.31+.27*k)*(b.heavy?1.14:1);
   const a=smooth(.82,.15,t);
   if(a<=0)return;
   normal.set(sin(f.yaw),0,cos(f.yaw));
   side.set(normal.z,0,-normal.x);
   if(side.dot(right)<0)side.negate();
   side.addScaledVector(right,.53).normalize();
   p.copy(origin).addScaledVector(normal,-.105);
   const mid=point(p,0,0,ice,.13*a);
   let last=0;
   for(let j=0;j<=8;j++){
     const angle=TAU*j/8;
     const next=point(origin,cos(angle)*r,sin(angle)*r,j%2?blue:azure,a*.56,side,Y);
     if(j)tri(mid,last,next);
     last=next
   }
   arc(origin,r,r,.051,0,TAU,ice,a,side,Y,8);
   arc(origin,r*.84,r*.84,.025,0,TAU,white,.84*a,side,Y,8);
   for(let j=0;j<4;j++){
     const u=j*PI*.5+t*2;
     q.copy(origin).addScaledVector(side,cos(u)*r).addScaledVector(Y,sin(u)*r);
     glint(q,.071,u,white,a)
   }
 }
 // Outlined comic burst, concentric pressure wave, then individual motes.
 // Draw a complete first pose even when the simulation is stopped on contact.
 function impact(b:Burst,t:number,f:Player){
   const blocked=b.cue==='block',heavy=b.heavy;
   const power=(heavy?1.11:.8)*(blocked?.75:1);
   const color=blocked?azure:light[b.side],rim=blocked?blue:trim[b.side];
   const core=blocked?ice:ivory;
   // Move the ink slightly in front of the cheek and glove silhouettes.
   origin.set(b.x,b.y,b.z).addScaledVector(front,blocked?.21:.35);
   if(blocked)shield(b,t,f);
   const burst=smooth(.41,.069,t),halo=smooth(.65,.07,t);
   const size=power*(.31+.38*(1-(1-t)**4));
   if(halo>0){
     glow(origin,power*(.53+.31*t),color,.44*halo);
     arc(origin,size,size,.042*halo,.7,TAU,core,.77*halo);
     arc(origin,size*1.1,size*1.1,.022,2.4+t,2.05,color,.85*halo);
   }
   if(burst>0){
     const rays=heavy?12:9;
     for(let j=0;j<rays;j++){
       const a=TAU*(j+.22*noise(j+b.index)+.073)/rays;
       const u=cos(a),v=sin(a);
       const len=(.32+.25*noise(j+29+b.index))*power*(.82+.45*t);
       const w=.063*power*(.43+.5*burst);
       const l=point(origin,u*.104-v*w,v*.104+u*w,rim,burst);
       const r=point(origin,u*.104+v*w,v*.104-u*w,rim,burst);
       const tip=point(origin,u*len,v*len,color,burst);
       const hub=point(origin,0,0,white,burst);
       quad(hub,l,tip,r);
       quad(hub,point(origin,u*.1-v*w*.73,v*.1+u*w*.73,core,burst),
            point(origin,u*len*.79,v*len*.79,core,burst),
            point(origin,u*.1+v*w*.73,v*.1-u*w*.73,core,burst))
     }
     glow(origin,.23*power,white,burst);
     glint(origin,.24*power,-.34,white,burst)
   }
   for(let j=0;j<(heavy?18:11);j++){
     const k=b.index+j*4;
     const u=clamp(t*(1+noise(k+1)*.84)),fade=smooth(1,.24,u);
     if(!fade)continue;
     const a=j*2.4+noise(k)*.47,c=cos(a),s=sin(a);
     const r=power*(.22+(.36+.51*noise(k+2))*u*(2-u));
     p.copy(origin).addScaledVector(right,c*r).addScaledVector(up,s*r-.36*u*u);
     p.addScaledVector(front,.29*noise(k+3));
     if(j%3===0)glint(p,.056*power*(1+.58*sin(PI*u)),a+u*2,core,fade);
     else{
       const l=power*(.062+.083*noise(k+2))*fade,w=.028*power*fade;
       quad(point(p,-l*c,-l*s,rim,.11*fade),point(p,-w*s,w*c,color,fade),
            point(p,.48*l*c,.48*l*s,white,fade),point(p,w*s,-w*c,color,fade))
     }
   }
 }
 function celebrate(b:Burst,t:number){
   const base=groundAt(b.x,b.z);
   for(let j=0;j<72;j++){
     const k=b.index+j*8,age=b.age-.29*noise(k),sign=j%2?1:-1;
     if(age<0)continue;
     const u=Math.min(age,.64),fall=Math.max(0,age-.64);
     const h=.24+(5.8+3.26*noise(k+1))*u-6.1*u*u-fall*(1.01+noise(k+3));
     if(h<0)continue;
     const phase=age*6.7+j;
     const w=.028*cos(phase*1.66),s=.055;
     const x=b.x+sign*(.9+(.5-noise(k+2))*3.6*(1-Math.exp(-age*2)))+.14*sin(phase);
     p.set(x,base+h,b.z+(.5-noise(k+5))*2.41);
     const c=confetti[j%confetti.length],a=smooth(1,.78,t)*smooth(0,.22,h);
     const dx=cos(phase),dy=sin(phase);
     if(j%8===0)glint(p,s,phase,sun,a);
     else quad(point(p,w*dx+s*dy,w*dy-s*dx,c,a),point(p,-w*dx+s*dy,-w*dy-s*dx,c,a),
               point(p,-w*dx-s*dy,-w*dy+s*dx,c,a),point(p,w*dx-s*dy,w*dy+s*dx,c,a))
   }
 }
 function update(dt:number,players:Player[],gloves:V[],camera:T.PerspectiveCamera){
   open(camera);
   for(let j=events.length-1;j>=0;j--){
     const b=events[j];
     b.age=b.age<0?0:b.age+dt;
     if(b.age>=b.life){events.splice(j,1);continue}
     const t=b.age/b.life;
     if(b.cue==='foot'||b.cue==='land'||b.cue==='dodge')ground(b,t);
     if(b.cue==='dodge'||b.cue==='miss')wind(b,t,players[b.side]);
   }
   for(const f of players){
     swing(dt,f,gloves[f.side]);gather(f,gloves[f.side])
   }
   for(const b of events){
     const t=b.age/b.life;
     if(b.cue==='hit'||b.cue==='block')impact(b,t,players[b.side]);
     if(b.cue==='win')celebrate(b,t)
   }
   close()
 }
 return {root,emit,update,reset}
}
