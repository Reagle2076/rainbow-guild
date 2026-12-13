import * as T from 'three';
import {PI,TAU,clamp,col,mix,smooth,vec} from './shared';
import {quakeArea,type Merc,type MercBattle,type MercEvent} from './mercTypes';

const {sin,cos,sqrt}=Math;
type V=T.Vector3;
type C=T.Color;
const X=vec(1,0,0),Y=vec(0,1,0),Z=vec(0,0,1);
const white=col(0xffffee),yellow=col(0xffed94),gold=col(0xffb93c),ink=col(0x342538);
const sides=[-1,1];
const reach=quakeArea.length,halfWidth=quakeArea.width/2;
const palettes=[
  {bolt:col(0x2965d0),volt:col(0x59efff),spell:col(0xf19d30),earth:col(0x95432b),
   petal:col(0xff95ac),herb:col(0x27db95),leaf:col(0xa6ff59),shade:col(0x035752)},
  {bolt:col(0x911536),volt:col(0xff495d),spell:col(0xf44153),earth:col(0x4c2938),
   petal:col(0xf14274),herb:col(0xff7c9f),leaf:col(0xe697ff),shade:col(0x582379)}
];
const life={heal:.72,shield:.34,absorb:.31,bell:.49,grab:.73,quake:.54,
  chain:.28,shock:.22,slash:.22,hide:.5,drum:.3};
type Cue=keyof typeof life;
type Burst={kind:Cue;side:number;at:V;from:V;yaw:number;age:number;id:number;step:number;victim?:number};

