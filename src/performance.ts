import * as T from 'three';
import type {Player,Side} from './contest';
import type {Expression} from './face';
import {SCALE,buildTraveler} from './traveler';
import {contact} from './puppet';
import {walkHeight as villageGround} from './routes';
import {clamp,mix,smooth,vec,TAU,PI} from './shared';

// Each limb is solved in its parent's space. The pole steers the elbow or
// knee around the shoulder-to-hand axis. An exact endpoint matters for
// planting boots on the stones and for placing contact effects on a glove.
const downAxis=vec(0,-1,0);
function makeChain(top:T.Group,middle:T.Group,tip:T.Group,span:number,extra:number){
 const axis=vec(),joint=vec(),next=vec(),second=new T.Quaternion(),inv=new T.Quaternion();
 const a=top.children.find(o=>o instanceof T.Mesh)!;
 const b=middle.children.find(o=>o instanceof T.Mesh)!;
 return (goal:T.Vector3,pole:T.Vector3,orientation:T.Quaternion)=>{
   axis.subVectors(goal,top.position);
   const length=clamp(axis.length(),.025,extra);
   axis.normalize();
   const segment=Math.max(span,length*.5001);
   const bend=Math.sqrt(Math.max(0,segment*segment-length*length*.25));
   joint.copy(pole).addScaledVector(axis,-pole.dot(axis)).normalize().multiplyScalar(bend)
      .addScaledVector(axis,length*.5);
   next.copy(axis).multiplyScalar(length).sub(joint);
   top.quaternion.setFromUnitVectors(downAxis,joint.normalize());
   second.setFromUnitVectors(downAxis,next.normalize());
   middle.quaternion.copy(inv.copy(top.quaternion).invert()).multiply(second);
   tip.quaternion.copy(second.invert()).multiply(orientation);
   middle.position.y=tip.position.y=-segment;
   a.scale.y=b.scale.y=segment/span;
 }
}

const bell=(a:number,b:number,c:number,d:number,u:number)=>smooth(a,b,u)*smooth(d,c,u);
const moodFace:Record<Player['mood'],Expression>={
 eager:'happy',calm:'curious',angry:'angry',scared:'scared',smug:'smirk',surprised:'wonder'
};

