import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {bake,col,geo,getMat,mesh,vec,smooth,TAU,PI} from './shared';
import {makeFace} from './face';
import {mapleDye,mapleEars,mapleCrest} from './mapleCostume';

export const SCALE=.84;
const plum=0x392136,ink=0x262234,fur=0xd94a23,peach=0xf87931,cream=0xffe6af,
      wool=0xfdf2cc,amber=0xffba39,brass=0xc87b28,teal=0x078c94,sea=0x084d68,
      mint=0x2ad5c2,leather=0x78402d,hide=0xb76132,navy=0x284161,hair=0x71302a;

// Keep cream lining, brass, leather and the goggles in the same family. Only
// dyed areas change for the second traveller. Never mutate a shared material.
const indigo=new Map<number,number>([
 [plum,0x211c4f],[0x793334,0x253c81],[0xf49375,0x83ceff],
 [0xc04121,0x1e58cc],[0x9b3024,0x153782],[0xb63b23,0x2149b3],[0xffaa50,0x72d7ff],
 [teal,0x2257b1],[sea,0x162e71],[0x076076,0x1d3d8d],[0x022e4d,0x132454],
 [0x22bdb5,0x279cda],[0x21c8b7,0x46b1eb],[0x006173,0xeb660a],[0x10b7b2,0xffbb1d],
 [mint,0xffda49],[0x1596a1,0xf97b12],[0x1ac4b5,0xffbe24],
 [hair,0x141b46],[0x642228,0x141637],[0x9f3f26,0x2e3677],[0x853028,0x242357],
 [0x883428,0x28245a],[0xaf4221,0x40398b],[0x8e3021,0x322969],[0xe47531,0x7d89e7],[0xc95728,0x7183d6]
]);

function joint(parent:T.Group,x=0,y=0,z=0){
 const o=new T.Group();o.position.set(x,y,z);parent.add(o);return o
}
const round=new Map<string,T.BufferGeometry>();
function box(o:T.Group,x:number,y:number,z:number,w:number,h:number,d:number,r:number,c:number,segments=1){
 const id=[w,h,d,r,segments].join('|');
 if(!round.has(id))round.set(id,r?new RoundedBoxGeometry(w,h,d,segments,r):new T.BoxGeometry(w,h,d));
 return mesh(o,round.get(id)!,c,x,y,z)
}
const ball=new T.SphereGeometry(1,12,8);
let roadBall:T.SphereGeometry|undefined;
function puff(o:T.Group,x:number,y:number,z:number,w:number,h:number,d:number,c:number){
 const a=mesh(o,ball,c,x,y,z);a.scale.set(w,h,d);return a
}
function disc(o:T.Group,x:number,y:number,z:number,r:number,depth:number,c:number,n=16){
 const a=mesh(o,new T.CylinderGeometry(r,r,depth,n),c,x,y,z);a.rotation.x=PI/2;return a
}
function line(o:T.Group,p:number[][],r:number,c:number){
 const curve=new T.CatmullRomCurve3(p.map(([x,y,z])=>vec(x,y,z)));
 return mesh(o,new T.TubeGeometry(curve,p.length*2,r,6,false),c)
}
function star(o:T.Group,x:number,y:number,z:number,r:number,c:number){
 const shape=new T.Shape();
 for(let i=0;i<8;i++){
   const k=i*PI/4,u=r*(i%2?.37:1);
   if(i===0)shape.moveTo(u,0);else shape.lineTo(u*Math.cos(k),u*Math.sin(k))
 }
 shape.closePath();mesh(o,new T.ExtrudeGeometry(shape,{depth:.006,bevelEnabled:false}),c,x,y,z)
}

