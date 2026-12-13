import * as T from 'three';
import {between,geo,mesh,vec,TAU} from './shared';

// The half-mask is built directly in the fox's head frame, with its own
// recessed eye. All plates, gilding and the slit bake into the head mesh.
export function foxMask(head:T.Group,rival:boolean):void {
  const rim=rival?0xaea5c7:0xf9af27,light=rival?0xf9efff:0xffe189,bronze=rival?0x72627f:0xb55a15;
  const black=rival?0x120e1c:0x071d19,low=rival?0x24192f:0x0b382e;
  const jade=rival?0x3b2952:0x165542,high=rival?0x584273:0x277456;
  const fire=rival?0xd464ff:0xffb514,hot=rival?0xffdeff:0xfff9ad;
  const pos:number[]=[],rgb:number[]=[];
  type Point=T.Vector3;
  const color=new T.Color(),origin=vec(.042,.025,.08);
  function face(c:number,a:Point,b:Point,d:Point,pivot=origin,glow=1){
    const n=b.clone().sub(a).cross(d.clone().sub(a));
    const reverse=n.dot(a.clone().sub(pivot))<0;
    color.setHex(c).multiplyScalar(glow);
    for(const v of reverse?[a,d,b]:[a,b,d]){
      pos.push(v.x,v.y,v.z);rgb.push(color.r,color.g,color.b)
    }
  }
  function fan(p:Point,q:Point[],colors:number[],glow=1){
    for(let i=0;i<q.length;i++)face(colors[i%colors.length],p,q[i],q[(i+1)%q.length],origin,glow)
  }
  function line(a:Point,b:Point,r:number,c=rim,t=r){between(head,a,b,r,t,c,6)}

  // Each spoke runs from the opening under the brow to a point on the
  // silhouette. The last three spokes form the projecting snout and jaw.
  const contour=[
    vec(.045,.065,.531),vec(-.027,.255,.465),vec(.064,.379,.319),
    vec(.237,.407,.224),vec(.371,.348,.212),vec(.485,.246,.199),
    vec(.57,.125,.177),vec(.53,-.006,.26),vec(.56,-.107,.249),
    vec(.491,-.189,.341),vec(.39,-.226,.414),vec(.269,-.186,.489),
    vec(.154,-.118,.534),vec(.094,-.033,.538)
  ];
  const slit=[
    vec(.107,.023,.541),vec(.123,.07,.533),vec(.171,.085,.52),
    vec(.236,.104,.502),vec(.308,.13,.461),vec(.394,.157,.389),
    vec(.467,.178,.315),vec(.42,.075,.384),vec(.386,.012,.421),
    vec(.339,-.036,.462),vec(.276,-.06,.5),vec(.2,-.056,.525),
    vec(.147,-.028,.535),vec(.122,-.004,.538)
  ];
  const colors=[jade,jade,high,jade,jade,low,low,jade,low,black,low,low,jade,low];
  const inner=contour.map((v,i)=>v.clone().lerp(slit[i],.105).add(vec(.005,.003,.008)));
  const back=contour.map(v=>v.clone().lerp(origin,.104));
  for(let i=0;i<contour.length;i++){
    const j=(i+1)%contour.length,a=contour[i],b=contour[j];
    face(black,a,b,back[i]);face(black,back[i],back[j],b);
    face(i<6?light:bronze,a,b,inner[i]);face(rim,inner[i],inner[j],b);
    face(colors[i],inner[i],slit[i],inner[j]);face(colors[j],inner[j],slit[i],slit[j]);
  }
  fan(vec(.269,.035,.525),slit,[black,0x100f17]);

  // A single, sharply swept lantern eye. Overbright vertices preserve
  // the luminous core without adding a separate emissive draw call.
  const eye=[vec(.149,.041,.549),vec(.227,.062,.536),vec(.313,.09,.485),
    vec(.41,.139,.388),vec(.365,.04,.45),vec(.312,-.003,.486),
    vec(.262,-.028,.514),vec(.215,-.029,.54),vec(.178,-.002,.545)];
  const pupil=vec(.25,.023,.549);
  fan(pupil,eye,[fire],1.6);
  fan(vec(.244,.027,.56),eye.map(p=>p.clone().lerp(pupil,.31).add(vec(0,0,.005))),[hot],1.65);

  // The sloping brows sit well above the glowing aperture and remain
  // legible from a high camera, even in a small hiring portrait.
  const snarl=[vec(.058,.123,.533),vec(.199,.189,.523),vec(.339,.219,.432),
    vec(.462,.223,.326),vec(.546,.216,.254),vec(.405,.152,.398),
    vec(.299,.106,.488),vec(.17,.064,.536),vec(.103,.016,.556)];
  fan(vec(.239,.133,.557),snarl,[jade,high,high,jade,low,low,low,black,low]);
  line(snarl[5],snarl[6],.004,rim,.011);
  line(snarl[6],snarl[7],.011,rim,.007);
  line(snarl[7],snarl[8],.007,rim,.002);

  // Each horn has its own hexagonal socket, heavy base and offset tip.
  function horn(base:Point,bend:Point,tip:Point,r:number){
    const section=(o:Point,radius:number)=>Array.from({length:6},(_,i)=>
      o.clone().add(vec(radius*Math.cos(TAU*i/6),0,radius*Math.sin(TAU*i/6))));
    const start=section(base,r),mid=section(bend,.63*r);
    const shade=[rim,light,rim,bronze,bronze,rim];
    for(let i=0;i<6;i++){
      const j=(i+1)%6;
      face(shade[i],start[i],mid[i],start[j],base);
      face(shade[i],mid[i],mid[j],start[j],bend);
      face(shade[i],mid[i],mid[j],tip,bend)
    }
    line(base.clone().add(vec(0,-.045,0)),base,r*1.17,low,r*1.1);
  }
  horn(vec(.095,.302,.412),vec(.052,.416,.396),vec(.064,.574,.358),.082);
  horn(vec(.42,.247,.288),vec(.478,.336,.268),vec(.489,.463,.232),.063);

  const muzzle=[vec(.244,-.09,.529),vec(.384,-.031,.451),vec(.51,-.029,.343),
    vec(.524,-.152,.361),vec(.397,-.205,.43),vec(.272,-.175,.509)];
  fan(vec(.429,-.093,.501),muzzle,[low,jade,jade,low,black,low]);
  line(vec(.344,-.117,.495),vec(.451,-.129,.478),.017,black);
  line(vec(.451,-.129,.478),vec(.522,-.138,.381),.017,black);
  line(vec(.319,-.13,.507),vec(.293,-.031,.542),.029,rim,.002);
  line(vec(.507,-.14,.391),vec(.52,-.059,.405),.026,rim,.002);
  line(vec(.343,-.147,.494),vec(.448,-.152,.471),.009,rim);
  line(vec(.448,-.152,.471),vec(.502,-.156,.39),.009,rim,.005);
  mesh(head,geo(pos,rgb),new T.MeshLambertMaterial({vertexColors:true}));
}
