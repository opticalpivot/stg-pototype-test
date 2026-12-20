/* Nagakute playtest adapter: owns no campaign or battle state. */
(function(root){
'use strict';
const LIMIT=60000;
const stages=[
 {name:'第一波・單列',from:0,every:3100,patience:3500,pattern:[[0],[1],[2],[1],[0],[2]]},
 {name:'第二波・兩列一起',from:20000,every:2700,patience:2600,pattern:[[1],[0,2],[2],[0,1],[1,2]]},
 {name:'第三波・趕著歸隊',from:40000,every:2250,patience:1900,pattern:[[0,1],[2],[1,2],[0,2],[1]]}
];
const story=[
 '這幾天大家輪著守陣，飯常常才端上來，人又被叫走了。',
 '我請伙房先把飯捏好。等的人分三列了，哪列有人，就送一份過去。',
 '後面會有兩列一起來，有人等不了太久。別急著亂點，先看清楚哪列在等。'
];
const events=stages.flatMap((w,i)=>{
 const end=stages[i+1]?.from??LIMIT;
 return Array.from({length:Math.ceil((end-w.from-900)/w.every)},(_,k)=>
   ({at:w.from+900+k*w.every,lanes:w.pattern[k%w.pattern.length],patience:w.patience}));
});
function round(){
 let clock=0, next=0, score=0, misses=0;
 const lanes=[[],[],[]];
 function expire(at){for(const lane of lanes)while(lane[0]!==undefined&&lane[0]<=at){lane.shift();misses++;}}
 return {
  get clock(){return clock;},get score(){return score;},get misses(){return misses;},get lanes(){return lanes;},
  get max(){return events.reduce((n,e)=>n+e.lanes.length,0);},
  get stage(){return [...stages].reverse().find(w=>clock>=w.from).name;},
  get ended(){return clock>=LIMIT;},
  step(ms){
   const to=Math.min(LIMIT,clock+Math.max(0,ms));
   while(events[next]?.at<=to){const e=events[next++];expire(e.at);for(const i of e.lanes)lanes[i].push(e.at+e.patience);}
   expire(to);clock=to;
  },
  serve(i){ if(this.ended||!lanes[i]?.length)return false;lanes[i].shift();score++;return true;}
 };
}
function entry({delay=7,background,portrait,isBattleRunning}){
 return {title:'飯糰三路',delay,notify:true,waitLabel:'戰役開始後開放：飯糰三路',mount(surface,api){
  api.backdrop(background);
  surface.innerHTML='<div class="rice-card"><div data-rice-intro><div class="rice-dialogue"><strong>夏凜</strong><p aria-live="polite"></p><small>營地想像・非史實重現</small></div><button type="button" data-rice-next></button></div><div data-rice-play hidden><div class="rice-status"><strong data-rice-wave></strong><span data-rice-time></span></div><label class="rice-score">飯糰分數 <meter data-rice-score min="0"></meter> <b data-rice-points></b></label><div class="rice-lanes" aria-label="三條領飯隊伍"></div><p data-rice-hint aria-live="polite"></p><button data-rice-resume type="button" hidden>繼續送飯</button><button data-rice-back type="button" hidden>回戰場</button></div><div data-rice-result hidden><strong>本輪完成</strong><p data-rice-final></p><button type="button" data-rice-done>返回戰場</button></div><button type="button" class="rice-quit" data-rice-quit>放棄小遊戲</button><div data-rice-confirm hidden><p>放棄後不會保留這一輪。</p><button type="button" data-rice-cancel>繼續這輪</button> <button type="button" data-rice-leave>確認放棄</button></div></div>';
  const q=s=>surface.querySelector(s), n=round(), ctl=new AbortController();
  const intro=q('[data-rice-intro]'), play=q('[data-rice-play]'), result=q('[data-rice-result]'), confirm=q('[data-rice-confirm]');
  const close=api.panel.querySelector('[data-close]');
  let phase='intro',line=0,shown=false,running=false,af=0,last=0;
  if(portrait){const pic=document.createElement('img');pic.alt='';pic.src=portrait;pic.className='rice-portrait';intro.prepend(pic);}
  const buttons=['左列','中列','右列'].map((label,i)=>{
   const b=document.createElement('button');b.type='button';b.dataset.riceLane=String(i);b.innerHTML='<strong></strong><span></span><i aria-hidden="true"></i>';
   b.querySelector('strong').textContent=(i+1)+' · '+label;b.onclick=()=>serve(i);q('.rice-lanes').append(b);return b;
  });
  q('[data-rice-score]').max=n.max;
  const stop=()=>{running=false;cancelAnimationFrame(af);af=0;};
  function draw(){
   intro.hidden=phase!=='intro'||!confirm.hidden;play.hidden=phase!=='play'||!confirm.hidden;result.hidden=phase!=='result'||!confirm.hidden;
   q('[data-rice-quit]').hidden=phase==='result'||!confirm.hidden;
   if(phase==='intro'){intro.querySelector('p').textContent=story[line];q('[data-rice-next]').textContent=line===story.length-1?'開始送飯':'繼續對話';}
   if(phase==='result')q('[data-rice-final]').textContent='本輪 '+n.score+' 分，共 '+n.max+' 份。';
   if(phase!=='play')return;
   const battle=isBattleRunning();
   q('[data-rice-wave]').textContent=n.stage;
   q('[data-rice-time]').textContent=Math.ceil((LIMIT-n.clock)/1000)+' 秒';
   q('[data-rice-score]').value=n.score;
   q('[data-rice-points]').textContent=n.score+' / '+n.max;
   const hint=running?'點有人的一列，每送一份 +1。':battle?'進度已保留，準備好再繼續。':'戰役已暫停，先回戰場處理。';
   if(q('[data-rice-hint]').textContent!==hint)q('[data-rice-hint]').textContent=hint;
   q('[data-rice-resume]').hidden=running||!battle;q('[data-rice-back]').hidden=running||battle;
   buttons.forEach((b,i)=>{
    const lane=n.lanes[i];b.disabled=!running;b.toggleAttribute('data-waiting',lane.length>0);
    b.querySelector('span').textContent=lane.length?'🍙 '+lane.length+' 人等候':'暫時沒人';
    b.querySelector('i').style.width=(lane.length?Math.max(0,Math.min(100,(lane[0]-n.clock)/35)):0)+'%';
   });
  }
  function tick(t){
   if(!running||!shown||document.hidden||!isBattleRunning()){stop();draw();return;}
   n.step(Math.min(120,t-last));last=t;
   if(n.ended){stop();phase='result';draw();q('[data-rice-done]').focus();return;}
   draw();af=requestAnimationFrame(tick);
  }
  function start(){if(!shown||document.hidden||!isBattleRunning()||!confirm.hidden||running)return;running=true;last=performance.now();draw();af=requestAnimationFrame(tick);}
  function serve(i){if(running&&shown&&!document.hidden&&isBattleRunning()) {n.serve(i);draw();}}
  q('[data-rice-next]').onclick=()=>{if(line<story.length-1){line++;draw();}else{phase='play';draw();start();}};
  q('[data-rice-resume]').onclick=start;q('[data-rice-back]').onclick=api.hide;q('[data-rice-done]').onclick=api.complete;
  q('[data-rice-quit]').onclick=()=>{stop();confirm.hidden=false;draw();q('[data-rice-cancel]').focus();};
  q('[data-rice-cancel]').onclick=()=>{confirm.hidden=true;draw();};
  q('[data-rice-leave]').onclick=()=>api.abandon();
  api.panel.addEventListener('keydown',e=>{if(!e.repeat&&/^[123]$/.test(e.key)){e.preventDefault();serve(+e.key-1);}}, {signal:ctl.signal});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){stop();draw();}}, {signal:ctl.signal});
  return {
   resume(){shown=true;api.panel.dataset.rice='true';close.textContent='回戰場';draw();},
   suspend(){shown=false;stop();delete api.panel.dataset.rice;close.textContent='收起';},
   interrupt(dismiss){stop();draw();dismiss();},
   destroy(){stop();ctl.abort();delete api.panel.dataset.rice;}
  };
 }};
}
const api={entry,round};
if(typeof module==='object'&&module.exports)module.exports=api;else root.RiceLanes=api;
})(typeof self==='undefined'?globalThis:self);
