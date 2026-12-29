'use strict';
var _t=(key,params)=>globalThis.I18N.t(key,params);
SideGameHost.bindDifficulty(document.querySelector('#lab-difficulty'));
// Test lab controls use the same preference as mini-game effects, not the battle audio engine.
function bindLabSfx(){
 const on=document.querySelector('#sfx-on'), volume=document.querySelector('#sfx-volume');
 let prefs={on:true,volume:70};
 const read=()=>{try{const p=JSON.parse(localStorage.getItem('stg-sfx')||'{}');prefs={on:p?.on!==false,volume:Number.isFinite(p?.volume)?Math.max(0,Math.min(100,p.volume)):70};}catch{}};
 const refresh=()=>{read();on.checked=prefs.on;volume.value=String(prefs.volume);};
 const save=()=>{prefs={on:on.checked,volume:Number(volume.value)};try{localStorage.setItem('stg-sfx',JSON.stringify(prefs));}catch{}};
 on.addEventListener('change',save);volume.addEventListener('input',save);
 window.addEventListener('storage',e=>{if(e.key==='stg-sfx')refresh();});
 refresh();
}
bindLabSfx();
const pick=document.querySelector('#lab-pick'), start=document.querySelector('#lab-start');
const status=document.querySelector('#lab-status'), resume=document.querySelector('#lab-resume');
const content=new Map(), base=new URL('../',location.href), music=new Map();
CampaignMusic.root(new URL('music/',base).href);
CampaignMusic.watch(window);
document.body.dataset.phase='lab';
const cards=[], games=new Map();
let lastFocus=null;
let paused=false;
const host=SideGameHost.create({
 isAvailable:()=>true,isRunning:()=>!paused,
 statusText:()=>({paused,label:paused?_t('lab.host.statusText.1'):_t('lab.host.statusText.2')}),
 returnFocus:()=>resume.hidden?(lastFocus??start).focus():resume.focus()
});
const launch=document.querySelector('#karin-launch');
document.querySelector('main').append(launch);
const toURL=p=>new URL(p,base).href;
// Same theme stylesheet the battle would load for that scenario; only active while the game panel is open.
let theme=null;
let themeOf=new Map();
const panel=()=>document.querySelector('#karin-avg');
const applyTheme=()=>{const on=theme&&panel()&&!panel().hidden;if(on)document.body.dataset.campaignTheme=theme;else delete document.body.dataset.campaignTheme;};
new MutationObserver(applyTheme).observe(document.body,{subtree:true,attributes:true,attributeFilter:['hidden']});
const read=async p=>{const r=await fetch(toURL(p));if(!r.ok)throw new Error(String(r.status));return r.json();};
function normalize(s){
 return {...s,background:toURL(s.background),
  characters:Object.fromEntries(Object.entries(s.characters).map(([k,c])=>[k,{...c,image:toURL(c.image)}])),
  nodes:Object.fromEntries(Object.entries(s.nodes).map(([k,n])=>[k,n.background?{...n,background:toURL(n.background)}:n]))};
}
const overlay=async id=>I18N.lang===I18N.SOURCE||I18N.lang==='qps'?{}:read(`scenarios/${id?id+'/':''}i18n/${I18N.lang}.json`).then(o=>o.strings||{},()=>({}));
// Mini-games are listed in games.json: adding one there gives it a card here (see campaign/docs/SIDE_GAME_HOST.md).
const add=(tag,attrs)=>new Promise((done,fail)=>{const el=Object.assign(document.createElement(tag),attrs);el.onload=done;el.onerror=fail;document.head.append(el);});
async function loadGames(){
 const list=I18N.translate(await read('sidegames/games.json?v=pok-pass3'),await overlay(''));
 await Promise.all(list.map(async game=>{
  games.set(game.id,game);
  const card=document.createElement('button');card.type='button';card.className='lab-card';card.dataset.game=game.id;card.disabled=true;
  const img=Object.assign(document.createElement('img'),{src:`thumbs/${game.id}.webp${game.thumbnailVersion ? "?v="+encodeURIComponent(game.thumbnailVersion) : ""}`,alt:'',width:480,height:300});
  card.append(img,Object.assign(document.createElement('strong'),{textContent:game.name}),Object.assign(document.createElement('small'),{textContent:game.campaign}));
  card.onclick=()=>run(game.id,card);
  cards.push(card);document.querySelector('.lab-games').append(card);
  try{
   if(game.css)await add('link',{rel:'stylesheet',href:new URL(game.css,location.href).href});
   await add('script',{src:new URL(game.script,location.href).href});
   game.ready=!!window[game.global];
  }catch(_){game.ready=false;}
 }));
}
async function build(){
 await loadGames();
 let errors=0;
 const miniOnly=await read('sidegames/minigame-contexts.json?v=demo1').catch(()=>[]);
 for(const ctx of miniOnly){
  const href=CAMPAIGN_THEME_STYLES[ctx.theme];
  if(href)await add('link',{rel:'stylesheet',href:toURL(href)}).catch(()=>{});
  themeOf.set(ctx.id,ctx.theme);
  if(typeof music!=='undefined')music.set(ctx.id,ctx.music);
  const scene={lead:'karin',background:toURL(ctx.background),characters:{karin:{image:toURL(ctx.portrait)}}};
  for(const game of games.values())if(game.scenario===ctx.id&&game.ready&&!content.has(game.id))content.set(game.id,{scene,theme:ctx.id,game});
 }
 for(const card of cards)card.disabled=!content.has(card.dataset.game);
 if([...games.keys()].some(id=>!content.has(id)))errors++;
 if(!content.size)throw new Error('no scenes');
 // Preserve card focus and AVG selection; only a ready mini-game with play=1 auto-opens.
 const params=new URLSearchParams(location.search), value=params.get('game'), card=cards.find(c=>c.dataset.game===value);
 if(value&&content.has(value)&&!card)pick.value=value;
 pick.disabled=start.disabled=!pick.options.length;
 status.textContent=errors?_t('lab.build.textContent.1'):_t('lab.build.textContent.2');
 if(card&&!card.disabled&&params.get('play')==='1')run(value,card);
 else card?.focus();
}
function run(key,from){
 const choice=content.get(key);if(!choice)return;
 lastFocus=from;
 const {scene,chapter,next,theme:scenario,game}=choice;
 theme=themeOf.get(scenario)??null;
 paused=false;resume.hidden=true;
 document.body.dataset.uiStyle=scenario==='sudomer-1420'?'bohemian':scenario==='kawanakajima'?'ukiyo-e':scenario==='diaoyucheng-1259'?'song-ink':'sengoku';
 const meta={title:chapter?.title??game.title,portrait:scene.characters[scene.lead].image,background:scene.background};
 const shared={affinity:50,applied:new Set(),update:()=>{}};
 const entry=chapter?{title:chapter.title,delay:0,mount:(surface,api)=>BattleAvgMount(scene,chapter,next??null,shared,surface,api)}
   :{...window[game.global].entry({delay:0,background:meta.background,portrait:meta.portrait,isBattleRunning:()=>!paused}),kind:'mini'};
 host.configure(meta,[entry]);
 CampaignMusic.use(music.get(scenario));
 if(chapter&&scene.affection){
  const meter=document.createElement('meter'), label=document.createElement('span');
  meter.min=0;meter.max=100;meter.value=50;meter.setAttribute('aria-label',_t('lab.run.1'));
  label.className='karin-affection';label.append(_t('lab.run.2'),meter);host.header.append(label);
  shared.update=()=>{meter.value=shared.affinity;meter.setAttribute('aria-valuetext',shared.affinity+' / 100');};
 }
 const report=document.createElement('button');
 report.type='button';report.dataset.labReport='';report.textContent=_t('lab.run.textContent.1');
 report.onclick=()=>{if(paused)return;paused=true;resume.hidden=false;status.textContent=_t('lab.onclick.textContent.1');host.refresh();host.interrupt();};
 // Demo omits developer-only simulated battle-report control.
 status.textContent=_t('lab.run.textContent.2',{title:meta.title});
 launch.click();
 applyTheme();
}
document.querySelector('form').onsubmit=e=>{e.preventDefault();run(pick.value,start);};
resume.onclick=()=>{
 paused=false;resume.hidden=true;status.textContent=_t('lab.onclick.textContent.2');host.refresh();
 if(launch.getAttribute('aria-expanded')==='false')launch.click();
};
build().catch(()=>{status.textContent=_t('lab.textContent.1');});
