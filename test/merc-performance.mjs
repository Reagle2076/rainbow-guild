// Run real animation frames in an isolated Chromium window. Only the test
// bundle can supply a large budget and step the game on a fixed timeline.
import {build} from 'esbuild';
import {spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {resolve} from 'node:path';
import {once} from 'node:events';

const executable=[process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome','/usr/bin/chromium'
].find(p=>p&&existsSync(p));
if(!executable)throw Error('请设置 CHROME_PATH 指向本机的 Chrome 或 Edge。');

async function measure(game,opening){
  if(!game)throw Error(document.querySelector('#loading').textContent);
  const raf=window.requestAnimationFrame.bind(window);
  const tick=()=>new Promise(resolve=>raf(()=>resolve(performance.now())));
  // Let the startup UI render before taking over the battle clock.
  await tick();await tick();await tick();
  window.requestAnimationFrame=()=>0;
  const gl=document.querySelector('canvas').getContext('webgl2');
  const debug=gl.getExtension('WEBGL_debug_renderer_info');
  const gpu=debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):'Unknown';
  const lines=[],map={r:'ring',f:'fox',p:'panda',d:'duck',l:'deer',b:'rabbit',s:'stone',t:'turtle'};
  const one=v=>Math.round(v*10)/10;
  const mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
  // Test a cold duel and a four-actor skirmish before any crowd batches.
  // Repeat both after the stress cases to expose first-use stalls.
  const closeups=[[1,'f'],[2,'pd']];
  for(const [round,name] of [...closeups,[3,'tsr'],[4,'dfbl'],[4,'prlt'],[5,'frblt'],[5,'rdptsblf'+'tsbl'],[5,'rdptsblf'.repeat(2)+'rd'],...closeups]){
    game.shop({...opening(),round,gold:1000},[...name].map(x=>map[x]));
    // Give the hiring screen time to perform idle work, as in a real run.
    await new Promise(resolve=>setTimeout(resolve,620));
    const start=performance.now();
    game.battle();
    const setup=performance.now()-start;
    const intro=[],periods=[],calls=[],tris=[],cpu=[];
    let prev=await tick();
    const firstTickMs=one(prev-start);
    for(let i=0;i<180;i++){
      const before=performance.now();
      game.step(1+(i+1)*1000/30);
      const ms=performance.now()-before,stats=game.stats();
      const now=await tick();
      if(i>=60){
        periods.push(now-prev);cpu.push(ms);
        calls.push(stats.calls);tris.push(stats.triangles)
      }else intro.push(now-prev);
      prev=now
    }
    periods.sort((a,b)=>a-b);
    const {width,height}=game.stats();
    const error=gl.getError();
    if(!calls.every(n=>n>0)||gl.isContextLost()||error!==gl.NO_ERROR)
      throw Error('WebGL 渲染中断，错误码 '+error);
    lines.push({match:name.length+'v'+round+' '+name.slice(0,5),setupMs:one(setup),firstTickMs,
      introMax:one(Math.max(...intro)),introOver40: intro.filter(t=>t>40).length,pixels:width+'×'+height,fps:one(1000/mean(periods)),
      p95ms:one(periods[Math.floor(periods.length*.95)]),over25ms:periods.filter(t=>t>25).length,over50ms:periods.filter(t=>t>50).length,
      mainMs:one(mean(cpu)),calls:Math.round(mean(calls)),triangles:Math.round(mean(tris))})
  }
  return {gpu,size:innerWidth+'×'+innerHeight,lines}
}

const {outputFiles}=await build({
  stdin:{contents:`import {game} from './mercenary';import {opening} from './mercMarket';
   const send=o=>fetch('/report',{method:'POST',body:JSON.stringify(o)});
   (${measure})(game,opening).then(send).catch(e=>send({error:String(e)}))`,
   resolveDir:resolve('src'),loader:'ts'},
  bundle:true,write:false,platform:'browser',format:'iife',target:'es2020',minify:true
});
let template=await readFile('src/merc-page.html','utf8');
template=template.replace('<!--TITLE_TRACK-->',(await readFile('src/mercTitle.ogg')).toString('base64'));
for(const name of ['mercVistas','mercTitle','mercTitleTall','mercTitleDuck','mercTitleDuckTall']){
  template=template.replace('url('+name+'.webp)',
    'url(data:image/webp;base64,'+(await readFile('src/'+name+'.webp')).toString('base64')+')');
}
const page=template.replace('<!--BUNDLE-->',()=>'<img hidden src="/wait"><script>'+outputFiles[0].text+'</script>');
// The pending image keeps --dump-dom alive until the last real rAF. No
// virtual time, external resources or profile from the player's browser.
let pending,report;
const server=createServer((req,res)=>{
 if(req.url==='/')return res.writeHead(200,{'Content-Type':'text/html;charset=utf-8'}).end(page);
 if(req.url==='/wait'){pending=res;if(report)res.end();return}
 if(req.method!=='POST'||req.url!=='/report')return res.writeHead(404).end();
 let data='';
 req.on('data',part=>{if(data.length<16384)data+=part});
 req.on('end',()=>{report=data;res.end();pending?.end()})
});
server.listen(0,'127.0.0.1');
await once(server,'listening');
try{
  const proc=spawn(executable,['--headless=new','--no-default-browser-check','--no-first-run',
    '--disable-sync','--disable-extensions','--disable-background-networking',
    '--force-device-scale-factor=1','--window-size=1936,1006','--dump-dom',
    'http://127.0.0.1:'+server.address().port+'/'],
    {windowsHide:true,stdio:['ignore','ignore','pipe'],timeout:150000});
  let tail='';
  proc.stderr.on('data',chunk=>tail=(tail+chunk).slice(-800));
  const [code]=await once(proc,'close');
  if(code!==0||!report)throw Error('浏览器测试未完成。'+tail);
  const results=JSON.parse(report);
  if(results.error)throw Error(results.error);
  console.log(results.gpu,results.size);
  console.table(results.lines)
}finally{
  server.close();server.closeAllConnections()
}
