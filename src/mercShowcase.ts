import * as T from 'three';
import {between,cyl,vec,TAU,smooth,PI} from './shared';
import {oval,part,gem,type Paints} from './mercAnimalHead';
import type {Role} from './mercTypes';

type Limb={s:number;leg:T.Group;foot:T.Group;paw:T.Group;sleeve:T.Group;item:T.Group};
type Model={root:T.Group;head:T.Group;body:T.Group;tail:T.Group;arms:Limb[];spin:T.Group;
  prop:T.Group|null;express:(t:number,walk:number,joy:number,flop:number,strike:number,hurt:number,wink?:number)=>void};
const {sin,cos}=Math,up=vec(0,1,0);
const accent=(a:number,b:number,c:number,d:number,t:number)=>smooth(a,b,t)*smooth(d,c,t);
const point=vec();
function bind(bone:T.Group,start:T.Vector3,end:T.Vector3){
  bone.position.copy(start);
  point.subVectors(end,start);bone.scale.y=Math.max(.02,point.length());
  bone.quaternion.setFromUnitVectors(up,point.normalize())
}

// All poses are photographed from the same real joints as the field model.
// The still is frame zero of its loop. Only the card under inspection runs.
export function makeShowcase(role:Role,c:Paints,model:Model){
  const {root,head,body,tail,arms:[left,right],spin,prop,express}=model;
  const rival=c.r,studio=part(root);
  const local=vec();
  const link=vec();
  function anchor(arm:Limb){
    local.set(.274*arm.s,.117,0).applyEuler(body.rotation).add(body.position);
    bind(arm.sleeve,local,arm.paw.position);
    link.set(.145*arm.s,-.099,0).applyEuler(body.rotation).add(body.position);
    bind(arm.leg,link,arm.foot.position)
  }
  function bodyPose(x:number,y:number,z:number,lean:number,turn:number,tilt:number,
    neck:number,gaze:number,nod:number,roll:number){
    body.position.set(x,y,z);
    body.rotation.set(lean,turn,tilt,'YXZ');
    head.position.set(0,neck,.032);
    head.rotation.set(nod-lean,gaze-turn,roll-tilt,'YXZ');
  }
  function paw(arm:Limb,x:number,y:number,z:number,tilt=0,twist=0,spin=0){
    arm.paw.position.set(x,y,z);arm.item.rotation.set(tilt,twist,spin,role==='fox'?'YXZ':'XYZ')
  }
  function step(arm:Limb,x:number,y:number,z:number,angle=0,roll=0){
    arm.foot.position.set(x,y,z);
    arm.foot.rotation.set(angle,.24*arm.s,roll)
  }
  function twinkle(parent:T.Group,color:number,r:number){
    const g=part(parent);
    for(let i=0;i<2;i++){
      const m=gem(g,color,0,0,i*.004,r);
      m.scale.multiplyScalar(i?.56:1);m.scale.z=.009;
      if(i)m.rotation.z=0;
    }
    return g
  }
  // An apprentice tosses the spinning star off a single paw, winding up
  // with the entire body. Counterbalance the tiptoe pose with the tail.
  function redPanda(u:number){
    const wind=accent(0,.1,.13,.26,u),air=accent(.13,.33,.41,.62,u);
    const land=accent(.49,.61,.63,.79,u),s=sin(TAU*u);
    const coil=.089*wind+.073*land;
    const flip=smooth(.14,.6,u);
    bodyPose(-.039-.055*air,.686+.037*s+.019*air-coil,.03,-.05+.18*wind,.316-.23*wind+.055*s,.159-.31*air,
      .641,.16+.175*air,-.183-.18*air+.135*land,.105+.11*air);
    tail.rotation.set(.34+.19*air+.09*s,.24+.11*wind,.06*s);
    step(left,-.263,.097,-.039,.02);
    step(right,.232,.228+.051*s+.067*air,.336,-.69+.31*wind,-.22);
    paw(left,-.485,.645+.071*s,.021);
    paw(right,.52,.985-.173*wind+.083*air-.077*land,.369);
    spin.position.copy(right.paw.position).add(point.set(.124+.002*air,.278+.473*air,.085));
    spin.rotation.set(1.37-.27*wind+.21*air,-.13-.14*s,-.41+.24*air,'YXZ');
    prop!.rotation.y=.22+TAU*(3*flip+u);
    express(.9+u,.08,rival?0:.36,0,rival?.41:0,0,rival?0:1-smooth(.22,.34,u)*smooth(.96,.84,u));
  }
  // Brace both feet. The free paw joins the other on the bell grip;
  // the bell swings forwards and the knight ducks into its shell.
  function knight(u:number){
    const duck=accent(.02,.18,.22,.38,u),ring=accent(.21,.36,.4,.68,u);
    const sway=sin((u-.35)*TAU*3)*accent(.31,.41,.52,.9,u);
    const a=sin(TAU*u),cx=.026*a;
    bodyPose(cx,.53+.021*a-.092*duck+.053*ring,.02,.062+.19*duck,0,.033*a,
      .661,0,-.191+.217*duck-.093*ring,.034*a);
    step(left,-.352,.074,.09,-.015,.082);
    step(right,.352,.074,.09,-.015,-.082);
    const y=.859-.081*duck+.082*ring+.028*sway;
    paw(left,cx-.128,y+.01,.553+.078*ring);
    paw(right,cx+.072,y,.563+.078*ring,-.473+.425*duck-.904*ring+.15*sway,0,-.11+.18*sway);
    right.item.scale.setScalar(1.34+.09*ring);
    express(.54+u,.05,rival?0:ring*.69,0,.28+.37*duck,0);
  }
  // This prop belongs only to the portrait. The same two medicine slots
  // on the belt continue to be driven by the match in the field.
  const potion=part(studio),motes:T.Group[]=[];
  if(role==='rabbit'){
    const glass=rival?0xd42058:0xf75531;
    oval(potion,rival?0x8c1f4d:0xb13722,0,-.015,0,.17,.158,.17);
    oval(potion,glass,0,.021,0,.173,.155,.172);
    cyl(potion,0,.141,0,.077,.102,.107,12,glass);
    cyl(potion,0,.192,0,.106,.106,.052,12,c.trim);
    cyl(potion,0,.234,0,.062,.071,.061,10,0x874125);
    for(const s of [-1,1])oval(potion,rival?c.trim:0x79bf3d,.063*s,.268,0,.052,.11,.041).rotation.z=-s*.78;
    for(const s of [-1,1])oval(potion,0xfff8d3,s*.034,.04,.161,.048,.067,.013).rotation.z=-s*.73;
    gem(potion,0xfff8d3,0,-.005,.168,.088);
    oval(potion,0xffe6ad,-.115,.071,.112,.023,.042,.019).rotation.z=-.49;
    for(let i=0;i<3;i++)motes.push(twinkle(studio,i===1?0xff94a6:0xfffaab,.083))
  }
  function healer(u:number){
    const s=sin(TAU*u),wave=sin(4*PI*u),give=accent(.04,.31,.52,.77,u);
    const lift=accent(.23,.43,.48,.75,u);
    bodyPose(-.043,.645+.03*s-.054*give,.022,.064+.168*give,.474-.32*give,-.114+.13*give,
       .667,.238-.073*give,-.218+.074*wave,-.158+.167*give);
    step(left,-.217,.097,.127,.097);
    step(right,.15,.092,-.041,-.027);
    right.item.visible=false;
    const px=.267+.073*give,py=.633+.055*lift+.031*wave,pz=.53+.199*give;
    paw(right,px+.222,py-.029,pz-.062);
    paw(left,px-.22,py-.051,pz+.106);
    potion.scale.setScalar(1.43);
    potion.position.set(px,py,pz);
    potion.rotation.set(.03+.06*wave,.075,-.213-.093*give);
    for(let i=0;i<motes.length;i++){
      const t=(u*2+i/3)%1;
      motes[i].position.copy(potion.position).add(point.set(.185+.15*sin(PI*t),.11+.617*t,.096));
      motes[i].scale.setScalar(Math.sin(PI*t)*.89);
    }
    express(.7+u,.69*s,rival?0:.8-.62*give,0,0,0)
  }
  const bolts=part(studio);
  if(role==='deer'){
    const lit=new T.MeshBasicMaterial({color:0xfff6d6});
    const px=[[-.444,.83],[-.23,.725],[-.111,.854],[-.068,.78],[.119,.875],[.248,.77],[.467,.853]];
    for(let i=1;i<px.length;i++){
      const a=vec(...px[i-1],0),b=vec(...px[i],0);
      between(bolts,a,b,.027,.02,rival?0xe42f48:0x25c9ff,5);
      a.z=b.z=.014;between(bolts,a,b,.013,.01,lit,5)
    }
    for(const s of [-1,1])twinkle(bolts,0xffffef,.073).position.set(s*.295,.854,.014);
  }
  function drummer(u:number){
    // Wide airborne opening, alternating rolls, both mallets back up.
    const q=TAU*u,tap=sin(3*q),roll=sin(q);
    const down=accent(.005,.199,.661,.98,u),jump=1-down;
    const a=down*Math.pow(.5+.5*tap,2),b=down*Math.pow(.5-.5*tap,2);
    const h=.612+.11*jump+.019*roll-.081*(a+b);
    bodyPose(.06*roll,h,.025,.014+.154*(a+b),-.07+.201*tap,.16*roll+.073,
      .638,-.112-.131*tap,-.193+.105*(a+b),.124*roll+.044);
    paw(left,-.69+.38*a,h+.516-.362*a,.269+.256*a,.14+1.93*a,.07,.527-1.026*a);
    paw(right,.671-.365*b,h+.41-.302*b,.365+.195*b,.085+2.031*b,.013,-.696+1.171*b);
    step(left,-.298-.102*jump,.091+.078*jump,-.116-.062*jump,.407*jump,-.573*jump);
    step(right,.271+.119*jump,.086+.212*jump,.254,-.67*jump,.55*jump);
    bolts.position.copy(head.position).applyEuler(body.rotation).add(body.position);
    bolts.quaternion.copy(body.quaternion).multiply(head.quaternion);
    bolts.scale.y=1+.011*tap;
    bolts.visible=Math.abs(tap)<.93;
    express(.84+u,.32*roll,rival?0:.33,0,rival?.3:0,0)
  }
  // The mask sits on the character's right. Keep the point of the sword
  // outside that cheek, angled up from the broad stance.
  function swordsman(u:number){
    const tension=accent(.02,.23,.271,.4,u),draw=accent(.252,.392,.447,.72,u);
    const snap=accent(.42,.53,.58,.9,u);
    const s=sin(TAU*u);
    bodyPose(.057-.111*draw,.538-.09*tension+.027*s,.068,.142+.081*draw,-.848+.426*tension-.328*draw,.185-.272*snap,
      .596,-.327-.08*s,-.073+.103*tension,-.15+.116*snap);
    tail.rotation.set(.602+.245*draw+.084*s,1.8-.49*tension+.162*draw,-.205);
    step(left,-.469,.088,-.099,.19,-.17);
    step(right,.281,.11,.182,-.132,.227);
    paw(left,-.563-.076*draw,.844+.102*s,.082-.264*draw);
    paw(right,.178+.082*tension+.166*draw,.552+.113*draw,.457+.193*draw,
      .084+.193*draw, .281-.29*draw, 1.91+.179*tension-2.127*draw);
    express(.37+u,.03,0,0,.412+.13*draw,0);
  }
  const pose=role==='ring'?redPanda:role==='turtle'?knight:role==='rabbit'?healer:
    role==='deer'?drummer:swordsman;
  return (u?:number)=>{
    studio.visible=u!==undefined;
    if(u===undefined){right.item.visible=true;right.item.scale.setScalar(1);return}
    root.rotation.set(0,0,0);
    pose(u);
    anchor(left);anchor(right)
  }
}
