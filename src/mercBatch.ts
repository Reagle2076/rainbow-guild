import * as T from 'three';
import {ConvexHull} from 'three/addons/math/ConvexHull.js';

// Each character has its own moving rig. The meshes on a rig are rigid
// pieces, so the crowd can share one copy of their geometry and only send
// the moving joints to the GPU. Painted faces and bending tails stay live.
export function rigidParts(root:T.Group){
  const parts:T.Mesh<T.BufferGeometry,T.MeshLambertMaterial>[]=[];
  root.traverse(n=>{
    if(n instanceof T.Mesh && n.material instanceof T.MeshLambertMaterial &&
       !n.material.map&&!n.material.transparent&&!n.parent?.userData.preserve)
      parts.push(n as T.Mesh<T.BufferGeometry,T.MeshLambertMaterial>);
  });
  return parts;
}
type Parts=ReturnType<typeof rigidParts>;

// The cheek mesh is a six-sided, rounded grid. Keep the centre quad and
// alternate edge samples on all six faces, including the original sculpted
// jaw, normals and expression UVs. Both traveller costumes use this shape.
const cheeks=new Map<string,T.BufferGeometry>();
function distantFace(source:T.BufferGeometry){
  if(source.type!=='RoundedBoxGeometry'||source.index)return source;
  const cells=Math.sqrt(source.attributes.position.count/36);
  if(!Number.isInteger(cells)||cells<9||cells%4!==1)return source;
  const key=JSON.stringify((source as T.BoxGeometry).parameters);
  const cached=cheeks.get(key);
  if(cached)return cached;
  const picks:number[]=[],indices:number[]=[],grid:number[]=[];
  for(let i=0;i<cells/2;i+=2)grid.push(i);
  grid.push(...grid.slice().reverse().map(n=>cells-n));
  const width=grid.length;
  for(let face=0;face<6;face++)for(let y=0;y<width;y++)for(let x=0;x<width;x++){
    const u=grid[x],v=grid[y],last=cells-1;
    const start=6*(face*cells*cells+Math.min(last,v)*cells+Math.min(last,u));
    const corner=v===cells?(u===cells?4:1):(u===cells?2:0);
    const i=picks.push(start+corner)-1;
    if(x&&y)indices.push(i-width-1,i-1,i-width,i-1,i,i-width);
  }
  const geo=new T.BufferGeometry();
  for(const name of ['position','normal','uv']){
    const attr=source.attributes[name],data:number[]=[];
    for(const i of picks){
      data.push(attr.getX(i),attr.getY(i));
      if(attr.itemSize===3)data.push(attr.getZ(i));
    }
    geo.setAttribute(name,new T.Float32BufferAttribute(data,attr.itemSize));
  }
  geo.setIndex(indices);cheeks.set(key,geo);
  return geo;
}

export function crowdFace(root:T.Group){
  let face:T.Mesh|undefined;
  root.traverse(n=>{
    if(n instanceof T.Mesh&&n.material.map?.isCanvasTexture&&n.material.emissiveMap===n.material.map)face=n;
  });
  if(!face)return;
  const skin=face;
  const source=skin.geometry,texture=(skin.material as T.MeshLambertMaterial).map as T.CanvasTexture;
  const canvas=texture.image as HTMLCanvasElement;
  const {width,height}=canvas;
  return (crowd:boolean)=>{
    const scale=crowd?.5:1;
    if(canvas.width===width*scale)return;
    skin.geometry=crowd?distantFace(source):source;
    // The full face is still painted (with all expressions), but an actor
    // tens of pixels wide does not need a 512px upload each time it blinks.
    // Preserve the last expression until the actor next updates its eyes.
    const last=document.createElement('canvas');
    last.width=width*scale;last.height=height*scale;
    last.getContext('2d')!.drawImage(canvas,0,0,last.width,last.height);
    texture.dispose();
    canvas.width=last.width;canvas.height=last.height;
    const ctx=canvas.getContext('2d')!;
    ctx.drawImage(last,0,0);ctx.scale(scale,scale);
    texture.anisotropy=crowd?1:4;texture.needsUpdate=true;
  };
}

// Keep the extreme points of a joint along 26 fixed directions. Their
// convex hull casts a moving silhouette without any interior garment detail.
// Both passes reference the very same vertices, joint IDs and pose map.
function silhouette(xyz:number[],base:number,hull:number[]){
  const support=new Set<number>();
  for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)for(let dz=-1;dz<=1;dz++){
    if(!dx&&!dy&&!dz)continue;
    let best=-Infinity,at=-1;
    for(let i=base*3;i<xyz.length;i+=3){
      const d=dx*xyz[i]+dy*xyz[i+1]+dz*xyz[i+2];
      if(d>best){best=d;at=i}
    }
    if(at>=0)support.add(at);
  }
  const points=new Map<T.Vector3,number>();
  for(const i of support)points.set(new T.Vector3().fromArray(xyz,i),i/3);
  if(points.size<4)return;
  for(const face of new ConvexHull().setFromPoints([...points.keys()]).faces){
    for(let i=0;i<3;i++)hull.push(points.get(face.getEdge(i).head().point)!);
  }
}

