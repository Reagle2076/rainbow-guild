import {roles,roleMap,type Role,type Merc,type MercEvent} from './mercTypes';
import {foeCode,opening,cost,settle,score,type Market} from './mercMarket';
import {MercMatch} from './mercSim';
import {makeMercScene} from './mercScene';
import {makeFoley} from './foley';
import {makeTitleMusic} from './mercMusic';
import type {Cue} from './contest';
import {english, switchLanguage, tr, stageName, stageCount, names, roster, stages} from './mercLocale';
import {enReason} from './mercEnglish';

const el=(s:string)=>document.getElementById(s)!;
const btn=(s:string)=>el(s) as HTMLButtonElement;
const icons={
  home:'M2 11 12 2l10 9M5 9v12h5v-6h4v6h5V9',
  expand:'M9 4H4v5M15 4h5v5M9 20H4v-5M20 15v5h-5',
  shrink:'M4 9h5V4M15 4v5h5M4 15h5v5M20 15h-5v5',
  plus:'M4 12h16 M12 4v16',minus:'M4 12h16',close:'M5 5l14 14M5 19 19 5',
  sound:'M3 9h4l5-4v14l-5-4H3z M16 9q3 3 0 6 M19 5q6 7 0 14',
  muted:'M3 9h4l5-4v14l-5-4H3z M16 10l5 5M21 10l-5 5',
  flag:'M5 22V3M5 4c5-6 10 5 16 0v11c-8 5-10-6-16 0',
  check:'m4 12 5 5L20 6', next:'m8 5 7 7-7 7',play:'M6 4v16l13-8z',pause:'M8 5v14M16 5v14',
  group:'M2 20v-1a7 6 0 0 1 14 0v1M9 4a3.7 3.7 0 1 0 .1 0M16 5a3 3 0 0 1 0 6M18 14q4 1 4 6',
  cross:'m2 2 5 1 12 12-4 4L3 7z M13 21l8-8M17 17l5 5M14.8 6.2 18 3l4-1-1 5-3 3M9 15l-7 7M3 13l8 8',
  crown:'M3 6l5 4 4-7 4 7 5-4-2 12H5z M6 21h12',
};
type Icon=keyof typeof icons;
const icon=(key:Icon)=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${['plus','minus','pause'].includes(key)?3.4:2.25}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[key]}"/></svg>`;
const coin=(n:number|string)=>`<span class="coin" aria-label="${n} ${tr('金币','gold')}"><svg aria-hidden="true"><use href="#money"/></svg>${n}</span>`;
const enemyFlag='<svg class="enemyFlag" aria-hidden="true"><use href="#shadow"/></svg>';
const clock=(s:number)=>[s/60,s%60].map(n=>String(Math.floor(n)).padStart(2,'0')).join(':');
const text=(e:Element,v:string|number)=>{if(e.textContent!==String(v))e.textContent=String(v)};
const unique=(team:Role[])=>[...new Set(team)];
const count=(team:Role[],r:Role)=>team.filter(f=>f===r).length;
const foes=(team:Role[])=>unique(team).map(r=>names[r]+(count(team,r)>1?' ×'+count(team,r):'')).join(tr('、',', '));
// Share one short URL per portrait. Rebuilding the party used to copy and
// parse the same large inline PNG for every duplicate on each hire.
function portraitURL(data:string){
 const comma=data.indexOf(',');
 if(!data.startsWith('data:')||comma<0)return data;
 const bytes=Uint8Array.from(atob(data.slice(comma+1)),c=>c.charCodeAt(0));
 return URL.createObjectURL(new Blob([bytes],{type:data.slice(5,data.indexOf(';'))}))
}
function label(id:string,i:Icon,s:string){
 const b=btn(id);b.title=s;b.setAttribute('aria-label',s);b.innerHTML=icon(i)
}
function pop(e:Element){
 // Alternate identical keyframes so restarting the bounce never needs a layout read.
 e.classList.add('popped');e.classList.toggle('repeatPop')
}
// Silhouettes for the eight trades. Kept in the SVG layer so they hold up
// beside a name at both small laptop and full-screen sizes.
const motifs:Partial<Record<Role,string>>={
 ring:'<path d="M12 3 Q18 -1 24 6 Q17 4 16 10L14 12L9 10Q11 7 12 3Z M12 25Q6 29 0 22 Q7 24 8 18L10 16L15 18Q13 21 12 25Z" transform="translate(2 0)"/><path d="M3 16Q-1 10 6 4Q4 11 10 12L12 14L10 19Q7 17 3 16ZM25 12Q29 18 22 24Q24 17 18 16L16 14L18 9Q21 11 25 12Z"/><circle cx="14" cy="14" r="2"/>',
 duck:'<path d="M14 1L16.8 10.4 27 14 16.8 17.6 14 27 11.2 17.6 1 14 11.2 10.4Z"/><path fill="none" stroke="currentColor" stroke-width="1.7" d="M5 10Q6 6 10 5M18 5Q22 6 23 10M5 18Q6 22 10 23M18 23Q22 22 23 18"/>',
 panda:'<path d="M14 2A12 12 0 1 0 14 26 6 6 0 1 1 14 14A6 6 0 1 0 14 2 M14 6A2 2 0 1 1 14 10 2 2 0 1 1 14 6" fill-rule="evenodd"/><circle cx="14" cy="20" r="2"/><circle cx="14" cy="14" r="11.5" stroke="currentColor" fill="none" stroke-width="1.3"/>',
 turtle:'<path fill-rule="evenodd" d="M14 1 25 5 24 16Q22 22 14 27Q6 22 4 16L3 5ZM14 4 6 7 7 15Q9 20 14 23 19 20 21 15L22 7Z"/><path d="M14 6v14Q8 16 9 9Z"/>',
 stone:'<path d="M1 22 8 9 11 14 6 22ZM8 22 16 4 27 22ZM16.3 9 13 17 16.3 15 21 18Z" fill-rule="evenodd"/>',
 rabbit:'<path d="M14 26C11 22 1 16 1 9A7 7 0 0 1 14 6 7 7 0 0 1 27 9C27 16 17 22 14 26ZM12.3 7V11H8V14.3H12.3V19H15.7V14.3H20V11H15.7V7Z" fill-rule="evenodd"/>',
 deer:'<path d="M13 1H24L15 11H24L5 28 11 16H4Z"/>',
 fox:'<path d="M24 2L22 10 13 19 9 15 18 6ZM6 13 15 22 13 24 4 15ZM8 20 3 25 1 23 6 18Z"/><path d="M13 3Q7 4 5 11 11 11 13 3ZM25 15Q18 15 16 22 23 22 25 15"/>'
};
function emblem(r:Role){
 return `<svg viewBox="0 0 28 28" aria-hidden="true" fill="currentColor">${motifs[r]??''}</svg>`
}
function landscape(){
 return '<span class="vista" aria-hidden="true"></span>'
}

