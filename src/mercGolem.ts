import * as T from 'three';
import {bake,between,clamp,cube,cyl,geo,mesh,mix,PI,smooth,TAU,vec} from './shared';
import type {RingPlayer} from './ringSim';
import type {Merc} from './mercTypes';

// A rock is cut from a specific outline, with a large front facet and two
// broken chamfers. Separate normals make the fracture planes readable even
// at the smallest battle camera size.
const {sin,cos,abs}=Math;
const signs=[-1,1],up=vec(0,1,0);
const vertexStone=new T.MeshLambertMaterial({vertexColors:true});
const crystal=new T.OctahedronGeometry(1);
const angular=[[-.82,.58],[-.32,1],[.39,.9],[.97,.35],[.91,-.44],[.28,-1],[-.58,-.88],[-1,-.28]];
const squat=[[-1,.32],[-.65,.91],[.36,1],[1,.54],[.93,-.58],[.45,-1],[-.58,-.93],[-.97,-.57]];
const slab=[[-1,.02],[-.79,.73],[.11,1],[.87,.78],[1,-.36],[.55,-.89],[-.37,-1],[-.85,-.61]];
const base=[[-1,-1],[-.94,.127],[-.58,.82],[.15,1],[.79,.77],[1,.014],[.97,-1]];
const flash=(x:number,a:number,b:number,c:number,d:number)=>smooth(a,b,x)*smooth(d,c,x);

function mount(o:T.Group,x=0,y=0,z=0){
 const g=new T.Group();g.position.set(x,y,z);o.add(g);return g
}
function pack(g:T.Group,precise=false){
 bake(g,true);
 g.userData.dynamic=true;
 for(let i=g.children.length-1;i>=0;i--){
   const item=g.children[i];
   if(item instanceof T.Mesh)item.userData.regalia=precise;
   if(item instanceof T.Group&&!item.userData.dynamic)g.remove(item)
 }
 return g
}
function rock(o:T.Group,tint:number,x:number,y:number,z:number,w:number,h:number,d:number,outline=angular,bevel=.29,underside?:number){
 const shape=outline.map(([a,b])=>[a,b]);
 const area=shape.reduce((v,p,i)=>{
   const q=shape[(i+1)%shape.length];return v+p[0]*q[1]-p[1]*q[0]
 },0);
 if(area<0)shape.reverse();
 const p:number[]=[],rgb:number[]=[];
 const col=new T.Color(tint),base=underside===undefined?col:new T.Color(underside);
 const face=(a:T.Vector3,b:T.Vector3,c:T.Vector3,value:number)=>{
   const depth=smooth(-.86,.24,(a.y+b.y+c.y)/(3*h));
   const tone=base.clone().lerp(col,depth).multiplyScalar(value);
   for(const v of [a,b,c]){p.push(v.x,v.y,v.z);rgb.push(tone.r,tone.g,tone.b)}
 };
 const n=shape.length;
 const rings=[[-.92,.669],[-.386,.978],[.386,1],[.895,1-bevel]].map(([depth,rad],j)=>
   shape.map(([a,b],i)=>{
     const cut=sin(i*3.47+j*6.163+x*17-y*9);
     const breadth=rad*(1+cut*.043);
     return vec(a*w*breadth,b*h*breadth,d*(depth+cut*(j===3?.036:.137)))
   }));
 const top=vec(-w*.143,h*.079,d),back=vec(.03*w,0,-d);
 for(let i=0;i<n;i++){
   const k=(i+1)%n,shade=.916+.099*sin(i*7.12+x*9+h*14);
   face(top,rings[3][i],rings[3][k],shade*1.11);
   face(back,rings[0][k],rings[0][i],shade*.849);
   for(let j=0;j<3;j++){
     const a=rings[j],b=rings[j+1];
     const light=(j===2?1.02:j===1?.902:.848)*shade;
     face(a[i],a[k],b[i],light);
     face(b[i],a[k],b[k],light*(i%2?.903:1.168));
   }
 }
 return mesh(o,geo(p,rgb),vertexStone,x,y,z)
}
function jewel(o:T.Group,c:number,x:number,y:number,z:number,w:number,h=w,d=w){
 const g=mesh(o,crystal,c,x,y,z);g.scale.set(w,h,d);return g
}
// Value groups carry the silhouette when the portrait is just 150px tall.
// Gold planes catch light above deep terracotta joins. The inset shadow
// across the face and the dark chest stay visible behind moving fists.
const palette=(r:boolean)=>r?{
  r,ore:0x938c9f,face:0xbdb6c6,light:0xcac3d8,deep:0x504764,edge:0x312c43,dark:0x1e192c,
  chassis:0x463d58,plate:0x706582,cuff:0x9c3253,knuckles:0x857991,sole:0x261d37,
  crack:0xff153d,hot:0xff8393,cloth:0x433849,rope:0xb70f37,trim:0xc2bacc,paper:0xffe6e9
}:{
  r,ore:0xf39b20,face:0xffbd36,light:0xffdd76,deep:0x8c3621,edge:0x59212a,dark:0x34212c,
  chassis:0x69403b,plate:0xffad21,cuff:0xb62429,knuckles:0xffbd26,sole:0x6a2f25,
  crack:0xff6008,hot:0xffea65,cloth:0xbc1d22,rope:0xff4031,trim:0xffc639,paper:0xffffdc
};
type Ore=ReturnType<typeof palette>;
const white=0xfff9ec;
function line(o:T.Group,c:number,w:number,p:number[][]){
 const path=new T.CatmullRomCurve3(p.map(([x,y,z])=>vec(x,y,z)));
 return mesh(o,new T.TubeGeometry(path,10,w,6,false),c)
}

