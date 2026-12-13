import * as T from 'three';
import {mesh,vec,TAU} from './shared';

// These dyes are applied to the traveller's raw cloth and leather, before
// baking each joint. Shared materials and the other guild stay untouched.
const ink=0x24182e,shade=0x3c2147,berry=0x89153d,ruby=0xd51b3e,fire=0xff4933;
const metal=0xfda72a,light=0xffdc73,night=0x191329;
const uniform:[number,number][]=[
 [0x392136,night],[0x262234,ink],[0xfdf2cc,light],[0xffe6af,0xffcb76],
 [0x078c94,shade],[0x084d68,night],[0x076076,0x391933],[0x022e4d,0x811237],
 [0x22bdb5,0xa31f45],[0x21c8b7,0xfb3d32],[0x006173,berry],[0x10b7b2,ruby],
 [0x2ad5c2,fire],[0x1596a1,berry],[0x1ac4b5,0xf62c36],[0x284161,0x292039],
 [0x78402d,ink],[0xb76132,0x591d38],[0x542a2a,0x461330],[0x783c28,night],
 [0x34212a,0x161426],[0x8c4128,0x3f2546],[0x362b3b,ink],[0x4b2d2b,berry],
 [0x67332b,0x441935],[0x8d4932,0xa51636],[0xa34122,0xc81833],[0x1d408b,0x472453],
 [0x55e7ff,0xff7a62],[0xe58338,ruby],[0xffaa50,0xff9a4f]
];
const brawler=new Map<number,number>([...uniform,
 [0xc04121,berry],[0x9b3024,night],[0xb63b23,0xa40f32],
 [0x71302a,0x9c563e],[0x642228,0xad6f50],[0x9f3f26,0xf8ac60],[0x853028,0xffdda0],
 [0x883428,0xffcd85],[0xaf4221,0xffe5b3],[0x8e3021,0xffebb2],[0xe47531,0xffffef],[0xc95728,0xfff8d7],
 [0x168fa8,0xc63b0d],[0x2abfc4,0xff8a15],[0xbffff1,0xfff9cd],[0xd3ffff,light]
]);
const trickster=new Map<number,number>([...uniform,
 [0xc04121,0x3b184c],[0x9b3024,fire],[0xb63b23,0x741946],
 [0xffe6af,0xc62347],[0x71302a,0x521538],[0x642228,0x7d1840],[0x9f3f26,0xff5550],
 [0x853028,0xb51b41],[0x883428,0xc82b58],[0xaf4221,0xec2654],[0x8e3021,0xff4362],
 [0xe47531,0xffb874],[0xc95728,0xff9666],
 [0x168fa8,0xc31146],[0x2abfc4,0xff3756],[0xbffff1,0xffe6b2],[0xd3ffff,light]
]);

export function mapleDye(winged:boolean){return winged?trickster:brawler}

function cabochon(parent:T.Group,x:number,y:number,z:number,r:number,color:number){
 const m=mesh(parent,new T.SphereGeometry(1,12,8),color,x,y,z);
 m.scale.set(r,r,.4*r)
}

