import * as T from 'three';
import {makeGolem} from './mercGolem';
import {makeMercAnimal} from './mercAnimals';
import {makeDuckActor} from './duckActor';
import {makePandaActor} from './pandaActor';
import {makeRing} from './ringPose';
import {makeDuckGlow} from './duckGlow';
import {makePandaGlow} from './pandaGlow';
import {makeCalligraphy} from './pandaScript';
import {makeRingGlow} from './ringGlow';
import {makeSpark} from './spark';
import {crowdFace,rigidParts} from './mercBatch';
import {bake,blob as roundBlob,cyl,seeded,vec,smooth,TAU} from './shared';
import type {RingPlayer} from './ringSim';
import type {Role,Merc,MercEvent} from './mercTypes';

function actorFor(role:Role,rival:boolean) {
  if(role==='stone')return makeGolem(rival);
  if(role==='duck')return makeDuckActor(rival);
  if(role==='panda')return makePandaActor(rival);
  return makeMercAnimal(role,rival);
}

function idle(side:0|1=0):RingPlayer {
  return {side,action:'free',x:0,y:0,z:0,yaw:0,age:.78,actTime:0,actU:0,aim:0,look:0,
    move:'watch',duration:1,time:0,u:0,hp:100,mx:0,mz:0,vx:0,vz:0,arm:side,
    mood:'eager',direction:1,held:true,dashCD:0,lock:0,catchAge:2,disc:null,heavy:false,reason:''};
}

// Expose the same actor again in the meadow after photographing it. This
// avoids a second GL context, another set of models, and external images.
export function makePortraitStudio(renderer:T.WebGLRenderer){
  const studio=new T.Scene(),lens=new T.OrthographicCamera(-1,1,1,-1,.1,18);
  const sun=new T.DirectionalLight(0xffebce,1.51);
  const rim=new T.DirectionalLight(0xfff3cc,2.52);
  sun.position.set(-4,7,5);rim.position.set(3,5,-4);
  studio.add(new T.HemisphereLight(0xf6faff,0xffdaca,1.64),sun,rim);
  renderer.setSize(512,512,false);
  renderer.setClearColor(0,0);
  const frames=new Map<string,{c:T.Vector3;r:number}>();
  return (role:Role,actor:ReturnType<typeof actorFor>,rival=false,showcase?:number,ctx?:CanvasRenderingContext2D)=>{
    const p:RingPlayer & {showcase?:number}=idle(role==='ring'?1:0);
    if(role==='chestnut'){
      p.move='ready';p.action='ready';p.u=p.actU=rival?.22:.56;
    }
    if(role==='duck'){
      p.move='ready';p.action='ready';p.u=p.actU=.28;
    }
    if(showcase!==undefined)p.showcase=showcase;
    const {root}=actor,parent=root.parent;
    studio.add(root);
    actor.update(p,1/30);
    const azimuth=({duck:.21,panda:-.24,ring:-.15,chestnut:-.43,turtle:showcase===undefined?.23:0,
      fox:.14,deer:-.095,rabbit:.1,stone:-.16})[role];
    lens.position.set(Math.sin(azimuth)*6,role==='stone'?2:2.33,Math.cos(azimuth)*6);
    lens.lookAt(0,1.08,0);lens.updateMatrixWorld();root.updateMatrixWorld();
    // Fit the still once, then lock the camera during the pose. Re-fitting
    // every frame would make a quick wrist movement resize the entire actor.
    const key=role+Number(rival)+Number(showcase!==undefined);
    let framing=frames.get(key);
    if(!framing){
      const bounds=new T.Box3(),m=new T.Matrix4(),v=vec();
      root.traverseVisible(node=>{
        if(!(node instanceof T.Mesh)||node.material.polygonOffset)return;
        const points=node.geometry.getAttribute('position');
        m.multiplyMatrices(lens.matrixWorldInverse,node.matrixWorld);
        for(let i=0;i<points.count;i++)bounds.expandByPoint(v.fromBufferAttribute(points,i).applyMatrix4(m));
      });
      const c=bounds.getCenter(vec()),s=bounds.getSize(vec());
      if(role==='fox'&&showcase!==undefined)c.x-=.045; // allow for the tail during the crouch
      const pad=showcase===undefined?.543:role==='deer'?.573:role==='fox'?.596:role==='ring'?.567:.557;
      framing={c,r:Math.max(s.x,s.y)*pad};frames.set(key,framing)
    }
    const {c,r}=framing;
    lens.left=c.x-r;lens.right=c.x+r;lens.top=c.y+r;lens.bottom=c.y-r;
    lens.updateProjectionMatrix();
    const source=renderer.domElement;
    // The selection screen covers the field. Reuse its WebGL context
    // for a single small transparent square, including on low-end devices.
    const size=Math.min(384,source.width,source.height);
    if(ctx){
      renderer.setViewport(0,0,size,size);
      renderer.setScissor(0,0,size,size);renderer.setScissorTest(true)
    }
    try{
      renderer.render(studio,lens);
      if(!ctx)return source.toDataURL();
      ctx.globalCompositeOperation='copy';
      ctx.drawImage(source,0,source.height-size,size,size,0,0,ctx.canvas.width,ctx.canvas.height);
      return ''
    }finally{
      if(ctx){
        renderer.setScissorTest(false);
        renderer.setViewport(0,0,source.width,source.height)
      }
      root.removeFromParent();parent?.add(root)
    }
  };
}

