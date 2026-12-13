import * as T from 'three';
import {bake,between,clamp,cyl,mesh,mix,PI,smooth,vec} from './shared';
import {brushPoint} from './pandaScript';
import type {RingPlayer} from './ringSim';

const black=0x1e1e2d,sable=0x323142,ink=0x100f1c,white=0xfffbec,cream=0xffedc4;
const jade=0x159e90,dark=0x08535b,light=0x58dec0,night=0x143746;
const vermilion=0xf04735,lacquer=0xaa2d26,gold=0xffbf42,sun=0xffe083;
const plum=0x30293e,wine=0x63326f,scarlet=0x534660,flame=0xad85c8,silver=0xe4dfee;
const silk={jade,dark,light,night,handle:0xed6033};
const shadowSilk={jade:0x484252,dark:plum,light:0xbba3ca,night:0x211c29,handle:0x42213c};
const ball=new T.SphereGeometry(1,24,16),bead=new T.SphereGeometry(1,14,10);
const {sin,cos}=Math;
function group(o:T.Group,x=0,y=0,z=0){
 const g=new T.Group();g.position.set(x,y,z);o.add(g);return g
}
function egg(o:T.Group,c:number,x:number,y:number,z:number,w:number,h=w,d=w){
 const g=mesh(o,Math.max(w,h,d)>.133?ball:bead,c,x,y,z);
 g.scale.set(w,h,d);return g
}
function lathe(o:T.Group,c:number,p:number[][],n=24){
 return mesh(o,new T.LatheGeometry(p.map(([r,y])=>new T.Vector2(r,y)),n),c)
}
function line(o:T.Group,c:number,r:number,p:number[][]){
 const path=new T.CatmullRomCurve3(p.map(([x,y,z])=>vec(x,y,z)));
 return mesh(o,new T.TubeGeometry(path,12,r,7,false),c)
}
function kite(o:T.Group,c:number,x:number,y:number,z:number,r:number){
 const g=mesh(o,new T.BoxGeometry(r,r,.017),c,x,y,z);
 g.rotation.z=PI/4;return g
}
function drop(o:T.Group,x:number,y:number,z:number){
 const d=group(o,x,y,z);
 egg(d,sun,0,0,0,.033);
 egg(d,vermilion,0,-.046,0,.038);
 cyl(d,0,-.121,0,.024,.044,.116,12,lacquer);
 for(const a of [-1,0,1])egg(d,vermilion,a*.02,-.129,.017,.014,.067,.017).rotation.z=a*.115;
 bake(d,true);return d
}

// Two folded tails tied through the crown. Each has a separate root so the
// hems can lag behind the knot as the master turns or bows.
function crown(head:T.Group){
 const top=group(head,0,.425,-.064);
 egg(top,black,0,.129,-.018,.162,.151,.142);
 for(const s of [-1,1])line(top,sable,.01,[[s*.064,.14,.118],[s*.082,.229,.051],[s*.06,.264,-.06]]);
 cyl(top,0,.019,0,.18,.213,.061,24,dark);
 cyl(top,0,.044,0,.184,.185,.021,24,gold);
 for(const s of [-1,1]){
   const petal=egg(top,jade,s*.104,.097,.097,.067,.11,.056);petal.rotation.z=-s*.51;
   egg(top,light,s*.11,.119,.149,.019,.058,.012).rotation.z=-s*.51
 }
 const pin=group(top,0,.147,-.008);
 pin.rotation.z=1.42;
 cyl(pin,0,0,0,.02,.015,.57,10,gold);
 egg(pin,gold,0,.268,0,.051);
 egg(pin,light,0,.307,0,.062,.053,.054);
 egg(pin,white,0,.327,.043,.018);
 kite(top,gold,0,.113,.156,.148);
 kite(top,dark,0,.113,.168,.104);
 egg(top,light,0,.113,.18,.046,.054,.03);
 egg(top,white,-.016,.134,.206,.014);
 bake(top,true);
 const charm=drop(top,-.304,.113,-.008);
 const tails=[-1,1].map(s=>{
   const tail=group(top,0,.04,-.119);
   const p=[[0,0,0],[.15*s,-.026,-.197],[.194*s,-.106,-.394],[.2*s,-.196,-.602],[.29*s,-.168,-.784],[.364*s,-.205,-.867]];
   const g=line(tail,s<0?jade:dark,.058,p);
   g.scale.y=.35;
   for(const a of [-1,1])line(tail,a===1?gold:light,.011,p.map(([x,y,z])=>[x+a*.051,y*.35,z]));
   bake(tail,true);
   return {s,tail}
 });
 return {top,charm,tails}
}
// The metal headband follows the skull while the knot and ribbons move.
// The silver crescent sits on a violet backing above the brow.
function shadowSeal(head:T.Group){
 const rim=group(head);rim.scale.z=.91;
 lathe(rim,plum,[[.431,.25],[.469,.259],[.466,.275],[.379,.355],[.31,.418],[.09,.472]]);
 lathe(rim,silver,[[.47,.263],[.469,.283],[.46,.288]]);
 lathe(rim,wine,[[.464,.285],[.441,.318],[.408,.349]]);
 lathe(rim,scarlet,[[.445,.313],[.393,.369],[.341,.407]]);
 lathe(rim,silver,[[.361,.397],[.34,.414],[.297,.433]]);
 const seal=group(head,0,.303,.404);seal.rotation.x=-.69;
 kite(seal,plum,0,0,0,.204);
 mesh(seal,new T.TorusGeometry(.083,.022,6,16,4.5),silver,0,.01,.022).rotation.z=1.68;
 kite(seal,0xdb80ef,.052,.058,.042,.049);
}

