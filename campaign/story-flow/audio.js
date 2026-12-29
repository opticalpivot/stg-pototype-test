/* Main story sound (#50), a first simple set. Dream scenes reuse the scenario music; the everyday scenes have
   small synthesized loops (no files, no noise sources). Follows the same stg-music / stg-sfx preferences. */
(() => {
'use strict';
const FADE=1.2;
const prefs=(key,fallback)=>{try{return {...fallback,...JSON.parse(localStorage.getItem(key)||'{}')}}catch{return {...fallback}}};
const music=()=>prefs('stg-music',{on:true,style:'sfc',volume:70});
const sfx=()=>prefs('stg-sfx',{on:true,volume:70});
// Which sound belongs to a background; close-ups keep whatever is playing.
const SCENE={homeNight:'night',bedroomNight:'night',bedroomMorning:'morning',bedroomRain:'rain',rainStreet:'rain',pavilion:'nagakute',forest:'bonampak',plaza:'bonampak'};
// Everyday loops: tempo, four chords (MIDI notes) and a sparse tune, one entry per beat (0 = rest).
const LOOPS={
 night:{bpm:64,chords:[[48,55,59,64],[45,52,55,60],[41,48,52,57],[43,50,55,59]],tune:[76,0,0,74,0,72,0,0,69,0,0,0,71,0,74,0]},
 morning:{bpm:88,chords:[[48,55,60,64],[43,50,55,59],[45,52,57,60],[41,48,53,57]],tune:[72,76,79,0,74,0,71,0,72,0,76,0,77,76,72,0]},
 rain:{bpm:56,chords:[[45,52,57,60],[41,48,53,57],[48,55,60,64],[43,50,55,59]],tune:[88,0,81,0,0,93,0,84,0,0,91,0,86,0,0,0]},
};
let context=null,musicBus=null,sfxBus=null,track=null,wanted=null,timer=0;
const buffers=new Map(),log=[];
const hz=n=>440*Math.pow(2,(n-69)/12);
function open(){
 if(!context){
  const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return null;
  context=new Audio();
  musicBus=context.createGain();sfxBus=context.createGain();
  const soft=context.createBiquadFilter();soft.type='lowpass';soft.frequency.value=3200;
  musicBus.connect(soft).connect(context.destination);sfxBus.connect(context.destination);
  levels();
 }
 if(context.state==='suspended'&&!document.hidden)context.resume();
 return context;
}
function levels(){
 if(!context)return;
 musicBus.gain.value=music().on?music().volume/100:0;
 sfxBus.gain.value=sfx().on?sfx().volume/100:0;
}
function note(out,freq,start,dur,level,type='sine',attack=.03){
 const o=context.createOscillator(),g=context.createGain();o.type=type;o.frequency.value=freq;
 g.gain.value=0;g.gain.setValueAtTime(0,start);g.gain.linearRampToValueAtTime(level,start+attack);
 g.gain.exponentialRampToValueAtTime(level/200,start+dur-.02);g.gain.linearRampToValueAtTime(0,start+dur);
 o.connect(g).connect(out);o.start(start);o.stop(start+dur);o.onended=()=>g.disconnect();
}
// Decoding needs no user gesture, so scenario tunes are ready before they are asked for.
async function load(id){
 const style=music().style==='soft'?'soft':'sfc',key=id+'/'+style;
 if(!buffers.has(key))buffers.set(key,(async()=>{
  const base='../music/'+id+(style==='sfc'?'-sfc/':'/'),data=await (await fetch(base+'music.json')).json();
  const stems=await Promise.all(['harmony','melody'].map(async name=>{
   const res=await fetch(base+data.stems[name].file);if(!res.ok)throw Error(name+' '+res.status);
   const decoder=new (window.OfflineAudioContext||window.webkitOfflineAudioContext)(1,1,24000);
   return {buffer:await decoder.decodeAudioData(await res.arrayBuffer()),end:data.stems[name].loopEnd,level:name==='harmony'?.6:.3};
  }));
  return {start:data.loopStart,stems};
 })().catch(e=>{buffers.delete(key);console.warn('story music',e);return null;}));
 return buffers.get(key);
}
function stopTrack(){
 if(!track)return;
 const old=track;track=null;clearInterval(timer);
 const now=context.currentTime;old.gain.gain.cancelScheduledValues(now);old.gain.gain.setValueAtTime(old.gain.gain.value,now);old.gain.gain.linearRampToValueAtTime(0,now+FADE);
 for(const source of old.sources)source.stop(now+FADE+.05);
 setTimeout(()=>old.gain.disconnect(),(FADE+.5)*1000);
}
async function start(){
 const name=wanted;
 if(!context||context.state!=='running'||!music().on||!name){stopTrack();return;}
 if(track?.name===name)return;
 const data=LOOPS[name]?null:await load(name);
 if(wanted!==name||track?.name===name||(!LOOPS[name]&&!data))return;
 stopTrack();
 const gain=context.createGain(),when=context.currentTime+.1;gain.gain.value=0;gain.gain.setValueAtTime(0,context.currentTime);gain.gain.linearRampToValueAtTime(1,when+FADE);gain.connect(musicBus);
 track={name,gain,sources:[]};
 if(data){
  for(const stem of data.stems){
   const source=context.createBufferSource(),level=context.createGain();level.gain.value=stem.level;
   Object.assign(source,{buffer:stem.buffer,loop:true,loopStart:data.start,loopEnd:stem.end});
   source.connect(level).connect(gain);source.start(when,data.start);track.sources.push(source);
  }
  return;
 }
 const loop=LOOPS[name],beat=60/loop.bpm;let step=0,next=when;
 const schedule=()=>{
  if(context.state!=='running')return;
  if(next<context.currentTime)next=context.currentTime+.1;
  while(next<context.currentTime+1){
   const chord=loop.chords[Math.floor(step/4)%loop.chords.length];
   if(step%4===0)for(const n of chord)note(gain,hz(n),next,beat*4,.08,'sine',.25);
   note(gain,hz(chord[1+step%3]+12),next,beat*1.4,.052,'triangle');
   const tune=loop.tune[step%loop.tune.length];if(tune)note(gain,hz(tune),next,beat*(name==='rain'?.5:1.6),name==='rain'?.06:.095,'sine',name==='rain'?.008:.04);
   step++;next+=beat;
  }
 };
 schedule();timer=setInterval(schedule,200);
}
function scene(name){
 if(name===wanted)return;
 wanted=name;
 if(!name){if(context)stopTrack();return;}
 if(!LOOPS[name])load(name);
 start();
}
// Short interface sounds: tap (buttons), page (next line), choose (a choice), chapter (a new segment).
const SOUNDS={tap:[[660,0,.07,.16]],page:[[520,0,.05,.07]],choose:[[587,0,.12,.16],[880,.07,.18,.14]],chapter:[[392,0,.5,.1],[523,.12,.55,.1],[659,.24,.7,.1]]};
function play(id){
 if(!sfx().on||!open()||!SOUNDS[id])return;
 const lead=context.currentTime<1?.15:.05;
 log.push(id);if(log.length>100)log.shift();
 for(const [freq,at,dur,level] of SOUNDS[id])note(sfxBus,freq,context.currentTime+lead+at,dur,level,'sine',.02);
}
// The first gesture anywhere opens the device (and starts the music) before anything busy happens.
function unlock(){if(open()){if(context.state==='running')start();else context.resume().then(start,()=>{});}}
for(const type of ['pointerdown','keydown'])addEventListener(type,unlock,{capture:true,passive:true});
addEventListener('click',e=>{
 const target=e.target.closest?.('button,a.action,.avg-box,.avg-bg,.avg-ch');
 if(!target)return;
 play(target.matches('.avg-choice,.avg-option,.avg-choices button')?'choose':target.matches('.avg-box,.avg-bg,.avg-ch')?'page':'tap');
},{capture:true});
addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&document.querySelector('.avg'))play('page');},{capture:true});
document.addEventListener('visibilitychange',()=>{if(context)document.hidden?context.suspend():context.resume();});
window.StoryAudio={
 scene,play,
 background(key){if(SCENE[key])scene(SCENE[key]);},
 refresh(){levels();if(!context)return;if(!music().on)stopTrack();else{if(track&&!LOOPS[track.name])stopTrack();start();}},
 info:()=>({wanted,playing:track?.name||null,state:context?.state||null,played:[...log]}),
};
})();