function setup(){
 const canvas=el('world') as HTMLCanvasElement;
 const scene=makeMercScene(canvas),audio=makeFoley();
 const modal=el('modal') as HTMLDialogElement;
 const portraits=roleMap(r=>portraitURL(scene.portraits[r]));
 const rivals=roleMap(r=>portraitURL(scene.rivalPortraits[r]));
 const pic=(r:Role,rival=false)=>`<span class="avatar${rival?' rival':''}" data-role="${r}" title="${rival?tr('暗影团 · ','Shadow Guild · '):''}${names[r]}"><img alt="" src="${rival?rivals[r]:portraits[r]}"></span>`;
 const enemyPic=(r:Role,i:number)=>`<span class="insignia">${pic(r,true)}<b class="redShield">${foeCode(i)}</b></span>`;
 const pageSize=8,pages=Math.ceil(roles.length/pageSize);
 let page=0;
 const visibleRoles=()=>roles.slice(page*pageSize,(page+1)*pageSize);
 let market=opening(),draft:Role[]=[],match:MercMatch;
 let phase:'shop'|'battle'|'report'='shop',muted=false,paused=false,rate=0,last=0;
 // A single short preview on pointer/keyboard focus. Its clock is independent
 // of the match. Cancel it synchronously before restoring the field.
 const stills=roleMap(r=>scene.cards[r]===scene.portraits[r]?portraits[r]:portraitURL(scene.cards[r]));
 const foesArt=roleMap(r=>scene.rivalCards[r]===scene.rivalPortraits[r]?rivals[r]:portraitURL(scene.rivalCards[r]));
 const demo=document.createElement('canvas'),ctx=demo.getContext('2d');
 demo.className='art previewPose';demo.width=demo.height=384;demo.setAttribute('aria-hidden','true');
 const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
 const clips:Partial<Record<Role,number>>={ring:1720,duck:1900,panda:2100,turtle:1950,rabbit:2240,deer:1730,fox:1630,stone:2150};
 let clip=0,displaying:Role|undefined;
 function stopPreview(){
   if(clip)cancelAnimationFrame(clip);
   clip=0;displaying=undefined;
   demo.parentElement?.classList.remove('posing');demo.remove()
 }
 function pose(r:Role){
   if(displaying===r)return;
   stopPreview();
   const duration=clips[r];
   if(!ctx||!duration||motion.matches||phase!=='shop'||modal.open||document.hidden)return;
   const cover=el('hire-'+r);
   displaying=r;
   let start=-1,last=-1;
   function frame(now:number){
     if(phase!=='shop'||modal.open||document.hidden||motion.matches||!cover.isConnected){stopPreview();return}
     if(start<0)start=now;
     const t=(now-start)/duration!;
     if(t>=1){stopPreview();return}
     if(last===-1||now-last>=31){
       scene.preview(r,t,ctx!);
       if(last===-1){
         cover.insertBefore(demo,cover.querySelector('.picked'));
         cover.classList.add('posing')
       }
       last=now
     }
     clip=requestAnimationFrame(frame)
   }
   clip=requestAnimationFrame(frame)
 }
 const rates=[1,1.5,2,.5];
 const current=()=>stages[market.round-1];
 const fee=()=>cost(market,draft);
 function chirp(cue:Cue){if(!muted)audio.emit({cue,x:0,y:0,z:0,heavy:false,side:0})}
 const menu=el('menu'),music=makeTitleMusic();
 let soundContext:AudioContext|undefined;
 // A fresh launch always enables audio. A browser waiting for activation
 // is different from the player explicitly muting the game.
 function updateSound(){
   const on=!muted,waiting=on&&soundContext?.state!=='running';
   const title=waiting?tr('声音已开启，点击播放（M）','Sound on · Click to play (M)'):
     on?tr('关闭声音（M）','Mute (M)'):tr('开启声音（M）','Turn sound on (M)');
   // The theme plays on the main menu and keeps going on the hire screen.
   const calm=!menu.hidden||(phase==='shop'&&!el('shop').hidden);
   music(on&&calm&&!document.hidden?soundContext:undefined,muted||document.hidden);
   for(const id of ['volume','sound','menuSound'])
     label(id,on?'sound':'muted',title)
 }
 function volume(){
   audio.mute(muted);
   if(!muted&&!document.hidden){
     const ctx=audio.unlock();
     if(ctx&&ctx!==soundContext){
       soundContext=ctx;
       ctx.addEventListener('statechange',updateSound)
     }
   }
   updateSound()
 }
 btn('menuSound').onclick=btn('sound').onclick=btn('volume').onclick=()=>{
   muted=!muted&&soundContext?.state==='running';

   volume();chirp('pop')
 };
 // Browsers may hold the initial AudioContext until a real gesture.
 // Let the speaker and M key handle their own first activation.
 function enableOnGesture(e:Event){
   if(muted||soundContext?.state==='running')return;
   if(e instanceof KeyboardEvent&&e.code==='KeyM')return;
   if(e.target instanceof Element&&e.target.closest('#menuSound,#sound,#volume'))return;
   volume()
 }
 window.addEventListener('pointerdown',enableOnGesture);
 window.addEventListener('keydown',enableOnGesture);
 window.addEventListener('touchend',enableOnGesture,{passive:true});
 document.body.style.setProperty('--meadow','url("'+scene.background+'")');

 btn('close').onclick=()=>modal.close();
 modal.onclick=e=>{if(e.target===modal) {
   const r=modal.getBoundingClientRect();
   if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()
 }};
 function dialog(html:string){
   stopPreview();
   el('info').innerHTML=html;if(!modal.open)modal.showModal();
   modal.scrollTop=0;btn('close').focus({preventScroll:true})
 }
 let suspended:'shop'|'battle'|'report'|null=null;
 let battleFrame=0;
 let refreshLanguage=false;
 function menuLabels(){
   text(el('playLabel'),suspended==='report'?tr('查看战报','Battle Report'):suspended?tr('继续挑战','Resume'):tr('开始挑战','Start Game'));
   if(suspended)text(el('resumeNote'),stageName(market.round)+' · '+current().title);
   label('close','close',tr('关闭','Close'));
   for(const id of ['home','reportHome','pauseHome'])label(id,'home',tr('返回主菜单','Back to main menu'));
   btn('pauseHome').append(tr('主菜单','Main Menu'));
   screenStatus()
 }
 btn('language').onclick=()=>{
   switchLanguage();
   refreshLanguage=!!suspended;
   menuLabels();updateSound()
 };
 function mainMenu(){
   stopPreview();
   if(phase==='battle'){
     pause(true);resetBox();cancelAnimationFrame(battleFrame)
   }
   suspended=phase==='shop'&&market.round===1&&!draft.length?null:phase;
   el('shop').hidden=el('fight').hidden=el('summary').hidden=true;
   canvas.hidden=true;menu.hidden=false;
   menuLabels();
   el('fresh').hidden=el('resumeNote').hidden=!suspended;

   audio.pause(document.hidden);volume()
 }
 function enterGame(){
   chirp('tag');
   menu.hidden=true;canvas.hidden=false;
   const translate=refreshLanguage;
   refreshLanguage=false;
   if(!suspended){shop(opening());return}
   if(suspended==='battle'){
     el('fight').hidden=false;
     if(translate)battleLabels();
     sizeHUD();pause(false);paint(0);
     battleFrame=requestAnimationFrame(step);
   }else if(suspended==='report'){
     if(translate)report(btn('theirs').getAttribute('aria-pressed')==='true'?1:0);
     else el('summary').hidden=false
   }else if(translate)shop(market,draft);
   else el('shop').hidden=false;
   suspended=null;updateSound()
 }
 function confirmRestart(){
   dialog(`<h2>${tr('重新开始？','Start a new run?')}</h2><p>${tr('当前挑战的进度、阵容和身价会重置。你将带着 60 金币回到第一关。','This resets your progress, team and hiring fees. You’ll return to Stage 1 with 60 gold.')}</p><div class="actions"><button class="btn panel" id="back">${tr('取消','Cancel')}</button><button class="btn gold" id="confirm">${tr('重新开始','New Run')}</button></div>`);
   btn('back').onclick=()=>modal.close();
   btn('confirm').onclick=()=>{modal.close();audio.reset();pause(false);shop(opening())}
 }
 btn('play').onclick=enterGame;
 btn('fresh').onclick=confirmRestart;
 for(const id of ['home','reportHome','pauseHome'])btn(id).onclick=mainMenu;

 const fullscreen=btn('fullScreen');
 function screenStatus(){
   fullscreen.hidden=!document.fullscreenEnabled;
   label('fullScreen',document.fullscreenElement?'shrink':'expand',document.fullscreenElement?tr('退出全屏','Exit full screen'):tr('全屏显示','Full screen'))
 }
 fullscreen.onclick=async()=>{
   try{
     if(document.fullscreenElement)await document.exitFullscreen();
     else await document.documentElement.requestFullscreen()
   }catch{dialog(tr('<h2>无法进入全屏</h2><p>请使用浏览器的全屏功能。</p>','<h2>Full screen unavailable</h2><p>Try using your browser’s full-screen option.</p>'))}
 };
 document.addEventListener('fullscreenchange',screenStatus);

 function rules(){
   const k=(...keys:string[])=>keys.map(x=>`<kbd>${x}</kbd>`).join('');
   const row=(keys:string,text:string)=>`<li><span class="gKeys">${keys}</span><span>${text}</span></li>`;
   const chip=(value:string,label:string)=>`<li><b>${value}</b><span>${label}</span></li>`;
   const step=(n:number,title:string,text:string)=>`<li><i>${n}</i><h4>${title}</h4><p>${text}</p></li>`;
   const guide=english?`<div class="guide"><h2>Field Guide</h2>
   <p class="gLead">Hire a crew, let them fight, and keep your purse growing across five stages.</p>
   <ol class="gLoop">
    ${step(1,'Hire',`Start with ${coin(60)}. Every class starts at ${coin(20)}. Hire the same class as often as you like. Hiring order sets starting positions.`)}
    ${step(2,'Fight','Your crew fights on its own. Take command whenever you want, even while paused.')}
    ${step(3,'Get paid',`Win to collect the bounty: ${coin(40)} ${coin(60)} ${coin(80)} ${coin(100)}. Contracts last one stage. Lose or draw and you can retry at the same prices.`)}
   </ol>
   <h3>Commands</h3>
   <ul class="gKeysList">
    ${row(k('Click')+k('1–9'),'Select an ally')}${row(k('Shift'),'Add to the selection')}
    ${row(k('Drag'),'Box-select a group')}${row(k('A'),'Select everyone')}
    ${row(k('Click ground'),'Move')}${row(k('Click enemy'),'Focus fire')}
    ${row(k('X'),'Back to auto battle')}${row(k('Esc'),'Clear the selection')}
    ${row(k('Space'),'Pause or resume')}${row(k('M'),'Sound on or off')}
   </ul>
   <p class="gNote">Ranged attacks can hit allies. Jade Fox can’t be targeted during Vanish.</p>
   <h3>Contribution score</h3>
   <ul class="gChips">${chip('1','per damage dealt')}${chip('0.6','per damage taken for allies')}${chip('6','per second of control')}${chip('0.8','per point of protection')}</ul>
   <p class="gNote">Healing counts as protection only for HP actually restored to teammates. Fallen fighters keep their score.</p>
   <h3>Fees after each win</h3>
   <p>Each class’s average score is compared with the team average:</p>
   <ul class="gScale up">${chip('+0','below 50%')}${chip('+2','50%')}${chip('+4','80%')}${chip('+6','120%')}${chip('+8','160%')}</ul>
   <p class="gNote">Each class’s fee changes at most once per stage.</p>
   <h3>Bench discounts</h3>
   <p>Fighters you leave on the bench get cheaper. Stages skipped in a row:</p>
   <ul class="gScale down">${chip('0','1st')}${chip('−2','2nd')}${chip('−2','3rd')}${chip('−3','4th')}${chip('−3','5th')}${chip('−4','after')}</ul>
   <p class="gNote">The minimum fee is ${coin(10)}. Hiring a fighter resets their streak.</p></div>`:
   `<div class="guide"><h2>佣兵手册</h2>
   <p class="gLead">雇一支队伍，让他们自己打，五关下来把钱袋越赚越鼓。</p>
   <ol class="gLoop">
    ${step(1,'雇佣',`开局 ${coin(60)}，每种佣兵起价 ${coin(20)}。同一职业可以重复雇佣，雇佣顺序决定出场位置。`)}
    ${step(2,'战斗','队员会自主作战。你随时可以接管指挥，暂停时也能下令。')}
    ${step(3,'领赏',`获胜领取赏金：${coin(40)} ${coin(60)} ${coin(80)} ${coin(100)}。合同只管一关。失利或平局可以原价重试。`)}
   </ol>
   <h3>指挥</h3>
   <ul class="gKeysList">
    ${row(k('点选')+k('1–9'),'选中队员')}${row(k('Shift'),'加选')}
    ${row(k('拖动'),'框选一组')}${row(k('A'),'全选')}
    ${row(k('点地面'),'移动')}${row(k('点敌人'),'集火')}
    ${row(k('X'),'恢复自主战斗')}${row(k('Esc'),'取消选择')}
    ${row(k('空格'),'暂停 / 继续')}${row(k('M'),'开关声音')}
   </ul>
   <p class="gNote">远程攻击可能误伤友军。墨狐藏锋时无法被选为目标。</p>
   <h3>贡献分</h3>
   <ul class="gChips">${chip('1','每点有效伤害')}${chip('0.6','替队友每承伤 1 点')}${chip('6','每秒有效控制')}${chip('0.8','每点保护')}</ul>
   <p class="gNote">白兔为队友实际恢复的生命计入保护，溢出和自疗不计。倒下的队员保留贡献。</p>
   <h3>胜利后调价</h3>
   <p>同职业的人均得分与全队人均相比：</p>
   <ul class="gScale up">${chip('+0','低于 50%')}${chip('+2','50%')}${chip('+4','80%')}${chip('+6','120%')}${chip('+8','160%')}</ul>
   <p class="gNote">每个职业一关只调一次价。</p>
   <h3>冷板凳折扣</h3>
   <p>没被雇佣的佣兵会降价。按连续未出场的关数：</p>
   <ul class="gScale down">${chip('0','第 1 关')}${chip('−2','第 2 关')}${chip('−2','第 3 关')}${chip('−3','第 4 关')}${chip('−3','第 5 关')}${chip('−4','之后')}</ul>
   <p class="gNote">最低 ${coin(10)}。再次雇佣后重新计数。</p></div>`;
   const restart=menu.hidden&&market.round>1&&phase==='shop';
   dialog(guide+(restart?`<div class="actions"><button id="restart" class="inlineLink">${tr('从第一关重新开始','Restart from Stage 1')}</button></div>`:''));
   if(el('restart'))btn('restart').onclick=confirmRestart
 }
 btn('guide').onclick=btn('help').onclick=btn('math').onclick=rules;
 function profile(r:Role,enemyIndex?:number,fromRoute=false){
   const data=roster[r],foe=enemyIndex!==undefined;
   dialog(`<div class="profile${foe?' rival':''}" data-role="${r}"><div class="portrait">${landscape()}<img class="art" src="${foe?foesArt[r]:stills[r]}" alt=""></div>
     <div><small>${foe?tr('暗影团 · ','Shadow Guild · ')+foeCode(enemyIndex):tr('彩虹团','Rainbow Guild')}　${data.position}</small><h2>${data.name}</h2><strong>${data.skills}</strong></div></div>
     <h3>${tr('战斗习惯','Fighting Style')}</h3><p>${data.style}</p><h3>${tr('应对时机','Counterplay')}</h3><p>${data.tell}</p>
     ${fromRoute?'<div class="actions"><button id="toRoute" class="btn panel">'+tr('返回关卡情报','Back to Stages')+'</button></div>':''}`);
   if(fromRoute)btn('toRoute').onclick=intelligence
 }
 function lineup(enemy:Role[],compact=false){
   return enemy.map((r,i)=>{
     const tip=tr('查看敌方 '+foeCode(i)+' '+names[r]+' 的战斗习惯','Inspect '+foeCode(i)+' · '+names[r]);
     return `<button class="foe" title="${tip}" aria-label="${tip}">${enemyPic(r,i)}${compact?'':'<span>'+names[r]+'</span>'}</button>`
   }).join('')
 }
 function intelligence(){
   dialog(`<h2>${enemyFlag}${tr('暗影团 · 关卡情报','Shadow Guild · Stages')}</h2>`+stages.map(({title,threat,enemy,reward},i)=>`
     <div class="preview ${market.round===i+1?'active':''}">
       <div class="row"><b>${i+1}　${title}</b><div class="foes">${lineup(enemy,true)}</div>${reward?coin('+'+reward):tr('最终战','Final')}</div>
       <small>${threat}</small>
     </div>`).join(''));
   el('info').querySelectorAll('.preview').forEach((row,i)=>{
     row.querySelectorAll<HTMLButtonElement>('.foe').forEach((b,j)=>b.onclick=()=>profile(stages[i].enemy[j],j,true))
   })
 }
 btn('route').onclick=intelligence;
 function shop(next:Market,party:Role[]=[]){
   menu.hidden=true;canvas.hidden=false;suspended=null;refreshLanguage=false;
   market=next;draft=party.slice();phase='shop';
   el('summary').hidden=el('fight').hidden=true;el('shop').hidden=false;updateSound();
   el('shop').scrollTop=0;
   const {title,threat,enemy,reward}=current();
   btn('route').innerHTML=stages.map((s,i)=>`<span class="node ${i+1===market.round?'current':i+1<market.round?'past':''}">${i+1<market.round?icon('check'):i+1}</span>`).join('<i class="step"></i>')+'<span class="caption">'+tr('关卡情报','Stages')+icon('next')+'</span>';
   el('quest').innerHTML=`${enemyFlag}<div class="brief"><div class="stageName"><span>${stageName(market.round)}</span><strong>${title}</strong></div>
   <div class="threat">${threat}</div></div>
   <div class="foes" aria-label="${tr('敌方阵容','Enemy team')}"><span class="opponent">${tr('暗影团','Shadow Guild')}</span>${lineup(enemy)}</div>
   <div class="bounty">${reward?'<small>'+tr('赏金','Bounty')+'</small>'+coin('+'+reward):icon('crown')+tr('最终战','Final')}</div>`;
   el('quest').querySelectorAll<HTMLButtonElement>('.foe').forEach((b,i)=>b.onclick=()=>profile(enemy[i],i));
   showPage(0)
 }
 function showPage(index:number){
   stopPreview();
   page=Math.max(0,Math.min(index,pages-1));
   el('pages').hidden=pages===1;
   if(pages>1){
     text(el('pageCount'),`${tr('佣兵名册','Roster')}　${page+1} / ${pages}`);
     btn('prevPage').disabled=page===0;btn('nextPage').disabled=page===pages-1
   }
   el('cards').innerHTML=visibleRoles().map(r=>{
     const change=market.change[r],name=names[r],idle=market.idle[r];
     const hire=tr('雇佣','Hire ')+name;
     const inspect=tr('查看'+name+'的技能与战斗习惯','View skills and tactics for '+name);
     const trend=tr('上关结算后每人'+(change>0?'涨价':'降价')+' '+Math.abs(change)+' 金币',
       'Fee '+(change>0?'up':'down')+' by '+Math.abs(change)+' gold since the last stage');
     return `<article id="card-${r}" class="card" data-role="${r}">
      <button id="hire-${r}" class="cover" aria-label="${hire}${tr('，每人 ',' for ')}${market.prices[r]} ${tr('金币','gold')}" title="${hire}${idle?' · '+tr('已休息 ','Benched for ')+stageCount(idle):''}">
       ${landscape()}<span class="shade" aria-hidden="true"></span><img class="art" src="${stills[r]}" alt="">
       <span class="picked" aria-hidden="true">${icon('check')}</span>
      </button>
      <div class="details">
       <button class="tags" id="inspect-${r}" aria-label="${inspect}" title="${inspect}">
        <span class="rank">${emblem(r)}${roster[r].position}</span>
        <strong>${name}<i aria-hidden="true">i</i></strong>
        <span class="moves">${roster[r].skills.replace(/\s*·\s*/g,'<br>')}</span>
       </button>
       <div class="price">${coin(market.prices[r])}${change?`<span class="trend ${change<0?'down':''}" title="${trend}">${change>0?'↑':'↓'}${Math.abs(change)}</span>`:''}</div>
       <div class="countBox"><button id="minus-${r}" aria-label="${tr('减少一名','Remove one ')}${name}">${icon('minus')}</button><button class="plus" id="add-${r}" aria-label="${tr('增加一名','Add one ')}${name}"><span class="quantity" id="qty-${r}"></span>${icon('plus')}<span class="hireText">${tr('雇佣','Hire')}</span></button></div></div>
     </article>`
   }).join('');
   for(const r of visibleRoles()){
     const card=el('card-'+r);
     card.onpointerenter=()=>pose(r);
     card.onpointerleave=()=>{if(displaying===r)stopPreview()};
     card.addEventListener('focusin',e=>{if(e.target instanceof HTMLElement&&e.target.matches(':focus-visible'))pose(r)});
     card.addEventListener('focusout',()=>{if(displaying===r&&!card.matches(':hover'))stopPreview()});
     btn('inspect-'+r).onclick=()=>profile(r);
     btn('add-'+r).onclick=btn('hire-'+r).onclick=()=>{
       if(phase!=='shop'||market.gold<fee()+market.prices[r])return;
       draft.push(r);refresh(r);chirp('tag')
     };
     btn('minus-'+r).onclick=()=>{
       const at=draft.lastIndexOf(r);if(at===-1)return;
       draft.splice(at,1);refresh(r);chirp('pop')
     }
   }
   refresh()
 }
 btn('prevPage').onclick=()=>showPage(page-1);
 btn('nextPage').onclick=()=>showPage(page+1);
 function refresh(changed?:Role){
   scene.prepare(draft,current().enemy);
   const spent=fee(),left=market.gold-spent;
   el('wallet').innerHTML='<small>'+tr('可用','Gold')+'</small>'+coin(left);el('wallet').title=tr('可用金币','Gold available');
   el('count').innerHTML=icon('group')+tr(`已雇佣 <b>${draft.length}</b> 人`,`Hired <b>${draft.length}</b>`);
   for(const r of visibleRoles()){
     const n=count(draft,r),low=market.prices[r]>left;
     el('card-'+r).classList.toggle('chosen',n>0);
     el('card-'+r).classList.toggle('low',low);
     btn('add-'+r).disabled=btn('hire-'+r).disabled=low;
     btn('minus-'+r).disabled=!n;
     text(el('qty-'+r),n);
     btn('add-'+r).setAttribute('aria-label',tr(`增加一名${names[r]}，已雇佣 ${n} 人${low?'，金币不足':''}`,`Add one ${names[r]}, ${n} hired${low?', not enough gold':''}`));
   }
   if(changed){pop(el('qty-'+changed));pop(el('wallet'))}
   el('roster').innerHTML=!draft.length?'<span class="muted">'+tr('可重复雇佣，点击名字查看技能','Click a name for skills. You can hire duplicates.')+'</span>':draft.length<=7?
     draft.map((r,i)=>`<div class="stack" title="${tr('出场顺序 · ','Slot ')}${i+1}${tr(' 号',' · ')}${names[r]}">${pic(r)}<i>${i+1}</i></div>`).join(''):
     unique(draft).map(r=>`<div class="stack">${pic(r)}<b>×${count(draft,r)}</b></div>`).join('');
   el('bill').innerHTML=`${tr('佣金','Fees')} <b>${coin(spent)}</b> <small>/ ${market.gold}</small>`;
   btn('clear').hidden=!draft.length;
   btn('deploy').disabled=!draft.length;
   btn('deploy').innerHTML=icon('cross')+tr('出战','Fight')
 }
 btn('clear').onclick=()=>{draft=[];refresh();chirp('pop')};
 const selected=new Set<number>(),focus=new Map<number,number>();
 function meter(p:Merc){
   const tag=el('meters').children[p.id] as HTMLElement;
   const member=p.side?null:btn('member-'+p.id);
   return {tag,member,hp:tag.querySelector('i')!,note:tag.querySelector('span')!,
     burst:tag.querySelector('em')!,
     health:member?.querySelector('i'),action:member?.querySelector('strong'),
     life:-1,buff:false,selected:false,marked:false,x:-1,y:-1,high:false,hidden:false,
     activity:'',message:'',pulse:'',boost:boosts[p.id]}
 }
 let tags:ReturnType<typeof meter>[]=[],notes:{zh:string;en:string;until:number}[]=[],boosts:{amount:number;until:number;heal:boolean}[]=[];
 const hud={time:el('clock'),own:el('allies'),foes:el('others'),cancel:btn('cancelOrder'),hint:el('hint')};
 let slot=0,width=0,screenWidth=0,clockSecond=-1;
 function sizeHUD(){
   const em=parseFloat(getComputedStyle(document.documentElement).fontSize);
   slot=Math.max(15,em*1.25);width=Math.max(53,Math.min(96,em*5.1));screenWidth=innerWidth
 }
 const letter=(id:number)=>foeCode(id-draft.length);
 let hint=['',''],until=0;
 function tell(zh:string,en:string,d=1.5){hint=[zh,en];until=match.age+d}
 const skillSounds:Partial<Record<string,Cue>>={
   heal:'tag',shield:'tag',absorb:'block',bell:'bound',grab:'swing',quake:'land',
   chain:'bound',shock:'pop',drum:'pop',slash:'swing',hide:'dodge'
 };
 function fx(e:MercEvent){
   scene.event(e);
   const p=match.players[e.id],k=e.kind;
   const say=(zh:string,en:string,id=e.id)=>notes[id]={zh,en,until:match.age+.86};
   if(k==='hit'&&e.victim!==undefined&&match.players[e.victim].side===p.side)say('误伤','Friendly fire',e.victim);
   if(k==='cancel')say('收笔','Cancel');
   if(k==='seal')say('太极阵','Tai Chi');
   if(k==='appear')say('黑烟绕背','Smoke Warp');
   if(k==='break')say('打断','Interrupt');
   if(k==='parry')say('格挡','Parry');
   if(k==='sweep')say('横笔','Sweep');
   if(k==='magic'){
     const type=e.info??'';
     if((type==='heal'||type==='absorb')&&e.damage){
       const id=e.victim??e.id,heal=type==='heal',d=Math.round(e.damage*10)/10;
       boosts[id]={amount:d,until:match.age+.86,heal};
     }
     if(muted)return;
     const cue=skillSounds[type];
     if(cue)audio.emit({cue,x:e.x,y:e.y,z:e.z,side:e.side,heavy:type==='quake'});
     return
   }
   if(muted)return;
   const cue:Cue|undefined=k==='hit'?'hit':k==='go'||k==='win'||k==='block'||k==='charge'||k==='miss'?k:
     k==='parry'?'block':k==='throw'||k==='swing'||k==='slash'||k==='kick'||k==='sweep'||k==='release'?'swing':
     k==='dash'||k==='vanish'||k==='cancel'?'dodge':k==='seal'||k==='loaded'?'tag':k==='shot'||k==='rim'?'pop':k==='appear'?'bound':undefined;
   if(cue)audio.emit({cue,x:e.x,y:e.y,z:e.z,side:e.side,heavy:(e.damage??0)>=15})
 }
 function pause(v:boolean){
   paused=v;last=0;el('halt').hidden=!v;audio.pause(v||document.hidden);
   label('pause',v?'play':'pause',v?tr('继续（空格）','Resume (Space)'):tr('暂停（空格）','Pause (Space)'))
 }
 function battleLabels(){
   text(el('stage'),stageName(market.round));
   for(const [i,r] of draft.entries()){
     const b=btn('member-'+i),name=(i+1)+tr(' 号 ',' · ')+names[r];
     b.setAttribute('aria-label',tr('选中 ','Select ')+name);
     b.title=name+' · '+roster[r].skills;
     b.querySelector<HTMLElement>('.avatar')!.title=names[r]
   }
 }
 const meterBar=(enemy:boolean,code:string|number)=>`<div class="tag ${enemy?'foeBar':''}"><b class="${enemy?'redShield':''}">${code}</b><div class="track"><i></i></div><span></span><em></em></div>`;
 const memberButton=(r:Role,i:number)=>`<button id="member-${i}" class="member">${pic(r)}<b>${i+1}</b><div><strong></strong><div class="track"><i></i></div></div></button>`;
 // The first composite of the moving health bars and portrait strip can
 // stall GPU raster even after WebGL shaders have been compiled. Request
 // it during startup, out of the tab order, never over a live battle.
 function primeHUD(){
   const layer=el('fight');
   layer.inert=true;
   el('meters').innerHTML=meterBar(false,1)+meterBar(true,'A');
   el('soldiers').innerHTML=memberButton('fox',0);
   layer.classList.add('priming');
   requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(endPrime)))
 }
 function endPrime(){
   const layer=el('fight');
   if(!layer.classList.contains('priming'))return;
   layer.classList.remove('priming');layer.inert=false;
   el('meters').replaceChildren();el('soldiers').replaceChildren()
 }
 function battle(){
   if(!draft.length||fee()>market.gold)return;
   endPrime();
   stopPreview();
   sizeHUD();
   const stage=current();
   match=new MercMatch(draft.slice(),stage.enemy.slice(),37+market.round*101,fx);
   phase='battle';selected.clear();focus.clear();resetBox();updateSound();
   notes=match.players.map(()=>({zh:'',en:'',until:-1}));
   boosts=match.players.map(()=>({amount:0,until:-1,heal:false}));
   clockSecond=-1;
   audio.reset();pause(false);chirp('ready');
   scene.start(match);
   el('shop').hidden=el('summary').hidden=true;el('fight').hidden=false;

   el('meters').innerHTML=match.players.map(p=>meterBar(!!p.side,p.side?letter(p.id):p.id+1)).join('');
   el('squad').classList.toggle('compact',draft.length>7);
   el('soldiers').innerHTML=draft.map(memberButton).join('');
   tags=match.players.map(meter);
   battleLabels();
   for(const i of draft.keys()){
     const b=btn('member-'+i);
     b.onclick=e=>select(i,e.shiftKey);

   }
   tell('点头像选人，再点地面移动或点敌人集火','Select a portrait, then click to move or target a foe.',market.round===1?4.9:2.5);
   paint(0);
   el('soldiers').scrollLeft=0;
   battleFrame=requestAnimationFrame(step)
 }
 btn('deploy').onclick=battle;
 btn('speed').onclick=()=>{rate=(rate+1)%rates.length;text(el('speed'),rates[rate]+'×')};
 const toggle=()=>{if(phase==='battle'&&!match.over)pause(!paused)};
 btn('pause').onclick=toggle;
 const skillNames:Partial<Record<Merc['skill'],string>>={heal:'包扎',shield:'护身结',guard:'护卫',bell:'响钟',grab:'抱摔',quake:'山崩',chain:'跳雷',drum:'布鼓',flurry:'三叶斩',hide:'藏锋'};
 const skillNamesEN:typeof skillNames={heal:'First Aid',shield:'Ward Knot',guard:'Intercept',bell:'Bell Toll',grab:'Body Slam',quake:'Quake',chain:'Chain',drum:'Drum',flurry:'Flurry',hide:'Vanish'};
 function activity(p:Merc){
   if(!p.hp)return tr('离场','Out');
   if(match.over)return tr('收势','Done');
   if(p.panda?.phase==='write')return tr('落笔 ','Ink ')+Math.floor(5*p.panda.u)+'/5';
   if(p.duck?.phase==='reload')return tr('换弹','Reload');
   if(p.hidden>0)return tr('藏锋','Vanish');
   const cast=(english?skillNamesEN:skillNames)[p.skill];
   if(cast)return cast;
   if(p.order)return tr('转移','Moving');
   if(focus.has(p.id))return tr('集火 ','Focus ')+letter(focus.get(p.id)!);
   if(p.duck)return p.duck.phase==='smoke'?tr('黑烟','Smoke'):tr('星弹 ','Stars ')+p.duck.ammo;
   if(p.role==='ring'&&!p.held)return tr('回旋中','In flight');
   if(p.role==='rabbit')return p.meds?tr('药 ','Meds ')+p.meds+'/2':tr('药用完','No meds');
   if(p.role==='deer')return tr('鼓 ','Beat ')+p.beats+'/2';
   if(p.role==='fox')return tr('尾火 ','Flame ')+p.flames;
   if(p.role==='turtle')return p.skillCD>0?tr('钟 ','Bell ')+Math.ceil(p.skillCD)+'s':tr('可护卫','Ready');
   if(p.role==='stone')return p.skillCD>0?tr('聚力 ','Rest ')+Math.ceil(p.skillCD)+'s':tr('可破阵','Ready');
   if(english)return enReason(p.reason);
   return p.reason.length>4?names[p.role]:p.reason||names[p.role]
 }
 function paint(dt:number){
   const live=[0,0],game=match;
   for(const p of game.players){
     if(p.hp)live[p.side]++;
     else selected.delete(p.id);
     const t=focus.get(p.id);
     if(t!==undefined&&(!p.hp||!game.players[t].hp))focus.delete(p.id)
   }
   const chosen=[...selected];
   scene.render(dt,chosen);
   for(const p of game.players){
     const m=tags[p.id],sel=selected.has(p.id),n=notes[p.id];
     if(sel!==m.selected){
       m.selected=sel;m.tag.classList.toggle('selected',sel);
       m.member?.classList.toggle('selected',sel);m.member?.setAttribute('aria-pressed',String(sel))
     }
     if(m.life!==p.hp){
       m.life=p.hp;
       m.hp.style.transform='scaleX('+p.hp/100+')';
       if(m.member&&m.health){m.member.disabled=!p.hp;m.health.style.transform=m.hp.style.transform}
     }
     if(m.action){
       const state=activity(p);
       if(m.activity!==state)m.action.textContent=m.activity=state
     }
     const hidden=!p.hp||game.over||!!(p.side&&p.hidden>0);
     if(m.hidden!==hidden)m.tag.hidden=m.hidden=hidden;
     if(hidden)continue;
     const marked=!!p.side&&chosen.some(id=>focus.get(id)===p.id);
     if(marked!==m.marked){m.marked=marked;m.tag.classList.toggle('marked',marked)}
     const cast=p.side&&(p.panda?.phase==='write'||p.duck?.phase==='reload'||!!skillNames[p.skill]);
     const buff=p.shield>0;
     if(m.buff!==buff){m.buff=buff;m.tag.classList.toggle('shielded',buff)}
     const boost=boosts[p.id],pulse=boost.until>game.age?((boost.heal?'+':tr('护 ','Ward '))+boost.amount):'';
     if(m.pulse!==pulse)m.burst.textContent=m.pulse=pulse;
     // Collapse multiple simulation events on a single target into one visible
     // pop. A second heal of the same size must still restart the animation.
     if(m.boost!==boost){
       m.boost=boost;
       if(pulse){m.burst.classList.toggle('heal',boost.heal);pop(m.burst)}
     }
     const note=pulse?'':cast?activity(p):n.until>game.age?tr(n.zh,n.en):marked?tr('集火','Focus'):'';
     if(m.message!==note)m.note.textContent=m.message=note;
     m.high=!!(note||pulse);
     const tall=p.role==='rabbit'||p.role==='deer'||p.role==='fox';
     const c=scene.screen(p,tall?2.45:p.side?2.29:p.role==='duck'?2.08:2.16);
     const x=Math.round(Math.max(width*.5,Math.min(screenWidth-width*.5,c.x)));
     let y=Math.round(c.y-slot*.72);
     // Keep the action text above a bar clear of neighbouring health bars.
     for(let j=0;j<p.id;j++){
       const t=tags[j];
       if(t.hidden||Math.abs(t.x-x)>=width)continue;
       if(y>t.y-slot*(t.high?2:1)+.2&&y<t.y+slot*(m.high?2:1)-.2){
         y=Math.floor(t.y-slot*(t.high?2:1));j=-1
       }
     }
     y=Math.max(y,Math.ceil(slot*(m.high?2:1)));
     if(x!==m.x||y!==m.y){
       m.x=x;m.y=y;m.tag.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-50%)'
     }
   }
   const second=Math.floor(Math.max(0,(game.finishedAt||game.age)-1.28));
   if(second!==clockSecond){clockSecond=second;hud.time.textContent=clock(second)}
   text(hud.own,live[0]);text(hud.foes,live[1]);
   if(hud.cancel.disabled!==(selected.size===0))hud.cancel.disabled=selected.size===0;
   text(hud.hint,game.over?'':game.age<until?hint[english?1:0]:selected.size?
     tr('已选 '+selected.size+' 人 · 点地面移动，点敌人集火',selected.size+' selected · Click to move or focus a foe'):'')
 }
 function step(now:number){
   if(phase!=='battle'||!menu.hidden)return;
   if(!paused&&!document.hidden){
     const dt=last?Math.min(.12,(now-last)/1000)*rates[rate]:0;
     last=now;match.update(dt);
     paint(dt);
     if(match.over&&match.age-match.finishedAt>1.4){report();return}
   }else last=0;
   battleFrame=requestAnimationFrame(step)
 }
 function select(id:number,more=false){
   const p=match.players[id];if(!p||!p.hp||p.side||match.over)return;
   if(!more)selected.clear();
   if(more&&selected.has(id))selected.delete(id);else selected.add(id);
   until=0;paint(0)
 }
 function all(){
   selected.clear();for(const p of match.players)if(!p.side&&p.hp)selected.add(p.id);
   until=0;paint(0)
 }
 function release(){
   if(!selected.size)return;
   match.command([...selected],{x:0,z:0},-2);
   for(const id of selected)focus.delete(id);
   scene.focus(-1);tell('恢复自主战斗','Auto battle resumed');paint(0)
 }
 btn('all').onclick=all;btn('cancelOrder').onclick=release;
 let drag:{x:number;y:number;id:number}|null=null;
 function resetBox(){drag=null;el('box').hidden=true}
 canvas.oncontextmenu=e=>e.preventDefault();
 canvas.onpointerdown=e=>{
   if(phase!=='battle'||match.over||!e.isPrimary)return;
   canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,id:e.pointerId}
 };
 canvas.onpointermove=e=>{
   if(!drag||e.pointerId!==drag.id)return;
   const x=e.clientX,y=e.clientY,a=drag;
   const box=el('box');box.hidden=Math.hypot(a.x-x,a.y-y)<9;
   Object.assign(box.style,{left:Math.min(a.x,x)+'px',top:Math.min(a.y,y)+'px',width:Math.abs(a.x-x)+'px',height:Math.abs(a.y-y)+'px'})
 };
 canvas.onpointercancel=resetBox;
 canvas.onpointerup=e=>{
   if(!drag||drag.id!==e.pointerId||phase!=='battle'||match.over)return;
   const x=e.clientX,y=e.clientY,a=drag;resetBox();
   if(Math.hypot(a.x-x,a.y-y)>=9&&e.pointerType==='mouse'&&e.button===0){
     if(!e.shiftKey)selected.clear();
     for(const p of match.players){
       const c=scene.screen(p,1);
       if(p.hp&&!p.side&&(c.x-x)*(c.x-a.x)<=0&&(c.y-y)*(c.y-a.y)<=0)selected.add(p.id)
     }
     until=0;paint(0);return
   }
   let pick:Merc|undefined,best=1;
   for(const p of match.players){
     if(!p.hp)continue;
     const bar=tags[p.id];
     if(!bar.hidden&&Math.abs(x-bar.x)<width*.47&&Math.abs(y-bar.y)<slot*.5){pick=p;break}
     const c=scene.screen(p,1),base=scene.screen(p,0);
     const scale=Math.max(20,base.y-c.y);
     const d=Math.hypot((c.x-x)/(.81*scale),(c.y-y)/(1.31*scale));
     if(d<best){best=d;pick=p}
   }
   if(pick&&!pick.side&&e.button!==2){select(pick.id,e.shiftKey);return}
   if(!selected.size){tell('点我方小人或下方头像选人','Select an ally or a portrait below.');paint(0);return}
   const target=pick?.side?pick:undefined;
   if(target&&target.hidden>0){tell('墨狐已藏锋，现身后才能集火','Jade Fox is hidden. Wait for the fox to reappear.');paint(0);return}
   const dest=target??scene.ground(x,y);if(!dest)return;
   match.command([...selected],dest,target?.id);
   if(target)scene.focus(target.id);
   for(const id of selected)target?focus.set(id,target.id):focus.delete(id);
   const foe=target?letter(target.id)+' '+names[target.role]:'';
   tell(target?'集火 · '+foe:'前往指定位置',target?'Focus · '+foe:'Moving to position',1.05);chirp('pop');paint(0)
 };
 function report(side:0|1=0){
   phase='report';resetBox();
   const team=match.players.filter(p=>p.side===0);
   const total=team.reduce((v,p)=>v+score(p.stats),0);
   const won=match.winner===0,final=won&&market.round===stages.length,next=settle(market,team,won);
   el('fight').hidden=true;
   el('summary').hidden=false;
   el('summary').querySelector('.sheet')!.classList.toggle('final',final);
   const result=won?tr('获胜','Victory'):match.winner===-1?tr('平局','Draw'):tr('失利','Defeat');
   el('outcome').innerHTML=icon(won?'crown':'flag')+(final?tr('挑战成功','All Stages Cleared!'):stageName(market.round)+' · '+result);
   text(el('duration'),draft.length+tr(' 对 ',' vs ')+current().enemy.length+'　'+clock(Math.max(0,match.finishedAt-1.28)));
   el('account').innerHTML=won?
     `${tr('开局','Start')} <b>${market.gold}</b> − ${tr('佣金','Fees')} <b>${fee()}</b> ${final?'':'+ '+tr('赏金','Bounty')+' <b>'+current().reward+'</b>'} = ${final?tr('通关结余','Gold left'):tr('可用','Balance')} ${coin(next.gold)}`:
     tr(`本关未结算 · 保留 ${coin(next.gold)}，身价不变`,`You keep ${coin(next.gold)} · Hiring fees stay the same`);
   const fmt=(n:number)=>String(Math.round(n*10)/10);
   function stats(side:0|1,reset=true){
     const crew=side?match.players.filter(p=>p.side===1):team;
     const values=crew.map(p=>score(p.stats)),best=Math.max(...values),sum=values.reduce((a,b)=>a+b,0);
     btn('ours').setAttribute('aria-pressed',String(!side));
     btn('theirs').setAttribute('aria-pressed',String(!!side));
     text(el('statsTitle'),side?tr('暗影团贡献 · 不影响身价','Enemy scores don’t affect fees'):tr('本场贡献 · 按队内占比','Share of team score'));
     const columns=english?['Fighter','Damage','Tanked','Control (s)','Protection','Share']:['队员','伤害','有效承伤','控制 / 秒','保护','贡献'];
     el('stats').innerHTML=`<table><thead><tr>${columns.map(c=>'<th>'+c+'</th>').join('')}</tr></thead><tbody>${crew.map((p,i)=>{
       const {damage,tanked,control,saved}=p.stats;
       const top=best>0&&values[i]===best&&match.winner===side;
       const percent=sum?fmt(values[i]/sum*100):'0';
       return `<tr class="${top?'champion':''}"><td>${pic(p.role,!!side)}${side?letter(p.id):p.id+1} · ${names[p.role]}${top?icon('crown'):''}</td><td>${fmt(damage)}</td><td>${fmt(tanked)}</td><td>${fmt(control)}</td><td>${fmt(saved)}</td><td><span class="share" style="--pct:${percent}%">${percent}%</span></td></tr>`
     }).join('')}</tbody></table>`;
     if(reset)el('stats').scrollTop=0
   }
   btn('ours').onclick=()=>stats(0);btn('theirs').onclick=()=>stats(1);stats(side,false);
   el('changes').hidden=!won||final;
   if(won&&!final){
     const mean=fmt(total/team.length);
     text(el('average'),tr('我方人均 '+mean+' 分 · 同职业取平均','Team average '+mean+' pts · Duplicates averaged'));
     el('prices').innerHTML=roles.map(r=>{
       const n=count(draft,r),d=next.change[r],mean=team.filter(p=>p.role===r).reduce((a,p)=>a+score(p.stats),0)/(n||1);
       const why=n?tr('人均 '+fmt(mean)+' 分','Avg. '+fmt(mean)+' pts'):tr('休息 ','Benched ')+stageCount(next.idle[r]);
       return `<div class="quote"><div>${pic(r)}${names[r]}</div><div class="val">${market.prices[r]} → ${next.prices[r]} <span class="${d>0?'up':'drop'}">${d>0?'+'+d:d<0?d:''}</span></div><small>${why}</small></div>`
     }).join('')
   }
   text(el('tomorrow'),final?tr('已完成全部五关','5 of 5 stages complete'):won?tr('下关 · ','Next · ')+foes(stages[next.round-1].enemy):tr('可换阵容，或用同一开局重试','Retry or change your team'));
   btn('retry').hidden=won;btn('retry').onclick=battle;
   const go=btn('continue');
   go.innerHTML=(final?tr('再来一局','Play Again'):won?tr('下一关','Next Stage'):tr('重新雇佣','Change Team'))+icon('next');
   go.onclick=()=>shop(final?opening():next,won?[]:draft);
   // Scroll setters can force layout. Finish the whole sheet first.
   for(const id of ['summary','stats','prices'])el(id).scrollTop=0
 }
 window.addEventListener('keydown',e=>{
   if(e.altKey||e.ctrlKey||e.metaKey||e.repeat||modal.open)return;
   if(e.code==='KeyM'){btn('sound').click();return}
   if(!menu.hidden){
     const choices=Array.from(menu.querySelectorAll<HTMLButtonElement>('button:not([hidden])'));
     const index=choices.indexOf(document.activeElement as HTMLButtonElement);
     if(['ArrowDown','ArrowUp','ArrowLeft','ArrowRight'].includes(e.code)){
       e.preventDefault();
       const delta=e.code==='ArrowUp'||e.code==='ArrowLeft'?-1:1;
       choices[index<0?0:(index+delta+choices.length)%choices.length].focus()
     }else if(index<0&&(e.code==='Enter'||e.code==='Space')){
       e.preventDefault();enterGame()
     }else if(e.code==='Escape'&&suspended){e.preventDefault();enterGame()}
     return
   }
   if(e.code==='Escape'&&(phase!=='battle'||paused)){e.preventDefault();mainMenu();return}
   if(phase!=='battle'||match.over)return;
   if(e.code==='Space'){e.preventDefault();toggle()}
   if(e.code==='KeyA')all();
   if(e.code==='KeyX')release();
   if(e.code==='Escape'){selected.clear();until=0;paint(0)}
   if(/^Digit[1-9]$/.test(e.code))select(Number(e.code.slice(-1))-1,e.shiftKey)
 });
 document.addEventListener('visibilitychange',()=>{
   last=0;audio.pause(document.hidden||(menu.hidden&&paused));volume()
 });
 window.addEventListener('resize',()=>{scene.resize();if(menu.hidden&&phase==='battle'){sizeHUD();paint(0)}});
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();if(phase==='battle')pause(true)});
 canvas.addEventListener('webglcontextrestored',()=>{if(menu.hidden&&phase==='battle')paint(0)});
 scene.prime(new MercMatch(['fox','panda','duck'],['chestnut','ring'],37));
 el('loading').hidden=true;
 el('menuTools').hidden=el('menuOptions').hidden=false;
 mainMenu();
 primeHUD();
 return {shop,battle,step,stats:scene.stats}
}
function boot(){
 try{return setup()}catch(error){
   el('loading').hidden=false;
   el('loading').textContent=tr('场景加载失败，请用支持 WebGL 2 的浏览器重试。','Couldn’t load the arena. Use a browser with WebGL 2. ')+(error instanceof Error?error.message:'');
   console.error(error)
 }
}
export const game=boot();