// Two-sided, folded silk. Each row is centre, height, depth and half-width.
// The notch at the tip and gold borders read from above and behind.
function swallowtail(tail:T.Group,s:number){
 const rows=[[0,0,0,.045],[.104,.035,-.173,.105],[.215,.031,-.367,.138],
   [.269,-.023,-.536,.151],[.301,.014,-.698,.15],[.4,.046,-.858,.144],[.462,.025,-.97,.127]];
 function panel(a:number,b:number,color:number,reverse=false){
   const pos:number[]=[],ix:number[]=[];
   rows.forEach(([x,y,z,w],i)=>{
     for(const u of [a,b]){
       const cut=i===rows.length-1?.132*(1-Math.abs(u)):0;
       pos.push(x*s+w*u,y-.041*Math.abs(u)+s*.031*u*sin(i*1.35),z+cut);
     }
     if(i){const k=i*2;ix.push(k-2,k-1,k,k,k-1,k+1)}
   });
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
   g.setIndex(reverse?ix.reverse():ix);g.computeVertexNormals();
   mesh(tail,g,color);
 }
 panel(-1,-.8,silver);panel(-.8,0,scarlet);panel(0,.8,flame);panel(.8,1,silver);
 panel(-1,0,wine,true);panel(0,1,0x502542,true);
 bake(tail,true);
}

function shadowCrown(head:T.Group){
 const top=group(head,0,.425,-.064);
 egg(top,plum,0,.102,-.007,.191,.167,.171);
 cyl(top,0,.037,0,.201,.254,.075,24,wine);
 cyl(top,0,.079,0,.21,.214,.035,24,gold);
 cyl(top,0,.107,0,.183,.195,.04,24,scarlet);
 cyl(top,0,.128,0,.183,.186,.018,24,gold);
 for(const s of [-1,1]){
   // Lacquered, upturned prongs growing out of the sides of the crown.
   const a=vec(s*.107,.064,.023),b=vec(s*.218,.146,.039);
   const c=vec(s*.291,.251,.023),d=vec(s*.325,.358,-.028);
   between(top,a,b,.095,.082,wine,12);
   between(top,b.clone().lerp(a,.27),b,.092,.093,gold,12);
   between(top,b.clone().lerp(a,.144),c,.084,.049,scarlet,12);
   between(top,c.clone().lerp(b,.2),d,.059,.002,gold,12);
 }
 kite(top,gold,0,.169,.159,.138);
 kite(top,scarlet,0,.169,.174,.095);
 egg(top,sun,-.013,.185,.187,.02);
 between(top,vec(-.349,.134,.008),vec(.297,.113,.008),.018,.016,gold);
 egg(top,gold,-.347,.134,.008,.04);
 bake(top,true);
 const charm=drop(top,-.349,.108,.008);
 const tails=[-1,1].map(s=>{
   const tail=group(top,0,.09,-.143);
   swallowtail(tail,s);
   return {s,tail}
 });
 return {top,charm,tails}
}

