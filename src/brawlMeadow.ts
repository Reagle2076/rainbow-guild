import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {TAU,PI,clamp,smooth,mix,seeded,col,geo,vec,mesh,blob,cyl,between,bake} from './shared';

const {sin,cos,hypot,abs}=Math;
const edge=(x:number,z:number)=>hypot(x/6.75,z/3.95);
const bank=(z:number)=>-7.25-.18*sin(1.7*z)-.22*sin(.64*z);
const exit=(x:number)=>-3.18-.88*(x-5.73);
// The two exits are scenery. Keep a little extra level ground past the
// navigable ellipse so boots, shadows and tails never cut into the banks.
function height(x:number,z:number){
 const rim=smooth(1.09,1.69,edge(x,z));
 const roll=.19+.12*cos(1.7*x+.5*z)+.14*sin(z+.2*x);
 const hill=smooth(5.43,9,x)*smooth(-1,-4,z);
 return rim*roll+.96*hill*smooth(1.09,1.31,edge(x,z))-.91*smooth(-.15,.42,bank(z)-x)
       +.9*smooth(-8.98,-10,x);
}

// Optional separate batches for maps whose boundaries can move between
// rounds. Duels keep the original static batch and texture.
export type MeadowLayers={
 bridge:T.Group;
 landmarks:[T.Group,T.Group];
 shade?:(sx:number,sz:number)=>void;
};
function meadowSurface(layers?:MeadowLayers){
 const c=document.createElement('canvas'),w=c.width=1024,h=c.height=768;
 const g=c.getContext('2d')!,im=g.createImageData(w,h),p=im.data;
 const r=seeded(1914),a=Float32Array.from({length:65536},()=>r()-.5);
 function noise(x:number,z:number){
   const i=Math.floor(x),j=Math.floor(z),u=i&255,v=(i+1)&255;
   const b=(j&255)<<8,d=((j+1)&255)<<8;
   const f=smooth(0,1,x-i),k=smooth(0,1,z-j);
   return mix(mix(a[b+u],a[b+v],f),mix(a[d+u],a[d+v],f),k)
 }
 let q=0;
 // Larger warm/cool masses with broken edges, short flecks on top. The
 // bridge and uphill trail wear out before they reach the centre.
 for(let j=0;j<h;j++){
   const z=j*18/h-9,b=bank(z);
   for(let i=0;i<w;i++){
     const x=i*24/w-12;
     const tone=.61*noise(.57*x,.57*z)+.27*noise(x*1.65,z*1.65)
      +.22*noise(x*4.8,z*4.8)+.12*noise(x*15,z*15);
     const light=clamp(.65+tone*1.23-.43*smooth(1,1.49,edge(x,z)));
     const west=smooth(-4.8,-7.3,x+tone)*smooth(1.24,.49,abs(z)+tone*.77);
     const east=smooth(4.55,7,x+tone)*smooth(1.71,.69,abs(z-exit(x))+tone);
     const path=Math.max(west,east,smooth(.29,-.06,x-b+.21*tone));
     const grain=(r()-.5)*8+tone*29;
     p[q++]=mix(80+light*143,222,path)+grain;
     p[q++]=mix(153+light*67,188,path)+grain;
     p[q++]=mix(74+light*19,113,path)+grain;
     p[q++]=255
   }
 }
 g.putImageData(im,0,0);
 for(let i=0;i<24100;i++){
   const x=r()*w,z=r()*h;
   g.fillStyle=r()<.5?'#fcff9933':'#346b431f';
   g.beginPath();g.ellipse(x,z,.59+2.6*r(),.36+r()*.65,r()*PI,0,TAU);g.fill()
 }
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
 // Save only the two small patches under the rocks, not the whole field.
 const shadows=[[-2.65,-1.3,1.29,.94],[2.65,1.3,1.28,.68]].map(([x,z,s,t])=>{
   const u=(x+12)*w/24,v=(z+9)*h/18,a=s*w/24,b=t*h/18;
   const left=Math.floor(u-a)-1,top=Math.floor(v-b)-1;
   const bare=layers&&g.getImageData(left,top,Math.ceil(a*2)+4,Math.ceil(b*2)+4);
   return (sx:number,sz:number)=>{
     if(bare)g.putImageData(bare,left,top);
     g.save();g.translate(u,v);g.scale(a/sx,b/sz);
     const shadow=g.createRadialGradient(0,0,0,0,0,1);
     shadow.addColorStop(0,'#38382698');shadow.addColorStop(.51,'#52433555');shadow.addColorStop(1,'#47613000');
     g.fillStyle=shadow;g.fillRect(-1,-1,2,2);g.restore()
   }
 });
 for(const draw of shadows)draw(1,1);
 if(layers)layers.shade=(sx,sz)=>{for(const draw of shadows)draw(sx,sz);tex.needsUpdate=true};
 const pos:number[]=[],uv:number[]=[],ids:number[]=[];
 const nx=120,nz=72;
 for(let j=0;j<=nz;j++){
   const z=j*18/nz-9;
   for(let i=0;i<=nx;i++){
     const x=i*24/nx-12;
     pos.push(x,height(x,z),z);uv.push(i/nx,1-j/nz);
     const n=j*(nx+1)+i;
     if(i&&j)ids.push(n-nx-2,n-1,n,n-nx-2,n,n-nx-1)
   }
 }
 const land=geo(pos,[],ids);land.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 return new T.Mesh(land,new T.MeshLambertMaterial({map:tex}))
}

