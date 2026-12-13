import * as T from 'three';
import {bake,between,cyl,cube,geo,mesh,vec,PI,smooth} from './shared';
import {foxMask} from './mercFoxMask';
import type {Role} from './mercTypes';

const ball=new T.SphereGeometry(1,16,10),bead=new T.SphereGeometry(1,9,6),eyeShape=new T.SphereGeometry(1,15,8);
const rock=new T.DodecahedronGeometry(1,0),facet=new T.IcosahedronGeometry(1,1);
const {sin,cos}=Math;
const white=0xfff8ef,ink=0x291827;
export function part(o:T.Group,x=0,y=0,z=0){
 const g=new T.Group();g.position.set(x,y,z);o.add(g);return g
}
// Use this on an animated pivot after attaching its static decoration.
// Protect the pivot when its parent is packed.
export function finish(g:T.Group,precise=false){
 bake(g,true);g.userData.dynamic=true;
 // Packed decorations no longer need their empty construction transforms.
 for(let i=g.children.length-1;i>=0;i--){
   const child=g.children[i];if(!child.userData.dynamic&&child instanceof T.Group)g.remove(child)
 }
 if(precise)for(const m of g.children)if(m instanceof T.Mesh)m.userData.regalia=true;
 return g
}
export function oval(o:T.Group,c:number,x:number,y:number,z:number,r:number,h=r,d=r,cut=false){
 const m=mesh(o,cut?(r>.25?facet:rock):(r>.127?ball:r>=.048&&d<.054?eyeShape:bead),c,x,y,z);
 m.scale.set(r,h,d);return m
}
export function gem(o:T.Group,c:number,x:number,y:number,z:number,r:number){
 const m=cube(o,x,y,z,r,r,.021,c);m.rotation.z=PI*.25;return m
}
export function torus(o:T.Group,c:number,x:number,y:number,z:number,r:number,t:number){
 return mesh(o,new T.TorusGeometry(r,t,6,16),c,x,y,z)
}
export function moon(o:T.Group,c:number,x:number,y:number,z:number,r:number){
 const m=mesh(o,new T.TorusGeometry(r,r*.28,6,14,4.48),c,x,y,z);m.rotation.z=1.64;return m
}
function stroke(o:T.Group,c:number,r:number,...p:number[][]){
 const path=new T.CatmullRomCurve3(p.map(([x,y,z])=>vec(x,y,z)));
 return mesh(o,new T.TubeGeometry(path,8,r,5,false),c)
}
export type AnimalRole=Exclude<Role,'duck'|'panda'|'stone'>;
export function paints(role:AnimalRole,r:boolean){
 const badger=role==='chestnut';
 const [fur,coat,band,dark]=({
   ring:[0xd65824,0x854227,0xff8217,0x512a24],
   chestnut:[0x565260,0x3e3747,0x97223e,0x272132],
   turtle:[0xb6d94d,0x197f71,0xffc333,0x234d41],
   deer:[0xd88a45,0x274fc0,0x428af6,0x693927],
   rabbit:[0xfff1de,0xef5461,0xff904d,0xb05a3b],
   fox:[0xfff6e5,0x104f3f,0x1c8263,0x072e2d],
 } as const)[role];
 const violet=role==='fox';
 return {fur:r?({chestnut:0x55515d,ring:0x676477,turtle:0xa6a7ac,deer:0xc2bfc3,rabbit:0xeeeaf0,fox:0xe1dfed})[role]:fur,
  coat:r?0x383344:coat,band:r?(violet?0x81479f:0x99203d):band,dark:r?0x292333:dark,
  trim:r?0xbdb6c3:0xffbd3c,shine:r?0xfff2fb:0xffe994,cream:r?0xfff2ef:white,
  spark:r?(violet?0xd464ff:0xff243f):violet?0xa2ff48:0xffd034,r,badger}
}
export type Paints=ReturnType<typeof paints>;