// A lock has a tapered, curved centre line, a slightly darker underside and
// a warm stripe on the sun-facing ridge. Both ends are closed with tiny tips.
function lock(o:T.Group,p:number[][],radius:number,c:number,depth=.46){
 if(o.userData.rival)c=mapleDye(o.userData.blue).get(c)??c;
 else if(o.userData.blue)c=indigo.get(c)??c;
 const pts=p.map(([x,y,z])=>vec(x,y,z)),v:number[]=[],colors:number[]=[],idx:number[]=[];
 const spline=new T.CatmullRomCurve3(pts),rings=o.userData.expedition?8:9,n=rings;
 for(let j=0;j<=rings;j++){
   const u=j/rings,center=spline.getPoint(u),t=spline.getTangent(u);
   const side=vec(-t.y,t.x,0).normalize(),front=t.clone().cross(side);
   const s=radius*(.008+Math.pow(Math.sin(PI*u),.58)*(1.26-u*.64));
   for(let i=0;i<n;i++){
     const a=TAU*i/n,k=j*n+i,l=j*n+(i+1)%n;
     v.push(...center.clone().addScaledVector(side,s*Math.cos(a)).addScaledVector(front,s*depth*Math.sin(a)).toArray());
     colors.push(...col(c).multiplyScalar((.76+.28*Math.sin(a))*(1.12-.29*u)).toArray());
     if(j<rings)idx.push(k,l,k+n,l,l+n,k+n)
   }
 }
 mesh(o,geo(v,colors,idx),new T.MeshLambertMaterial({vertexColors:true}))
}

