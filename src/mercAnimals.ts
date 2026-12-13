import * as T from 'three';
import {between,cube,cyl,geo,mesh,vec,PI,TAU,smooth,mix,clamp} from './shared';
import {makeShowcase} from './mercShowcase';
import {makeRing} from './ringPose';
import type {RingPlayer} from './ringSim';
import type {Role,Merc} from './mercTypes';
import {animalHead,finish,gem,moon,oval,paints,part,torus,type Paints,type AnimalRole} from './mercAnimalHead';

const {sin,cos,abs}=Math;
const signs=[-1,1];
const pulse=(u:number,a:number,b:number,c:number,d:number)=>smooth(a,b,u)*smooth(d,c,u);
const up=vec(0,1,0);

function badge(o:T.Group,c:Paints,x:number,y:number,z:number,r=.062){
 if(c.r){moon(o,c.shine,x,y,z,r);return}
 for(const s of [-1,0,1]){
   const leaf=gem(o,c.shine,x+r*.93*s,y+r*(s?.03:.43),z,r*.93);
   leaf.scale.x*=.74;leaf.scale.y*=1.07;leaf.rotation.z=PI*.79+s*.85;
 }
 gem(o,c.trim,x,y-r*.626,z,r*.42);
}

// A tapered surface swept along a hook. Shared sections meet cleanly even
// at the colour changes in the red panda's plume.
function plume(tail:T.Group,c:Paints,fox:boolean){
 const rows=fox?[[0,0,.076],[.19,-.077,.151],[.429,-.058,.241],[.649,.05,.31],
   [.84,.196,.309],[.981,.337,.247],[1.088,.445,.152],[1.205,.554,.061],[1.339,.686,.001]]:
   [[0,0,.092],[.126,-.081,.143],[.256,-.11,.196],[.428,-.09,.238],[.607,-.025,.256],
    [.766,.092,.271],[.886,.235,.252],[.976,.385,.227],[1.044,.523,.171],[1.084,.59,.092],[1.094,.627,.004]];
 const n=14,points=rows.map(([z,y])=>vec(0,y,-z));
 const colors=[c.dark,c.fur,c.dark,c.fur,c.dark,c.fur,c.dark,c.fur,c.cream,c.cream];
 const section=rows.map(([,,r],j)=>{
   const a=points[Math.max(0,j-1)],b=points[Math.min(rows.length-1,j+1)];
   const normal=vec(0,a.z-b.z,b.y-a.y).normalize();
   return Array.from({length:n},(_,i)=>points[j].clone().addScaledVector(normal,r*sin(i*TAU/n)).addScaledVector(vec(1),r*cos(i*TAU/n)))
 });
 const p:number[]=[],ix:number[]=[],rgb:number[]=[];
 for(let j=0;j<section.length;j++){
   for(let i=0;i<n;i++){
     const v=section[j][i];p.push(v.x,v.y,v.z);
     if(!j)continue;
     const a=(j-1)*n+i,b=(j-1)*n+(i+1)%n;
     ix.push(a,a+n,b,b,a+n,b+n)
   }
 }
 const surface=geo(p,[],ix).toNonIndexed(),color=new T.Color();
 for(let i=0;i<ix.length;i++){
   const j=Math.floor(i/(6*n));
   color.setHex(fox?(j>4?c.cream:c.fur):colors[j]);
   rgb.push(color.r,color.g,color.b)
 }
 surface.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
 mesh(tail,surface,new T.MeshLambertMaterial({vertexColors:true}));
}
function tassel(o:T.Group,c:Paints,x:number,y:number,z:number){
 oval(o,c.shine,x,y,z,.034);
 cyl(o,x,y-.085,z,.018,.052,.118,8,c.trim);
 cyl(o,x,y-.05,z,.032,.033,.02,8,c.band)
}