function pandaFace(body:T.Group,rival:boolean){
 const head=group(body);
 const face=mesh(head,new T.SphereGeometry(1,44,28),white);
 const v=face.geometry.getAttribute('position');
 for(let i=0;i<v.count;i++){
   const y=v.getY(i),f=1-.12*y;
   v.setXYZ(i,v.getX(i)*.56*f,y*.485,v.getZ(i)*.505*f)
 }
 face.geometry.computeVertexNormals();
 for(const s of [-1,1]){
   egg(head,black,s*.426,.292,-.039,.176,.173,.139);
   egg(head,sable,s*.448,.307,.041,.117,.109,.072);
   egg(head,rival?wine:0x76505b,s*.45,.297,.063,.078,.073,.054);
   const patch=group(head,s*.247,.022,.427);
   patch.rotation.y=s*.44;
   egg(patch,black,0,0,0,.15,.197,.077).rotation.z=(rival?-.63:.62)*s;
   const cheek=group(head,s*.34,-.143,.404);
   cheek.rotation.y=.677*s;
   if(rival){
     for(const i of [0,1])between(cheek,vec(s*(-.062+.025*i),-.033*i,.017),
       vec(s*(.087-.023*i),.037-.046*i,.002),.018-.004*i,.001,i?flame:scarlet);
   }else{
     egg(cheek,0xff9a90,0,0,0,.084,.043,.018);
     for(const dx of [-.028,0,.028])egg(cheek,0xffc7a6,dx,0,.018,.006,.02,.004).rotation.z=-.42
   }
 }
 // The little seal follows the slope of the forehead.
 if(rival)shadowSeal(head);
 else{
   const mark=group(head,0,.241,.424);
   mark.rotation.x=-.556;
   kite(mark,gold,0,0,0,.065);kite(mark,vermilion,0,0,.01,.044);
   for(const s of [-1,1])egg(mark,gold,s*.054,.027,0,.009,.031,.009).rotation.z=-s*.78;
 }
 egg(head,white,0,-.093,.486,.164,.111,.063);
 egg(head,black,0,-.047,.541,.058,.037,.022);
 egg(head,sable,-.012,-.037,.56,.02,.008,.005);
 if(rival){
   line(head,ink,.011,[[-.072,-.093,.537],[-.033,-.105,.549],[0,-.082,.55],[.048,-.106,.546],[.103,-.073,.535]]);
   cyl(head,.066,-.116,.544,.015,.001,.031,8,white);
 }else for(const s of [-1,1])line(head,ink,.009,[[0,-.082,.55],[s*.036,-.104,.546],[s*.073,-.093,.535]]);
 bake(head,true);
 const mouth=group(head,0,-.121,.543);
 egg(mouth,ink,0,0,0,.046,.046,.009);
 egg(mouth,0xff6a69,0,-.022,.007,.032,.018,.005);
 bake(mouth,true);
 const eyes=[-1,1].map(s=>{
   const orbital=group(head,s*.231,.03,.5);
   orbital.rotation.y=s*.412;
   const eye=group(orbital);
   if(rival){
     eye.rotation.z=s*.235;
     egg(eye,0xb84220,0,0,0,.088,.088,.024);
     egg(eye,0xff8e19,0,-.004,.012,.077,.078,.03);
     egg(eye,ink,0,.01,.029,.053,.063,.021);
     egg(eye,sun,0,-.056,.035,.048,.019,.008);
     egg(eye,white,-.021,.031,.049,.024,.025,.008);
     egg(eye,white,.029,-.021,.049,.011,.011,.005);
     // Raised outer corners follow the eyelids rather than floating over a blink.
     line(eye,ink,.019,[[-.079*s,.043,.029],[-.013*s,.067,.042],[.083*s,.065,.016]]);
     between(eye,vec(.048*s,.068,.036),vec(.151*s,.092,-.041),.022,.001,scarlet,8);
   }else{
     egg(eye,0x423e4c,0,0,0,.083,.103,.024);
     egg(eye,ink,0,.003,.012,.075,.092,.032);
     egg(eye,0x47bfb6,0,-.052,.033,.049,.026,.008);
     egg(eye,white,-.019,.034,.042,.027,.029,.008);
     egg(eye,white,.03,-.023,.043,.012,.012,.006);
   }
   bake(eye,true);
   const smile=line(orbital,white,.013,[[-.067,-.018,.023],[0,.029,.032],[.067,-.018,.023]]);
   const brow=rival?egg(orbital,plum,-.024*s,s<0?.153:.14,-.043,.093,.023,.019)
     :egg(orbital,sable,0,.149,-.048,.065,.016,.018);
   return {s,eye,smile,brow}
 });
 return {head,eyes,mouth,...(rival?shadowCrown(head):crown(head))}
}

