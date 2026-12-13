import type {Beat,Side} from './contest';

// Short mono takes synthesised locally. Playback rate and panorama are
// chosen for each event, independent of the simulation's random stream.
const hz=32000,tau=2*Math.PI;
type Mouth='hup'|'oh'|'ready'|'yay'|'gasp';
type Clip=Mouth|'foot'|'go'|'charge'|'swing'|'hit'|'block'|'dodge'|'miss'|'land'|'rise'|'finish'|'win'|'found'|'pop'|'tag'|'bound';
const lengths:Record<Clip,number>={
  foot:.14,go:.49,charge:.59,swing:.19,hit:.31,block:.41,dodge:.27,miss:.23,land:.38,
  rise:.22,finish:.83,win:1.04,hup:.2,oh:.27,ready:.32,yay:.64,
  found:.81,pop:.21,tag:.39,gasp:.34,bound:.27
};
const random=(a:number,b:number)=>a+(b-a)*Math.random();
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
function take(ctx:AudioContext,name:Clip,side:Side,heavy:boolean){
 const buffer=ctx.createBuffer(1,Math.ceil(hz*lengths[name]),hz);
 const out=buffer.getChannelData(0);
 function layer(start:number,time:number,sample:(t:number,u:number)=>number){
   const offset=Math.round(start*hz),count=Math.min(out.length-offset,Math.ceil(time*hz));
   for(let i=0;i<count;i++){
     // Keep the edges smooth even for the short, dry contact transients.
     out[offset+i]+=sample(i/hz,i/count)*Math.min(1,i/29,(count-i-1)/160);
   }
 }
 // Two lossy filters colour the air, cloth, and grit. Their cutoffs sweep
 // with the envelope, making the approach and release sound different.
 function rustle(start:number,time:number,low:number,high:number,vol:number,crest=.03,tail=.32){
   const pole=(f:number)=>1-Math.exp(-tau*f/hz);
   const a=pole(low),b=pole(high);
   let p=0,q=0;
   layer(start,time,(_,u)=>{
     const drive=random(-1,1),k=1-.63*u;
     p+=a*k*(drive-p);
     q+=b*k*(drive-q);
     const e=u<crest?Math.sin(u/crest*Math.PI/2):Math.exp((crest-u)/tail);
     return vol*(q-p)*e;
   })
 }
 function pulse(start:number,time:number,from:number,to:number,vol:number,decay=.18){
   const steps=Math.ceil(time*hz),pitchFall=Math.exp(-12/steps),fall=Math.exp(-1/(decay*steps));
   let phase=0,glide=from-to;
   layer(start,time,()=>{
     phase+=tau/hz*(to+glide);
     const value=vol*Math.sin(phase);
     glide*=pitchFall;vol*=fall;
     return value;
   })
 }
 function bell(start:number,time:number,f:number,vol:number){
   pulse(start,time,f*1.005,f,vol,.207);
   pulse(start+.003,time*.68,f*.5,f*.499,vol*.34);
   pulse(start+.001,time*.43,f*2.033,f*2.015,vol*.295);
   pulse(start+.003,time*.25,f*3.11,f*3.11,vol*.138);
 }
 // A soft flute-like glide. The phase follows the moving pitch continuously
 // so very fast flourishes stay clean at either end of the phrase.
 function glide(at:number,time:number,from:number,to:number,vol:number){
   let phase=0;
   layer(at,time,(_,u)=>{
     const pitch=mix(from,to,u*(2-u));
     phase+=tau*pitch/hz;
     return vol*(Math.sin(phase)+.12*Math.sin(2*phase))*Math.sin(Math.PI*u)*(1-.59*u);
   })
 }
 // One breath and several resonances of a moving vowel. Orange is bright
 // and percussive, blue is rounder and lower.
 function vowel(at:number,time:number,root:number,peak:number,end:number,open:number,vowelFrom:number,vowelTo:number){
   const f0=side?.77:.95,tract=side?.93:1.05;
   const weights=new Float32Array(14);
   let phase=0,jitter=0,air=0,asp=0;
   const resonance=(n:number)=>1/(1+n*n);
   rustle(at,.096,600,4900,.44,.27);
   layer(at+.022,time,(t,u)=>{
     jitter+=.024*(random(-1,1)-jitter);
     const bend=u<.29?mix(root,peak,Math.sin(u/.29*1.571)):mix(peak,end,Math.pow((u-.29)/.71,1.56));
     const pitch=f0*bend*(1+.023*Math.sin(40*t)+.062*jitter);
     phase+=tau*pitch/hz;
     const jaw=open*Math.sin(Math.PI*Math.pow(u,.69));
     const tongue=mix(vowelFrom,vowelTo,u*u*(3-2*u));
     const first=tract*(380+681*jaw),second=tract*((side?872:1065)+1310*tongue+462*jaw);
     const c=2*Math.cos(phase);
     let prev=0,v=Math.sin(phase),sum=0;
     for(let k=1;k<=weights.length;k++){
       const h=pitch*k;
       const amp=((k===1?.24:0)+1.05*resonance((h-first)/187)
         +.60*resonance((h-second)/185)+.31*resonance((h-3460*tract)/240)+.097*resonance((h-4290*tract)/290))/Math.sqrt(k);
       weights[k-1]+=.14*(amp-weights[k-1]);
       sum+=weights[k-1]*v;
       const next=c*v-prev;prev=v;v=next;
     }
     air+=.4*(random(-1,1)-air);
     asp+=.11*(air-asp);
     return (sum+.207*(air-asp))*Math.min(1,t/.032,(1-u)*3.2)*(.55+.45*jaw);
   });
 }
 switch(name){
  case 'found':
    [659.26,880,1174.66,1568].forEach((f,i)=>bell(i*.087,.53,f,.55-i*.065));
    rustle(0,.52,1720,5740,.085,.38,.24);
    pulse(.354,.423,2356,2349,.088,.29);
    break;
  case 'pop':
    // A plucked high note, a short descending gliss and a breath of air.
    bell(0,.158,1174.66,.47);
    rustle(0,.16,525,4260,.59,.19,.23);
    glide(.004,.132,1712,519,.32);
    pulse(.044,.157,1764,1760,.127,.27);
    break;
  case 'tag':
    pulse(0,.119,466,183,.55,.31);
    rustle(.001,.093,750,4890,.41,.035,.23);
    bell(.006,.29,987.77,.56);
    bell(.051,.327,1479.98,.37);
    pulse(.091,.209,1978,1975.53,.114,.31);
    break;
  case 'bound':
    // A quick spring up from the turf, with a much lower register than
    // the star motif so they remain distinct when they overlap.
    pulse(0,.097,251,116,.42,.29);
    rustle(0,.119,148,1857,.68,.052,.25);
    glide(.024,.158,259,608,.319);
    rustle(.019,.239,581,3290,.45,.32,.19);
    break;
  case 'gasp':
    vowel(.008,.296,261,612,493,.79,.07,.63);
    break;
  case 'foot':
    rustle(0,.072,140,1060,.74);
    pulse(.005,.09,255,124,.19,.24);
    rustle(.023,.11,705,3410,.29,.12,.19);
    pulse(.038,.081,423,239,.08,.19);
    break;
  case 'go':
    bell(0,.29,784,.88);bell(.106,.38,1174.66,.68);
    break;
  case 'charge':
    rustle(0,.582,88,1660,.64,.73,.11);
    bell(.135,.28,1174.66,.056); bell(.251,.28,1568,.061); bell(.346,.21,2349,.046);
    for(let i=0;i<3;i++){
      const f=[294,440,587][i];
      layer(i*.093,.384,(t,u)=>Math.sin(tau*f*(1+.038*u)*t)*Math.sin(Math.PI*u)**2*.132);
    }
    break;
  case 'swing':
    rustle(0,.181,127,2260,.92,.35,.21);
    rustle(.021,.144,1770,5090,.28,.31,.17);
    pulse(.04,.137,heavy?320:493,94,.12,.43);
    break;
  case 'dodge':
    rustle(0,.249,222,2660,.94,.33,.2);
    rustle(.041,.183,1770,6190,.28,.34,.25);
    pulse(.05,.16,770,295,.091,.38);
    break;
  case 'miss':
    rustle(0,.21,90,1160,.87,.08);
    rustle(.045,.18,1711,4340,.16,.12);
    break;
  case 'hit':
    pulse(0,.249,heavy?216:301,heavy?65:99,.86,.27);
    pulse(.011,.137,508,188,.32,.19);
    pulse(.007,.208,794,181,.153,.144);
    rustle(0,.087,450,4480,.72);
    rustle(.009,.233,143,1690,.51,.04,.18);
    if(heavy)bell(.038,.24,1046.5,.129);
    break;
  case 'block':
    rustle(0,.111,366,3830,.91);
    pulse(0,.139,396,136,.52);
    bell(.004,.39,1318.51,.49);
    bell(.034,.32,1975.53,.21);
    break;
  case 'land':
    pulse(.004,.26,161,56,.69,.28);
    rustle(0,.19,81,1290,1.03);
    rustle(.071,.294,311,3370,.24,.14,.26);
    pulse(.122,.182,192,87,.26,.23);
    break;
  case 'rise':
    rustle(0,.167,188,1980,.79,.29,.26);
    rustle(.088,.124,1110,4040,.23,.09);
    break;
  case 'finish':
    pulse(.006,.439,124,53,.81,.29);
    bell(.121,.55,784,.25);bell(.168,.61,1174.66,.24);
    break;
  case 'win':
    [523.25,659.26,784,1046.5,1568].forEach((f,i)=>bell(i*.099,.57,f,.47-i*.068));
    rustle(0,.41,1075,6300,.093,.11,.24);
    break;
  case 'ready': vowel(0,.262,329,496,379,.56,.11,.82);break;
  case 'hup': vowel(0,.175,284,551,227,.91,.72,.16);break;
  case 'oh': vowel(0,.238,469,492,206,.67,.24,.05);break;
  case 'yay':
    vowel(0,.155,372,512,486,.39,.19,.91);
    vowel(.176,.429,328,629,446,.98,.91,.35);
    break;
 }
 // A pair of quiet early reflections softens the dry studio sound.
 let max=.001;
 for(let i=out.length-1;i>=284;i--){
   const fade=Math.min(1,(out.length-1-i)/224);
   out[i]+=fade*(.087*out[i-284]+(i>742?.052*out[i-743]:0));
 }
 for(const x of out)max=Math.max(max,Math.abs(x));
 for(let i=0;i<out.length;i++)out[i]/=max;
 return buffer;
}