// A curled horn has a broad base, a dark middle and a gilded tip. All
// bands share their rim, so the outline stays closed even at an oblique angle.
function horn(ear:T.Group,sign:number){
 const rings=[
   [0,-.04,0,.151],[.014,.042,.005,.161],[.022,.069,.009,.166],
   [.035,.104,.016,.155],[.045,.16,.022,.132],[.041,.217,.022,.119],
   [.023,.263,.019,.106],[-.006,.311,.01,.091],[-.049,.351,0,.074],
   [-.098,.389,-.012,.051],[-.167,.431,-.018,.009],[-.175,.432,-.018,.001]
 ];
 const path=rings.map(([x,y,z])=>vec(x*sign,y,z));
 const hues=[berry,metal,light,night,ink,shade,ink,metal,light,0xffce65,0xffeab7];
 const sides=12,verts:number[]=[],indices:number[]=[],colors:number[]=[];
 for(let i=0;i<rings.length-1;i++){
   const tint=new T.Color(hues[i]);
   for(const j of [i,i+1]){
     const tangent=path[Math.min(path.length-1,j+1)].clone().sub(path[Math.max(j-1,0)]).normalize();
     const side=vec(tangent.y,-tangent.x,0).normalize(),front=side.clone().cross(tangent);
     for(let k=0;k<sides;k++){
       const angle=TAU*k/sides,r=rings[j][3];
       const pos=path[j].clone().addScaledVector(side,r*Math.cos(angle)).addScaledVector(front,.93*r*Math.sin(angle));
       verts.push(pos.x,pos.y,pos.z);colors.push(tint.r,tint.g,tint.b);
       if(i===j){
         const a=i*2*sides+k,b=i*2*sides+(k+1)%sides;
         indices.push(a,a+sides,b,b,a+sides,b+sides)
       }
     }
   }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 geo.setIndex(indices);geo.computeVertexNormals();
 mesh(ear,geo,new T.MeshLambertMaterial({vertexColors:true}));
 cabochon(ear,.014*sign,.051,.157,.051,0xef3434)
}

// Layered, swept-back feathers ride the animated ear joint. Both faces
// carry red lacquer so the silhouette reads when running away from camera.
function wing(ear:T.Group,sign:number){
 const fan=new T.Group();ear.add(fan);fan.rotation.y=sign*.58;fan.rotation.x=-.26;
 const blade=new T.Shape();
 blade.moveTo(-.084,-.044);
 blade.bezierCurveTo(-.115,.08,-.053,.18,.082,.28);
 blade.quadraticCurveTo(.152,.338,.184,.441);
 blade.bezierCurveTo(.241,.184,.18,-.034,.041,-.055);
 blade.closePath();
 const cut=new T.ExtrudeGeometry(blade,{depth:.057,bevelSegments:1,bevelThickness:.009,bevelSize:.008,curveSegments:5});
 for(const [x,y,angle,size,z] of [[-.044,.014,.24,1,0],[.044,-.006,-.29,.87,-.047],[.069,-.042,-.84,.68,-.08]]){
   const plume=new T.Group();fan.add(plume);
   plume.position.set(sign*x,y,z);plume.rotation.z=angle*sign;
   plume.scale.set(size,size,1);
   // Turn the double-sided ornament to avoid a negative scale during baking.
   if(sign<0)plume.rotation.y=Math.PI
   mesh(plume,cut,night,0,0,-.028);
   const inner=mesh(plume,cut,ruby,.004,.018,-.042);inner.scale.set(.84,.9,1.48);
   const vane=mesh(plume,cut,fire,.023,.058,-.053);vane.scale.set(.52,.72,1.86)
 }
 cabochon(ear,.013*sign,.018,.105,.114,metal);
 cabochon(ear,.013*sign,.018,.132,.086,night);
 cabochon(ear,.013*sign,.018,.158,.055,fire)
}

export function mapleEars(head:T.Group,winged:boolean){
 return [-1,1].map(s=>{
   const pivot=new T.Group();pivot.position.set(.366*s,.836,-.052);head.add(pivot);
   if(winged)wing(pivot,s);else horn(pivot,s);
   return pivot
 })
}

// The back occupies most of the character in a chase. Repeat the guild
// crest there, above the satchel and between the hood's stitched seams.
export function mapleCrest(head:T.Group){
 const pin=new T.Group();head.add(pin);pin.position.set(0,.558,-.595);pin.rotation.y=Math.PI;
 const shape=new T.Shape();
 const half=[[0,.97],[.19,.47],[.4,.61],[.33,.16],[.73,.45],[.71,.19],[1,.18],[.84,-.09],[.95,-.22],[.42,-.49],[.51,-.66],[.09,-.6],[.065,-.91]];
 shape.moveTo(0,.97);
 for(const [x,y] of half.slice(1))shape.lineTo(x,y);
 for(let i=half.length-1;i>0;i--)shape.lineTo(-half[i][0],half[i][1]);
 shape.closePath();
 const leaf=new T.ExtrudeGeometry(shape,{depth:.012,bevelEnabled:false});
 const medallion=mesh(pin,new T.CylinderGeometry(.208,.208,.035,16),ink);
 medallion.rotation.x=Math.PI/2;
 mesh(pin,new T.TorusGeometry(.191,.016,5,20),metal,0,0,.018);
 mesh(pin,leaf,light,0,.004,.024).scale.set(.174,.174,1);
 mesh(pin,leaf,ruby,0,.005,.039).scale.set(.118,.118,1)
}
