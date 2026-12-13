import * as T from 'three';
import {clamp,col,PI,smooth,TAU,vec} from './shared';

type V=T.Vector3;
type Ward={x:number;z:number;r:number;age:number;left:number};
type Spell={id:number;x:number;z:number;vx:number;vz:number;age:number};
const {sin,cos}=Math;
const river={ink:col(0x10182c),indigo:col(0x163357),jade:col(0x038d8b),mint:col(0x63ffe4)};
const maple={ink:col(0x24102a),indigo:col(0x761635),jade:col(0xd61a3c),mint:col(0xff5250)};
const cloud=col(0xf0fffa),ivory=col(0xfff9cf),gold=col(0xffba39),sun=col(0xffe78a);
const X=vec(1,0,0),Z=vec(0,0,1);
const life={seal:.48,rim:.5,release:.24,break:.38,ink:.37,stone:.28,sweep:.21,cancel:.17};
type Flash={kind:keyof typeof life;p:V;yaw:number;age:number};
function paint(){
 return new T.MeshBasicMaterial({transparent:true,side:T.DoubleSide,vertexColors:true,
   depthWrite:false,forceSinglePass:true,toneMapped:false,fog:false})
}

// All of the flat enamel and gold inlay form one indexed mesh in unit space.
// The two fields share their curved seam. Each consists of an outer semicircle
// plus a half-size head at one pole and a matching cut-out at the other.
function makeSeal({ink,indigo,jade,mint}:typeof river){
 const points:number[]=[],colors:number[]=[],indices:number[]=[];
 function v(x:number,z:number,c:T.Color,a:number){
   points.push(x,0,z);colors.push(c.r,c.g,c.b,a);return points.length/3-1
 }
 function strip(j:number){
   indices.push(j-2,j-1,j,j,j-1,j+1)
 }
 function ring(r:number,s:number,c:T.Color,d:T.Color,a:number,b=a,
               start=0,arc=TAU,z=0,n=128){
   for(let j=0;j<=n;j++){
     const t=start+arc*j/n,x=cos(t),y=sin(t);
     const base=v(x*r,z+y*r,c,a);
     v(x*s,z+y*s,d,b);
     if(j)strip(base)
   }
 }
 const R=.645,H=R*.5;
 const light=new T.Color(),dark=new T.Color();
 for(let j=0;j<=160;j++){
   const t=PI*j/160,z=-R*cos(t),w=R*sin(t);
   const cut=(z<0?1:-1)*Math.sqrt(Math.max(0,H*H-(Math.abs(z)-H)**2));
   const k=(z+R)/(2*R);
   light.copy(cloud).lerp(mint,.5*k);
   dark.copy(indigo).lerp(ink,.3+.7*k);
   const start=v(-w,z,light,.74);
   v(cut,z,light,.85);
   v(cut,z,dark,.84);
   v(w,z,dark,.79);
   if(j)for(const p of [start,start+2])indices.push(p-4,p-3,p,p,p-3,p+1)
 }
 for(const sign of [-1,1]){
   const y=sign*H;
   ring(H-.004,H+.004,sun,ivory,.74,.92,sign<0?-PI/2:PI/2,PI,y,68);
   ring(0,.109,sign<0?ink:cloud,sign<0?indigo:cloud,.99,.96,0,TAU,y,36);
   ring(.108,.118,ivory,gold,.99,.98,0,TAU,y,36)
 }
 ring(R,.99,ink,jade,.85,.82);
 ring(.68,.918,ink,indigo,.72,.69);
 ring(R-.006,.661,sun,gold,.95);
 ring(.67,.675,ivory,sun,.87);
 ring(.917,.932,gold,sun,.98);
 ring(.932,.985,mint,mint,.12,.68);
 ring(.983,1.002,ivory,sun,1);
 ring(1.002,1.08,jade,mint,.42,0);
 // Eight trigrams. Moving from the inner line outward, each opposing
 // pair is complementary. Gold lozenges separate neighbouring sectors.
 const glyphs=[7,3,5,1,0,4,2,6];
 for(let j=0;j<8;j++){
   const a=j*PI/4-PI/2;
   const mark=(x:number,z:number,c:T.Color,b=a)=>v(cos(b)*z-sin(b)*x,sin(b)*z+cos(b)*x,c,1);
   for(let k=0;k<3;k++){
     const r=.737+.061*k;
     const bar=(l:number,h:number)=>{
       const start=mark(l,r-.017,gold);
       mark(h,r-.017,sun);mark(l,r+.017,sun);mark(h,r+.017,ivory);
       strip(start+2)
     };
     if(glyphs[j]&(1<<k))bar(-.158,.158);
     else{bar(-.158,-.031);bar(.031,.158)}
   }
   const b=a+PI/8;
   const pt=mark(0,.7,gold,b);
   mark(-.032,.803,ivory,b);mark(.032,.803,ivory,b);mark(0,.899,gold,b);
   strip(pt+2);
   for(let k=-3;k<=3;k++){
     ring(.952,k?.975:.985,sun,ivory,.9,1,a+k*.097-.006,.012,0,1)
   }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(points,3));
 g.setAttribute('color',new T.Float32BufferAttribute(colors,4));g.setIndex(indices);
 const disk=new T.Mesh(g,paint());disk.name='太极 · 阴阳八卦';
 disk.renderOrder=2;disk.visible=false;
 return disk
}

