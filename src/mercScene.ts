import * as T from 'three';
import {makeMercMeadow} from './mercMeadow';
import {makeMercActor,makeImpacts,makeOrders,makePortraitStudio,makeFocus} from './mercArt';
import {makeCostumeBatch} from './mercBatch';
import {prepareCalligraphy} from './pandaScript';
import type {Pt} from './ringMotion';
import {makeMercMagic} from './mercMagic';
import {allRoles as roles,roleMap,type Role,type MercBattle,type MercEvent} from './mercTypes';
import {mix,smooth,vec} from './shared';

type Actor=ReturnType<typeof makeMercActor>;

export function makeMercScene(canvas:HTMLCanvasElement) {
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});
  let canBatch=renderer.capabilities.maxVertexTextures>0;
  // Keep the original rigs and their current poses available. A device
  // that cannot compile the joint lookup shader falls back on the same frame.
  renderer.debug.onShaderError=(gl,program,vertex,fragment)=>{
    if(gl.getShaderSource(vertex)?.includes('uCostume'))canBatch=false;
    console.warn('战场渲染',gl.getProgramInfoLog(program),gl.getShaderInfoLog(vertex),gl.getShaderInfoLog(fragment));
  };
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(31,1,.2,160);
  const fog=scene.fog=new T.Fog(0xc9f0fd,23,54);
  const fill=new T.DirectionalLight(0xfff0eb,.84);fill.position.set(6,4,10);
  const sun=new T.DirectionalLight(0xffefcf,2.24);
  sun.position.set(-9.5,17,-6.5);sun.castShadow=true;
  sun.shadow.mapSize.set(1024,1024);sun.shadow.bias=-.0002;sun.shadow.normalBias=.021;
  Object.assign(sun.shadow.camera,{left:-10.3,right:10.3,top:9.6,bottom:-9.6,near:3,far:41});
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(new T.HemisphereLight(0xe4efff,0xffd5bd,1.56),fill,sun,sun.target);
  const meadow=makeMercMeadow(scene);
  // Rigid batches share one geometry. The two guilds have different
  // silhouettes and joint decorations, even when they share a profession.
  const guild=()=>roleMap(()=>({actors:[] as Actor[],batch:null as ReturnType<typeof makeCostumeBatch>|null}));
  const pools=[guild(),guild()];
  function slot(role:Role,index:number,side:number){
    const bank=pools[side][role].actors;
    if(!bank[index]){
      const item=makeMercActor(role,side===1);
      bank.push(item);scene.add(item.group);
    }
    return bank[index];
  }
  // Use spare time while hiring to build the actual sides' rigid meshes.
  // One job per idle slice. A quick deploy (or a browser without idle
  // callbacks) falls back to the exact same synchronous path in start().
  let idleJob:number|undefined;
  function stopPreparing(){
    if(idleJob!==undefined)cancelIdleCallback(idleJob);
    idleJob=undefined;
  }
  function prepare(party:Role[],enemy:Role[]){
    stopPreparing();
    if(typeof requestIdleCallback!=='function'||!canBatch)return;
    if(party.length+enemy.length<=5&&enemy.length<3){
      if(party.includes('panda'))prepareCalligraphy(renderer,false,true);
      if(enemy.includes('panda'))prepareCalligraphy(renderer,true,true);
      return;
    }
    if(enemy.includes('panda'))prepareCalligraphy(renderer,true);
    if(party.includes('panda'))prepareCalligraphy(renderer,false);
    const jobs:(()=>void)[]=[];
    for(const side of [1,0]){
      const count=roleMap(()=>0);
      for(const role of side?enemy:party){
        const index=count[role]++,pool=pools[side][role];
        if(!index&&!pool.batch){
          const parts=pool.actors[0].rigid;
          if(parts.length)jobs.push(()=>{pool.batch=makeCostumeBatch(scene,parts)});
        }
        if(index>=pool.actors.length)jobs.push(()=>{slot(role,index,side).group.visible=false});
      }
    }
    function warm(time:IdleDeadline){
      idleJob=undefined;
      if(document.hidden)return;
      if(time.timeRemaining()>5)jobs.shift()?.();
      if(jobs.length)idleJob=requestIdleCallback(warm);
    }
    if(jobs.length)idleJob=requestIdleCallback(warm);
  }
  const portrait=makePortraitStudio(renderer);
  const cards=roleMap(()=>''),rivalCards=roleMap(()=>'');
  function gallery(side:0|1){return roleMap(role=>{
    if(!side&&role==='chestnut')return '';
    const performer=slot(role,0,side);
    const image=portrait(role,performer.actor,side===1);
    const show=role!=='chestnut';
    (side?rivalCards:cards)[role]=show?portrait(role,performer.actor,side===1,0):image;
    performer.group.visible=false;
    return image
  })}
  const portraits=gallery(0),rivalPortraits=gallery(1);
  function preview(role:Role,t:number,ctx:CanvasRenderingContext2D){
    const performer=slot(role,0,0);
    // A previous 5v5 may have moved this performer's joints to the crowd layer.
    performer.detail(false);
    portrait(role,performer.actor,false,t,ctx);
  }
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.setSize(1600,940,false);
  camera.aspect=1600/940;camera.updateProjectionMatrix();
  camera.position.set(-1.5,9.28,15.95);camera.lookAt(-.6,.89,-.58);
  meadow.update(2.4);renderer.render(scene,camera);
  const background=canvas.toDataURL('image/jpeg',.91);
  const markers=makeOrders(scene),magic=makeMercMagic(scene),impacts=makeImpacts(scene),highlight=makeFocus(scene);
  const cast:Actor[]=[];
  let game:MercBattle|undefined;
  let mark=-1,markedAt=0;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let fx=0,fz=0,distance=0,tilt=.67,shake=0,snap=true;
  const probe=vec(),cursor=new T.Vector2(),ray=new T.Raycaster(),plane=new T.Plane(vec(0,1,0),0);
  let width=1,height=1,wide=false,shadowAt=-1,shadowTime=0;
  let quality=0,previous=0,samples=0,elapsed=0,late=0,healthy=0;
  function resolution(){
    const count=game?.players.length??0;
    const base=count>16?940000:count>10?1050000:count>5?1360000:2110000;
    meadow.lightTurf.value=quality>0;
    const budget=Math.max(760000,base*.8**Math.max(0,quality-1));
    const ratio=Math.min(devicePixelRatio||1,2,Math.sqrt(budget/(width*height)));
    const w=Math.round(width*ratio),h=Math.round(height*ratio);
    if(canvas.width!==w||canvas.height!==h)renderer.setSize(w,h,false);
  }
  function resize(){
    width=Math.max(1,innerWidth);height=Math.max(1,innerHeight);
    quality=previous=samples=elapsed=late=healthy=0;
    resolution();
    camera.aspect=width/height;camera.updateProjectionMatrix();snap=true;
  }
  // Measure wall time, independent of game speed. Ignore selections, pauses
  // and tab switches. Ease shadow filtering first. Keep the camera and
  // interface independent of any later drawing-buffer changes.
  function adapt(dt:number){
    if(dt<=0){previous=0;return}
    const last=previous;
    previous=performance.now();
    const ms=previous-last;
    if(!last||ms<=0||ms>150)return;
    // Detect a run of missed 60 Hz frames, not a single GC or shader
    // stall. Hold the lower scale until several seconds are stable.
    elapsed+=Math.min(42,ms);
    if(ms>24)late++;
    if(++samples<24)return;
    const avg=elapsed/samples,was=quality;
    healthy=avg<17.8&&late<=1?healthy+1:0;
    if(avg>(quality>=2?22:20)||late>=(quality>=2?8:5))
      quality=Math.min(3,quality+(avg>25?2:1));
    else if(healthy>=10)quality=Math.max(0,quality-1);
    samples=elapsed=late=0;
    if(quality!==was){healthy=previous=0;resolution()}
  }
  // Pointer and label coordinates are always CSS pixels, independent of
  // the battle's render resolution. Use the actual lens, including shake.
  function screen(p:Pt,h:number){
    probe.set(p.x,h,p.z).project(camera);
    return {x:(1+probe.x)*width*.5,y:(1-probe.y)*height*.5};
  }
  function ground(clientX:number,clientY:number):Pt|null{
    cursor.set(2*clientX/width-1,1-2*clientY/height);
    ray.setFromCamera(cursor,camera);
    if(!ray.ray.intersectPlane(plane,probe))return null;
    const p={x:probe.x,z:probe.z};
    game?.arena.ground(p);return p;
  }
  function event(e:MercEvent){
    if(e.kind==='magic'){
      if(e.info==='quake'&&!reduced.matches)shake=Math.max(shake,.047);
      magic.event(e);return
    }
    cast[e.id]?.event(e);impacts.event(e);
    if(e.kind==='hit'&&!reduced.matches&&(!e.damage||e.damage>=10))
      shake=Math.max(shake,(e.damage??10)>=20?.042:.021);
  }
  function focus(targetId:number){
    mark=targetId;markedAt=game?.age??0;
  }
  function start(m:MercBattle){
    stopPreparing();
    game=m;shake=0;mark=-1;cast.length=0;impacts.reset();magic.reset();
    meadow.fit(m.arena.sx,m.arena.sz);
    const half=Math.max(10.3,m.arena.rx+1.6);
    Object.assign(sun.shadow.camera,{left:-half,right:half,top:half-.7,bottom:.7-half});
    sun.shadow.camera.updateProjectionMatrix();
    const count=pools.map(()=>roleMap(()=>0));
    wide=m.players.length>5&&canBatch;
    renderer.shadowMap.autoUpdate=false;shadowAt=-1;
    for(const pool of pools)for(const role of roles){
      pool[role].batch?.reset();
      for(const item of pool[role].actors)item.group.removeFromParent();
    }
    for(const p of m.players){
      const item=slot(p.role,count[p.side][p.role]++,p.side);
      if(!item.group.parent)scene.add(item.group);
      let packed=false;
      if(wide&&item.rigid.length){
        const batch=pools[p.side][p.role].batch??=makeCostumeBatch(scene,item.rigid);
        packed=batch.add(item.rigid);
      }
      item.reset(packed);cast[p.id]=item;
    }
    resize();
  }
  function frame(m:MercBattle,dt:number){
    const live=m.players.filter(p=>p.hp>0);
    const points=live.length?live:m.players;
    let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
    function include(p:Pt){
      left=Math.min(left,p.x);right=Math.max(right,p.x);
      top=Math.min(top,p.z);bottom=Math.max(bottom,p.z);
    }
    for(const p of points){
      include(p);
      if(p.order&&!m.over)include(p.order);
    }
    const size=smooth(2,7,points.length);
    const stack=smooth(.3,1.5,bottom-top)*smooth(2.7,.1,right-left);
    const end=m.over?smooth(.5,1.55,m.age-m.finishedAt):0;
    // On wide screens avoid backing the lens out to fit tall empty margins.
    // Keep a steeper angle for the largest parties and where bodies overlap.
    const broad=smooth(1,1.54,m.arena.sz)*smooth(1.33,2,camera.aspect)*size*(1-smooth(10,15,points.length));
    const pitch=mix(.584+.273*size+.26*stack+.06*Number(points.some(p=>p.ward))-.13*broad,.48,end);
    // Let duels fill the screen. In a crowd, lift the camera to reveal
    // teammates directly behind a line of heads. Keep north fixed for orders.
    const ease=snap?1:1-Math.exp(-dt*(reduced.matches?2.45:4.24));
    tilt=mix(tilt,pitch,ease);
    const bias=Math.min(.65,(bottom-top)*.08)*smooth(1,1.4,m.arena.sz)*size*(1-end);
    fx=mix(fx,(left+right)*.5,ease);fz=mix(fz,(top+bottom)*.5+bias,ease);
    const up=Math.sin(tilt),flat=Math.cos(tilt),tan=Math.tan(camera.fov*Math.PI/360);
    const eye=1.04-.08*end;
    let safe=0;
    const room=height<520?.64:.715;
    function keep(x:number,y:number,z:number,r:number,margin=room){
      const along=z-fz,dx=Math.abs(x-fx),dy=Math.abs((y-eye)*flat-along*up);
      const near=(y-eye)*up+along*flat;
      safe=Math.max(safe,near+Math.max((dx+r)/(.93*camera.aspect),(dy+r*.52)/margin)/tan);
    }
    for(const p of points){
      keep(p.x,p.action==='kick'?2.51:2.22,p.z,.7);keep(p.x,.07,p.z,.61);
      if(p.disc)keep(p.disc.x,.9,p.disc.z,.45);
      if(p.order&&!m.over)keep(p.order.x,0,p.order.z,.5);
      if(p.ward&&p.ward.left>.1){
        const w=p.ward,r=w.r*smooth(0,.27,w.age);
        const margin=room+.09*broad;
        keep(w.x-r,.12,w.z,.17,margin);keep(w.x+r,.12,w.z,.17,margin);
        keep(w.x,.12,w.z-r,.17,margin);keep(w.x,.12,w.z+r,.17,margin);
      }
    }
    const floor=(6.47+2.67*size-1.11*end)/(2*tan);
    const desired=Math.max(floor,safe*1.065);
    const pull=snap?1:1-Math.exp(-dt*(desired<distance?1.54:4.13));
    distance=Math.max(safe,mix(distance,desired,pull));
    const j=shake*Math.sin(m.age*113);
    camera.position.set(fx+j,eye+up*distance,fz+flat*distance);
    camera.lookAt(fx+j,eye+j*.5,fz);camera.updateMatrixWorld();
    fog.near=distance+3.45;fog.far=distance+28;
    shake*=Math.exp(-dt*22);snap=false;
  }
  // Three has propagated the complete hierarchy here, but has not yet
  // collected visible objects or drawn the shadow pass. Both passes can
  // consume the same joint matrices without walking each rig twice.
  scene.onBeforeRender=()=>{
    if(wide)for(const pool of pools)for(const role of roles)pool[role].batch?.pose();
  };
  // Count shadow draws as well as the colour pass in the benchmark.
  renderer.info.autoReset=false;
  canvas.addEventListener('webglcontextrestored',()=>{shadowAt=-1});
  function render(dt:number,selected:number[]){
    if(!game)return;
    if(!game.over)adapt(dt);
    frame(game,dt);
    meadow.update(game.age);
    for(const p of game.players)cast[p.id].update(p,dt,camera);
    markers(game.players,game.over?[]:selected);
    // Keep close-up self shadows in lockstep while healthy. Repainting
    // selection / labels at the same simulation time needs no shadow pass.
    const now=performance.now(),throttle=wide||quality>0;
    if(shadowAt<0||(!throttle?game.age!==shadowAt:
       game.age-shadowAt>=1/30-1e-6&&now-shadowTime>=29)){
      renderer.shadowMap.needsUpdate=true;shadowAt=game.age;shadowTime=now;
    }
    highlight(game.over?undefined:game.players[mark],game.age-markedAt);
    impacts.update(dt,camera);magic.update(game,dt,camera);
    renderer.info.reset();
    renderer.render(scene,camera);
    if(wide&&!canBatch){
      for(const pool of pools)for(const role of roles)pool[role].batch?.reset();
      for(const item of cast)item.detail(false);
      wide=false;renderer.shadowMap.needsUpdate=true;
      renderer.render(scene,camera);
    }
  }
  // The portrait studio has different lights and no battle shaders. Draw
  // hidden poses with the actual arena programs, shadow pass, tags and
  // spell buffers. Never touch the live match.
  function prime(pose:MercBattle){
    start(pose);
    const cue={id:0,side:0,x:0,y:1,z:0,yaw:0} as const;
    magic.event({...cue,kind:'magic',info:'slash'});
    impacts.event({...cue,kind:'hit',info:'jab'});
    const writer=pose.players.find(p=>p.panda);
    if(writer?.panda){writer.panda.phase='write';writer.panda.u=.45}
    focus(pose.players.find(p=>p.side===1)!.id);
    render(0,[0]);
    renderer.clear();
    game=undefined;cast.length=0;impacts.reset();magic.reset();shadowAt=-1;
  }
  resize();
  function stats(){
    const {render,memory}=renderer.info;
    return {calls:render.calls,triangles:render.triangles,geometries:memory.geometries,textures:memory.textures,
      width:canvas.width,height:canvas.height};
  }
  return {portraits,rivalPortraits,cards,rivalCards,preview,background,resize,prime,prepare,start,event,focus,render,screen,ground,stats};
}