// A curled paper seal pinned over the centre ridge, with stacked ink strokes
// following the same three folds as the paper.
function talisman(o:T.Group,c:Ore){
 const tag=mount(o,-.012,.284,.421);tag.rotation.z=.139;
 const paper=c.paper,red=c.r?0xb6001e:0xcb190a;
 const upper=mount(tag,0,.091,-.096);upper.rotation.x=-.963;
 cube(upper,0,0,-.013,.32,.271,.022,c.r?c.deep:0xb75518);
 cube(upper,0,0,0,.284,.253,.023,paper);
 cube(upper,0,.04,.016,.205,.016,.009,red);
 const face=mount(tag,0,-.071,.046);face.rotation.x=-.331;
 cube(face,0,0,-.011,.32,.228,.018,c.r?c.deep:0xb75518);
 cube(face,0,0,0,.286,.215,.024,paper);
 for(const s of signs){
   cube(face,.057*s,.069,.015,.152,.02,.008,red).rotation.z=-s*.616;
   cube(face,.076*s,-.073,.016,.045,.016,.009,red)
 }
 const rune=mount(face,0,.0,.028);
 cube(rune,0,0,0,.116,.116,.012,red).rotation.z=PI*.25;
 cube(rune,0,0,.008,.072,.072,.012,paper).rotation.z=PI*.25;
 gemMark(rune,red,0,0,.019,.027);
 const curl=mount(tag,0,-.215,.082);curl.rotation.x=-.031;
 cube(curl,0,-.007,-.009,.32,.107,.019,c.r?c.deep:0xb75518);
 cube(curl,0,0,0,.286,.089,.023,paper);
 cube(curl,0,.035,.017,.189,.018,.011,red);
 cube(curl,0,.011,.016,.021,.074,.009,red);
 for(const s of signs)cube(curl,s*.051,0,.016,.016,.043,.009,red).rotation.z=s*.532;
 jewel(tag,c.trim,0,.143,-.115,.039,.037,.036);
 return pack(tag,true)
}
function gemMark(g:T.Group,c:number,x:number,y:number,z:number,w:number){
 cube(g,x,y,z,w,w,.009,c).rotation.z=PI*.25
}
// Cut a single opening into a broad lintel. Each ring traces the same
// eight corners clockwise, from the broken rear edge to the inset coals.
function carvedHead(head:T.Group,c:Ore){
 const front=[[-.298,.371],[.354,.279],[.468,.16],[.451,-.185],[.292,-.305],[-.253,-.342],[-.459,-.186],[-.465,.139]];
 const outer=[[-.296,.447],[.312,.359],[.563,.181],[.519,-.223],[.283,-.363],[-.276,-.387],[-.527,-.212],[-.542,.143]];
 const reveal=[[-.325,.091],[.306,.091],[.422,.009],[.415,-.143],[.326,-.214],[-.324,-.214],[-.421,-.15],[-.424,.006]];
 const hollow=[[-.316,.063],[.299,.063],[.386,.002],[.379,-.122],[.305,-.186],[-.308,-.186],[-.38,-.127],[-.391,-.002]];
 const plane=(points:number[][],z:number)=>points.map(([x,y])=>vec(x,y,z));
 const back=plane(front,-.412);
 const wall=outer.map(([x,y],i)=>vec(x,y+.051*sin(i*2.9),-.248+.059*sin(i*3.21)));
 const ridge=outer.map(([x,y],i)=>vec(x+.018*cos(2*i),y+.015*sin(i),.212+.099*cos(i*11)));
 const rim=plane(front,.402),frame=plane(reveal,.402),inner=plane(hollow,.338);
 const p:number[]=[],rgb:number[]=[];
 const triangle=(a:T.Vector3,b:T.Vector3,d:T.Vector3,tone:number,value=1)=>{
   const tint=new T.Color(tone).multiplyScalar(value);
   for(const v of [a,b,d]){p.push(v.x,v.y,v.z);rgb.push(tint.r,tint.g,tint.b)}
 };
 const strip=(a:T.Vector3[],b:T.Vector3[],tone:number,values:number[])=>{
   for(let i=0;i<8;i++){
     const j=(i+1)%8;
     triangle(a[i],b[i],a[j],tone,values[i]);
     triangle(b[i],b[j],a[j],tone,values[i]*(i%2?.89:1.074))
   }
 };
 strip(back,wall,c.ore,[1.12,1.33,.81,.61,.58,.67,.91,1.01]);
 strip(wall,ridge,c.ore,[1.16,1.02,.82,.59,.56,.63,.94,1.18]);
 strip(ridge,rim,c.face,[1.24,1.17,.816,.66,.55,.72,.74,1.08]);
 strip(rim,frame,c.face,[1.06,1.18,.859,.674,.813,.71,.917,1.09]);
 strip(frame,inner,c.edge,[.39,.615,.891,1.54,1.89,1.394,1.066,.495]);
 const voidTone=c.r?0x160f28:0x281322;
 for(let i=0;i<8;i++){
   const j=(i+1)%8;
   triangle(back[i],back[j],vec(.006,.041,-.435),c.ore,.87+.117*sin(i*9));
   triangle(inner[i],vec(0,-.071,.332),inner[j],voidTone,.91+.08*sin(i))
 }
 mesh(head,geo(p,rgb),vertexStone);
 // The crown overhangs its lower stratum. A sheared corner on the
 // left continues into a forked fissure rather than a mirrored trim.
 const fracture=[[-.423,.187],[-.285,.375],[-.202,.356],[-.258,.241],[-.331,.216],[-.407,.145]];
 const chip=fracture.map(([x,y])=>vec(x,y,.404));
 const pivot=vec(-.308,.264,.436);
 const cut:number[]=[],stone:number[]=[];
 for(let i=0;i<chip.length;i++){
   const col=new T.Color(i%3===0?c.ore:c.face).multiplyScalar([.81,1.14,1.11,.84,.9,1.176][i]);
   for(const v of [chip[i],pivot,chip[(i+1)%chip.length]]){
     cut.push(v.x,v.y,v.z);stone.push(col.r,col.g,col.b)
   }
 }
 mesh(head,geo(cut,stone),vertexStone);
 const vein=(path:number[][],w:number)=>{
   for(let i=1;i<path.length;i++){
     const a=path[i-1],b=path[i];
     between(head,vec(a[0],a[1],a[2]),vec(b[0],b[1],b[2]),w*(1-(i-1)/path.length),i===path.length-1?.001:w*(1-i/path.length),c.deep,5)
   }
 };
 vein([[-.206,.354,.413],[-.258,.241,.413],[-.287,.186,.406],[-.228,.094,.405]],.015);
 vein([[-.258,.241,.414],[-.331,.216,.413],[-.407,.145,.407]],.012);
 vein([[.43,-.227,.401],[.337,-.246,.405],[.284,-.316,.406]],.013);
 // Slanted layers stay within the outline of the head. Their broken
 // ends follow the side bevel and show on three-quarter turns.
 for(const s of signs){
   const notch=mount(head,s*.528,-.046,.012);
   notch.rotation.y=s*PI*.5;
   notch.rotation.z=.162*s-.065;
   const layer=[[-1,.161],[-.73,.81],[.14,.984],[.831,.74],[1,-.027],[.634,-.66],[-.053,-.984],[-.875,-.59]];
   rock(notch,c.edge,0,0,0,.301,.056,.028,layer,.135);
   rock(notch,c.crack,.036,0,.006,.224,.023,.034,squat);
   rock(notch,c.ore,0,.077,.001,.293,.074,.047,layer,.163,c.deep);
   rock(notch,c.face,.014,.116,.005,.252,.046,.041,layer);
   rock(notch,c.ore,-.051,-.071,0,.221,.067,.041,slab,.21,c.deep)
 }
}
function ember(g:T.Group,c:Ore){
 // A softly glowing, vertical lozenge. The gradient lives in vertex
 // colours so the eyes keep blinking in the instanced crowd shader.
 const p:number[]=[],rgb:number[]=[],ix:number[]=[];
 const rings=[[.132,.119,.001],[.092,.106,.005],[.065,.096,.008],[.054,.086,.011],[.034,.061,.014]];
 const tones=c.r?[0x160f28,0x541127,0xef1945,0xff796f,0xffd0a6]:[0x281322,0x8e3617,0xff940e,0xffe037,0xfff9bd];
 const n=20;
 for(let j=0;j<rings.length;j++){
   const [rx,ry,z]=rings[j],tint=new T.Color(tones[j]).multiplyScalar(j>1?1.87:1);
   for(let i=0;i<n;i++){
     const a=TAU*i/n,x=cos(a),y=sin(a);
     const round=j<2?.958:.742;
     p.push(rx*Math.sign(x)*abs(x)**round,ry*Math.sign(y)*abs(y)**round,z);
     rgb.push(tint.r,tint.g,tint.b);
     const v=j*n+i,w=j*n+(i+1)%n;
     if(j<rings.length-1)ix.push(v,w,v+n,w,w+n,v+n);
     else ix.push(v,w,rings.length*n)
   }
 }
 p.push(0,.01,.015);rgb.push(2,1.6,c.r?.87:1.25);
 const geometry=geo(p,rgb,ix);
 mesh(g,geometry,vertexStone)
}
function faceRig(body:T.Group,c:Ore){
 const head=mount(body);
 carvedHead(head,c);
 pack(head,true);
 const seal=talisman(head,c);
 const eyes=signs.map(s=>{
   const pit=mount(head,s*.207,-.064,.343);
   const eye=mount(pit);
   ember(eye,c);pack(eye,true);
   const squint=mount(pit);
   line(squint,c.crack,.03,[[-.067,-.019,.009],[0,.039,.011],[.067,-.019,.009]]);
   line(squint,c.hot,.021,[[-.067,-.019,.027],[0,.039,.029],[.067,-.019,.027]]);
   pack(squint,true);return {eye,squint,s}
 });
 return {head,seal,eyes}
}

