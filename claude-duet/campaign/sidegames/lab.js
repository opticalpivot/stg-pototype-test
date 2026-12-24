'use strict';
const pick=document.querySelector('#lab-pick'), start=document.querySelector('#lab-start');
const status=document.querySelector('#lab-status'), resume=document.querySelector('#lab-resume');
const content=new Map(), base=new URL('../',location.href);
const cards=[...document.querySelectorAll('.lab-card')];
let lastFocus=null;
let paused=false;
const host=SideGameHost.create({
 isAvailable:()=>true,isRunning:()=>!paused,
 statusText:()=>({paused,label:paused?'Ⅱ 模擬暫停':'▶ 測試中'}),
 returnFocus:()=>resume.hidden?(lastFocus??start).focus():resume.focus()
});
const launch=document.querySelector('#karin-launch');
document.querySelector('main').append(launch);
const toURL=p=>new URL(p,base).href;
const read=async p=>{const r=await fetch(toURL(p));if(!r.ok)throw new Error(String(r.status));return r.json();};
function normalize(s){
 return {...s,background:toURL(s.background),
  characters:Object.fromEntries(Object.entries(s.characters).map(([k,c])=>[k,{...c,image:toURL(c.image)}])),
  nodes:Object.fromEntries(Object.entries(s.nodes).map(([k,n])=>[k,n.background?{...n,background:toURL(n.background)}:n]))};
}
async function build(){
 const catalog=await read('scenarios/catalog.json?v=manz-gold1');
 const options=catalog.filter(item=>item.interludes);
 const batches=await Promise.allSettled(options.map(item=>read(item.interludes)));
 let errors=0;
 batches.forEach((b,i)=>{
  if(b.status==='rejected'){errors++;return;}
  const {id,title}=options[i], group=document.createElement('optgroup');group.label=title;
  for(const [key,s] of Object.entries(b.value.scenes)){
   const scene=normalize(s), chapters=scene.chapters??[{title:scene.title,start:scene.start}];
   if(id==='nagakute'&&!content.has('rice'))content.set('rice',{scene,theme:id});
   if(id==='kawanakajima'&&!content.has('mist'))content.set('mist',{scene,theme:id,mist:true});
   if(id==='sudomer-1420'&&!content.has('wagon'))content.set('wagon',{scene,theme:id,wagon:true});
   if(id==='bonampak'&&!content.has('pok'))content.set('pok',{scene,theme:id,pok:true});
   if(id==='hastings'&&!content.has('duel'))content.set('duel',{scene,theme:id,duel:true});
   if(id==='manzikert-1071'&&!content.has('gold'))content.set('gold',{scene,theme:id,gold:true});
   chapters.forEach((chapter,j)=>{
    const name=id+':'+key+':'+j;
    content.set(name,{scene,chapter,next:chapters[j+1]?.start,theme:id});
    group.append(new Option(chapter.title,name));
   });
  }
  if(group.children.length)pick.append(group);
 });
 for(const card of cards)card.disabled=!content.has(card.dataset.game);
 if(!content.size)throw new Error('no scenes');
 // ?game= keeps working: an AVG episode is preselected in the list, a mini-game card gets the focus.
 const value=new URLSearchParams(location.search).get('game'), card=cards.find(c=>c.dataset.game===value);
 if(value&&content.has(value)&&!card)pick.value=value;
 pick.disabled=start.disabled=!pick.options.length;
 status.textContent=errors?'部分劇本未能載入，可以先試其他內容。':'選一個小遊戲或一段 AVG。';
 card?.focus();
}
function run(key,from){
 const choice=content.get(key);if(!choice)return;
 lastFocus=from;
 const {scene,chapter,next,theme,wagon,mist,pok,duel,gold}=choice;
 paused=false;resume.hidden=true;
 if(theme==='manzikert-1071')document.body.dataset.campaignTheme=theme;else delete document.body.dataset.campaignTheme;
 document.body.dataset.uiStyle=theme==='sudomer-1420'?'bohemian':theme==='kawanakajima'?'ukiyo-e':'sengoku';
 const meta={title:chapter?.title??(gold?'金石回營路':duel?'山脊對練・騎士一騎戰':pok?'石環球戲・Pok-a-Tok':mist?'霧中一騎':wagon?'雙塘運補':'飯糰三路'),portrait:scene.characters[scene.lead].image,background:scene.background};
 const shared={affinity:50,applied:new Set(),update:()=>{}};
 const entry=chapter?{title:chapter.title,delay:0,mount:(surface,api)=>BattleAvgMount(scene,chapter,next??null,shared,surface,api)}
   :(gold?GoldenRoad:duel?KnightDuel:pok?PokATok:mist?MistArchery:wagon?SudomerWagon:RiceLanes).entry({delay:0,background:meta.background,portrait:meta.portrait,isBattleRunning:()=>!paused});
 host.configure(meta,[entry]);
 if(chapter&&scene.affection){
  const meter=document.createElement('meter'), label=document.createElement('span');
  meter.min=0;meter.max=100;meter.value=50;meter.setAttribute('aria-label','夏凜好感度');
  label.className='karin-affection';label.append('好感 ',meter);host.header.append(label);
  shared.update=()=>{meter.value=shared.affinity;meter.setAttribute('aria-valuetext',shared.affinity+' / 100');};
 }
 const report=document.createElement('button');
 report.type='button';report.dataset.labReport='';report.textContent='模擬軍報';
 report.onclick=()=>{if(paused)return;paused=true;resume.hidden=false;status.textContent='已模擬收到軍報，遊戲進度暫停。';host.refresh();host.interrupt();};
 host.header.append(report);
 status.textContent='目前測試：'+meta.title+'。可隨時收起，回到這裡切換或重玩。';
 launch.click();
};
document.querySelector('form').onsubmit=e=>{e.preventDefault();run(pick.value,start);};
for(const card of cards)card.onclick=()=>run(card.dataset.game,card);
resume.onclick=()=>{
 paused=false;resume.hidden=true;status.textContent='模擬暫停已解除。';host.refresh();
 if(launch.getAttribute('aria-expanded')==='false')launch.click();
};
build().catch(()=>{status.textContent='無法讀取劇本。請重整頁面，或返回戰役選單。';});