// Effects and projectile trails have per-caster history. Never key them by
// faction, as a second simultaneous cast would steal the first one's trail.
export function makeMercActor(role:Role,rival=false){
  const group=new T.Scene(),body=new T.Group(),actor=actorFor(role,rival);
  body.add(actor.root);group.add(body);
  const rigid=rigidParts(actor.root);
  const faceDetail=crowdFace(actor.root);
  const disc=role==='ring'?makeRing(0,rival):null;
  if(disc)group.add(disc);
  const ring=disc?makeRingGlow(group,rival):null;
  const smoke=role==='duck'?makeDuckGlow(group,rival):null;
  const brush=role==='panda'?makePandaGlow(group,rival):null;
  const write=brush?makeCalligraphy(group,rival):null;
  const spark=role==='chestnut'?makeSpark(()=>0):null;
  if(spark)group.add(spark.root);
  const blanks=[idle(),idle(1)],slots=blanks.slice(),palms=[vec(),vec()];
  const trails:(T.Vector3|null)[]=[null,null];
  // Keep the main silhouettes casting on the turf. On the distant group
  // camera, a second pass for every tiny tassel and eye highlight adds
  // subpixel noise. Restore the original shadow flags in close-up duels.
  const surfaces:{mesh:T.Mesh;cast:boolean;receive:boolean}[]=[];
  actor.root.traverse(node=>{
    if(node instanceof T.Mesh)surfaces.push({mesh:node,cast:node.castShadow,receive:node.receiveShadow});
  });
  let flash=false,crowd=false;
  function detail(wide:boolean){
    crowd=wide;
    faceDetail?.(wide);
    for(const mesh of rigid)mesh.layers.set(wide?1:0);
    for(const {mesh,cast,receive} of surfaces){
      mesh.castShadow=cast&&!wide;
      mesh.receiveShadow=receive&&!wide;
      // The faction stamp already has a contact gradient at this scale.
      if(mesh.material instanceof T.MeshBasicMaterial&&mesh.material.map&&mesh.material.polygonOffset)
        mesh.layers.set(wide?1:0);
    }
  }
  function reset(wide:boolean){
    detail(wide);
    flash=false;
    ring?.reset();smoke?.reset();brush?.reset();spark?.reset();
    body.scale.setScalar(1);body.position.set(0,0,0);
    group.visible=true;body.visible=true;
    slots[0]=blanks[0];slots[1]=blanks[1];trails.fill(null);
  }
  function event(e:MercEvent){
    const {kind:k,x,y,z,yaw,side}=e;
    if(k==='magic')return;
    ring?.emit(k,side,x,y,z,yaw);
    if(k==='shot')flash=true;
    else smoke?.emit(k,x,y,z,yaw);
    brush?.emit(k,x,y,z,yaw);
    if(k==='dodge'||k==='miss')spark?.emit({cue:k,side,x,y,z,heavy:false});
  }
  function update(p:Merc,dt:number,camera:T.PerspectiveCamera){
    if(!group.visible)return;
    if(!p.hp&&p.actTime>1.3&&!p.ward&&!p.disc&&!p.shots.length&&!p.spells.length){
      group.visible=false;
      return;
    }
    const i=p.side;
    const vanish=p.hidden>0?smooth(1.2,1.04,p.hidden)*smooth(0,.14,p.hidden):0;
    const retire=p.hp>0?vanish*(p.side?.99:.74):smooth(.8,1.19,p.actTime);
    body.visible=retire<1;
    if(body.visible){
      body.scale.setScalar(1-retire);
      body.position.set(p.x*retire,0,p.z*retire);
      actor.update(p,dt);
    }
    slots[i]=p;palms[i]=actor.palm;
    if(disc&&ring){
      const d=p.disc;
      disc.visible=!!d;trails[i]=null;
      if(d){
        const blend=d.back?smooth(1.09,.43,Math.hypot(p.x-d.x,p.z-d.z)):smooth(.068,0,d.t);
        disc.position.set(d.x,.82+.12*Math.sin(Math.min(d.t*5,Math.PI)),d.z).lerp(actor.palm,blend);
        disc.rotation.set(.16+.16*Math.sin(p.age*11),p.age*(i?1:-1)*19,.27*Math.sin(p.age*8+i),'ZXY');
        trails[i]=disc.position;
      }
      ring.update(dt,slots,trails,camera);
    }
    if(flash&&smoke){
      const {x,y,z}=actor.palm;
      smoke.emit('shot',x,y,z,p.aim);flash=false;
    }
    smoke?.update(dt,p.shots,camera);
    if(brush&&write)brush.update(dt,p.ward,p.spells,write(p,p.spells,crowd),camera);
    spark?.update(dt,slots,palms,camera);
  }
  return {group,body,actor,event,reset,update,rigid,detail};
}