let halo:T.DataTexture|undefined;
function coreGlow(o:T.Group,c:Ore){
 if(!halo){
   const n=48,pixels=new Uint8Array(n*n*4);
   for(let j=0;j<n;j++)for(let i=0;i<n;i++){
     const d=Math.hypot((i+.5-n*.5)*2/n,(j+.5-n*.5)*2/n);
     pixels.set([255,255,255,Math.round(255*clamp(1-d)**2.5)],4*(i+n*j))
   }
   halo=new T.DataTexture(pixels,n,n);halo.magFilter=T.LinearFilter;halo.minFilter=T.LinearFilter;halo.needsUpdate=true
 }
 const m=new T.MeshBasicMaterial({map:halo,color:c.r?0xff163d:0xff9f28,blending:T.AdditiveBlending,transparent:true,depthWrite:false});
 const g=mesh(o,new T.PlaneGeometry(.794,.794),m,0,.03,.484);
 g.castShadow=g.receiveShadow=false;return g
}
function torso(body:T.Group,c:Ore){
 const yoke=[[-1,1],[.47,.912],[1,.44],[.699,-.211],[-.65,-1],[-1,-.421]];
 const plinth=[[-1,.306],[0,1],[1,.306],[.828,-.656],[0,-1],[-.825,-.656]];
 rock(body,c.dark,0,.001,-.017,.399,.361,.278,squat);
 // Three blocks of interlocking armour expose a Y-shaped molten seam.
 rock(body,c.edge,0,.045,.089,.37,.242,.226,squat);
 for(const s of signs){
   rock(body,c.chassis,s*.183,.148,.157,.188,.161,.216,yoke.map(([x,y])=>[s*x,y]),.278);
   rock(body,c.r?c.deep:c.ore,s*.217,.192,.301,.137,.076,.067,yoke.map(([x,y])=>[s*x,y]),.224,c.chassis);
   rock(body,c.deep,s*.259,.033,-.18,.198,.25,.174,slab).rotation.z=s*.11;
   rock(body,c.deep,s*.17,-.142,-.142,.232,.151,.22,squat);
   between(body,vec(0,.034,.367),vec(.321*s,-.067,.279),.042,.011,c.crack,5);
   between(body,vec(.314*s,-.061,.28),vec(.367*s,-.049,.147),.011,.005,c.crack,5);
   between(body,vec(0,.034,.376),vec(.261*s,-.043,.335),.022,.004,c.hot,5)
 }
 rock(body,c.deep,0,-.111,.189,.289,.148,.182,plinth);
 rock(body,c.chassis,0,-.104,.219,.248,.118,.181,plinth);
 rock(body,c.edge,0,.054,-.286,.239,.237,.126);
 for(const s of signs){
   between(body,vec(0,.068,-.414),vec(.185*s,.171,-.342),.027,.007,c.crack,6);
   between(body,vec(0,.068,-.42),vec(.129*s,.138,-.37),.012,.003,c.hot,5)
 }
 between(body,vec(0,.068,-.417),vec(-.044,-.111,-.364),.026,.004,c.crack,5);
 jewel(body,c.hot,0,.068,-.413,.033,.057,.024);
 between(body,vec(0,.017,.384),vec(0,.267,.344),.033,.01,c.crack,6);
 between(body,vec(0,.023,.403),vec(0,.189,.379),.016,.005,c.hot,6);
 const belt=mount(body,0,-.288,-.009);
 cyl(belt,0,.014,0,.371,.342,.127,12,c.dark).scale.z=.864;
 cyl(belt,0,0,0,.396,.404,.119,12,c.cloth).scale.z=.88;
 for(const s of signs){
   const a=vec(0,0,.338),b=vec(.269*s,.008,.252);
   between(belt,a,b,.063,.071,c.rope,8);
   between(belt,b,vec(.356*s,.008,.118),.071,.061,c.rope,8);
   rock(belt,c.trim,s*.061,0,.356,.049,.072,.062);
   const skirt=mount(belt,s*.344,-.043,-.104);
   skirt.rotation.z=s*.498;
   const panel=[[-1,.942],[1,1],[.739,-.602],[0,-1],[-.983,-.448]];
   rock(skirt,c.trim,0,-.033,0,.04,.205,.226,panel);
   rock(skirt,c.cloth,s*.019,-.017,0,.04,.17,.211,panel)
 }
 if(c.r){
   cyl(belt,0,0,.383,.082,.08,.063,12,c.dark).rotation.x=PI*.5;
   mesh(belt,new T.TorusGeometry(.064,.021,7,18,4.52),c.trim,0,0,.417).rotation.z=1.581
 }else{
   jewel(belt,c.trim,0,0,.383,.069,.089,.057);
   jewel(belt,c.light,0,.009,.426,.031,.04,.019)
 }
 pack(body,true);
 const gem=mount(body,0,.034,.39);
 jewel(gem,c.crack,0,0,0,.097,.119,.076);
 jewel(gem,c.hot,0,0,.026,.076,.094,.069);
 jewel(gem,white,0,0,.061,.041,.067,.042);
 pack(gem,true);
 const glow=coreGlow(body,c);
 const flag=mount(body,0,-.336,.318);
 // The shield-shaped apron swings from the red cord independently.
 const points=[[-.862,1],[.862,1],[1,-.443],[0,-1],[-1,-.443]];
 rock(flag,c.trim,0,-.174,0,.187,.178,.026,points,.132);
 rock(flag,c.cloth,0,-.151,.019,.159,.162,.024,points,.156);
 if(c.r){
   mesh(flag,new T.TorusGeometry(.068,.021,6,14,4.47),c.trim,0,-.157,.059).rotation.z=1.63
 }else{
   for(const s of [-1,0,1])jewel(flag,c.trim,.051*s,s?-.174:-.125,.059,.029,.054,.009).rotation.z=-s*.885;
   gemMark(flag,c.trim,0,-.224,.059,.042)
 }
 pack(flag,true);
 return {gem,glow,flag}
}
function assembly(root:T.Group,c:Ore,s:number){
 const shoulder=mount(root),link=mount(root),fist=mount(root),boot=mount(root),leg=mount(root);
 const plate=[[-.982,-.58],[-.843,.35],[-.102,1],[.664,.64],[1,-.511],[.368,-1]];
 rock(shoulder,c.edge,0,-.028,-.02,.224,.239,.263,plate);
 rock(shoulder,c.chassis,0,.081,0,.255,.217,.279,plate);
 rock(shoulder,c.edge,0,.033,.015,.261,.125,.274,plate);
 rock(shoulder,c.r?c.deep:c.cloth,0,.108,.026,.26,.159,.284,plate);
 rock(shoulder,c.plate,-.02*s,.209,.003,.218,.144,.268,plate,.274,c.deep);
 rock(shoulder,c.trim,.084*s,.242,-.042,.097,.14,.164).rotation.z=-s*.391;
 jewel(shoulder,c.crack,.011,.061,.295,.052,.059,.044);
 pack(shoulder);
 rock(link,c.dark,0,.454,0,.135,.509,.143,squat);
 rock(link,c.deep,0,.475,0,.179,.251,.166,slab);
 cyl(link,0,.667,0,.186,.155,.069,8,c.cuff);
 pack(link);
 // The carpal rock, curled digits and thumb retain different planes as
 // they close, so even in profile the hands read as a pair of boulders.
 const knuckle=[[-.99,.084],[-.767,.771],[-.202,1],[.516,.862],[1,.265],[.811,-.657],[.204,-1],[-.648,-.751]];
 const shape=knuckle.map(([x,y])=>[x*s,y]);
 rock(fist,c.dark,0,.015,-.09,.329,.328,.277,shape);
 // A red cuff sits behind the shadowed lip of the gold hand.
 rock(fist,c.cuff,0,.046,-.15,.404,.365,.162,shape,.135);
 rock(fist,c.trim,0,.048,-.078,.399,.362,.063,shape,.12);
 rock(fist,c.edge,0,.034,-.039,.377,.34,.098,shape,.159);
 rock(fist,c.ore,.021*s,.097,.002,.344,.281,.273,shape,.29,c.deep);
 rock(fist,c.deep,0,-.013,.048,.333,.319,.272,shape);
 rock(fist,c.knuckles,-.007*s,-.037,.103,.313,.311,.252,shape,.29,c.deep);
 for(let i=0;i<3;i++){
   const j=i-1;
   rock(fist,i===1?c.light:c.knuckles,s*.172*j,.208-.033*j*j,.119-.049*j*j,
     .111,.123,.155,angular).rotation.z=-s*j*.217;
 }
 // Mineral seams wrap around the outer edge, where the side-on duel
 // camera can still pick them up when the hands are raised.
 const ridge=vec(s*.321,.054,.086);
 between(fist,vec(.216*s,.133,.261),ridge,.006,.022,c.crack,5);
 between(fist,ridge,vec(s*.336,-.044,.009),.023,.014,c.crack,5);
 between(fist,vec(s*.336,-.044,.009),vec(s*.251,-.152,-.227),.013,.002,c.crack,5);
 between(fist,vec(.243*s,.111,.251),ridge,.001,.012,c.hot,5);
 between(fist,ridge,vec(s*.341,-.041,.014),.012,.005,c.hot,5);
 pack(fist);
 const thumb=mount(fist,-.228*s,.018,.116);
 rock(thumb,c.edge,0,.01,0,.143,.18,.148,squat);
 rock(thumb,c.knuckles,-.007*s,-.018,.025,.134,.15,.143,squat,.28,c.deep);
 pack(thumb);
 const slabs=signs.map(k=>{
   const g=mount(fist,.106*k,.372,0);
   rock(g,k<0?c.plate:c.chassis,0,0,0,.069,.076,.084);
   return pack(g)
 });
 rock(leg,c.dark,0,.53,0,.124,.547,.135);
 rock(leg,c.chassis,0,.508,0,.211,.429,.203,squat);
 rock(leg,c.deep,0,.446,.09,.16,.253,.141,slab);
 cyl(leg,0,.847,0,.131,.163,.149,8,c.crack);
 cyl(leg,0,.827,0,.146,.168,.061,8,c.hot);
 pack(leg);
 // A flat sole and broad basalt toe, broken at the ankle seam.
 rock(boot,c.sole,0,.108,.034,.248,.108,.281,base,.168);
 rock(boot,c.knuckles,0,.163,.052,.247,.111,.269,base,.253,c.deep);
 rock(boot,c.plate,s*.043,.235,.026,.163,.075,.187,slab);
 pack(boot);
 return {s,shoulder,link,fist,thumb,boot,leg,slabs}
}

