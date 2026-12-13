import * as T from 'three';
import {makeBrawlMeadow,type MeadowLayers} from './brawlMeadow';
import {makeBank} from './mercArt';
import {rocks} from './ringMotion';
import {bake,col,seeded,TAU} from './shared';

// On a crowded field the grass covers most pixels. Keep Three's original
// shadow test and bias. Under pressure only, interpolate the four nearest
// comparisons instead of the full 16-tap soft filter. One program handles
// both paths so a change of quality never compiles a shader mid-battle.
const softBranch='#elif defined( SHADOWMAP_TYPE_PCF_SOFT )';
const groundShadow=T.ShaderChunk.shadowmap_pars_fragment.replace(softBranch,softBranch+`
  if (uLightTurf) {
    vec2 stepUV = 1.0 / shadowMapSize;
    vec2 weight = fract(shadowCoord.xy * shadowMapSize + 0.5);
    vec2 baseUV = shadowCoord.xy - weight * stepUV;
    float z = shadowCoord.z;
    float a = texture2DCompare(shadowMap, baseUV, z);
    float b = texture2DCompare(shadowMap, baseUV + vec2(stepUV.x, 0.0), z);
    float c = texture2DCompare(shadowMap, baseUV + vec2(0.0, stepUV.y), z);
    float d = texture2DCompare(shadowMap, baseUV + stepUV, z);
    float light = mix(mix(a, b, weight.x), mix(c, d, weight.x), weight.y);
    return mix(1.0, light, shadowIntensity);
  }
`);

// bake() can leave one copy per triangle corner on faceted foliage and stone.
// Compact the static batches in place before their first upload. Hash only
// position, but compare all nine Float32 bit patterns so edges stay sharp.
function prepareTerrain(o:T.Object3D,lightTurf:T.IUniform<boolean>){
  if(!(o instanceof T.Mesh)||o instanceof T.InstancedMesh||!(o.material instanceof T.MeshLambertMaterial))return;
  if(o.material.map){
    // Let opaque scenery and actors write depth before the full-screen
    // grass surface pays for its filtered texture and shadow lookups.
    o.renderOrder=1;
    o.material.onBeforeCompile=shader=>{
      shader.uniforms.uLightTurf=lightTurf;
      shader.fragmentShader=shader.fragmentShader.replace('#include <shadowmap_pars_fragment>',
        'uniform bool uLightTurf;\n'+groundShadow);
    };
    return;
  }
  const g:T.BufferGeometry=o.geometry;
  const index=g.index?.array,attrs=g.attributes,keys=['position','normal','color'];
  if(!index||Object.keys(attrs).length!==3||Object.keys(g.morphAttributes).length||
     !keys.every(k=>attrs[k] instanceof T.BufferAttribute&&attrs[k].itemSize===3&&
       attrs[k].array instanceof Float32Array&&!attrs[k].normalized))return;
  const [p,n,c]=keys.map(k=>{
    const a=attrs[k].array;
    return new Uint32Array(a.buffer,a.byteOffset,a.length);
  });
  const remap=new Uint32Array(p.length/3);
  const table=new Uint32Array(T.MathUtils.ceilPowerOfTwo(remap.length*2)),mask=table.length-1;
  let end=0;
  for(let i=0;i<p.length;i+=3){
    const h=Math.imul(p[i],73856093)^Math.imul(p[i+1],19349663)^Math.imul(p[i+2],83492791);
    let slot=(h^(h>>>16))&mask;
    while(table[slot]){
      const j=table[slot]-1;
      if(p[j]===p[i]&&p[j+1]===p[i+1]&&p[j+2]===p[i+2]&&
         n[j]===n[i]&&n[j+1]===n[i+1]&&n[j+2]===n[i+2]&&
         c[j]===c[i]&&c[j+1]===c[i+1]&&c[j+2]===c[i+2])break;
      slot=(slot+1)&mask;
    }
    if(!table[slot]){
      table[slot]=end+1;
      if(i!==end)for(let k=0;k<3;k++){
        p[end+k]=p[i+k];n[end+k]=n[i+k];c[end+k]=c[i+k];
      }
      end+=3;
    }
    remap[i/3]=(table[slot]-1)/3;
  }
  if(end===p.length)return;
  for(let i=0;i<index.length;i++)index[i]=remap[index[i]];
  for(const key of keys)g.setAttribute(key,new T.Float32BufferAttribute(attrs[key].array.subarray(0,end),3));
}

