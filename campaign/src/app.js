'use strict';
var _t=(key,params)=>globalThis.I18N.t(key,params);
const $=s=>document.querySelector(s);
let campaign,avgPlayer=null,gameFrame=null,lastResult=null,epoch=0,readyTimer=null,reviewCleanup=null;
// Legacy replay remains available internally for regression tests and error recovery.
const reviewEnabled=true;
const flowParams=new URLSearchParams(location.search);
const flowId=window.parent!==window&&flowParams.get('storyFlow')==='1'?flowParams.get('campaign'):null;
const flowToken=flowId?flowParams.get('token'):null;
let flowCompleteSent=false;
function sendFlow(type,data={}){
 if(flowId&&flowToken)window.parent.postMessage({type,campaignId:flowId,token:flowToken,...data},location.origin);
}
function validateBundle(config){
 const errors=CampaignModel.validate(config);
 if(errors.length)return errors;
 for(const [id,story] of Object.entries(config.stories)){
  try{for(const e of AVG.validate(story).filter(e=>e.level==='error'))errors.push(id+'：'+e.msg);
   for(const scene of Object.values(story.scenes||{}))for(const step of scene.steps||[])if(step.t==='battle')errors.push(_t('campaign.validateBundle.1',{id}));
  }catch(e){errors.push(id+'：'+e.message);}
 }
 return errors;
}
function showError(message){$('#error').textContent=message;$('#error').hidden=false;$('#dismiss-error').hidden=false;}
function cleanup(){if(reviewCleanup){reviewCleanup();reviewCleanup=null;}clearTimeout(readyTimer);if(avgPlayer){avgPlayer.destroy();avgPlayer=null;}if(gameFrame){gameFrame.remove();gameFrame=null;}$('#content').replaceChildren();$('#skip').hidden=true;$('#replay-dialog').close();}
// The protagonist in scenario prologues carries the name chosen in the main story.
function nameHero(config){
 let name='';try{name=JSON.parse(localStorage.getItem('stg-player-name-v1'))||''}catch{}
 if(typeof name!=='string'||!name.trim())return;
 for(const story of Object.values(config.stories||{}))if(story.characters?.lecturePlayer)story.characters.lecturePlayer.name=name.trim().slice(0,16);
}
function openCampaign(config,strings={}){const errors=validateBundle(config);if(errors.length){showError(errors.join('\n'));sendFlow('dispatch-story-flow-error',{message:errors.join('\n')});return false;}cleanup();epoch++;campaign=new CampaignModel.Campaign(config);config=campaign.config=I18N.translate(campaign.config,strings);nameHero(config);if(config.theme)document.body.dataset.campaignTheme=config.theme;else delete document.body.dataset.campaignTheme;$('#error').hidden=true;$('#dismiss-error').hidden=true;$('#title').textContent=campaign.config.title;document.title=campaign.config.title;lastResult=null;renderStage();return true;}
function renderStage(){
 cleanup();const stage=campaign.stage,currentEpoch=++epoch;
 applyCampaignCursor(document,campaignCursorId(campaign.config,stage));$('#stage-name').textContent=stage.id;
 $('#skip').hidden=true;$('#replay-dialog').close();
 if(stage.type==='story'){
  $('#phase').textContent=_t('campaign.renderStage.textContent.1');document.body.dataset.phase='story';
  avgPlayer=AVG.mount($('#content'),campaign.config.stories[stage.story],{integrated:true,flags:campaign.flags,saveKey:'campaign-story-'+stage.id,
   onEnd:(event,core)=>queueMicrotask(()=>{if(currentEpoch!==epoch)return;campaign.completeStory(core.flags);renderStage();})});
 }else if(stage.type==='battle'){
  document.body.dataset.phase='battle';$('#phase').textContent=_t('campaign.renderStage.textContent.2');
  const map=campaign.battlefield();
  lastResult=null;
  const frame=document.createElement('iframe');
  gameFrame=frame;
  frame.id='battle-frame';
  frame.title=_t('campaign.renderStage.1',{name:map.name});
  frame.style.visibility='hidden';
  frame.src='../battle/index.html?v=responsive-table4';
  const loading=document.createElement('div');
  loading.className='finish';
  loading.setAttribute('role','status');
  loading.style.cssText='position:absolute;inset:0;background:#252822;color:#eee3cf';
  loading.textContent=_t('campaign.renderStage.textContent.3');
  let timedOut=false;
  const fail=message=>{loading.textContent=message;const back=document.createElement('button');back.textContent=_t('campaign.fail.textContent.1');back.onclick=()=>showScenarios();loading.append(back);showError(message);sendFlow('dispatch-story-flow-error',{message});};
  const timeout=()=>{if(currentEpoch===epoch){timedOut=true;fail(_t('campaign.renderStage.timeout.1'));}};
  readyTimer=setTimeout(timeout,30000);
  frame.addEventListener('load',async()=>{
   if(currentEpoch!==epoch||timedOut)return;
   try {
    const battle=frame.contentWindow;
    const tabletopTheme=CAMPAIGN_TABLE_ART[stage.battlefield];
    if(tabletopTheme)battle.document.body.dataset.tableTheme=tabletopTheme;
    applyCampaignCursor(battle.document,campaignCursorId(campaign.config,stage),true);
    const themeStyle=CAMPAIGN_THEME_STYLES[campaign.config.theme];
    if(themeStyle){
     const style=battle.document.createElement('link');
     style.rel='stylesheet';
     style.href=new URL(themeStyle,location.href).href;
     battle.document.body.dataset.campaignTheme=campaign.config.theme;
     battle.document.head.append(style);
    }
    battle.addEventListener('dispatch-battle-finished',({detail})=>{
     if(currentEpoch!==epoch||lastResult)return;
     lastResult=detail;
     $('#phase').textContent=_t('campaign.renderStage.textContent.4');
     document.body.dataset.phase='battle-ended';
     $('#replay-result').textContent=detail.message;
     $('#start-review').hidden=false;$('#start-replay').hidden=true;
     $('#replay-dialog').showModal();
    });
    CampaignMusic.watch(battle);
    CampaignSfx.watch(battle);
    battle.addEventListener('dispatch-battle-replay-complete',()=>{if(currentEpoch===epoch)continueStory();});
    const fieldOptions={...stage.fieldOptions,reviewCapture:reviewEnabled,sideGame:stage.battlefield==='sudomer'?'wagon':stage.battlefield==='hachimanbara'?'mist':stage.battlefield==='clearing'?'pok':stage.battlefield==='ridge'?'duel':stage.battlefield==='return-road'&&campaign.config.theme==='manzikert-1071'?'gold':stage.battlefield==='mountain-gate'&&campaign.config.theme==='diaoyucheng-1259'?'herb':undefined};
    const scene=campaign.config.interludes?.scenes[stage.id];
    if(scene){
     const url=p=>new URL(p,location.href).href;
     fieldOptions.interlude={...scene,background:url(scene.background),
      characters:Object.fromEntries(Object.entries(scene.characters).map(([id,c])=>[id,{...c,image:url(c.image)}])),
      nodes:Object.fromEntries(Object.entries(scene.nodes).map(([id,n])=>[id,n.background?{...n,background:url(n.background)}:n]))};
    }
    for(const key of ['portrait','mapArt','mapSprites','moveHand','battleIcons','pieces'])if(fieldOptions[key])fieldOptions[key]=new URL(fieldOptions[key],location.href).href;
    if(fieldOptions.depthArt){const u=p=>new URL(p,location.href).href;fieldOptions.depthArt={gloss:fieldOptions.depthArt.gloss,ground:u(fieldOptions.depthArt.ground),height:fieldOptions.depthArt.height?u(fieldOptions.depthArt.height):undefined,material:fieldOptions.depthArt.material?u(fieldOptions.depthArt.material):undefined,layers:fieldOptions.depthArt.layers.map(l=>({...l,src:u(l.src),material:l.material?u(l.material):undefined}))};}
    await battle.DispatchBattle.start(map,fieldOptions);
    if(currentEpoch!==epoch||timedOut)return;
    clearTimeout(readyTimer);
    loading.remove();
    frame.style.visibility='';
    $('#phase').textContent=_t('campaign.renderStage.textContent.5');
   }catch(error){if(currentEpoch!==epoch||timedOut)return;clearTimeout(readyTimer);fail(_t('campaign.renderStage.2',{message:error.message}));}
  },{once:true});
  $('#content').append(frame,loading);

 }else{
  campaign.finished=true;
  if(flowId&&flowToken&&!flowCompleteSent){
   flowCompleteSent=true;
   const result=Object.values(campaign.results).at(-1);
   sendFlow('dispatch-story-flow-complete',{result:result?{outcome:result.outcome,message:result.message}:null});
   return;
  }
  document.body.dataset.phase='end';$('#phase').textContent=_t('campaign.renderStage.textContent.6');
  const box=document.createElement('section');box.className='finish';const heading=document.createElement('h1');heading.textContent=stage.text||_t('campaign.renderStage.textContent.7');
  const text=document.createElement('p');text.textContent=_t('campaign.renderStage.textContent.8');
  const button=document.createElement('button');button.textContent=_t('campaign.renderStage.textContent.9');button.onclick=()=>openCampaign(campaign.config);
  const menu=document.createElement('button');menu.textContent=_t('campaign.renderStage.textContent.10');menu.onclick=()=>showScenarios();box.append(heading,text,button,menu);$('#content').append(box);
 }
}
$('#replay-dialog').addEventListener('cancel',e=>e.preventDefault());
$('#start-replay').onclick=()=>{
 if(!gameFrame||!lastResult)return;
 gameFrame.contentWindow.DispatchBattle.startReplay();
 $('#replay-dialog').close();
 $('#phase').textContent=_t('campaign.onclick.textContent.1');
 document.body.dataset.phase='replay';
 $('#skip').hidden=false;
};
$('#start-review').onclick=()=>{
 if(!gameFrame||!lastResult)return;
 let fixture;
 try{fixture=gameFrame.contentWindow.DispatchReview?.exportFixture();}catch(error){console.warn(_t('campaign.onclick.1'),error);}
 if(!fixture){$('#start-replay').click();return;}
 fixture.reviewPack=campaign.config.reviewPack||null;
 const currentEpoch=epoch,frame=document.createElement('iframe');frame.id='review-frame';frame.title=_t('campaign.onclick.2');frame.src='review/index.html?live=1&v=table37';
 const origin=location.origin;
 let timeout;
 const fallback=()=>{if(currentEpoch!==epoch)return;if(reviewCleanup){reviewCleanup();reviewCleanup=null;}frame.remove();gameFrame.hidden=false;$('#start-replay').click();};
 const receive=e=>{
  if(e.origin!==origin||e.source!==frame.contentWindow||currentEpoch!==epoch)return;
  if(e.data?.type==='dispatch-review-ready'){
   applyCampaignCursor(frame.contentDocument,campaignCursorId(campaign.config,campaign.stage),true);
   frame.contentWindow.postMessage({type:'dispatch-review-data',fixture},origin);
  }
  else if(e.data?.type==='dispatch-review-loaded')clearTimeout(timeout);
  else if(e.data?.type==='dispatch-review-failed')fallback();
  else if(e.data?.type==='dispatch-review-complete')continueStory();
 };
 window.addEventListener('message',receive);
 timeout=setTimeout(fallback,30000);
 reviewCleanup=()=>{clearTimeout(timeout);window.removeEventListener('message',receive);};
 gameFrame.hidden=true;$('#content').append(frame);
 $('#replay-dialog').close();$('#phase').textContent=_t('campaign.onclick.textContent.2');document.body.dataset.phase='replay';$('#skip').hidden=false;
};
function continueStory(){
 if(!lastResult||document.body.dataset.phase!=='replay')return;
 campaign.completeBattle(lastResult);
 renderStage();
}
$('#skip').onclick=continueStory;
$('#dismiss-error').onclick=()=>{$('#error').hidden=true;$('#dismiss-error').hidden=true;};
window.CampaignApp={openCampaign,validateBundle,get state(){return campaign;},get player(){return avgPlayer;}};
async function readJSON(url) {
 const response=await fetch(url);
 if(!response.ok)throw Error(url+'：HTTP '+response.status);
 return response.json();
}

