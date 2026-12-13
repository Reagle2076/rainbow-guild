import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {bake,clamp,cyl,geo,mesh,mix,PI,smooth,TAU,vec} from './shared';
import type {RingPlayer} from './ringSim';

const lemon=0xffdc3e,light=0xffea61,honey=0xffad0c,shoe=0xff791c;
const felt=0x202034,ink=0x100f1e,plum=0x8c1533,red=0xe92e39,gold=0xffbe37;
const velvet=0x36333f,shadow=0x191824,scarlet=0x521e36,vermilion=0x9d1836,gilt=0xe5dfe6;
const ball=new T.SphereGeometry(1,20,14),button=new T.SphereGeometry(1,12,8);
function group(parent:T.Group,x=0,y=0,z=0){
 const o=new T.Group();parent.add(o);o.position.set(x,y,z);return o
}
function oval(o:T.Group,c:number,x:number,y:number,z:number,w:number,h:number,d:number){
 const m=mesh(o,Math.max(w,h,d)>.18?ball:button,c,x,y,z);
 m.scale.set(w,h,d);return m
}
function pad(o:T.Group,c:number,x:number,y:number,z:number,w:number,h:number,d:number,r=.02){
 return mesh(o,new RoundedBoxGeometry(w,h,d,2,r),c,x,y,z)
}
function shell(o:T.Group,c:number,profile:number[][]){
 return mesh(o,new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),40),c)
}
function jewel(o:T.Group,x:number,y:number,z:number,r:number){
 const p=new T.Shape();
 for(let i=0;i<10;i++){
   const a=PI*.5+i*PI*.2,d=i%2?r*.48:r;
   if(i)p.lineTo(d*Math.cos(a),d*Math.sin(a));else p.moveTo(0,r)
 }
 p.closePath();
 return mesh(o,new T.ExtrudeGeometry(p,{depth:.006,bevelSegments:1,bevelThickness:.004,bevelSize:.004}),gold,x,y,z)
}

// Silver crescent and wine band on a charcoal hat.
function shadowHat(hat:T.Group){
 shell(hat,shadow,[[0,-.045],[.44,-.042],[.605,-.017],[.637,-.003]]).scale.z=.958;
 shell(hat,gilt,[[.637,-.003],[.636,.017]]).scale.z=.958;
 shell(hat,scarlet,[[.636,.017],[.621,.035],[.48,.022],[0,.01]]).scale.z=.958;
 shell(hat,velvet,[[.45,.007],[.467,.036],[.443,.216],[.441,.294],[.418,.346],[.376,.366],[.326,.357],[.252,.32],[.16,.311],[0,.309]]).scale.z=.963;
 shell(hat,vermilion,[[.443,.284],[.437,.312],[.421,.342],[.407,.353]]).scale.z=.963;
 shell(hat,vermilion,[[.468,.018],[.475,.029],[.464,.161],[.449,.173]]).scale.z=.963;
 shell(hat,0x342040,[[.475,.061],[.471,.124]]).scale.z=.963;
 const pin=group(hat,-.128,.134,.45);pin.rotation.y=-.28;
 oval(pin,shadow,0,0,.005,.112,.111,.023);
 const crescent=new T.TorusGeometry(.074,.021,7,23,4.58);
 mesh(pin,crescent,gilt,0,0,.032).rotation.z=1.57;
 const stamp=mesh(hat,crescent,0xbfb5c5,0,.331,0);
 stamp.rotation.set(-PI/2,0,1.57);stamp.scale.setScalar(1.74);
}