function daoRobe(body:T.Group,{jade,dark,light,night}:typeof silk){
 // Wide overlapping lapels over a gathered skirt; keep the material bands
 // on separate radii to avoid flicker at the ground-facing camera angle.
 lathe(body,dark,[[0,-.396],[.356,-.393],[.398,-.35],[.289,-.053],[.324,.16],[.27,.261],[0,.24]],32);
 lathe(body,jade,[[.399,-.331],[.335,-.135],[.301,-.061],[.339,.105],[.285,.232],[0,.25]],32);
 lathe(body,gold,[[.4,-.352],[.404,-.331],[.4,-.319]],32);
 lathe(body,light,[[.395,-.311],[.391,-.295]],32);
 egg(body,cream,0,.087,.211,.251,.201,.128);
 for(const s of [-1,1]){
   const p=[[.214*s,.245,.178],[.111*s,.136,.305],[-.045*s,.021,.319],[-.138*s,-.069,.245]];
   line(body,dark,.061,p);
   line(body,light,.039,p.map(([x,y,z])=>[x,y,z+.032]));
   line(body,gold,.013,p.map(([x,y,z])=>[x+s*.021,y+.027,z+.051]));
   const flap=group(body,.157*s,-.209,.308);
   flap.rotation.y=s*.45;flap.rotation.x=-.27;
   egg(flap,dark,0,0,0,.111,.164,.031);
   line(flap,gold,.009,[[-.053,-.061,.026],[.008,-.017,.04],[.044,-.039,.035],[.015,-.064,.034],[-.017,-.052,.034]]);
   egg(body,black,s*.159,-.397,0,.119,.146,.114)
 }
 cyl(body,0,-.066,0,.329,.338,.123,32,night);
 for(const s of [-1,1])cyl(body,0,-.067+s*.056,0,.342,.342,.014,32,gold);
 egg(body,gold,0,-.066,.342,.099,.098,.035);
 egg(body,jade,0,-.066,.37,.075,.074,.024);
 kite(body,sun,0,-.066,.396,.059);
 const back=group(body,0,-.023,-.327);
 egg(back,gold,0,0,0,.125,.125,.03);
 egg(back,dark,0,0,-.022,.103,.103,.023);
 for(let i=-1;i<=1;i++)between(back,vec(-.065,.044*i,-.045),vec(.065,.044*i,-.045),.012,.012,sun);
 bake(body,true);
 return drop(body,0,-.149,.38)
}
function calligraphyBrush(root:T.Group,{jade,dark,night,handle}:typeof silk){
 const brush=group(root);
 // Lacquered bamboo, open jade end ring, broad white bristles with a
 // tapering blue-black ink tip. Axis +Y, tip at local y=.88.
 cyl(brush,0,-.035,0,.058,.046,.856,18,lacquer);
 cyl(brush,0,-.023,0,.06,.05,.704,18,handle);
 for(const y of [-.42,-.364,.216,.263,.38])cyl(brush,0,y,0,.068,.068,.024,18,gold);
 cyl(brush,0,.333,0,.094,.069,.112,20,dark);
 cyl(brush,0,.312,0,.09,.078,.04,20,jade);
 cyl(brush,0,.388,0,.105,.099,.044,20,gold);
 cyl(brush,0,.414,0,.104,.104,.019,20,night);
 lathe(brush,white,[[.103,.421],[.135,.49],[.14,.55],[.125,.61],[.108,.662]]);
 lathe(brush,sable,[[.126,.608],[.113,.675],[.074,.744]]);
 lathe(brush,ink,[[.106,.672],[.078,.747],[.032,.823],[.001,.88]]);
 for(let i=0;i<11;i++){
   const a=i*PI*2/11;
   line(brush,i%3?black:sable,.01,[[.116*cos(a),.656,.116*sin(a)],[.124*cos(a),.629,.124*sin(a)],[.132*cos(a),.59+.025*sin(i*7),.132*sin(a)]])
 }
 cyl(brush,0,-.45,0,.066,.061,.048,16,dark);
 mesh(brush,new T.TorusGeometry(.051,.014,7,18),gold,0,-.507,0);
 bake(brush,true);return brush
}
function arm(root:T.Group,s:number,{jade,dark,light,night}:typeof silk){
 const sleeve=group(root);
 lathe(sleeve,jade,[[0,-.087],[.115,-.069],[.14,.045],[.144,.41],[.18,.69],[.175,.811],[.1,.818]],18);
 lathe(sleeve,dark,[[.184,.61],[.191,.824],[.123,.832]],18);
 lathe(sleeve,light,[[.182,.57],[.186,.635]],18);
 lathe(sleeve,gold,[[.186,.635],[.19,.67]],18);
 lathe(sleeve,gold,[[.196,.783],[.197,.829],[.164,.841]],18);
 lathe(sleeve,cream,[[.17,.837],[.149,.899],[0,.897]],18);
 bake(sleeve,true);
 const paw=group(root);
 egg(paw,black,0,0,0,.124,.123,.123);
 egg(paw,sable,s*.025,.058,.072,.089,.057,.061);
 egg(paw,black,-s*.079,.023,.064,.064,.067,.055);
 bake(paw,true);
 const shoe=group(root);
 egg(shoe,black,0,0,.038,.137,.103,.178);
 egg(shoe,night,0,-.048,.047,.142,.06,.177);
 egg(shoe,gold,0,-.064,.058,.144,.04,.166);
 egg(shoe,black,0,.059,-.014,.116,.103,.122);
 egg(shoe,jade,0,.062,.159,.079,.03,.041);
 bake(shoe,true);
 return {s,sleeve,paw,shoe}
}