export type StageOptions={
 rival?:boolean;
 ground?:typeof villageGround;
 compact?:boolean;
 wrist?:(p:Player,hand:number,goal:T.Vector3)=>void;
 lift?:(p:Player)=>number;
 posture?:(p:Player,pelvis:T.Group,torso:T.Group,head:T.Group)=>void;
 ankle?:(p:Player,leg:number,goal:T.Vector3,pole:T.Vector3,rotation:T.Quaternion)=>void;
};
export function makePerformer(side:Side,stage?:StageOptions){
 const walkHeight=stage?.ground??villageGround;
 const blue=side===1,front=blue?1:-1;
 const rig=buildTraveler(blue,true,stage?.compact,stage?.rival);
 const {arms,legs,head,torso,pelvis,ears,fringe,scarf}=rig;
 const root=new T.Group(),patch=contact(walkHeight);
 root.userData.dynamic=true;
 root.add(rig.root,patch.group);
 const glove=vec(),crown=vec();
 const reach=arms.map(a=>makeChain(a.upper,a.elbow,a.hand,.204,.545));
 const plant=legs.map(l=>makeChain(l.hip,l.knee,l.foot,.237,.511));
 const goal=vec(),pole=vec(),sole=vec(),inverse=new T.Quaternion(),rot=new T.Quaternion(),euler=new T.Euler();
 const wrists=[vec(),vec()],cuffs=[new T.Quaternion(),new T.Quaternion()];
 const tailPivot=pelvis.children.find(c=>c.userData.preserve)!;
 let phase=0,localX=0,localZ=0,lastAge=-1,lookSide=1;
 function update(p:Player,dt:number,viewYaw=0){
   const {move:m,time:t,u}=p,age=p.age;
   const fresh=lastAge<0||age<lastAge;
   lastAge=age;
   if(fresh){phase=.25;localX=localZ=0}
   const sn=Math.sin(p.yaw),cs=Math.cos(p.yaw);
   const spot=m==='spot',race=m==='race',pickup=m==='pickup',shock=m==='shock';
   const counter=m==='counter',vault=m==='bound',held=!!p.hasToy;
   const trophy=held&&m==='win',handSign=p.arm===0?-1:1;
   const carry=m==='carry',flee=m==='flee',sprint=race||carry||flee||counter;
   const chase=spot||sprint||pickup||shock||vault||held;
   const walking=m==='step'||m==='rush'||m==='retreat'||m==='watch'||sprint;
   const decay=1-Math.exp(-dt*16);
   localX=mix(localX,walking?p.vx*cs-p.vz*sn:0,decay);
   localZ=mix(localZ,walking?p.vx*sn+p.vz*cs:0,decay);
   const speed=Math.hypot(localX,localZ),move=smooth(.04,.9,speed),run=smooth(1.05,3.8,speed);
   const stepLength=.729+.57*run+(sprint?.166*smooth(4.1,5.5,speed):0)+(counter?.068*run:0);
   phase=(phase+Math.min(counter?5.85:sprint?5.5:4.5,speed)*dt/stepLength/SCALE)%1;
   const cycle=Math.sin(TAU*phase),swing=Math.cos(TAU*phase);
   const h=age*(blue?3.9:5.25)+side;
   const breathing=Math.sin(h),bob=.5-.5*Math.cos(h*2);
   const mx=localX/Math.max(.7,speed),mz=localZ/Math.max(.7,speed);
   // The discovery and scramble share one continuous loading pose. When
   // fleeing, commit to the chosen shoulder for an entire backward glance,
   // even on a bend where the other child can cross the centre line.
   const notice=spot?bell(.06,.27,.54,.79,u):0;
   const readySet=spot?smooth(.61,.96,u):race?smooth(.24,0,u):0;
   const scoop=pickup?bell(.014,.38,.394,.852,u):0;
   const holding=pickup?smooth(.38,.756,u):Number(carry||vault||held);
   const alarm=shock?bell(.04,.211,.61,.983,u):0;
   const jumpBack=shock?bell(.08,.33,.406,.72,u):0;
   const flinch=shock?bell(0,.068,.084,.162,u)+bell(.59,.733,.77,.96,u):0;
   const look=flee?bell(.32,.68,.985,1.357,t%(blue?2.283:2.564)):0;
   if(fresh||look<.01)lookSide=p.direction;
   const back=look*lookSide;
   const startled=flee||carry||vault?clamp(p.startle??0):0,giddy=carry?clamp(p.sparkle??0):0;
   const comet=carry?p.flourish||0:0;
   const shake=Math.sin((1-startled)*PI*3.5)*startled;
   const bound=.121*Math.sin(startled*PI)+.123*Math.sin(giddy*PI);
   // The feet leave the ground together. A shallow landing squat absorbs
   // the backwards hop, without giving the prop any independent motion.
   const airtime=vault?clamp((u-.13)/.68):0;
   const arc=4*airtime*(1-airtime);
   const recoilStep=vault?bell(0,.084,.11,.21,u)+bell(.726,.815,.852,1,u):0;
   const setOff=counter?bell(0,.112,.187,.325,t):0;
   // One small side skip, a soft landing, then a two-beat wave. Only the
   // empty paw is raised. A relaxed pose separates each repeated greeting.
   const fete=trophy?t%(blue?3.92:3.58):0;
   const skipU=clamp((fete-.174)/.435);
   const skip=4*skipU*(1-skipU);
   const tuckDown=bell(.013,.127,.148,.22,fete)+bell(.564,.637,.672,.819,fete);
   const wave=bell(.68,.967,2.127,2.58,fete);
   const flourish=bell(.114,.334,.46,.637,fete);
   const spread=bell(.68,.928,2.55,3.124,fete);
   const tiltWave=wave*Math.sin((fete-.92)*10.78);

   // Both hand trajectories strike their apex on the simulation contact
   // beat. The heavier motion spends more time coiled and leaves the ground.
   const jab=m==='jab',power=m==='charge',attack=jab||power;
   const mark=power?.62:.46;
   const release=power?.486:.272;
   const wind=attack?bell(0,release*.64,release,mark,u):0;
   const punch=attack?bell(release,mark,mark+.049,1,u):0;
   const drive=attack?bell(release-.06,mark-.025,mark+.099,1,u):0;
   const preload=power?bell(0,.35,.486,.608,u):wind*.39;
   const block=m==='guard'?bell(0,.19,.68,1,u):0;
   const dodge=m==='dodge'?bell(0,.24,.63,1,u):0;
   const recoil=m==='hurt'?smooth(.94,.12,u)*(p.heavy?1:.74):0;
   const falling=m==='down',rising=m==='rise',losing=m==='lose',winning=m==='win'&&!trophy,start=m==='ready';
   const seat=falling?smooth(.14,.6,u):rising?smooth(.72,.1,u):Number(losing);
   const topple=falling?smooth(.7,.23,u):0;
   const impact=falling?bell(.515,.6,.62,.753,u):0;
   const push=rising?bell(.05,.24,.45,.77,u):0;
   const stand=rising?bell(.55,.7,.74,.925,u):0;
   const settle=rising?bell(.74,.87,.91,1,u):power?bell(.697,.796,.81,.97,u):0;

   // Opening beats: a quick double glove tap and spring versus a courteous
   // bow and compact raised guard. The two idles have distinct breath tempos.
   const intro=start?bell(0,.18,.65,.947,u):0;
   const bow=blue?intro:0;
   const tap=start&&!blue?bell(.045,.157,.18,.28,u)+bell(.276,.362,.396,.47,u):0;
   const spring=start&&!blue?bell(.417,.552,.59,.731,u):0;
   const victory=winning?smooth(0,.36,t):0;
   const party=winning?(Math.max(0,t-.11)%(blue?2.36:1.75)):0;
   const jump=winning?bell(.09,.29,.327,.539,party)*(blue?.56:1):0;
   const celebration=winning?bell(.035,.232,.595,.84,party):0;
   const sigh=losing?smooth(0,.58,t)*(.84+.16*Math.cos(t*4.44)):0;
   const wipe=losing?bell(.93,1.22,1.81,2.4,t%4.6):0;
   const jabHop=jab?bell(.296,.44,.49,.69,u)*.082:0;
   const leap=power?bell(.478,.6,.645,.795,u)*.188:0;
   const hop=jabHop+leap+spring*.21+jump*.34+topple*Math.sin(u*PI)*.22
      +recoil*.112+stand*.138+.406*jumpBack+bound+.402*arc+.287*skip+(stage?.lift?.(p)??0);
   const weightShift=blue?.053:.071;
   const bounce=(blue?.018:.038)*bob*(1-seat)*(1-move)*(1-block);
   const height=.494+weightShift*.15+.008*breathing+bounce
       +move*(.036+.064*run)*(cycle*cycle-.59)
       -.119*preload-.077*block-.126*dodge-.102*settle-.04*tap-.026*bow-.045*recoil;
   const hips=mix(mix(height,.189+.013*breathing,seat)-.029*impact
         -.113*flinch-.092*readySet+.024*notice-.108*recoilStep-.083*setOff
         -.112*tuckDown+.018*spread,.236,scoop);
   const dodgeSign=p.direction*front;
   const sideLean=dodgeSign*dodge;
   const sway=.017*cycle*move+.019*Math.sin(h)*Number(walking)+sideLean*.094+.048*shake
       -handSign*(.122*skip+.027*spread);
   const thrust=.077*drive-.084*preload-.036*block-.064*recoil+.046*scoop-.038*alarm;
   rig.root.position.set(p.x,p.y,p.z);rig.root.rotation.y=p.yaw;
   pelvis.position.set(sway,hips+hop,thrust);
   const pitch=mix(.047+.084*mz*move-.029*breathing+.146*wind+.093*drive+.38*bow+.36*dodge
       -.125*block-.46*recoil-.644*topple-.117*seat+.468*push+.256*sigh-.108*victory
       +.24*readySet+.082*notice-.373*alarm+.212*flinch+(sprint?.098*run:0)
       -.147*look-.178*startled-.123*giddy-.223*arc+.194*recoilStep+.197*setOff
       +.122*tuckDown-.142*skip-.087*spread,.759,scoop);
   const twist=chase?mix(.575*back-.096*swing*move+.104*shake
       +handSign*(.22*flourish+.138*spread+.07*tiltWave-.165*arc),-.215*handSign,scoop)
       :handSign*(.54*wind-.67*drive)+front*(.15*(1-seat)+.077*breathing)
       -.13*swing*move+.208*sideLean+front*.183*recoil;
   const bank=-.11*mx*move-.36*sideLean+.1*handSign*wind-.089*handSign*punch
       +front*(.18*recoil+.121*topple+.127*wipe+.105*victory*Math.sin(t*5))
       -.133*handSign*scoop+.123*back+.218*shake+(flee?.081*cycle*move:0)
       +handSign*(.13*skip-.082*wave-.055*tiltWave+.092*arc);
   torso.rotation.set(pitch,twist,bank,'YXZ');
   const squash=.136*recoil+.132*impact+.082*preload+.091*settle-.045*leap-.05*spring-.043*jump
       +.081*flinch-.066*jumpBack+.056*readySet+.065*(recoilStep+tuckDown)-.04*(arc+skip);
   torso.scale.set(1+squash*.58,1-squash+.012*breathing,1+squash*.5);
   const eyesOnCrowd=start||winning||losing||trophy;
   // Keep the eyes visible in three-quarter view. The pupils still track
   // the other traveller when the camera trails a fast sidestep.
   const facing=Math.sin(p.yaw-viewYaw);
   const offset=Math.atan2(facing,Math.cos(p.yaw-viewYaw))*(blue?-1:1);
   const glance=eyesOnCrowd?-.69*facing:chase?mix(-facing*(.395-.265*scoop),1.81*lookSide,look)
       :front*clamp(.51+.63*(offset-1.42),.11,.86);
   const watchToy=spot?.214+.171*notice:race?.267:pickup?.258*(1-holding)+.122*scoop:0;
   head.rotation.set(
     -.114-.73*pitch+.257*bow+.229*sigh-.203*recoil-.271*topple+.128*wind
       +.117*block-.123*jump+.019*breathing+watchToy-.094*alarm-.094*giddy-.141*startled,
     -.87*twist+glance+.037*Math.sin(h*.81),
     -.41*bank+.041*Math.sin(h*.74)+front*(.176*intro-.15*victory+.154*sigh+.149*notice)
       +.112*back-.179*shake-.104*handSign*holding+.115*handSign*flourish,
     'YXZ');
   fringe.rotation.x=.021*cycle*move+.063*recoil-.062*drive+.019*breathing;
   const lag=1-Math.exp(-dt*27);
   stage?.posture?.(p,pelvis,torso,head);
   inverse.copy(torso.quaternion).invert();
   for(let i=0;i<2;i++){
     const s=i===0?-1:1,lead=s===handSign;
     const twitch=Math.pow(Math.max(0,Math.sin(age*1.35+.024*i+side)),18);
     ears[i].rotation.z=-s*(.408+.15*twitch+.046*cycle*move+.462*sigh+.227*seat+.23*recoil+.154*wind
         -.24*jump-.244*notice-.331*jumpBack+.304*flinch+.331*startled+(flee?.206:0)
         -.182*(flourish+arc)+.207*(recoilStep+tuckDown)+.081*tiltWave*s);
     ears[i].rotation.x=-.1+.218*run+.13*spring+.32*drive-.38*recoil+.22*dodge+.078*breathing
         -(flee?.385:0)-.186*startled;

     // Wrist targets in pelvis space. Each gesture starts from the same
     // mobile stance, so chaining a retreat into a parry needs no pose reset.
     let x=s*(.308+.027*breathing+.061*move);
     let y=.313+(lead?.038:-.027)+.021*Math.sin(h+s*.48);
     let z=.291+(lead?.07:0)+.031*Math.sin(h+s*.72);
     let rx=-.24,ry=s*.08,rz=s*2.88;
     const pose=(q:number,a:number,b:number,c:number,xx:number,yy:number,zz:number)=>{
       x=mix(x,a,q);y=mix(y,b,q);z=mix(z,c,q);
       rx=mix(rx,xx,q);ry=mix(ry,yy,q);rz=mix(rz,zz,q)
     };
     pose(run*move,s*.32,.136+.115*s*swing,.139+.304*s*swing,-.35,0,s*.63);
     pose(bow,s*.313,.04,.176,-.431,.04,s*.66);
     pose(tap,s*.142,.276,.357,-.12,-s*.55,s*2.35);
     pose(spring,s*.61,.617,.13,-.166,0,s*2.632);
     pose(lead?wind:wind*.62,s*(lead?.498:.306),lead?.23:.353,lead?-.218:.418,-.6,s*.395,s*1.868);
     pose(lead?punch:drive,s*(lead?.107:.472),lead?(power?.493:.559):.092,
       lead?.704:-.145,lead?-1.492:-.378,0,lead?s*.034:s*.41);
     pose(block,s*.132,.489,.518,-.017,-s*.215,s*2.91);
     pose(dodge,s*.578-.128*sideLean,.057,s*dodgeSign>0?.127:-.147,-.32,.08,s*.927);
     pose(recoil,s*.583,.277,.226,-.17,s*.27,s*2.07);
     pose(topple,s*.59,.454,.13,-.334,s*.297,s*2.2);
     pose(seat,s*.398,.068+.027*impact-.035*sigh,.18,-.474,0,s*.538);
     pose(push,s*.365,.064,.305,-.91,0,s*.345);
     pose(stand,s*.568,.408,.126,-.142,0,s*1.931);
     if(i===side)pose(wipe,s*(.279+.074*Math.sin(t*13)),.527,.519,-.161,s*.455,s*2.69);
     if(winning){
       const wave=i===side;
       pose(victory,s*(wave?.596:.387),wave?.623:.067,wave?.207:.189,
          -.24,s*.16,s*(wave?2.54+.494*Math.sin(t*10):1.105));
       pose(celebration,s*.594,.719,.202,-.092,0,s*2.72);
     }
     if(chase){
       const pump=s*swing*move;
       pose(1,s*.361,.091+.174*pump,.127+.337*pump,-.27-.374*pump,0,s*.508);
       pose(notice,s*(lead?.326:.43),lead?.209:.078,lead?.456:.016,-.485,0,s*.964);
       pose(readySet,s*.343,lead?.276:.198,lead?.38:-.279,-.592,s*.194,s*.53);
       pose(alarm,s*.614,.593+.098*s,.21,-.37,s*.12,s*2.584);
       pose(setOff,s*.394,lead?.296:.126,lead?.299:-.197,-.334,s*.13,s*1.152);
       if(flee){
         const wave=Math.sin(TAU*phase+s*PI/2);
         pose(smooth(0,.154,t),s*(.468+.091*wave),.32+.272*wave,.104+.289*pump,
             -.524,s*.117,s*(1.569+wave*.879));
         pose(startled,s*.607,.628,.124,-.327,s*.312,s*2.772);
       }
       if(lead){
         // Keep the carried object at the side. The hand target at the
         // bottom of the scoop compensates for the glove pivot so that
         // the attachment point reaches the same spot on either side.
         // Carry the badge outboard, below the chin. The same lowered
         // socket spans the entire finish transition and both costumes.
         pose(holding,s*(.552+.037*arc+.059*spread),.109+.018*cycle*move
               -.033*spread+.036*flourish+.138*comet,.236-.071*spread+.196*comet,
               -.444-.185*comet,s*.098,s*1.149);
         if(scoop){
           const dx=s*.12,dz=.53;
           const y0=walkHeight(p.x+cs*dx+sn*dz,p.z-sn*dx+cs*dz);
           const pad=.093*1.5;
           pose(scoop,dx/SCALE-sway,(y0+.13-p.y)/SCALE-hips+pad*Math.cos(.82),
               dz/SCALE-thrust-pad*Math.sin(.82),-.82,0,0);
         }
       }else{
         pose(scoop,s*.545,.04,-.055,-.292,0,s*1.05);
         pose(arc,s*.573,.373,.296,-.189,0,s*1.92);
         if(carry||vault)pose(startled,s*.53,.348,.361,-.29,s*.37,s*1.983);
         pose(flourish,s*.662,.428,.121,-.226,0,s*1.892);
         pose(wave,s*(.698-.017*tiltWave),.563+.068*tiltWave,.158,
             -.245,s*.155,s*(2.101+.319*tiltWave));
       }
     }
     const response=attack||falling||rising||m==='hurt'||pickup?1:lag;
     goal.set(x,y,z);
     stage?.wrist?.(p,i,goal);
     wrists[i].lerp(goal,fresh?1:response);
     // A wrist can reach up beneath the chin only ahead of the hood.
     goal.copy(wrists[i]).applyQuaternion(inverse).divide(torso.scale);
     pole.set(s*.74,-1,-.28).applyQuaternion(inverse);
     rot.setFromEuler(euler.set(rx,ry,rz,'YXZ'));
     cuffs[i].slerp(rot,fresh?1:response);
     rot.copy(inverse).multiply(cuffs[i]);
     reach[i](goal,pole,rot);
     const size=1.5+(lead?.342*punch+.125*wind:0)+.14*block;
     arms[i].hand.scale.setScalar(size);

     // The planted portion advances backwards in model space at the speed
     // of the root. Running has a shorter contact and higher recovery arc.
     const phaseLeg=(phase+.5*i)%1;
     const support=.5-.174*run;
     const airborne=clamp((phaseLeg-support)/(1-support));
     const lift=Math.sin(PI*airborne);
     const travel=stepLength*(phaseLeg<=support?support*.5-phaseLeg:(smooth(0,1,airborne)-.5)*support);
     const reachX=travel*mx*move,reachZ=travel*mz*move;
     const wide=.159+.063*Math.abs(mx)*move+.037*block+.043*preload+.086*scoop+.075*jumpBack
         +.051*recoilStep+.039*tuckDown+.047*flourish;
     const leadFoot=s===front;
     const stance=(leadFoot?.113:-.106)*(1-move);
     const localFootX=s*wide+reachX+sideLean*(dodgeSign===s?.151:-.067)-handSign*.111*skip;
     const localFootZ=mix(stance+reachZ+(lead?.068:-.052)*drive
         +(lead?-.129:.108)*skip+.131*arc,.424+.024*s,seat);
     const wx=p.x+SCALE*(cs*localFootX+sn*localFootZ);
     const wz=p.z+SCALE*(-sn*localFootX+cs*localFootZ);
     const terrain=clamp((walkHeight(wx,wz)-p.y)/SCALE,-.069,.069);
     const stepLift=lift*(.126+.083*run)*move;
     const tuck=(lead?.088:.184)*leap+.081*jump+.073*spring+.071*dodge*Number(s===dodgeSign)
         +jumpBack*(lead?.131:.052)+skip*(lead?.17:.039)+arc*(lead?.057:.145);
     const slope=clamp(5*(walkHeight(wx+.1*sn,wz+.1*cs)-walkHeight(wx-.1*sn,wz-.1*cs)),-.24,.24);
     const toe=.508*Math.sin(TAU*airborne)*move*mz+hop*.78-1.024*seat;
     rot.setFromEuler(euler.set(toe-slope,s*(.16+.11*seat),.092*lift*mx,'YXZ'));
     // The front and rear of a planted sole can straddle two different
     // stones. Sample its flat underside after toe pitch and turnout.
     let ankle=.106+terrain+stepLift+tuck+.052*seat;
     if(hop<.025&&stepLift<.065)for(let k=0;k<4;k++){
       sole.set((k&1) ? .079 : -.079,-.104,(k&2) ? .174 : -.091).applyQuaternion(rot);
       const x=wx+SCALE*(cs*sole.x+sn*sole.z),z=wz+SCALE*(-sn*sole.x+cs*sole.z);
       ankle=Math.max(ankle,(walkHeight(x,z)-p.y)/SCALE-sole.y)
     }
     goal.set(localFootX-sway,ankle-hips,localFootZ-thrust);
     pole.set(s*.32,.13,1);
     stage?.ankle?.(p,i,goal,pole,rot);
     plant[i](goal,pole,rot);
   }
   for(let i=0;i<scarf.length;i++){
     const cloth=scarf[i],flutter=Math.sin(h*1.41-.75*i);
     cloth.rotation.set(.122*Math.cos(age*7-.72*i),
       (i?-.041:-.657-.43*move-.435*drive)+.046*flutter+.063*sideLean,
       (i?-.084:.492-.31*move-.327*drive)+.092*flutter+.131*recoil-.027*seat,'YZX')
   }
   // During a chase either child can run in either direction. A local
   // rearward tail follows the hips through a turn, including across ±π.
   const out=chase?-front*(1.076-.264*move)+.189*mx+.136*back
       :-front*clamp(2.39+front*p.yaw,.24,2.08);
   tailPivot.rotation.y=mix(tailPivot.rotation.y,out,fresh?1:1-Math.exp(-dt*12));
   rig.tail(age+side*.96,.24+.7*move,sideLean-.58*wind,.203*cycle*move+hop-.235*recoil+.224*scoop,seat);
   let face=moodFace[p.mood];
   if(start)face=blue?(bow>.46?'relaxed':'curious'):(spring>.28?'joy':'smirk');
   else if(spot)face=notice>.24?'wonder':readySet>.27?'smirk':'curious';
   else if(race)face='effort';
   else if(pickup)face=holding>.71?'joy':scoop>.21?'happy':'curious';
   else if(shock)face=jumpBack>.41?'wonder':'scared';
   else if(trophy)face=flourish>.31||wave>.75?'joy':spread>.23?'smirk':'happy';
   else if(carry||vault)face=startled>.67?'ouch':startled>.13||arc>.12?'wonder':giddy>.19?'smirk':'happy';
   else if(counter)face=setOff>.39?'angry':'effort';
   else if(flee)face=startled>.69?'ouch':'scared';
   else if(winning)face=celebration>.28||(!blue&&party<1.17)?'joy':'happy';
   else if(losing)face=wipe>.54?'ouch':'sad';
   else if(recoil>.12||topple>.24||impact>.15)face='ouch';
   else if(seat>.5)face='wonder';
   else if(block>.06)face='effort';
   else if(punch>.32)face='straining';
   else if(wind>.14)face='angry';
   else if(dodge>.24)face=blue?'smirk':'scared';
   else if(move>.4&&p.mood!=='angry'&&p.mood!=='scared')face='effort';
   const tick=(age+side*1.57)%(blue?3.922:3.156);
   const blink=attack||dodge||recoil||notice||shock||startled||giddy?0:bell(1.11,1.173,1.197,1.262,tick);
   const eyeYaw=eyesOnCrowd?-.29*facing:chase?mix(.8*facing,lookSide,look):.93*sn;
   rig.face(face,blink,eyeYaw,sigh*.7-.32*bow+watchToy*2);
   patch.update(p,hop);
   glove.set(0,-.093,0);
   arms[p.arm].hand.localToWorld(glove);
   head.localToWorld(crown.set(0,1.10,0));
 }
 return {root,rig,glove,crown,update}
}
