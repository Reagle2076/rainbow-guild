/*! Skymeadow adaptation of Meow AI Arena's EP11 Astra player,
 * https://github.com/chen-006/meow-ai-arena/blob/main/boomerang/bots/gpt-6.2-astra/player.cpp
 * Ported trackPeople, prepareEvasion/testAim and route search to the meadow model.
 * MIT License
 *
 * Copyright (c) 2026 meow-ai-arena contributors
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */
import {type Body,type Pt,type Disc,step,advance,along,toward,dir,face,arc,clamp,dist,ahead,unit,dot,edge,fly,launch,obstruct,nearSegment,run,rad,reach,contact} from './ringMotion';

export type Trail=Pt & {vx:number;vz:number;start:number;end:number};
export type Sight=Body & {hp:number;dashCD:number;lock:number;disc:Disc|null;held:boolean;
 cast?:{hidden:boolean;empty:boolean;trails:Trail[]}};
export type Order={action:'free'|'throw'|'parry'|'dash'|'kick'|'slash';way:Pt;aim:number;reason:string};
export const lag=4;
const F=22,H=13,windows=[4,8,13],react=lag+1;
type Prediction={path:Body[];w:number;evade:Body[][]};
type Frame={context:number;at:Pt;pred:Pt[][]};
type Hazard={path:(Pt|null)[];w:number};
const origin={x:0,z:0},compass=Array.from({length:16},(_,i)=>dir(i*Math.PI/8));
const side=(p:Pt,k=1)=>({x:-p.z*k,z:p.x*k});
const past=(v:Body):Body=>({x:v.x,z:v.z,vx:v.vx,vz:v.vz,action:v.action,actTime:v.actTime,mx:v.mx,mz:v.mz,aim:v.aim,fence:v.fence});
const cap=(v:Pt)=>dot(v,v)>1?unit(v.x,v.z):v;
const timeline=Array.from({length:F+1},(_,i)=>i*step<contact.throw?0:along(i*step-contact.throw));
const wait=(way:Pt,aim:number,reason='走位'):Order=>({action:'free',way,aim,reason});
const inReach=(p:Pt,q:Pt,d:number)=>clamp((d+.17-dist(p,q))/.33);
const gap=(p:Pt,q:Pt,r:Pt,s:Pt)=>nearSegment(p.x-r.x,p.z-r.z,q.x-s.x,q.z-s.z);