// At high magnification the original texture's tiny flecks grow to the
// size of leaves. Add a finer, world-sized layer as new ground opens up.
function makeGrass(scene:T.Scene){
  const tri=new T.BufferGeometry();
  tri.setAttribute('position',new T.Float32BufferAttribute([
    -.054,0,-.013, .073,.016,.026, -.018,0,.009,
    -.048,0,.014, -.027,.022,.071, -.018,0,.022,
    .012,0,-.023, .08,.018,-.042, .045,0,-.023
  ],3));
  const material=new T.MeshBasicMaterial({transparent:true,opacity:.32,side:T.DoubleSide,
    depthWrite:false,forceSinglePass:true});
  const grass=new T.InstancedMesh(tri,material,1450);
  grass.name='草尖';grass.visible=false;
  const marker=new T.Object3D();
  const palette=[0xffef91,0x428149,0x5e963e,0xfffc9b,0x507931].map(col);
  scene.add(grass);
  return (sx:number,sz:number)=>{
    const r=seeded(97011);
    grass.count=Math.min(grass.instanceMatrix.count,Math.round((sx*sz-1)*633));
    grass.visible=grass.count>0;
    if(!grass.visible)return;
    for(let i=0;i<grass.count;i++){
      const a=r()*TAU,d=.98*Math.sqrt(r());
      const x=d*6.72*Math.cos(a),z=d*3.92*Math.sin(a);
      marker.position.set(x*sx,.004,z*sz);
      marker.scale.setScalar((.57+.56*r())*(.8+.41*d));
      marker.rotation.y=.57*Math.sin(x*2+z)+.35*r();
      marker.updateMatrix();
      grass.setMatrixAt(i,marker.matrix);grass.setColorAt(i,palette[i%palette.length]);
    }
    grass.instanceMatrix.needsUpdate=true;
    if(grass.instanceColor)grass.instanceColor.needsUpdate=true;
    grass.computeBoundingSphere();
  };
}

export function makeMercMeadow(scene:T.Scene){
  const lightTurf={value:false};
  const prepare=(o:T.Object3D)=>prepareTerrain(o,lightTurf);
  const layers:MeadowLayers={bridge:new T.Group(),landmarks:[new T.Group(),new T.Group()]};
  const landscape=new T.Scene();
  const update=makeBrawlMeadow(landscape,layers);
  makeBank(landscape);
  scene.background=landscape.background;
  const rim=new T.Group();
  rim.name='花语林 · 林缘';
  rim.add(...landscape.children);
  rim.traverse(prepare);
  scene.add(rim);
  const grass=makeGrass(scene);
  const {landmarks,bridge}=layers;
  landmarks[0].name='苔岩';landmarks[1].name='日纹墙';bridge.name='木桥';
  for(const part of [...landmarks,bridge]){
    bake(part,true);
    part.traverse(prepare);
    scene.add(part);
  }
  let x=1,z=1;
  function fit(sx:number,sz:number){
    if(sx===x&&sz===z)return;
    x=sx;z=sz;
    // Scale the outer banks, canopy and streams together. Only the span
    // of the bridge needs to grow with the river, not the width of its deck.
    const rise=1+.64*(Math.sqrt(sx*sz)-1);
    rim.scale.set(sx,rise,sz);
    bridge.scale.set(sx,1+.32*(rise-1),1+.25*(sz-1));
    // The local meshes retain the original absolute coordinates. Apply
    // a translation only, keeping their widths and collision radii fixed.
    for(const [i,p] of rocks.entries()){
      landmarks[i].position.set(p.x*(sx-1),0,p.z*(sz-1));
    }
    layers.shade?.(sx,sz);
    grass(sx,sz);
  }
  return {update,fit,lightTurf};
}
