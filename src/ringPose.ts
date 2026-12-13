import * as T from 'three';
import type {Player,Side} from './contest';
import type {RingPlayer} from './ringSim';
import {makePerformer} from './performance';
import {bake,clamp,cyl,mesh,mix,PI,smooth,TAU,vec} from './shared';

// Three little comets chase the star in the middle. Both faces carry the
// enamel pattern so the traveller can turn the ring over in either hand.
const ornaments:Array<T.Group|undefined>=[];
export function makeRing(side:Side,rival=false):T.Group{
 const key=rival?2:side,model=ornaments[key];
 if(model)return model.clone();
 const g=new T.Group();
 const gold=0xffc235,ink=rival?0x30102e:side?0x23247e:0x9b2733;
 const glaze=rival?0xcd123c:side?0x187ef7:0xff551b,shine=rival?0xff7752:side?0x67f7ff:0xffd953;
 const shape=new T.Shape();
 shape.moveTo(.056,-.045);
 shape.bezierCurveTo(.146,-.165,.323,-.125,.363,.073);
 shape.bezierCurveTo(.377,.154,.336,.179,.295,.12);
 shape.bezierCurveTo(.207,.013,.141,.161,.048,.077);
 shape.closePath();
 const star=new T.Shape();
 for(let i=0;i<8;i++){
   const a=i*PI/4,r=i%2?.041:.096;
   if(i)star.lineTo(Math.cos(a)*r,Math.sin(a)*r);else star.moveTo(r,0)
 }
 star.closePath();
 function layer(s:T.Shape,thick:number,c:number,scale:number,turn:number,inset=0){
   const geometry=new T.ExtrudeGeometry(s,{depth:thick,bevelSegments:1,
     bevelSize:.006,bevelThickness:.004,curveSegments:9});
   geometry.translate(0,0,-thick/2).scale(scale,scale,1).translate(inset,0,0)
     .rotateX(-PI/2).rotateY(turn);
   mesh(g,geometry,c)
 }
 for(let i=0;i<3;i++){
   const a=TAU*i/3;
   layer(shape,.041,gold,1,a);
   layer(shape,.054,glaze,.83,a,.033);
   layer(shape,.059,shine,.49,a,.096);
   mesh(g,new T.TorusGeometry(.24,.019,6,40,1.35).rotateX(-PI/2).rotateY(a),ink);
 }
 cyl(g,0,0,0,.142,.142,.065,24,gold);
 cyl(g,0,0,0,.116,.116,.077,24,ink);
 layer(star,.096,0xfffcdb,1,.13);
 bake(g,true);
 const material=(g.children[0] as T.Mesh<T.BufferGeometry,T.MeshLambertMaterial>).material;
 material.emissive.setHex(side&&!rival?0x112661:0x53100a);
 material.emissiveIntensity=.33;
 ornaments[key]=g;
 return g.clone()
}

