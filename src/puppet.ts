import * as T from 'three';
import {SCALE,buildTraveler} from './traveler';
import {Islander,wrap} from './curiosity';
import {TAU,PI,clamp,smooth,vec} from './shared';
import {walkHeight} from './routes';
import type {Expression} from './face';

export function contact(ground=walkHeight){
 const group=new T.Group();
 const s=document.createElement('canvas');s.width=128;s.height=128;
 const ctx=s.getContext('2d')!,shade=ctx.createRadialGradient(64,64,0,64,64,64);
 shade.addColorStop(0,'rgba(44,23,47,.64)');shade.addColorStop(.42,'rgba(31,20,45,.38)');shade.addColorStop(1,'rgba(43,36,45,0)');
 ctx.fillStyle=shade;ctx.fillRect(0,0,128,128);
 const texture=new T.CanvasTexture(s);texture.colorSpace=T.SRGBColorSpace;
 const mat=new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
 const o=new T.Mesh(new T.PlaneGeometry(1.05,.72,8,6).rotateX(-PI/2),mat);
 group.add(o);
 const pos=o.geometry.getAttribute('position');
 function update(brain:{x:number,z:number},h:number){
   const {x,z}=brain;
   for(let j=0;j<pos.count;j++){
     const px=x+.041+pos.getX(j),pz=z+.027+pos.getZ(j);
     pos.setY(j,ground(px,pz)+.016)
   }
   o.position.set(x+.041,0,z+.027);pos.needsUpdate=true;mat.opacity=1-h*.8
 }
 return {group,update}
}
function butterfly(){
 const root=new T.Group();
 const wings:T.Group[]=[];
 for(const sign of [-1,1]){
   const wing=new T.Group();root.add(wing);wings.push(wing);
   const patch=(x:number,y:number,rx:number,ry:number,c:number,z:number)=>{
     const m=new T.Mesh(new T.CircleGeometry(1,12),new T.MeshBasicMaterial({color:c,side:T.DoubleSide}));
     m.position.set(sign*x,y,z);m.scale.set(rx,ry,1);m.rotation.z=-sign*.61;
     wing.add(m)
   };
   patch(.074,.042,.063,.109,0x243261,0);patch(.054,-.057,.05,.058,0x293152,0);
   for(const f of [-1,1]){
     patch(.069,.039,.047,.089,0x2785f8,.004*f);
     patch(.047,-.053,.038,.045,0x393dcb,.003*f);
     patch(.052,.026,.034,.063,0x6ae8f9,.005*f);
     patch(.113,.087,.011,.014,0xfffcdd,.007*f);
     patch(.069,-.064,.017,.021,0xffc326,.006*f)
   }
 }
 const thorax=new T.Mesh(new T.CapsuleGeometry(.012,.087,3,5),new T.MeshBasicMaterial({color:0x182446}));
 root.add(thorax);
 function update(a:Islander,palm:T.Vector3){
   const t=a.age;
   const hold=a.landing;
   const wing=.7+(.59-.47*hold)*Math.sin(t*35);
   wings[0].rotation.y=wing;wings[1].rotation.y=-wing;
   root.position.set(a.butterfly.x,a.butterfly.y,a.butterfly.z).lerp(palm,hold);
   root.position.y+=hold*.053;
   root.rotation.set(-.42-.41*hold,.62*Math.sin(t*2.7),.29*Math.sin(t*3))
 }
 return {root,update}
}

