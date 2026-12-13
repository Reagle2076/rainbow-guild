import * as T from 'three';
import {type Pt,clamp} from './ringMotion';
import {scriptCenter,type Spell} from './pandaMind';
import type {RingPlayer} from './ringSim';

// Brush space is measured on the floating page, with +y pointing down.
// Timing, pressure and lifts drive both the ink and the performer's wrist.
const strokes=[
 [.10,.26,-.434,-.392,.38,-.464,.066],
 [.295,.455,.008,-.41,-.009,.425,.072],
 [.49,.575,0,-.013,.337,-.06,.062],
 [.61,.715,-.299,.022,-.288,.423,.064],
 [.75,.94,-.503,.461,.501,.388,.082]
];
const tilt=.36,size=1.62;
function point(i:number,t:number){
 const [,,x,y,ex,ey,width]=strokes[i];
 const wave=Math.sin(t*Math.PI);
 const bend=wave*(i===1?.018:i===3?-.006:i===4?-.024:.008);
 const w=width*(.75+.16*Math.cos(2.4*Math.PI*t)+.08*Math.sin(t*7)+.25*Math.exp(-((t-.91)**2)/.006));
 return {x:x+(ex-x)*t+(i%2?bend:0),y:y+(ey-y)*t+(i%2?0:bend),w}
}
export function brushPoint(p:Pt,yaw:number,u:number){
 const c=scriptCenter(p,yaw);
 let q=point(0,0),lift=0;
 for(let i=0;i<strokes.length;i++){
   const [start,end]=strokes[i];
   if(u<start){
     if(i>0){
       const f=clamp((u-strokes[i-1][1])/(start-strokes[i-1][1])),to=point(i,0);
       lift=Math.sin(f*Math.PI)*.088;
       q.x+=(to.x-q.x)*f;q.y+=(to.y-q.y)*f-lift
     }
     break
   }
   q=point(i,clamp((u-start)/(end-start)));
   if(u<end)break
 }
 return {x:c.x+q.x,y:1.16-q.y*Math.cos(tilt),z:c.z+q.y*Math.sin(tilt)+.015+lift}
}

function ink(rival:boolean,resolution=384){
 const fibers=rival?['#ff9b7f73','#ee365c54','#ffffc43d']:['#86dbc273','#48abcd54','#ffffc43d'];
 const canvas=document.createElement('canvas');
 canvas.width=canvas.height=resolution;
 const ctx=canvas.getContext('2d')!;
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
 map.generateMipmaps=false;map.minFilter=T.LinearFilter;
 // Canvas shadow blur uses device pixels, independently of setTransform.
 const blur=resolution/384;
 let last=-1;
 function paint(u:number){
   const key=Math.floor(u*600);
   if(last===key)return;
   last=key;
   const scale=canvas.width/size;
   ctx.setTransform(scale,0,0,scale,canvas.width/2,canvas.height/2);
   ctx.clearRect(-1,-1,2,2);
   const whole=new Path2D();
   for(let i=0;i<strokes.length;i++){
     const [start,end]=strokes[i];
     const t=clamp((u-start)/(end-start));
     if(t<=0)continue;
     // Chisel-shaped entry, thinner travelling edge, then a short press
     // and lift. Use the same centreline as the moving tip of the brush.
     const samples=Math.ceil(t*44),vertical=i%2===1;
     const path=new Path2D();
     for(const side of [-1,1]){
       for(let j=0;j<=samples;j++){
         const f=side===-1?j/samples:1-j/samples;
         const b=point(i,f*t),r=b.w*(1+.043*Math.sin(39*f*t+1.6*i+side));
         const cut=1-clamp(f*t*12),press=clamp((f*t-.91)*12);
         const half=r*(1-.28*cut-(vertical?.04:.41)*press);
         if(vertical){
           const x=b.x-side*half-.018*cut;
           const y=b.y-side*r*.47*cut;
           path.lineTo(x,y)
         }else{
           const x=b.x+side*r*(.61*cut+.26*press)+.012*press;
           const y=b.y+side*half-.017*cut+.028*press;
           path.lineTo(x,y)
         }
       }
     }
     path.closePath();whole.addPath(path)
   }
   if(u>=.1){
     ctx.lineJoin='round';ctx.lineCap='round';
     ctx.shadowBlur=15*blur;ctx.shadowColor=rival?'#ff234d':'#00edcc';
     ctx.strokeStyle=rival?'#7b1135':'#064a49';ctx.lineWidth=.043;ctx.stroke(whole);
     ctx.shadowBlur=6*blur;ctx.shadowColor='#ffda65';
     ctx.strokeStyle='#ffe18a';ctx.lineWidth=.029;ctx.stroke(whole);
     ctx.shadowBlur=0;
     const shade=ctx.createLinearGradient(0,-.5,0,.5);
     shade.addColorStop(0,rival?'#751638':'#113a42');shade.addColorStop(.52,rival?'#2a0d27':'#061c28');shade.addColorStop(1,rival?'#541335':'#0e3330');
     ctx.fillStyle=shade;ctx.fill(whole);
     for(let i=0;i<strokes.length;i++){
       const [start,end]=strokes[i],t=clamp((u-start)/(end-start));
       if(t<=0)continue;
       for(let n=0;n<3;n++){
         ctx.beginPath();ctx.strokeStyle=fibers[n];
         ctx.lineWidth=.004+n*.0006;
         for(let j=0;j<=18;j++){
           const v=j*t*(.83+.037*n)/18;
           const b=point(i,v),f=b.w*(.68-.24*n+.069*Math.sin(j*.36+i));
           ctx.lineTo(b.x-(i%2?f:0),b.y-(i%2?0:f))
         }
         ctx.stroke()
       }
     }
   }
   if(u>.945){
     ctx.save();ctx.translate(.424,.18);ctx.rotate(-.083);
     ctx.fillStyle='#be3426';ctx.fillRect(-.068,-.068,.136,.136);
     ctx.strokeStyle='#ffe697';ctx.lineWidth=.009;ctx.strokeRect(-.064,-.064,.128,.128);
     ctx.beginPath();ctx.moveTo(-.032,-.031);ctx.lineTo(.032,-.031);ctx.lineTo(.032,.026);
     ctx.lineTo(-.028,.026);ctx.lineTo(-.028,0);ctx.lineTo(.007,0);ctx.stroke();ctx.restore()
   }
   map.needsUpdate=true
 }
 return {map,paint}
}