const pulse=(u:number,a:number,b:number,c:number,d:number)=>smooth(a,b,u)*smooth(d,c,u);
export function makeRingActor(side:Side,rival=false){
 const s=side?1:-1;
 const palm=vec(),hand=vec(),up=vec(0,1,0),goal=vec();
 const turn=new T.Quaternion(),tilt=new T.Euler();
 const prop=makeRing(side,rival),spin=new T.Group();
 spin.add(prop);
 let wind=0,strike=0,release=0,guard=0,dash=0,catching=0,salute=0,flick=0;
 let air=0,extend=0,coil=0,settle=0,kick=0;
 let vx=0,vz=0,camera=0,fall=0;
 const actor=makePerformer(side,{
   rival,
   ground:()=>0,
   lift:()=>air*.565,
   posture(p,hips,chest,head){
     // Load both feet, lead with the hips, let the shoulders hang back,
     // then take the landing on bent knees. Eyes stay on the other player.
     hips.position.y-=.107*coil+.084*settle;
     hips.position.z+=.19*extend+.052*air;
     chest.rotation.x+=.22*coil-.48*air+.23*settle+.2*dash*vz;
     chest.rotation.z+=s*.186*air-.22*vx*dash;
     chest.rotation.y+=s*(.31*air+.28*guard-.13*catching);
     head.rotation.x+=.33*air-.18*coil-.126*settle-.15*dash*vz;
     if(!camera){
       const glance=-.49*Math.sin(p.yaw);
       head.rotation.y=-.83*chest.rotation.y+glance;
     }
   },
   ankle(_p,i,to,pole,rotation){
     const lead=i===side;
     const w=lead?s:-s;
     to.y+=.107*coil+.084*settle;
     if(dash){
       // Stretch one leg opposite the actual flight vector, even on a
       // sideways burst. Keep the two ankles from crossing on lateral cuts.
       const trailing=Math.abs(vx)>.45?w*vx<0:lead;
       const stride=trailing?-.327:.117;
       goal.set(w*.184+vx*stride*.74,trailing?-.20:-.238,vz*stride);
       to.lerp(goal,dash);
       rotation.slerp(turn.setFromEuler(tilt.set(trailing?.41:.057,.15*w,0)),dash)
     }
     if(!kick)return;
     if(lead){
       goal.set(w*.195,mix(-.11,.041,extend),mix(.085,.498,extend));
       pole.set(w*.59,.89,.41);
       turn.setFromEuler(tilt.set(-.29-1.11*extend,w*.14,w*.064,'YXZ'))
     }else{
       goal.set(w*.195,-.148,-.224-.068*extend);
       pole.set(w*.58,.22,1);
       turn.setFromEuler(tilt.set(.76,w*.27,w*.07))
     }
     to.lerp(goal,kick);
     rotation.slerp(turn,kick)
   },
   wrist(p,i,to){
     if(i!==side){
       to.lerp(goal.set(-s*.468,.299,.425),air);
       to.lerp(goal.set(-s*.43,.157,-.212),dash);
       return
     }
     const t=p.age;
     const lean=smooth(.08,.98,-s*Math.sin(p.yaw));
     to.set(s*(.55+.04*Math.sin(t*4)),.186+.035*Math.sin(t*5),.43-.122*lean);
     to.lerp(goal.set(s*.73,.107,-.096),wind);
     to.lerp(goal.set(s*.17,.31,.744),release);
     to.lerp(goal.set(-s*.012,.26,.735),strike);
     to.lerp(goal.set(s*.214,.308,.758),guard);
     to.lerp(goal.set(s*.696,.079,-.106),dash);
     to.lerp(goal.set(s*.611,.121,-.286),kick);
     to.lerp(goal.set(s*.42,.211,.535),catching);
     to.lerp(goal.set(s*.687,.359+.135*flick,.145),salute);
     to.lerp(goal.set(s*.49,.161,.258),fall)
   }
 });
 const {root,rig}=actor;
 const tail=rig.pelvis.children.find(c=>c.userData.preserve)!;
 root.add(spin);
 function update(p:RingPlayer,dt:number){
   const {actU:u,actTime:t,action:a}=p;
   const jumping=a==='kick',swing=a==='throw'||a==='slash',parry=a==='parry';
   const intro=a==='ready',end=a==='win'||a==='lose';
   const opening=intro?1-smooth(.56,.98,u):0;
   const facing=-Math.sign(p.x)*.18;
   const towards=end?smooth(0,.35,t):opening;
   const yaw=p.yaw+towards*Math.atan2(Math.sin(facing-p.yaw),Math.cos(facing-p.yaw));
   const speed=Math.max(.1,Math.hypot(p.vx,p.vz));
   vx=(p.vx*Math.cos(yaw)-p.vz*Math.sin(yaw))/speed;
   vz=(p.vx*Math.sin(yaw)+p.vz*Math.cos(yaw))/speed;
   wind=swing?pulse(u,0,.152,.236,.428):0;
   strike=a==='slash'?pulse(u,.23,.424,.485,.891):0;
   release=a==='throw'?pulse(u,.23,.425,.55,.926):0;
   guard=parry?pulse(u,0,.25,.58,1):0;
   dash=a==='dash'?pulse(u,0,.207,.694,1):0;
   catching=p.held&&a==='free'?smooth(.235,0,p.catchAge):0;
   salute=a==='win'?smooth(0,.252,t):0;
   flick=salute?pulse(t%(side?2.36:1.75),.03,.22,.46,.74):0;
   fall=a==='lose'?smooth(0,.4,t):0;
   camera=Number(intro||end);
   const arc=jumping?clamp((u-.135)/.662):0;
   air=4*arc*(1-arc);
   kick=jumping?pulse(u,.14,.27,.68,.803):0;
   extend=jumping?pulse(u,.281,.451,.54,.73):0;
   coil=jumping?pulse(u,0,.09,.13,.228):0;
   settle=jumping?pulse(u,.728,.824,.85,1):0;
   const pose:Player={...p,yaw,arm:side,
     move:jumping||parry?'guard':swing?'jab':a==='dash'?'dodge':
          a==='lose'&&t<.51?'down':p.move,
     u:a==='lose'&&t<.51?t/.51:swing?Math.min(1,u*.46/.428):u,
     direction:a==='dash'?(vx>0?s:-s):p.direction};
   actor.update(pose,dt);
   tail.rotation.y=-s*(.69+.38*air+.53*dash);
   // The centre of the pinwheel travels with the glove even while hidden,
   // giving the returning prop and its trail a continuous catch position.
   rig.arms[side].hand.localToWorld(hand.set(0,-.045,0));
   const extendArm=Math.max(release,strike,guard);
   const crouch=coil+settle;
   palm.set(s*(.124+.071*salute+.044*wind+.096*dash+.073*kick)*(1-extendArm),
     -.021-.035*wind-.034*opening-.21*guard*(1-guard)-.088*dash*(1-dash)-.057*kick-.069*crouch,
     .204+.041*extendArm-.112*dash+.056*guard-.138*kick)
     .applyAxisAngle(up,yaw).add(hand);
   spin.position.copy(palm);
   const horizontal=Math.max(strike,release,catching);
   spin.rotation.set(.416-.261*wind+.89*guard-.32*horizontal-.41*dash-.16*opening-.56*kick-.25*crouch,yaw,
     -s*(.857+.36*salute-.411*wind-1.11*dash-.25*opening-1.12*kick-.49*crouch)*(1-horizontal)*(1-guard),'YXZ');
   prop.rotation.y=s*(.22*Math.sin(3.21*p.age)+1.55*salute+flick*TAU+1.6*catching);
   spin.visible=p.held&&fall<1;
   spin.scale.setScalar(1-fall)
 }
 return {root,update,palm}
}