// A single brushstroke in the portrait studio. Reconstruct the wet edge
// from the exact tip path at any frame so a cancelled hover leaves no trail.
function greetingInk(root:T.Group,rival:boolean){
 const paint=group(root);
 const curve=new T.CatmullRomCurve3([
   vec(-.916,1.58),vec(-1.043,1.27),vec(-.991,.934),vec(-.756,.656),
   vec(-.376,.476),vec(.036,.488),vec(.352,.648),vec(.574,.936)
 ]);
 const nib=vec(),hand=vec();
 function stroke(t:number){
   curve.getPoint(t,nib);
   hand.set(-.508+.544*t*t,.908-.246*sin(PI*t)-.071*t,.435+.14*sin(PI*t)+.104*t);
   const dx=nib.x-hand.x,dy=nib.y-hand.y;
   nib.z=hand.z+Math.sqrt(.88*.88-dx*dx-dy*dy);
 }
 const n=28;
 function ribbon(c:number,r:number,side:number,z:number){
   const points=new T.BufferAttribute(new Float32Array((n+1)*6),3);
   const geo=new T.BufferGeometry(),indices:number[]=[];
   for(let i=0;i<n;i++){const j=2*i;indices.push(j,j+1,j+2,j+1,j+3,j+2)}
   geo.setAttribute('position',points);geo.setIndex(indices);
   const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({color:c,side:T.DoubleSide}));
   mesh.frustumCulled=false;paint.add(mesh);
   return (start:number,end:number,strength:number)=>{
     for(let i=0;i<=n;i++){
       const f=i/n,u=mix(start,end,f);stroke(u);
       const width=strength*Math.pow(Math.max(0,sin(f*PI)),.6)*(.9+.12*sin(16*u));
       const a=.1+2.86*u;
       for(const j of [0,1]){
         const w=width*(side+r*(j?1:-1));
         points.setXYZ(2*i+j,nib.x+w*cos(a),nib.y+w*sin(a),nib.z+z)
       }
     }
     points.needsUpdate=true
   }
 }
 const body=ribbon(ink,.069,0,0),glint=ribbon(rival?flame:light,.011,-.042,.016);
 const flecks=[0,1,2].map(i=>egg(paint,i===1?sun:ink,0,0,0,.03,.067,.028));
 function draw(u:number,wrist:T.Vector3,axis:T.Vector3){
   const wind=smooth(0,.222,u),t=smooth(.207,.498,u);
   const start=smooth(.409,.697,u),strength=smooth(.22,.31,u)*smooth(.693,.52,u);
   paint.visible=(strength>0||u>.47&&u<.765);
   if(paint.visible){
     body(start,t,strength);glint(start,t,strength);
     flecks.forEach((v,i)=>{
       const q=clamp((u-.448-i*.027)/.209);
       v.scale.set(.03,.065,.028).multiplyScalar((1-.15*i)*sin(PI*q));
       v.position.set(.416+.046*i+q*(.153+.034*i),.748+q*(.524+.095*i)-q*q*.255,.96-.067*i);
       v.rotation.z=-.29-.14*i-.47*q
     })
   }
   stroke(t);
   // Lower the bristles on the return to keep the actor's eyes unobscured.
   const recover=smooth(.52,.67,u),settle=smooth(.677,.948,u);
   const hold=wrist.clone(),rest=axis.clone();
   wrist.lerp(hand,wind).lerp(vec(-.523,.66,.407),recover);
   axis.lerp(nib.sub(hand).normalize(),wind).normalize();
   axis.lerp(vec(-.579,.213,.788),recover).normalize();
   wrist.lerp(hold,settle);
   axis.lerp(rest,settle).normalize()
 }
 return {paint,draw}
}