export class RingBrain{
 private book:Frame[]=[];
 private own:Body[]=[];
 private learned=Array.from({length:5},()=>Array(11).fill(0) as number[]);
 private clock=0;
 private hand=1;
 private turn=0;
 private old=origin;
 private random:()=>number;
 private bold:number;
 private lastAttack=0;
 private oldMove='ready';
 private threats=0;
 stats={samples:0,tests:0,plans:0,passes:0};
 constructor(seed:number){
   this.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
   this.hand=this.random()<.5?-1:1;
   this.bold=.68+this.random()*.62;
   this.turn=9+Math.floor(this.random()*20)
 }
 // Only delayed measurements enter this model. Score 11 motion hypotheses
 // against where the opponent really went after 200, 400 and 650 ms.
 protected track(me:Sight,seen:Sight,aiming:boolean){
   const chase=toward(seen,me),left=side(chase);
   let carry=cap({x:seen.vx/run,z:seen.vz/run});
   if(seen.action==='dash')carry=dir(seen.aim);
   const still=dot(carry,carry)<.02;
   const recent=this.book.at(-4)?.at;
   const mean=recent?cap({x:(seen.x-recent.x)/(.2*run),z:(seen.z-recent.z)/(.2*run)}):carry;
   const home=toward(seen,origin),item=seen.disc?toward(seen,seen.disc):home;
   const ways=[carry,origin,chase,left,side(chase,-1),side(left),item,unit(carry.x+.60*chase.x,carry.z+.60*chase.z),mean,home,unit(left.x*this.hand+.5*chase.x,left.z*this.hand+.5*chase.z)];
   const hand=seen.held&&seen.action!=='throw';
   const context=seen.action==='dash'||seen.action==='hurt'?4:hand?(dist(me,seen)>5?0:1):seen.disc?.back?3:2;
   const weights=[still?.15:.24,still?.24:.12,.10,.055,.055,.045,.045,.07,.16,.07,.04];
   for(let j=0;j<windows.length;j++){
     const n=windows[j],then=this.book.at(-n);
     if(!then)continue;
     const row=this.learned[then.context];
     for(let k=0;k<ways.length;k++){
       const quality=Math.exp(-dist(then.pred[k][j],seen)/(.38+.046*n));
       row[k]+=.04*(quality-row[k]);
     }
     this.stats.samples++
   }
   let sum=0;
   const record:Frame={at:{x:seen.x,z:seen.z},context,pred:[]};
   const models:Prediction[]=ways.map((v,k)=>{
     const w=weights[k]*Math.exp(4.8*this.learned[context][k]);sum+=w;
     const path:Body[]=[past(seen)];
     for(let j=1;j<=lag+F;j++){
       const b=past(path[j-1]),u=j<=2&&k>1&&!still?carry:v;
       b.mx=u.x;b.mz=u.z;advance(b,step);path.push(b)
     }
     record.pred.push(windows.map(t=>path[t]));
     const evade:Body[][]=[];
     if(aiming){
       const axis=toward(me,path[lag+react]);
       for(let i=0;i<4;i++){
         const a=side(axis,i%2?1:-1),pts:Body[]=[];
         let dash=i>=2&&seen.dashCD<=(lag+react)*step;
         pts[react]=path[lag+react];
         for(let j=react;j<F;j++){
           const p=past(pts[j]);
           if(dash&&p.action==='free'){
             p.action='dash';p.aim=Math.atan2(a.x,a.z);p.actTime=0;dash=false
           }
           p.mx=a.x;p.mz=a.z;advance(p,step);pts[j+1]=p
         }
         evade.push(pts)
       }
     }
     return {w,path,evade}
   });
   for(const m of models)m.w/=sum;
   this.book.push(record);if(this.book.length>14)this.book.shift();
   return models
 }
 // Check relative swept segments for the natural prediction and four evasions.
 // Weight both the average and the most effective escape (Astra's testAim).
 private shot(me:Pt,seen:Sight,models:Prediction[]){
   const dirs:Pt[]=[];
   const add=(u:Pt)=>{if(dot(u,u)>.5&&!dirs.some(v=>dot(u,v)>.99985))dirs.push(u)};
   const mean={x:0,z:0};
   for(const m of models){
     let err=Infinity,best=origin;
     for(let j=4;j<=F&&timeline[j-1]<reach;j++){
       const b=m.path[lag+j],e=Math.abs(timeline[j]-dist(me,b));
       if(e<err){best=b;err=e}
     }
     const v=toward(me,best);add(v);mean.x+=m.w*v.x;mean.z+=m.w*v.z
   }
   const mid=unit(mean.x,mean.z);add(mid);add(toward(me,models[0].path[lag]));
   for(const sign of [-.085,.085])add(unit(mid.x-sign*mid.z,mid.z+sign*mid.x));
   let quality=0,aim=face(me,seen);
   for(const v of dirs){
     this.stats.tests++;
     const seq=[me,me,me,me];
     for(let j=4;j<=F&&timeline[j-1]<reach;j++){
       const end=ahead(me,v,timeline[j]);
       if(obstruct(seq[j-1],end,.855)||edge(end)>1.24)break;
       seq.push(end)
     }
     let value=0;
     for(const m of models){
       let natural=0,early=0,block=0;
       const escapes=[0,0,0,0];
       for(let j=4;j<seq.length;j++){
         const a=seq[j-1],b=seq[j],target=m.path[j+lag];
         const c=clamp((rad+.18-gap(a,b,m.path[j-1+lag],target))/.34);
         natural=Math.max(natural,c);
         if(j<=react){early=Math.max(early,c);continue}
         for(let i=0;i<4;i++){
           const q=m.evade[i];
           escapes[i]=Math.max(escapes[i],clamp((rad+.18-gap(a,b,q[j-1],q[j]))/.34))
         }
         if(c&&seen.held&&seen.action!=='throw'&&j>=react+3&&m.path[j+lag-3].action==='free')
           block=Math.max(block,c)
       }
       const average=(escapes[0]+escapes[1]+escapes[2]+escapes[3])*.25;
       const late=(.44*natural+.29*average+.27*Math.min(...escapes))*(1-.58*block);
       value+=m.w*Math.max(early,late)
     }
     if(value>quality){quality=value;aim=Math.atan2(v.x,v.z)}
   }
   return {quality,aim}
 }
 // Fast forward only a previously seen disc or a committed throw. Its owner's
 // future movement bends the returning path in each possible world.
 protected hazards(seen:Sight,models:Prediction[]){
   const all:Hazard[]=[];
   if(seen.cast){
     // Only observed streaks and a visible wind-up, delayed just like the ring.
     for(const t of seen.cast.trails){
       const path:(Pt|null)[]=Array(H+1).fill(null);
       let last:Pt=t;
       for(let j=0;j<=lag+H;j++){
         const age=j*step-t.start;
         if(age<0)continue;
         const next={x:t.x+t.vx*age,z:t.z+t.vz*age};
         if(j*step>t.end||obstruct(last,next))break;
         if(j>=lag)path[j-lag]=next;
         last=next
       }
       if(path.some(Boolean))all.push({path,w:1})
     }
     return all
   }
   if(seen.disc?.blocked||!seen.disc&&seen.action!=='throw')return all;
   for(const m of models){
     let disc=seen.disc?{...seen.disc}:null;
     const path:(Pt|null)[]=[];
     for(let j=0;j<=lag+H;j++){
       if(j>0){
         if(disc)fly(disc,m.path[j],step);
         else if(seen.action==='throw'&&seen.actTime+j*step>=contact.throw){
           disc=launch(m.path[j],seen.aim);fly(disc,m.path[j],.001)
         }
       }
       if(j>=lag)path.push(disc&&!disc.landed&&!(disc.back?disc.backHit:disc.outHit)?{x:disc.x,z:disc.z}:null)
     }
     all.push({path,w:m.w})
   }
   return all
 }

