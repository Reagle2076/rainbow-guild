import {quakeArea,type Role} from './mercTypes';

export const enRoster:Record<Role,{name:string;position:string;skills:string;style:string;tell:string}>={
  ring:{name:'Red Panda',position:'Skirmisher',skills:'Disc Toss · Flash Step',
    style:'The disc can hit on the way out and on the way back. Red Panda can dash in for a kick while it’s in flight.',
    tell:'Watch for the return arc. Red Panda can’t parry without the disc, so move in from the side.'},
  duck:{name:'Duck Sleuth',position:'Ranged',skills:'Star Volley · Smoke Warp',
    style:'Slips into a puff of smoke to dodge danger and reappear behind a foe. Reloads on the move after 6 star shots.',
    tell:'Check behind you when the smoke clears. Close in as soon as Duck Sleuth starts to reload.'},
  panda:{name:'Panda Sage',position:'Control',skills:'Ink Seal · Tai Chi Ring',
    style:'Stands still for 1 second to paint a five-stroke seal, then sends it flying. Up close, the Sage will back away or sweep foes aside with the brush.',
    tell:'Hit the Sage mid-stroke to interrupt. The ring traps fighters inside and keeps others out. Discs, stars and ink seals fly right through.'},
  turtle:{name:'Bell Knight',position:'Guard',skills:'Intercept · Bell Toll',
    style:'Steps in front of an ally to block up to 25 damage from one frontal hit. Rings the bell to push nearby foes away. Both skills share a 4-second cooldown.',
    tell:'Press from both sides. After a block or a bell toll, you have 4 seconds to reach the back line.'},
  stone:{name:'Rune Golem',position:'Bruiser',skills:'Body Slam · Quake',
    style:`Hurls a nearby foe or slams the ground. Quake interrupts enemies up to ${quakeArea.length} m ahead in a ${quakeArea.width} m wide lane. Both skills share a 4.5-second cooldown.`,
    tell:'Step out of the warning box or get behind a rock to avoid Quake. Stay out of reach of Body Slam.'},
  rabbit:{name:'Bunny Medic',position:'Healer',skills:'First Aid · Ward Knot',
    style:'Carries 2 doses per battle, used at least 3 seconds apart. First Aid restores 24 HP in 0.4 seconds. Ward Knot blocks up to 16 damage from a single hit within 1.2 seconds.',
    tell:'Hit the Medic or pull the patient away to interrupt First Aid. Once both doses are gone, only the pestle is left.'},
  deer:{name:'Storm Fawn',position:'Chain',skills:'Chain Bolt · Storm Drum',
    style:'Gains 1 beat every 1.5 seconds. Chain Bolt costs 2 beats and deals 18, 12 and 8 damage in turn. A drum costs 1 beat and lets the next bolt jump farther.',
    tell:'Keep fighters over 3 m apart or put a rock between them to break the chain. Watch for drums that can bridge the gap.'},
  fox:{name:'Jade Fox',position:'Finisher',skills:'Triple Slash · Vanish',
    style:'Flanks unseen, then strikes 3 times, splitting hits among nearby foes. A tail flame lights at 75%, 50% and 25% team HP. Each flame adds 8% damage.',
    tell:'Keep a teammate close to share the hits. You can’t lock on while Jade Fox is hidden, but attacks already in flight can still land.'},
  chestnut:{name:'Grey Badger',position:'Grunt',skills:'Jab · Kick',
    style:'This Shadow Guild sentry weaves around rocks to get close. Expect jabs at arm’s length and kicks from a step away. No special skills.',
    tell:'Sidestep when the knee comes up. If the kick misses, use the opening to pull away.'}
};

export const enStages:{title:string;threat:string}[]=[
  {title:'Forest Sentry',threat:'Grey Badger only punches and kicks. Hire one fighter and save your gold.'},
  {title:'Fist and Disc',threat:'Lure the pair apart. As Grey Badger gives chase, watch your back for the returning disc.'},
  {title:'Two Doses',threat:'Bell Knight guards the Medic. Target Duck Sleuth when the duck slips behind you alone.'},
  {title:'Thunder Ring',threat:'Rune Golem can scatter your team. Spread out near the ring to stop the lightning chain.'},
  {title:'Three Flames',threat:'Each tail flame makes Jade Fox hit harder. Don’t chase Red Panda alone.'}
];

// Keep action labels short enough for the party strip during a crowded fight.
const reasons=new Map<string,string>([
  ['准备','Ready'],['自主行动','Auto'],['转移','Moving'],['走位','Moving'],['集火','Focus'],['离场','Out'],
  ['寻找机会','Watching'],['寻找空隙','Probing'],['近身攻击','Strike'],['贴身接近','Closing'],
  ['贴身追击','Chasing'],['近身','Up close'],['踢腿','Kick'],['出拳','Jab'],
  ['格挡','Parry'],['飞踹','Jump Kick'],['挥环','Slash'],['投环','Disc Toss'],['牵引回环','Recall'],
  ['瞬步','Dash'],['瞬步闪避','Dodge'],['瞬步追击','Pursuit'],['抓收招','Counter'],['侧步避让','Sidestep'],
  ['黑烟绕背','Warp'],['黑烟避镖','Warp'],['换弹走位','Reload'],['换弹','Reload'],['举枪','Aiming'],
  ['侧翼支援','Covering'],['侧步避镖','Sidestep'],['避开飞镖','Dodging'],['避让','Dodge'],
  ['横笔解围','Sweep'],['太极阵','Tai Chi'],['凝神落笔','Ink Seal'],['寻找落笔位置','Scouting'],
  ['拉开身位','Backstep'],['拉开距离','Backstep'],['趁飞镖离手','Opening'],['困敌','Trap'],
  ['护身','Protect'],['出阵','Exit'],['入阵','Enter'],['护卫横步','Intercept'],['响钟','Bell Toll'],
  ['侧身护卫','Guarding'],['跟随接应','Following'],['抱摔','Body Slam'],['小山崩','Quake'],
  ['赶去救援','Rescue'],['包扎','First Aid'],['护身结','Ward Knot'],['鼓点','Beat'],['跳雷','Chain'],
  ['引雷鼓','Drum'],['寻找连锁角度','Lining up'],['三叶斩','Flurry'],['藏锋','Vanish'],
  ['藏锋撤步','Retreat'],['藏锋绕侧','Sneaking'],['侧翼切入','Flanking']
]);

export function enReason(reason:string):string{
  return reasons.get(reason)??'Ready';
}