function ear(o:T.Group,sign:number,expedition:boolean){
 const e=joint(o,sign*.387,.809,-.053);
 function layer(scale:number,z:number,c:number){
   const outline=new T.Shape();
   outline.moveTo(-.148,-.045);
   outline.bezierCurveTo(-.175,.04,-.125,.211,-.066,.284);
   outline.quadraticCurveTo(.017,.388,.096,.264);
   outline.bezierCurveTo(.158,.165,.193,.018,.155,-.05);
   outline.quadraticCurveTo(0,-.116,-.148,-.045);
   const shape=new T.ExtrudeGeometry(outline,{depth:.078,bevelSize:.014,bevelThickness:.014,bevelSegments:expedition?1:2,curveSegments:5});
   mesh(e,shape,c,0,0,z).scale.set(scale,scale,scale);
 }
 layer(1,-.068,plum);layer(.94,-.01,wool);layer(.73,.022,0x793334);layer(.51,.053,0xf49375);
 return e
}
function aviator(head:T.Group,blue:boolean,expedition:boolean,rival:boolean){
 // Red panda hood and shell seams.
 // A single fabric surface keeps the colour transition smooth around the
 // rounded corners even in the close rear view.
 const hood=new RoundedBoxGeometry(1.116,1.013,.948,5,.321);
 const v=hood.getAttribute('position'),colors:number[]=[];
 const base=col(blue?0x224bcb:fur),crown=col(blue?0x35b9ff:peach),sol=col(0xffffff);
 if(rival){
   base.setHex(blue?0x21132f:0x961032);
   crown.setHex(blue?0x573778:0xff273b);
 }
 for(let i=0;i<v.count;i++){
   const y=v.getY(i),x=v.getX(i);
   const dye=smooth(-.23,.42,y-.27*x*x);
   colors.push(...sol.copy(base).lerp(crown,dye).multiplyScalar(.81+.19*smooth(-.5,-.21,y)).toArray());
 }
 hood.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 mesh(head,hood,new T.MeshLambertMaterial({vertexColors:true}),0,.496,-.065);
 box(head,0,.415,.037,1.047,.848,.765,.28,cream,3);
 box(head,0,.502,.087,.974,.66,.778,.244,hair,3);
 const fringe=joint(head);
 fringe.userData.blue=blue;
 fringe.userData.rival=rival;
 if(expedition)fringe.userData.expedition=true;
 for(const s of [-1,1]){
   box(head,s*.474,.369,.073,.192,.543,.541,.091,0xc04121,2).rotation.z=s*.07;
   puff(head,s*.496,.268,.286,.105,.173,.13,cream);
   for(let i=0;i<2;i++)box(head,s*.556,.288-i*.06,.199,.043,.033,.146,.014,0x9b3024).rotation.x=.22;
   puff(head,s*.533,.537,-.014,.051,.172,.31,0xb63b23);
   box(head,s*.543,.598,.102,.056,.114,.445,.026,leather).rotation.x=-.24;
   disc(head,s*.53,.613,.306,.044,.023,amber,10);
   box(head,s*.454,.676,.274,.097,.225,.245,.041,cream).rotation.z=s*.63;
   lock(fringe,[[s*.30,.745,.318],[s*.427,.565,.402],[s*.409,.342,.436],[s*.426,.126,.358]],.095,0x642228,.65);
   lock(fringe,[[s*.318,.702,.351],[s*.387,.51,.458],[s*.365,.392,.481],[s*.391,.24,.439]],.057,0x9f3f26,.65);
 }
 lock(fringe,[[-.078,.77,.395],[-.206,.651,.471],[-.289,.532,.478],[-.386,.421,.454]],.126,0x853028);
 lock(fringe,[[.061,.783,.391],[.18,.631,.47],[.289,.565,.484],[.382,.44,.429]],.133,0x883428);
 lock(fringe,[[.015,.767,.431],[.099,.639,.488],[.133,.527,.509],[.211,.488,.515]],.115,0xaf4221);
 lock(fringe,[[.099,.74,.455],[.02,.627,.515],[-.111,.558,.542],[-.169,.47,.527]],.114,0x8e3021);
 lock(fringe,[[.063,.731,.446],[-.018,.636,.542],[-.117,.531,.563],[-.147,.497,.536]],.027,0xe47531);
 lock(fringe,[[-.069,.739,.425],[-.143,.661,.495],[-.242,.575,.541],[-.284,.546,.522]],.02,0xc95728);
 box(fringe,.305,.541,.515,.114,.028,.021,.009,amber).rotation.z=.7;
 star(fringe,.334,.562,.53,.053,0xffd358);
 star(fringe,.334,.562,.537,.028,0xfff9d1);
 const goggles=joint(head,0,.828,.309);goggles.rotation.x=-.58;
 box(goggles,0,.012,.048,.161,.064,.076,.02,leather);
 box(goggles,0,.024,.089,.148,.029,.026,.008,amber);
 for(const s of [-1,1]){
   const lens=joint(goggles,s*.205,0,0);lens.rotation.y=s*.197;
   disc(lens,0,0,.017,.19,.093,leather,20);
   disc(lens,0,0,.057,.179,.077,brass,20);
   disc(lens,0,0,.097,.164,.028,0xffcb5e,20);
   disc(lens,0,0,.111,.139,.016,0x3e3132,20);
   disc(lens,0,0,.122,.121,.011,sea,20);
   puff(lens,0,0,.121,.118,.118,.038,0x168fa8);
   puff(lens,-.026,.028,.141,.082,.08,.019,0x2abfc4);
   puff(lens,-.038,.046,.16,.054,.021,.005,0xbffff1).rotation.z=.62;
   puff(lens,.03,-.051,.16,.019,.016,.004,0xd3ffff);
   for(let i=0;i<4;i++){
     const a=TAU*i/4;disc(lens,.154*Math.cos(a),.154*Math.sin(a),.115,.009,.01,cream,6)
   }
 }
 // The lenses and bridge are rigid. Bake their local transforms into the
 // head batch without taking the ears, fringe or painted face with them.
 if(expedition){
   const parts:T.Mesh[]=[];
   goggles.traverse(o=>{if(o instanceof T.Mesh)parts.push(o)});
   for(const part of parts)head.attach(part);
   goggles.removeFromParent()
 }
 // Rear leather band and decorative stitching are visible while walking away.
 box(head,0,.534,-.524,.664,.091,.054,.023,leather);
 for(const s of [-1,1]){
   line(head,[[s*.558,.56,.09],[s*.537,.543,-.303],[s*.442,.534,-.474],[s*.299,.534,-.523]],.046,leather);
   line(head,[[s*.245,.973,-.34],[s*.234,.878,-.477],[s*.211,.677,-.539],[s*.18,.331,-.539],[s*.133,.154,-.494]],.006,0xffaa50);
 }
 box(head,0,.538,-.553,.17,.126,.024,.011,amber);box(head,0,.538,-.571,.125,.076,.02,.008,leather);
 if(rival)mapleCrest(head);
 const ears=rival?mapleEars(head,blue):[ear(head,-1,expedition),ear(head,1,expedition)];
 return {ears,fringe,face:makeFace(head,blue,expedition,rival)}
}

