/* Sound effects for the side games (#28): synthesized, no audio files. Each game passes its own table;
   all share the stg-sfx switch and volume with the rest of the game.
   table: {id: [[start, voice, frequency, seconds, level], ...]} */
(function(root){
'use strict';
// voice: [partials [ratio, level], attack, pitch fall]
const VOICES={
 koto:[[[1,1],[2,.5],[3,.18]],.008], lute:[[[1,1],[2,.4],[3,.3]],.008], drum:[[[1,1],[2.3,.25]],.008,.55],
 wood:[[[1,1],[2.76,.3]],.008], metal:[[[1,1],[1.53,.6],[2.41,.3]],.004], fue:[[[1,1],[2,.2]],.05],
 choir:[[[1,1],[2,.6],[3,.35]],.06],
 ocarina:[[[1,1],[2,.12]],.04], dizi:[[[1,1],[2,.2],[3,.35],[5,.18]],.035], slit:[[[1,1],[2.4,.22]],.005]
};
// voice 'noise': a short filtered hiss around the given frequency (rattle, hoof, wind of a blade).
function noiseBuffer(context){
 const buffer=context.createBuffer(1,context.sampleRate,context.sampleRate),data=buffer.getChannelData(0);
 for(let i=0,seed=1;i<data.length;i++){seed=(seed*16807)%2147483647;data[i]=seed/1073741823.5-1;}
 return buffer;
}
function create(table){
 let context=null,lowpass=null,master=null,hiss=null;const played=[],lastAt={};
 const prefs=()=>{let p={};try{p=JSON.parse(localStorage.getItem('stg-sfx')||'{}')||{};}catch{}
  return {on:p.on!==false,volume:Number.isFinite(p.volume)?Math.max(0,Math.min(100,p.volume)):70};};
 function unlock(){
  if(!prefs().on||document.hidden)return;
  if(!context){
   const Audio=root.AudioContext||root.webkitAudioContext;if(!Audio)return;
   context=new Audio();master=context.createGain();lowpass=context.createBiquadFilter();
   lowpass.type='lowpass';lowpass.frequency.value=2600;lowpass.Q.value=.5;lowpass.connect(master).connect(context.destination);
  }
  if(context.state==='suspended')context.resume().catch(()=>{});
 }
 function play(id){
  const p=prefs();if(!p.on||!p.volume||document.hidden||!context||!table[id])return;
  const now=context.currentTime;if(now-(lastAt[id]??-1)<.1)return;lastAt[id]=now;
  master.gain.value=p.volume/100;
  for(const [at,voice,freq,dur,level] of table[id]){
   if(voice==='noise'){
    const source=context.createBufferSource(),band=context.createBiquadFilter(),gain=context.createGain(),start=now+.005+at;
    source.buffer=hiss||(hiss=noiseBuffer(context));band.type='bandpass';band.frequency.value=freq;band.Q.value=1.2;
    gain.gain.setValueAtTime(0,start);gain.gain.linearRampToValueAtTime(level,start+.006);
    gain.gain.exponentialRampToValueAtTime(level/1000,start+dur-.01);gain.gain.linearRampToValueAtTime(0,start+dur);
    source.connect(band).connect(gain).connect(lowpass);source.onended=()=>gain.disconnect();source.start(start);source.stop(start+dur);
    continue;
   }
   const [partials,attack,fall]=VOICES[voice];
   for(const [ratio,weight] of partials){
    const osc=context.createOscillator(),gain=context.createGain(),start=now+.005+at;
    osc.frequency.setValueAtTime(freq*ratio,start);
    if(fall)osc.frequency.exponentialRampToValueAtTime(freq*ratio*fall,start+dur);
    gain.gain.setValueAtTime(0,start);gain.gain.linearRampToValueAtTime(level*weight,start+attack);
    gain.gain.exponentialRampToValueAtTime(level*weight/1000,start+dur-.01);gain.gain.linearRampToValueAtTime(0,start+dur);
    osc.connect(gain).connect(lowpass);osc.onended=()=>gain.disconnect();osc.start(start);osc.stop(start+dur);
   }
  }
  played.push(id);if(played.length>200)played.shift();
 }
 return {unlock,play,played,close(){if(context&&context.state!=='closed')context.close().catch(()=>{});}};
}
root.SideGameSfx={create};
})(typeof self==='undefined'?globalThis:self);
