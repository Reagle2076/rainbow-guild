import {roles,roleMap,type Role,type RecordBook} from './mercTypes';

// Enemy letters follow this order through scouting, spawn and focus fire.
export const stages:{title:string;threat:string;enemy:Role[];reward:number}[]=[
 {title:'林口小哨',threat:'灰拳獾只会拳脚。试着只雇一人，把钱留给下一关。',enemy:['chestnut'],reward:40},
 {title:'拳头与回镖',threat:'灰拳獾追人时，留意背后飞回来的镖。试着把两人引开。',enemy:['chestnut','ring'],reward:60},
 {title:'两瓶救急药',threat:'骑士能护住白兔。鸭子绕背落单时，是集火的机会。',enemy:['turtle','rabbit','duck'],reward:80},
 {title:'阵边惊雷',threat:'石头人会打乱队形。别挤在太极阵边，让小鹿连到整队。',enemy:['stone','panda','chestnut','deer'],reward:100},
 {title:'三点尾火',threat:'墨狐的尾火越亮，连斩越痛。别让追飞镖侠的伙伴落单。',enemy:['fox','rabbit','turtle','panda','ring'],reward:0}
];
export const foeCode=(index:number)=>String.fromCharCode(65+index);
export type Counts=Record<Role,number>;
export type Market={round:number;gold:number;prices:Counts;idle:Counts;change:Counts};
const all=(n:number):Counts=>roleMap(()=>n);

export function opening():Market{
 return {round:1,gold:60,prices:all(20),idle:all(0),change:all(0)}
}

// A quote is allowed to be empty or over budget. Only a valid contract can settle.
export function cost(m:Market,team:Role[]){
 let total=0;
 for(const r of team){
   if(!roles.includes(r)||!Number.isSafeInteger(m.prices[r])||m.prices[r]<10)
     throw new RangeError('无效的雇佣报价');
   total+=m.prices[r]
 }
 return total
}

export function score({damage,tanked,control,saved}:RecordBook){
 if([damage,tanked,control,saved].some(n=>!Number.isFinite(n)||n<0))
   throw new RangeError('无效的贡献记录');
 return (10*damage+6*tanked+60*control+8*saved)/10
}

function raise(relative:number){
 // Control times accrue in fractions of a frame. Keep exact thresholds inclusive.
 const x=relative+1e-10;
 return x>=1.6?8:x>=1.2?6:x>=.8?4:x>=.5?2:0
}

export function settle(m:Market,fighters:{role:Role;stats:RecordBook}[],won:boolean):Market{
 if(!Number.isInteger(m.round)||m.round<1||m.round>stages.length)
   throw new RangeError('本轮无法结算');
 const spent=cost(m,fighters.map(f=>f.role));
 if(!fighters.length||!Number.isSafeInteger(m.gold)||spent>m.gold)
   throw new RangeError('空队伍或金币不足');
 if(!won)return m;
 const count=all(0),points=all(0);
 let total=0;
 for(const {role,stats} of fighters){
   const value=score(stats);
   count[role]++;
   points[role]+=value;
   total+=value
 }
 const mean=total/fighters.length,prices=all(0),idle=all(0),change=all(0);
 for(const r of roles){
   const old=m.prices[r];
   if(count[r]){
     // Every copy pays the same quote and the class receives just one adjustment.
     prices[r]=old+(mean?raise(points[r]/count[r]/mean):0)
   }else{
     const streak=idle[r]=m.idle[r]+1;
     const drop=streak>=6?4:streak>=4?3:streak>=2?2:0;
     prices[r]=Math.max(10,old-drop)
   }
   change[r]=prices[r]-old
 }
 return {round:m.round+1,gold:m.gold-spent+stages[m.round-1].reward,prices,idle,change}
}