export function makePandaGlow(scene:T.Scene,rival=false){
 const palette=rival?maple:river,{ink,indigo,jade,mint}=palette;
 const seal=makeSeal(palette),geometry=new T.BufferGeometry(),cap=16384;
 const pos=new T.BufferAttribute(new Float32Array(3*cap),3).setUsage(T.DynamicDrawUsage);
 const rgba=new T.BufferAttribute(new Float32Array(4*cap),4).setUsage(T.DynamicDrawUsage);
 const indices=new T.BufferAttribute(new Uint16Array(6*cap),1).setUsage(T.DynamicDrawUsage);
 geometry.setAttribute('position',pos);geometry.setAttribute('color',rgba);geometry.setIndex(indices);
 const fx=new T.Mesh(geometry,paint());
 fx.name='太极 · 护阵与金墨';fx.renderOrder=6;fx.visible=false;fx.frustumCulled=false;
 scene.add(seal,fx);
 const flashes:Flash[]=Array.from({length:16},()=>({kind:'ink',p:vec(),yaw:0,age:10}));
 const tails=Array.from({length:8},()=>({p:vec(),way:vec(),opacity:0,len:0,age:0}));
 const right=vec(),up=vec(),front=vec(),q=vec(),base=vec(),across=vec(),center=vec();
 let v=0,i=0,next=0,now=0;
 function vertex(p:V,x:number,y:number,c:T.Color,a:number,u=right,w=up){
   if(v>=cap)return -1;
   pos.setXYZ(v,p.x+x*u.x+y*w.x,p.y+x*u.y+y*w.y,p.z+x*u.z+y*w.z);
   rgba.setXYZW(v,c.r,c.g,c.b,clamp(a));return v++
 }
 function tri(a:number,b:number,c:number){
   if(a<0||b<0||c<0||i+3>indices.count)return;
   indices.array[i++]=a;indices.array[i++]=b;indices.array[i++]=c
 }
 function strip(a:number,n:number){
   if(a<n||a+n>cap)return;
   for(let k=a;k<a+n-1;k++){
     tri(k-n,k-n+1,k);tri(k,k-n+1,k+1)
   }
 }
 function glow(p:V,r:number,c:T.Color,a:number,angle?:number,flat=false){
   const star=angle!==undefined,n=star?8:16;
   if(a<=.001||v+n+2>cap)return;
   const mid=vertex(p,0,0,star?ivory:c,a);
   for(let j=0;j<=n;j++){
     const t=TAU*j/n+(angle??0),d=star&&j%2?r*.21:r;
     const at=vertex(p,d*cos(t),d*sin(t),c,star?a:0,flat?X:right,flat?Z:up);
     if(j)tri(mid,at-1,at)
   }
 }
 function crescent(p:V,r:number,width:number,angle:number,sweep:number,c:T.Color,a:number,flat=false){
   const u=flat?X:right,w=flat?Z:up;
   for(let j=0;j<=32;j++){
     const t=j/32,b=angle+sweep*t,x=cos(b),y=sin(b),s=width*sin(PI*t);
     const start=vertex(p,x*(r-s),y*(r-s),c,0,u,w);
     vertex(p,x*(r-.25*s),y*(r-.25*s),c,a,u,w);
     vertex(p,x*r,y*r,ivory,a,u,w);
     if(j)strip(start,3)
   }
 }
 function wardLight(w:Ward){
   const t=w.age,R=w.r;
   const fade=(.28+.72*smooth(0,.17,t))*smooth(0,.32,w.left);
   seal.position.set(w.x,.028,w.z);seal.scale.setScalar(R);
   seal.rotation.y=.46+.32*t;seal.material.opacity=fade;
   center.set(w.x,.04,w.z);
   // A narrow curtain stays at the true boundary for the entire spell.
   // A taller wave travels up the curtain as the seal opens.
   const pulse=sin(PI*smooth(0,.56,t)),h=.19+.84*pulse;
   for(let j=0;j<=96;j++){
     const b=TAU*j/96,f=.5+.5*cos(6*b-4*t),ray=1+.22*sin(8*b+3*t);
     q.set(w.x+R*cos(b),.035,w.z+R*sin(b));
     const k=vertex(q,0,0,mint,fade*(.77+.22*f));
     q.y+=.19*h;vertex(q,0,0,mint,fade*(.31+.16*f));
     q.y=.035+h*ray;vertex(q,0,0,mint,0);
     if(j)strip(k,3)
   }
   for(let j=0;j<4;j++){
     const angle=t*1.04+j*PI/2;
     crescent(center,R*1.005,.19,angle-1.28,1.28,mint,.94*fade,true);
     q.copy(center).addScaledVector(X,R*cos(angle)).addScaledVector(Z,R*sin(angle));
     q.y=.071;
     glow(q,.22,gold,.64*fade);glow(q,.095,sun,fade,angle*.78)
   }
   for(let j=0;j<24;j++){
     const a=j*2.4+t*.19,s=(j*.618+t*.81)%1;
     q.set(w.x+R*cos(a),.04+s*(.49+.18*sin(5*j)+pulse*.8),w.z+R*sin(a));
     glow(q,.043+.018*cos(7*j),j%3?ivory:mint,fade*sin(PI*s),t+.6*j)
   }
 }
 function ripple(hit:Flash,t:number,w:Ward){
   const angle=Math.atan2(hit.p.z-w.z,hit.p.x-w.x),fade=(1-t)**1.4;
   const at=(d:number,y:number)=>q.set(w.x+w.r*cos(angle+d/w.r),y,w.z+w.r*sin(angle+d/w.r));
   for(let j=0;j<=40;j++){
     const s=j/20-1,f=fade*(1-s*s),h=.95+.72*(1-s*s);
     const k=vertex(at(s*1.32,.04),0,0,ivory,f*.91);
     vertex(at(s*1.32,.54),0,0,mint,.51*f);
     vertex(at(s*1.32,h),0,0,jade,0);
     if(j)strip(k,3)
   }
   for(let k=0;k<2;k++){
     const r=.13+(.94-.31*k)*Math.sqrt(t);
     for(let j=0;j<=44;j++){
       const b=TAU*j/44,x=cos(b),y=sin(b),a=fade*smooth(0,.22,.62+y*r);
       const l=vertex(at(x*r,.62+y*r),0,0,k?mint:ivory,a);
       vertex(at(x*(r-.075),.62+y*(r-.075)),0,0,k?jade:gold,0);
       if(j)strip(l,2)
     }
   }
   glow(at(0,.59),.34*fade,ivory,fade,t)
 }
 function trail(s:typeof tails[number]){
   across.crossVectors(s.way,front).normalize();
   q.set(s.p.x,.054,s.p.z);glow(q,.43,ink,.5*s.opacity,undefined,true);
   for(const side of [-1,1]){
     for(let j=0;j<=20;j++){
       const t=j/20,a=s.opacity*(1-t*t),d=side*(.21+.068*cos(7*t+13*s.age))*(1-.63*t);
       const r=side*.095*(1-t)*(.87+.22*sin(17*t+side));
       q.copy(s.p).addScaledVector(s.way,-t*s.len).addScaledVector(across,d);
       const k=vertex(q,-r*1.8,0,jade,0,across);
       vertex(q,-r*.45,0,ink,.91*a,across);
       vertex(q,r*.57,0,ink,.91*a,across);
       vertex(q,r*.75,0,gold,.98*a,across);
       vertex(q,r,0,ivory,.98*a,across);
       vertex(q,r*1.55,0,sun,0,across);
       if(j)strip(k,6)
     }
   }
   for(let j=0;j<12;j++){
     const t=(.618*j+s.age*3)%1;
     q.copy(s.p).addScaledVector(s.way,-t*s.len).addScaledVector(across,.3*sin(6.7*j+t));
     glow(q,.052+.021*cos(j),j%2?ink:sun,s.opacity*(1-t),j%2?undefined:j+t)
   }
 }
 function scatter(b:Flash,t:number){
   const fracture=b.kind==='break',launch=b.kind==='release',solid=b.kind==='stone';
   const fade=smooth(1,.13,t),k=t*(2-t),reach=launch?.54:solid?.65:.92;
   base.copy(b.p).addScaledVector(front,.19);
   if(!fracture){
     glow(base,.74*(1-t),gold,.52*fade);
     for(const side of [0,PI])crescent(base,.26+k*reach,.13*(1-t),b.yaw+side+2*t,2.77,
       side?gold:mint,.94*fade)
   }
   for(let j=0;j<(launch?10:21);j++){
     const a=j*2.4+b.yaw,r=reach*(.71+.28*sin(7*j)),size=(.07+.034*sin(17*j))*fade;
     const x=r*cos(a),y=r*sin(a),d=fracture?.48+.52*t:k;
     const drop=fracture?.89*t*t:.39*t*t;
     q.copy(base).addScaledVector(right,x*d).addScaledVector(up,y*d-drop);
     if(q.y<.03)continue;
     if(j%3===0){
       glow(q,.145*fade,gold,.44*fade);glow(q,size*1.28,sun,fade,a+t*2);continue
     }
     // Taper the flecks into calligraphic splinters with round beads at the ends.
     const c=j%4?ink:jade;
     const h=vertex(q,-size*y,size*x,c,fade);
     vertex(q,size*y,-size*x,c,fade);
     tri(h,h+1,vertex(q,-x*.32*fade,-y*.32*fade+.26*drop,c,0));
     glow(q,size*1.54,c,fade)
   }
 }
 function brush(b:Flash,t:number){
   if(b.kind==='cancel'){
     // Unfinished strokes gather back towards the nib, unlike the shards
     // that fly out when an incoming hit interrupts the same pose.
     for(let j=0;j<13;j++){
       const a=j*2.4+t,r=(.59+.09*sin(j*9))*(1-t);
       q.copy(b.p).addScaledVector(right,r*cos(a)).addScaledVector(up,r*sin(a)-.34*t);
       glow(q,.105*(1-t),j%3?ink:mint,1-t)
     }
     return
   }
   const hand=sin(b.yaw)<-.455?-1:1,fade=1-t*t;
   const axis=PI*.5-b.yaw,start=axis+hand*(1.12-1.6*t),swing=-hand*(1.5+.56*sin(t*PI));
   const r=1.61+.15*t;
   crescent(b.p,r,.31,start,swing,ink,.96*fade,true);
   crescent(b.p,r+.035,.103,start+.09*hand,swing*.96,mint,.95*fade,true);
   crescent(b.p,r-.25,.075,start-.17*hand,swing*.83,gold,.75*fade,true);
   for(let j=0;j<10;j++){
     const a=axis+hand*sin(j*2.4),l=r+(.07+.61*t)*(.68+.32*cos(j*2));
     q.set(b.p.x+l*cos(a),b.p.y+sin(j*3.5)*t*.62,b.p.z+l*sin(a));
     glow(q,.092*fade,j%3?ink:sun,fade,j%3?undefined:j+t)
   }
 }
 function reset(){
   seal.visible=fx.visible=false;geometry.setDrawRange(0,0);now=next=0;
   for(const b of flashes)b.age=10;
   for(const s of tails)s.opacity=0
 }
 function emit(kind:string,x:number,y:number,z:number,yaw:number){
   if(!Object.prototype.hasOwnProperty.call(life,kind))return;
   if(kind==='rim'&&flashes.some(b=>b.kind==='rim'&&b.age<.15&&Math.hypot(x-b.p.x,z-b.p.z)<.64))return;
   const b=flashes[next];next=(next+1)%flashes.length;
   b.kind=kind as Flash['kind'];b.age=-1;b.p.set(x,y,z);b.yaw=yaw
 }
 function update(dt:number,ward:Ward|null,spells:readonly Spell[],tip:V|null,camera:T.Camera){
   now+=dt;v=i=0;
   right.copy(X).applyQuaternion(camera.quaternion);front.copy(Z).applyQuaternion(camera.quaternion);
   up.crossVectors(front,right);
   seal.visible=!!ward;
   if(ward)wardLight(ward);
   for(const s of tails)s.opacity=Math.max(0,s.opacity-dt/.12);
   for(const p of spells){
     const s=tails[Math.abs(p.id%tails.length)];
     s.p.set(p.x,1.16,p.z);s.way.set(p.vx,0,p.vz);
     s.len=Math.min(1.67,.04+p.age*s.way.length());
     s.way.normalize();s.opacity=1;s.age=p.age
   }
   for(const s of tails)if(s.opacity>0)trail(s);
   for(const b of flashes){
     const end=life[b.kind];if(b.age>=end)continue;
     b.age=b.age<0?0:b.age+dt;
     const t=b.age/end;
     if(t>=1)continue;
     if(b.kind==='seal'){
       if(ward)for(const side of [0,PI]){
         crescent(center,ward.r*(.28+1.01*t*(2-t)),.32,side-3.74*t,2.96,side?mint:gold,1-t,true)
       }
   }else if(b.kind==='rim'){if(ward)ripple(b,t,ward)}
   else if(b.kind==='cancel'||b.kind==='sweep')brush(b,t)
     else scatter(b,t)
   }
   if(tip){
     glow(tip,.2,gold,.83);glow(tip,.091+.017*sin(now*24),ivory,.99,now*1.3);
     for(let j=0;j<6;j++){
       const a=j*2.4+now*3,t=(j*.618+now*2.6)%1;
       q.copy(tip).addScaledVector(right,.16*t*cos(a)).addScaledVector(up,t*(.12*sin(a)+.11));
       glow(q,.047,j%2?ink:sun,1-t,j%2?undefined:a)
     }
   }
   geometry.setDrawRange(0,i);fx.visible=i>0;
   if(i){
     pos.clearUpdateRanges();pos.addUpdateRange(0,3*v);pos.needsUpdate=true;
     rgba.clearUpdateRanges();rgba.addUpdateRange(0,4*v);rgba.needsUpdate=true;
     indices.clearUpdateRanges();indices.addUpdateRange(0,i);indices.needsUpdate=true
   }
 }
 return {reset,emit,update}
}