// Compact unlit stamps stay legible on the grass and under the ward.
function stamp(mode:'ally'|'enemy'|'chosen'|'move'){
  const c=document.createElement('canvas');
  c.width=c.height=256;
  const g=c.getContext('2d')!;
  g.translate(128,128);
  const color={ally:'#48ffdc',enemy:'#ff6763',chosen:'#ffe056',move:'#66ffe9'}[mode];
  const ink=mode==='enemy'?'#881f39':'#07535b';
  const chosen=mode==='chosen',move=mode==='move';
  function line(r:number,w:number,s:string){
    g.beginPath();g.strokeStyle=s;g.lineWidth=w;g.arc(0,0,r,0,TAU);g.stroke();
  }
  const fill=g.createRadialGradient(0,0,2,0,0,108);
  fill.addColorStop(0,'#2d12286b');fill.addColorStop(.58,ink+'30');fill.addColorStop(1,color+'64');
  g.fillStyle=fill;g.beginPath();g.arc(0,0,99,0,TAU);g.fill();
  line(94,chosen?16:12,ink);line(94,chosen?11:7,color);
  if(chosen||move)line(82,3,'#fffad1');
  if(mode==='enemy'||chosen||move){
    for(let i=0;i<4;i++){
      g.beginPath();g.moveTo(-12,109);g.lineTo(0,move?76:101);g.lineTo(12,109);g.lineTo(0,123);g.closePath();
      g.fillStyle=move?'#fff5b0':color;g.strokeStyle=ink;g.lineWidth=4;g.stroke();g.fill();g.rotate(Math.PI/2);
    }
  }
  if(move){g.fillStyle='#fffdba';g.rotate(Math.PI/4);g.fillRect(-18,-18,36,36)}
  const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;
  return new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,toneMapped:false});
}
export function makeOrders(scene:T.Scene){
  const marks={ally:stamp('ally'),enemy:stamp('enemy'),chosen:stamp('chosen'),move:stamp('move')};
  const plane=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  const thread=new T.LineDashedMaterial({color:0xffffcf,dashSize:.14,gapSize:.11,transparent:true,opacity:.85,depthWrite:false});
  const pose=new T.Object3D();
  // One draw per visible colour and a single segmented line for a group order.
  let capacity=0,bands:T.InstancedMesh[]=[],path:T.LineSegments;
  function reserve(length:number){
    if(length<=capacity)return;
    for(const band of bands){band.removeFromParent();band.dispose()}
    if(path){path.removeFromParent();path.geometry.dispose()}
    capacity=Math.max(16,T.MathUtils.ceilPowerOfTwo(length));
    bands=[marks.ally,marks.enemy,marks.chosen,marks.move].map((m,i)=>{
      const batch=new T.InstancedMesh(plane,m,capacity);
      batch.frustumCulled=false;batch.renderOrder=i===3?5:3;
      batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
      scene.add(batch);return batch;
    });
    path=new T.LineSegments(new T.BufferGeometry(),thread);
    path.geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(6*capacity),3).setUsage(T.DynamicDrawUsage));
    path.geometry.setAttribute('lineDistance',new T.BufferAttribute(new Float32Array(2*capacity),1).setUsage(T.DynamicDrawUsage));
    path.frustumCulled=false;path.renderOrder=4;scene.add(path);
  }
  function place(layer:number,x:number,y:number,z:number,scale:number,angle=0){
    const batch=bands[layer];
    pose.position.set(x,y,z);pose.scale.setScalar(scale);pose.rotation.y=angle;pose.updateMatrix();
    batch.setMatrixAt(batch.count++,pose.matrix);
  }
  return (players:Merc[],selected:readonly number[])=>{
    reserve(players.length);
    for(const b of bands)b.count=0;
    let n=0;
    const points=path.geometry.getAttribute('position'),length=path.geometry.getAttribute('lineDistance');
    for(const p of players){
      if(!p.hp)continue;
      if(p.duck?.phase!=='smoke'&&(!p.side||!p.hidden)){
        if(selected.includes(p.id))place(2,p.x,.033,p.z,1.72+.05*Math.sin(6*p.age),.78*p.age);
        else place(p.side,p.x,.033,p.z,1.41);
      }
      if(!p.order||p.side!==0)continue;
      const {x,z}=p.order;
      place(3,x,.065,z,.91+.1*Math.sin(p.age*7));
      points.setXYZ(n,p.x,.051,p.z);points.setXYZ(n+1,x,.051,z);
      length.setX(n+1,Math.hypot(p.x-x,p.z-z));n+=2;
    }
    for(const b of bands){
      b.visible=b.count>0;if(b.visible)b.instanceMatrix.needsUpdate=true;
    }
    path.visible=n>0;
    if(n){path.geometry.setDrawRange(0,n);points.needsUpdate=true;length.needsUpdate=true}
  };
}