function makeHat(head:T.Group,rival:boolean){
 const hat=group(head,0,.319,0);
 if(rival){shadowHat(hat);bake(hat,true);return hat}
 shell(hat,ink,[[0,-.045],[.44,-.042],[.605,-.017],[.637,-.003],[.636,.015],[.621,.027],[.48,.014],[0,.01]]).scale.z=.958;
 shell(hat,felt,[[.45,.007],[.467,.036],[.443,.216],[.441,.294],[.418,.346],[.376,.366],[.326,.357],[.252,.32],[.16,.311],[0,.309]]).scale.z=.963;
 shell(hat,0x414059,[[.443,.284],[.437,.312],[.421,.342],[.407,.353]]).scale.z=.963;
 shell(hat,plum,[[.468,.018],[.475,.029],[.464,.122],[.449,.134]]).scale.z=.963;
 shell(hat,red,[[.476,.046],[.468,.11]]).scale.z=.963;
 const pin=group(hat,-.289,.102,.36);
 pin.rotation.y=-.646;
 pad(pin,0xf6a628,.069,-.066,0,.035,.119,.024).rotation.z=.76;
 oval(pin,ink,0,0,0,.093,.093,.022);
 mesh(pin,new T.TorusGeometry(.074,.015,8,24),gold,0,0,.018);
 oval(pin,0x159da3,0,0,.014,.063,.063,.024);
 oval(pin,0xd3ffef,-.017,.02,.036,.014,.025,.006).rotation.z=-.66;
 bake(hat,true);return hat
}

// Lay a domino mask along the sculpted cheeks. Its tips rise over the temples.
function domino(head:T.Group){
 const border=(a:number,t:number)=>{
   const side=Math.abs(a),arch=Math.sin(Math.min(PI,side*3.1));
   const y=mix(-.037-.069*arch,.069+.06*arch+.09*side**2,t);
   const k=y/.496,r=Math.sqrt(1-k*k)*(1-.113*k)+.027;
   return [.558*r*Math.sin(a),y,.517*r*Math.cos(a)]
 };
 function strip(lo:number,hi:number,c:number){
   const pos:number[]=[],ix:number[]=[];
   for(let i=0;i<=28;i++){
     const a=2.43*(i/28-.5),k=i*2;
     pos.push(...border(a,lo),...border(a,hi));
     if(i)ix.push(k-2,k,k+1,k-2,k+1,k-1)
   }
   mesh(head,geo(pos,[],ix),c)
 }
 strip(0,.91,shadow);strip(.91,1,scarlet)
}

function makeFace(body:T.Group,rival:boolean){
 const head=group(body);
 const face=mesh(head,new T.SphereGeometry(1,40,26),rival?0x575360:lemon);
 // Full, round cheeks taper gently into the crown.
 const v=face.geometry.getAttribute('position');
 for(let i=0;i<v.count;i++){
   const y=v.getY(i),f=1-.113*y;
   v.setXYZ(i,v.getX(i)*.558*f,y*.496,v.getZ(i)*.517*f)
 }
 face.geometry.computeVertexNormals();
 if(rival)domino(head);
 for(const s of [-1,1]){
   const blush=group(head,s*.36,rival?-.134:-.091,rival?.397:.405);
   blush.rotation.y=s*.666;
   oval(blush,rival?0xc44161:0xff963a,0,0,0,.087,.044,.019);
   for(const dx of [-.027,.007,.041])oval(blush,rival?0xff9273:0xffbf55,dx,0,.019,.008,.02,.004).rotation.z=-.39
 }
 oval(head,0x8b2817,0,-.123,.54,.159,.035,.13);
 oval(head,0xff8e15,0,-.091,.537,.177,.061,.155);
 oval(head,0xff9f23,0,-.1,.601,.157,.046,.107);
 for(const s of [-1,1])oval(head,0xb95513,s*.054,-.038,.59,.011,.006,.014);
 bake(head,true);
 const jaw=group(head,0,-.141,.51);
 oval(jaw,shoe,0,-.004,.026,.153,.045,.141);
 oval(jaw,0xcc3f2a,0,.021,.054,.127,.025,.108);
 bake(jaw,true);
 const eyes=[-1,1].map(s=>{
   const mount=group(head,s*.257,.019,rival?.473:.453);mount.rotation.y=s*.42;
   const eye=group(mount);
   if(rival){
     oval(eye,0xffa51b,0,0,0,.084,.093,.041);
     oval(eye,gilt,0,-.024,.015,.076,.065,.037);
     oval(eye,ink,-s*.01,.011,.036,.046,.069,.032);
     oval(eye,0xfffaeb,-.021,.038,.061,.024,.021,.009);
     oval(eye,gold,.013,-.024,.065,.01,.01,.005)
   }else{
     oval(eye,0x190f1c,0,0,0,.068,.084,.049);
     oval(eye,0x664238,.007,-.048,.033,.039,.018,.009);
     oval(eye,0xfffceb,-.017,.028,.045,.02,.022,.009);
     oval(eye,0xffe6af,.028,-.027,.043,.009,.009,.005);
   }
   bake(eye,true);
   const smile=group(mount);
   const path=new T.QuadraticBezierCurve3(vec(-.069,-.015,.007),vec(0,.085,.025),vec(.069,-.015,.007));
   mesh(smile,new T.TubeGeometry(path,10,.014,6,false),rival?gilt:0x361929);
   const brow=group(mount,0,rival?.09:.13,rival?.026:-.023);
   if(rival)oval(brow,0xffdc87,0,0,0,.123,.023,.014);
   else oval(brow,0x9b4913,0,0,0,.053,.013,.013);
   return {s,eye,smile,brow}
 });
 const hat=makeHat(head,rival);
 return {head,eyes,hat,jaw}
}

