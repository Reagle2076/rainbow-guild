import * as T from 'three';
import {streamX,streamRadius} from './water';
import {TAU,PI,clamp,smooth,mix,seeded,col,geo,vec,mesh,rand,pick,blob,cube,cyl,between} from './shared';

const W=11.65;
export function edge(x:number,front:boolean){
 const u=x/W, a=Math.pow(Math.max(0,1-Math.pow(Math.abs(u),2.48)),1/2.48);
 const shape=front?7.56+.24*Math.cos(x*1.12)+.1*Math.sin(x*3.1)+.14*Math.sin(x*1.75):
 7.65+.32*Math.sin(x*1.3)+.19*Math.sin(x*1.9)+.11*Math.cos(4*x);
 let z=a*shape;
 return front?mix(z,5.83,smooth(4.0,5.25,x)*smooth(8.82,7.6,x)):-z
}
export function bank(x:number,z:number){
 return Math.max(Math.abs(x-streamX(z))-streamRadius(z),-z-5.29);
}
export function landY(x:number,z:number){
 const pile=(Math.sin(x*1.45-z*.38)*.13+.14*Math.cos(.55*x+z*2)+.18)*smooth(.76,.96,Math.hypot(x/W,z/7.6));
 const d=bank(x,z);
 const m=1-smooth(1.75,2.38,Math.hypot(x+5.95,z+4.25));
 const plaza=1-smooth(2,2.48,Math.hypot(x-1.65,(z+5.45)*2));
 return pile*(1-Math.max(m,plaza))*smooth(.08,.92,d)-.12*(1-smooth(.0,.32,d))-.3*(1-smooth(-.36,0,d));
}
export function inside(x:number,z:number,margin=.1){
 return (Math.abs(x)<W-margin && z>edge(x,false)+margin && z<edge(x,true)-margin&&bank(x,z)>margin)
}
const rng=seeded(4547);
const ns=Float32Array.from({length:65536},()=>rng());
function noise(x:number,z:number){
 const i=Math.floor(x),j=Math.floor(z);
 const a=i&255,b=(i+1)&255,c=(j&255)*256,d=((j+1)&255)*256;
 x=smooth(0,1,x-i);z=smooth(0,1,z-j);
 return mix(mix(ns[a+c],ns[b+c],x),mix(ns[a+d],ns[b+d],x),z)
}
export function path(x:number,z:number){
 const track=z-.35*Math.sin(x*.65)-.12;
 return Math.min(Math.abs(track)*.94,
  Math.abs(x+1.57-1.12*z+.26*Math.sin(z*1.7)) + Math.max(0,z*.8,(-z-3.85)*3),
  Math.abs(x-1+.15*z+.6*Math.sin(z*.85)) + Math.max(0,z*.92),
  Math.hypot(x+.4,z*.98)-1.96);
}
function texture(){
 const can=document.createElement('canvas'),s=1280;can.width=s;can.height=Math.round(s*16/24);
 const g=can.getContext('2d')!,im=g.createImageData(s,can.height);
 let k=0;
 for(let j=0;j<can.height;j++){
  const z=j/can.height*16-8,sx=streamX(z),sr=streamRadius(z);
  for(let i=0;i<s;i++){
   const x=i/s*24-12;
   const a=noise(x*.54,z*.59),b=noise(x*1.36,z*1.56),c=noise(x*4.8,z*5.2),e=noise(x*13,z*17),grain=rng()-.5;
   const rough=(a-.5)*.49+(b-.5)*.29+(c-.5)*.14+(e-.5)*.08+grain*.035;
   const r=Math.hypot(x+.4,z);
   const p=path(x,z), band=Math.abs(r-3.93);
   let dirt=Math.max(1-smooth(.2,1.38,p+rough*2.35),.52*(1-smooth(.12,.78,band+rough)));
   dirt*=.85+.11*(c-.5)+.2*rough;
   const bankD=Math.max(Math.abs(x-sx)-sr,-z-5.26);
   const dist=Math.min(11.66-Math.abs(x),Math.abs(z-edge(x,z>=0)));
   const rim=1-smooth(.04,.44,dist);
   const shade=smooth(.74,.97,Math.hypot(x/11.6,z/7.6))*.45+.26*smooth(.85,.0,bankD);
   const f=clamp(.68+rough*1.48-shade+.16*rim);
   const dots=(e-.5)*6+grain*7+Math.sin(z*57+x*28)*.95;
   const bare=clamp(Math.max(dirt,(1-smooth(.04,.23,bankD))*.84));
   const variation=rough*50+rim*20;
   im.data[k++]=mix(61+(f*f)*132,227+variation,bare)+dots;
   im.data[k++]=mix(143+f*72,196+variation,bare)+dots;
   im.data[k++]=mix(86+f*6,127+variation,bare)+dots;
   im.data[k++]=255;
  }
 }
 g.putImageData(im,0,0);
 const unit=s/24;
 g.translate(s/2,can.height/2);g.scale(unit,unit);
 for(let i=0;i<16400;i++){
  const x=rng()*24-12,z=rng()*16-8;
  const p=path(x,z),size=.012+rng()*.042;
  g.fillStyle=p>.73?(rng()>.45?'#edff8344':'#3e862737'):(rng()>.5?'#fff9c748':'#a086522b');
  g.beginPath();g.ellipse(x,z,size,size*(p>.73?.28:.65),rng()*PI,0,TAU);g.fill();
 }
 const tex=new T.CanvasTexture(can);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
 return tex
}
export function buildLand(obj:T.Group){
 const pos:number[]=[],uv:number[]=[],idx:number[]=[],outline:T.Vector3[]=[];
 const nx=228,nz=139;
 for(let i=0;i<=nx;i++){
   const x=-W*Math.cos(i/nx*PI),back=edge(x,false),front=edge(x,true);
   const a=vec(x,landY(x,front),front);
   if(i<nx)outline.push(a);
   for(let j=0;j<=nz;j++){
     const z=mix(back,front,j/nz),y=landY(x,z);
     pos.push(x,y,z);uv.push(x/24+.5,.5-z/16);
     if(i&&j){const t=i*(nz+1)+j,L=t-nz-1;idx.push(L-1,L,t-1,L,t,t-1)}
   }
 }
 for(let i=nx;i>0;i--){
  const x=-W*Math.cos(i/nx*PI),z=edge(x,false);
  outline.push(vec(x,landY(x,z),z))
 }
 const g=geo(pos,[],idx);g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 const floor=mesh(obj,g,new T.MeshLambertMaterial({map:texture()}));floor.castShadow=false;
 const walls:number[]=[],colors:number[]=[];
 const facets:[number,number,number][]=[[1,0,0xbce465],[1.002,-.16,0x92bd48],[.999,-.39,0x61863c],[.992,-.45,0xf5c580],[.996,-.84,0xebaa66],[.971,-1.34,0xbc7652],[.962,-1.48,0xb47c63],[.964,-1.63,0xe7a673],[.916,-2.61,0xa86b5b],[.845,-3.3,0x996453],[.811,-3.61,0x865669],[.65,-4.3,0x745674],[.48,-5.6,0x6a587c],[0,-6.8,0x786183]];
 const layers=facets.map(([r,y,c],k)=>outline.map((p,i)=>{
    const at=i/outline.length*TAU;
    const lip=smooth(1.38,.95,Math.abs(p.x-6.45))*smooth(5.4,5.8,p.z);
    const v=k===0?0:Math.min(1,-y*.9)*(.28*Math.sin(at*10)+.12*Math.cos(at*19)+.2*Math.sin(at*7+k*.6));
    const q=r+(k>2?.006*Math.cos(i*.9+k):0)-lip*(k>0?.025:0);
    return vec(p.x*q,p.y+y+v,p.z*q)
 }));
 const n=outline.length;
 for(let k=1;k<layers.length;k++)for(let i=0;i<n;i++){
   const j=(i+1)%n,base=.96+.045*Math.sin(i*.41)+.034*Math.cos(i*.73);
   const a=layers[k-1][i],b=layers[k-1][j],c=layers[k][i],d=layers[k][j];
   for(const [p,h] of [[a,0],[c,1],[b,0],[c,1],[d,1],[b,0]] as const){
     walls.push(...p.toArray());colors.push(...col(facets[k-1+h][2]).multiplyScalar(base).lerp(col(0x796997),smooth(-.7,-4.3,p.y)*.65).toArray());
   }
 }
 mesh(obj,geo(walls,colors),new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
 // Split sandstone buttresses below the turf.
 for(let i=0;i<n;i+=Math.floor(rand(5,10))){
   const p=outline[i];if(p.z< -1.5||p.x>5.04&&p.x<7.9)continue;
   const r=rand(.38,.93),ht=rand(1.1,2.36);
   const tint=pick([0xd09065,0xdb9769,0xc17e5c,0xb27b6a,0xe1a172]);
   const crag=cyl(obj,p.x*.888,-ht*.69-.61+p.y,p.z*.907,r,r*.63,ht*1.35,6,tint);
   crag.rotation.z=-p.x*.024;crag.rotation.x=p.z*.033;crag.rotation.y=rand(0,1);
   const geo=crag.geometry;
   const pos=geo.getAttribute('position'),colors=[];
   for(let j=0;j<pos.count;j++)colors.push(...col(tint).lerp(col(0x795b7e),pos.getY(j)>0?.12:.87).toArray());
   geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
   crag.material=new T.MeshLambertMaterial({vertexColors:true});
 }
}
export function buildBridge(o:T.Group){
 const x=7.82,z=-.6;
 const wood=[0xd17c42,0xd78b49,0xe49d51,0xe4984e,0xd7894c];
 for(const d of [-1,1]){
  const y=(s:number)=>.35-s*s*.102;
  for(let j=0;j<8;j++){
    const u=j*.39-1.56,v=u+.39;
    between(o,vec(x+u,y(u)+.34,z+d*.68),vec(x+v,y(v)+.34,z+d*.68),.054,.054,0x9e5431);
    between(o,vec(x+u,y(u)-.12,z+d*.57),vec(x+v,y(v)-.12,z+d*.57),.086,.086,0x82452c);
  }
  for(const s of [-1.56,-.52,.52,1.56]){
    const f=z+d*.69;
    cyl(o,x+s,y(s)+.087,f,.071,.089,.73,8,0x9b5130);
    cyl(o,x+s,y(s)+.44,f,.083,.086,.057,8,0xffc767);
    cyl(o,x+s,y(s)+.105,f,.08,.08,.075,8,0xeaba80)
  }
 }
 for(let i=-6;i<=6;i++){
   const s=i*.254;
   const plank=cube(o,x+s,.35-s*s*.102,z,.246,.105,rand(1.46,1.58),pick(wood));
   plank.rotation.z=-s*.2;
   for(const sign of [-1,1])cyl(o,x+s,.404-s*s*.102,z+.54*sign,.022,.022,.008,5,0x884530)
 }
}
