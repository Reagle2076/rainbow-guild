// 花语林，出发！ 48 bars in 6/8, dotted quarter = 96.
// Share the effects context, but keep the score outside the short-lived
// effects bus so that a battle reset cannot restart or truncate a phrase.
export function makeTitleMusic(){
  let target:AudioContext|undefined,score:AudioBuffer|undefined,loading=false;
  let position=0;
  let voice:{node:AudioBufferSourceNode;gain:GainNode;started:number;offset:number;ends:number}|undefined;

  function play(ctx:AudioContext,buffer:AudioBuffer){
    if(voice?.ends===Infinity)return;
    const now=ctx.currentTime;
    // The player can reverse a fade faster than the audio clock delivers
    // "ended". Disconnect the old voice before making a new one audible.
    let level=0;
    if(voice){
      level=voice.gain.gain.value;
      position=voice.offset+Math.max(0,Math.min(now,voice.ends)-voice.started);
      voice.node.disconnect();
      voice.gain.disconnect();
    }
    const node=ctx.createBufferSource(),gain=ctx.createGain();
    node.buffer=buffer;node.loop=true;
    node.loopEnd=buffer.duration;
    const offset=position%node.loopEnd;
    node.connect(gain).connect(ctx.destination);
    gain.gain.setValueAtTime(level,now);
    gain.gain.linearRampToValueAtTime(.16,now+.32);
    voice={node,gain,started:now,offset,ends:Infinity};
    node.onended=()=>{
      node.disconnect();gain.disconnect();
      if(voice?.node===node)voice=undefined
    };
    node.start(now,offset)
  }
  function stop(fast:boolean){
    if(!voice)return;
    const {node,gain,offset,started}=voice;
    const now=node.context.currentTime;
    const end=now+(fast?.035:.38);
    // Muting or hiding the tab can shorten an existing scene transition.
    if(voice.ends<=end)return;
    voice.ends=end;
    position=(offset+Math.max(0,end-started))%node.loopEnd;
    const volume=gain.gain.value;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(volume,now);
    gain.gain.linearRampToValueAtTime(0,end);
    node.stop(end+.005)
  }
  async function load(ctx:AudioContext){
    loading=true;
    try{
      const data=document.getElementById('titleTrack')?.textContent?.trim();
      if(!data)return;
      const raw=atob(data),bytes=new Uint8Array(raw.length);
      for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
      score=await ctx.decodeAudioData(bytes.buffer);
      // The player may already be recruiting by the time decoding finishes.
      if(target)play(target,score);
    }catch(error){
      console.warn('主菜单音乐无法播放',error)
    }finally{loading=false}
  }
  return (ctx:AudioContext|undefined,fast=false)=>{
    target=ctx;
    if(!ctx){stop(fast);return}
    if(score)play(ctx,score);
    else if(!loading)void load(ctx)
  }
}
