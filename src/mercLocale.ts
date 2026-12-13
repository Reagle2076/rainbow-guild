import {roster as zhRoster, roleMap} from './mercTypes';
import {stages as zhStages} from './mercMarket';
import {enRoster, enStages} from './mercEnglish';

// The page head resolves this once so the loading screen and game always agree.
const key=document.documentElement.dataset.languageKey!;
const translatedStages=zhStages.map((stage,i)=>({...stage,...enStages[i]}));
export let english=document.documentElement.lang==='en';
export let roster:typeof enRoster=english?enRoster:zhRoster;
export let stages=english?translatedStages:zhStages;
export let names=roleMap(r=>roster[r].name);
export const tr=(zh:string,en:string)=>english?en:zh;
export const stageName=(n:number)=>english?'Stage '+n:'第 '+n+' 关';
export const stageCount=(n:number)=>english?n+(n===1?' stage':' stages'):n+' 关';

// The Chinese copy stays in the HTML. Collect its originals once, before
// any of the menus are populated. Dynamic content uses the live exports above.
const renderers:(()=>void)[]=[];
for(const [data,attribute] of [['data-en',''],['data-en-label','aria-label'],['data-en-title','title']]){
  for(const node of document.querySelectorAll('['+data+']')){
    const zh=(attribute?node.getAttribute(data.replace('data-en','data-zh'))??node.getAttribute(attribute):node.textContent)??'';
    const en=node.getAttribute(data)!;
    renderers.push(()=>{
      if(attribute)node.setAttribute(attribute,tr(zh,en));
      else node.textContent=tr(zh,en)
    })
  }
}
function render(){
  document.documentElement.lang=tr('zh-CN','en');
  document.title=tr('彩虹团 · Rainbow Guild','Rainbow Guild');
  for(const update of renderers)update();
  document.querySelector<HTMLElement>('#language span')!.lang=tr('en','zh-CN')
}
export function switchLanguage(){
  english=!english;
  roster=english?enRoster:zhRoster;
  names=roleMap(r=>roster[r].name);
  stages=english?translatedStages:zhStages;
  render();
  try{localStorage.setItem(key,document.documentElement.lang)}catch{/* keep the choice for this tab */}
}
render();
