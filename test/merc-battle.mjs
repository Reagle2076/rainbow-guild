import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';

const {outputFiles}=await build({
  stdin:{contents:`export {MercMatch} from './mercSim';
    export {dist,edge,fly,launch} from './ringMotion';
    export {isMist} from './duckMind';
    export {stages,opening,settle,cost} from './mercMarket';`,
    resolveDir:fileURLToPath(new URL('../src/',import.meta.url)),loader:'ts'},
  platform:'node',bundle:true,format:'esm',write:false
});
const {MercMatch,dist,edge,fly,launch,isMist,stages,opening,settle,cost}=await import(
  'data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));
const party=s=>[...s].map(i=>({s:'stone',t:'turtle',b:'rabbit',l:'deer',f:'fox',r:'ring',p:'panda',d:'duck'}[i]));
const battle=(team,n,send)=>new MercMatch(party(team),stages[n-1].enemy,37+n*101,send);
function play(m,step=1/60){
  while(!m.over&&m.age<60)m.update(step);
  assert.ok(m.over,'combat should resolve without the time limit');
  return m.players.filter(p=>p.side===0);
}

test('one affordable five-round route includes duplicates and a 3v4',()=>{
  let market=opening();
  for(const team of ['p','rr','drd','rrr','drptl']){
    assert.ok(cost(market,party(team))<=market.gold);
    const m=battle(team,market.round),teamStats=play(m);
    assert.equal(m.winner,0,'stage '+market.round);
    market=settle(market,teamStats,true)
  }
  assert.equal(market.round,6);
  assert.ok(market.gold>=0)
});

test('a budgeted run can field all eight new recruits across the five contracts',()=>{
  let market=opening();
  for(const s of ['f','dp','tsr','dfbl','frblt']){
    const m=battle(s,market.round),allies=play(m,1/30);
    assert.equal(m.winner,0,'stage '+market.round);
    market=settle(market,allies,true)
  }
  assert.equal(market.round,6);
  assert.ok(market.gold>=0)
});

test('same lineup and seed generate identical events across frame rates',()=>{
  function run(step){
    const events=[];
    const m=battle('fdrlb',5,e=>events.push(e));
    play(m,step);
    return {winner:m.winner,at:m.finishedAt,events,stats:m.players.map(p=>p.stats)}
  }
  const first=run(1/60);
  for(const dt of [1/24,1/144])assert.deepEqual(run(dt),first)
});

test('directing the same party to focus the exposed enemy changes its outcome',()=>{
  const auto=battle('dsp',3),ordered=battle('dsp',3);
  ordered.command([0,1,2],ordered.players[4],4);
  play(auto);play(ordered);
  assert.equal(auto.winner,1);
  assert.equal(ordered.winner,0)
});

test('ground movement clears on arrival, direct focus can be released, enemy orders ignored',()=>{
  const m=battle('frdp',4),[a,b]=m.players;
  const destination={x:.22,z:-2.76};
  m.command([0,4],destination);
  assert.equal(m.players[4].order,null);
  m.command([1,2],m.players[7],7);
  assert.equal(b.target,7);
  m.command([1],destination,-2);
  assert.equal(b.target,-1);
  let nearest=Infinity;
  while(a.order&&m.age<6){m.update(1/60);nearest=Math.min(nearest,dist(a,destination))}
  assert.ok(nearest<.54);
  assert.equal(a.order,null);
  play(m)
});

test('friendly crossing hurts without score, damage is capped, and fallen units keep scores',()=>{
  const hits=[],heals=[],seen=new Set();
  const m=battle('fdrlb',5,e=>{
    seen.add(e.kind);if(e.kind==='hit')hits.push(e);else if(e.info==='heal')heals.push(e)
  });
  play(m);
  let friendly=0;
  for(const p of m.players){
    const incoming=hits.filter(e=>e.victim===p.id);
    const outgoing=hits.filter(e=>e.id===p.id);
    const total=x=>x.reduce((s,e)=>s+e.damage,0);
    assert.equal(total(incoming),100-p.hp+total(heals.filter(e=>e.victim===p.id)));
    assert.equal(total(outgoing.filter(e=>m.players[e.victim].side!==p.side)),p.stats.damage);
    assert.ok(p.stats.tanked<=total(incoming.filter(e=>m.players[e.id].side!==p.side)));
    friendly+=total(outgoing.filter(e=>m.players[e.victim].side===p.side))
  }
  assert.ok(friendly>0);
  assert.ok(m.players.some(p=>!p.hp&&p.stats.damage));
  for(const kind of ['seal','release','write','shot','vanish','reload','throw','magic'])
    assert.ok(seen.has(kind),'missing '+kind);
  const after=structuredClone(m.players.map(p=>p.stats));
  m.update(2);assert.deepEqual(m.players.map(p=>p.stats),after)
});

test('wards, smoke and impacts preserve the meadow boundaries, casters stop when rushed',()=>{
  const m=battle('srpp',5);
  let casts=0,seals=0;
  const circles=new Map();
  while(!m.over&&m.age<60){
    m.update(1/60);
    for(const a of m.players){
      if(a.ward&&!circles.has(a.ward)){
        circles.set(a.ward,m.players.map(p=>dist(p,a.ward)<=a.ward.r));
        seals++
      }
      if(a.ward)for(const p of m.players){
        const inside=circles.get(a.ward)[p.id];
        assert.ok((dist(p,a.ward)-a.ward.r)*(inside?1:-1)<1e-5)
      }
      assert.ok(m.arena.edge(a)<=1.00001&&m.arena.rocks.every(r=>dist(r,a)>=1.28999));
      if(a.panda?.phase==='write'){
        casts++;
        assert.ok(m.players.every(p=>!p.hp||p.side===a.side||isMist(p)||dist(p,a)>1.86))
      }
    }
  }
  assert.ok(casts&&seals&&m.over)
});

test('duplicate units beyond the old five-player cap have independent bodies and cooldowns',()=>{
  const m=battle('d'.repeat(18),5);
  assert.equal(m.players.length,23);
  const allies=m.players.slice(0,18);
  assert.equal(new Set(allies.map(p=>p.duck)).size,allies.length);
  assert.equal(new Set(allies.map(p=>p.shots)).size,allies.length);
  play(m);
  assert.ok(m.players.every((p,i)=>p.id===i&&Number.isFinite(p.x+p.z)))
});

test('battlefield grows with initial attendance, stays fixed through casualties and resets for duels',()=>{
  const small=battle('sdp',3),middle=battle('sfrr',4),large=battle('rrrrp',5);
  const s=small.arena,a=large.arena;
  assert.equal(s.rx,6.72);
  assert.equal(s.rz,3.92);
  assert.ok(middle.arena.rx>s.rx && middle.arena.rx<a.rx && middle.arena.rz>s.rz && middle.arena.rz<a.rz);
  assert.ok(a.rx*a.rz>2*s.rx*s.rz);
  assert.ok(battle('sssrrrdddppp',5).arena.rz>a.rz);
  const pos={x:0,z:-5.2};
  assert.ok(edge(pos)>1 && a.edge(pos)<1);
  large.command([0],pos);
  assert.deepEqual(large.players[0].order,pos);
  while(large.players[0].order&&large.age<5)large.update(1/60);
  assert.ok(dist(large.players[0],pos)<.54);
  play(large);
  assert.equal(large.arena,a);
  assert.ok(a.rz>6);
  assert.deepEqual(battle('r',1).arena,s);
});

test('moved cover, disc flight and point commands agree outside the old clearing',()=>{
  const field=battle('rrrrp',5).arena;
  for(const stone of field.rocks){
    const goal={...stone};
    field.ground(goal);
    assert.ok(Math.abs(dist(stone,goal)-1.29)<1e-6);
    assert.ok(field.obstruct({x:stone.x-2,z:stone.z},{x:stone.x+2,z:stone.z}));
  }
  const p={x:-3,z:4.7},disc=launch(p,Math.PI/2);
  for(let i=0;i<20;i++)fly(disc,p,1/60,field);
  assert.equal(disc.back,false);
  for(let i=0;i<180&&!disc.landed;i++)fly(disc,p,1/60,field);
  assert.ok(disc.landed)
});

test('one target can receive all three fox cuts and the sentry only punches and kicks',()=>{
  const events=[];
  const game=battle('f',1,e=>events.push(e));
  play(game);
  assert.ok(events.filter(e=>e.info==='flurry'&&e.kind==='hit').length>=3);
  assert.ok(events.filter(e=>e.id===1).every(e=>!['block','magic','dash','parry'].includes(e.kind)));
  assert.ok(events.filter(e=>e.id===1&&e.kind==='hit').every(e=>['jab','kick'].includes(e.info)))
});

test('two healers do not spend a second bottle on the same wound, only net healing scores',()=>{
  const m=new MercMatch(party('bbs'),['chestnut'],90);
  const [a,b,ally]=m.players;
  for(const [i,p] of [a,b,ally].entries())Object.assign(p,{x:-4.7,z:(i-1)*1.17});
  ally.hp=28;
  m.update(1.48);
  assert.equal([a,b].filter(p=>p.skill==='heal').length,1);
  ally.hp=91;
  m.update(.4);
  assert.equal(ally.hp,100);
  assert.equal(a.meds+b.meds,3);
  assert.equal(a.stats.saved+b.stats.saved,9);
  const single=battle('b',1);
  single.players[0].hp=19;
  single.update(1.9);
  assert.equal(single.players[0].hp,43);
  assert.equal(single.players[0].stats.saved,0)
});

test('an aborted bandage leaves the medicine intact and a follow-up order takes effect',()=>{
  const m=new MercMatch(party('bs'),['chestnut'],90);
  m.players[1].hp=21;
  m.update(1.47);
  assert.equal(m.players[0].skill,'heal');
  m.command([0],{x:-1,z:-2.7});
  m.update(.35);
  assert.equal(m.players[0].skill,'idle');
  assert.equal(m.players[0].meds,2);
  assert.equal(m.players[1].hp,21)
});

test('lightning can bridge one gap with its own drum and hits three distinct enemies',()=>{
  const m=new MercMatch(['deer'],['chestnut','chestnut','chestnut','chestnut'],19);
  const [a,...enemies]=m.players;
  for(const [i,p] of m.players.entries())Object.assign(p,{x:[-5.8,-4,0,1.8,4][i],z:0});
  a.shots.push({x:-4.5,z:0,vx:16,vz:0,id:1,age:.1,chain:true});
  a.drum={x:-2,z:0,left:1};
  m.update(1/60);
  assert.deepEqual(enemies.map(p=>p.hp),[82,88,92,100]);
  assert.equal(a.drum,null)
});

test('hidden fox cannot be newly focused, but the projectile already in flight hits it',()=>{
  const m=new MercMatch(['deer'],['fox'],7);
  const [deer,fox]=m.players;
  fox.hidden=.9;
  m.command([0],fox,1);
  assert.equal(deer.target,-1);
  deer.shots.push({x:fox.x-.5,z:fox.z,vx:16,vz:0,id:1,age:.15});
  m.update(1/60);
  assert.equal(fox.hp,92);
  fox.hp=25;m.update(1/60);assert.equal(fox.flames,3);
  fox.hp=51;m.update(1/60);assert.equal(fox.flames,1)
});

test('four ring fighters and a panda use separate lanes after the opening',()=>{
  const m=battle('rrrrp',5);
  let crowd=0,total=0;
  while(!m.over&&m.age<60){
    m.update(1/60);
    if(m.age<1.28||m.over)continue;
    const live=m.players.filter(p=>p.hp&&!isMist(p));
    for(const p of live){
      total++;
      crowd+=live.filter(q=>q!==p&&dist(p,q)<2).length;
    }
  }
  assert.ok(m.over&&total>0);
  assert.ok(crowd/total<.6,'nearby bodies per fighter, previously 0.74');
});