function costume(parts:Parts){
  const geometry=new T.InstancedBufferGeometry();
  const xyz:number[]=[],normals:number[]=[],colors:number[]=[],bones:number[]=[],indices:number[]=[];
  const hull:number[]=[];
  const size=new T.Vector3(),rgb=new T.Color(),normal=new T.Vector3();
  // Cluster subpixel detail once for the distant lens. Never weld different
  // joints or colours. A tiny component (eyes, stitches) uses a finer grid.
  for(let id=0;id<parts.length;id++){
    const node=parts[id],g=node.geometry,{position:p,normal:n,color:c}=g.attributes;
    if(!g.boundingBox)g.computeBoundingBox();
    g.boundingBox!.getSize(size);
    const extent=Math.max(size.x,size.y,size.z);
    const step=node.userData.regalia?.002:Math.max(.0001,Math.min(.043,extent*.125));
    const base=bones.length;
    const map=new Map<number,number>(),tones=new Map<number,number>();
    const remap=new Uint32Array(p.count),count:number[]=[];
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      if(c)rgb.fromBufferAttribute(c,i);
      else rgb.copy(node.material.color);
      const tone=Math.round(rgb.r*255)+Math.round(rgb.g*255)*512+Math.round(rgb.b*255)*262144;
      if(!tones.has(tone))tones.set(tone,tones.size);
      const key=Math.round(x/step)+Math.round(y/step)*512+Math.round(z/step)*262144+tones.get(tone)!*134217728;
      let j=map.get(key);
      if(j===undefined){
        j=bones.length;map.set(key,j);
        xyz.push(x,y,z);colors.push(rgb.r,rgb.g,rgb.b);bones.push(id);
        normals.push(n.getX(i),n.getY(i),n.getZ(i));
        count.push(1);
      }else{
        const k=3*j,weight=1/++count[j-base];
        xyz[k]+=(x-xyz[k])*weight;xyz[k+1]+=(y-xyz[k+1])*weight;xyz[k+2]+=(z-xyz[k+2])*weight;
        normals[k]+=n.getX(i);normals[k+1]+=n.getY(i);normals[k+2]+=n.getZ(i);
      }
      remap[i]=j;
    }
    const list=g.index?.array;
    for(let i=0;i<(list?.length??p.count);i+=3){
      const a=remap[list?list[i]:i],b=remap[list?list[i+1]:i+1],d=remap[list?list[i+2]:i+2];
      if(a!==b&&a!==d&&b!==d)indices.push(a,b,d);
    }
    if(!node.userData.regalia&&Math.min(size.x,size.y,size.z)>.03)
      silhouette(xyz,base,hull);
  }
  for(let j=0;j<normals.length;j+=3)normal.fromArray(normals,j).normalize().toArray(normals,j);
  geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.setAttribute('piece',new T.Float32BufferAttribute(bones,1));
  geometry.setIndex(indices.concat(hull));geometry.instanceCount=0;
  geometry.setDrawRange(0,indices.length);
  return geometry;
}

function poseMap(n:number,rows:number){
  const tex=new T.DataTexture(new Float32Array(n*16*rows),n*4,rows,T.RGBAFormat,T.FloatType);
  tex.needsUpdate=true;
  return tex;
}
function poseShader(material:T.Material,palette:T.IUniform<T.DataTexture>){
  material.onBeforeCompile=shader=>{
    shader.uniforms.uCostume=palette;
    shader.vertexShader='uniform highp sampler2D uCostume;\nattribute float piece;\n'+shader.vertexShader
      .replace('void main() {',`void main() {
        int col = int(piece)*4;
        mat4 pose = mat4(
          texelFetch(uCostume,ivec2(col,gl_InstanceID),0),
          texelFetch(uCostume,ivec2(col+1,gl_InstanceID),0),
          texelFetch(uCostume,ivec2(col+2,gl_InstanceID),0),
          texelFetch(uCostume,ivec2(col+3,gl_InstanceID),0)
        );`)
      .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
        mat3 basis = mat3(pose);
        vec3 lengths = vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));
        objectNormal = basis*(objectNormal/max(lengths,vec3(0.0000001)));`)
      .replace('#include <begin_vertex>', 'vec3 transformed = (pose * vec4(position,1.0)).xyz;');
  };
}

export function makeCostumeBatch(scene:T.Scene,parts:Parts){
  const geo=costume(parts);
  const tint=parts[0].material;
  const paint=new T.MeshLambertMaterial({vertexColors:true,emissive:tint.emissive,emissiveIntensity:tint.emissiveIntensity});
  const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});
  const palette={value:poseMap(parts.length,4)};
  poseShader(paint,palette);poseShader(depth,palette);
  const model=new T.Mesh(geo,paint);
  // Populate depth with the opaque crowd before shading the terrain behind it.
  model.renderOrder=-1;
  const full=geo.drawRange.count,shade=geo.index!.count-full;
  model.onBeforeShadow=()=>geo.setDrawRange(full,shade);
  model.onAfterShadow=()=>geo.setDrawRange(0,full);
  model.customDepthMaterial=depth;model.castShadow=true;
  model.frustumCulled=false;model.visible=false;
  scene.add(model);
  const actors:Parts[]=[];
  function reset(){
    model.visible=false;actors.length=0;
  }
  function add(row:Parts){
    if(row.length!==parts.length)return false;
    actors.push(row);
    return true;
  }
  function pose(){
    if(!actors.length)return;
    if(actors.length>palette.value.image.height){
      palette.value.dispose();
      palette.value=poseMap(parts.length,T.MathUtils.ceilPowerOfTwo(actors.length));
    }
    const data=palette.value.image.data as Float32Array;
    let rows=0;
    for(const row of actors){
      if(!visible(row[0]))continue;
      let i=rows++*parts.length*16;
      for(const node of row){
        if(visible(node))data.set(node.matrixWorld.elements,i);
        else data.fill(0,i,i+16);
        i+=16;
      }
    }
    model.visible=rows>0;geo.instanceCount=rows;
    if(rows)palette.value.needsUpdate=true;
  }
  return {reset,add,pose};
}

function visible(node:T.Object3D){
  for(let it:T.Object3D|null=node;it;it=it.parent)if(!it.visible)return false;
  return true;
}