export function makeFoley(){
 let context:AudioContext|undefined,bus:GainNode|undefined;
 let muted=false,paused=false,voiceUntil=0;
 const takes=new Map<string,AudioBuffer>();
 const live=new Set<AudioBufferSourceNode>();
 const stepped=[-1,-1];
 const notes=[.8909,1,1.12246,1.33484];
 let lastNote=0;
 const quiet=()=>muted||paused||document.hidden;
 function clip(c:AudioContext,id:Clip,s:Side,heavy:boolean){
   const key=id+(['hup','ready','oh','yay','gasp'].includes(id)?s:'')+((id==='swing'||id==='hit')&&heavy?'!':'');
   let data=takes.get(key);
   if(!data){data=take(c,id,s,heavy);takes.set(key,data)}
   return data;
 }
 // Pre-render the longer effects during idle frames after opting in.
 // Any missed slot falls back to generating its take on first use.
 function warm(c:AudioContext){
   if(typeof requestIdleCallback==='undefined')return;
   const jobs:[Clip,Side][]=[['charge',0],['hup',0],['hup',1],['oh',0],['oh',1],
     ['finish',0],['win',0],['yay',0],['yay',1],['found',0],['pop',0],['tag',0],['bound',0],['gasp',0],['gasp',1]];
   function next(){
     if(quiet())return;
     const job=jobs.shift();
     if(!job)return;
     clip(c,job[0],job[1],false);
     if(jobs.length)requestIdleCallback(next);
   }
   requestIdleCallback(next);
 }
 function reset(){
   if(!context||!bus)return;
   const now=context.currentTime;
   bus.gain.cancelScheduledValues(now);
   bus.gain.setTargetAtTime(0,now,.002);
   for(const node of live)node.stop(now+.013);
   live.clear();
   stepped.fill(-1);voiceUntil=0;
   if(!quiet())bus.gain.setTargetAtTime(.68,now+.014,.005);
 }
 function unlock(){
   if(typeof AudioContext==='undefined')return;
   try{
     if(!context){
       const c=new AudioContext({latencyHint:'interactive'});
       const ceiling=c.createDynamicsCompressor();
       ceiling.threshold.value=-11;ceiling.knee.value=7;ceiling.ratio.value=5;
       ceiling.attack.value=.003;ceiling.release.value=.15;
       context=c;bus=c.createGain();bus.gain.value=quiet()?0:.68;
       bus.connect(ceiling).connect(c.destination);
       warm(c);
     }
     if(context.state!=='running')void context.resume().catch(()=>{});
     return context;
   }catch{/* Audio unavailable. Leave the game running without sound. */}
 }
 function pause(value:boolean){if(value!==paused){paused=value;reset()}}
 function mute(value:boolean){if(value!==muted){muted=value;reset()}}
 document.addEventListener('visibilitychange',reset);
 function emit(b:Beat){
   if(!context||!bus||quiet()||context.state!=='running')return;
   const c=context,output=bus;
   const {side,heavy,cue}=b,now=c.currentTime;
   const pan=Math.max(-.55,Math.min(.55,(b.x+.42)*.126));
   function play(id:Clip,volume:number,delay=0,speed=1,p=pan,s=side){
     const data=clip(c,id,s,heavy);
     const node=c.createBufferSource(),gain=c.createGain(),stereo=c.createStereoPanner();
     node.buffer=data;node.playbackRate.value=speed;
     gain.gain.value=volume;stereo.pan.value=p;
     node.connect(gain).connect(stereo).connect(output);
     live.add(node);
     node.onended=()=>{live.delete(node);node.disconnect();gain.disconnect();stereo.disconnect()};
     node.start(now+delay);
   }
   function speak(clip:Mouth,s:Side,level:number,delay:number){
     if(clip!=='yay'&&now<voiceUntil)return;
     play(clip,level,delay,random(.95,1.055),s===side?pan:pan+(s?1:-1)*.16,s);
     voiceUntil=now+delay+lengths[clip]+random(.85,1.39)
   }
   switch(cue){
    case 'found':
      play('found',.22);
      play('gasp',.163,.284,random(.965,1.045),side?-.24:.24,side?0:1);
      voiceUntil=now+1.31;
      break;
    case 'pop':
      lastNote=(lastNote+1+Math.floor(random(0,notes.length-1)))%notes.length;
      play('pop',random(.168,.192),0,notes[lastNote]);
      break;
    case 'tag':
      play('tag',.265,0,random(.976,1.019));
      if(Math.random()<.39)speak('oh',side?0:1,.155,.095);
      break;
    case 'bound':
      play('bound',.208,0,random(.91,1.09));
      break;
    case 'ready':
      play('ready',.184,0,1,-.28,0);
      play('ready',.175,.32,.94,.28,1);
      voiceUntil=now+1.5;
      break;
    case 'go':play('go',.163,0,1,0);break;
    case 'foot':
      if(now-stepped[side]<.103)return;
      stepped[side]=now;
      play('foot',random(.044,.075),0,random(.85,1.15));
      break;
    case 'charge':play('charge',.174,0,random(.96,1.055));break;
    case 'swing':
      play('swing',heavy?.228:.175,0,random(.93,1.09)*(heavy?.83:1));
      if(heavy||Math.random()<.24)speak('hup',side,.178,0);
      break;
    case 'hit':
      play('hit',heavy?.64:.473,0,random(.94,1.08));
      if(heavy||Math.random()<.29)speak('oh',side?0:1,.182,.067);
      break;
    case 'block':play('block',.354,0,random(.958,1.045));break;
    case 'dodge':play('dodge',.217,0,random(.89,1.08));break;
    case 'miss':play('miss',.113,0,random(.93,1.07));break;
    case 'land':play('land',.377,0,random(.9,1.08));break;
    case 'rise':
      play('rise',.125,0,random(.9,1.07));
      if(Math.random()<.54)speak('ready',side,.139,.029);
      break;
    case 'finish':play('finish',.275,.033,1,0);break;
    case 'win':
      play('win',.239,0,1,0);
      speak('yay',side,.241,.205);
      break;
   }
 }
 return {unlock,mute,pause,emit,reset}
}
