import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';

const {outputFiles}=await build({
  stdin:{contents:`export {MercMatch} from './mercSim';
    export {quakeArea} from './mercTypes';
    export {makeMercMagic} from './mercMagic';
    export {Scene,PerspectiveCamera} from 'three';`,
    resolveDir:fileURLToPath(new URL('../src/',import.meta.url)),loader:'ts'},
  platform:'node',bundle:true,format:'esm',write:false
});
const {MercMatch,quakeArea,makeMercMagic,Scene,PerspectiveCamera}=await import(
  'data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));

// Start the wind-up during the ready pose to hold everyone still. The
// usual skill, collision and damage pipeline runs at 60 Hz throughout.
function cast(targets,origin=[0,-2.25],aim=0,allies=[]){
  const events=[];
  const match=new MercMatch(['stone',...allies.map(()=>'rabbit')],targets.map(()=>'chestnut'),8,e=>events.push(e));
  const [stone,...others]=match.players;
  const points=[...allies,...targets];
  for(const [i,p] of others.entries())Object.assign(p,{x:points[i][0],z:points[i][1]});
  Object.assign(stone,{x:origin[0],z:origin[1],skill:'quake',aim,skillTarget:1+allies.length});
  match.update(17/60);
  assert.ok(others.every(p=>p.hp===100));
  match.update(1/60);
  assert.equal(events.filter(e=>e.kind==='magic'&&e.info==='quake').length,1);
  return others.map(a=>a.hp)
}

test('mountain quake strikes both far corners and multiple rows exactly once on frame 18',()=>{
  assert.deepEqual(quakeArea,{length:4.5,width:3.2});
  assert.deepEqual(cast([[-1.6,2.25],[1.6,2.25],[0,.4]],undefined,0,[[0,1.6]]),[100,88,88,88]);
  assert.deepEqual(cast([[0,2.251],[1.601,0],[-1.601,0],[0,-3.6]]),[100,100,100,100])
});

test('the rectangle rotates with the caster and cannot reach through a rock',()=>{
  assert.deepEqual(cast([[1.1,0],[1.1,3.2],[-1.2,1.6]],[-2.65,1.6],Math.PI/2),[88,88,88]);
  // The rock at (+2.65, +1.3) blocks the middle of the lane.
  assert.deepEqual(cast([[3.95,1.3],[3.95,-.3]],[.9,1.3],Math.PI/2),[100,88])
});

test('stone AI recognizes distant stationary targets but preserves a close-range grab',()=>{
  for(const [range,choice] of [[4.29,'quake'],[1.46,'grab']]){
    const events=[];
    const match=new MercMatch(['stone'],['chestnut'],7,e=>events.push(e));
    const [stone,foe]=match.players;
    Object.assign(stone,{x:0,z:-range/2});Object.assign(foe,{x:0,z:range/2,actTime:-2});
    for(let i=0;i<90&&stone.skill==='idle';i++)match.update(1/60);
    assert.equal(stone.skill,choice);
    assert.ok(stone.skillCD>4.45&&stone.skillCD<=4.5);
    match.update(.3);
    assert.ok(events.some(e=>e.kind==='hit'&&e.info===choice&&e.damage===12))
  }
});

test('the rotating warning spans the entire damage footprint without extending beyond it',()=>{
  const scene=new Scene(),camera=new PerspectiveCamera(),glow=makeMercMagic(scene);
  const match=new MercMatch(['stone'],['chestnut'],6);
  const stone=match.players[0],angle=.79,dx=Math.sin(angle),dz=Math.cos(angle);
  Object.assign(stone,{x:-1,z:-.8,skill:'quake',aim:angle,skillU:.34});
  glow.update(match,1/60,camera);
  const geometry=scene.children[0].geometry,points=geometry.getAttribute('position');
  const along=[],across=[];
  for(let i=0;i<geometry.drawRange.count;i++){
    const j=geometry.index.getX(i),x=points.getX(j)-stone.x,z=points.getZ(j)-stone.z;
    along.push(dx*x+dz*z);across.push(dz*x-dx*z);
  }
  assert.ok(Math.abs(Math.max(...along)-4.5)<1e-5&&Math.abs(Math.min(...along))<1e-5);
  assert.ok(Math.abs(Math.max(...across)-1.6)<1e-5&&Math.abs(Math.min(...across)+1.6)<1e-5);
});

