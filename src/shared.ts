import * as T from 'three';
export const PI=Math.PI,TAU=PI*2;
export const clamp=(a:number,l=0,h=1)=>Math.max(l,Math.min(h,a));
export const mix=(a:number,b:number,q:number)=>a+(b-a)*q;
export const smooth=(a:number,b:number,x:number)=>{let t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
export function seeded(s:number){return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296}}
export const rnd=seeded(245906);
export const rand=(a:number,b:number)=>mix(a,b,rnd());
export const pick=<U>(a:U[]):U=>a[Math.floor(rnd()*a.length)];
export const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
export const col=(s:T.ColorRepresentation)=>new T.Color(s);
export const mat=(color:T.ColorRepresentation)=>new T.MeshLambertMaterial({color});
const paints=new Map<number,T.MeshLambertMaterial>();
export type Paint=number|T.Material;
export function getMat(m:Paint){
 if(typeof m!=='number')return m;
 if(!paints.has(m))paints.set(m,mat(m));
 return paints.get(m)!;
}
export function mesh(obj:T.Object3D,g:T.BufferGeometry,m:Paint,x=0,y=0,z=0){
 const o=new T.Mesh(g,getMat(m));o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;obj.add(o);return o
}
const ico=new T.IcosahedronGeometry(1,1),box=new T.BoxGeometry(1,1,1), lo=new T.DodecahedronGeometry(1,0);
export function blob(obj:T.Object3D,x:number,y:number,z:number,rx:number,ry:number,rz:number,m:Paint,coarse=false){
 const o=mesh(obj,coarse?lo:ico,m,x,y,z);o.scale.set(rx,ry,rz);o.rotation.set(rand(-.18,.18),rnd()*TAU,rand(-.14,.14));return o
}
export function cube(obj:T.Object3D,x:number,y:number,z:number,dx:number,dy:number,dz:number,m:Paint){
 const o=mesh(obj,box,m,x,y,z);o.scale.set(dx,dy,dz);return o
}
export function cyl(obj:T.Object3D,x:number,y:number,z:number,rt:number,rb:number,h:number,n:number,m:Paint){
 return mesh(obj,new T.CylinderGeometry(rt,rb,h,n),m,x,y,z);
}
export function between(obj:T.Object3D,a:T.Vector3,b:T.Vector3,r1:number,r2:number,m:Paint,n=7){
 const p=a.clone().lerp(b,.5), o=cyl(obj,p.x,p.y,p.z,r2,r1,a.distanceTo(b),n,m);
 o.quaternion.setFromUnitVectors(vec(0,1,0),b.clone().sub(a).normalize());return o
}
export function geo(pos:number[],colors:number[],index?:number[]){
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 if(colors.length)g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 if(index)g.setIndex(index);
 g.computeVertexNormals();return g
}
// Pack rigid pieces in the local frame of their parent. Animated subtrees keep their pivots.
export function bake(root:T.Group,indexed=false){
 root.updateWorldMatrix(true,true);
 const inv=root.matrixWorld.clone().invert();
 const groups=new Map<string,{pos:number[],nr:number[],co:number[],indices:number[],cast:boolean,receive:boolean,side:T.Side}>();
 const parts:T.Mesh[]=[];
 function visit(o:T.Object3D){
   if(o.userData.dynamic||!o.visible)return;
   if(o instanceof T.Mesh && !(o instanceof T.InstancedMesh) && !Array.isArray(o.material)){
     const m=o.material;
     const g=o.geometry as T.BufferGeometry;
     if(!m.transparent && !m.map && m.color && !m.isMeshBasicMaterial && !m.isShaderMaterial && g.getAttribute('normal') && !m.emissive?.getHex()){
       let key=[o.castShadow,o.receiveShadow,m.side].join('-');
       if(!groups.has(key))groups.set(key,{pos:[],nr:[],co:[],indices:[],cast:o.castShadow,receive:o.receiveShadow,side:m.side});
       const group=groups.get(key)!;
       const mat=inv.clone().multiply(o.matrixWorld);
       const norm=new T.Matrix3().getNormalMatrix(mat);
       const pos=g.getAttribute('position'),normal=g.getAttribute('normal'),color=g.getAttribute('color'),p=vec(),c=col(0xffffff);
       // Retain original seams and normals. Shared vertices only need one transform.
       const first=group.pos.length/3,drawCount=g.index?.count??pos.count;
       if(indexed)for(let i=0;i<drawCount;i++)group.indices.push(first+(g.index?g.index.getX(i):i));
       for(let i=0,n=indexed?pos.count:drawCount;i<n;i++){
         const j=!indexed&&g.index?g.index.getX(i):i;
         p.fromBufferAttribute(pos,j).applyMatrix4(mat);group.pos.push(p.x,p.y,p.z);
         p.fromBufferAttribute(normal,j).applyMatrix3(norm).normalize();group.nr.push(p.x,p.y,p.z);
         c.copy(m.color);
         if(m.vertexColors&&color){c.r*=color.getX(j);c.g*=color.getY(j);c.b*=color.getZ(j)}
         group.co.push(c.r,c.g,c.b);
       }
       parts.push(o);
     }
   }
   for(const c of o.children)visit(c)
 }
 visit(root);
 for(const o of parts)o.removeFromParent();
 for(const a of groups.values()){
   const g=new T.BufferGeometry();
   if(indexed)g.setIndex(a.indices);
   for(const [key,data] of [['position',a.pos],['normal',a.nr],['color',a.co]] as const)g.setAttribute(key,new T.Float32BufferAttribute(data,3));
   const b=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:a.side}));
   b.castShadow=a.cast;b.receiveShadow=a.receive;root.add(b);
 }
}