export function animalHead(o:T.Group,role:AnimalRole,c:Paints){
 const {r,fur,coat,band,dark,trim,cream,shine,spark,badger}=c;
 const ring=role==='ring',fox=role==='fox',deer=role==='deer',rabbit=role==='rabbit';
 const turtle=role==='turtle',head=part(o);
 const chin=turtle?(r?0xe0dde0:0xe4f276):cream;
 const tusk=ring||badger||fox;
 const inn=r?0xaa8e9c:0xff9a82;
 // Brow tapers towards the crown. Cheek tufts break the silhouette below it.
 const skull=oval(head,fur,0,.03,0,.53,.456,.471);
 {
   skull.geometry=skull.geometry.clone();
   const v=skull.geometry.getAttribute('position');
   for(let i=0;i<v.count;i++){
     const w=1-.134*v.getY(i);
     v.setXYZ(i,v.getX(i)*w,v.getY(i),v.getZ(i)*w);
   }
   skull.geometry.computeVertexNormals();
   oval(head,chin,0,-.139,.088,.518,.286,.404);
 }
 if(badger)oval(head,cream,0,.092,.01,.192,.411,.475);
 if(deer)oval(head,cream,0,.198,.022,.069,.29,.45);
 const ears:T.Group[]=[];
 for(const s of [-1,1]){
   const x=s*.41;
   if(!turtle){
     oval(head,chin,s*.328,-.114,.219,.213,.134,.167);
     if(!deer)for(let i=0;i<2;i++)between(head,vec(s*.343,-.146+.062*i,.161),vec(s*(.55+.04*i),-.135+.081*i,.122),.139,.006,chin,7);
   }
   if(badger){
     oval(head,dark,x,.315,-.06,.137,.148,.105);
     oval(head,inn,x,.315,.012,.09,.105,.047);
     oval(head,dark,s*.26,.059,.298,.148,.258,.108).rotation.z=-s*.955;
   }
   if(ring||fox){
     const ear=part(head,x*.947,.278,-.055);
     const h=fox?.423:.312;
     between(ear,vec(0,-.086,0),vec(0,h,0),.207,.025,cream,8).scale.z=.73;
     between(ear,vec(0,-.051,.122),vec(0,h-.049,.037),.128,.01,inn,7).scale.z=.62;
     for(let j=0;j<2;j++)between(ear,vec(.094*s,.03+j*.043,.044),vec(.18*s,.113+j*.073,.024),.053,.002,cream);
     ear.rotation.z=-s*(fox?.24:.48);
     if(ring){
       oval(head,dark,s*.287,-.053,.315,.123,.171,.087).rotation.z=-s*.51;
       oval(head,cream,s*.356,-.103,.361,.086,.129,.054).rotation.z=-s*.79;
     }
   }
   if(rabbit){
     const ear=part(head,(s>0?.232:.197)*s,.298,-.106);
     // A tapering ear with the far ear folding halfway. Inset velvet
     // follows the bend of the white margin and stays visible from above.
     const rows=[[0,.073],[.16,.131],[.36,.158],[.514,.144],[.641,.092],[.703,.002]];
     const bent=s>0;
     for(const inset of [false,true]){
       const points:number[]=[],triangles:number[]=[];
       const count=14;
       for(let j=0;j<rows.length;j++){
         const [rise,width]=rows[j],t=inset?.029+rise*.838:rise;
         const bend=bent?Math.max(0,(t-.257)/.446)*2.12:0;
         const y=bend?.257+sin(bend)*.21:t;
         const x=.21*(1-cos(bend));
         for(let k=0;k<count;k++){
           const a=k*2*PI/count,l=cos(a)*width*(inset?.56:1),d=sin(a)*width*.59;
           points.push(x+l*cos(bend),y-l*sin(bend),d+(inset?.009:0));
           if(!j)continue;
           const b=(j-1)*count+k,e=(j-1)*count+(k+1)%count;
           triangles.push(b,b+count,e,e,b+count,e+count);
         }
       }
       mesh(ear,geo(points,[],triangles),inset?inn:fur);
     }
     if(s>0){
       // A little embroidered flower clasp anchors the folded ear.
       const flower=part(ear,.066,.213,.143);
       for(let j=0;j<5;j++)oval(flower,band,.081*cos(.4+j*PI*.4),.081*sin(.4+j*PI*.4),0,.072,.076,.042);
       oval(flower,trim,0,0,.044,.069,.069,.022)
     }
     finish(ear);ears.push(ear)
   }
   if(deer){
     const ear=part(head,s*.451,.135,-.089);
     between(ear,vec(-s*.041,-.015,0),vec(s*.118,.085,0),.119,.177,dark,7);
     between(ear,vec(s*.118,.085,0),vec(s*.292,.202,-.044),.177,.006,dark,7);
     oval(ear,inn,s*.128,.093,.106,.157,.088,.083,true).rotation.z=s*.51;
     const a=vec(s*.236,.331,-.056),b=vec(s*.461,.537,-.057),d=vec(s*.546,.719,-.023);
     between(head,a,b,.095,.074,trim);
     between(head,b,d,.082,.046,trim);
     between(head,d,vec(s*.452,.867,-.009),.045,.003,shine);
     between(head,b,vec(s*.307,.816,.052),.073,.012,trim);
     between(head,b,vec(s*.694,.611,-.006),.065,.009,trim);
     for(const [x,y,z] of [[.33,.18,.336],[.382,.128,.31],[.321,.11,.375]])oval(head,cream,x*s,y,z,.022);
   }
   if(!badger&&!(fox&&s===1)){
     const blush=part(head,s*.319,-.117,.407);blush.rotation.y=.56*s;
     oval(blush,r?0xd98e95:0xff9081,0,0,0,.076,.033,.016);
   }
 }
 if(ring){
   // Raised visors rest on the forehead.
   const strap=cyl(head,0,.291,0,.428,.483,.101,24,dark);strap.scale.z=.91;
   const mount=part(head,0,.33,.324);
   mount.rotation.x=-.59;
   cube(mount,0,0,.064,.272,.056,.055,trim);
   for(const s of [-1,1]){
     const lens=part(mount,s*.20,0,.02);lens.rotation.y=.3*s;
     cyl(lens,0,0,.019,.182,.194,.127,16,dark).rotation.x=PI/2;
     torus(lens,trim,0,0,.086,.146,.034);
     oval(lens,r?0x8c1233:0xbd400c,0,0,.087,.134,.134,.047);
     oval(lens,spark,0,-.054,.123,.093,.052,.014);
     oval(lens,white,-.044,.051,.134,.038,.018,.009).rotation.z=.62;
   }
 }
 if(turtle){
   const helmet=part(head,0,.264,-.052),brass=r?0x4e4753:0x93492b;
   helmet.rotation.x=-.096;
   oval(helmet,brass,0,.009,0,.595,.39,.557);
   cyl(helmet,0,-.03,0,.566,.649,.127,20,brass);
   cyl(helmet,0,-.094,0,.65,.659,.042,20,trim);
   cyl(helmet,0,.091,0,.58,.598,.034,20,trim).scale.z=.958;
   for(const s of [-1,1])for(const a of [.31,.753]){
     const rivet=part(helmet,s*.615*sin(a),-.036,.611*cos(a));
     rivet.rotation.y=s*a;
     oval(rivet,shine,0,0,0,.026,.026,.018)
   }
   torus(helmet,trim,0,.4,0,.102,.049);
   cyl(helmet,0,.369,0,.144,.19,.041,12,trim);
   gem(helmet,trim,0,.057,.612,.146);gem(helmet,coat,0,.057,.635,.088);
   for(const s of [-1,1]){
     const g=part(helmet,s*.472,-.205,-.015);g.rotation.z=s*.23;
     cube(g,0,0,0,.168,.309,.434,brass);
     cube(g,0,-.138,0,.188,.052,.444,trim)
   }
 }
 if(fox){
   foxMask(head,r);
   between(head,vec(-.482,.135,.015),vec(-.522,-.056,.022),.019,.043,trim);
   oval(head,trim,-.516,.064,.014,.049);
 }
 {
   oval(head,chin,0,-.094,.459,.171,.112,.081);
   if(turtle)for(const s of [-1,1])oval(head,dark,s*.051,-.047,.535,.009,.017,.007);
   else{
     oval(head,rabbit?0xd45967:ink,0,-.049,.541,.058,.035,.027);
     oval(head,cream,-.014,-.041,.565,.016,.009,.004);
   }
 }
 const z=.548;
 stroke(head,ink,.009,[-.093,-.104,z-.021],[-.045,-.124,z-.005],[0,-.106,z],[.045,-.124,z-.005],[.095,-.093,z-.021]);
 if(tusk)cyl(head,.069,-.13,z-.006,.019,.002,.042,6,cream);
 finish(head,true);
 const mouth=part(head,0,-.145,z-.005);
 oval(mouth,ink,0,0,0,.066,.059,.009);
 oval(mouth,0xf56b65,0,-.02,.007,.044,.026,.006);
 finish(mouth,true);
 const eyes=(fox?[-1]:[-1,1]).map(s=>{
   const g=part(head,s*.221,.014,badger?.45:.425);
   g.rotation.y=s*.42;
   const ball=part(g),iris=r?(fox?0xae57ea:0xb62138):fox?0x197655:0x884323;
   oval(ball,ink,0,0,0,.115,.118,.038);
   oval(ball,white,0,-.006,.007,.105,.107,.041);
   oval(ball,iris,-.009*s,0,.042,.076,.097,.017);
   oval(ball,ink,-.011*s,.013,.049,.054,.072,.016);
   oval(ball,r?spark:fox?0x71eea3:0xffb344,-.015*s,-.067,.056,.042,.021,.009);
   oval(ball,white,-.034,.046,.065,.027,.027,.009);
   oval(ball,white,.017,-.023,.065,.011);
   if(fox||rabbit)between(ball,vec(.063*s,.063,.029),vec(.143*s,.111,.011),.024,.001,ink);
   finish(ball,true);
   const brow=part(g,0,.126,.024);
   oval(brow,r?ink:dark,0,0,.024,.138,r?.025:.017,.015);
   finish(brow,true);
   const smile=part(g);
   stroke(smile,ink,.016,[-.084,-.014,.016],[0,.041,.035],[.084,-.014,.016]);
   finish(smile,true);
   return {ball,brow,smile,s}
 });
 function express(t:number,walk:number,joy:number,flop:number,strike:number,hurt:number,wink=0){
   const blink=smooth(.064,.012,Math.abs((t+.33)%3.74-2.51));
   mouth.visible=joy>.25||hurt>.14||strike>.53;
   for(const {ball,brow,smile,s} of eyes){
     smile.visible=joy>.42||s<0&&wink>.54;ball.visible=!smile.visible;
     ball.scale.y=Math.max(.07,(r?.816:1)-(s<0?wink*.71:0)-.926*blink-.92*flop-.17*strike+.18*hurt);
     ball.rotation.z=r?.315*s:0;
     brow.rotation.z=s*((r?.42:.134)+.24*strike-.44*flop);
     brow.position.y=(r?.078:.148)-.04*strike+.018*hurt;
     brow.visible=joy<.2&&(r||strike>.18||hurt>.2||flop>.2)
   }
   ears.forEach((g,i)=>g.rotation.set(-.164+.13*sin(t*5-i)+.143*walk+.26*flop,0,(i?-1:1)*(.28+.29*flop+.13*walk)))
 }
 return {head,express};
}