// One depth-tested draw for both guilds. All animation uses the match clock,
// so pausing, slowing down and reviewing a crowded formation stay in sync.
export function makeMercMagic(scene:T.Scene){
  const geometry=new T.BufferGeometry(),capacity=49152;
  const pos=new T.BufferAttribute(new Float32Array(3*capacity),3).setUsage(T.DynamicDrawUsage);
  const rgba=new T.BufferAttribute(new Float32Array(4*capacity),4).setUsage(T.DynamicDrawUsage);
  const index=new T.BufferAttribute(new Uint16Array(6*capacity),1).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position',pos);geometry.setAttribute('color',rgba);geometry.setIndex(index);
  const fx=new T.Mesh(geometry,new T.MeshBasicMaterial({transparent:true,side:T.DoubleSide,
    vertexColors:true,depthWrite:false,forceSinglePass:true,toneMapped:false,fog:false}));
  fx.visible=false;fx.frustumCulled=false;fx.renderOrder=7;fx.name='彩虹团 · 法术与连击';scene.add(fx);
  const bursts:Burst[]=Array.from({length:72},()=>({kind:'bell',age:2,side:0,at:vec(),from:vec(),yaw:0,id:-1,step:0}));
  const right=vec(),up=vec(),front=vec(),across=vec(),dir=vec(),axis=vec(),a=vec(),b=vec(),q=vec(),r=vec();
  const tint=col(0);
  let v=0,i=0,next=0,now=0;
  function vertex(p:V,c:C,opacity:number,x=0,y=0,u=right,w=up){
    if(v>=capacity)return -1;
    pos.setXYZ(v,p.x+x*u.x+y*w.x,p.y+x*u.y+y*w.y,p.z+x*u.z+y*w.z);
    rgba.setXYZW(v,c.r,c.g,c.b,clamp(opacity));return v++
  }
  function tri(j:number,k:number,l:number){
    if(j<0||k<0||l<0||j>=v||k>=v||l>=v||i+3>index.count)return;
    const ids=index.array;ids[i++]=j;ids[i++]=k;ids[i++]=l
  }
  function bridge(j:number,n:number){
    if(j<n||j+n>v)return;
    for(let k=j;k<j+n-1;k++){
      tri(k-n,k,k-n+1);tri(k-n+1,k,k+1)
    }
  }
  function glow(p:V,size:number,c:C,f:number,star?:number,u=right,w=up){
    if(size<.002||f<.002)return;
    const sharp=star!==undefined,n=sharp?8:12;
    const mid=vertex(p,sharp?white:c,f);
    for(let j=0;j<=n;j++){
      const t=TAU*j/n+(star??0),d=size*(sharp&&j%2?.2:1);
      const k=vertex(p,c,sharp?f:0,d*cos(t),d*sin(t),u,w);
      if(j)tri(mid,k-1,k)
    }
  }
  // An enamel edge with a luminous core. Partial circles taper into points.
  function arc(p:V,radius:number,width:number,c:C,f:number,start=0,span=TAU,u=X,w=Z){
    if(f<.005||width<.001||radius<=0)return;
    const n=Math.abs(span)>5?40:23,full=span===TAU;
    for(let j=0;j<=n;j++){
      const t=j/n,h=start+span*t,x=cos(h),y=sin(h);
      const d=width*(full?1:sin(PI*t));
      const k=vertex(p,c,0,x*(radius-d),y*(radius-d),u,w);
      vertex(p,c,f*.95,x*(radius-d*.39),y*(radius-d*.39),u,w);
      vertex(p,white,f,x*(radius-d*.12),y*(radius-d*.12),u,w);
      vertex(p,c,0,x*(radius+d*.16),y*(radius+d*.16),u,w);
      if(j)bridge(k,4)
    }
  }
  // Straight strokes in a local plane. Used for the quake warning,
  // potion glyphs and small drum markings.
  function line(o:V,x:number,y:number,tx:number,ty:number,width:number,c:C,f:number,u=right,w=up){
    const dx=tx-x,dy=ty-y,inv=width/(Math.hypot(dx,dy)||1);
    const nx=-dy*inv,ny=dx*inv;
    vertex(o,c,f,x+nx,y+ny,u,w);vertex(o,c,f,x-nx,y-ny,u,w);
    const k=vertex(o,c,f,tx+nx,ty+ny,u,w);vertex(o,c,f,tx-nx,ty-ny,u,w);bridge(k,2)
  }
  function flecks(p:V,reach:number,t:number,c:C,n:number){
    const f=smooth(1,.16,t),x=t*(2-t);
    for(let j=0;j<n;j++){
      const h=j*2.4+.84,radius=reach*(.32+x*.78)*(.76+.23*sin(9*j));
      q.copy(p).addScaledVector(right,cos(h)*radius).addScaledVector(up,sin(h)*radius+.14-.38*t*t);
      if(q.y>.04)glow(q,f*(.076+.037*sin(5*j)),j%3?c:white,f,h+t*2)
    }
  }

  // The zig-zag uses a stationary seed for each leg, not the global PRNG.
  // Advancing its phase only changes the interior knots, never the contacts.
  function bolt(start:V,end:V,side:number,width:number,f:number,seed:number){
    const {bolt:edge,volt}=palettes[side];
    axis.subVectors(end,start);
    const len=axis.length();if(len<.002)return;
    across.crossVectors(axis,front).normalize();
    const n=Math.min(17,3+Math.floor(len*3.3)),phase=Math.floor(now*19)+seed;
    for(let j=0;j<=n;j++){
      const t=(j+(j&&j<n?.26*sin(j*13.8+seed):0))/n,bend=sin(PI*t);
      const z=sin(j*27.3+phase*13.7)*.51+(j%2?1:-1)*(.47+.23*cos(j*4+phase));
      q.copy(start).lerp(end,t).addScaledVector(across,z*Math.min(.23,len*.17)*bend);
      const d=width*(.32+.51*sqrt(bend)-.16*cos(j*5));
      const k=vertex(q,edge,0,-2.1*d,0,across);
      vertex(q,edge,f*.94,-d,0,across);vertex(q,volt,f,-.61*d,0,across);
      vertex(q,white,f,-.24*d,0,across);vertex(q,white,f,.24*d,0,across);
      vertex(q,volt,f,.61*d,0,across);vertex(q,edge,f*.94,d,0,across);
      vertex(q,edge,0,2.1*d,0,across);if(j)bridge(k,8)
    }
    // Forks fan out from a real knot, tapering to pinpoints. Keep the
    // initial and final contacts unambiguous in a cluster of targets.
    const first=v-8*(n+1);
    if(len>1.3)for(const branch of sides){
      const j=Math.floor(n*(branch>0?.29:.67));
      const sample=first+8*j+3;
      if(sample<0||v>=capacity)break;
      q.fromBufferAttribute(pos,sample);
      const f1=clamp(f*.86);
      glow(q,width*1.35,volt,f1,now*8+j);
      for(let k=0;k<4;k++){
        if(k)q.addScaledVector(axis,.047+.019*sin(k*8+phase)).addScaledVector(across,
          branch*(k===2?-.044:.156+.046*sin(k+phase)));
        const d=width*(3-k)*.15;
        const l=vertex(q,edge,.57*f1,-d,0,across);
        vertex(q,white,f1,0,0,across);vertex(q,volt,.85*f1,d,0,across);
        if(k)bridge(l,3)
      }
    }
  }
  function projectiles(p:Merc){
    const {volt,bolt:edge}=palettes[p.side];
    for(const shot of p.shots){
      const size=shot.chain?1.48:1;
      a.set(shot.x,.95,shot.z);
      dir.set(shot.vx,0,shot.vz).normalize();
      b.copy(a).addScaledVector(dir,-Math.min(1.05*size,.21+shot.age*9));
      bolt(b,a,p.side,.069*size,1,shot.id);
      q.set(a.x,.054,a.z);glow(q,.43*size,edge,.38,undefined,X,Z);
      glow(a,.39*size,volt,.85);glow(a,.22*size,edge,1);
      glow(a,.13*size,white,1,now*6);
      arc(a,.19*size,.092*size,volt,1,now*15,4.87,right,up)
    }
  }
  function drum(p:Merc){
    const d=p.drum!;const {volt,bolt:edge}=palettes[p.side];
    const age=Math.max(0,3-d.left),f=smooth(0,.19,d.left);
    const rolling=age<.20,travel=1-(1-clamp(age/.20))**2;
    const rise=rolling?sin(PI*travel):sin(PI*smooth(.2,.35,age))*.38;
    a.set(d.x,.06,d.z);
    if(rolling){
      for(const cue of bursts){
        if(cue.kind!=='drum'||cue.id!==p.id||cue.age>.22)continue;
        a.x=mix(cue.from.x,d.x,travel);a.z=mix(cue.from.z,d.z,travel);
        break
      }
    }
    glow(a,.6,ink,.56*f,undefined,X,Z);
    arc(a,.47+.036*sin(now*7),.12,volt,f);
    a.y+=.15*rise;
    // Raised barrel, metal caps and diagonal cords on the near side.
    const bottom=.05,top=.51+.08*rise;
    for(let j=0;j<=12;j++){
      const u=(j/12-.5)*PI,dx=sin(u),dz=cos(u);
      const k=vertex(a,gold,f,dx*.32,dz*.32,X,Z);
      const shade=.53+.47*cos(u+.51);
      q.copy(a);q.y+=bottom;
      vertex(q,tint.copy(yellow).multiplyScalar(shade),f,dx*.34,dz*.34,X,Z);
      tint.copy(edge).multiplyScalar(shade);q.y+=.01;
      vertex(q,tint,f,dx*.33,dz*.33,X,Z);
      q.y=a.y+top*.48;vertex(q,tint,f,dx*.385,dz*.385,X,Z);
      q.y=a.y+top-.06;vertex(q,tint,f,dx*.34,dz*.34,X,Z);
      vertex(q,tint.copy(gold).multiplyScalar(shade),f,dx*.35,dz*.35,X,Z);
      q.y=a.y+top;vertex(q,tint.copy(yellow).multiplyScalar(shade),f,dx*.35,dz*.35,X,Z);
      if(j)bridge(k,7)
    }
    for(let j=-2;j<2;j++){
      const t=j*PI/5,h=(j+1)*PI/5;
      q.copy(a);q.y+=bottom;q.z+=.36*cos(t);
      r.copy(a);r.y+=top-.06;r.z+=.36*cos(h);
      if(j%2){q.y=a.y+top-.06;r.y=a.y+bottom}
      vertex(q,yellow,f,.36*sin(t)-.016,0,X,Y);vertex(q,yellow,f,.36*sin(t)+.016,0,X,Y);
      const k=vertex(r,yellow,f,.36*sin(h)-.016,0,X,Y);vertex(r,yellow,f,.36*sin(h)+.016,0,X,Y);
      bridge(k,2)
    }
    a.y+=top;
    const mid=vertex(a,white,f);
    for(let j=0;j<=20;j++){
      const t=j*TAU/20,k=vertex(a,yellow,f,.35*sin(t),.35*cos(t),X,Z);
      if(j)tri(mid,k-1,k)
    }
    arc(a,.33,.06,edge,f);
    a.y+=.21+.047*sin(now*5);glow(a,.38,volt,f*.72);glow(a,.146,volt,f,now*2);
    b.copy(a).addScaledVector(Y,-.21);
    bolt(a,b,p.side,.033,f,p.id)
  }

  function plus(p:V,size:number,c:C,f:number){
    glow(p,.32,c,.5*f);
    const arm=size*.79;
    line(p,-size,0,size,0,size*.38,c,f);line(p,0,-size,0,size,size*.38,c,f);
    line(p,-arm,0,arm,0,size*.22,white,f);line(p,0,-arm,0,arm,size*.22,white,f)
  }
  // Thread follows the patient until the cast completes. An interrupted
  // cast leaves no recovery pulse or floating plus mark behind.
  function dressing(p:Merc,target:Merc){
    const c=palettes[p.side].herb,t=p.skillU;
    a.set(p.x,.92,p.z);b.set(target.x,1.08,target.z);
    const self=p===target;
    across.subVectors(b,a).cross(front).normalize();
    if(self)across.copy(right);
    for(let j=0;j<=18;j++){
      const u=t*j/18,f=sin(PI*j/23);
      if(self){
        const h=7*u;
        q.set(p.x+.68*sin(h),.15+1.47*u,p.z+.68*cos(h))
      }else q.copy(a).lerp(b,u).addScaledVector(Y,.72*sin(PI*u));
      const k=vertex(q,c,0,-.077*f,0,across);
      vertex(q,c,.82*f,-.035*f,0,across);
      vertex(q,white,f,.009*f,0,across);
      vertex(q,c,0,.082*f,0,across);
      if(j)bridge(k,4)
    }
    glow(q,.26,c,1);glow(q,.125,white,1,now*6);
    a.set(target.x,.064,target.z);
    arc(a,.76,.16,c,.7,now*2,TAU*t)
  }
  function heal(fx:Burst,t:number){
    const c=palettes[fx.side].herb,f=smooth(1,.4,t),ease=t*(2-t);
    a.set(fx.at.x,.07,fx.at.z);
    glow(a,.99,c,.53*f,undefined,X,Z);
    for(let j=0;j<2;j++){
      q.copy(a).addScaledVector(Y,(.36+j*.22)*ease);
      arc(q,.61+.34*ease,.18,c,.81*f,j*PI+ease*3,3.07)
    }
    for(let j=0;j<9;j++){
      const phase=j*2.39+ease,d=.67+.17*sin(8*j);
      q.set(a.x+d*sin(phase),.32+(1.46+.47*sin(5*j))*ease,a.z+d*cos(phase));
      if(j%3===0)plus(q,.138+.025*sin(j),c,f);
      else glow(q,.083,c,f,phase)
    }
    q.copy(a).addScaledVector(right,.63).addScaledVector(Y,.68+1.13*ease).addScaledVector(front,.49);
    plus(q,.218,c,f)
  }
  function shield(p:Merc){
    const c=palettes[p.side].petal,f=smooth(0,.14,p.shield),h=now*4;
    a.set(p.x,.99,p.z);
    // Two bands cross and knot at the front. The centre stays clear so
    // ability poses and the protected character's expression remain visible.
    arc(a,1.09,.16,c,.7*f,0,TAU,right,up);
    for(const side of sides){
      dir.set(.12*side,.36*side,1).normalize();
      for(let j=0;j<=32;j++){
        const angle=PI*j/32,dx=.81*cos(angle),dy=.81*sin(angle),knot=sin(2*angle)*.27;
        q.copy(a).addScaledVector(X,dx).addScaledVector(dir,dy).addScaledVector(Y,side*knot);
        const k=vertex(q,c,0,0,-.09);
        vertex(q,c,.67*f,0,-.048);vertex(q,white,.77*f,0,-.006);vertex(q,c,0,0,.058);
        if(j)bridge(k,4)
      }
    }
    q.copy(a).addScaledVector(Z,.84);
    glow(q,.26,c,.83*f);glow(q,.145+.033*sin(h),yellow,f,.74)
  }
  function guard(p:Merc){
    // The animation finishes after a block. Remove the pane as soon as the
    // first hit uses it, so it never promises to stop another projectile.
    for(const cue of bursts)if(cue.kind==='absorb'&&cue.id===p.id&&cue.age<.57)return;
    const c=palettes[p.side].spell,f=smooth(0,.26,p.skillU)*smooth(1,.76,p.skillU);
    dir.set(sin(p.aim),0,cos(p.aim));
    across.set(dir.z,0,-dir.x);
    a.set(p.x,.88,p.z).addScaledVector(dir,.72);
    const mid=vertex(a,c,.065*f);
    for(let j=0;j<=6;j++){
      const t=TAU*j/6,d=.89*sin(t),h=.89*cos(t);
      const k=vertex(a,c,.29*f,.9*d,.9*h,across,Y);
      vertex(a,white,.94*f,.93*d,.93*h,across,Y);
      vertex(a,c,.94*f,d,h,across,Y);
      if(j){tri(mid,k-3,k);bridge(k,3)}
    }
    arc(a,.66,.099,c,.87*f,p.skillU*4,4.84,across,Y)
  }
  function bell(fx:Burst,t:number){
    const c=palettes[fx.side].spell;
    for(let j=0;j<3;j++){
      const u=(t-.115*j)/.77;if(u<0||u>=1)continue;
      const r=.39+1.51*(1-(1-u)**2),f=smooth(1,.41,u);
      a.set(fx.at.x,.18+j*.24,fx.at.z);
      arc(a,r,.18,j===1?yellow:c,f);
      if(j)continue;
      for(let n=0;n<12;n++){
        const h=n*PI/6+.19;
        q.set(a.x+cos(h)*r,.27+.31*u,a.z+sin(h)*r);
        glow(q,.096*f,yellow,f,h)
      }
    }
  }

  function warning(p:Merc){
    const {spell:c,earth}=palettes[p.side],t=clamp(p.skillU*2),f=.61+.37*t;
    a.set(p.x,.08,p.z);
    dir.set(sin(p.aim),0,cos(p.aim));across.set(dir.z,0,-dir.x);
    // Sample visibility from the caster rather than projecting the hazard
    // through cover. The outer stroke sits inside all four hit-test edges.
    for(let row=0;row<=20;row++){
      const z=reach*row/20;
      const k=v;
      for(let col=0;col<=16;col++){
        const x=halfWidth*(col/8-1);
        q.copy(a).addScaledVector(dir,z).addScaledVector(across,x);
        const lit=!p.arena.obstruct(p,q);
        const wave=smooth(.19,0,Math.abs(row/20-t));
        vertex(q,lit?c:ink,lit?f*(.25+.28*wave):.09)
      }
      if(row)bridge(k,17)
    }
    for(const z of [.035,reach-.035]){
      line(a,-halfWidth,z,halfWidth,z,.035,earth,f,across,dir);
      line(a,-halfWidth,z,halfWidth,z,.018,c,f,across,dir)
    }
    for(const d of sides){
      const x=d*(halfWidth-.035);
      line(a,x,0,x,reach,.035,earth,f,across,dir);
      line(a,x,0,x,reach,.019,c,f,across,dir);
      line(a,x,reach-.39,x,reach,.035,yellow,f,across,dir);
      line(a,x-.38*d,reach-.035,d*halfWidth,reach-.035,.035,yellow,f,across,dir);
      for(let j=0;j<4;j++){
        const z=reach*(j+.8+.16*t)/4;
        if(!p.arena.obstruct(p,q.copy(a).addScaledVector(dir,z)))
          line(a,d*.48,z-.35,0,z-.04,.042,yellow,f,across,dir);
        line(a,x-.24*d,z-.5,x,z-.5,.025,c,f,across,dir)
      }
    }
  }
  function shard(o:V,size:number,h:number,c:C,light:C,f:number){
    const x=cos(h)*size,y=sin(h)*size;
    const k=vertex(o,light,f,-y,x);
    vertex(o,c,f,-.79*x,-.79*y);vertex(o,c,f,y*.6,-x*.6);
    vertex(o,ink,f,.87*x,.87*y);vertex(o,light,f);
    tri(k,k+1,k+4);tri(k+1,k+2,k+4);tri(k+2,k+3,k+4);tri(k+3,k,k+4)
  }
  // A cut stone rises out of a dark socket. Share the vertices between
  // casts, but split the faces so they read like the golem's angular fists.
  const rockPoints=Array.from({length:10},()=>vec());
  const rockPaint=[
    [0x753120,0xa84b1f,0xc86221,0xe68c28,0xffbe49,0xffe797].map(col),
    [0x352132,0x52293d,0x744052,0xa65360,0xe5797c,0xffbeb1].map(col)
  ];
  function facet(j:number,k:number,l:number,c:C,f:number,d=-1){
    const base=vertex(rockPoints[j],c,f);
    vertex(rockPoints[k],c,f);vertex(rockPoints[l],c,f);
    tri(base,base+1,base+2);
    if(d>=0)tri(base,base+2,vertex(rockPoints[d],c,f))
  }
  function crag(o:V,w:number,h:number,side:number,slope:number,f:number){
    const paint=rockPaint[side];
    glow(o,w*1.72,ink,.88*f,undefined,X,Z);
    // Warm shards of the central fault glint between the rocks.
    glow(o,w*1.18,palettes[side].spell,.74*f,undefined,X,Z);
    const pts=rockPoints;
    pts[0].copy(o).addScaledVector(X,-w).addScaledVector(Z,w*.14);
    pts[1].copy(o).addScaledVector(X,w*(-.17+slope*.5)).addScaledVector(Z,w*.74);
    pts[2].copy(o).addScaledVector(X,w*.68).addScaledVector(Z,w*.55);
    pts[3].copy(o).addScaledVector(X,w).addScaledVector(Z,-w*.16);
    b.copy(o).addScaledVector(dir,h*.26);
    pts[4].copy(b).addScaledVector(X,-w*.75);pts[4].y+=h*(.58-slope*.38);
    pts[5].copy(b).addScaledVector(X,w*(slope-.16)).addScaledVector(Z,w*.47);pts[5].y+=h*.71;
    pts[6].copy(b).addScaledVector(X,w*.59).addScaledVector(Z,w*.32);pts[6].y+=h*(.6+slope*.41);
    pts[7].copy(b).addScaledVector(X,w*.79).addScaledVector(Z,-w*.19);pts[7].y+=h*.51;
    pts[8].copy(b).addScaledVector(X,w*(slope+.21)).addScaledVector(Z,-w*.44);pts[8].y+=h;
    pts[9].copy(b).addScaledVector(X,w*(slope*.36-.47)).addScaledVector(Z,-w*.39);pts[9].y+=h*.87;
    facet(3,7,6,paint[0],f,2);
    facet(0,4,5,paint[3],f,1);
    facet(1,5,6,paint[2],f);
    facet(1,6,2,paint[1],f);
    facet(4,9,8,paint[5],f,5);
    facet(5,8,6,paint[4],f);
    facet(6,8,7,paint[3],f)
  }
  function fissure(x:number,z:number,tx:number,tz:number,w:number,c:C,f:number){
    const dx=tx-x,dz=tz-z,k=w/(Math.hypot(dx,dz)||1);
    const base=vertex(a,c,f,x-dz*k,z+dx*k,across,dir);
    vertex(a,c,f,x+dz*k,z-dx*k,across,dir);vertex(a,c,f,tx,tz,across,dir);
    tri(base,base+1,base+2)
  }
  function quake(fx:Burst,t:number,p:Merc){
    const {earth,spell}=palettes[fx.side],f=smooth(1,.45,t);
    dir.set(sin(fx.yaw),0,cos(fx.yaw));across.set(dir.z,0,-dir.x);
    a.set(fx.at.x,.063,fx.at.z);
    // Damage is simultaneous. Light the entire fault on contact, then
    // roll low spires and loose chips along it without obscuring faces.
    const n=10;
    let x=0;
    for(let j=0;j<n;j++){
      const z=reach*j/n,end=z+reach/n,sign=j%2?1:-1;
      const nextX=sign*(.24+.19*sin(j*5));
      q.copy(a).addScaledVector(dir,end).addScaledVector(across,nextX);
      if(!p.arena.obstruct(a,q)){
        line(a,x,z,nextX,end,.099,ink,f,across,dir);
        line(a,x,z,nextX,end,.056,spell,f,across,dir);
        line(a,x,z,nextX,end,.022,yellow,.86*f,across,dir)
      }
      const extent=sign*halfWidth*(.82+.16*sin(j*7));
      q.copy(a).addScaledVector(dir,z+.21).addScaledVector(across,extent);
      if(!p.arena.obstruct(a,q)){
        const split=extent*(.54+.1*cos(j)),kink=z+.19+.14*sin(j*8.46);
        line(a,nextX,end,split,kink,.057,earth,f,across,dir);
        line(a,nextX,end,split,kink,.025,spell,f,across,dir);
        fissure(split,kink,extent,z+.23+.18*sin(j*17.42),.074,ink,f);
        fissure(split,kink,extent,z+.23+.18*sin(j*17.42),.033,spell,f);
        fissure(split,kink,extent*.81,end,.042,ink,.84*f)
      }
      x=nextX
    }
    for(let j=0;j<7;j++){
      const z=reach*(j+.5)/7;
      for(let l=-1;l<=1;l++){
        const h=j*8.15+l*17.73;
        const u=clamp((t-z/reach*.32-.013*sin(h))/.64);
        const rise=smooth(0,.29,u)*smooth(1,.37,u);
        const x=halfWidth*(l*.62+.12*sin(h));
        q.copy(a).addScaledVector(dir,z+.146*cos(h)).addScaledVector(across,x);
        if(p.arena.obstruct(a,q))continue;
        glow(q,.59,spell,.54*(1-u),undefined,X,Z);
        if(rise<.005)continue;
        crag(q,.289+.075*cos(h),rise*(.51+.21*sin(h)),fx.side,.37*sin(3*h),f*rise);
        r.copy(q).addScaledVector(across,.31*cos(h)*u).addScaledVector(dir,.19*u);
        r.y+=4*u*(1-u)*(.79+.27*sin(23*h));
        shard(r,(.074+.046*cos(h))*rise,u*7+h,earth,spell,f);
        r.addScaledVector(across,.14).addScaledVector(dir,-.11);
        glow(r,.063*rise,yellow,f,h+u*4)
      }
    }
  }
  function toss(fx:Burst,live:Merc[]){
    const {spell,earth}=palettes[fx.side];
    const t=clamp(fx.age/.30),u=clamp((fx.age-.30)/.43),f=smooth(1,.19,u);
    // A Tai Chi seal can rise mid-throw. Record the actual landing once so
    // the dust stays there when the target starts moving again.
    if(t>=1&&!fx.step&&fx.victim!==undefined){
      const target=live[fx.victim];
      if(target){fx.at.x=target.x;fx.at.z=target.z}
      fx.step=1
    }
    across.set(fx.at.z-fx.from.z,0,fx.from.x-fx.at.x).normalize();
    if(t<1||u<.36){
      for(const d of sides)for(let j=0;j<=14;j++){
        const h=mix(Math.max(0,t-.65+u),t,j/14),w=.1*sin(PI*j/14);
        q.copy(fx.from).lerp(fx.at,smooth(0,1,h)).addScaledVector(across,.46*d);
        q.y=.62+.96*4*h*(1-h);
        const k=vertex(q,spell,0,0,-w);
        vertex(q,yellow,.84*sin(PI*j/14),0,0);vertex(q,spell,0,0,w);
        if(j)bridge(k,3)
      }
    }
    a.set(fx.at.x,.064,fx.at.z);
    arc(a,.81+.32*sqrt(u),.13,spell,t<1?.62:f);
    if(u<=0)return;
    for(let j=0;j<13;j++){
      const h=2.4*j,d=(.5+.62*sqrt(u))*(.81+.19*cos(j*22));
      q.set(a.x+d*sin(h),.13+u*(1-u)*2*(.78+.22*sin(j)),a.z+d*cos(h));
      if(j%3)shard(q,.125*f,h+u*5,earth,spell,f);
      else glow(q,.29*f,yellow,.67*f)
    }
  }

  function leaf(o:V,size:number,h:number,side:number,f:number){
    const dx=size*cos(h),dy=size*sin(h),{shade,leaf}=palettes[side];
    const k=vertex(o,shade,f,-dx,-dy);
    vertex(o,shade,f,-dy*.48,dx*.48);vertex(o,leaf,f,dx,dy);
    vertex(o,leaf,f,dy*.31,-dx*.31);
    tri(k,k+1,k+2);tri(k,k+2,k+3)
  }
  function vanish(fx:Burst,t:number){
    const f=smooth(1,.15,t),{shade,leaf:light}=palettes[fx.side];
    a.set(fx.at.x,.07,fx.at.z);
    const h=t*(2-t);
    arc(a,.83+.27*h,.23,shade,f,h*5,5.52);
    for(let j=0;j<2;j++){
      q.copy(a).addScaledVector(Y,(.43+.75*j)*h);
      arc(q,.78+.18*h,.14,light,.8*f,j*PI+5*h,2.52)
    }
    for(let j=0;j<16;j++){
      const phase=2.4*j+h*3.4,d=(.5+.54*h)*(.82+.21*sin(j*9));
      q.set(a.x+d*sin(phase),.24+.44*(j%4)+h*.55,a.z+d*cos(phase));
      glow(q,.26*f,shade,.61*f);
      leaf(q,.155*f,phase+t*5,fx.side,f)
    }
  }
  function slash(fx:Burst,t:number){
    const {shade,leaf:light}=palettes[fx.side],d=fx.step%3;
    const turn=d===1?-1:1,angle=d===2?-.08:.97*turn;
    const f=smooth(1,.23,t),h=t*(2-t);
    // Sweeps link the attacker to the chosen victim. At the point of
    // impact each stroke leaves a different cut across the camera plane.
    const yaw=Math.atan2(fx.at.z-fx.from.z,fx.at.x-fx.from.x);
    const reach=clamp(fx.at.distanceTo(fx.from),1.08,2.44);
    const start=yaw-turn*(1.26-.84*h),span=turn*(1.64+.09*d);
    a.set(fx.from.x,.8,fx.from.z);
    arc(a,reach,.34,shade,.86*f,start,span);
    arc(a,reach+.035,.143,light,f,start,span);
    a.set(fx.at.x,.94,fx.at.z).addScaledVector(front,.49);
    for(let j=0;j<=14;j++){
      const w=j/7-1,len=1.09*w*(.55+.45*h);
      const dx=len*cos(angle),dy=len*sin(angle),k=(1-w*w)*.16*f;
      const b=vertex(a,shade,0,dx-k*sin(angle),dy+k*cos(angle));
      vertex(a,shade,f,dx-.47*k*sin(angle),dy+.47*k*cos(angle));
      vertex(a,white,f,dx,dy);
      vertex(a,light,f,dx+.36*k*sin(angle),dy-.36*k*cos(angle));
      vertex(a,light,0,dx+k*sin(angle),dy-k*cos(angle));
      if(j)bridge(b,5)
    }
    for(let j=0;j<5;j++){
      const h1=2.4*j+angle,r=.21+h*(.53+.15*cos(j*7));
      q.copy(a).addScaledVector(right,r*sin(h1)).addScaledVector(up,r*cos(h1));
      leaf(q,.116*f,h1-t*6,fx.side,f)
    }
  }
  function skills(m:MercBattle,p:Merc){
    const {spell,leaf:light,volt,petal}=palettes[p.side];
    if(p.role==='deer'){
      projectiles(p);if(p.drum)drum(p)
    }
    if(!p.hp||p.duck?.phase==='smoke')return;
    if(p.hidden>0){
      // A subtle wisp identifies the player's own concealed fox. Do not
      // expose a hidden opponent's current position with a beacon.
      if(p.side===0){
        a.set(p.x,.17,p.z);
        arc(a,.56,.14,light,.81,now*6,3.8);
        for(let j=0;j<4;j++){
          const h=now*6+j*1.7;
          q.set(p.x+sin(h)*.57,.14+.115*j,p.z+cos(h)*.57);
          leaf(q,.1,h,p.side,.8)
        }
      }
      return
    }
    if(p.shield>0)shield(p);
    const u=p.skillU;
    switch(p.skill){
      case 'heal':{
        const patient=m.players[p.skillTarget];if(patient?.hp)dressing(p,patient);break
      }
      case 'guard':guard(p);break;
      case 'quake':if(u<=.5)warning(p);break;
      case 'grab':{
        const victim=m.players[p.skillTarget];if(!victim||u>.5)break;
        a.set(victim.x,.15,victim.z);
        for(let j=0;j<2;j++)arc(a,.9-.54*u,.14,spell,.94,j*PI+now*4,2.37);
        break
      }
      case 'chain': case 'bolt':{
        if(u>.56)break;
        const radius=p.skill==='chain'?.3:.18;
        a.set(p.x+.66*sin(p.aim),1,p.z+.66*cos(p.aim));
        glow(a,radius,volt,.85);glow(a,radius*.65,white,.92,now*8);break
      }
      case 'basic':{
        const h=clamp((u-.23)/.51);if(h<=0||h>=1)break;
        a.set(p.x,.87,p.z);
        const angle=PI*.5-p.aim-.84-h*.92,fox=p.role==='fox';
        const c=fox?light:p.role==='rabbit'?petal:spell;
        arc(a,1.22+.16*h,fox?.21:.12,c,sin(PI*h),angle,1.68);
        break
      }
    }
  }
  function flash(fx:Burst,t:number,players:Merc[]){
    const {volt,petal,spell}=palettes[fx.side];
    const f=smooth(1,.13,t);
    switch(fx.kind){
      case 'heal':heal(fx,t);break;
      case 'bell':bell(fx,t);break;
      case 'quake':quake(fx,t,players[fx.id]);break;
      case 'slash':slash(fx,t);break;
      case 'grab':toss(fx,players);break;
      case 'hide':vanish(fx,t);break;
      case 'chain':
        bolt(fx.from,fx.at,fx.side,.107*f,f,fx.id);
        glow(fx.at,.59*f,volt,f);glow(fx.at,.34*f,white,f,now*4);
        break;
      case 'shock':
        a.copy(fx.at).addScaledVector(front,.32);
        glow(a,.56*f,volt,f);glow(a,.26*f,white,f,t);
        flecks(a,.9,t,volt,8);break;
      case 'drum':
        a.set(fx.at.x,.095,fx.at.z);
        arc(a,.28+.59*sqrt(t),.13,volt,f);flecks(a,.73,t,volt,8);break;
      case 'shield':
        a.copy(fx.at).addScaledVector(front,.39);
        arc(a,.52+.61*t,.17,petal,f,0,TAU,right,up);
        flecks(a,.92,t,petal,12);break;
      case 'absorb':
        a.copy(fx.at).addScaledVector(front,.42);
        arc(a,.43+.62*sqrt(t),.16,spell,f,0,TAU,right,up);
        arc(a,.28+.55*sqrt(t),.12,yellow,f,0,TAU,right,up);
        flecks(a,.87,t,yellow,9);break
    }
  }
  function reset(){
    geometry.setDrawRange(0,0);fx.visible=false;next=0;
    for(const cue of bursts)cue.age=2
  }
  function event(e:MercEvent){
    if(e.kind!=='magic'||!Object.hasOwn(life,e.info))return;
    const cue=bursts[next];next=(next+1)%bursts.length;
    cue.kind=e.info as Cue;cue.side=e.side;cue.id=e.id;cue.victim=e.victim;
    cue.at.set(e.x,.95,e.z);
    cue.from.set(e.from?.x??e.x,.95,e.from?.z??e.z);
    cue.yaw=e.yaw;cue.step=0;
    if(cue.kind==='slash'){
      // Repeated hires keep independent combos, even on the same target.
      for(let j=2;j<=bursts.length;j++){
        const prev=bursts[(next+bursts.length-j)%bursts.length];
        if(prev.kind==='slash'&&prev.id===e.id&&prev.age<.48){
          cue.step=(prev.step+1)%3;break
        }
      }
    }
    cue.age=-1
  }
  function update(m:MercBattle,dt:number,camera:T.Camera){
    v=i=0;now=m.age;
    right.copy(X).applyQuaternion(camera.quaternion);
    up.copy(Y).applyQuaternion(camera.quaternion);
    front.copy(Z).applyQuaternion(camera.quaternion);
    if(!m.over)for(const p of m.players)skills(m,p);
    for(const cue of bursts){
      if(cue.age>=1)continue;
      cue.age=cue.age<0?0:cue.age+dt;
      const t=cue.age/life[cue.kind];if(t<1)flash(cue,t,m.players)
    }
    geometry.setDrawRange(0,i);fx.visible=i>0;
    if(i){
      pos.clearUpdateRanges();pos.addUpdateRange(0,3*v);pos.needsUpdate=true;
      rgba.clearUpdateRanges();rgba.addUpdateRange(0,4*v);rgba.needsUpdate=true;
      index.clearUpdateRanges();index.addUpdateRange(0,i);index.needsUpdate=true
    }
  }
  return {reset,event,update}
}