export function makeBrawlMeadow(scene:T.Scene,layers?:MeadowLayers):(time:number)=>void{
 const r=seeded(1387),range=(a:number,b:number)=>mix(a,b,r()),one=(palette:number[])=>palette[Math.floor(r()*palette.length)];
 const o=new T.Group();scene.add(o);o.name='花语林';
 const ground=meadowSurface(layers);ground.receiveShadow=true;o.add(ground);
 scene.background=col(0xb3e9fd);
 const leaves=[0x3e9a5c,0x68b546,0x8cbe37,0xadd444],rocks=[0x9d9584,0xb3a99a,0x8c8787];
 const daisies=[0xfff7dc,0xfffcf9,0xffefad,0xffaf39,0xff6a69,0xff9ca0];
 const rose=[0xcc4965,0xe7677b,0xf88c97,0xffb5b4];
 const stone=new RoundedBoxGeometry(1,1,1,1,.072);
 function block(x:number,y:number,z:number,w:number,h:number,d:number,tint:number){
   const piece=mesh(o,stone,tint,x,y,z);piece.scale.set(w,h,d);return piece
 }

 // Honey-coloured bridge boards, a low rope rail and little bits of foam.
 const water=mesh(o,new T.PlaneGeometry(3.1,18).rotateX(-PI/2),0x38bfce,-8.22,-.217,0);
 water.castShadow=false;
 const firstBoard=o.children.length;
 for(let i=0;i<13;i++){
   const x=-7.02-i*.256,h=.018+.174*sin(i*PI/12);
   block(x,h,0,.249,.119,range(1.83,1.97),one([0xd38848,0xc97440,0xe19858])).rotation.z=-.16*cos(i*PI/12);
   for(const s of [-1,1])cyl(o,x,h+.064,.72*s,.022,.022,.013,6,0x79482d)
 }
 for(const s of [-1,1]){
   for(let i=0;i<3;i++){
     const x=-7.07-i*1.49,z=.922*s,h=i===1?.79:.638;
     block(x,h*.35,z,.177,h*1.3,.177,0xad6535);
     block(x,h,z,.219,.091,.219,0xf1ad5f);
     for(let k=0;k<3;k++)cyl(o,x,h-.115-.034*k,z,.128,.128,.03,8,0xffda8b);
     if(i===2)continue;
     const sag=(u:number)=>vec(x-1.49*u,h-.14+u*(i?-.151:.151)-.145*sin(u*PI),z);
     for(let k=0;k<8;k++)between(o,sag(k/8),sag((k+1)/8),.032,.032,0xf7cb77)
   }
 }
 if(layers)layers.bridge.add(...o.children.slice(firstBoard));
 for(let k=0;k<73;k++){
   const x=range(-9.1,-7.36),z=range(-8,8);
   if(height(x,z)>-.22||abs(z)<1.02)continue;
   const streak=blob(o,x,-.215,z,.029,.006,range(.066,.24),one([0xbaffef,0x91f7e9,0x82e0ea]),true);
   streak.rotation.set(0,.15,0);streak.castShadow=false
 }
 for(let i=0;i<11;i++){
   const x=5.59+i*.397,z=exit(x)+.18*sin(i*.78);
   const tile=block(x,height(x,z)+.034,z,range(1.17,1.59),.17,.491,one([0xfbe1ae,0xffe6bc,0xf2d597]));
   tile.rotation.set(.096,-.83+.047*cos(i*3),0,'YXZ')
 }

 // A tapered ridge of moss and a short sun-marked ruin. Only these two
 // landmarks occupy the playable part of the clearing.
 function boulder(x:number,z:number,s:number){
   const y=height(x,z);
   const rock=blob(o,x,y+.31*s,z,.575*s,.53*s,.54*s,one(rocks),true);
   rock.rotation.x=.135;rock.rotation.z=-.083;
   const cap=blob(o,x-.053*s,y+.696*s,z,.479*s,.173*s,.447*s,0x9ec737,true);
   cap.rotation.set(.111,.14,.123);
   for(let i=0;i<4;i++){
     const a=1.86*i;
     blob(o,x+s*.411*cos(a),y+s*.596,z+s*.348*sin(a),.156*s,.105*s,.141*s,one(leaves),true)
   }
 }
 const firstRock=o.children.length;
 boulder(-2.78,-1.41,.97);boulder(-2.24,-1.2,.61);boulder(-3.17,-1.1,.37);
 if(layers)layers.landmarks[0].add(...o.children.slice(firstRock));
 const wx=2.65,wz=1.3;
 const cream=[0xe9c992,0xffe3b2,0xf2d4a9,0xffe8bc];
 for(const s of [-1,1]){
   for(let i=0;i<(s<0?3:2);i++)
     block(wx+s*.526,.113+i*.223,wz,.459,.221,.442,one(cream));
   block(wx+s*.546,s<0?.714:.492,wz,.495,.12,.476,0xffebb5).rotation.z=s*.07;
 }
 block(wx,.36,wz,.582,.744,.48,0xffdeb0);
 block(wx,.774,wz,.644,.124,.523,0xffe9b9);
 const star=cyl(o,wx,.396,wz+.258,.113,.113,.043,20,0xffa41b);
 star.rotation.x=PI/2;
 for(let i=0;i<8;i++){
   const a=TAU*i/8;
   const ray=cyl(o,wx+.176*sin(a),.396+.176*cos(a),wz+.256,.005,.038,.087,4,0xf5a333);
   ray.rotation.z=-a
 }
 for(let i=0;i<11;i++){
   const x=wx-.32+.042*sin(i*1.3);
   const leaf=blob(o,x,.829-i*.053,wz+Math.min(.272,.139+.108*i),.055,.046,.031,one(leaves),true);
   leaf.rotation.set(.17,.18,(i%2?.63:-.58))
 }

 if(layers)layers.landmarks[1].add(...o.children.slice(firstRock));
 function tree(x:number,z:number,s:number,pink=false){
   const y=height(x,z);
   cyl(o,x,y+.644*s,z,.086*s,.169*s,1.48*s,8,0x905837);
   if(!pink){
     const tones=r()<.5?[0x184f50,0x226858,0x308264,0x78a94e]:[0x1f595e,0x306970,0x398375,0x649e60];
     for(let j=0;j<4;j++){
       const fir=cyl(o,x,y+s*(1.12+.55*j),z,.016*s,s*(.959-.143*j),1.43*s,9,tones[j]);
       fir.rotation.y=j*1.71;fir.rotation.z=sin(j+z)*.048
     }
   }else{
     for(let j=0;j<6;j++){
       const a=TAU*j/6,u=x+.793*s*cos(a),v=z+.712*s*sin(a);
       between(o,vec(x,y+.61*s,z),vec(u,y+1.469*s,v),.114*s,.067*s,0x865039);
       blob(o,u,y+1.57*s,v,.848*s,.734*s,.767*s,rose[j%2]);
       blob(o,x+.569*s*cos(a+.68),y+2.067*s,z+.497*s*sin(a+.68),.876*s,.782*s,.697*s,rose[1+j%2]);
       blob(o,u+.118*s,y+1.92*s,v+.252*s,.372*s,.311*s,.351*s,rose[2+j%2],true)
     }
     blob(o,x,y+2.606*s,z,.873*s,.642*s,.846*s,rose[3])
   }
 }
 for(const [x,z,s] of [[-10,-5.7,1.3],[-8,-7.8,1.5],[-6.63,-6.8,1.15],[-3.61,-6.46,1.1],[-2.35,-7.65,1.28],
   [-1.4,-5.74,.81],[2.18,-6.3,1.16],[3.57,-7.7,1.38],[4.42,-5.56,1.15],[5.83,-6.6,.9],
   [8.44,-4,1.24],[9.46,-3,1.13],[8.08,-1.4,.95],[9.32,.42,1.12]])tree(x,z,s);
 tree(-5.08,-4.99,1.077,true);tree(9.73,-6.98,1.31,true);
 // A glimpse of the floating islands between the pines in wide shots.
 const beyond=new T.Group();
 for(const [x,y,z,s] of [[-.23,-1.34,-15.58,1.06],[1.68,-1.74,-14.5,.51],[-7.6,-1.25,-15.2,1.57]]){
   cyl(beyond,x,y-.75*s,z,s,.39*s,1.43*s,8,0x9398ae);
   cyl(beyond,x,y,z,1.033*s,s,.17*s,8,0x8bc578);
   for(let i=0;i<5;i++){
     const k=sin(i*1.67),h=s*(.55+.25*k);
     cyl(beyond,x+(i-2)*.279*s,y+.49*h,z-.23*k,.01,.208*s,h,7,0x498f80)
   }
 }
 for(let i=0;i<15;i++){
   const cloud=blob(beyond,i*1.35-9,-3.87+sin(i*1.65)*.4,-12.24,1.94,.97,.92,0xecfcff);
   cloud.rotation.set(0,0,.033*i)
 }
 beyond.traverse(v=>{v.castShadow=v.receiveShadow=false});
 bake(beyond,true);scene.add(beyond);
 // Leave the camera-facing bank low, even as the lens follows a runner.
 for(let i=0;i<116;i++){
   const a=i/116*TAU,x=range(7.5,9.33)*cos(a),z=range(4.82,6.53)*sin(a);
   if((x<bank(z)+.28&&x>-9.84)||(x<0&&abs(z)<1.37)||(x>4.7&&abs(z-exit(x))<1.43))continue;
   const s=range(.22,.62)*(z>1?.88:1);
   const y=height(x,z);
   if(r()<.25)blob(o,x,y+.099,z,s,.627*s,.74*s,one(rocks),true);
   else for(let j=-1;j<2;j++)blob(o,x+.58*j*s,y+.167,z+.22*s*cos(j),s*.712,s*(j?.531:.841),.71*s,one(leaves),true)
 }
 // Flowers, grass blades and feather grass share a double-sided vertex batch.
 const pos:number[]=[],tint:number[]=[];
 function triangle(a:T.Vector3,b:T.Vector3,c:T.Vector3,colour:number){
   const hue=col(colour);
   for(const v of [a,b,c]){pos.push(v.x,v.y,v.z);tint.push(hue.r,hue.g,hue.b)}
 }
 function tuft(x:number,z:number,size:number,flower:boolean){
   const y=height(x,z)-.023;
   for(let i=0;i<6;i++){
     const a=i*2.39,x0=x+.07*sin(a),z0=z+.082*cos(a),k=size*range(.47,1.09);
     triangle(vec(x0-.032,y,z0),vec(x0+.032,y,z0),vec(x0+k*.62*cos(a),y+k,z0+k*.39*sin(a)),one(leaves))
   }
   if(!flower)return;
   const h=y+size+.052,s=range(.049,.091),p=vec(x,h,z),color=one(daisies);
   triangle(vec(x-.012,y,z),vec(x+.012,y,z),p,0x578433);
   for(let i=0;i<5;i++){
     const a=i*TAU/5;
     const petal=(d:number,m:number)=>vec(x+s*m*sin(a+d),h+.71*s*m*cos(a+d),z-.68*s*m*cos(a+d));
     const left=petal(-.5,.65),tip=petal(0,1.12),right=petal(.5,.65);
     triangle(p,left,tip,color);triangle(p,tip,right,color)
   }
   triangle(vec(x-.026,h-.011,z+.018),vec(x+.026,h-.011,z+.018),vec(x,h+.027,z+.005),0xff8d00)
 }
 for(let i=0;i<840;i++){
   const a=r()*TAU,d=range(1.056,1.35);
   const x=d*6.75*sin(a),z=d*3.95*cos(a);
   if(x<bank(z)+.09||(x<-5.55&&abs(z)<1.19)||(x>4.81&&abs(z-exit(x))<1.04))continue;
   tuft(x,z,range(.10,.266),sin(3*x+z*2)+r()>.88)
 }
 for(const [x,z] of [[-2.65,-1.3],[wx,wz]]){
   const start=pos.length;
   for(let i=0;i<22;i++){
     const a=r()*TAU;tuft(x+.693*cos(a),z+(x<0?.58:.381)*sin(a),range(.096,.181),r()<.52)
   }
   if(layers)mesh(layers.landmarks[x<0?0:1],geo(pos.splice(start),tint.splice(start)),
     new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})).castShadow=false;
 }
 for(let i=0;i<53;i++){
   const x=3.54+range(-.94,.94),z=-3.91+range(-.307,.307),h=height(x,z)+range(.26,.62);
   const b=x+.162*sin(1.51*i);
   triangle(vec(x-.057,0,z),vec(x+.057,0,z),vec(b,h,z-.17),one([0x4ab776,0x508651,0x7dc547]));
   if(i%4===0)between(o,vec(b,h,z-.17),vec(b+.039,h+.119,z-.17),.032,.012,0xfff1bc,5)
 }
 mesh(o,geo(pos,tint),new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})).castShadow=false;
 bake(o,true);
 const petals=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshBasicMaterial(),45);
 const pose=new T.Object3D();
 const seeds=Array.from({length:petals.count},(_,i)=>{
   petals.setColorAt(i,col(one([0xffc7cf,0xffa0af,0xfff4bd,0xfff8d7])));
   return [range(-6.5,6.5),range(-5.76,3.8),r(),range(.024,.055),range(.088,.169)]
 });
 petals.frustumCulled=false;scene.add(petals);
 return (time:number)=>{
   for(let i=0;i<seeds.length;i++){
     const [x,z,t,size,speed]=seeds[i],u=(time*speed+t)%1;
     pose.position.set(x+2*u+.38*sin(time+i),.05+2.63*(1-u),z+.29*cos(i+time*.88));
     pose.rotation.set(i+.93*time,2*time,i+time*.76);
     pose.scale.set(1,.217,.59).multiplyScalar(size*sin(PI*u));pose.updateMatrix();
     petals.setMatrixAt(i,pose.matrix)
   }
   petals.instanceMatrix.needsUpdate=true
 }
}