function garments(body:T.Group,role:Role,c:Paints){
 const {r,fur,coat,band,dark,trim,cream,shine,spark,badger}=c;
 const ring=role==='ring',fox=role==='fox',deer=role==='deer',rabbit=role==='rabbit';
 const turtle=role==='turtle';
 const tail=part(body,0,-.131,-.236);
 const flames:T.Group[]=[],meds:T.Group[]=[],beats:T.Group[]=[];
 if(ring||fox)plume(tail,c,fox);
 else if(badger||deer||rabbit)oval(tail,badger?dark:cream,0,-.01,-.116,.162,.148,badger?.212:.168,true);
 if(fox)for(let i=0;i<3;i++){
   const f=part(tail,0,.243+.097*i,-.809-.158*i);
   for(const s of signs){
     const x=s*[.313,.291,.205][i];
     oval(f,spark,x,0,0,.06,.073,.06,true);
     oval(f,0xffffef,x+s*.044,0,0,.029,.041,.034);
     between(f,vec(x,.018,0),vec(x,.136,-.077),.043,.003,spark,6)
   }
   flames.push(finish(f,true))
 }
 finish(tail);
 {
   cyl(body,0,.033,0,.311,.266,.436,16,coat);
   const skirt=part(body);skirt.scale.z=.88;
   cyl(skirt,0,-.199,0,.259,.378,.251,16,rabbit?dark:coat);
   cyl(skirt,0,-.313,0,.374,.387,.036,16,badger?trim:fox?trim:dark);
   if(!badger){
     for(const s of signs){
       between(body,vec(s*.196,.211,.144),vec(-s*.089,-.087,.266),.038,.052,rabbit||ring?trim:cream,6)
     }
   }
 }
 const belt=part(body,0,-.119);
 cyl(belt,0,0,0,.311,.327,.099,16,dark);
 if(!badger)cyl(belt,0,-.047,0,.33,.337,.019,16,trim);
 cube(belt,0,0,.319,.136,.105,.032,trim);
 cube(belt,0,0,.339,.088,.061,.021,dark);
 if(!badger)gem(belt,band,0,0,.352,.053);
 if(badger)cube(belt,.039,0,.351,.059,.013,.012,shine);
 if(ring||rabbit){
   for(const s of signs){
     const bag=part(body,.294*s,-.183,.163);bag.rotation.y=s*.81;
     cube(bag,0,0,0,.153,.16,.069,dark);
     cube(bag,0,.036,.027,.169,.086,.049,r?0x686373:0xb2612c);
     gem(bag,trim,0,.003,.059,.041);
   }
 }
 if(rabbit)for(let j=0;j<2;j++){
   const g=part(body,.011+j*.119,-.181,.359);g.rotation.z=(j-.25)*.21;
   cyl(g,0,-.046,0,.067,.017,.155,9,r?0xb8224e:0xf66b13);
   oval(g,r?0xea375f:0xff9a0a,0,.024,0,.067,.052,.062);
   for(const i of [-1,0,1])oval(g,r?trim:0x78ae34,.022*i,.087,.001,.02,.048,.019).rotation.z=-i*.43;
   oval(g,shine,-.02,.022,.053,.011,.029,.008);
   meds.push(finish(g,true))
 }
 if(turtle){
   const shell=part(body,0,.041,-.242);
   oval(shell,trim,0,0,0,.435,.445,.268,true);
   oval(shell,dark,0,0,-.063,.404,.419,.257,true);
   oval(shell,coat,0,0,-.232,.196,.225,.133,true);
   for(let i=0;i<6;i++)oval(shell,coat,.262*cos(i*PI/3),.269*sin(i*PI/3),-.168,.132,.134,.108,true)
 }
 if(rabbit||turtle){
   const cape=part(body,0,.151,-.053);
   cape.rotation.x=-.237;
   cyl(cape,0,0,0,.262,.438,.23,18,coat).scale.z=.941;
   cyl(cape,0,-.104,0,.429,.452,.031,18,trim).scale.z=.941
 }
 {
   const scarf=part(body,0,.214,.011);
   oval(scarf,badger?band:fox?band:ring?band:coat,0,.003,0,.354,.112,.341);
   if(!badger){
     gem(scarf,fox?coat:ring?band:r?coat:trim,0,-.044,.322,.171);
     badge(scarf,c,0,-.045,.359,.05);
   }else{
     for(const s of signs)between(scarf,vec(0,0,.299),vec(s*.092,-.193,.29),.067,.006,band,5);
     oval(scarf,band,0,-.017,.334,.064);
     moon(scarf,trim,.165,-.127,.251,.049)
   }
   if(fox||badger||ring){
     const ribbon=part(scarf,-.076,0,-.262);
     for(const s of signs){
       const end=fox?.92:.594;
       between(ribbon,vec(0,0,0),vec(-.186+s*.097,.081*s,-.323),.043,.094,s>0?band:coat,5);
       between(ribbon,vec(-.186+s*.097,.081*s,-.323),vec(-.25+.102*s,.087*s,-end),.096,.008,s>0?band:coat,5);
     }
     if(fox)badge(ribbon,c,-.19,.079,-.47,.047)
   }
 }
 if(fox){
   const panel=part(body,0,-.242,.287);panel.rotation.x=-.26;
   cube(panel,0,0,0,.194,.231,.035,trim);
   gem(panel,trim,0,-.108,0,.139);
   cube(panel,0,0,.022,.161,.21,.019,coat);
   gem(panel,coat,0,-.092,.027,.117);
   badge(panel,c,0,-.041,.051,.056)
 }
 if(deer)for(const s of signs){
   const d=part(body,.185*s,-.093,.326);d.rotation.set(.216,.16*s,.026*s);
   const lacquer=r?band:coat;
   cyl(d,0,0,0,.181,.17,.209,12,lacquer);
   cyl(d,0,.097,0,.181,.183,.034,12,trim);
   cyl(d,0,-.106,0,.17,.174,.031,12,trim);
   cyl(d,0,.118,0,.163,.163,.023,12,cream);
   gem(d,trim,0,0,.174,.097);
   for(let j=0;j<8;j++){
     const a=j*PI*.25;
     oval(d,shine,.179*sin(a),.077,.179*cos(a),.014)
   }
   const light=part(d,0,0,.189);
   gem(light,spark,0,0,0,.065);gem(light,shine,0,0,.016,.034);
   beats.push(finish(light,true));
   tassel(d,c,s*.115,-.14,.097);
   finish(d,true)
 }
 finish(body);
 return {tail,flames,meds,beats}
}