export function makeFocus(scene:T.Scene){
  const c=document.createElement('canvas');
  c.width=c.height=256;
  const g=c.getContext('2d')!;
  g.translate(128,128);
  g.lineJoin='round';
  for(let i=0;i<4;i++){
    g.beginPath();g.arc(0,0,85,-.54,.54);
    g.strokeStyle='#7d193b';g.lineWidth=11;g.stroke();
    g.strokeStyle='#ff5343';g.lineWidth=6;g.stroke();
    g.beginPath();g.moveTo(72,0);g.lineTo(115,-22);g.lineTo(109,0);g.lineTo(115,22);g.closePath();
    g.strokeStyle='#761833';g.lineWidth=9;g.stroke();
    g.strokeStyle='#fff5bd';g.lineWidth=4;g.stroke();
    g.fillStyle='#ff4b3b';g.fill();
    g.rotate(Math.PI/2);
  }
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  const material=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false});
  const reticle=new T.Mesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),material);
  reticle.visible=false;reticle.renderOrder=5;scene.add(reticle);
  return (p:Merc|undefined,t:number)=>{
    if(!p?.hp||p.hidden||t>1.8||p.duck?.phase==='smoke'){reticle.visible=false;return}
    reticle.visible=true;
    material.opacity=smooth(1.8,1.3,t);
    reticle.position.set(p.x,.066,p.z);
    reticle.scale.setScalar(2.19+.57*smooth(.2,0,t)+.087*Math.sin(10*t));
  };
}

