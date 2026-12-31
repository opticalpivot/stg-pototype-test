'use strict';
const t=(key,p)=>I18N.t('story-flow.'+key,p);
const screen=document.querySelector('#screen'),topbar=document.querySelector('#top'),chapter=document.querySelector('#chapter'),back=document.querySelector('#back');
const DRAFT='stg-story-flow-draft-v1',STORIES='stg-story-flow-stories-v1';
const draft=false;
const SAVE='stg-story-flow-save-v1'+(draft?'-draft':'');
const STARTED='stg-story-flow-started-v1'+(draft?'-draft':'');
let flow,catalog,state,player,frame,receiver,epoch=0,pending=false;
const read=async url=>{const res=await fetch(url,{cache:'no-cache'});if(!res.ok)throw Error('HTTP '+res.status);return res.json()};
const get=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}};
const set=(key,value)=>localStorage.setItem(key,JSON.stringify(value));
const el=(tag,text,cls)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=text;if(cls)x.className=cls;return x};
function button(label,fn,primary=false){const b=el('button',label,primary?'primary':'');b.type='button';b.onclick=fn;return b}
function link(label,url,cls='action'){const a=el('a',label,cls);a.href=url;return a}
function clear(){epoch++;pending=false;if(receiver)window.removeEventListener('message',receiver);receiver=null;if(player){player.destroy();player=null}if(frame){frame.remove();frame=null}screen.replaceChildren()}
function menu(title,description='',eyebrow=t('prototype')){clear();topbar.hidden=true;const box=el('section',undefined,'menu');box.append(el('div',eyebrow,'eyebrow'),el('h1',title));if(description)box.append(el('p',description));screen.append(box);return box}
function actions(box){const d=el('div',undefined,'actions');box.append(d);return d}
function signature(){let h=2166136261;for(const c of JSON.stringify(flow)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return(h>>>0).toString(16)}
function saved(){const s=get(SAVE,null);return FlowModel.validSave(flow,s)&&s.signature===signature()?s:null}
function checkpoint(){set(SAVE,{...state,signature:signature(),savedAt:new Date().toISOString()})}
function hasStarted(){return get(STARTED,false)===true||!!saved()}
async function enterGame(){
 set(STARTED,true);
 if(menuTheme.id===WarTableTitle.firstId){clear();topbar.hidden=true;screen.append(el('p',t('loading')));menuTheme=await WarTableTitle.selectTheme(catalog,null)}
 render();
}
function fail(error){const box=menu(t('error'));box.append(el('pre',String(error.message||error),'error'));actions(box).append(button(t('menu'),mainMenu))}
function titleMotionDefault(){return true}
const titleMotion=()=>get('stg-title-prefs',{}).motion??titleMotionDefault();
// One composition is retained when navigating between title, settings and extras.
let menuTheme=WarTableTitle.defaultTheme;
function themedMenu(key,kind){clear();topbar.hidden=true;const view=WarTableTitle.subpage(t(key),titleMotion(),kind,menuTheme);screen.append(view.page);return view}
function mainMenu(){
 clear();topbar.hidden=true;document.title=t('titleName');
 StoryAudio.scene(menuTheme.id==='neutral'?'night':menuTheme.id.replace('-first',''));
 const s=saved(),title=WarTableTitle.create(t('titleName'),t('prototype'),titleMotion(),menuTheme);
 const a=title.controls;screen.append(title.page);
 a.append(button(t('new'),()=>{if(s)confirmOverwrite(title.stage);else askName()},true));
 const load=button(t('load'),async()=>{state=saved();if(state)try{await enterGame()}catch(e){fail(e)}});load.disabled=!s;
 a.append(load,button(t('settings'),settings),button(t('other'),other));
 if(s)title.footer.prepend(el('small',t('checkpoint',{title:FlowModel.node(flow,s.nodeId)?.title||s.nodeId})));
}
// Use a styled game confirmation; do not change the current save until askName commits a new game.
function confirmOverwrite(stage){
 const dialog=el('dialog',undefined,'title-overwrite');dialog.setAttribute('aria-labelledby','title-overwrite-heading');
 const heading=el('h2',t('overwriteTitle'));heading.id='title-overwrite-heading';
 const body=el('p',t('overwrite')),hint=el('p',t('overwriteHint'),'overwrite-hint');
 const row=el('div',undefined,'overwrite-actions');
 const keep=button(t('overwriteKeep'),()=>dialog.close());keep.autofocus=true;
 row.append(keep,button(t('overwriteStart'),()=>{dialog.close();askName()},true));
 dialog.append(heading,body,hint,row);stage.append(dialog);
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();keep.focus();
}
// Nothing is overwritten until the name is confirmed, so going back keeps the old save.
function askName(){
 const {box}=themedMenu('nameTitle','options'),input=el('input',undefined,'title-name');
 input.type='text';input.maxLength=FlowModel.NAME_MAX*2;input.placeholder=FlowModel.DEFAULT_NAME;input.value=get(FlowModel.NAME_KEY,'');input.autocomplete='off';input.setAttribute('aria-label',t('nameLabel'));
 const begin=async()=>{try{set(FlowModel.NAME_KEY,FlowModel.cleanName(input.value));state=FlowModel.initial(flow);checkpoint();await enterGame()}catch(e){fail(e)}};
 // Enter while an input method is still composing only accepts the candidate.
 input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&e.keyCode!==229){e.preventDefault();begin()}};
 box.append(el('p',t('nameHint',{name:FlowModel.DEFAULT_NAME})),input);
 const a=actions(box);a.classList.add('title-settings-actions');a.append(button(t('menu'),mainMenu),button(t('nameStart'),begin,true));
 input.focus();
}
function other(){const {box}=themedMenu('other','extras'),a=actions(box);a.classList.add('title-extra-actions');a.append(link(t('games'),'../sidegames/'),link(t('music'),'../music/'),link(t('sfx'),'../sfx/'));box.append(button(t('menu'),mainMenu))}
function settings(){
 const {box,stage}=themedMenu('settings','options'),form=el('div',undefined,'settings');box.append(form);
 function field(label,key,prop,def,kind,options){const row=el('label',label);let input;
  if(kind==='select'){input=el('select');for(const [v,name] of options)input.append(new Option(name,v))}
  else{input=el('input');input.type=kind;if(kind==='range'){input.min=0;input.max=100}}
  const read=()=>get(key,{});const value=read()[prop]??def;if(kind==='checkbox')input.checked=!!value;else input.value=String(value);
  input.onchange=()=>{let val=kind==='checkbox'?input.checked:kind==='range'||prop==='speed'?Number(input.value):input.value;set(key,{...read(),[prop]:val});StoryAudio.refresh();if(key==='stg-title-prefs')stage.dataset.motion=val?'on':'off'};
  row.append(input);form.append(row);
 }
 field(t('music'),'stg-music','on',true,'checkbox');
 field(t('musicVolume'),'stg-music','volume',70,'range');
 field(t('musicStyle'),'stg-music','style','sfc','select',[['sfc',t('sfc')],['soft',t('soft')]]);
 field(t('sfx'),'stg-sfx','on',true,'checkbox');field(t('sfxVolume'),'stg-sfx','volume',70,'range');
 field(t('titleMotion'),'stg-title-prefs','motion',titleMotionDefault(),'checkbox');
 field(t('textSpeed'),'dispatch-avg-prefs','speed',1,'select',[[0,t('slow')],[1,t('normal')],[2,t('fast')],[3,t('instant')]]);
 const battleRow=el('label',I18N.t('field.difficulty.label'));const battleSel=el('select');for(const v of ['easy','normal','hard'])battleSel.append(new Option(I18N.t('field.difficulty.'+v),v));
 battleSel.value=['easy','normal','hard'].includes(localStorage.getItem('stg-battle-difficulty'))?localStorage.getItem('stg-battle-difficulty'):'normal';battleSel.onchange=()=>localStorage.setItem('stg-battle-difficulty',battleSel.value);battleRow.append(battleSel);form.append(battleRow);
 const row=el('label',t('difficulty'));const sel=el('select');for(const [v,name] of [['easy',t('easy')],['normal',t('normal')],['hard',t('hard')]])sel.append(new Option(name,v));
 sel.value=localStorage.getItem('stg-minigame-difficulty')||'normal';sel.onchange=()=>localStorage.setItem('stg-minigame-difficulty',sel.value);row.append(sel);form.append(row);
 const a=actions(box);a.classList.add('title-settings-actions');a.append(button(t('menu'),mainMenu,true),button(t('reset'),reset));
}
async function reset(){
 if(!confirm(t('resetConfirm')))return;
 try{for(const key of Object.keys(localStorage))if(FlowModel.isProgressKey(key))localStorage.removeItem(key)}catch(e){fail(e);return}
 state=undefined;clear();screen.append(el('p',t('loading')));
 // Back to what a first visit sees.
 menuTheme=await WarTableTitle.selectTheme(catalog,null,undefined,undefined,true);mainMenu();
}
async function getStory(ref){
 const local=draft?get(STORIES,{})[ref]:null,data=structuredClone(local??await read(ref));
 if(AVG.validate(data).some(x=>x.level==='error')||Object.values(data.scenes||{}).some(s=>s.steps?.some(x=>x.t==='battle')))throw Error(t('invalidStory',{id:ref}));
 const origin=new URL('../../',location.href);for(const [k,url] of Object.entries(data.images||{})){
  if(typeof url!=='string')throw Error(t('invalidStory',{id:ref}));
  if(/^data:image\/(?:png|webp|jpeg);base64,/i.test(url))continue;
  const u=new URL(url,new URL(ref,location.href));if(u.origin!==origin.origin||!u.pathname.startsWith(origin.pathname))throw Error(t('invalidStory',{id:ref}));data.images[k]=u.href;
 }
 return FlowModel.applyName(I18N.translate(data,{}),get(FlowModel.NAME_KEY,''));
}
function finish(id,result,currentEpoch){
 if(currentEpoch!==epoch||pending)return;
 pending=true;try{state=FlowModel.advance(flow,state,id,result);checkpoint();render()}catch(e){fail(e)}
}
async function render(){
 const n=FlowModel.node(flow,state.nodeId);if(!n){fail(Error(t('invalidFlow')));return}
 if(n.type==='end'){StoryAudio.scene('morning');const box=menu(n.title||t('end'),t('completed'));for(const item of flow.nodes.filter(x=>x.type==='campaign')){const r=state.results[item.id];if(r)box.append(el('p',item.title+' · '+t(r.outcome)))}actions(box).append(button(t('menu'),mainMenu,true));return}
 clear();const currentEpoch=epoch;topbar.hidden=false;chapter.textContent=n.title||n.id;back.textContent=t('menu');back.onclick=()=>{if(confirm(t('leave')))mainMenu()};
 screen.append(el('p',t('loading')));
 try{
  if(n.type==='avg'){
   const story=await getStory(n.story);if(currentEpoch!==epoch)return;
   player=AVG.mount(screen,story,{integrated:true,flags:state.flags,onView:view=>StoryAudio.background(view.bg),onEnd:(event,core)=>queueMicrotask(()=>finish(n.id,{flags:core.flags},currentEpoch))});
  }else if(n.type==='campaign'){
   StoryAudio.scene(null);   // the battle brings its own music and sounds
   const token=crypto.randomUUID?crypto.randomUUID():String(Date.now())+'-'+currentEpoch;
   frame=document.createElement('iframe');frame.title=n.title||n.campaignId;frame.allow='autoplay; fullscreen';const target=frame;
   receiver=e=>{
    if(e.origin!==location.origin||e.source!==target.contentWindow||currentEpoch!==epoch||e.data?.token!==token||e.data?.campaignId!==n.campaignId)return;
    if(e.data.type==='dispatch-story-flow-complete')finish(n.id,e.data.result,currentEpoch);
    else if(e.data.type==='dispatch-story-flow-error')fail(Error(e.data.message||t('error')));
   };window.addEventListener('message',receiver);
   frame.src='../play.html?storyFlow=1&campaign='+encodeURIComponent(n.campaignId)+'&token='+encodeURIComponent(token)+'&lang='+encodeURIComponent(I18N.lang)+(draft?'&text=local':'')+'&v=demo-release4';screen.replaceChildren(frame);
  }
 }catch(e){if(currentEpoch===epoch)fail(e)}
}
(async()=>{try{
 [flow,catalog]=await Promise.all([draft?Promise.resolve(get(DRAFT,null)).then(f=>f||read('flow.json')):read('flow.json'),read('../scenarios/catalog.json')]);
 const errors=FlowModel.validate(flow,catalog);if(errors.length)throw Error(errors.join('\n'));
 // Preflight all stories before starting, even alternate branches.
 const [,composition]=await Promise.all([Promise.all([...new Set(flow.nodes.filter(n=>n.type==='avg').map(n=>n.story))].map(getStory)),WarTableTitle.selectTheme(catalog,new URLSearchParams(location.search).get('titleTheme'),undefined,undefined,!hasStarted())]);
 menuTheme=composition;if(hasStarted())set(STARTED,true);
 document.title=flow.title;mainMenu();
}catch(e){fail(e)}})();