export function makeCharacter(){
 const rig=buildTraveler(),brain=new Islander(),contactPatch=contact(),blue=butterfly();
 const root=new T.Group();
 root.add(rig.root,contactPatch.group,blue.root);root.userData.dynamic=true;
 const {head,torso,pelvis,arms,legs,scarf,ears}=rig;
 const handPosition=vec(),handTip=vec(-.062,.07,.027);
 let phase=.25,previous=0,lastYaw=brain.yaw;
 const limit=(v:number)=>clamp(v,-1,1);
 function pose(){
   const a=brain,t=a.age,u=a.u,act=a.activity;
   const gait=smooth(0,.83,a.speed),run=smooth(1.15,2.38,a.speed);
   const stride=.755+.269*run;
   const pivot=clamp(a.turn/3.3,-1,1)*(1-gait);
   const swivel=Math.abs(wrap(a.yaw-lastYaw))*(1-gait);
   phase=(phase+(a.distance-previous)/stride/SCALE+swivel*.66)%1;
   previous=a.distance;lastYaw=a.yaw;
   const step=phase*TAU;
   const cycle=Math.sin(step),rock=Math.cos(step);
   const impact=clamp(-a.accel/5,-1,1),turn=limit(a.turn/4.5);
   const w=Math.sin(t*3.1),breath=Math.sin(t*2.85);
   const envelope=smooth(0,.24,u)*smooth(1,.79,u);
   const hello=act==='hello'?envelope:0;
   const wave=Math.sin(a.elapsed*11-.8);
   const sniff=act==='sniff'?envelope:0;
   const flower=act==='offer'?smooth(0,.32,u)*smooth(.99,.74,u):0;
   const stretch=act==='stretch'?envelope:0;
   const peer=act==='peek'?envelope:0;
   const curious=act==='listen'?envelope:0;
   const gaze=act==='admire'?envelope:0;
   const surprised=act==='offer'?smooth(.67,.75,u)*smooth(.94,.78,u):0;
   const cheer=act==='hello'?smooth(.55,.65,u)*smooth(.85,.71,u):0;
   const hop=Math.max(0,cheer*.115,surprised*.084);
   const hunker=.158*sniff+.136*peer+.045*flower;
   const stepHeight=(.038+.034*run)*(cycle*cycle-.62)*gait;
   const pitch=.113*gait+.097*run+.24*sniff+.23*peer+.126*flower-.12*stretch+.105*impact;
   const baseY=.548+.008*breath+stepHeight-hunker-.021*Math.abs(impact)+.019*stretch;

   rig.root.position.set(a.x,a.y,a.z);
   rig.root.rotation.y=a.yaw;
   pelvis.position.set(.018*cycle*gait+.009*w,baseY+hop,0);
   torso.rotation.set(pitch,-.102*rock*gait-.26*flower+.083*hello,
     -.045*cycle*gait-.12*turn+.065*hello+.052*sniff+.11*curious,'YXZ');
   torso.scale.set(1+.012*impact,1+.013*breath-.027*impact,1);
   head.rotation.order='YXZ';
   head.rotation.x=a.lookPitch-.64*pitch-.018*Math.sin(2*step)*gait-.015*breath+.053*impact;
   head.rotation.y=a.lookYaw-.62*torso.rotation.y+.04*Math.sin(t*1.73);
   head.rotation.z=-.064*hello+.07*flower+.113*curious+.034*Math.sin(t*2.24)-.34*torso.rotation.z;
   rig.fringe.rotation.x=.018*Math.sin(t*2.6)+.022*cycle*gait+.043*impact;

   for(let i=0;i<2;i++){
     const s=i===0?-1:1;
     const twitch=Math.pow(Math.max(0,Math.sin(t*1.27+.29*i)),24);
     ears[i].rotation.z=-s*(.47+.053*cycle*gait+.23*twitch-.16*hello+.19*sniff);
     ears[i].rotation.x=-.072+.102*run+.125*twitch+.06*Math.sin(t*2.06+i);
     const {upper,elbow,hand}=arms[i];
     const greeting=i===0?hello:0;
     const offer=i===0?flower:0;
     const swing=-s*(.47+.32*run)*Math.cos(step)*gait;
     const away=.155+.02*breath+curious*.18+1.66*greeting+.64*offer+1.92*stretch+.43*a.onBridge*gait;
     upper.rotation.set(swing+.17*gait+.22*impact-offer*.39-.57*sniff-.55*peer-.11*greeting,
                     s*.052*gait,s*away,'ZXY');
     elbow.rotation.x=-.18-.19*gait-.31*run-.74*offer-.19*peer-.35*sniff-.36*curious;
     elbow.rotation.z=s*((.54+.34*wave)*greeting+.33*stretch-.155*sniff);
     hand.rotation.z=s*(.11+.29*wave*greeting+.21*offer);
     hand.rotation.x=-.085+.54*offer;
     hand.rotation.y=offer*.7;
   }
   // Stepping is measured in metres. The support foot moves backwards in
   // model space at walking speed, so a change of speed does not slide it.
   for(let i=0;i<2;i++){
     const part=legs[i],f=(phase+.5*i)%1;
     const swing=f>.5?(f-.5)*2:0;
     const lift=Math.sin(swing*PI);
     const reach=(f<=.5?.25-f:smooth(0,1,swing)*.5-.25)*stride;
     const side=part.hip.position.x;
     const z=(gait-pivot*side*1.35)*reach+.014;
     const wx=a.x+SCALE*(Math.cos(a.yaw)*side+Math.sin(a.yaw)*z);
     const wz=a.z+SCALE*(-Math.sin(a.yaw)*side+Math.cos(a.yaw)*z);
     const ground=clamp((walkHeight(wx,wz)-a.y)/SCALE,-.073,.073);
     const toe=lift*((.115+.087*run)*gait+.071*Math.abs(pivot));
     const h=baseY-.106-ground-toe;
     // On a downhill stride allow a few millimetres of extra reach before
     // letting the trailing heel leave the ground.
     const d=Math.hypot(z,h);
     const length=clamp(d+.0001,.474,.497);
     part.knee.position.y=part.foot.position.y=-length/2;
     const bend=Math.acos(Math.min(1,d/length));
     const lean=Math.atan2(z,h);
     part.hip.rotation.x=-lean-bend;
     part.knee.rotation.x=2*bend;
     const slope=(walkHeight(wx+.1*Math.sin(a.yaw),wz+.1*Math.cos(a.yaw))-
        walkHeight(wx-.1*Math.sin(a.yaw),wz-.1*Math.cos(a.yaw)))*5;
     part.foot.rotation.x=lean-bend+.56*Math.sin(swing*TAU)*gait-clamp(slope,-.27,.27)+hop*1.5;
   }
   for(let i=0;i<scarf.length;i++){
     const s=scarf[i],flutter=Math.sin(t*5.25-.77*i);
     s.rotation.order='YZX';
     s.rotation.y=(i===0?-.44-.58*gait:-.032)+.103*turn+.065*flutter;
     s.rotation.z=(i===0?.73-.46*gait:-.094)+.13*flutter+.09*impact;
     s.rotation.x=.085*Math.cos(t*7-i*.78)
   }
   rig.tail(t,gait,turn,cycle*gait+hop);
   let mood:Expression='curious';
   if(peer>.4||gaze>.54||surprised>.14)mood='wonder';
   else if(stretch>.42||sniff>.62)mood='relaxed';
   else if(cheer>.19||flower>.93&&u>.58)mood='joy';
   else if(hello>.03||flower>.18||t<2.8)mood='happy';
   else if(run>.81)mood='effort';
   rig.face(mood,a.blink,limit(a.lookYaw*1.22),limit(a.lookPitch*1.62));
   contactPatch.update(a,hop);
   handPosition.copy(handTip);arms[0].hand.localToWorld(handPosition);
   blue.update(a,handPosition)
 }
 function update(dt:number){
   const pieces=Math.ceil(dt*60);
   for(let j=0;j<pieces;j++)brain.step(dt/pieces);
   pose()
 }
 pose();
 return {root,brain,update};
}