export function makeImpacts(scene:T.Scene){
  const spark=makeSpark(()=>0),people=[idle(),idle(1)],palms=[vec(),vec()];
  scene.add(spark.root);
  return {
    reset:spark.reset,
    event(e:MercEvent){
      const {kind,side,x,y,z,info}=e;
      if(kind==='hit'||kind==='block'||kind==='parry'||kind==='win'){
        people[side].yaw=e.yaw;
        spark.emit({cue:kind==='parry'?'block':kind,side,x,y,z,heavy:kind==='hit'&&!['jab','out','star'].includes(info)});
      }
    },
    update(dt:number,camera:T.PerspectiveCamera){spark.update(dt,people,palms,camera)}
  };
}

// The original duel stays within the clearing. Formations can expose the
// outer banks as the camera rises; continue them into a wooded island rim.
export function makeBank(scene:T.Scene){
  const land=new T.Group(),r=seeded(245),{sin,cos}=Math;
  // The distant banks sit at the extreme edge of the widest lens.
  // Keep the taller flowering silhouettes, but simplify their undergrowth.
  const facets=new T.IcosahedronGeometry(1,0);
  function blob(...args:Parameters<typeof roundBlob>){
    const piece=roundBlob(...args);
    if(args[2]<.99)piece.geometry=facets;
  }
  const leaves=[0x4a9860,0x538f50,0x7fbc43,0xacc346,0x568b50];
  const pine=[0x144e56,0x175e5a,0x287458,0x629645];
  const flower=[0xde546c,0xfe7683,0xfd9393,0xd95669];
  function tree(x:number,z:number,h:number,bloom=false){
    cyl(land,x,h*.49,z,.12*h,.17*h,2*h,8,0x724132);
    if(bloom){
      for(let j=0;j<8;j++){
        const a=j*2.39;
        blob(land,x+h*.62*sin(a),h*(1.9+r()*.45),z+h*.62*cos(a),h*.79,h*.76,h*.8,flower[j%4]);
      }
      blob(land,x,2.77*h,z,h*.93,h*.72,h*.86,0xffa4a8);
    }else{
      for(let j=0;j<4;j++)cyl(land,x,h*(1.16+j*.53),z,h*.018,h*(1.03-.154*j),h*1.41,8,pine[j]).rotation.y=r();
    }
  }
  for(const sign of [-1,1]){
    for(let i=0;i<18;i++){
      const z=-9.2+1.1*i,x=sign*(12.67+.26*cos(z*.74));
      const h=sign===1&&z< -4?1:0;
      blob(land,x,h-.47,z,1.71,1.06,1.49,leaves[i%3]);
      blob(land,x,-2.27,z,1.47,2.46,1.52,0x928994,true);
      if(i%2===0)tree(x+sign*(r()-.47),z,1.04+.52*r(),i===4||i===12);
      for(let j=0;j<5;j++){
        const u=(10.47+1.55*r())*sign,v=z+r()-.5,s=.29+r()*.56;
        if(sign<0&&Math.abs(v)<1)continue;
        blob(land,u,h+.15,v,s*.93,s*.78,s*1.15,j===3?0x9d9584:leaves[j],true);
      }
    }
    for(let i=0;i<23;i++){
      const x=-12.5+1.14*i,z=sign*(9.26+.26*sin(x*.74));
      if(x< -7&&x> -9.93)continue;
      blob(land,x,-.56,z,1.51,1.18,1.72,leaves[i%3]);
      blob(land,x,-2.38,z,1.49,2.34,1.65,0x928994,true);
      for(let j=0;j<3;j++){
        const d=.41+.55*r(),k=sign*(7.67+r());
        blob(land,x+.57*sin(x*j),.18,k,d,d*.88,d,leaves[(i+j)%5],true);
      }
      if(sign===1||x< -6||x>4){
        if(i%2===0)tree(x,z,sign>0?.69+r()*.32:1.04+r()*.58,i===14);
      }
    }
  }
  for(let i=0;i<46;i++){
    const a=TAU*i/46;
    blob(land,16*cos(a),-4.1-r(),13*sin(a),2.48,1.65,2.38,0xe5f9fd);
  }
  land.traverse(o=>{o.castShadow=false;o.receiveShadow=true});
  bake(land,true);scene.add(land);
}