function inkPage(map:T.CanvasTexture){
 const material=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false,fog:false});
 const glyph=new T.Mesh(new T.PlaneGeometry(size,size),material);
 glyph.renderOrder=8;glyph.visible=false;glyph.rotation.x=-tilt;
 return glyph
}

// Each 60-tick cast follows the same pressure curve. Reuse an immutable
// texture per distinct visible drawing, including across duplicate hires.
// Only the maps are shared: position, scale and timing stay per performer.
function makePages(rival:boolean,resolution=192){
 const complete=ink(rival);
 complete.paint(1);
 const frames=new Map<number,T.CanvasTexture>();
 function frame(tick:number){
   if(tick/60>.945)return complete.map;
   // The wrist travels between strokes but leaves no new marks.
   for(let i=0;i<strokes.length-1;i++){
     const end=strokes[i][1];
     if(tick/60>=end&&tick/60<=strokes[i+1][0]){
       tick=Math.ceil(end*60);break
     }
   }
   const cached=frames.get(tick);
   if(cached)return cached;
   const page=ink(rival,resolution);
   page.paint(tick/60);
   frames.set(tick,page.map);
   return page.map
 }
 // Prepare a couple of drawings at a time during idle periods in the
 // shop. Upload the immutable textures there, before the first spell.
 // Without idle time, only the frame currently on screen needs painting.
 let next=6,scheduled=false;
 function warm(renderer:T.WebGLRenderer){
   if(scheduled||typeof requestIdleCallback!=='function')return;
   scheduled=true;
   function slice(deadline:IdleDeadline){
     let budget=2;
     while(next<=56&&budget-- > 0&&deadline.timeRemaining()>4)renderer.initTexture(frame(next++));
     if(next<=56)requestIdleCallback(slice)
   }
   requestIdleCallback(slice)
 }
 return {complete:complete.map,frame,warm}
}
const guildPages:ReturnType<typeof makePages>[]=[];
const closePages:ReturnType<typeof makePages>[]=[];
export function prepareCalligraphy(renderer:T.WebGLRenderer,rival:boolean,close=false){
 const side=Number(rival);
 // Close-ups show the full 384px seal. Allocate this cache only if a
 // calligrapher is actually hired into a small party.
 const pages=close?(closePages[side]??=makePages(rival,384)):guildPages[side];
 pages?.warm(renderer)
}

export function makeCalligraphy(scene:T.Scene,rival=false){
 const pages=guildPages[Number(rival)]??=makePages(rival);
 const live=ink(rival),work=inkPage(live.map),flying=inkPage(pages.complete);
 scene.add(work,flying);
 const tip=new T.Vector3();
 return function update(p:RingPlayer,spells:Spell[],wide=false){
   const state=p.panda!,writing=state.phase==='write',s=spells[0];
   work.visible=writing&&state.u>=.1;
   if(work.visible){
     const c=scriptCenter(p,p.yaw);
     work.position.set(c.x,1.16,c.z);
     const cached=wide?pages:closePages[Number(rival)];
     if(cached)work.material.map=cached.frame(Math.round(state.u*60));
     else{work.material.map=live.map;live.paint(state.u)}
   }
   flying.visible=!!s;
   if(s){
     flying.position.set(s.x,1.16,s.z);
     flying.scale.setScalar(1+.22*Math.sin(Math.min(1,s.age/.25)*Math.PI)+.08*clamp(s.age/.16));
     flying.rotation.z=-Math.sign(s.vx)*.14*Math.sin(Math.min(s.age*9,Math.PI));
   }
   if(!writing||state.u<.1)return null;
   const a=brushPoint(p,p.yaw,state.u);return tip.set(a.x,a.y,a.z)
 }
}