function limb(root:T.Group,role:Role,c:Paints,s:number){
 const {r,fur,coat,band,dark,trim,cream,shine,badger}=c;
 const ring=role==='ring',fox=role==='fox',deer=role==='deer',rabbit=role==='rabbit';
 const turtle=role==='turtle';
 const toe=badger||ring||deer?dark:fur,skin=badger||ring||fox?dark:fur;
 const foot=part(root),leg=part(root),paw=part(root),sleeve=part(root);
 const thick=turtle?.134:.11;
 const wraps=badger?0xeee0ca:trim;
 cyl(leg,0,.503,0,thick,thick*1.12,1,9,deer?fur:ring||badger?dark:coat);
 {
   if(deer){
     cyl(foot,0,0,.02,.079,.102,.164,7,toe);
     cyl(foot,0,.082,.021,.083,.086,.034,7,trim);
   }else{
     oval(foot,toe,0,.029,.03,.127,.119,.162);
     for(const i of [-1,0,1])oval(foot,turtle?cream:toe,i*.061,-.017,.14,.05,.058,.071);
     if(fox||turtle||rabbit)cyl(leg,0,.731,0,.11,.119,.12,10,trim)
   }
   if(badger||ring){
     oval(foot,0x714354,0,-.08,.04,.074,.019,.081);
     for(const i of [-1,0,1])oval(foot,0xbe7c8c,i*.056,-.071,.144,.024,.016,.026);
   }
 }
 {
   cyl(sleeve,0,.42,0,.101,.114,.84,10,fox?cream:turtle||deer?fur:coat);
   cyl(sleeve,0,.401,0,.139,.108,.58,10,badger?dark:fox?cream:coat);
   cyl(sleeve,0,.682,0,.144,.145,.071,10,badger?coat:wraps);
   const r0=badger?.134:.104;
   oval(paw,skin,0,0,0,r0,r0,r0);
   if(badger){
     for(const i of [-1,0,1])oval(paw,dark,i*.06,.014,.078,.047,.079,.063);
     for(let i=0;i<3;i++)cyl(sleeve,0,.65+i*.109,0,.14,.129,.124,12,i===1?0xd4c2b0:wraps);
   }
   oval(paw,skin,-s*.072,-.021,.064,.05,.046,.069)
 }
 finish(paw);finish(sleeve);finish(foot);finish(leg);
 // The item pivots at the grip. During casts it follows the same animated
 // paw; the ring has a separate world-space socket for catching a live disc.
 const item=part(paw);
 if(turtle&&s===1){
   const bronze=r?0x68636e:0x9e552d;
   torus(item,trim,0,-.024,0,.129,.036);
   oval(item,bronze,0,-.224,0,.243,.238,.243);
   cyl(item,0,-.304,0,.242,.285,.299,18,bronze);
   cyl(item,0,-.225,0,.248,.251,.034,18,trim);
   cyl(item,0,-.439,0,.289,.313,.056,18,trim);
   cyl(item,0,-.468,0,.251,.251,.005,18,dark);
   oval(item,trim,0,-.475,0,.083);
   badge(item,c,0,-.327,.287,.081)
 }
 if(rabbit&&s===1){
   cyl(item,0,.106,0,.067,.041,.488,11,dark);
   cyl(item,0,.307,0,.098,.067,.116,11,trim);
   cyl(item,0,.359,0,.091,.092,.032,11,shine);
   oval(item,trim,0,-.138,0,.054)
 }
 if(deer){
   cyl(item,0,.084,0,.027,.02,.443,8,dark);
   cyl(item,0,.228,0,.037,.036,.055,8,trim);
   oval(item,cream,0,.325,0,.093,.092,.102,true);
   oval(item,trim,0,-.126,0,.04)
 }
 if(fox&&s===1){
   cyl(item,0,.019,0,.039,.037,.398,9,dark);
   for(const y of [-.174,-.108,.104])cyl(item,0,y,0,.043,.044,.032,9,trim);
   cyl(item,0,.154,0,.128,.116,.039,8,trim);
   const blade=part(item);
   between(blade,vec(0,.141,0),vec(0,.818,.014),.049,.029,cream,5);
   between(blade,vec(0,.801,.014),vec(0,.967,.07),.033,.001,shine,5);
   between(blade,vec(0,.179,-.029),vec(0,.814,-.013),.027,.014,r?0xb190cf:0x68c0ac,5);
   gem(item,band,0,.148,.115,.079)
 }
 finish(item,true);
 return {s,foot,leg,paw,sleeve,item}
}

