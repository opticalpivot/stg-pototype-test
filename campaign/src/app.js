'use strict';
const $=s=>document.querySelector(s);
let campaign,avgPlayer=null,gameFrame=null,lastResult=null,epoch=0,readyTimer=null,reviewCleanup=null;
// Legacy replay remains available internally for regression tests and error recovery.
const reviewEnabled=true;
function validateBundle(config){
 const errors=CampaignModel.validate(config);
 if(errors.length)return errors;
 for(const [id,story] of Object.entries(config.stories)){
  try{for(const e of AVG.validate(story).filter(e=>e.level==='error'))errors.push(id+'：'+e.msg);
   for(const scene of Object.values(story.scenes||{}))for(const step of scene.steps||[])if(step.t==='battle')errors.push(id+'：請以流程 battle 章節銜接遊戲，不在故事中放 battle 步驟');
  }catch(e){errors.push(id+'：'+e.message);}
 }
 return errors;
}
function showError(message){$('#error').textContent=message;$('#error').hidden=false;$('#dismiss-error').hidden=false;}
function cleanup(){if(reviewCleanup){reviewCleanup();reviewCleanup=null;}clearTimeout(readyTimer);if(avgPlayer){avgPlayer.destroy();avgPlayer=null;}if(gameFrame){gameFrame.remove();gameFrame=null;}$('#content').replaceChildren();$('#skip').hidden=true;$('#replay-dialog').close();}
function openCampaign(config){const errors=validateBundle(config);if(errors.length){showError(errors.join('\n'));return false;}cleanup();epoch++;campaign=new CampaignModel.Campaign(config);if(config.theme)document.body.dataset.campaignTheme=config.theme;else delete document.body.dataset.campaignTheme;$('#error').hidden=true;$('#dismiss-error').hidden=true;$('#title').textContent=campaign.config.title;document.title=campaign.config.title;lastResult=null;renderStage();return true;}
function renderStage(){
 cleanup();const stage=campaign.stage,currentEpoch=++epoch;$('#stage-name').textContent=stage.id;
 $('#skip').hidden=true;$('#replay-dialog').close();
 if(stage.type==='story'){
  $('#phase').textContent='劇情';document.body.dataset.phase='story';
  avgPlayer=AVG.mount($('#content'),campaign.config.stories[stage.story],{integrated:true,flags:campaign.flags,saveKey:'campaign-story-'+stage.id,
   onEnd:(event,core)=>queueMicrotask(()=>{if(currentEpoch!==epoch)return;campaign.completeStory(core.flags);renderStage();})});
 }else if(stage.type==='battle'){
  document.body.dataset.phase='battle';$('#phase').textContent='戰場準備中';
  const map=campaign.battlefield();
  lastResult=null;
  const frame=document.createElement('iframe');
  gameFrame=frame;
  frame.id='battle-frame';
  frame.title='戰場：'+map.name;
  frame.style.visibility='hidden';
  frame.src='../battle/index.html?v=duel-sfx-gain1';
  const loading=document.createElement('div');
  loading.className='finish';
  loading.setAttribute('role','status');
  loading.style.cssText='position:absolute;inset:0;background:#252822;color:#eee3cf';
  loading.textContent='正在準備戰場地圖…';
  let timedOut=false;
  const fail=message=>{loading.textContent=message;const back=document.createElement('button');back.textContent='回劇本選單';back.onclick=()=>showScenarios();loading.append(back);showError(message);};
  const timeout=()=>{if(currentEpoch===epoch){timedOut=true;fail('戰場載入逾時，請重新開始。');}};
  readyTimer=setTimeout(timeout,30000);
  frame.addEventListener('load',async()=>{
   if(currentEpoch!==epoch||timedOut)return;
   try {
    const battle=frame.contentWindow;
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
     $('#phase').textContent='戰鬥結束';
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
    $('#phase').textContent='戰鬥';
   }catch(error){if(currentEpoch!==epoch||timedOut)return;clearTimeout(readyTimer);fail('戰場載入失敗：'+error.message);}
  },{once:true});
  $('#content').append(frame,loading);

 }else{
  campaign.finished=true;document.body.dataset.phase='end';$('#phase').textContent='流程完成';
  const box=document.createElement('section');box.className='finish';const heading=document.createElement('h1');heading.textContent=stage.text||'故事告一段落';
  const text=document.createElement('p');text.textContent='你已完成這段故事、會戰與戰場重現。';
  const button=document.createElement('button');button.textContent='重新體驗';button.onclick=()=>openCampaign(campaign.config);
  const menu=document.createElement('button');menu.textContent='回劇本選單';menu.onclick=()=>showScenarios();box.append(heading,text,button,menu);$('#content').append(box);
 }
}
$('#replay-dialog').addEventListener('cancel',e=>e.preventDefault());
$('#start-replay').onclick=()=>{
 if(!gameFrame||!lastResult)return;
 gameFrame.contentWindow.DispatchBattle.startReplay();
 $('#replay-dialog').close();
 $('#phase').textContent='戰場重現（舊）';
 document.body.dataset.phase='replay';
 $('#skip').hidden=false;
};
$('#start-review').onclick=()=>{
 if(!gameFrame||!lastResult)return;
 let fixture;
 try{fixture=gameFrame.contentWindow.DispatchReview?.exportFixture();}catch(error){console.warn('回顧紀錄無法匯出',error);}
 if(!fixture){$('#start-replay').click();return;}
 fixture.reviewPack=campaign.config.reviewPack||null;
 const currentEpoch=epoch,frame=document.createElement('iframe');frame.id='review-frame';frame.title='戰場重現';frame.src='review/index.html?live=1&v=hold2-public5';
 const origin=location.origin;
 let timeout;
 const fallback=()=>{if(currentEpoch!==epoch)return;if(reviewCleanup){reviewCleanup();reviewCleanup=null;}frame.remove();gameFrame.hidden=false;$('#start-replay').click();};
 const receive=e=>{
  if(e.origin!==origin||e.source!==frame.contentWindow||currentEpoch!==epoch)return;
  if(e.data?.type==='dispatch-review-ready')frame.contentWindow.postMessage({type:'dispatch-review-data',fixture},origin);
  else if(e.data?.type==='dispatch-review-loaded')clearTimeout(timeout);
  else if(e.data?.type==='dispatch-review-failed')fallback();
  else if(e.data?.type==='dispatch-review-complete')continueStory();
 };
 window.addEventListener('message',receive);
 timeout=setTimeout(fallback,30000);
 reviewCleanup=()=>{clearTimeout(timeout);window.removeEventListener('message',receive);};
 gameFrame.hidden=true;$('#content').append(frame);
 $('#replay-dialog').close();$('#phase').textContent='戰場重現';document.body.dataset.phase='replay';$('#skip').hidden=false;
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
async function showScenarios() {
 cleanup();
 CampaignMusic.use(null);CampaignSfx.use(null);
 campaign=null;
 delete document.body.dataset.campaignTheme;
 const menuEpoch=++epoch;
 document.body.dataset.phase='select';
 document.title='戰役試玩';
 $('#title').textContent='戰役試玩';
 $('#phase').textContent='選擇劇本';
 $('#stage-name').textContent='';
 $('#error').hidden=true;
 $('#dismiss-error').hidden=true;

 const menu=document.createElement('section');
 menu.className='scenario-menu';
 const heading=document.createElement('h1');
 heading.tabIndex=-1;
 heading.textContent='選擇戰役劇本';
 const previewLabel=document.createElement('span');
 previewLabel.className='scenario-preview-label';
 previewLabel.textContent='（功能開發測試用）';
 heading.append(' ',previewLabel);
 const list=document.createElement('div');
 list.className='scenario-list';
 const lab=document.createElement('a');
 lab.href='sidegames/?v=lab-audio2-public5';lab.className='scenario-lab-link';lab.textContent='小遊戲測試台（戰中小遊戲／AVG）';
 const music=document.createElement('a');
 music.href='music/';music.className='scenario-lab-link';music.textContent='配樂試聽';
 const sfx=document.createElement('a');
 sfx.href='sfx/';sfx.className='scenario-lab-link';sfx.textContent='音效試聽';
 menu.append(heading,lab,' ',music,' ',sfx);menu.append(list);
 $('#content').append(menu);
 heading.focus();
 try {
  catalog??=await readJSON('scenarios/catalog.json?v=mapthumb1-public5');
  if(menuEpoch!==epoch)return;
  for(const item of catalog){
   const card=document.createElement('button');
   card.className='scenario-card';
   card.type='button';
   if(item.thumbnail){
    const image=document.createElement('img');
    image.className='scenario-thumb';image.alt='';image.loading='lazy';image.decoding='async';
    image.addEventListener('error',()=>image.remove(),{once:true});
    image.src=item.thumbnail;
    card.append(image);
   }
   for(const [tag,value] of [['strong',item.title],['small',item.subtitle],['span',item.summary]]){
    const text=document.createElement(tag);
    text.textContent=value;
    card.append(text);
   }
   card.onclick=()=>loadScenario(item,list,menuEpoch,card);
   list.append(card);
  }
 }catch(error){if(menuEpoch===epoch)showError('劇本目錄載入失敗：'+error.message);}
}

async function loadScenario(item,list,menuEpoch,selected) {
 const cards=list.querySelectorAll('button');
 cards.forEach(card=>{card.disabled=true;});
 $('#phase').textContent='讀取劇本';
 try {
  let [config,maps,interludes,reviewPack]=await Promise.all([
   readJSON(item.config+(item.config.includes('?')?'&':'?')+'v=karinhand1'),
   Promise.all(Object.entries(item.battlefields).map(async ([id,url])=>[id,await readJSON(url)])),
   item.interludes ? readJSON(item.interludes) : undefined,
   item.review ? readJSON(item.review).catch(error=>{console.warn('專屬回顧對話讀取失敗',error);return null;}) : null
  ]);
  if(menuEpoch!==epoch)return;
  if(new URLSearchParams(location.search).get('text')==='local'){   // 文本編輯器的本機草稿（editors/text）
   try{
    const draft=JSON.parse(localStorage.getItem('stg-text-draft:'+item.id)||'null');
    if(draft?.config){
     config=draft.config;if(draft.interludes)interludes=draft.interludes;
     for(const stage of config.stages||[]){const talk=stage.fieldOptions?.talk;if(talk)for(const k of Object.keys(talk))if(Array.isArray(talk[k]))talk[k]=talk[k].filter(l=>typeof l==='string'&&l.trim());}   // 舊草稿可能含空句
     const badge=document.createElement('div');badge.textContent='使用本機文本草稿（'+(draft.savedAt||'')+'）';
     badge.style.cssText='position:fixed;right:8px;bottom:8px;z-index:50;background:#8b352c;color:#fff;padding:4px 10px;border-radius:6px;font-size:12px';
     badge.id='text-draft-badge';document.getElementById('text-draft-badge')?.remove();document.body.append(badge);
    }
   }catch(error){console.warn('本機文本草稿讀取失敗',error);}
  }
  config.battlefields={...config.battlefields,...Object.fromEntries(maps)};
  if(interludes!==undefined)config.interludes=interludes;
  config.reviewPack=reviewPack;
  CampaignMusic.use(item.music);CampaignSfx.use(item.music);
  openCampaign(config);
 }catch(error){if(menuEpoch===epoch)showError('劇本載入失敗：'+error.message);}
 finally{
  if(menuEpoch===epoch){
   $('#phase').textContent='選擇劇本';
   cards.forEach(card=>{card.disabled=false;});
   selected.focus();
  }
 }
}

showScenarios();