// A carnival prop with a chunky wooden silhouette and an enamel star.
function makeProp(body:T.Group){
 const prop=group(body),wood=0xa84423,cherry=0xe6772d,slate=0x343448;
 pad(prop,wood,0,-.025,-.404,.143,.16,.357,.036).rotation.x=-.13;
 pad(prop,cherry,0,.011,-.417,.149,.092,.331,.035).rotation.x=-.13;
 pad(prop,ink,0,-.05,-.589,.156,.198,.056,.025).rotation.x=-.13;
 pad(prop,ink,0,0,.334,.106,.114,.52);
 pad(prop,felt,0,0,-.053,.183,.194,.48,.038);
 pad(prop,slate,0,.061,-.053,.191,.102,.435,.032);
 pad(prop,wood,0,-.01,.285,.162,.151,.277,.037);
 pad(prop,cherry,0,.033,.285,.165,.099,.272,.032);
 pad(prop,gold,0,0,.42,.144,.146,.028);
 for(const s of [-1,1]){
   const badge=group(prop,s*.096,.013,-.009);badge.rotation.y=s*PI/2;
   oval(badge,plum,0,0,0,.077,.077,.009);
   jewel(badge,0,0,.012,.056)
 }
 for(const [z,r,d,c] of [[.579,.089,.129,ink],[.624,.091,.031,gold],[.644,.075,.025,cherry]]){
   cyl(prop,0,0,z,r,r,d,16,c).rotation.x=PI/2
 }
 bake(prop,true);
 const refill=group(prop);
 pad(refill,slate,0,-.179,.093,.125,.246,.15,.036).rotation.x=-.32;
 pad(refill,ink,0,-.29,.155,.132,.094,.161,.027).rotation.x=-.575;
 pad(refill,gold,0,-.316,.171,.133,.035,.161,.014).rotation.x=-.575;
 bake(refill,true);
 return {prop,refill}
}

// The scalloped mantle fans out over the tail and follows the body joint.
function mantle(body:T.Group){
 function band(lo:number,hi:number,c:number){
   const pos:number[]=[],ix:number[]=[];
   for(let i=0;i<=30;i++){
     const a=2.92*(i/30-.5),k=i*2;
     const fold=.5+.5*Math.cos(a*11);
     for(const t of [lo,hi]){
       const y=.235-t*(.44+.107*Math.cos(a)+.045*fold);
       const r=.363+.09*t+.038*t*fold;
       pos.push(r*Math.sin(a),y,-(.375+.29*t+.04*t*fold)*Math.cos(a))
     }
     if(i)ix.push(k-2,k,k+1,k-2,k+1,k-1)
   }
   mesh(body,geo(pos,[],ix),c)
 }
 band(0,.29,0xb70f34);band(.29,.87,scarlet);
 band(.87,.94,gilt);band(.94,1,0x821029)
}

