import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
const {outputFiles}=await build({
 stdin:{contents:`export * from './mercMarket';export {enRoster,enStages} from './mercEnglish';export {roles,roster,roleMap,allRoles} from './mercTypes'`,
   resolveDir:fileURLToPath(new URL('../src/',import.meta.url)),loader:'ts'},
 bundle:true,platform:'node',format:'esm',write:false
});
const {stages,opening,cost,score,settle,roles,roster,roleMap,allRoles,foeCode,enRoster,enStages}=await import('data:text/javascript;base64,'+
 Buffer.from(outputFiles[0].contents).toString('base64'));
const fighter=(role,damage)=>({role,stats:{damage,tanked:0,control:0,saved:0}});
const C='fox',R='ring',D='duck',P='panda';
const quote=(fox,ring,duck,panda)=>({fox,ring,duck,panda});
const classicPrices=m=>quote(m.prices[C],m.prices[R],m.prices[D],m.prices[P]);

test('all recruits have scouting details, independent price histories and actor banks',()=>{
 const market=opening(),pools=roleMap(()=>[]);
 assert.equal(new Set(Object.values(pools)).size,allRoles.length);
 const after=settle(market,[fighter(roles[0],20)],true);
 for(const r of roles){
   const card=roster[r];
   for(const key of ['name','position','skills','style','tell'])assert.ok(card[key]?.trim());
   assert.equal(market.prices[r],20);
   assert.equal(after.idle[r],r===roles[0]?0:1);
   assert.equal(after.prices[r],r===roles[0]?24:20)
 }
});

test('English cards and scouting notes cover every fighter and stage',()=>{
 assert.equal(enStages.length,stages.length);
 for(const {title,threat} of enStages)assert.ok(title.trim()&&threat.trim());
 assert.deepEqual(Object.keys(enRoster).sort(),[...allRoles].sort());
 for(const role of allRoles){
   for(const key of Object.keys(roster[role]))assert.ok(enRoster[role][key]?.trim(),role+' '+key);
   assert.equal(enRoster[role].skills.split(' · ').length,roster[role].skills.split(' · ').length)
 }
});

test('every Shadow marker identifies one member, with the sentry only available to enemies',()=>{
 assert.equal(new Set(stages.map(s=>s.title)).size,stages.length);
 assert.equal(roles.length,8);
 assert.ok(!roles.includes('chestnut'));
 assert.throws(()=>cost(opening(),['chestnut']),RangeError);
 for(const [index,s] of stages.entries()){
   assert.ok(s.title&&s.threat);
   assert.equal(s.enemy.length,index+1);
   assert.deepEqual(s.enemy.map((_,i)=>foeCode(i)),[...'ABCDE'].slice(0,index+1));
   for(const r of s.enemy)assert.ok(allRoles.includes(r))
 }
});

test('five rounds with the proposed teams include every consecutive discount',()=>{
 assert.deepEqual(stages.map(s=>s.enemy),[
  ['chestnut'],['chestnut',R],['turtle','rabbit',D],
  ['stone',P,'chestnut','deer'],[C,'rabbit','turtle',P,R]]);
 assert.deepEqual(stages.map(s=>s.reward),[40,60,80,100,0]);
 let market=opening();
 assert.equal(market.gold,60);
 assert.deepEqual(classicPrices(market),quote(20,20,20,20));
 function pass(team,damage,fee,balance,next){
   const before=structuredClone(market);
   assert.equal(cost(market,team),fee);
   const after=settle(market,team.map((r,i)=>fighter(r,damage[i])),true);
   assert.deepEqual(market,before);
   assert.equal(after.gold,balance);
   assert.equal(after.round,before.round+1);
   assert.deepEqual(classicPrices(after),next);
   market=after
 }
 pass([R],[100],20,80,quote(20,24,20,20));
 // Duck has already sat out twice. The original paper example missed this discount.
 pass([C,P],[35,65],40,100,quote(22,24,18,26));
 pass([C,D,P],[22,45,33],66,114,quote(24,22,24,30));
 assert.equal(market.change[R],-2);
 pass([C,R,D],[30,45,25],70,144,quote(28,28,26,30));
 assert.equal(market.idle[R],0);
 assert.equal(cost(market,[C,C,R,R,D]),138);
 pass([C,R,D,P],[25,25,25,25],112,32,quote(32,32,30,34));
 assert.equal(market.round,6);
 assert.throws(()=>settle(market,[fighter(C,100)],true),RangeError)
});

test('contribution credits damage, effective tanking, seconds of control and protection',()=>{
 assert.equal(score({damage:50,tanked:90,control:0,saved:20}),120);
 assert.equal(score({damage:80,tanked:10,control:6,saved:30}),146);
 assert.equal(score({damage:0,tanked:0,control:1/60,saved:0}),.1);
 for(const damage of [NaN,-.5,Infinity,undefined])assert.throws(()=>score(fighter(C,damage).stats),RangeError)
});

test('raise boundaries and duplicate hires compare mean per member against the whole squad',()=>{
 for(const [n,delta] of [[49,0],[50,2],[79,2],[80,4],[119,4],[120,6],[159,6],[160,8]]){
   const newMarket=settle(opening(),[fighter(R,n),fighter(D,200-n)],true);
   assert.equal(newMarket.change[R],delta)
 }
 const team=[fighter(R,50),fighter(R,30),fighter(C,20)];
 const next=settle(opening(),team,true);
 assert.deepEqual(classicPrices(next),quote(22,26,20,20));
 assert.equal(next.gold,40);
 assert.deepEqual(next,settle(opening(),team.reverse(),true));
 const many=Array.from({length:14},(_,i)=>fighter(P,i?0:100));
 const high={...opening(),gold:140,prices:{...opening().prices,...quote(20,20,20,10)}};
 assert.equal(settle(high,many,true).prices[P],14);
 assert.equal(settle(opening(),[fighter(C,0)],true).change[C],0)
});

test('unused prices drop on successive wins, floor at 10 and reset after rehiring',()=>{
 let market=opening();
 for(const price of [20,18,16,13,10]){
   market=settle(market,[fighter(P,100)],true);
   assert.equal(market.prices[D],price)
 }
 const later={...opening(),idle:{...opening().idle,...quote(5,6,8,2)},prices:{...opening().prices,...quote(11,10,57,15)}};
 const next=settle(later,[fighter(P,10)],true);
 assert.deepEqual(classicPrices({prices:next.change}),quote(-1,0,-4,4));
 assert.deepEqual(classicPrices({prices:next.idle}),quote(6,7,9,0))
});

test('defeat cannot farm discounts or rewards, illegal contracts cannot settle',()=>{
 const market=opening();
 const snapshot=structuredClone(market);
 assert.equal(cost(market,[]),0);
 assert.equal(cost(market,[R,R,R,R]),80);
 assert.equal(settle(market,[fighter(D,75)],false),market);
 for(const team of [[],[fighter('bad',100)],Array(4).fill(fighter(C,1))]){
   assert.throws(()=>settle(market,team,true),RangeError)
 }
 assert.deepEqual(market,snapshot)
});