function jacket(o:T.Group){
 // Torso coordinates are relative to the hip.
 box(o,0,.222,0,.446,.483,.325,.098,sea,2);
 box(o,0,.27,.005,.435,.387,.347,.089,teal,2);
 box(o,0,.111,0,.49,.179,.378,.051,0x076076);
 box(o,0,.047,0,.5,.058,.387,.022,0x022e4d);
 box(o,0,.061,0,.499,.021,.392,.009,amber);
 box(o,0,.289,.177,.149,.291,.031,.013,cream);
 for(const s of [-1,1]){
   box(o,.099*s,.32,.182,.056,.218,.048,.018,sea).rotation.z=-s*.27;
   box(o,s*.139,.398,.156,.148,.088,.077,.022,0x21c8b7).rotation.z=-s*.28;
 }
 box(o,0,.166,0,.49,.081,.404,.027,leather);
 box(o,0,.166,.211,.12,.083,.045,.009,amber);
 box(o,0,.166,.24,.082,.043,.012,.003,0x783c28);
 box(o,-.01,.31,.217,.049,.428,.03,.012,leather).rotation.z=-.883;
 box(o,-.183,.171,.196,.12,.145,.09,.024,hide).rotation.z=-.12;
 box(o,-.183,.194,.239,.132,.066,.037,.014,0xe58338);
 disc(o,-.18,.18,.263,.019,.014,amber,8);
 // Roll-top satchel, journal, brass fastening.
 box(o,0,.285,-.224,.427,.421,.196,.065,0x542a2a);
 box(o,0,.272,-.254,.386,.374,.188,.053,hide);
 box(o,0,.317,-.344,.384,.145,.059,.026,0xdb823b);
 for(const s of [-1,1]){
   box(o,s*.125,.265,-.352,.04,.325,.044,.017,leather);
   box(o,s*.125,.254,-.379,.055,.033,.015,.006,amber);
 }
 box(o,0,.468,-.266,.495,.123,.134,.043,cream);
 for(const s of [-1,1])box(o,s*.13,.47,-.266,.043,.141,.147,.019,leather);
 box(o,0,.474,0,.56,.142,.494,.068,0x006173,2);
 box(o,0,.522,.023,.563,.132,.523,.056,0x10b7b2,2).rotation.z=-.069;
 box(o,-.177,.455,.198,.138,.119,.122,.05,mint);
 disc(o,-.152,.457,.274,.063,.029,brass,12);disc(o,-.152,.457,.29,.052,.014,0xffd564,12);
 star(o,-.152,.457,.301,.045,0xfff9d1);
}
function makeArm(o:T.Group,s:number){
 const upper=joint(o,.248*s,.387,0);
 box(upper,0,-.089,0,.176,.244,.191,.054,teal,2);
 box(upper,0,-.031,0,.175,.094,.191,.041,0x22bdb5);
 box(upper,0,-.158,0,.183,.062,.197,.026,amber);
 const elbow=joint(upper,0,-.204,0);
 box(elbow,0,-.085,0,.152,.212,.157,.041,cream);
 box(elbow,0,-.132,0,.16,.102,.17,.027,leather);
 box(elbow,0,-.141,0,.164,.025,.173,.009,brass);
 const hand=joint(elbow,0,-.204,0);
 box(hand,0,-.036,0,.158,.15,.166,.061,0x67332b,2);
 box(hand,0,-.067,.006,.153,.104,.167,.046,0x8d4932);
 puff(hand,-s*.071,-.011,.052,.05,.058,.047,hide);
 puff(hand,0,-.034,.087,.039,.028,.006,0xffb779);
 for(let i=-1;i<=1;i++)puff(hand,i*.037,-.073+i*i*.009,.086,.013,.012,.007,cream);
 return {upper,elbow,hand}
}
function makeLeg(o:T.Group,s:number){
 const hip=joint(o,.123*s,0,0);
 box(hip,0,-.092,0,.214,.253,.227,.058,navy);
 box(hip,0,-.179,0,.208,.063,.222,.027,ink);
 const knee=joint(hip,0,-.237,0);
 box(knee,0,-.084,0,.154,.206,.164,.051,0x362b3b);
 box(knee,0,-.107,0,.187,.158,.195,.037,leather);
 box(knee,0,-.074,0,.188,.055,.206,.024,hide);
 box(knee,0,-.044,0,.189,.023,.197,.009,cream);
 const foot=joint(knee,0,-.237,0);
 box(foot,0,-.069,.041,.219,.069,.327,.031,0x34212a);
 box(foot,0,-.008,.044,.219,.127,.324,.051,0x8c4128,2);
 box(foot,0,-.017,.132,.219,.097,.166,.038,hide);
 box(foot,0,.028,.058,.211,.035,.057,.016,0x4b2d2b);
 box(foot,s*.093,.027,.059,.038,.045,.06,.008,amber);
 return {hip,knee,foot}
}