export function makePandaActor(rival=false){
 const root=new T.Group(),body=group(root),palm=vec();
 const palette=rival?shadowSilk:silk;
 const sash=daoRobe(body,palette),{head,eyes,mouth,top,charm,tails}=pandaFace(body,rival);
 const arms=[arm(root,-1,palette),arm(root,1,palette)],brush=calligraphyBrush(root,palette);
 const up=vec(0,1,0),grip=vec(),axis=vec(),mark=vec(),towards=vec(),offset=vec(),elbow=vec();
 let stride=0,run=0,side=0,forward=0,sweepHand=1,lastSweep=-1;
 let greeting:ReturnType<typeof greetingInk>|undefined;
 function update(p:RingPlayer & {showcase?:number},dt:number){
   const show=p.showcase!==undefined,q=clamp(p.showcase??0);
   if(greeting)greeting.paint.visible=false;
   const t=show?.78:p.age,a=p.action,u=p.actU,d=p.panda,f=d?.phase,w=d?.u??0;
   const ready=a==='ready',win=a==='win',lose=a==='lose';
   if(ready||show)run=side=forward=stride=0;
   const intro=ready?1-smooth(.57,.98,u):win||lose?smooth(0,.45,p.actTime):0;
   const target=-Math.sign(p.x)*.216-p.yaw;
   const yaw=p.yaw+intro*Math.atan2(sin(target),cos(target));
   root.position.set(p.x,p.y,p.z);root.rotation.y=yaw;
   const bow=ready?sin(PI*smooth(.06,.68,u)):0;
   const happy=win?smooth(.14,.55,p.actTime):0;
   const flop=lose?smooth(.04,.53,p.actTime):0;
   const hurt=a==='hurt'?sin(PI*clamp(u*1.6)):0;
   const write=f==='write'?smooth(0,.1,w):f==='send'?smooth(.36,.03,w):0;
   const push=f==='send'?smooth(.01,.3,w)*smooth(.99,.48,w):0;
   const seal=f==='ward'?sin(PI*smooth(.01,.98,w)):0;
   const stamp=f==='ward'?smooth(.22,.62,w)*smooth(1,.72,w):0;
   // Plant, turn through the strike on frame 11 of 33, then let the
   // shoulders and ribbons settle. Keep the same paw through a turn.
   const carry=2*smooth(-.86,-.05,sin(yaw))-1;
   if(f==='sweep'&&(lastSweep<0||w<lastSweep))sweepHand=carry<0?-1:1;
   lastSweep=f==='sweep'?w:-1;
   const sweep=f==='sweep'?smooth(0,.16,w)*smooth(.96,.5,w):0;
   const through=smooth(.17,.46,w),snap=sweep*sin(PI*through);
   const twist=sweepHand*sweep*mix(-.36,.41,smooth(.098,.44,w));
   const hand=mix(carry,sweepHand,sweep),meet=1-Math.abs(hand);
   const blink=smooth(.064,.012,Math.abs((t+.72)%3.27-2.52));
   const speed=Math.hypot(p.vx,p.vz),ease=1-Math.exp(-dt*17);
   run=mix(run,clamp(speed/3.5),ease);
   side=mix(side,(p.vx*cos(yaw)-p.vz*sin(yaw))/Math.max(.1,speed),ease);
   forward=mix(forward,(p.vz*cos(yaw)+p.vx*sin(yaw))/Math.max(.1,speed),ease);
   stride+=dt*(8+10*run);
   const walk=run*sin(stride),breath=.015*sin(t*4.3);
   const float=happy*(.16+.048*sin(t*4));
   const hip=.637+breath+.054*Math.abs(walk)-.198*flop-.066*stamp-.032*bow+float-.107*sweep+.038*snap;
   body.position.set(.03*walk+.087*twist,hip,-.056*hurt-.109*write+.056*push+.101*snap-.046*sweep);
   body.rotation.set(.094*run*forward-.145*hurt+.101*push+.108*bow-.065*write+.102*snap,-.095*write+twist,.075*walk-.056*side*run+.04*seal-.17*twist);
   head.position.set(0,.665+breath*.48,.006);
   head.rotation.set(-.164+.25*bow+.38*flop-.096*hurt+.13*stamp-.054*happy,
     -(.65+.25*clamp(-cos(yaw)))*sin(yaw)-.71*twist,-.052*walk+.053*happy-.053*bow+.064*seal);
   top.rotation.z=.049*sin(t*3)+.052*walk;
   sash.rotation.set(-.15-.15*run-.25*snap,0,.24*sin(t*5)+.37*walk-.85*twist);
   charm.rotation.z=.164*sin(t*4)+.32*walk;
   for(const {s,tail} of tails){
     tail.rotation.set(-.612+.079*sin(t*4+s)+.31*run+.23*seal+.41*snap,.138*sin(t*3.1+s)-s*.174-.86*twist,.157*sin(t*4.6+s))
   }
   mouth.visible=happy>.4||hurt>.13||push>.3||snap>.37;
   for(const {s,eye,smile,brow} of eyes){
     smile.visible=happy>.22||bow>.69;eye.visible=!smile.visible;
     eye.scale.y=Math.max(.069,1-.944*blink-.91*flop-.27*write-.31*seal+.15*hurt-.29*sweep);
     brow.rotation.z=s*(.366*write+.31*push+.26*seal-.395*flop+.08+.38*sweep);
     if(rival)brow.rotation.z+=s*(s<0?.21:.35);
     brow.visible=rival||write+push+seal+flop+sweep>.18
   }

   // Hold the brush rigid. Resolve the grip backwards from the animated
   // ink point, allowing the paw to slide along the shaft on short strokes.
   // Gather both paws at the centre when turning, then let the nearer
   // paw lead. This keeps the calligraphy visible on either flank.
   grip.set(hand*(-.488-.064*happy-.06*seal),hip+.113+.079*happy+.082*seal+.045*walk,
     .324-.116*walk*forward+.071*bow+.122*seal+.213*meet);
   axis.set(hand*(-.472+.108*bow),.843-.14*run+.045*cos(t*4),.273+.315*Math.abs(sin(yaw))+.093*walk+.156*flop+.49*meet);
   axis.normalize();
   if(f==='ward'){
     const angle=.451+2.01*stamp;
     axis.set(-.43*hand*cos(angle),cos(angle),sin(angle)).normalize();
     grip.y=.763+.139*seal+.033*stamp
   }
   if(push){
     grip.lerp(mark.set(-.303*hand,.916,.641),push);
     axis.lerp(mark.set(-.136*hand,.206,.967),push).normalize()
   }
   let reach=.88;
   if(sweep){
     const angle=mix(-1.27,1.34,through);
     grip.lerp(mark.set(sweepHand*mix(-.614,.11,through),.677+.066*through,
       .446+.177*through+.131*snap),sweep);
     axis.lerp(mark.set(sweepHand*sin(angle),.19-.097*snap,cos(angle)),sweep).normalize();
     reach=mix(.88,1.061,sweep)
   }
   if(write){
     const q=brushPoint(p,p.yaw,f==='send'?1:w);
     const x=q.x-p.x,z=q.z-p.z;
     mark.set(x*cos(yaw)-z*sin(yaw),q.y-p.y,z*cos(yaw)+x*sin(yaw));
     offset.set(-.481*hand+.083*mark.x,.824+.246*(mark.y-1),.389+.137*(mark.z-1)+.181*meet);
     towards.copy(mark).sub(offset);
     const l=clamp(towards.length(),.617,.923);
     towards.x=mix(hand>0?Math.max(.254,towards.x):Math.min(-.254,towards.x),towards.x,meet);
     towards.normalize();
     offset.copy(mark).addScaledVector(towards,-l);
     grip.lerp(offset,write);axis.lerp(towards,write).normalize();
     reach=mix(.88,l,write)
   }
   const salute=smooth(.568,.758,q)*smooth(.975,.796,q);
   if(show){
     const wind=sin(PI*smooth(0,.327,q)),turn=sin(PI*smooth(.278,.696,q));
     const swing=.49*turn-.217*wind,smile=smooth(.446,.53,q)*smooth(.956,.837,q);
     body.position.y+=.047*wind-.056*turn-.069*salute;
     body.rotation.set(.193*salute-.07*wind,swing,.085*wind-.087*turn);
     head.rotation.set(-.164+.24*salute-.093*wind-.073*turn,-.59*swing-.147*wind,.143*wind-.171*turn+.062*salute);
     top.rotation.z+=.141*wind-.194*turn;
     charm.rotation.z+=.58*turn-.25*wind-.24*salute;
     sash.rotation.z-=swing;
     for(const {tail,s} of tails)tail.rotation.y+=s*.116*turn-.74*swing;
     for(const {eye,smile:arc,brow,s} of eyes){
       arc.visible=smile>.46;eye.visible=!arc.visible;
       eye.scale.y=1-.93*smooth(.078,.128,q)*smooth(.193,.128,q)-.34*turn;
       brow.visible=turn>.46&&!arc.visible;
       brow.rotation.z=s*.43
     }
     mouth.visible=smile>.58;
     (greeting??=greetingInk(root,rival)).draw(q,grip,axis);
   }
   brush.quaternion.setFromUnitVectors(up,axis);
   brush.position.copy(grip).addScaledVector(axis,reach-.88);
   brush.localToWorld(palm.set(0,.88,0));
   for(const {s,paw,sleeve,shoe} of arms){
     const step=run*cos(stride)*s;
     shoe.position.set(s*(.154+.084*write+.046*happy+.093*sweep)+.091*step*side,
       .104+Math.max(0,walk*s)*.131+float*.82,.033+.147*step*forward+.21*flop-.053*s*write-.133*s*hand*sweep);
     shoe.rotation.set(.138*walk*s+.334*happy-.649*flop,.165*s,.076*walk);
     paw.position.set(s*(.422-.32*bow),.575+breath+.051*walk+.06*flop+.296*bow,.256+.182*walk*forward+.17*bow);
     paw.position.lerp(elbow.set(s*.151,.895,.419),Math.max(write,push,happy));
     paw.position.lerp(elbow.set(s*.656,1.114,.324),seal);
     if(sweep)paw.position.lerp(elbow.set(s*.502,hip+.107,.287-.383*through),sweep);
     const active=1-smooth(0,.82,s*hand);
     paw.position.lerp(grip,active);
     paw.position.x+=s*.096*meet*active;
     sleeve.position.set(.256*s,hip+.118,.027-.081*write);
     if(show){
       const spin=sin(PI*smooth(.178,.695,q));
       if(s===1){
         paw.position.lerp(elbow.set(.59,.762,.165),spin);
         paw.position.lerp(elbow.set(.126,.705,.482),salute)
       }
       sleeve.position.set(.256*s*cos(body.rotation.y),body.position.y+.118,.027-.256*s*sin(body.rotation.y));
       shoe.position.z+=s*.104*spin
     }
     elbow.copy(paw.position).sub(sleeve.position);
     sleeve.scale.y=elbow.length();
     sleeve.quaternion.setFromUnitVectors(up,elbow.normalize())
   }
 }
 return {root,palm,update}
}