export function makeDuckActor(rival=false){
 const root=new T.Group(),body=group(root),palm=vec();
 const down=rival?velvet:lemon;
 oval(body,down,0,-.017,0,.35,.393,.35);
 oval(body,rival?0x89828b:0xffec88,0,-.05,.113,.305,.342,.276);
 oval(body,down,0,-.117,-.31,.164,.125,.226).rotation.x=.4;
 if(rival)mantle(body);
 oval(body,rival?gilt:honey,0,.215,0,.389,.15,.351);
 oval(body,rival?scarlet:plum,0,.238,0,.386,.134,.36);
 oval(body,rival?vermilion:red,0,.264,0,.389,.12,.362);
 for(const s of [-1,1]){
   oval(body,rival?shadow:plum,.107*s,.22,.35,.113,.087,.055).rotation.z=.27*s;
   oval(body,rival?0xc01438:red,.106*s,.241,.374,.106,.072,.054).rotation.z=.25*s
 }
 oval(body,gold,0,.225,.409,.06,.062,.047);
 bake(body,true);
 const {head,eyes,hat,jaw}=makeFace(body,rival);
 const {prop,refill}=makeProp(body);
 const limbs=[-1,1].map(s=>{
   const foot=group(root),wing=group(body);
   oval(foot,0xe86210,0,.084,-.046,.064,.125,.062);
   oval(foot,shoe,0,0,.023,.14,.071,.169);
   for(const i of [-1,0,1])oval(foot,0xff8b1e,i*.078,0,.121-Math.abs(i)*.023,.074,.059,.11).rotation.y=i*.26;
   oval(wing,down,0,0,.465,.128,.145,.658);
   for(const i of [-1,0,1])oval(wing,rival?0x575360:light,0,i*.058,.83-Math.abs(i)*.068,.112,.081,.303);
   bake(wing,true);bake(foot,true);
   return {s,wing,foot}
 });
 // Lift the cheek and belly colours under the hat brim. The baked pieces
 // have local vertex colours, so the shared meadow lighting stays intact.
 for(const part of [body,head,jaw,...limbs.flatMap(l=>[l.wing,l.foot])]){
   for(const node of part.children){
     if(!(node instanceof T.Mesh))continue;
     const colors=node.geometry.getAttribute('color'),pts=node.geometry.getAttribute('position');
     if(!colors)continue;
     for(let i=0;i<colors.count;i++){
       const r=colors.getX(i),g=colors.getY(i),b=colors.getZ(i);
       if(r<.91||g<.13)continue;
       const lift=part===head?1.18+.28*smooth(-.36,.1,pts.getY(i)):1.24;
       colors.setXYZ(i,r*lift,g*lift,b*lift)
     }
   }
 }
 const reach=vec(),forward=vec(0,0,1),point=vec();
 let stride=0,raised=0,running=0,hand=1,sideStep=0,advance=0;
 // Market portraits can be sampled out of order. Pose every joint directly
 // from one phase, without advancing any gait or battle animation state.
 function salute(t:number){
   const beat=(start:number,top:number,end:number,rest:number)=>
     smooth(start,top,t)*smooth(rest,end,t);
   const dip=beat(0,.085,.085,.225);
   const touch=beat(.088,.246,.694,.835);
   const lift=beat(.241,.342,.55,.685);
   const bow=beat(.275,.433,.487,.672);
   const flourish=beat(.67,.785,.835,.994);
   const wink=beat(.48,.558,.652,.748);
   const tap=beat(.602,.698,.698,.807);
   const settle=beat(.765,.822,.822,.953);
   const sway=Math.sin(TAU*smooth(.718,.935,t))*flourish;
   root.visible=true;
   root.position.set(0,0,0);root.scale.setScalar(1);
   root.rotation.y=.245*touch-.112*flourish;
   body.position.set(-.056*bow+.043*tap,.584-.047*dip-.106*bow-.032*settle+.027*tap,.049*bow);
   body.rotation.set(.164*bow-.037*flourish,0,-.013-.055*dip-.051*bow+.07*tap);
   head.position.set(0,.678-.027*bow,.022+.047*bow);
   head.rotation.set(-.103+.061*dip+.18*bow-.085*wink,-.144*bow+.105*flourish,
                     -.108+.056*dip+.182*touch-.124*wink+.058*flourish);
   hat.position.y=.365+.102*lift-.014*wink+.016*tap;
   hat.rotation.set(-.174-.078*lift+.176*bow,0,.197-.251*touch-.108*lift+.081*bow);
   jaw.rotation.x=.047+.12*lift+.22*wink+.085*flourish;
   for(const {s,eye,smile,brow} of eyes){
     const shut=Math.max(beat(.35,.419,.501,.569),s===1?wink:0);
     smile.visible=shut>.67;eye.visible=!smile.visible;
     eye.scale.y=1-.93*shut;
     brow.visible=rival&&!smile.visible;
     brow.rotation.z=rival?s*.34+.046:0
   }
   prop.position.set(-.094,.054+.007*bow,.513+.048*bow);
   prop.rotation.set(.279-.209*bow+.044*flourish,1.21,.029*dip,'YXZ');
   refill.position.set(0,0,0);refill.scale.setScalar(1);
   for(const {s,wing,foot} of limbs){
     const step=s<0?tap:0;
     foot.position.set(.162*s,.071+.103*step,.011+.144*step);
     foot.rotation.set(-.32*step,.18*s,.082*step);
     wing.position.set(.301*s+(s>0?.079*touch:0),.089,-.025);
     if(s>0){
       reach.set(.71+.115*dip+.116*flourish+.067*sway,.502-.265*dip+.237*flourish-.114*sway,.21);
       // The three feather tips meet the underside of the moving brim.
       // Follow the hat's local frame even while the head bows.
       point.set(.605,-.014,.112).applyQuaternion(hat.quaternion).add(hat.position)
         .applyQuaternion(head.quaternion).add(head.position);
       reach.lerp(point,touch)
     }else reach.set(-.064,-.037,-.193).applyQuaternion(prop.quaternion).add(prop.position);
     reach.sub(wing.position);
     wing.scale.z=reach.length()/(s>0?1+.123*touch:1);
     wing.quaternion.setFromUnitVectors(forward,reach.normalize())
   }
   prop.localToWorld(palm.set(0,0,.665))
 }
 function update(p:RingPlayer & {showcase?:number},dt:number){
   if(p.showcase!==undefined){salute(clamp(p.showcase));return}
   const a=p.action,t=p.age,act=p.actTime,u=p.actU;
   const d=p.duck,f=d?.phase,q=d?.u??0;
   const ready=a==='ready',win=a==='win',lose=a==='lose';
   if(ready){raised=stride=running=sideStep=advance=0;hand=1}
   const greet=ready?1-smooth(.53,.98,u):win||lose?smooth(0,.46,act):0;
   const target=-Math.sign(p.x)*.27,angle=target-p.yaw;
   const yaw=p.yaw+greet*Math.atan2(Math.sin(angle),Math.cos(angle));
   const hop=win?Math.max(0,Math.sin((act-.135)*8))*smooth(1.38,.95,act):0;
   const slump=lose?smooth(.04,.51,act):0;
   const tip=ready?Math.sin(PI*smooth(.05,.62,u)):win?smooth(.28,.65,act):0;
   const flinch=a==='hurt'?Math.sin(PI*Math.min(1,u*1.6)):0;
   const vanish=f==='smoke'?smooth(0,.18,q)*smooth(1,.74,q):0;
   root.visible=vanish<.999;
   // Only swap the carrying wing under cover of the smoke. This keeps the
   // silhouette readable on the far side without a visible hand-off.
   if(f==='smoke'&&q>.68&&q<.87)hand=Math.sin(yaw)<0?-1:1;
   root.position.set(p.x,p.y,p.z);root.rotation.y=yaw;
   root.scale.set(1-.7*vanish,1-.86*vanish,1-.7*vanish);
   const speed=Math.hypot(p.vx,p.vz),ease=1-Math.exp(-dt*17);
   running=mix(running,clamp(speed/3.2),ease);
   sideStep=mix(sideStep,(p.vx*Math.cos(yaw)-p.vz*Math.sin(yaw))/Math.max(.1,speed),ease);
   advance=mix(advance,(p.vx*Math.sin(yaw)+p.vz*Math.cos(yaw))/Math.max(.1,speed),ease);
   stride+=dt*(8+10*running);
   const walk=Math.sin(stride)*running,bob=Math.abs(walk),breath=Math.sin(t*4.4);
   const reload=f==='reload'?smooth(0,.16,q)*smooth(1,.79,q):0;
   const kick=f==='fire'?smooth(0,.16,q)*smooth(.92,.16,q):0;
   if(f==='aim')raised=Math.max(raised,smooth(0,.9,q));
   else if(f==='fire')raised=1;
   else raised=Math.max(0,raised-dt*4.4);
   const aim=raised*(1-reload)*(1-greet);
   body.position.set(.03*walk,.586+.054*bob+.014*breath+.289*hop-.199*slump-.045*reload,-.048*flinch);
   body.rotation.set(.082*running*advance*(1-aim)-.15*flinch-.049*kick-.19*slump,0,(.084*walk-.09*sideStep*running)*(1-aim)+.03*breath);
   head.position.set(0,.682+.015*breath,.022);
   head.rotation.set(-.155-.042*kick+.275*reload+.34*slump+.065*tip,-.544*Math.sin(yaw)*(1-.19*aim),-.137*tip+.145*slump-.047*walk);
   hat.position.y=.319+.019*bob+.055*tip+.05*kick+.031*hop;
   hat.rotation.set(-.056-.137*tip,0,.067+.15*tip+.035*walk);
   jaw.rotation.x=.06+.48*flinch+.321*hop+.076*breath+.167*kick;
   const blink=smooth(.065,.012,Math.abs(t%3.073-1.974));
   for(const {s,eye,smile,brow} of eyes){
     smile.visible=win&&act>.19;eye.visible=!smile.visible;
     eye.scale.y=Math.max(.083,1-.96*blink-.93*slump-.36*kick-.23*aim);
     brow.visible=rival?!smile.visible:aim>.2||lose||reload>.24;
     brow.rotation.z=rival?s*(.34+.16*aim-.61*slump+.08*reload)+.046:s*(.38*aim-.32*slump+.19*reload)
   }
   const carry=1.21-.56*Math.abs(Math.sin(yaw))*(1-greet);
   prop.position.set(hand*mix(-.094,-.217,aim),.054+.184*aim+.046*reload+.016*kick,.513-.102*aim-.061*kick+.06*reload);
   prop.rotation.set(.279*(1-aim)-.129*kick-.452*reload+.069*walk*(1-aim),hand*(mix(carry,.332,aim)+.144*reload),-.34*reload*hand,'YXZ');
   const out=f==='reload'?smooth(.19,.42,q)*smooth(.76,.52,q):0;
   refill.position.set(.062*out,-.184*out,.045*out);
   refill.scale.setScalar(1-.994*smooth(.338,.45,q)*smooth(.593,.45,q));
   for(const {s,wing,foot} of limbs){
     const step=running*Math.cos(stride)*s;
     foot.position.set(.162*s+.042*hop*s+.093*step*sideStep,.071+.147*Math.max(0,s*walk)+.24*hop+.038*slump,.011+.166*step*advance+.24*slump);
     foot.rotation.set(.145*s*walk-.696*slump+.4*hop,.18*s,.108*s*hop);
     wing.position.set(.301*s,.089,-.025);
     reach.set(s*.064,-.037,s*hand<0?-.193:.272);
     if(s*hand>0)reach.lerp(point.set(hand*.058,-.196-.127*out,.137),reload);
     reach.applyQuaternion(prop.quaternion).add(prop.position);
     if(s*hand>0)reach.lerp(point.set(hand*(.724+.082*Math.cos(t*13)),.63+.098*Math.sin(t*13),.215),tip);
     reach.sub(wing.position);
     wing.scale.z=reach.length();
     wing.quaternion.setFromUnitVectors(forward,reach.normalize())
   }
   prop.localToWorld(palm.set(0,0,.665))
 }
 return {root,palm,update}
}