function bind(g:T.Group,x:number,y:number,z:number,to:T.Vector3,offset:T.Vector3){
 g.position.set(x,y,z);offset.copy(to).sub(g.position);
 g.scale.y=Math.max(.02,offset.length());g.quaternion.setFromUnitVectors(up,offset.normalize())
}

export function makeMercAnimal(role:AnimalRole,rival:boolean){
 const c=paints(role,rival);
 const ring=role==='ring',fox=role==='fox',deer=role==='deer',rabbit=role==='rabbit';
 const turtle=role==='turtle',badger=role==='chestnut';
 const root=new T.Group(),body=part(root);
 // The skull is always present, so the first part in the costume batch
 // stays visible regardless of medicine count, tail lights or held item.
 const {head,express}=animalHead(body,role,c);
 const {tail,flames,meds,beats}=garments(body,role,c);
 const arms=signs.map(s=>limb(root,role,c,s));
 const spin=part(root),prop=ring?makeRing(0,rival):null;
 if(prop)spin.add(prop);
 let run=0,phase=0,side=0,fwd=0;
 let showcase:ReturnType<typeof makeShowcase>|undefined;
 const palm=vec(),offset=vec(),goal=vec(),grip=vec();
 function update(p:RingPlayer,dt:number){
   const state=p as Partial<Merc>,sk=state.skill??'idle',v=state.skillU??0;
   const pose=(p as RingPlayer & {showcase?:number}).showcase;
   if(pose!==undefined&&!showcase)showcase=makeShowcase(role,c,{root,head,body,tail,arms,spin,prop,express});
   const t=p.age,a=p.action,u=p.actU;
   const ready=a==='ready',end=a==='win'||a==='lose',free=a==='free';
   if(ready)run=phase=fwd=side=0;
   const front=ready?1-smooth(.53,.96,u):end?smooth(0,.37,p.actTime):0;
   const angle=-Math.sign(p.x)*.182-p.yaw;
   const yaw=p.yaw+front*Math.atan2(sin(angle),cos(angle));
   root.position.set(p.x,p.y,p.z);root.rotation.y=yaw;
   const cadence=(state.id??0)*2.39996;
   const breath=sin(t*4.02+cadence),flick=sin(t*6.22+cadence);
   const prep=ready?sin(PI*smooth(.068,.737,u)):0;
   const win=a==='win'?smooth(.083,.488,p.actTime):0;
   const lose=a==='lose'?smooth(.028,.497,p.actTime):0;
   const hurt=a==='hurt'?sin(PI*clamp(u*1.41)):0;
   const dash=a==='dash'?pulse(u,0,.191,.704,1):0;
   const kick=a==='kick'?pulse(u,.082,.281,.661,.886):0;
   const kickOut=kick?pulse(u,.283,.442,.526,.761):0;
   const hop=a==='kick'?sin(PI*smooth(.118,.864,u))*(ring?.481:.095):0;
   const guard=a==='parry'?pulse(u,0,.18,.62,1):sk==='guard'?pulse(v,0,.12,.74,1):0;
   const reach=sk==='heal'||sk==='shield'?pulse(v,0,.38,.84,1):0;
   const ringOut=a==='throw'||a==='slash';
   const triple=sk==='flurry',swing=a==='throw'||a==='slash'||sk==='basic'||triple||sk==='bell';
   // Treat each leaf of the flurry as a separate swing. Its three
   // contact frames coincide with 22%, 50% and 78% of the cast.
   const hit=ringOut?u:triple?Math.max(0,(v-.08)/.28)%1:v;
   const swingSide=triple&&v>=.36&&v<.64?-1:1;
   const wind=swing?pulse(hit,0,.21,.266,.452):0;
   const strike=swing?pulse(hit,.219,.449,.532,.892):0;
   const cut=swing?smooth(.183,.711,hit):0;
   const clang=sk==='bell'?sin(v*PI*5)*pulse(v,.18,.368,.745,1):0;
   const drum=sk==='drum'||sk==='chain'||sk==='bolt';
   const aim=drum?pulse(v,0,.175,.273,.482):0;
   const beat=drum?pulse(v,.274,.47,.558,.944):0;
   const hide=state.hidden?1:0;
   const ease=1-Math.exp(-dt*18),speed=Math.hypot(p.vx,p.vz);
   run=mix(run,clamp(speed/3.45),ease);
   fwd=mix(fwd,(p.vz*cos(yaw)+p.vx*sin(yaw))/Math.max(.15,speed),ease);
   side=mix(side,(p.vx*cos(yaw)-p.vz*sin(yaw))/Math.max(.15,speed),ease);
   phase+=dt*(8.1+10*run);
   const walk=run*sin(phase+cadence),stride=run*cos(phase+cadence);
   const sign=badger?(p.arm?1:-1):swingSide;
   const twist=sign*(.39*wind-.46*strike)+.24*kick-.201*guard-.13*walk;
   const spring=win*Math.max(0,sin(p.actTime*5.7))**2*.167;
   const air=hop+spring+.052*dash;
   const hip=.651+.016*breath+.053*abs(walk)+air-.221*lose-.081*guard-.065*wind-.071*beat-.06*prep-.126*hide;
   const lean=.119*run*fwd+.112*prep+.339*dash*fwd-.293*hurt-.344*kick+.139*reach+.171*strike+.159*beat+.195*hide;
   body.position.set(.038*walk+.087*twist,hip,-.095*hurt+.114*strike+.132*kickOut+.07*guard);
   body.rotation.set(lean,twist,.06*walk+.127*kick-.259*side*dash-.24*lose-.093*twist,'XYZ');
   const bow=.661;
   head.position.set(0,bow+.009*breath,.019);
   head.rotation.set(-.178-.66*lean+.134*prep-.079*win+.428*lose+.049*breath,
     -(.65+.16*clamp(-cos(yaw)))*sin(yaw)-.71*twist,-.077*walk+.1*win*flick-.096*prep+.128*hurt,'XYZ');
   express(t+cadence,walk,win,lose,Math.max(strike,kickOut,beat),hurt);
   tail.rotation.set(.095*breath+.123*walk+.223*win-.164*run,
     ((ring||fox)?.701:.385)-.347*run+.095*sin(t*3.07)+.139*walk-.24*twist,-.083*stride);
   for(let i=0;i<flames.length;i++){
     flames[i].visible=i<(state.flames??3);
     flames[i].scale.setScalar(1+.108*sin(9*t+i*2))
   }
   for(let i=0;i<meds.length;i++)meds[i].visible=i<(state.meds??2);
   for(let i=0;i<beats.length;i++)beats[i].visible=i<(state.beats??2);
   for(const {s,foot,leg,paw,sleeve,item} of arms){
     const x=s*.157,lead=sign===s;
     const step=stride*s;
     const y=.088+Math.max(0,walk*s)*.146+air+.042*hurt;
     foot.position.set(x+.131*step*side+s*(.069*win+.05*guard),
       y,.019+.211*step*fwd+.216*lose-.098*twist*s+.072*strike*sign*s);
     foot.rotation.set(walk*s*.261-.741*lose+.298*spring,s*.174,.057*walk);
     if(kick){
       if(lead){
         foot.position.lerp(goal.set(.192*s,.439+air+.394*kickOut,.281+.72*kickOut),kick);
         foot.rotation.x-=kick*(.451+.912*kickOut)
       }else{
         foot.position.lerp(goal.set(.168*s,.085+air,-.072-.19*hop),kick);
         foot.rotation.x+=hop*.98
       }
     }
     if(dash)foot.position.lerp(goal.set(x+.31*side*s,.143,.353*fwd*s),dash);
     bind(leg,x,hip-.092,body.position.z,foot.position,offset);
     const carry=badger?.389:deer?.48:.418;
     const homeY=badger?.199:deer?.167:turtle?.152:.057;
     const swingStep=step*(deer?.064:.172);
     paw.position.set(s*(carry+.029*flick)-swingStep*side,hip+homeY+.027*breath+.034*s*walk,
       (badger?.421:deer?.349:.283)-swingStep*fwd);
     if(s>0&&ring)paw.position.set(.514+.021*breath,hip+.192+.038*flick,.339-.101*step*fwd);
     if(s>0&&turtle)paw.position.set(.396,hip+.239+.023*breath,.411-.05*step*fwd);
     if(fox&&s===1)paw.position.set(.441,hip+.058,.333-.094*step*fwd);
     paw.position.lerp(goal.set(.69*s,hip+.025,-.111),dash);
     paw.position.lerp(goal.set(s*.524,hip+.197,lead?-.06:.409),kick);
     paw.position.lerp(goal.set(s*(ring?.231:.179),hip+.231,.613),guard);
     if(swing){
       const active=badger?lead:s>0;
       if(active){
         paw.position.lerp(goal.set(s*.617,hip+.169,-.072),wind);
         paw.position.lerp(goal.set(fox?.386*swingSide*(1-2*cut):badger?.182*s:.128,hip+.224,badger?.941:.808),strike)
       }else{
         paw.position.lerp(goal.set(s*.433,hip+.26,.498),wind);
         paw.position.lerp(goal.set(s*.533,hip+.06,.106),strike)
       }
     }
     if(deer){
       paw.position.lerp(goal.set(.526*s,hip+.37,.376),aim);
       paw.position.lerp(goal.set(.372*s,hip+.163,.413),beat);
     }
     if(rabbit)paw.position.lerp(goal.set(s*.204,hip+.225+.081*sin(v*PI),.564),reach);
     paw.position.lerp(goal.set(.286*s,hip+.194,.459),prep*(deer?.25:.63));
     // A salute is different for each prop: raise the bell, tap the
     // mallets together or tuck the pestle to the chest.
     if(win){
       goal.set(s*.568,hip+.27+.07*s*flick,.242);
       if(turtle&&s>0)goal.set(.593,hip+.532+.07*breath,.459);
       if(deer)goal.set(s*(.299+.049*flick),hip+.205+.051*breath,.448);
       if(rabbit)goal.set(.144*s,hip+.116,.365);
       if(badger)goal.set(.388*s,hip+.211+.126*s*flick,.445);
       paw.position.lerp(goal,win)
     }
     paw.position.lerp(goal.set(s*.413,.17,.266),lose);
     const shoulder=s*.273;
     bind(sleeve,shoulder*cos(twist),hip+.117,body.position.z-shoulder*sin(twist),paw.position,offset);
     if(turtle)item.rotation.set(-.257-.721*guard-.745*strike-.471*clang,0,.084*sin(4*t)+.441*clang);
     if(deer)item.rotation.set(.179+1.706*beat-.431*aim,.083*s,s*(-.271+.171*step+.591*beat+win*(.81+.295*flick)));
     if(rabbit)item.rotation.set(.251+1.409*strike+.18*reach-.291*wind+.662*win,0,-.294+.052*flick-.469*win);
     if(fox){
       const angle=swing?mix(.18,swingSide*mix(1.34,-1.34,cut),pulse(hit,0,.2,.708,1)):.18;
       const tilt=mix(1.716-.097*walk,.99+.33*strike,Math.max(strike,wind));
       item.rotation.set(tilt-.87*win,angle,-.57*(1-strike)*(1-win),'YXZ')
     }
     if(s===1)grip.copy(paw.position)
   }
   if(prop){
     const caught=p.held&&free?smooth(.22,0,p.catchAge):0;
     spin.position.copy(grip).add(goal.set(.157*(1-strike-guard)+.085*win+.163*kick,
       .039+.089*win-.264*dash,.174+.123*guard-.207*kick-.078*win));
     spin.rotation.set(1.02-.956*strike+.298*guard-.829*dash,-.187+.42*win,
       -.435*(1-strike)*(1-guard)-.147*win,'YXZ');
     prop.rotation.y=.266*breath+1.691*caught+.226*wind+win*TAU*pulse(p.actTime%2.1,0,.56,.67,.99);
     spin.visible=p.held&&lose<.82;spin.scale.setScalar(1-lose);
     grip.copy(spin.position)
   }
   showcase?.(pose);
   root.localToWorld(palm.copy(grip));
 }
 return {root,palm,update}
}