// Tubular ring tail. Adjacent spans share a cross section so it bends
// continuously. Colour changes are kept sharp at the stripe boundaries.
function tailOf(parent:T.Group,blue:boolean,rival:boolean){
 const count=21,n=9,v:number[]=[],c:number[]=[],idx:number[]=[];
 const tail=joint(parent,0,.04,-.175);
 const rings=rival?(blue?[0x23152f,0x623574,0x2d1c42,0xba1543,0x361b46,0xe72746,0xffb345]
                        :[0x291733,0xb3163c,0x341e39,0xe82042,0x40203a,0xff3d35,0xffdb79])
                 :blue?[0x152664,0x2764df,0x132d8c,0x279df1,0x213ca2,0x43b9ff,0xd4f9ff]
                 :[0x8c362a,0xe75722,0x7d3129,0xee6628,0x8b3121,0xf3712c,0xffdeb2];
 for(let i=0;i<count;i++){
   const tint=rings[Math.floor(i/3)];
   for(let j=0;j<2*n;j++){v.push(0,0,0);c.push(...col(tint).toArray())}
   for(let j=0;j<n;j++){
    const a=2*i*n+j,b=2*i*n+(j+1)%n;idx.push(a,b,a+n,b,b+n,a+n)
   }
 }
 const g=geo(v,c,idx),positions=g.getAttribute('position') as T.BufferAttribute;
 const a=mesh(tail,g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
 a.frustumCulled=false;
 const p=Array.from({length:count+1},()=>vec());
 const width=vec(),up=vec(),axis=vec(),point=vec();
 function bend(t:number,run:number,turn:number,bounce:number,seated=0){
   for(let j=0;j<=count;j++){
     const q=j/count;
     const sway=.13*Math.sin(t*2.35-q*3.1)+turn*.1;
     p[j].set((.99-.14*run)*q+sway*q,
         (-.55*q+1.07*q*q+.109*q*Math.sin(t*2.98-q*3.6)+bounce*q*.55)*(1-seated)+seated*.09*q,
         -Math.sin(q*2.25)*(.55+run*.28)+sway*q*.52);
   }
   for(let i=0;i<=count;i++){
    const q=i/count,r=(.106+.092*Math.sin(q*2.52))*(q>.86?Math.sqrt(Math.max(.0008,1-Math.pow((q-.86)/.14,2))):1);
    axis.subVectors(p[Math.min(count,i+1)],p[Math.max(0,i-1)]).normalize();
    width.crossVectors(axis,up.set(0,1,0)).normalize();up.crossVectors(axis,width);
    for(let j=0;j<n;j++){
     const angle=TAU*j/n;
     point.copy(p[i]).addScaledVector(width,r*Math.cos(angle)).addScaledVector(up,r*Math.sin(angle));
     if(i<count)positions.setXYZ(i*2*n+j,point.x,point.y,point.z);
     if(i>0)positions.setXYZ((i*2-1)*n+j,point.x,point.y,point.z)
    }
   }
   positions.needsUpdate=true;g.computeVertexNormals()
 }
 tail.userData.preserve=true;
 if(blue)tail.scale.x=-1;
 return bend
}
function scarfOf(o:T.Group){
 const links:T.Group[]=[];
 let last=o;
 for(let i=0;i<6;i++){
   const a=joint(last,i?-.108:-.22,i?0:.46,i?0:-.106);
   box(a,-.059,0,0,.137,.126-i*.006,.046,.018,i===5?0x1596a1:0x1ac4b5);
   if(i===4)box(a,-.062,0,0,.034,.109,.049,.012,wool);
   if(i===5)box(a,-.126,0,0,.038,.099,.042,.011,amber);
   links.push(a);last=a
 }
 return links
}

export function buildTraveler(blue=false,duel=false,expedition=false,rival=false){
 const root=new T.Group();root.name='栗子';
 const body=joint(root);body.scale.setScalar(SCALE);
 const pelvis=joint(body,0,.547,0),torso=joint(pelvis),head=joint(torso,0,.553,0);
 const parts=aviator(head,blue,expedition,rival);jacket(torso);
 const legs=[makeLeg(pelvis,-1),makeLeg(pelvis,1)];
 const arms=[makeArm(torso,-1),makeArm(torso,1)];
 const scarf=scarfOf(torso),tail=tailOf(pelvis,blue,rival);
 if(duel){
   // Extend the contrast of the paw pads for the spectator camera.
   for(const {hand} of arms){
     puff(hand,0,-.045,-.012,.094,.1,.095,blue?0x1d408b:0xa34122);
     puff(hand,0,-.04,.092,.045,.032,.008,blue?0x55e7ff:0xffae5f);
     for(let i=-1;i<=1;i++)puff(hand,i*.042,-.09+i*i*.01,.092,.016,.016,.009,wool);
   }
   const base=pelvis.children.find(c=>c.userData.preserve)!;
   base.rotation.y=blue?-.64:.64;
 }
 const dyes=rival?mapleDye(blue):indigo;
 if(blue||expedition||rival)root.traverse(o=>{
   if(!(o instanceof T.Mesh))return;
   if(expedition&&o.geometry===ball)o.geometry=roadBall??=new T.SphereGeometry(1,10,6);
   if((blue||rival)&&!o.material.map&&!o.material.vertexColors){
     const dye=dyes.get(o.material.color.getHex());
     if(dye!==undefined)o.material=getMat(dye)
   }
 });
 // Small inner pieces sit inside the head or body shadow at road scale.
 // Keep the paws, boots, ears and tail casting their distinct silhouettes.
 if(expedition){
   const inner=[parts.fringe,...scarf,...arms.flatMap(a=>[a.upper,a.elbow])];
   for(const joint of inner)for(const o of joint.children)
     if(o instanceof T.Mesh)o.castShadow=false
 }
 // One static batch per joint. No skeleton nodes are merged together.
 const nodes:T.Group[]=[];
 root.traverse(o=>{if(o instanceof T.Group&&!o.userData.preserve)nodes.push(o)});
 for(const bone of nodes){
   const parts=bone.children.filter(o=>o instanceof T.Mesh&&!o.material.map);
   if(!parts.length)continue;
   const tmp=new T.Group();tmp.add(...parts);bake(tmp,expedition);
   for(const m of [...tmp.children]){
     if(m instanceof T.Mesh){
       m.material.emissive=new T.Color(blue?0x181b37:0x291e1c);
       m.material.emissiveIntensity=.33;
     }
     bone.add(m);
   }
 }
 root.userData.dynamic=true;
 return {root,body,pelvis,torso,head,legs,arms,scarf,tail,...parts}
}
export type Traveler=ReturnType<typeof buildTraveler>;
