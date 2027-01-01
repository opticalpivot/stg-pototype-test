/* Campaign music. Rules: campaign/docs/MUSIC.md. Follows the page phase, what the received
   dispatches say about fighting, and which in-battle panel is open. Never reads hidden battle state. */
(function(root){
'use strict';
const FADE=1.2, DECODE_RATE=24000, KEY='stg-music';
let dir='music/';   // pages in a subfolder point this elsewhere
const BASE={sfc:id=>dir+id+'-sfc/',soft:id=>dir+id+'/'};
let prefs={on:true,style:'sfc',volume:70};
try{Object.assign(prefs,JSON.parse(localStorage.getItem(KEY)||'{}'));}catch{}
const demoBattle=location.pathname.endsWith('/campaign/play.html');
if(demoBattle||!BASE[prefs.style])prefs.style='sfc';
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(demoBattle?{...prefs,style:JSON.parse(localStorage.getItem(KEY)||'{}')?.style||'sfc'}:prefs));}catch{}};

let id=null,set=null,loadingKey='',context=null,master=null,nodes=null,playing=null,combat=false,panel=null,failed='';

function wanted(){
 const phase=document.body.dataset.phase;
 if(!id||!phase||phase==='select')return null;
 if(phase==='battle')return panel==='mini'?'mini':panel?'avg':combat?'battle':'calm';
 if(phase==='lab')return panel==='mini'?'mini':panel?'avg':null;   // test lab: only while something is open
 return phase==='replay'?'calm':'avg';
}
function stop(){
 if(nodes)for(const {source,gain} of Object.values(nodes)){source.stop();source.disconnect();gain.disconnect();}
 nodes=null;playing=null;
}
async function load(){
 const key=id+'/'+prefs.style;
 if(loadingKey===key)return;
 loadingKey=key;
 try{
  const base=BASE[prefs.style](id),response=await fetch(base+'music.json');
  if(!response.ok)throw Error('music.json '+response.status);
  const data=await response.json();
  const buffers=Object.fromEntries(await Promise.all(Object.entries(data.stems).map(async([name,{file}])=>{
   const r=await fetch(base+file);
   if(!r.ok)throw Error(file+' '+r.status);
   const decoder=new (root.OfflineAudioContext||root.webkitOfflineAudioContext)(1,1,DECODE_RATE);
   return [name,await decoder.decodeAudioData(await r.arrayBuffer())];
  })));
  if(loadingKey!==key)return;          // switched while downloading
  stop();set={key,data,buffers};failed='';  // the previous version is released here
 }catch(error){if(loadingKey===key){failed=error.message;console.warn('配樂載入失敗',error);}}
 update();
}
function begin(name,level,fade){
 const gain=context.createGain(),source=context.createBufferSource(),when=context.currentTime+.05;
 Object.assign(source,{buffer:set.buffers[name],loop:true,loopStart:set.data.loopStart,loopEnd:set.data.stems[name].loopEnd});
 gain.gain.value=0;   // a new node is at full volume; ramps read this value
 gain.gain.setValueAtTime(0,context.currentTime);
 gain.gain.linearRampToValueAtTime(level,when+fade);
 source.connect(gain).connect(master);
 source.start(when,set.data.loopStart);
 return {source,gain};
}
function ramp(gain,level){
 const g=gain.gain,now=context.currentTime,current=g.value;
 g.cancelScheduledValues(now);g.setValueAtTime(current,now);g.linearRampToValueAtTime(level,now+FADE);
}
function open(){
 if(!context){
  context=new (root.AudioContext||root.webkitAudioContext)();
  master=context.createGain();master.connect(context.destination);
  master.gain.value=prefs.volume/100;
 }
 if(context.state==='suspended'&&!document.hidden)context.resume();
}
function update(){
 const state=prefs.on?wanted():null;
 ui();
 if(!state){stop();return;}
 if(!context)open();
 master.gain.value=prefs.volume/100;
 if(set?.key!==id+'/'+prefs.style){load();return;}
 if(state===playing)return;
 const gains=set.data.states[state].gains;
 // Synced stems run together and are muted when unused; the mini-game tune restarts each time.
 if(!nodes){nodes={};for(const [name,stem] of Object.entries(set.data.stems))if(!stem.restart)nodes[name]=begin(name,0,0);}
 for(const [name,stem] of Object.entries(set.data.stems)){
  const level=gains[name]||0,node=nodes[name];
  if(!stem.restart)ramp(node.gain,level);
  else if(level){if(node)node.source.stop();nodes[name]=begin(name,level,FADE);}
  else if(node){ramp(node.gain,0);node.source.stop(context.currentTime+FADE);delete nodes[name];}
 }
 playing=state;
}
// Browsers only allow sound after a user gesture; the battle frame reports its own gestures.
function unlock(target){
 for(const type of ['pointerdown','keydown'])target.addEventListener(type,()=>{if(context?.state==='suspended')context.resume();},{capture:true,passive:true});
}

// The controls live in the battle settings sheet, which stays hidden where there is no music.
let doc=null;
function ui(){
 const box=doc?.getElementById('sheet-music');
 if(!box)return;
 box.hidden=!id&&!box.hasAttribute('data-keep-visible');
 doc.getElementById('music-on').checked=prefs.on;
 doc.getElementById('music-style').value=prefs.style;
 doc.getElementById('music-volume').value=prefs.volume;
 doc.getElementById('music-note').textContent=failed?'配樂載入失敗：'+failed:'';
}
function controls(target){
 doc=target;
 const $=name=>doc.getElementById(name);
 if(!$('sheet-music'))return;
 $('music-on').onchange=e=>{prefs.on=e.target.checked;save();playing=null;context?.resume();update();};
 $('music-style').onchange=e=>{prefs.style=e.target.value;save();update();};
 $('music-volume').oninput=e=>{prefs.volume=Number(e.target.value);save();if(master)master.gain.value=prefs.volume/100;};
}
new MutationObserver(update).observe(document.body,{attributes:true,attributeFilter:['data-phase']});
document.addEventListener('visibilitychange',()=>{if(context)document.hidden?context.suspend():context.resume();});
unlock(document);
// Open the device on the first gesture, before a battle is busy loading (#50).
for(const type of ['pointerdown','keydown'])document.addEventListener(type,()=>{if(prefs.on)open();},{capture:true,passive:true});

root.CampaignMusic={
 use(next){
  id=next||null;combat=false;panel=null;loadingKey='';
  if(!id||set&&!set.key.startsWith(id+'/')){stop();set=null;}   // never carry one scenario's music into another
  if(id&&prefs.on)load();   // decode as soon as the scenario is chosen, not when the battle starts
  update();
 },
 root(path){dir=path;},
 watch(battle){
  combat=false;panel=null;unlock(battle);controls(battle.document);
  battle.addEventListener('dispatch-battle-combat',({detail})=>{combat=!!detail.active;update();});
  battle.addEventListener('dispatch-side-panel',({detail})=>{panel=detail.kind;update();});
  update();
 },
 info:()=>({id,style:prefs.style,on:prefs.on,state:playing,combat,panel,failed,context,
  gains:nodes&&Object.fromEntries(Object.entries(nodes).map(([k,n])=>[k,n.gain.gain.value]))})
};
})(window);
