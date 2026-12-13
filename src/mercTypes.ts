import type {RingPlayer, RingEvent} from './ringSim';
import type {Pt,Arena} from './ringMotion';
import type {Spell,Ward} from './pandaMind';

// Metres in the caster's frame, measured from its centre at impact.
export const quakeArea={length:4.5,width:3.2} as const;

// Recruitment order, portraits, pricing and scouting use the same roster.
export const roster={
  ring:{name:'飞镖侠',position:'游击',skills:'回旋飞镖 · 瞬步追击',
    style:'飞镖去程和回程都能命中。出手后还能瞬步逼近，补上一脚。',
    tell:'躲过第一下也要留意回程。飞镖离手时他无法用镖格挡，站在侧面更容易靠近。'},
  duck:{name:'鸭子侦探',position:'远程',skills:'星弹连射 · 黑烟绕背',
    style:'遇险时会化作黑烟，尝试在对手背后现身。六发星弹用完后，需要边走边换弹。',
    tell:'黑烟消散后看清他的位置。头顶出现「换弹」时，正是追过去的机会。'},
  panda:{name:'熊猫道长',position:'控场',skills:'挥墨写正 · 太极困敌',
    style:'站定一秒写完五笔，发出墨字。被逼近时会收笔避让，或用毛笔横扫。',
    tell:'落笔时受击会中断。太极阵能把人隔开，飞镖、星弹和墨字仍能穿过阵线。'},
  turtle:{name:'铜铃龟骑士',position:'护卫',skills:'护卫横步 · 响钟',
    style:'横移到同伴前方，用铜铃挡一次正面来袭，最多抵消 25 点。近身时也能敲钟推开追兵。两招共用 4 秒冷却。',
    tell:'从两侧同时施压。刚敲过钟或挡过一击，就有 4 秒无法再保护后排。'},
  stone:{name:'符纸石头人',position:'破阵',skills:'抱摔 · 小山崩',
    style:`近身抱摔，或拍地打断前方长 ${quakeArea.length} 米、宽 ${quakeArea.width} 米内的敌人。两招共用 4.5 秒冷却。`,
    tell:'看到地面预警就移出方框，或借岩石挡住山崩。贴身要当心抱摔。'},
  rabbit:{name:'白兔游医',position:'治疗',skills:'急救包 · 护身结',
    style:'每场两份药。包扎 0.4 秒回复 24 血，紧急时改用护身结，在 1.2 秒内挡下一击，最多抵消 16 点。两次用药至少间隔 3 秒。',
    tell:'被打断或离目标太远会中止包扎。两瓶药用完后，只能靠药杵近战。'},
  deer:{name:'雷鼓小鹿',position:'连锁',skills:'跳雷 · 引雷鼓',
    style:'每 1.5 秒积一拍。两拍放跳雷，依次造成 18、12、8 点伤害。花一拍布鼓，能帮下一道雷多跳一段距离。',
    tell:'相邻目标间隔超过 3 米或隔着岩石，雷就无法直达。小心地上的引雷鼓，别挤在阵边。'},
  fox:{name:'墨狐剑客',position:'收割',skills:'三叶斩 · 藏锋',
    style:'藏锋绕侧，出手时现身。三叶斩会在附近敌人间分配三击。全队总血量跌至 75%、50%、25% 时各亮一点尾火，每点增伤 8%。',
    tell:'别让队友落单吃满三段。藏锋时无法重新锁定，已经出手的攻击依然能命中。'},
  chestnut:{name:'灰拳獾',position:'杂兵',skills:'短拳 · 踢腿',
    style:'暗影团的哨兵。它会绕开岩石，跑近出拳，差半步时抬腿踢人。没有其他技能。',
    tell:'提膝时向旁边走，趁它踢空后还在收腿，拉开距离。'}
} as const;
export type Role=keyof typeof roster;
export const allRoles=Object.keys(roster) as Role[];
export const roles:Role[]=allRoles.filter(r=>r!=='chestnut');
export function roleMap<T>(value:(r:Role)=>T):Record<Role,T>{
  return Object.fromEntries(allRoles.map(r=>[r,value(r)])) as Record<Role,T>
}
export const names=roleMap(r=>roster[r].name);
export type RecordBook={damage:number;tanked:number;control:number;saved:number};
export type Skill='idle'|'basic'|'heal'|'shield'|'guard'|'bell'|'grab'|'quake'|'bolt'|'chain'|'drum'|'flurry'|'hide';
export type Merc=RingPlayer & {
  readonly arena:Arena;
  id:number; role:Role; stats:RecordBook;
  ward:Ward|null; shots:(Spell & {chain?:boolean})[]; spells:Spell[];
  skill:Skill; skillU:number; skillTarget:number; skillCD:number;
  meds:number; beats:number; flames:number; hidden:number; shield:number;
  drum:(Pt & {left:number})|null;
  order:Pt|null; target:number;
};
export type MercEvent=Omit<RingEvent,'kind'> & {kind:RingEvent['kind']|'magic';id:number; victim?:number; damage?:number; from?:Pt};
export interface MercBattle {
  readonly arena:Arena;
  players:Merc[];
  age:number;
  over:boolean;
  winner:number;
  finishedAt:number;
  update(dt:number):void;
  command(ids:number[],dest:Pt,targetId?:number):void;
}