function bridge(g:T.Group,x:number,y:number,z:number,to:T.Vector3,offset:T.Vector3){
 g.position.set(x,y,z);offset.copy(to).sub(g.position);
 g.scale.y=Math.max(.033,offset.length());g.quaternion.setFromUnitVectors(up,offset.normalize())
}

export function makeGolem(rival:boolean){
 const c=palette(rival),root=new T.Group(),body=mount(root);
 const {head,seal,eyes}=faceRig(body,c);
 const {glow,gem,flag}=torso(body,c);
 const limbs=signs.map(s=>assembly(root,c,s));
 const palm=vec(),offset=vec(),target=vec(),ankle=vec();
 let stride=0,run=0,across=0,forward=0;
 function update(p:RingPlayer,dt:number){
   const state=p as Partial<Merc>&{showcase?:number};
   const a=p.action,u=p.actU,sk=state.skill,v=state.skillU??0;
   const shop=state.showcase!==undefined,phase=state.showcase??0;
   const t=shop?phase*TAU:p.age*3.48+(state.id??0)*2.399;
   const opening=a==='ready',win=a==='win'?smooth(.06,.479,p.actTime):0;
   const lose=a==='lose'?smooth(.052,.51,p.actTime):0;
   const hurt=a==='hurt'?sin(PI*smooth(0,.71,u)):0;
   const intro=opening?1-smooth(.53,.98,u):a==='win'||a==='lose'?smooth(.03,.44,p.actTime):0;
   const delta=-Math.sign(p.x)*.18-p.yaw;
   const yaw=shop?.096:p.yaw+intro*Math.atan2(sin(delta),cos(delta));
   root.position.set(p.x,p.y,p.z);root.rotation.y=yaw;

   // Winding up, throwing weight forward and absorbing the landing are
   // separate beats. The two stone hands contact the ground halfway in.
   const quake=sk==='quake',grab=sk==='grab',swing=sk==='basic';
   const raise=quake?flash(v,0,.273,.329,.495):0;
   const slam=quake?flash(v,.323,.5,.663,1):0;
   const bounce=quake?flash(v,.521,.599,.638,.748):0;
   const scoop=grab?flash(v,0,.257,.356,.49):0;
   const catchHold=grab?flash(v,.212,.46,.548,.757):0;
   const toss=grab?flash(v,.451,.66,.733,1):0;
   const pull=swing?flash(v,0,.26,.28,.464):0;
   const punch=swing?flash(v,.268,.49,.575,1):0;
   const brace=opening?sin(PI*smooth(.074,.676,u)):0;
   const victor=win*(.852+.148*cos(t*2));
   const stamp=win*Math.max(0,sin(p.actTime*5.45))**2;
   // In the market, a raised left gauntlet calls its loose pieces home.
   // The core flares as the fist clenches, with a delayed rock rebound.
   const gather=shop?flash(phase,.018,.31,.422,.694):0;
   const flex=shop?flash(phase,.292,.441,.586,.888):0;
   const tremor=shop?flash(phase,.319,.422,.464,.579):0;
   const charging=clamp(.17+.49*raise+.91*slam+.44*toss+.65*punch+.59*victor+
     (shop?.31+.22*gather+.71*flex:.049*cos(t*2)));
   const speed=Math.hypot(p.vx,p.vz),ease=1-Math.exp(-dt*21);
   if(shop||opening)run=stride=across=forward=0;
   else{
     run=mix(run,clamp(speed/3.35),ease);
     forward=mix(forward,(p.vx*sin(yaw)+p.vz*cos(yaw))/Math.max(speed,.05),ease);
     across=mix(across,(p.vx*cos(yaw)-p.vz*sin(yaw))/Math.max(speed,.05),ease);
     stride+=dt*(6.61+9.32*run)
   }
   const walk=run*sin(stride),step=run*cos(stride);
   const lead=p.arm?1:-1;
   const hip=.914+.021*sin(t)+.064*abs(walk)+.124*stamp-.158*lose-.113*brace-.117*slam
     +.065*raise-.058*pull-.109*scoop+.073*toss+(shop?.012-.056*gather+.024*flex:0);
   const twist=.129*walk+lead*(.457*pull-.518*punch)+(shop?.177-.13*gather+.161*flex:0);
   const lean=.119*run*forward+.158*brace-.178*raise+.431*slam-.168*hurt+.18*punch+.21*scoop-.151*toss+.273*lose;
   body.position.set(.051*walk+.087*twist,hip,-.085*raise+.15*slam+.148*punch-.067*hurt+.127*catchHold);
   body.rotation.set(lean,twist,.119*walk-.304*lose-.132*twist+(shop?.116-.197*flex:0));
   head.position.set(0,.567+.019*sin(t+.38)-.044*slam+.038*toss,.03);
   head.rotation.set(-.159-.581*lean+.236*lose-.073*win+.019*cos(t),
     -.656*sin(yaw)-.761*twist,shop?-.133+.131*gather-.073*flex:-.062*walk+.113*hurt);
   seal.rotation.z=.139+.059*sin(t*2)+.184*punch-.138*slam;
   flag.rotation.set(-.124-.226*abs(step)-.197*slam,0,.132*walk-.344*twist);
   const blink=shop?flash(phase,.723,.745,.756,.791):smooth(.22,.024,abs(t%11.64-8.3));
   for(const {eye,squint,s} of eyes){
     squint.visible=win>.31||slam>.81||tremor>.77;eye.visible=!squint.visible;
     eye.rotation.z=s*((c.r?.166:.026)+.198*raise+.19*punch+.191*pull);
     eye.scale.y=Math.max(.07,(c.r?.862:1)-.932*blink-.896*lose-.14*raise-.112*punch+.087*hurt)
   }
   gem.scale.setScalar(.81+.336*charging);
   glow.scale.setScalar(.719+.61*charging);
   glow.material.opacity=.61+.37*charging;
   for(const {s,shoulder,link,fist,thumb,boot,leg,slabs} of limbs){
     const active=s===lead,left=s<0;
     const shift=s*step,lift=Math.max(0,walk*s);
     const spread=.245+.044*brace+.069*slam+.055*pull+.026*win+(shop?.071:0);
     boot.position.set(s*spread+.15*shift*across,.152*lift+.124*stamp,
       .025+.213*shift*forward-.105*s*twist+.203*lose+(shop?-.098*s:0));
     boot.rotation.set(-.244*lose+.277*lift,.163*s,.094*walk);
     ankle.copy(boot.position);ankle.y+=.179;
     bridge(leg,body.position.x+.204*s,hip-.192,body.position.z-.142*s*twist,ankle,offset);
     const outward=s*(.513+.043*raise+.072*slam+.054*scoop+.024*sin(t));
     shoulder.position.set(body.position.x+outward*cos(twist),hip+.197+.034*sin(t*2+s)+.099*raise-.087*slam+.019*s*walk,
       body.position.z-outward*sin(twist)-.061);
     shoulder.rotation.set(.16*slam,.218*s+twist,-s*(.534+.181*raise+.132*victor)+.061*walk);
     fist.position.set(.641*s-.083*across*shift,hip-.096+.028*sin(t+s)+.072*walk*s,.393-.187*forward*shift-.14*s*twist);
     if(shop){
       if(left)fist.position.set(-.815-.018*gather+.031*flex+.02*sin(t),1.068+.059*sin(t-.37)-.177*gather+.13*flex,.408+.117*gather-.083*flex);
       else fist.position.set(.685+.034*gather-.043*flex,.682+.044*cos(t)+.164*flex,.315+.151*flex)
     }
     if(swing){
       if(active){
         fist.position.lerp(target.set(.772*s,hip+.164,-.214),pull);
         fist.position.lerp(target.set(.106*s,hip+.091,1.116),punch)
       }else{
         fist.position.lerp(target.set(.466*s,hip+.145,.634),pull);
         fist.position.lerp(target.set(.695*s,hip-.043,-.021),punch)
       }
     }
     if(grab){
       fist.position.lerp(target.set(.839*s,.564,.488),scoop);
       fist.position.lerp(target.set(.314*s,.747,.924),catchHold);
       fist.position.lerp(target.set(.618*s,1.408,.689),toss)
     }
     if(quake){
       fist.position.lerp(target.set(.72*s,1.844,-.168),raise);
       fist.position.lerp(target.set(.411*s,.364+.08*bounce,.921),slam)
     }
     fist.position.lerp(target.set(.54*s,.824,.537),brace);
     fist.position.lerp(target.set(.771*s,1.58+.18*s*sin(t),.288),victor);
     fist.position.lerp(target.set(.517*s,.349,.427),lose);
     fist.rotation.set(-.159-.143*sin(t+s)+.42*slam-.323*raise+.109*punch,
       s*(-.377+.267*slam+.104*raise)+twist*.42,s*(.092+.341*raise+.167*slam+.174*victor)+(shop&&left?.381+.347*flex:0));
     const scale=.891+.088*raise+.083*punch+.084*slam+(shop&&left?.064+.037*flex:0);
     fist.scale.setScalar(scale);
     thumb.rotation.set(.087*sin(t),-.269*s,.554*s*(1-scoop));
     thumb.position.x=-s*(.236+.073*scoop+.047*gather);
     for(let i=0;i<slabs.length;i++){
       const shard=slabs[i],wave=sin(2*t+i*PI+s);
       const loft=.364+.165*raise+.089*victor+(shop&&left?.138-.154*gather+.081*flex:0);
       shard.position.set((i?1:-1)*(.122+.051*wave),loft+.036*wave+.046*i,-.039+.064*cos(t+PI*i));
       shard.rotation.set(.55*cos(t+i),t+s,2*t+i*.72);
       shard.scale.setScalar(.65+.171*charging+.248*raise+(shop&&left?.177:0))
     }
     bridge(link,shoulder.position.x,shoulder.position.y,shoulder.position.z,fist.position,offset);
     if(active)palm.copy(fist.position)
   }
   root.localToWorld(palm)
 }
 return {root,palm,update}
}