let catalog;
function showScenarios(){
 if(flowId&&flowToken){sendFlow('dispatch-story-flow-error',{message:_t('campaign.renderStage.textContent.8')});return;}
 location.replace('story-flow/');
}

// Translation overlay for a scenario; a language without one simply shows the Chinese source.
async function readOverlay(id){
 if(I18N.lang===I18N.SOURCE||I18N.lang==='qps')return {};
 try{return (await readJSON(`scenarios/${id?id+'/':''}i18n/${I18N.lang}.json`)).strings||{};}
 catch(error){console.warn('No translation overlay',id,I18N.lang,error.message);return {};}
}

async function loadScenario(item,list,menuEpoch,selected) {
 const cards=list.querySelectorAll('button');
 cards.forEach(card=>{card.disabled=true;});
 $('#phase').textContent=_t('campaign.loadScenario.textContent.1');
 try {
  let [config,maps,interludes,reviewPack]=await Promise.all([
   readJSON(item.config),
   Promise.all(Object.entries(item.battlefields).map(async ([id,url])=>[id,await readJSON(url)])),
   item.interludes ? readJSON(item.interludes) : undefined,
   item.review ? readJSON(item.review).catch(error=>{console.warn(_t('campaign.loadScenario.configmapsinterludesreviewPack.1'),error);return null;}) : null
  ]);
  if(menuEpoch!==epoch)return;
  if(new URLSearchParams(location.search).get('text')==='local'){   // 文本編輯器的本機草稿（editors/text）
   try{
    const draft=JSON.parse(localStorage.getItem('stg-text-draft:'+item.id)||'null');
    if(draft?.config){
     config=draft.config;if(draft.interludes)interludes=draft.interludes;
     for(const stage of config.stages||[]){const talk=stage.fieldOptions?.talk;if(talk)for(const k of Object.keys(talk))if(Array.isArray(talk[k]))talk[k]=talk[k].filter(l=>typeof l==='string'&&l.trim());}   // 舊草稿可能含空句
     const badge=document.createElement('div');badge.textContent=_t('campaign.loadScenario.textContent.2',{value:(draft.savedAt||'')});
     badge.style.cssText='position:fixed;right:8px;bottom:8px;z-index:50;background:#8b352c;color:#fff;padding:4px 10px;border-radius:6px;font-size:12px';
     badge.id='text-draft-badge';document.getElementById('text-draft-badge')?.remove();document.body.append(badge);
    }
   }catch(error){console.warn(_t('campaign.loadScenario.1'),error);}
  }
  config.battlefields={...config.battlefields,...Object.fromEntries(maps)};
  if(interludes!==undefined)config.interludes=interludes;
  config.reviewPack=reviewPack;
  CampaignMusic.use(item.music);CampaignSfx.use(item.music);
  const strings=await readOverlay(item.id);
  if(menuEpoch!==epoch)return;
  openCampaign(config,strings);
 }catch(error){if(menuEpoch===epoch){showError(_t('campaign.loadScenario.2',{message:error.message}));sendFlow('dispatch-story-flow-error',{message:error.message});}}
 finally{
  if(menuEpoch===epoch){
   $('#phase').textContent=_t('campaign.loadScenario.textContent.3');
   cards.forEach(card=>{card.disabled=false;});
   selected.focus();
  }
 }
}

async function startFlowCampaign(){
 const menuEpoch=++epoch;
 try{
  catalog=await readJSON('scenarios/catalog.json?v=names1');
  const item=catalog.find(x=>x.id===flowId);
  if(!item)throw Error(_t('story-flow.invalidCampaign',{id:flowId}));
  if(menuEpoch!==epoch)return;
  await loadScenario(item,document.createElement('div'),menuEpoch,document.createElement('button'));
 }catch(error){showError(error.message);sendFlow('dispatch-story-flow-error',{message:error.message});}
}
if(flowId&&flowToken)startFlowCampaign();else location.replace('story-flow/'+location.search);