 // Adapted from Astra imagined()/priorAim. We cannot know whether the
 // rival has already let go during the last four unseen frames. Test
 // hypothetical releases, starting with what they could see of us then.
 private imagined(seen:Sight,model:Prediction){
   const guesses:Hazard[]=[];
   if(!seen.held||seen.action!=='free'||seen.lock>.21)return guesses;
   const first=Math.max(0,Math.ceil(seen.lock/step));
   for(const shift of [0,2,5,9]){
     const from=first+shift,at=model.path[from],start=from-lag+4;
     const prev=this.own[Math.max(0,this.own.length-1+Math.min(0,from-lag*2))];
     const distTo=dist(prev,at);
     if(distTo>7.5||start>=H)continue;
     for(const lead of [0,.24,.38+distTo/11]){
       const aim=unit(prev.x+prev.vx*lead-at.x,prev.z+prev.vz*lead-at.z);
       const path:(Pt|null)[]=Array(H+1).fill(null);path[start]=at;
       for(let j=start+1;j<=H;j++){
         const q=ahead(at,aim,along((j-start)*step));
         if(obstruct(path[j-1]!,q,.855))break;
         path[j]=q
       }
       guesses.push({path,w:1/12})
     }
   }
   return guesses
 }
 decide(me:Sight,seen:Sight):Order{
   this.clock++;
   this.own.push(past(me));if(this.own.length>10)this.own.shift();
   const can=me.action==='free',fire=can&&me.held&&me.lock<=0&&dist(me,seen)<7.4&&!seen.cast?.hidden;
   const models=this.track(me,seen,fire);
   if(!can)return wait(origin,me.aim);
   const foe=models[0].path[lag],d=dist(foe,me),line=toward(me,foe),theta=face(me,foe);
   const armed=seen.held&&seen.action!=='throw';
   const hazards=this.hazards(seen,models);
   const guesses=this.imagined(seen,models[0]);
   if(seen.action==='throw'&&this.oldMove!=='throw')this.threats++;
   const threatened=hazards.length>0;
   const shot=fire?this.shot(me,seen,models):{quality:0,aim:theta};
   if(this.clock>=this.turn){
     this.turn=this.clock+10+Math.floor(this.random()*29);
     this.hand*=-1
   }
   if(this.oldMove!==seen.action&&seen.action==='throw'&&this.random()<.57)this.hand*=-1;
   this.oldMove=seen.action;
   const swing=side(line,this.hand);
   const impatient=clamp((this.clock-this.lastAttack-26)/47);
   const opening=seen.action==='hurt'||seen.action==='dash'||seen.action==='kick'||seen.action==='slash'||seen.cast?.empty;
   const lock=seen.action==='throw'||seen.action==='hurt'||seen.action==='parry';
   const canRush=me.dashCD<=0;
   const want=seen.cast?.empty?1.65:me.held?(armed?(3.85+.48*(this.bold-1)-1.5*impatient):2.15):(armed?4.7:2.41);
   const block=obstruct(me,foe,1.18);
   const options:{order:Order;score:number}[]=[];
   const riskFrames=hazards.length;
   const caution=(1.34-this.bold*.47)*(.66+Math.min(.5,this.threats*.09));
   let best=-1e9,choice=wait(origin,theta);
   const route=(order:Order,after?:Pt)=>{
     this.stats.plans++;
     const {action:a,way,aim}=order;
     const dash=a==='dash',throwing=a==='throw',strike=a==='kick'||a==='slash',parry=a==='parry';
     const walk=a==='free';
     const path:Body[]=[me];
     const b=past(me);b.mx=way.x;b.mz=way.z;
     b.action=a;b.aim=aim;b.actTime=0;
     for(let j=1;j<=H;j++){
       if(j===5&&after){b.mx=after.x;b.mz=after.z}
       advance(b,step);path.push(past(b))
     }
     let value=0,avgRisk=0,worst=0,parried=0;
     // Known threat mix as in Astra evaluate(). Reckless routes lose even if
     // the most probable forecast happens to miss.
     for(let m=0;m<riskFrames;m++){
       const hazard=hazards[m];let danger=0;
       for(let j=1;j<=H;j++){
         const u=hazard.path[j-1],v=hazard.path[j];
         if(!u||!v)continue;
         const s=gap(u,v,path[j-1],path[j]);
         if(s>1.14)continue;
         if((parry||a==='slash')&&j>=3&&j<=5&&Math.abs(arc(face(path[j-1],u)-aim))<1.10){
           parried+=hazard.w*clamp((1.15-s)/.48);break
         }
         danger=Math.max(danger,clamp((1.10-s)/.56)/(1+.064*j))
       }
       avgRisk+=hazard.w*danger;worst=Math.max(worst,danger)
     }
     value-= (me.hp<21?63:45)*(.48*worst+.52*avgRisk);
     for(const guess of guesses){
       let risk=0;
       for(let j=1;j<=H;j++){
         const u=guess.path[j-1],v=guess.path[j];
         if(!u||!v)continue;
         const s=gap(u,v,path[j-1],path[j]);
         risk=Math.max(risk,clamp((1.04-s)/.61)/(1+j*.085))
       }
       value-=risk*guess.w*caution*(throwing?19:12)
     }
     if(parry)value+=parried*10-3.1;
     const range=a==='kick'?1.72:1.86,hit=a==='kick'?5:4;
     let covered=0,exposure=0,escape=0;
     for(const m of models){
       const end=m.path[lag+H],start=m.path[lag+hit];
       if(strike&&Math.abs(arc(face(path[hit],start)-aim))<1.08&&!obstruct(path[hit],start))
         covered+=m.w*inReach(path[hit],start,range);
       const destination=dist(path[H],end);
       escape+=m.w*Math.abs(destination-want);
       let power=0;
       for(let j=2;j<=H;j+=2){
         const q=m.path[lag+j],l=dist(path[j],q);
         if(l>2.54||q.action==='hurt'||q.action==='throw'||q.action==='parry')continue;
         const incoming=q.action==='kick'||q.action==='slash';
         const near=clamp((2.54-l)/1.28);
         power=Math.max(power,near*(incoming?1.35:armed?.96:.61)/(1+j*.05))
       }
       exposure+=power*m.w
     }
     value-=escape*1.72;
     value-=exposure*(strike?2.3:throwing?11:dash?6.6:8.3);
     const early=path[4],end=path[H];
     value-=edge(end)*2.5+edge(early)*.45;
     if(obstruct(end,models[0].path[lag+H],.87))value-=me.held?4.7:1.25;
     if(block&&dist(end,foe)>d-.32)value-=2.2;
     if(walk||throwing){
       value+=dot(this.old,way)*1.12+dot(swing,way)*1.26;
       if(dot(way,way)>.5&&dist(early,me)<.25)value-=4;
       if(after)value-=.48*(1-dot(way,after));
     }
     if(throwing){
       value+=shot.quality*24-(3.5+1.6*this.bold)+(armed?0:1.2)+impatient*2.35;
       if(lock||opening)value+=1.3;
       if(!armed&&d<2.2)value-=3.4;
       if(obstruct(path[4],ahead(path[4],dir(aim),Math.min(d,2.4)),.85))value-=14;
     }
     if(strike)value+=covered*(a==='kick'?19:22)-6+(opening?1.0:0);
     if(dash){
       value-=4.25+(me.hp<19?1.4:0);
       if(dist(path[6],me)<1.76)value-=12;
       const close=dist(path[6],models[0].path[lag+6]);
       if(!armed&&d>2.6&&d<5.4&&close<1.96&&!obstruct(path[6],models[0].path[lag+6]))
         value+=(me.held?9.4:5.7)*clamp((2.3-close)/.82);
       if(!me.held&&d<4&&armed&&close>d+1.45)value+=3.8
     }
     // Recompute the curved flight with this particular owner route.
     if(me.disc&&!me.disc.blocked&&!me.disc.backHit){
       const disc={...me.disc};
       let cut=0;
       for(let j=1;j<=H;j++){
         const at={x:disc.x,z:disc.z};fly(disc,path[j],step);
         if(disc.back){
           let cover=0;
           for(const m of models)
             cover+=m.w*clamp((1.04-gap(at,disc,m.path[lag+j-1],m.path[lag+j]))/.69);
           cut=Math.max(cut,cover/(1+j*.035))
         }
         if(disc.landed)break
       }
       value+=cut*18;
       if(cut>.32&&walk)order.reason='牵引回环';
     }
     if(!after&&(walk||throwing))options.push({order,score:value});
     if(value>best){best=value;choice=order}
   };
   const dirs=[origin,...compass,line,swing,toward(me,origin)];
   const allow=shot.quality>.061;
   for(const v of dirs){
     route(wait(v,theta,threatened?'避让':'走位'));
     if(allow)route({action:'throw',way:v,aim:shot.aim,reason:opening?'抓收招':'投环'});
     if(canRush&&v!==origin&&(threatened||!armed||!me.held||d<3.2))
       route({action:'dash',way:origin,aim:Math.atan2(v.x,v.z),reason:threatened?'瞬步闪避':!armed&&me.held?'瞬步追击':'瞬步'})
   }
   if(me.lock<=0&&d<3.65&&!seen.cast?.hidden){
     const aim=face(me,models[0].path[lag+(me.held?4:5)]);
     route({action:me.held?'slash':'kick',way:origin,aim,reason:me.held?'挥环':'飞踹'})
   }
   if(threatened&&me.held){
     const incoming=hazards[0].path[2]??hazards[0].path[1];
     if(incoming)route({action:'parry',way:origin,aim:face(me,incoming),reason:'格挡'})
   }
   // Depth-two beam: permit a course change after four ticks. Execute just
   // the first command and observe again before committing to the second.
   options.sort((a,b)=>b.score-a.score);
   for(const plan of options.slice(0,5)){
     for(let i=0;i<16;i+=2)route({...plan.order},compass[i])
   }
   if(choice.action==='throw'){
     const at=past(me);at.action='throw';at.actTime=0;at.mx=choice.way.x;at.mz=choice.way.z;
     for(let i=0;i<4;i++)advance(at,step);
     const corrected=this.shot(at,seen,models);
     if(corrected.quality>0)choice.aim=corrected.aim
   }
   if(choice.action==='throw'||choice.action==='kick'||choice.action==='slash')this.lastAttack=this.clock;
   if(choice.action==='free'&&fire&&shot.quality>.08)this.stats.passes++;
   this.old=choice.way;
   return choice
 }
}
