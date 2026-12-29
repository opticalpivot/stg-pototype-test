/* Nagakute playtest adapter: owns no campaign or battle state. */
(function(root){
'use strict';
if(typeof require==='function'){require('../shared/i18n/i18n.js');require('../shared/i18n/zh-Hant/game-rice.js');}
const t=(key,params)=>(root.I18N||globalThis.I18N).t('rice.'+key,params);
let riceFlightEnabled=true;
const FLIGHT_MS=560, LIMIT=60000, LEAD=1750, OVERHOLD=620;
const DIFFICULTY={easy:{beat:440,late:1080,gap:320,repeat:280,pace:1.12,patience:1.18,spread:0},normal:{beat:330,late:820,gap:255,repeat:260,pace:1,patience:1,spread:.18},hard:{beat:220,late:590,gap:230,repeat:230,pace:.90,patience:.90,spread:.30}};
const HIT_MS=680, RETURN_MS=1400, LANDING_MS=300;
const stages=[
 {name:t('stage1'),from:0,every:2300,patience:3100,pattern:[[0],[1],[2],[0,0,0],[1],[2]]},
 {name:t('stage2'),from:20000,every:2200,patience:2350,pattern:[[1,1,1,1],[0,2],[2,2,2],[0,1,1],[1,2,2,2]]},
 {name:t('stage3'),from:40000,every:2050,patience:1910,pattern:[[0,0,0,0,0,1],[2,2,2,2],[1,1,1,1,2],[0,2,2,2,2],[0,1,2]]}
];
const story=[t('story1'),t('story2'),t('story3')];
const endLines=[t('end0'),t('end1'),t('end2'),t('end3')];
function makeEvents(tuning,random){
 return stages.flatMap((w,i)=>{
  const end=stages[i+1]?.from??LIMIT-2800,every=Math.round(w.every*tuning.pace);
  // First wave teaches the familiar 1-2-3; later waves rotate and mirror the short/long queues.
  const shift=i?Math.floor(random()*3):0,offset=i?Math.floor(random()*w.pattern.length):0;
  return Array.from({length:Math.ceil((end-w.from-LEAD)/every)},(_,k)=>
    ({at:w.from+LEAD+k*every,lanes:w.pattern[(k+offset)%w.pattern.length].map(l=>(l+shift)%3),patience:Math.round(w.patience*tuning.patience)}));
 });
}
const margins={early:t('early'),late:t('late'),extra:t('extra'),miss:t('miss')};
function runnerProgress(p,clock){return Math.min(1,Math.max(0,(clock-p.startAt)/p.travel));}
function round(difficulty='normal',random=()=>0){
 const tuning=DIFFICULTY[difficulty]||DIFFICULTY.normal,events=makeEvents(tuning,random),max=events.reduce((n,e)=>n+e.lanes.length,0);
 // Assign each runner one fixed speed. Their departure varies, not the established pickup order.
 const lookAhead=Math.ceil(LEAD/(1-tuning.spread));
 const previousStart=[-Infinity,-Infinity,-Infinity];
 events.forEach(e=>{const counts=[0,0,0];e.runners=e.lanes.map(i=>{
  const at=e.at+counts[i]++*tuning.gap,wanted=Math.round(LEAD/(1+(random()*2-1)*tuning.spread));
  const startAt=Math.min(at-1,Math.max(0,at-wanted,previousStart[i]+30));previousStart[i]=startAt;
  return {i,at,startAt,travel:at-startAt};
 });});
 let clock=0,next=0,score=0,misses=0,streak=0,best=0,penalties=0,perfect=0,served=0;
 const lanes=[[],[],[]], feedback=[];
 function penalize(i,type){
  score=Math.max(0,score-1);penalties++;streak=0;
  if(type==='miss')misses++;
  feedback.push({i,type});
 }
 function expire(at){lanes.forEach((lane,i)=>{while(lane[0]&&lane[0].until<=at){lane.shift();penalize(i,'miss');}});}
 return {
  get clock(){return clock;},get score(){return score;},get misses(){return misses;},get penalties(){return penalties;},get lanes(){return lanes;},
  get streak(){return streak;},get best(){return best;},
  get max(){return max;},get tuning(){return tuning;},get served(){return served;},get perfect(){return perfect;},get rating(){return Math.min(100,Math.max(0,Math.round((score*70+Math.min(score,perfect)*30)/max)));},
  get stage(){return stages[clock>=40000?2:clock>=20000?1:0].name;},
  get ended(){return clock>=LIMIT;},
  feedback(){return feedback.splice(0);},
  extra(i){if(!this.ended)penalize(i,'extra');},
  ready(i){return !this.ended&&lanes[i]?.[0]?.at<=clock;},
  step(ms){
   const to=Math.min(LIMIT,clock+Math.max(0,ms));
   while(events[next]?.at-lookAhead<=to){
    const e=events[next++];expire(Math.max(0,e.at-lookAhead));
    e.runners.forEach(({i,at,startAt,travel},j)=>{
     lanes[i].push({at,startAt,travel,until:Math.min(LIMIT,at+e.patience),id:next*8+j});
    });
   }
   expire(to);clock=to;
  },
  serve(i){
   if(this.ended||!lanes[i])return false;
   const s=lanes[i][0];
   if(!s||clock<s.startAt){penalize(i,'extra');return false;}
   if(!this.ready(i)){
    // An early throw ends this runner's attempt without also charging a missed pickup.
    lanes[i].shift();penalize(i,'early');return false;
   }
   lanes[i].shift();
   if(clock-s.at>tuning.late){penalize(i,'late');return true;}
   score++;served++;
   const onBeat=clock-s.at<=tuning.beat;
   if(onBeat){perfect++;streak++;best=Math.max(best,streak);}else streak=0;
   feedback.push({i,type:onBeat?'beat':'served'});return true;
  }
 };
}
// Sound effects (#28): synthesized here, sharing the stg-sfx switch and volume with the rest of the game.
// Same instruments as this campaign's battle set: koto, shime-daiko, shinobue. Short, so every press answers at once.
// [start, voice, frequency, seconds, level]
const SOUNDS={
 serve:[[0,'koto',587.33,.16,.2]],
 beat:[[0,'koto',587.33,.14,.17],[.07,'koto',880,.22,.2]],
 late:[[0,'koto',392,.2,.15]],
 fault:[[0,'drum',190,.2,.34]],
 wave:[[0,'wood',820,.1,.2],[.18,'wood',820,.1,.2]],
 done:[[0,'fue',587.33,.3,.14],[.26,'fue',783.99,.3,.14],[.52,'fue',880,.8,.14]]
};
// Campaign reward (#29): finishing counts, win or lose; the score sets the tier.
function reward(n){return {tier:n.rating>=70?3:n.rating>=40?2:1,line:t('reward')};}
function entry({delay=7,background,portrait,isBattleRunning}){
 return {title:t('title'),delay,notify:true,waitLabel:t('wait'),mount(surface,api){
  api.backdrop(background);
  surface.innerHTML=`<div class="rice-card">
   <div data-rice-intro tabindex="0" aria-label="${t('talkLabel')}">
    <div class="karin-cast" aria-hidden="true"></div><div class="karin-script"><strong class="karin-name">${t('karin')}</strong>
    <small class="rice-fiction">${t('fiction')}</small><p></p><span class="karin-reader" aria-live="polite"></span><small class="karin-cue"></small></div>
   </div>
   <div data-rice-play hidden>
    <div class="rice-status"><strong data-rice-wave></strong><span data-rice-time></span></div>
    <label class="rice-score">${t('score')} <meter data-rice-score min="0"></meter> <b data-rice-points></b></label>
    <div class="rice-board"><div class="rice-lanes" aria-label="${t('board')}"></div><div class="rice-cook" aria-hidden="true"><i class="rice-karin"></i><i class="rice-karin-throw"></i></div><div class="rice-flights" aria-hidden="true"></div></div>
    <div class="rice-controls"><span data-rice-hint aria-live="polite"></span><span class="rice-counters"><b data-rice-streak></b><b data-rice-errors></b></span><button data-rice-motion type="button" aria-label="${t('motionLabel')}" aria-pressed="true">${t('motionOn')}</button><button data-rice-resume type="button" hidden>${t('resume')}</button><button data-rice-back type="button" hidden>${t('back')}</button></div>
   </div>
   <div data-rice-result hidden><div class="rice-end"><img class="rice-end-portrait" alt=""><div><strong>${t('karin')}</strong><p data-rice-end-line></p><p data-rice-final></p><button type="button" data-rice-done>${t('done')}</button></div></div></div>
   <button type="button" class="rice-quit" data-rice-quit>${t('quit')}</button>
   <div data-rice-confirm hidden><p>${t('confirm')}</p><button type="button" data-rice-cancel>${t('keep')}</button> <button type="button" data-rice-leave>${t('leave')}</button></div>
  </div>`;
  const q=s=>surface.querySelector(s), n=round(api.difficulty?.()||'normal',Math.random), ctl=new AbortController(), opts={signal:ctl.signal}, held=new Map(), transient=new Map();
  const intro=q('[data-rice-intro]'), play=q('[data-rice-play]'), result=q('[data-rice-result]'), confirm=q('[data-rice-confirm]');
  const close=api.panel.querySelector('[data-close]');
  const cook=q('.rice-karin'),flights=q('.rice-flights'),traces=[];
  const svgNS='http://www.w3.org/2000/svg';
  const motionButton=q('[data-rice-motion]');
  const showFlightPreference=()=>{
   motionButton.setAttribute('aria-pressed',String(riceFlightEnabled));
   motionButton.textContent=t(riceFlightEnabled?'motionOn':'motionOff');
  };
  showFlightPreference();
  motionButton.onclick=()=>{riceFlightEnabled=!riceFlightEnabled;showFlightPreference();};
  const sound=root.SideGameSfx.create(SOUNDS);let wave=n.stage;
  for(const type of ['pointerdown','keydown'])surface.addEventListener(type,sound.unlock,{...opts,capture:true,passive:true});
  const ring=id=>{sound.play(id);surface.dataset.sfxPlayed=JSON.stringify(sound.played);};
  let phase='intro',line=0,letters=0,typing=0,shown=false,running=false,af=0,last=0,pose=null,poseBase=null;
  if(portrait){const pic=document.createElement('img');pic.alt='';pic.src=portrait;intro.querySelector('.karin-cast').append(pic);q('.rice-end-portrait').src=portrait;}else q('.rice-end-portrait').hidden=true;
  const lanes=[t('lane1'),t('lane2'),t('lane3')].map((label,i)=>{
   const b=document.createElement('button');b.type='button';b.dataset.riceLane=String(i);b.setAttribute('aria-label',t('laneHold',{lane:label}));
   b.innerHTML='<i class="rice-track" aria-hidden="true"></i><span class="rice-soldiers" aria-hidden="true"></span><i class="rice-ring" aria-hidden="true"></i><i class="rice-table" aria-hidden="true"></i><span class="rice-key">'+(i+1)+'</span><span class="rice-effects" aria-hidden="true"></span><span class="rice-queue" aria-hidden="true"></span>';
   b.addEventListener('pointerdown',e=>{if(e.button!==0||!running)return;e.preventDefault();b.focus({preventScroll:true});b.setPointerCapture(e.pointerId);hold('p'+e.pointerId,i);},opts);
   for(const event of ['pointerup','pointercancel','lostpointercapture']) b.addEventListener(event,e=>held.delete('p'+e.pointerId),opts);
   b.onclick=e=>{if(e.detail===0)serve(i);};q('.rice-lanes').append(b);
   return {b,queue:b.querySelector('.rice-queue'),cast:b.querySelector('.rice-soldiers'),effects:b.querySelector('.rice-effects'),actors:new Map(),flash:0,fail:0};
  });
  q('[data-rice-score]').max=100;
  const clearMotion=()=>{
   pose?.cancel();poseBase?.cancel();flights.replaceChildren();traces.length=0;transient.clear();
   for(const l of lanes){l.effects.replaceChildren();l.flash=l.fail=0;}
  };
  const stop=()=>{running=false;cancelAnimationFrame(af);af=0;clearTimeout(typing);typing=0;held.clear();clearMotion();};
  function write(){
   const chars=Array.from(story[line]);intro.querySelector('p').textContent=chars.slice(0,letters).join('');
   intro.querySelector('.karin-cue').textContent=t(letters<chars.length?'tapFull':line===story.length-1?'tapStart':'tapNext');
   if(shown&&!document.hidden&&confirm.hidden&&phase==='intro'&&!typing&&letters<chars.length)
    typing=setTimeout(()=>{typing=0;letters++;write();},29);
  }
  function say(){intro.querySelector('.karin-reader').textContent=story[line];write();}
  function progress(){
   if(!shown||phase!=='intro'||!confirm.hidden)return;
   if(letters<Array.from(story[line]).length){clearTimeout(typing);typing=0;letters=Array.from(story[line]).length;write();return;}
   if(line<story.length-1){line++;letters=0;say();return;}
   phase='play';draw();start();if(running)lanes[0].b.focus({preventScroll:true});
  }
  intro.onclick=progress;
  intro.onkeydown=e=>{if(!e.repeat&&(e.key==='Enter'||e.key===' ')){e.preventDefault();progress();}};
  function draw(){
   intro.hidden=phase!=='intro'||!confirm.hidden;play.hidden=phase!=='play'||!confirm.hidden;result.hidden=phase!=='result'||!confirm.hidden;
   q('[data-rice-quit]').hidden=phase==='result'||!confirm.hidden;
   if(phase==='intro'){write();return;}
   if(phase==='result'){q('[data-rice-end-line]').textContent=endLines[n.rating<40?0:n.rating<70?1:n.rating<90?2:3];q('[data-rice-final]').textContent=t('result',{rating:n.rating,served:n.served,max:n.max,best:n.best,errors:n.penalties});return;}
   for(const [el,until] of transient)if(n.clock>=until){el.remove();transient.delete(el);}
   const battle=isBattleRunning();
   q('[data-rice-wave]').textContent=n.stage;
   q('[data-rice-time]').textContent=t('seconds',{count:Math.ceil((LIMIT-n.clock)/1000)});
   q('[data-rice-score]').value=n.rating;q('[data-rice-score]').dataset.net=String(n.score);
   q('[data-rice-points]').textContent=n.rating+' / 100';
   q('[data-rice-streak]').textContent=n.streak?t('streak',{count:n.streak}):'';
   q('[data-rice-errors]').textContent=n.penalties?t('errors',{count:n.penalties}):'';
   const hint=t(running?'hintRun':battle?'hintKept':'hintPaused');
   if(q('[data-rice-hint]').textContent!==hint)q('[data-rice-hint]').textContent=hint;
   q('[data-rice-resume]').hidden=running||!battle;q('[data-rice-back]').hidden=running||battle;
   lanes.forEach(({b,queue,cast,actors,flash,fail},i)=>{
    const people=n.lanes[i],first=people[0],ready=!!first&&first.at<=n.clock;
    b.disabled=!running;b.toggleAttribute('data-waiting',ready);
    b.toggleAttribute('data-beat',ready&&n.clock-first.at<=n.tuning.beat);
    b.toggleAttribute('data-hit',flash>n.clock);
    b.toggleAttribute('data-error',fail>n.clock);
    b.style.setProperty('--patience',ready?Math.max(0,(first.until-n.clock)/(first.until-first.at)):0);
    const queued=people.filter(p=>p.at<=n.clock).length;
    queue.textContent=queued?t('queued',{count:queued}):people.some(p=>p.startAt<=n.clock)?t('coming'):'';
    for(const [id,actor] of actors)if(!people.some(p=>p.id===id)){actor.remove();actors.delete(id);}
    people.forEach((p,k)=>{
     if(n.clock<p.startAt)return;
     if(!actors.has(p.id)){const el=document.createElement('i');el.className='rice-soldier';el.dataset.tint=String(p.id%3);el.dataset.travel=String(p.travel);cast.append(el);actors.set(p.id,el);}
     const journey=runnerProgress(p,n.clock);
     const el=actors.get(p.id);
     const target=Math.min(journey,1-Math.min(k,5)*.155);
     // Once a runner is queued, only walk the remaining distance at that same fixed speed.
     const z=el._riceZ===undefined?target:Math.min(target,el._riceZ+Math.max(0,n.clock-el._riceClock)/p.travel);
     el._riceZ=z;el._riceClock=n.clock;
     el.style.top=(19+z*57)+'%';
     el.style.left=(50+(k===0?0:k%2?7:-7))+'%';
     el.style.setProperty('--size',.39+.62*z);
     el.style.setProperty('--stride',p.at>n.clock?(Math.floor(n.clock/92+p.id)%2?'2px':'-2px'):'0px');
     el.style.zIndex=String(Math.round(z*20));
    });
   });
  }
  function tick(t){
   if(!running||!shown||document.hidden||!isBattleRunning()){stop();draw();return;}
   n.step(Math.min(120,t-last));last=t;
   if(n.ended){showFeedback();stop();phase='result';ring('done');draw();q('[data-rice-done]').focus();return;}
   if(n.stage!==wave){wave=n.stage;ring('wave');}
   const repeated=new Set();
   for(const [key,h] of held)if(n.clock>=h.next&&!repeated.has(h.i)){
    repeated.add(h.i);
    if(n.ready(h.i)){n.serve(h.i);h.next=n.clock+n.tuning.repeat;h.last=n.clock;}
    else if(n.clock-h.last>=OVERHOLD){n.extra(h.i);held.delete(key);}
   }
   showFeedback();draw();af=requestAnimationFrame(tick);
  }
  function start(){if(!shown||document.hidden||!isBattleRunning()||!confirm.hidden||running)return;running=true;last=performance.now();draw();af=requestAnimationFrame(tick);}
  function toss(i){
   const ball=document.createElement('i');
   ball.className='rice-ball rice-flight';
   const shape=document.createElement('span');shape.className='rice-spin';ball.append(shape);
   const w=flights.clientWidth,h=flights.clientHeight;
   const startX=Math.round(w*.538),startY=Math.round(h*.848);
   const endX=Math.round(w*(i+.5)/3),endY=Math.round(h*.666);
   const lift=Math.round(Math.max(38,Math.min(83,h*.22)));
   const reduced=!riceFlightEnabled;
   const trace=document.createElementNS(svgNS,'svg');
   trace.setAttribute('class','rice-trace');
   trace.setAttribute('viewBox','0 0 '+w+' '+h);
   trace.dataset.lane=String(i);
   const midX=(startX+endX)/2,controlY=(startY+endY)/2-2*lift;
   const route='M '+startX+' '+startY+' Q '+midX+' '+controlY+' '+endX+' '+endY;
   for(const style of ['outline','light']){
    const stroke=document.createElementNS(svgNS,'path');
    stroke.setAttribute('d',route);stroke.setAttribute('class','rice-trace-'+style);
    trace.append(stroke);
   }
   traces[i]?.remove();
   traces[i]=trace;
   flights.prepend(trace);
   const fade=trace.animate([{opacity:.9,offset:0},{opacity:.85,offset:.63},{opacity:0,offset:1}],{duration:reduced?900:870});
   fade.onfinish=()=>{trace.remove();if(traces[i]===trace)traces[i]=null;};
   ball.dataset.lane=String(i);
   flights.append(ball);
   let flight;
   if(reduced){
    ball.dataset.static='';ball.style.left=endX+'px';ball.style.top=endY+'px';
    flight=ball.animate([{opacity:1},{opacity:.95,offset:.8},{opacity:0}],{duration:FLIGHT_MS});
   }else{
    // Sample a fixed parabola in time, including the short center-table throw.
    const frames=Array.from({length:25},(_,f)=>{
     const t=f/24, x=startX+(endX-startX)*t;
     const y=startY+(endY-startY)*t-4*lift*t*(1-t);
     return {transform:'translate3d('+x+'px,'+y+'px,0) translate(-50%,-50%)'};
    });
    const degrees=i===0?-360:360;
    const spin=shape.animate([{transform:'rotate(0deg)'},{transform:'rotate('+degrees+'deg)'}],{duration:FLIGHT_MS});
    flight=ball.animate(frames,{duration:FLIGHT_MS});
    spin.startTime=flight.startTime=document.timeline.currentTime;
   }
   flight.onfinish=()=>{
    if(!ball.isConnected)return;
    ball.remove();
    const ring=document.createElement('i');
    ring.className='rice-landing';ring.dataset.lane=String(i);
    ring.style.left=endX+'px';ring.style.top=endY+'px';
    flights.append(ring);
    transient.set(ring,n.clock+LANDING_MS);
   };
   pose?.cancel();poseBase?.cancel();
   // One held release drawing, then back to the idle drawing; no tween between sprites.
   poseBase=cook.animate([{opacity:0},{opacity:0}],{duration:116});
   // The release sprite is on the sibling so the idle sprite can disappear completely.
   pose=q('.rice-karin-throw').animate([{opacity:1},{opacity:1}],{duration:116});
  }
  function showFeedback(){
   const results=n.feedback();
   // One sound per moment, so simultaneous lanes do not pile up: a mistake outranks a catch.
   if(results.length)ring(results.some(r=>r.type in margins&&r.type!=='late')?'fault':results.some(r=>r.type==='late')?'late':results.some(r=>r.type==='beat')?'beat':'serve');
   for(const {i,type} of results){
    const lane=lanes[i], error=type in margins;
    const caught=!error||type==='late';
    if(type!=='miss')toss(i);
    if(error)lane.fail=n.clock+240;else lane.flash=n.clock+210;
    const effect=document.createElement('span');
    effect.className='rice-hit';effect.toggleAttribute('data-error',error);
    if(caught){
     effect.setAttribute('data-caught','');
     effect.innerHTML='<i class="rice-soldier rice-catch"></i><i class="rice-soldier rice-return"></i><i class="rice-joy">✦</i>';
    }
    const label=document.createElement('b');
    label.textContent=error?t('minus',{reason:margins[type]}):t(type==='beat'?'beat':'caught');
    effect.append(label);lane.effects.append(effect);
    // CSS animationend may never fire (for example, when motion is reduced).
    transient.set(effect,n.clock+(caught?RETURN_MS:HIT_MS));
   }
  }
  function serve(i){
   if(!running||!shown||document.hidden||!isBattleRunning())return false;
   const valid=n.serve(i);showFeedback();draw();return valid;
  }
  function hold(key,i){
   if(!running||held.has(key)||[...held.values()].some(h=>h.i===i))return;
   // Register one press now; keep repeats eligible while the next runner in a group arrives.
   // An invalid initial press is already penalized once.
   if(serve(i))held.set(key,{i,next:n.clock+n.tuning.repeat,last:n.clock});
  }
  q('[data-rice-resume]').onclick=start;q('[data-rice-back]').onclick=api.hide;q('[data-rice-done]').onclick=()=>api.complete(reward(n));
  q('[data-rice-quit]').onclick=()=>{confirm.hidden=false;stop();draw();q('[data-rice-cancel]').focus();};
  q('[data-rice-cancel]').onclick=()=>{confirm.hidden=true;draw();if(phase==='intro')intro.focus();else q('[data-rice-resume]').focus();};
  q('[data-rice-leave]').onclick=()=>api.abandon();
  const keyLane=e=>/^Numpad[123]$/.test(e.code)?Number(e.code.at(-1))-1:/^[123]$/.test(e.key)?Number(e.key)-1:-1;
  // The live round accepts lane keys even if focus moved off the panel (e.g. after a report).
  document.addEventListener('keydown',e=>{
   if(!running||!shown||phase!=='play'||e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey)return;
   if(e.target?.closest?.('input, textarea, select')||e.target?.isContentEditable)return;
   const i=keyLane(e);if(i<0)return;
   e.preventDefault();sound.unlock();
   if(!e.repeat)hold('k'+(e.code||e.key),i);
  },{...opts,capture:true});
  window.addEventListener('keyup',e=>held.delete('k'+(e.code||e.key)),opts);
  window.addEventListener('blur',()=>held.clear(),opts);
  document.addEventListener('visibilitychange',()=>{if(document.hidden){stop();draw();}else if(phase==='intro')write();},opts);
  return {
   resume(){shown=true;api.panel.dataset.rice='true';close.textContent=t('back');draw();if(phase==='intro')say();},
   suspend(){shown=false;stop();delete api.panel.dataset.rice;close.textContent=t('close');},
   interrupt(dismiss){stop();dismiss();},
   destroy(){stop();ctl.abort();sound.close();delete api.panel.dataset.rice;}
  };
 }};
}
const api={entry,round,runnerProgress,reward};
if(typeof module==='object'&&module.exports)module.exports=api;else root.RiceLanes=api;
})(typeof self==='undefined'?globalThis:self);
