/* Nagakute playtest adapter: owns no campaign or battle state. */
(function(root){
'use strict';
const LIMIT=60000;
const stages=[
 {name:'第一波・暖身',from:0,every:2400,patience:2700,pattern:[[0],[1],[2],[0,0],[1],[2]]},
 {name:'第二波・交錯',from:20000,every:2100,patience:1800,pattern:[[1],[0,2],[2,2],[0,1],[1,2]]},
 {name:'第三波・趕著歸隊',from:40000,every:1750,patience:1400,pattern:[[0,1],[2,2],[1,1,2],[0,2],[0,1,2]]}
];
const story=[
 '這幾天大家輪著守陣，飯常常才端上來，人又被叫走了。',
 '我把飯糰備好了。看誰先走到桌邊，點那整條路就能送一份。',
 '同一排擠了好幾個人就按住連送。桌邊亮起時出手最漂亮，但也別讓其他排等太久。'
];
const LEAD=1350, BEAT=300, REPEAT=340;
const events=stages.flatMap((w,i)=>{
 const end=stages[i+1]?.from??LIMIT-1500;
 return Array.from({length:Math.ceil((end-w.from-LEAD)/w.every)},(_,k)=>
   ({at:w.from+LEAD+k*w.every,lanes:w.pattern[k%w.pattern.length],patience:w.patience}));
});
function round(){
 let clock=0,next=0,score=0,misses=0,streak=0,best=0;
 const lanes=[[],[],[]];
 function expire(at){for(const lane of lanes)while(lane[0]&&lane[0].until<=at){lane.shift();misses++;streak=0;}}
 return {
  get clock(){return clock;},get score(){return score;},get misses(){return misses;},get lanes(){return lanes;},
  get streak(){return streak;},get best(){return best;},
  get max(){return events.reduce((n,e)=>n+e.lanes.length,0);},
  get stage(){return stages[clock>=40000?2:clock>=20000?1:0].name;},
  get ended(){return clock>=LIMIT;},
  step(ms){
   const to=Math.min(LIMIT,clock+Math.max(0,ms));
   while(events[next]?.at-LEAD<=to){
    const e=events[next++];expire(e.at-LEAD);
    const counts=[0,0,0];
    e.lanes.forEach((i,j)=>{
     const at=e.at+counts[i]++*460;
     lanes[i].push({at,until:at+e.patience,id:next*4+j});
    });
   }
   expire(to);clock=to;
  },
  serve(i){
   const s=lanes[i]?.[0];if(this.ended||!s||s.at>clock)return false;
   lanes[i].shift();score++;
   const onBeat=clock-s.at<=BEAT;
   if(onBeat){streak++;best=Math.max(best,streak);}else streak=0;
   return onBeat?'beat':'served';
  }
 };
}

function entry({delay=7,background,portrait,isBattleRunning}){
 return {title:'飯糰三路',delay,notify:true,waitLabel:'戰役開始後開放：飯糰三路',mount(surface,api){
  api.backdrop(background);
  surface.innerHTML=`<div class="rice-card">
   <div data-rice-intro tabindex="0" aria-label="夏凜的對話。點按場景、空白鍵或 Enter 推進">
    <div class="karin-cast" aria-hidden="true"></div><div class="karin-script"><strong class="karin-name">夏凜</strong>
    <small class="rice-fiction">營地想像・非史實重現</small><p></p><span class="karin-reader" aria-live="polite"></span><small class="karin-cue"></small></div>
   </div>
   <div data-rice-play hidden>
    <div class="rice-status"><strong data-rice-wave></strong><span data-rice-time></span></div>
    <label class="rice-score">飯糰分數 <meter data-rice-score min="0"></meter> <b data-rice-points></b></label>
    <div class="rice-board"><div class="rice-cook"><i class="rice-karin" aria-hidden="true"></i><span>夏凜</span></div><div class="rice-lanes" aria-label="三條領飯隊伍"></div></div>
    <div class="rice-controls"><span data-rice-hint aria-live="polite"></span><b data-rice-streak></b><button data-rice-resume type="button" hidden>繼續送飯</button><button data-rice-back type="button" hidden>回戰場</button></div>
   </div>
   <div data-rice-result hidden><strong>本輪完成</strong><p data-rice-final></p><button type="button" data-rice-done>返回戰場</button></div>
   <button type="button" class="rice-quit" data-rice-quit>放棄小遊戲</button>
   <div data-rice-confirm hidden><p>放棄後不會保留這一輪。</p><button type="button" data-rice-cancel>保留進度</button> <button type="button" data-rice-leave>確認放棄</button></div>
  </div>`;
  const q=s=>surface.querySelector(s), n=round(), ctl=new AbortController(), opts={signal:ctl.signal}, held=new Map();
  const intro=q('[data-rice-intro]'), play=q('[data-rice-play]'), result=q('[data-rice-result]'), confirm=q('[data-rice-confirm]');
  const close=api.panel.querySelector('[data-close]');
  let phase='intro',line=0,letters=0,typing=0,shown=false,running=false,af=0,last=0;
  if(portrait){const pic=document.createElement('img');pic.alt='';pic.src=portrait;intro.querySelector('.karin-cast').append(pic);}
  const lanes=['上路','中路','下路'].map((label,i)=>{
   const b=document.createElement('button');b.type='button';b.dataset.riceLane=String(i);b.setAttribute('aria-label',label+'，按住連送');
   b.innerHTML='<span class="rice-key">'+(i+1)+'</span><i class="rice-table" aria-hidden="true"></i><i class="rice-ring" aria-hidden="true"></i><span class="rice-soldiers" aria-hidden="true"></span><span class="rice-effects" aria-hidden="true"></span><span class="rice-queue" aria-hidden="true"></span>';
   b.addEventListener('pointerdown',e=>{if(e.button!==0||!running)return;e.preventDefault();b.focus({preventScroll:true});b.setPointerCapture(e.pointerId);hold('p'+e.pointerId,i);},opts);
   for(const event of ['pointerup','pointercancel','lostpointercapture']) b.addEventListener(event,e=>held.delete('p'+e.pointerId),opts);
   b.onclick=e=>{if(e.detail===0)serve(i);};q('.rice-lanes').append(b);
   return {b,queue:b.querySelector('.rice-queue'),cast:b.querySelector('.rice-soldiers'),effects:b.querySelector('.rice-effects'),actors:new Map(),flash:0};
  });
  q('[data-rice-score]').max=n.max;
  const stop=()=>{running=false;cancelAnimationFrame(af);af=0;clearTimeout(typing);typing=0;held.clear();};
  function write(){
   const chars=Array.from(story[line]);intro.querySelector('p').textContent=chars.slice(0,letters).join('');
   intro.querySelector('.karin-cue').textContent=letters<chars.length?'點畫面顯示全文':line===story.length-1?'點畫面開始 ▸':'點畫面繼續 ▸';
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
   if(phase==='result'){q('[data-rice-final]').textContent='本輪 '+n.score+' 分／'+n.max+' 份；最長準拍 '+n.best+' 連。';return;}
   const battle=isBattleRunning();
   q('[data-rice-wave]').textContent=n.stage;
   q('[data-rice-time]').textContent=Math.ceil((LIMIT-n.clock)/1000)+' 秒';
   q('[data-rice-score]').value=n.score;
   q('[data-rice-points]').textContent=n.score+' / '+n.max;
   q('[data-rice-streak]').textContent=n.streak?'準拍 ×'+n.streak:'';
   const hint=running?'亮起就送。點整條路或按住連送（1／2／3）。':battle?'進度已保留。':'戰役已暫停，先回戰場。';
   if(q('[data-rice-hint]').textContent!==hint)q('[data-rice-hint]').textContent=hint;
   q('[data-rice-resume]').hidden=running||!battle;q('[data-rice-back]').hidden=running||battle;
   lanes.forEach(({b,queue,cast,actors,flash},i)=>{
    const people=n.lanes[i],first=people[0],ready=!!first&&first.at<=n.clock;
    b.disabled=!running;b.toggleAttribute('data-waiting',ready);
    b.toggleAttribute('data-beat',ready&&n.clock-first.at<=BEAT);
    b.toggleAttribute('data-hit',flash>n.clock);
    b.style.setProperty('--patience',ready?Math.max(0,(first.until-n.clock)/(first.until-first.at)):0);
    const queued=people.filter(p=>p.at<=n.clock).length;
    queue.textContent=queued?queued+' 人等候':people.length?'走近中':'';
    for(const [id,actor] of actors)if(!people.some(p=>p.id===id)){actor.remove();actors.delete(id);}
    people.forEach((p,k)=>{
     if(!actors.has(p.id)){const el=document.createElement('i');el.className='rice-soldier';el.dataset.tint=String(p.id%3);cast.append(el);actors.set(p.id,el);}
     const journey=Math.min(1,Math.max(0,(n.clock-p.at+LEAD)/LEAD));
     const el=actors.get(p.id);
     el.style.left=Math.max(24+Math.min(k,4)*12,96-72*journey)+'%';
     el.style.setProperty('--bob',p.at>n.clock&&Math.floor(n.clock/110)%2?'2px':'0px');
    });
   });
  }
  function tick(t){
   if(!running||!shown||document.hidden||!isBattleRunning()){stop();draw();return;}
   n.step(Math.min(120,t-last));last=t;
   if(n.ended){stop();phase='result';draw();q('[data-rice-done]').focus();return;}
   const repeated=new Set();
   for(const h of held.values())if(n.clock>=h.next){h.next=n.clock+REPEAT;if(!repeated.has(h.i)){repeated.add(h.i);serve(h.i,false);}}
   draw();af=requestAnimationFrame(tick);
  }
  function start(){if(!shown||document.hidden||!isBattleRunning()||!confirm.hidden||running)return;running=true;last=performance.now();draw();af=requestAnimationFrame(tick);}
  function serve(i,redraw=true){
   if(!running||!shown||document.hidden||!isBattleRunning())return;
   const hit=n.serve(i);if(!hit)return;
   const lane=lanes[i];lane.flash=n.clock+215;
   const effect=document.createElement('span');
   effect.className='rice-hit';effect.innerHTML='<i class="rice-soldier"></i><i class="rice-ball"></i><b></b>';
   effect.querySelector('b').textContent=hit==='beat'?'✦ 準拍 +1':'+1';
   lane.effects.append(effect);
   effect.onanimationend=e=>{if(e.target===effect)effect.remove();};
   if(redraw)draw();
  }
  function hold(key,i){if(!running||held.has(key))return;held.set(key,{i,next:n.clock+REPEAT});serve(i);}
  q('[data-rice-resume]').onclick=start;q('[data-rice-back]').onclick=api.hide;q('[data-rice-done]').onclick=api.complete;
  q('[data-rice-quit]').onclick=()=>{confirm.hidden=false;stop();draw();q('[data-rice-cancel]').focus();};
  q('[data-rice-cancel]').onclick=()=>{confirm.hidden=true;draw();if(phase==='intro')intro.focus();else q('[data-rice-resume]').focus();};
  q('[data-rice-leave]').onclick=()=>api.abandon();
  api.panel.addEventListener('keydown',e=>{if(phase==='play'&&/^[123]$/.test(e.key)){e.preventDefault();if(!e.repeat)hold('k'+e.key,+e.key-1);}},opts);
  window.addEventListener('keyup',e=>held.delete('k'+e.key),opts);
  window.addEventListener('blur',()=>held.clear(),opts);
  document.addEventListener('visibilitychange',()=>{if(document.hidden){stop();draw();}else if(phase==='intro')write();},opts);
  return {
   resume(){shown=true;api.panel.dataset.rice='true';close.textContent='回戰場';draw();if(phase==='intro')say();},
   suspend(){shown=false;stop();delete api.panel.dataset.rice;close.textContent='收起';},
   interrupt(dismiss){stop();for(const l of lanes)l.effects.replaceChildren();dismiss();},
   destroy(){stop();ctl.abort();delete api.panel.dataset.rice;}
  };
 }};
}
const api={entry,round};
if(typeof module==='object'&&module.exports)module.exports=api;else root.RiceLanes=api;
})(typeof self==='undefined'?globalThis:self);
