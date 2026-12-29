/* Original fictional knight sparring mini-game. Arcade stats, not a fencing simulation. */
(() => {
'use strict';
if(typeof require==='function'){require('../../shared/i18n/i18n.js');require('../../shared/i18n/zh-Hant/game-duel.js');}
var _t=(key,params)=>globalThis.I18N.t(key,params);
const speakerName=id=>id==='own'?_t('game-duel.speakerName.1'):id==='foe'?_t('game-duel.speakerName.2'):id;
const asset=new URL('./',document.currentScript.src),art=n=>new URL(n,asset).href;
const ACTIONS={strike:{name:_t('game-duel.strike.name.1'),cost:14},heavy:{name:_t('game-duel.heavy.name.1'),cost:28},guard:{name:_t('game-duel.guard.name.1'),cost:0},focus:{name:_t('game-duel.focus.name.1'),cost:0}};
const clamp=n=>Math.max(0,Math.min(100,n));
const TYPE=.065, OWN_FLIGHT=1.20;
const duration=text=>Array.from(text).length*TYPE;
const attack=a=>a==='strike'||a==='heavy';
const MODES={
 easy:{name:_t('game-duel.easy.name.1'),hint:[.83,1.06],active:[.91,1.14],radius:17,move:180,back:37,cap:80},
 normal:{name:_t('game-duel.normal.name.1'),hint:[.65,.92],active:[1.05,1.36],radius:21,move:185,back:46,cap:95},
 hard:{name:_t('game-duel.hard.name.1'),hint:[.53,.85],active:[1.12,1.43],radius:23,move:190,back:44,cap:100}
};
const LIMIT=130;
// Damage-driven afterglow. Never flash during flight or on a zero-damage dodge.
const hitTail=damage=>damage>0?Math.min(1.9,.32+.045*damage):0;
const flashing=s=>s.flashSpan>0&&s.flashAge<s.flashSpan&&((s.phase==='ownImpact'&&s.lastHit>0)||(['enemyAttack','enemy'].includes(s.phase)&&s.enemyHit>0));
const flashPulse=s=>flashing(s)?Math.sin(Math.PI*2.8*s.flashAge)**2*Math.min(1,(s.flashSpan-s.flashAge)/.12):0;
const flashTint=(pulse,reduced)=>Math.max(0,Math.min(1,pulse))*(reduced?.12:.32);
// One projectile sequence at a time: only after the previous path reaches
// its destination may another begin. A launched visual completes its path,
// but never extends the actual contact/damage window.
// Opponent path is longer on the canvas: allow proportionally more travel time.
const flightTime=(own,heavy)=>(own?OWN_FLIGHT:1.60)*(heavy?1.65:1);
const repeatTime=(window,duration)=>Math.ceil(Math.max(0,window-1e-8)/duration)*duration;
function attackStream(s){
 const own=(s.phase==='own'&&attack(s.action))||s.phase==='ownImpact';
 const enemy=s.phase==='enemyFlight'||s.phase==='enemyAttack'||s.phase==='enemy'&&!!s.enemyResult;
 if(!own&&!enemy)return null;
 const active=s.phase==='ownImpact'||s.phase==='enemyAttack'||s.phase==='enemy';
 const heavy=(own?s.action:s.intent)==='heavy',duration=flightTime(own,heavy);
 const window=own?(heavy?.96:.76):s.hazardTime;if(window<=0)return null;
 const phaseAge=Math.max(0,s.span-s.t),followAge=s.phase==='enemy'?s.hazardTime+phaseAge:phaseAge;
 const elapsed=active?duration+followAge:phaseAge,visualEnd=duration+repeatTime(window,duration);
 if(elapsed>=visualEnd-1e-8)return null;
 const id=active?1+Math.floor(followAge/duration):0,start=id*duration;
 const progress=Math.max(0,Math.min(1,(elapsed-start)/duration));
 return {own,heavy,active,duration,elapsed,flights:[{id,start,progress}],cycle:active?id-1:-1,progress};
}
const attackLoop=s=>{const stream=attackStream(s);return stream?.active?stream:null;};
// Preserve the actual grid columns, even when a command is disabled.
function menuNeighbor(enabled,columns,index,key){
 const ids=enabled.flatMap((on,i)=>on?[i]:[]);if(!ids.length)return -1;if(!enabled[index])return ids[0];
 const rows=Math.ceil(enabled.length/columns),row=Math.floor(index/columns),col=index%columns,down=key==='ArrowDown',up=key==='ArrowUp';
 if((up||down)&&rows>1){for(let step=1;step<rows;step++){const r=(row+(down?step:-step)+rows)%rows,other=ids.filter(i=>Math.floor(i/columns)===r).sort((a,b)=>Math.abs(a%columns-col)-Math.abs(b%columns-col));if(other.length)return other[0];}}
 const direction=key==='ArrowLeft'||up?-1:1;return ids[(ids.indexOf(index)+direction+ids.length)%ids.length];
}
// Original short, non-musical PCM effects; dry and band-limited for a 16-bit
// sampled-game feel. Separate from the campaign music and shares stg-sfx prefs.
const DUEL_SOUNDS={
 move:{dur:.065,layers:[[0,.065,560,360,.22,'wood']]},
 confirm:{dur:.12,layers:[[0,.11,420,270,.30,'wood'],[.025,.075,720,490,.10,'tap']]},
 cue:{dur:.15,layers:[[0,.14,880,620,.24,'wood']]},
 swing:{dur:.24,layers:[[0,.23,900,230,.32,'air'],[.02,.18,260,140,.11,'wood']]},
 heavy:{dur:.34,layers:[[0,.32,780,160,.37,'air'],[.02,.30,195,72,.20,'wood']]},
 hit:{dur:.20,layers:[[0,.19,170,67,.40,'wood'],[0,.105,520,200,.24,'tap']]},
 block:{dur:.23,layers:[[0,.16,720,400,.28,'metal'],[.018,.19,1120,730,.14,'metal'],[0,.075,420,180,.13,'tap']]},
 evade:{dur:.15,layers:[[0,.14,500,110,.27,'air']]},
};
function duelSample(id,rate=24000){
 const spec=DUEL_SOUNDS[id];if(!spec)return new Float32Array(0);
 const out=new Float32Array(Math.ceil(spec.dur*rate));let seed=17;
 for(const [at,dur,from,to,level,type] of spec.layers){
  let phase=0,low=0,prev=0;
  for(let i=0;i<Math.round(dur*rate);i++){
   const t=i/rate,u=t/dur,f=from*(to/from)**u;phase+=2*Math.PI*f/rate;
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;const n=seed/2147483648-1;
   low+=(n-low)*Math.min(.55,.08+f/rate*5);
   const edge=low-prev;prev=low;
   const wave=type==='air'?low*.7+edge*.5+Math.sin(phase)*.12:type==='tap'?low*.55+Math.sin(phase)*.45:type==='metal'?Math.sin(phase)*.6+Math.sin(phase*1.76)*.24+Math.sin(phase*2.41)*.13:Math.sin(phase)*.70+Math.sin(phase*2)*.20+Math.sin(phase*3)*.08;
   const env=Math.min(1,t/.009)*Math.exp(-4.5*u)*Math.min(1,(dur-t)/.018);
   const k=Math.round(at*rate)+i;if(k<out.length)out[k]+=wave*level*env;
  }
 }
 // A single light low-pass and 12-bit amplitude quantisation, not a harsh square wave.
 let smooth=0;for(let i=0;i<out.length;i++){smooth+=(out[i]-smooth)*.62;out[i]=Math.round(smooth*2.5*2047)/2047;}
 return out;
}
// Raise the original waveforms by about 8 dB; protect the bus when effects overlap.
function duelLimitCurve(){
 const curve=new Float32Array(2049);for(let i=0;i<curve.length;i++){const x=2*i/(curve.length-1)-1,a=Math.abs(x);curve[i]=Math.sign(x)*(a<=.72?a:.72+.18*Math.tanh((a-.72)/.18));}return curve;
}
function duelSfx(){
 let context=null,master=null,limiter=null;const buffers=new Map(),active=new Set(),played=[];
 const prefs=()=>{try{const p=JSON.parse(localStorage.getItem('stg-sfx')||'{}');return {on:p.on!==false,volume:Number.isFinite(p.volume)?clamp(p.volume):70};}catch{return {on:true,volume:70};}};
 function unlock(){try{const p=prefs();if(!p.on||document.hidden)return;if(!context){const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;context=new Audio();master=context.createGain();master.connect(context.destination);if(context.createWaveShaper){limiter=context.createWaveShaper();limiter.curve=duelLimitCurve();limiter.connect(master);}}
 if(context.state==='suspended')context.resume().catch(()=>{});}catch{}}
 function silence(){for(const source of active){try{source.stop();source.disconnect();}catch{}}active.clear();}
 function play(id){try{const p=prefs();if(!p.on||p.volume===0||document.hidden){silence();return false;}if(!context||context.state==='closed'||!DUEL_SOUNDS[id])return false;
 master.gain.value=p.volume/100;
 if(!buffers.has(id)){const data=duelSample(id),buffer=context.createBuffer(1,data.length,24000);buffer.copyToChannel(data,0);buffers.set(id,buffer);}
 // At most three overlapping short effects, so an impact remains audible over a swish.
 if(active.size>=(limiter?3:1)){const old=active.values().next().value;try{old.stop();}catch{}active.delete(old);}
 const source=context.createBufferSource();source.buffer=buffers.get(id);source.connect(limiter||master);active.add(source);source.onended=()=>{active.delete(source);try{source.disconnect();}catch{}};
 source.start();played.push(id);if(played.length>100)played.shift();return true;}catch{return false;}}
 return {unlock,play,silence,close(){silence();if(context&&context.state!=='closed')context.close().catch(()=>{});buffers.clear();},info:()=>({played:[...played],state:context?.state||'unavailable',active:active.size,gain:master?.gain.value??0})};
}
const dodgeOffset=s=>s.offset;
// One draw decides fixed-location response; contact fractions are arcade timing only.
function foeResponse(roll,intent,action){
 if(intent==='guard')return roll<.34?{kind:'block-hit',from:.60,to:1}:roll<.68?{kind:'hit-block',from:0,to:.42}:{kind:'block',from:0,to:0};
 return roll<(action==='heavy'?.58:.54)?{kind:'hit',from:0,to:1}:roll<.73?{kind:'block-hit',from:.48,to:1}:roll<.88?{kind:'hit-block',from:0,to:.50}:{kind:'block',from:0,to:0};
}
const VOICE={
 strike:[_t('game-duel.VOICE.strike.1'),_t('game-duel.VOICE.strike.2'),_t('game-duel.VOICE.strike.3')],
 heavy:[_t('game-duel.VOICE.heavy.1'),_t('game-duel.VOICE.heavy.2'),_t('game-duel.VOICE.heavy.3')],
 guard:[_t('game-duel.VOICE.guard.1'),_t('game-duel.VOICE.guard.2'),_t('game-duel.VOICE.guard.3')],
 focus:[_t('game-duel.VOICE.focus.1'),_t('game-duel.VOICE.focus.2'),_t('game-duel.VOICE.focus.3')],
 replyHit:[_t('game-duel.VOICE.replyHit.1'),_t('game-duel.VOICE.replyHit.2'),_t('game-duel.VOICE.replyHit.3')],
 replyMiss:[_t('game-duel.VOICE.replyMiss.1'),_t('game-duel.VOICE.replyMiss.2'),_t('game-duel.VOICE.replyMiss.3')],
 replyPartial:[_t('game-duel.VOICE.replyPartial.1'),_t('game-duel.VOICE.replyPartial.2'),_t('game-duel.VOICE.replyPartial.3')],
 replyOther:[_t('game-duel.VOICE.replyOther.1'),_t('game-duel.VOICE.replyOther.2'),_t('game-duel.VOICE.replyOther.3')],
 talk:[_t('game-duel.VOICE.talk.1'),_t('game-duel.VOICE.talk.2'),_t('game-duel.VOICE.talk.3')],
 observe:[_t('game-duel.VOICE.observe.1'),_t('game-duel.VOICE.observe.2'),_t('game-duel.VOICE.observe.3'),_t('game-duel.VOICE.observe.4')],
 clear:[_t('game-duel.VOICE.clear.1'),_t('game-duel.VOICE.clear.2'),_t('game-duel.VOICE.clear.3')],
 partial:[_t('game-duel.VOICE.partial.1'),_t('game-duel.VOICE.partial.2'),_t('game-duel.VOICE.partial.3')],
 hit:[_t('game-duel.VOICE.hit.1'),_t('game-duel.VOICE.hit.2'),_t('game-duel.VOICE.hit.3')]
};
function createGame(random=Math.random,mode='normal'){
 const rules=MODES[mode]||MODES.normal,lastVoice={};
 // Dialogue selection is deterministic and separate from the gameplay RNG.
 function say(key){const xs=VOICE[key],i=((lastVoice[key]??-1)+1)%xs.length;lastVoice[key]=i;return xs[i];}
 const between=a=>a[0]+random()*(a[1]-a[0]);
 const s={own:100,foe:100,energy:65,foeEnergy:65,round:1,score:0,phase:'choose',t:0,span:0,lineAge:0,action:null,intent:'strike',message:_t('game-duel.createGame.message.1'),offset:0,held:0,attempts:0,defense:0,exposure:0,enemyHit:0,lastHit:0,ownResult:null,enemyResult:null,result:null,speaker:'own',mode:rules.name,cap:rules.cap,radius:rules.radius,contact:false,flashAge:0,flashSpan:0,hazardTime:0,baseDamage:0,damage:0,remainingOwn:100,foeContact:'none',foePattern:null,foeWindow:0,foeStart:100,foePower:0};
 function score(){s.score=Math.round(rules.cap*(.55*(100-s.foe)/100+.30*(s.attempts?s.defense/s.attempts:0)+.15*(s.result==='win'?1:0)));}
 function nextIntent(){let pool=s.foe<35?['heavy','strike','strike','guard']:['strike','heavy','guard','focus'];let a=pool[Math.floor(random()*pool.length)]??'strike';return s.foeEnergy<ACTIONS[a].cost?'focus':a;}
 function set(phase,time,msg,speaker){const same=msg===s.message&&speaker===s.speaker;Object.assign(s,{phase,t:time,span:time,message:msg,speaker,lineAge:same?s.lineAge:0});}
 function speak(phase,msg,speaker,hold=.24){set(phase,duration(msg)+hold,msg,speaker);}
 function completeLine(){if(s.lineAge<duration(s.message)){s.lineAge=duration(s.message);return true;}return false;}
 function choose(action){
  if(s.phase!=='choose'||!ACTIONS[action]||s.energy<ACTIONS[action].cost)return false;
  Object.assign(s,{action,offset:0,held:0,lastHit:0,enemyHit:0,ownResult:null,enemyResult:null,contact:false,exposure:0,damage:0,flashAge:0,flashSpan:0,foeContact:'none',foePattern:null,foeWindow:0});s.energy-=ACTIONS[action].cost;
  speak('ownSpeak',say(action),'own');return true;
 }
 function press(side){if(s.phase!=='dodge'||s.held)return false;s.held=side<0?-1:1;return true;}
 function release(){s.held=0;}
 function observe(){return say('observe');}
 function talk(){return say('talk');}
 function advance(){
  if(s.phase==='playerReport'){
   if(completeLine())return true;
   if(s.foe<=0){s.result='win';score();set('done',0,_t('game-duel.createGame.advance.1'),_t('game-duel.createGame.advance.2'));return true;}
   speak('foeReply',say(s.ownResult==='hit'?'replyHit':s.ownResult==='partial'?'replyPartial':s.ownResult==='block'?'replyMiss':'replyOther'),'foe',.38);return true;
  }
  if(s.phase==='enemyReport'){
   if(completeLine())return true;
   if(s.own<=0){s.result='lose';score();set('done',0,_t('game-duel.createGame.advance.3'),_t('game-duel.createGame.advance.2'));return true;}
   s.energy=clamp(s.energy+7);s.foeEnergy=clamp(s.foeEnergy+7);s.round++;s.intent=nextIntent();s.offset=0;
   set('choose',0,_t('game-duel.createGame.advance.4'),'own');return true;
  }
  return false;
 }
 function returnCenter(dt,speed){s.offset=Math.sign(s.offset)*Math.max(0,Math.abs(s.offset)-speed*dt);}
 function update(dt){
  dt=Math.max(0,Math.min(.05,dt));
  if(s.phase!=='choose'&&s.phase!=='done')s.lineAge+=dt;
  if(['choose','playerReport','enemyReport','done'].includes(s.phase))return;
  const step=Math.min(Math.max(0,s.t),dt);
  if(s.flashSpan>0)s.flashAge+=step;
  if(s.phase==='dodge'){
   if(s.held)s.offset=Math.max(-LIMIT,Math.min(LIMIT,s.offset+s.held*rules.move*step));
  }else if(s.phase==='ownImpact'){
   const elapsed=Math.min(s.foeWindow,s.span-s.t+step),p=s.foePattern;
   if(p){
    const fraction=Math.max(0,Math.min(p.to,elapsed/s.foeWindow)-p.from),previous=s.lastHit;
    s.lastHit=Math.min(s.foeStart,Math.round(s.foePower*fraction));s.foe=s.foeStart-s.lastHit;
    if(s.lastHit>previous){if(previous===0)s.flashAge=0;s.flashSpan=s.flashAge+hitTail(s.lastHit);score();}
    const progress=elapsed/s.foeWindow;
    const oldContact=s.foeContact;s.foeContact=s.foe===0?'hurt':progress>=p.from&&progress<p.to?'hurt':progress>=1&&p.to===1&&p.from<p.to?'hurt':'block';
    if(s.foeContact!==oldContact){s.message=s.foeContact==='hurt'?_t('game-duel.update.message.1'):_t('game-duel.update.message.2');s.lineAge=0;}
   }
  }else if(s.phase==='enemyAttack'){
   // Integrate the exact fraction of this step spent inside the center hazard.
   const before=Math.abs(s.offset),outside=Math.max(0,(before-s.radius)/rules.back);
   const exposed=Math.max(0,step-Math.min(step,outside));
   returnCenter(step,rules.back);
   s.contact=exposed>0; s.exposure=Math.min(1,s.exposure+exposed/s.hazardTime);
   const factor=s.action==='guard'?.24:1;
   s.damage=s.baseDamage*s.exposure*factor;
   const previous=s.enemyHit;s.enemyHit=Math.min(s.remainingOwn,Math.round(s.damage));
   s.own=s.remainingOwn-s.enemyHit;
   if(s.enemyHit>previous){if(previous===0)s.flashAge=0;s.flashSpan=s.flashAge+hitTail(s.enemyHit);}
  }else if(s.phase==='enemy')returnCenter(dt,150);
  s.t-=dt;if(s.t>1e-8)return;
  if(s.phase==='ownSpeak'){const heavy=s.action==='heavy';set('own',attack(s.action)?OWN_FLIGHT*(heavy?1.65:1):.55,s.message,s.speaker);return;}
  if(s.phase==='own'){
   if(attack(s.action)){
    const p=foeResponse(random(),s.intent,s.action),power=s.action==='strike'?18:32,window=s.action==='heavy'?.96:.76;
    const planned=Math.min(s.foe,Math.round(power*(p.to-p.from)));
    Object.assign(s,{foePattern:p,foePower:power,foeWindow:window,foeStart:s.foe,foeContact:p.from===0&&p.to>0?'hurt':'block',lastHit:0,flashAge:0,flashSpan:0,ownResult:p.kind==='hit'?'hit':p.kind==='block'?'block':'partial'});
    set('ownImpact',Math.max(window+.15,p.to*window+hitTail(planned),repeatTime(window,flightTime(true,s.action==='heavy'))),p.kind==='hit'?_t('game-duel.createGame.update.1'):p.kind==='block'?_t('game-duel.createGame.update.2'):p.kind==='block-hit'?_t('game-duel.createGame.update.3'):_t('game-duel.createGame.update.1'),_t('game-duel.createGame.update.4'));return;
   }
   if(s.action==='guard')s.energy=clamp(s.energy+12);else s.energy=clamp(s.energy+30);
   set('playerReport',0,s.action==='guard'?_t('game-duel.createGame.update.5'):_t('game-duel.createGame.update.6'),_t('game-duel.createGame.update.7'));return;
  }
  if(s.phase==='ownImpact'){
   s.foeContact='none';const report=s.ownResult==='block'?_t('game-duel.update.report.1'):s.foe<=0?_t('game-duel.update.report.2'):s.ownResult==='partial'?(s.foePattern.kind==='block-hit'?_t('game-duel.update.report.3'):_t('game-duel.update.report.4')):s.lastHit>=25?_t('game-duel.update.report.5'):_t('game-duel.update.report.6');
   set('playerReport',0,report,_t('game-duel.createGame.update.7'));return;
  }
  if(s.phase==='foeReply'){speak('foeSpeak',say(s.intent),'foe');return;}
  if(s.phase==='foeSpeak'){set('windup',between([.28,.75]),s.message,s.speaker);return;}
  if(s.phase==='windup'){
   if(attack(s.intent)){
    s.foeEnergy=clamp(s.foeEnergy-ACTIONS[s.intent].cost);set('dodge',between(rules.hint)*(s.intent==='heavy'?.92:1),_t('game-duel.createGame.update.8'),_t('game-duel.createGame.update.7'));return;
   }
   s.foeEnergy=clamp(s.foeEnergy+(s.intent==='guard'?12:30));set('enemy',.65,s.intent==='guard'?_t('game-duel.createGame.update.9'):_t('game-duel.createGame.update.10'),'foe');return;
  }
  if(s.phase==='dodge'){
   release();const active=between(rules.active),heavy=s.intent==='heavy';s.hazardTime=active*(heavy?1.65:1);s.baseDamage=heavy?29:17;s.remainingOwn=s.own;s.exposure=0;s.damage=0;s.flashAge=0;s.flashSpan=0;
   // Show the approach first. The old evade/return and damage interval start at arrival.
   set('enemyFlight',flightTime(false,heavy),_t('game-duel.createGame.update.11'),_t('game-duel.createGame.update.7'));return;
  }
  if(s.phase==='enemyFlight'){set('enemyAttack',s.hazardTime,_t('game-duel.createGame.update.12'),_t('game-duel.createGame.update.7'));return;}
  if(s.phase==='enemyAttack'){
   s.contact=false;s.attempts++;s.defense+=1-s.exposure+(s.action==='guard'?s.exposure*.25:0);score();
   s.enemyResult=s.enemyHit===0?'miss':s.exposure<.99999?'partial':'hit';
   set('enemy',Math.max(.68,Math.abs(s.offset)/150,s.flashSpan-s.flashAge,repeatTime(s.hazardTime,flightTime(false,s.intent==='heavy'))-s.hazardTime),say(s.enemyResult==='miss'?'clear':s.enemyResult==='partial'?'partial':'hit'),_t('game-duel.createGame.update.7'));return;
  }
  if(s.phase==='enemy'){
   s.offset=0;
   const report=s.enemyResult?(s.enemyHit===0?_t('game-duel.update.report.7'):s.own<=0?_t('game-duel.update.report.8'):s.action==='guard'?_t('game-duel.update.report.9'):s.enemyResult==='partial'?_t('game-duel.update.report.10'):s.enemyHit>=24?_t('game-duel.update.report.11'):_t('game-duel.update.report.12')):s.intent==='guard'?_t('game-duel.update.report.13'):_t('game-duel.update.report.14');
   set('enemyReport',0,report,_t('game-duel.createGame.update.7'));return;
  }
 }
 return {state:s,choose,press,release,update,advance,observe,talk};
}
const lines=[
 _t('game-duel.lines.1'),
 _t('game-duel.lines.2'),
 _t('game-duel.lines.3'),
 _t('game-duel.lines.4')
];
// Campaign reward (#29): finishing counts, win or lose; the score sets the tier.
function duelReward(s){return {tier:s.score>=70?3:s.score>=40?2:1,line:s.result==='win'?_t('game-duel.duelReward.line.1'):_t('game-duel.duelReward.line.2')};}
function entry({delay=0,background,portrait,isBattleRunning=()=>true,random=Math.random}={}){
 return {title:_t('game-duel.entry.1'),delay,notify:true,waitLabel:_t('game-duel.entry.waitLabel.1'),mount(surface,api){
 surface.innerHTML=`<div class="duel-game">
 <div class="duel-intro" data-duel-intro tabindex="0" role="button" aria-label="${_t('game-duel.mount.innerHTML.30')}"><img alt=""><div class="karin-script"><strong class="karin-name">${_t('game-duel.mount.innerHTML.1')}</strong><p></p><span class="karin-cue">${_t('game-duel.mount.innerHTML.2')}</span></div></div>
 <section class="duel-play" data-duel-play hidden>
  <div class="duel-top"><strong class="duel-name enemy-name">${_t('game-duel.mount.innerHTML.3')}</strong>
   <div class="duel-bars" data-foe-stats><label>${_t('game-duel.mount.innerHTML.4')} <b data-foe-energy-label>65</b><meter data-foe-energy min="0" max="100" value="65"></meter></label><label>${_t('game-duel.mount.innerHTML.5')} <b data-foe>100</b><meter data-foe-meter min="0" max="100" value="100"></meter></label></div>
   <div class="duel-foe-talk" data-foe-talk hidden><span class="duel-foe-icon" aria-hidden="true"></span><span data-foe-line role="status"></span></div>
   <div class="duel-meta"><b><span data-mode>${_t('game-duel.mount.innerHTML.6')}</span> ${_t('game-duel.mount.innerHTML.7')} <span data-round>1</span> ${_t('game-duel.mount.innerHTML.8')}</b><label>${_t('game-duel.mount.innerHTML.9')} <b data-score-label>0</b><meter data-duel-score min="0" max="100" value="0" aria-label="${_t('game-duel.mount.innerHTML.31')}"></meter></label></div>
  </div>
  <div class="duel-stage"><canvas width="320" height="180" aria-label="${_t('game-duel.mount.innerHTML.32')}"></canvas><div class="duel-flash" data-duel-cue hidden><button data-dodge="-1">${_t('game-duel.mount.innerHTML.10')}</button><button data-dodge="1">${_t('game-duel.mount.innerHTML.11')}</button></div></div>
  <div class="duel-bottom">
   <div class="duel-player"><strong class="duel-name" data-speaker>${_t('game-duel.mount.innerHTML.12')}</strong><div class="duel-bars"><label>${_t('game-duel.mount.innerHTML.13')} <b data-energy-label>65</b><meter data-energy min="0" max="100" value="65"></meter></label><label>${_t('game-duel.mount.innerHTML.14')} <b data-own>100</b><meter data-own-meter min="0" max="100" value="100"></meter></label></div></div>
   <div class="duel-command" data-duel-command>
    <div class="duel-menu" data-menu-main><button data-menu="fight">${_t('game-duel.mount.innerHTML.15')}</button><button data-action="guard">${_t('game-duel.mount.innerHTML.16')}</button><button data-action="focus">${_t('game-duel.mount.innerHTML.17')}</button><button data-menu="talk">${_t('game-duel.mount.innerHTML.18')}</button><button data-menu="info">${_t('game-duel.mount.innerHTML.19')}</button></div>
    <div class="duel-menu" data-menu-fight hidden><button data-action="strike">${_t('game-duel.mount.innerHTML.20')}</button><button data-action="heavy">${_t('game-duel.mount.innerHTML.21')}</button><button data-menu="back">${_t('game-duel.mount.innerHTML.22')}</button></div>
    <button class="duel-message" data-duel-message hidden><span data-duel-note role="status"></span><small data-next-cue>${_t('game-duel.mount.innerHTML.23')}</small></button>
    <button class="duel-resume" data-duel-resume hidden>${_t('game-duel.mount.innerHTML.24')}</button>
   </div>
  </div>
 </section>
 <section class="duel-result" data-duel-result hidden><strong></strong><p></p><button data-duel-done>${_t('game-duel.mount.innerHTML.25')}</button></section>
 <button data-duel-quit class="duel-quit">${_t('game-duel.mount.innerHTML.26')}</button>
 <section class="duel-confirm" data-duel-confirm hidden><div><strong>${_t('game-duel.mount.innerHTML.27')}</strong><p>${_t('game-duel.mount.innerHTML.28')}</p><button data-duel-keep>${_t('game-duel.mount.innerHTML.24')}</button><button data-duel-abandon>${_t('game-duel.mount.innerHTML.29')}</button></div></section>
 </div>`;
 const q=x=>surface.querySelector(x),intro=q('[data-duel-intro]'),play=q('[data-duel-play]'),canvas=q('canvas'),ctx=canvas.getContext('2d'),stage=q('.duel-stage'),cue=q('[data-duel-cue]'),resume=q('[data-duel-resume]'),confirm=q('[data-duel-confirm]'),msg=q('[data-duel-message]');
 if(portrait)intro.querySelector('img').src=portrait;if(background)api.backdrop(background);
 let g=createGame(random),s=g.state;const ac=new AbortController(),opts={signal:ac.signal},sound=duelSfx();
 for(const event of ['pointerdown','keydown'])api.panel.addEventListener(event,sound.unlock,{capture:true,passive:true,signal:ac.signal});
 let soundPhase='',soundRound=0,soundShot='',soundFoeContact='none',soundFoeHit=0,soundOwnHit=0;
 function syncSound(){
  if(soundRound!==s.round){soundRound=s.round;soundPhase='';soundShot='';soundFoeContact='none';soundFoeHit=0;soundOwnHit=0;}
  const stream=attackStream(s),shot=stream?.flights[0];
  if(shot){const next=(stream.own?'own':'enemy')+shot.id;if(soundShot!==next){soundShot=next;sound.play(stream.heavy?'heavy':'swing');}}
  if(s.phase==='dodge'&&soundPhase!=='dodge')sound.play('cue');
  if(s.phase==='ownImpact'&&s.foeContact==='block'&&soundFoeContact!=='block')sound.play('block');
  if(s.phase==='ownImpact'&&s.lastHit>0&&soundFoeHit===0)sound.play('hit');
  if(s.phase==='enemyAttack'&&s.enemyHit>0&&soundOwnHit===0)sound.play(s.action==='guard'?'block':'hit');
  if(s.phase==='enemy'&&soundPhase!=='enemy'&&s.enemyResult==='miss')sound.play('evade');
  soundPhase=s.phase;soundFoeContact=s.foeContact;soundFoeHit=s.lastHit;soundOwnHit=s.enemyHit;
 }
 const arena=new Image(),sprites=new Image(),reactions=new Image(),combatArt=new Image();arena.src=art('arena.webp');sprites.src=art('knights.webp');reactions.src=art('reactions.webp');combatArt.src=art('combat-reactions.webp');
 let page='intro',line=0,chars=0,shown=false,running=false,wait=false,raf=0,last=0,menu='main',info='',infoSpeaker='',infoAge=0,rendered='';
 const txt=(sel,v)=>{let el=q(sel);if(el.textContent!==String(v))el.textContent=v;};
 function sprite(side,frame,x,y,w,h,nod=0){
  const combat=(frame===2||frame===3)&&combatArt.complete&&combatArt.naturalWidth;
  const special=frame>=3&&reactions.complete&&reactions.naturalWidth;
  const atlas=combat?combatArt:special?reactions:sprites,columns=combat||special?2:3,idx=combat?(frame===3?0:1):special?frame-3:frame>=3?frame===3?2:0:frame;
  if(atlas.complete&&atlas.naturalWidth){
   const sw=atlas.naturalWidth/columns,sh=atlas.naturalHeight/2;
   const correction=combat?[[0,-1],[0,-1]]:special?[[0,0],[0,0]]:side?[[0,0],[2.5,-2],[.5,-2]]:[[0,0],[-1,-2],[1.5,-2]];
   const [dx,dy]=correction[idx];const px=x-w/2+dx*w/64,py=y-h+dy*h/64;
   const sx=idx*sw,sy=side*sh;
   if(nod>0){const cut=sh*14/64,overlap=sh*2/64;
    ctx.drawImage(atlas,sx,sy+cut,sw,sh-cut,px,py+h*cut/sh,w,h*(sh-cut)/sh);
    ctx.drawImage(atlas,sx,sy,sw,cut+overlap,px,py+nod,w,h*(cut+overlap)/sh);
   }else ctx.drawImage(atlas,sx,sy,sw,sh,px,py,w,h);
  }else{ctx.fillStyle=side?'#365d6b':'#a14c34';ctx.fillRect(x-10,y-48,20,32);ctx.fillStyle='#b7a06b';ctx.fillRect(x-8,y-62,16,14);}
 }
 // Pixel threads travel from foreground to the distant opponent (or reverse).
 // Muted warm pulses instead of high-contrast flashes.
 function threadFlight(from,to,p,heavy){
  for(let j=0;j<(heavy?3:1);j++){
   const t=Math.max(0,Math.min(1,p-j*.11));if(p<j*.11)continue;
   for(let i=0;i<5;i++){
    const z=Math.max(0,t-i*.044),x=from[0]+(to[0]-from[0])*z+(j-1)*Math.sin(z*Math.PI)*8+Math.sin(z*Math.PI)*13,y=from[1]+(to[1]-from[1])*z-Math.sin(z*Math.PI)*13;
    const size=Math.max(2,Math.round((from[2]+(to[2]-from[2])*z)*(1-i*.12)));
    ctx.fillStyle=i===0?'#e1bd75':i<3?'#b88c52':'#795532';ctx.fillRect(Math.round(x-size/2),Math.round(y-size/2),size,Math.max(2,Math.round(size*.45)));
   }
  }
 }
 function impact(x,y,hit,age,overlay=true){
  const pulse=Math.max(0,Math.sin(Math.PI*Math.min(1,age/.32)));
  if(overlay&&pulse>0){ctx.fillStyle='rgba(156,119,65,'+((hit?.13:.065)*pulse).toFixed(3)+')';ctx.fillRect(0,0,320,180);}
  const k=Math.round(8+Math.min(1,age/.45)*9);
  ctx.fillStyle=hit?'#d5a96b':'#96846b';ctx.fillRect(x-k,y-1,k*2,3);ctx.fillRect(x-1,y-k,3,k*2);
  if(hit){ctx.fillStyle='#b87846';ctx.fillRect(x-k+2,y-k+2,4,4);ctx.fillRect(x+k-5,y+k-5,4,4);}
  else{ctx.fillStyle='#b4a185';ctx.fillRect(x+12,y-15,3,3);ctx.fillRect(x-14,y-11,3,3);}
 }
 function draw(){
  ctx.imageSmoothingEnabled=false;
  // Large, cropped back-facing player and distant upright rival. Original
  // composition inspiration only; all artwork and palette are Bayeux-themed.
  ctx.fillStyle='#201710';ctx.fillRect(0,0,320,180);
  if(arena.complete&&arena.naturalWidth&&s.phase==="choose"){ctx.globalAlpha=.09;ctx.drawImage(arena,0,0,320,180);ctx.globalAlpha=1;}
  const isFoeSpeech=s.speaker==='foe'&&['foeReply','foeSpeak','windup'].includes(s.phase);
  const lineTyping=s.lineAge<duration(s.message);
  const nodPulse=(age)=>Math.round((1-Math.cos(age*14))*1.3);
  const ownNod=s.speaker==='own'&&lineTyping?nodPulse(s.lineAge):0;
  const foeNod=(isFoeSpeech&&lineTyping)||(info&&infoSpeaker==='foe'&&infoAge<duration(info))?nodPulse(info?infoAge:s.lineAge):0;
  const ownPose=(['enemyAttack','enemy'].includes(s.phase)&&s.enemyHit>0&&flashing(s))?3:Math.abs(s.offset)>2?4:s.phase==='own'?s.action==='guard'?2:s.action==='focus'?0:1:s.action==='guard'&&s.phase!=='choose'?2:0;
  const foePose=s.phase==='ownImpact'?s.foeContact==='hurt'?3:2:s.intent==='guard'?2:(['windup','dodge','enemyFlight','enemyAttack','enemy'].includes(s.phase)&&s.intent!=='focus')?1:0;
  const shift=dodgeOffset(s);
  const xf=198,yf=125,xo=130+shift,yo=330;
  ctx.fillStyle='#614832';ctx.fillRect(xf-12,yf-2,24,3);
  sprite(0,foePose,xf,yf,107,107,foeNod);
  sprite(1,ownPose,xo,yo,264,264,ownNod*1.25);
  stage.dataset.ownX=xo.toFixed(3);stage.dataset.ownY=String(yo);stage.dataset.foeX=String(xf);stage.dataset.foeY=String(yf);stage.dataset.ownSize='264';
  let fx='none',progress=0,hitIcon=false;
  if(s.phase==='own'&&attack(s.action))fx='own-flight';
  if(s.phase==='enemyFlight')fx='enemy-flight';
  const stream=attackStream(s),loop=stream?.active?stream:null;
  if(stream){progress=stream.progress;for(const shot of stream.flights){if(stream.own)threadFlight([207,132,10],[xf,72,4],shot.progress,stream.heavy);else threadFlight([xf-17,60,4],[130,123,12],shot.progress,stream.heavy);}}
  if(s.phase==='enemyAttack'){if(flashing(s)){impact(xo,121,true,s.flashAge% .55,false);hitIcon=true;fx='own-hit';}else fx='enemy-active';}
  if(s.phase==='ownImpact'){if(s.foeContact==='hurt'&&s.lastHit>0&&flashing(s)){impact(xf-4,70,true,s.flashAge% .55,false);hitIcon=true;}fx=s.foeContact==='hurt'?'foe-hit':'foe-block';}
  if(s.phase==='enemy'&&s.enemyResult){if(s.enemyHit>0&&flashing(s)){impact(xo,121,true,s.flashAge% .55,false);hitIcon=true;fx='own-hit';}else fx=s.enemyHit>0?'none':'own-miss';}
  // Tint the canvas and its surrounding letterbox together; all visible scene space pulses.
  const pulse=flashPulse(s),alpha=flashTint(pulse,window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  if(alpha>0){ctx.fillStyle=`rgba(205,145,70,${alpha.toFixed(3)})`;ctx.fillRect(0,0,320,180);}
  stage.style.backgroundColor=`rgb(${Math.round(32+173*alpha)},${Math.round(23+122*alpha)},${Math.round(16+54*alpha)})`;
  const audio=sound.info();stage.dataset.sfxPlayed=JSON.stringify(audio.played);stage.dataset.sfxState=audio.state;stage.dataset.sfxActive=String(audio.active);stage.dataset.sfxGain=String(audio.gain);
  stage.dataset.fx=fx;stage.dataset.flight=progress.toFixed(3);stage.dataset.attackLoop=loop?(loop.own?'own':'enemy'):'none';stage.dataset.loopCycle=String(loop?loop.cycle:-1);stage.dataset.flightDuration=stream?String(stream.duration):'0';stage.dataset.flightElapsed=stream?stream.elapsed.toFixed(4):'0';stage.dataset.flightStream=JSON.stringify(stream?.flights??[]);stage.dataset.nod=ownNod+','+foeNod;stage.dataset.reactions=String(!!reactions.naturalWidth);
  stage.dataset.assets=String(!!(arena.naturalWidth&&sprites.naturalWidth&&reactions.naturalWidth));stage.dataset.combatArt=String(!!combatArt.naturalWidth);stage.dataset.foeContact=s.foeContact;stage.dataset.foeDamage=String(s.lastHit);stage.dataset.phase=s.phase;stage.dataset.poses=ownPose+','+foePose;stage.dataset.points=s.score;stage.dataset.contact=String(s.contact);stage.dataset.offset=s.offset.toFixed(3);stage.dataset.held=String(s.held);stage.dataset.exposure=s.exposure.toFixed(4);stage.dataset.flashDuration=(flashing(s)?s.flashSpan:0).toFixed(3);stage.dataset.flashRemaining=(flashing(s)?s.flashSpan-s.flashAge:0).toFixed(3);stage.dataset.flashPulse=pulse.toFixed(4);stage.dataset.hitIcon=String(hitIcon);
  txt('[data-own]',s.own);q('[data-own-meter]').value=s.own;txt('[data-foe]',s.foe);q('[data-foe-meter]').value=s.foe;txt('[data-foe-energy-label]',s.foeEnergy);q('[data-foe-energy]').value=s.foeEnergy;
  txt('[data-energy-label]',s.energy);q('[data-energy]').value=s.energy;txt('[data-score-label]',s.score);q('[data-duel-score]').value=s.score;txt('[data-round]',s.round);txt('[data-mode]',s.mode);
  cue.hidden=s.phase!=='dodge'||!running;cue.dataset.held=String(s.held);
  const waiting=s.phase==='playerReport'||s.phase==='enemyReport';
  const menuActive=s.phase==='choose'&&!info;
  const menuName=menu==='fight'?'fight':'main';
  q('[data-menu-main]').hidden=!(menuActive&&menuName==='main');
  q('[data-menu-fight]').hidden=!(menuActive&&menuName==='fight');
  msg.hidden=menuActive;msg.disabled=!running||!(waiting||info);q('[data-next-cue]').hidden=!(waiting||info);
  const foeTalk=isFoeSpeech||(info&&infoSpeaker==='foe');
  q('[data-foe-stats]').hidden=foeTalk;q('[data-foe-talk]').hidden=!foeTalk;
  const raw=info||s.message,age=info?infoAge:s.lineAge;
  const shownLine=Array.from(raw).slice(0,Math.floor(age/TYPE)).join('');
  if(foeTalk)txt('[data-foe-line]',shownLine);
  txt('[data-speaker]',foeTalk?speakerName('own'):speakerName(info?infoSpeaker:s.speaker));
  const note=foeTalk?_t('game-duel.draw.note.1'):shownLine;if(rendered!==note){rendered=note;txt('[data-duel-note]',note);}
  stage.dataset.typing=String(age<duration(raw));
  for(const b of surface.querySelectorAll('[data-action]'))b.disabled=!running||s.phase!=='choose'||s.energy<ACTIONS[b.dataset.action].cost;
  for(const b of surface.querySelectorAll('[data-menu]'))b.disabled=!running||s.phase!=='choose';
 }
 function renderIntro(){intro.querySelector('p').textContent=lines[line].slice(0,Math.floor(chars));}
 function stop(){sound.silence();cancelAnimationFrame(raf);g.release();pointer=null;key=null;running=false;if(page==='play')draw();}
 function tick(ts){
  if(!running||!shown||document.hidden||!isBattleRunning()){stop();if(page==='play'){wait=true;resume.hidden=false;}return;}
  const dt=Math.max(0,Math.min(.05,(ts-last)/1000));last=ts;
  if(page==='intro'){chars=Math.min(lines[line].length,chars+dt*40);renderIntro();}
  if(page==='play'){if(info)infoAge+=dt;g.update(dt);syncSound();draw();if(s.phase==='done'){finish();return;}}
  raf=requestAnimationFrame(tick);
 }
 function start(){if(running||!shown||wait||document.hidden||!isBattleRunning()||!confirm.hidden||page==='result')return;running=true;last=performance.now();raf=requestAnimationFrame(tick);if(page==='play')draw();}
 function advanceIntro(){if(page!=='intro'||!confirm.hidden||!shown||!isBattleRunning())return;sound.play('move');if(chars<lines[line].length){chars=lines[line].length;renderIntro();return;}if(line+1<lines.length){line++;chars=0;renderIntro();return;}
  // The shared setting is latched now and never changes an in-progress match.
  const mode=api.difficulty?.()||'normal';g=createGame(random,mode);s=g.state;page='play';intro.hidden=true;play.hidden=false;wait=false;resume.hidden=true;start();draw();focusMenu();
 }
 function finish(){stop();page='result';play.hidden=true;let result=q('[data-duel-result]');result.hidden=false;result.querySelector('strong').textContent=s.result==='win'?_t('game-duel.finish.textContent.1'):_t('game-duel.finish.textContent.2');result.querySelector('p').textContent=_t('game-duel.finish.textContent.3',{mode:s.mode,round:s.round,score:s.score});q('[data-duel-quit]').hidden=true;q('[data-duel-done]').focus();}
 function choose(a){if(running&&page==='play'&&g.choose(a)){sound.play('confirm');menu='main';info='';draw();}}
 let pointer=null,key=null;
 function press(n){return running&&page==='play'&&g.press(n);}
 function release(){g.release();}
 function menuButtons(){return [...q(menu==='fight'?'[data-menu-fight]':'[data-menu-main]').querySelectorAll('button')];}
 function focusMenu(){const b=menuButtons().find(b=>!b.disabled);if(running&&s.phase==='choose'&&!info&&b)b.focus({preventScroll:true});else api.panel.focus({preventScroll:true});}
 function next(){if(!running||page!=='play')return;if(info){sound.play('move');if(infoAge<duration(info))infoAge=duration(info);else info='';draw();if(!info)focusMenu();else api.panel.focus({preventScroll:true});return;}if(g.advance()){sound.play('move');draw();if(s.phase==='done')finish();else focusMenu();}}
 function select(m){if(!running||s.phase!=='choose')return;sound.play('confirm');if(m==='fight'){menu='fight';}else if(m==='back'){menu='main';}else if(m==='talk'){infoAge=0;infoSpeaker='foe';info=g.talk();}else if(m==='info'){infoAge=0;infoSpeaker=_t('game-duel.mount.select.1');info=g.observe();}draw();focusMenu();}
 intro.addEventListener('click',advanceIntro,opts);renderIntro();
 for(const b of surface.querySelectorAll('[data-action]'))b.onclick=()=>{choose(b.dataset.action);api.panel.focus({preventScroll:true});};
 for(const b of surface.querySelectorAll('[data-menu]'))b.onclick=()=>select(b.dataset.menu);
 function pointerStart(e,n){if(pointer!==null||key!==null||!press(n))return;e.preventDefault();pointer=e.pointerId;e.currentTarget.setPointerCapture?.(e.pointerId);api.panel.focus({preventScroll:true});}
 for(const b of surface.querySelectorAll('[data-dodge]'))b.addEventListener('pointerdown',e=>pointerStart(e,Number(b.dataset.dodge)),opts);
 window.addEventListener('pointerup',e=>{if(e.pointerId===pointer){pointer=null;release();}},opts);
 window.addEventListener('pointercancel',e=>{if(e.pointerId===pointer){pointer=null;release();}},opts);
 window.addEventListener('keyup',e=>{if(e.key===key){key=null;release();}},opts);
 window.addEventListener('blur',()=>{pointer=null;key=null;release();},opts);
 msg.onclick=next;
 canvas.addEventListener('pointerdown',e=>{const r=canvas.getBoundingClientRect();pointerStart(e,e.clientX<r.left+r.width/2?-1:1);},opts);
 canvas.onclick=()=>{if(!['dodge','enemyFlight','enemyAttack'].includes(s.phase))next();};
 api.panel.addEventListener('keydown',e=>{
  if(e.repeat)return;if(page==='intro'&&['Enter',' '].includes(e.key)&&!e.target.closest('button')){e.preventDefault();advanceIntro();return;}
  if(!running||page!=='play')return;
  if(s.phase==='dodge'&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();if(key===null&&pointer===null&&press(e.key==='ArrowLeft'?-1:1))key=e.key;return;}
  if(['Enter',' '].includes(e.key)&&!e.target.closest('button')&&(!msg.hidden)){e.preventDefault();next();return;}
  if(s.phase!=='choose'||info)return;
  const buttons=menuButtons(),index=buttons.indexOf(document.activeElement);
  if(['ArrowDown','ArrowRight','ArrowUp','ArrowLeft'].includes(e.key)){e.preventDefault();e.stopPropagation();const columns=getComputedStyle(buttons[0].parentElement).gridTemplateColumns.split(/\s+/).length;const dest=menuNeighbor(buttons.map(b=>!b.disabled),columns,index,e.key);if(dest!==index)sound.play('move');buttons[dest]?.focus({preventScroll:true});return;}
  if(e.key==='Backspace'&&menu==='fight'){e.preventDefault();e.stopPropagation();select('back');return;}
  if(['Enter',' '].includes(e.key)&&(index>=0||!e.target.closest('button'))){e.preventDefault();e.stopPropagation();(buttons[index]||buttons.find(b=>!b.disabled))?.click();}
 },opts);
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&running){stop();if(page==='play'){wait=true;resume.hidden=false;}}else if(shown&&page==='intro')start();},opts);
 resume.onclick=()=>{if(isBattleRunning()){wait=false;resume.hidden=true;start();focusMenu();}};
 q('[data-duel-quit]').onclick=()=>{stop();confirm.hidden=false;};q('[data-duel-keep]').onclick=()=>{confirm.hidden=true;start();};q('[data-duel-abandon]').onclick=()=>api.abandon();q('[data-duel-done]').onclick=()=>api.complete(duelReward(s));
 return {resume(){shown=true;if(page==='play'){wait=true;resume.hidden=false;draw();}else start();},suspend(){shown=false;stop();},interrupt(dismiss){stop();if(page==='play'){wait=true;resume.hidden=false;}dismiss();},destroy(){stop();sound.close();ac.abort();}};
 }};
}
window.KnightDuel={entry,duelReward,createGame,dodgeOffset,MODES,hitTail,flashing,flashPulse,flashTint,menuNeighbor,foeResponse,attackLoop,attackStream,duelSample,duelLimitCurve};
})();
