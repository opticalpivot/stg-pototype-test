/* Original fictional knight sparring mini-game. Arcade stats, not a fencing simulation. */
(() => {
'use strict';
const asset=new URL('./',document.currentScript.src),art=n=>new URL(n,asset).href;
const ACTIONS={strike:{name:'普通斬擊',cost:14},heavy:{name:'強力斬擊',cost:28},guard:{name:'持盾防禦',cost:0},focus:{name:'整息集氣',cost:0}};
const clamp=(n)=>Math.max(0,Math.min(100,n));
function createGame(random=Math.random){
 const s={own:100,foe:100,energy:65,round:1,score:0,phase:'choose',t:0,action:null,intent:'strike',dodged:false,side:0,message:'選擇本回合的指令',lastHit:0,enemyHit:0,result:null};
 const intents=['strike','heavy','guard','focus'];
 function nextIntent(){let pool=s.foe<35?['heavy','strike','strike','guard']:intents;return pool[Math.floor(random()*pool.length)]??'strike';}
 function set(phase,time,msg){s.phase=phase;s.t=time;s.message=msg;}
 function end(){s.result=s.foe<=0?'win':s.own<=0?'lose':null;if(s.result){if(s.result==='win')s.score=clamp(s.score+10);set('done',0,s.result==='win'?'對練勝利！':'對方勝出，今天的對練結束。');return true;}return false;}
 function choose(action){
  if(s.phase!=='choose'||!ACTIONS[action]||s.energy<ACTIONS[action].cost)return false;
  s.action=action;s.dodged=false;s.side=0;s.lastHit=0;s.enemyHit=0;s.energy-=ACTIONS[action].cost;
  set('own',.65,ACTIONS[action].name+'！');return true;
 }
 function dodge(side){
  if(s.phase!=='dodge'||s.dodged)return false;
  s.dodged=true;s.side=side<0?-1:1;s.message='漂亮！成功閃避';s.score=clamp(s.score+5);return true;
 }
 function update(dt){
  if(['choose','done'].includes(s.phase))return;
  s.t-=Math.max(0,Math.min(.05,dt));if(s.t>0)return;
  if(s.phase==='own'){
   if(s.action==='strike'||s.action==='heavy'){
    let n=s.action==='strike'?18:32;
    if(s.intent==='guard')n=Math.round(n*.42);
    s.lastHit=Math.min(s.foe,n);s.foe=clamp(s.foe-n);s.score=clamp(s.score+s.lastHit);
    if(end())return;
   }else if(s.action==='guard')s.energy=clamp(s.energy+12);
   else s.energy=clamp(s.energy+30);
   const msg=s.lastHit?'我方命中 −'+s.lastHit:s.action==='guard'?'我方舉盾':'恢復耐力 +30';
   set('windup',.7,msg+' · 對手準備行動');return;
  }
  if(s.phase==='windup'){
   if(s.intent==='strike'||s.intent==='heavy'){
    set('dodge',s.intent==='heavy'?.77:.95,'閃避！點左／右或按方向鍵');return;
   }
   set('enemy',.65,s.intent==='guard'?'對手防禦，不進攻':'對手整息，不進攻');return;
  }
  if(s.phase==='dodge'){
   let n=s.intent==='heavy'?29:17;
   if(s.dodged)n=0;else if(s.action==='guard'){n=Math.round(n*.24);s.score=clamp(s.score+3);}
   s.enemyHit=Math.min(s.own,n);s.own=clamp(s.own-n);
   if(end())return;
   set('enemy',.65,n?'我方 −'+n:'閃避成功！');return;
  }
  if(s.phase==='enemy'){
   s.energy=clamp(s.energy+7);s.round++;s.intent=nextIntent();s.side=0;
   set('choose',0,'選擇本回合的指令');
  }
 }
 return {state:s,choose,dodge,update};
}
const lines=[
 '開戰前，士兵也得熟悉彼此的節奏。想像營地裡有場不分生死的騎士對練吧。',
 '這次用木劍和盾牌，採回合制。選普通斬擊、強力斬擊、防禦或整息集氣。',
 '斬擊會消耗耐力，整息可恢復。注意對手的預備動作，出現「閃避」時按左右或直接點畫面按鈕。',
 '把對手的對練值降到零就贏了。戰場有重要軍報時，我會先讓你回去。'
];
function entry({delay=0,background,portrait,isBattleRunning=()=>true,random=Math.random}={}){
 return {title:'山脊對練・騎士一騎戰',delay,notify:true,waitLabel:'即將開放：山脊對練',mount(surface,api){
 surface.innerHTML=`<div class="duel-game">
  <div class="duel-intro" data-duel-intro tabindex="0" role="button" aria-label="點按推進夏凜對話"><img alt=""><div class="karin-script"><strong class="karin-name">軍務書記 卡琳 (夏凜)</strong><p></p><span class="karin-cue">▼ 點一下繼續</span></div></div>
  <section class="duel-play" data-duel-play hidden>
   <div class="duel-hud">
    <div><b>我方 <span data-own>100</span></b><meter data-own-meter min="0" max="100" value="100"></meter><small>耐力 <span data-energy-label>65</span></small><meter data-energy min="0" max="100" value="65"></meter></div>
    <div class="duel-round"><strong>第 <span data-round>1</span> 回合</strong><small>小遊戲分數 <span data-score-label>0</span></small><meter data-duel-score min="0" max="100" value="0" aria-label="小遊戲分數"></meter></div>
    <div><b>對手 <span data-foe>100</span></b><meter data-foe-meter min="0" max="100" value="100"></meter><small data-intent>對手準備斬擊</small></div>
   </div>
   <div class="duel-body"><div class="duel-stage"><canvas width="320" height="200" aria-label="巴約刺繡點陣騎士對練"></canvas><div class="duel-flash" data-duel-cue hidden><button data-dodge="-1">◀ 閃避</button><button data-dodge="1">閃避 ▶</button></div></div>
    <aside class="duel-menu"><b>選擇指令</b><button data-action="strike">1　普通斬擊 <small>耐力 −14</small></button><button data-action="heavy">2　強力斬擊 <small>耐力 −28</small></button><button data-action="guard">3　持盾防禦 <small>耐力 +12</small></button><button data-action="focus">4　整息集氣 <small>耐力 +30</small></button><p data-duel-note role="status">選擇本回合的指令</p><button data-duel-resume hidden>繼續對練</button></aside>
   </div>
  </section>
  <section class="duel-result" data-duel-result hidden><strong></strong><p></p><button data-duel-done>完成對練</button></section>
  <button data-duel-quit class="duel-quit">放棄小遊戲</button>
  <section class="duel-confirm" data-duel-confirm hidden><div><strong>結束這場對練？</strong><p>分數不影響戰役。</p><button data-duel-keep>繼續對練</button><button data-duel-abandon>放棄</button></div></section>
 </div>`;
 const q=x=>surface.querySelector(x),intro=q('[data-duel-intro]'),play=q('[data-duel-play]'),canvas=q('canvas'),ctx=canvas.getContext('2d'),stage=q('.duel-stage'),cue=q('[data-duel-cue]'),resume=q('[data-duel-resume]'),confirm=q('[data-duel-confirm]');
 if(portrait)intro.querySelector('img').src=portrait;if(background)api.backdrop(background);
 const g=createGame(random),s=g.state,ac=new AbortController(),opts={signal:ac.signal};
 const arena=new Image(),sprites=new Image();arena.src=art('arena.webp');sprites.src=art('knights.webp');
 let page='intro',line=0,chars=0,shown=false,running=false,wait=false,raf=0,last=0;
 const txt=(sel,v)=>{let el=q(sel);if(el.textContent!==String(v))el.textContent=v;};
 function sprite(side,frame,x,y,w,h){
  if(sprites.complete&&sprites.naturalWidth){const sw=sprites.naturalWidth/3,sh=sprites.naturalHeight/2;ctx.drawImage(sprites,frame*sw,side*sh,sw,sh,Math.round(x-w/2),Math.round(y-h),Math.round(w),Math.round(h));}
  else{ctx.fillStyle=side?'#365d6b':'#a14c34';ctx.fillRect(x-10,y-48,20,32);ctx.fillStyle='#b7a06b';ctx.fillRect(x-8,y-62,16,14);ctx.fillRect(x-11,y-16,7,16);ctx.fillRect(x+4,y-16,7,16);}
 }
 function draw(){
  ctx.imageSmoothingEnabled=false;ctx.fillStyle='#e6cf9e';ctx.fillRect(0,0,320,200);
  if(arena.complete&&arena.naturalWidth)ctx.drawImage(arena,0,0,320,200);
  const ownPose=s.phase==='own'?s.action==='guard'?2:s.action==='focus'?0:1:s.action==='guard'&&s.phase!=='choose'?2:0;
  const foePose=s.intent==='guard'?2:(['windup','dodge','enemy'].includes(s.phase)&&s.intent!=='focus')?1:0;
  const ownStep=s.phase==='own'&&s.action!=='guard'&&s.action!=='focus'?(s.t>.3?10:18):0;
  const foeStep=s.phase==='dodge'?8:s.phase==='enemy'&&(s.intent==='strike'||s.intent==='heavy')?15:0;
  const shift=s.dodged&&s.phase!=='choose'?s.side*38:0;
  let xf=174,yf=127+foeStep,xo=130+shift,yo=184-ownStep;
  ctx.fillStyle='#b89b69';for(const [x,y,w] of [[xf,yf,15],[xo,yo,22]]){ctx.fillRect(x-w/2,y-3,w,2);ctx.fillRect(x-w,y-1,w*2,2);ctx.fillRect(x-w/2,y+1,w,2);}
  sprite(0,foePose,xf,yf,96+foeStep,96+foeStep);
  sprite(1,ownPose,xo,yo,125,125);
  if((s.phase==='windup'&&s.lastHit&&s.t>.47)||(s.phase==='enemy'&&s.enemyHit&&s.t>.42)){
   const x=s.phase==='windup'?xf:xo,y=s.phase==='windup'?yf-42:yo-60;ctx.fillStyle='#863a27';ctx.fillRect(x-13,y-2,26,4);ctx.fillRect(x-2,y-13,4,26);ctx.fillStyle='#f3cf75';ctx.fillRect(x-5,y-5,10,10);
  }
  stage.dataset.assets=String(!!(arena.naturalWidth&&sprites.naturalWidth));stage.dataset.phase=s.phase;stage.dataset.poses=ownPose+','+foePose;stage.dataset.points=s.score;
  txt('[data-own]',s.own);q('[data-own-meter]').value=s.own;txt('[data-foe]',s.foe);q('[data-foe-meter]').value=s.foe;
  txt('[data-energy-label]',s.energy);q('[data-energy]').value=s.energy;txt('[data-score-label]',s.score);q('[data-duel-score]').value=s.score;txt('[data-round]',s.round);
  txt('[data-intent]',s.intent==='heavy'?'對手蓄勢':s.intent==='guard'?'對手舉盾':s.intent==='focus'?'對手整息':'對手準備斬擊');
  txt('[data-duel-note]',s.message);
  cue.hidden=s.phase!=='dodge'||s.dodged||!running;
  for(const b of surface.querySelectorAll('[data-action]'))b.disabled=!running||s.phase!=='choose'||s.energy<ACTIONS[b.dataset.action].cost;
 }
 function renderIntro(){intro.querySelector('p').textContent=lines[line].slice(0,Math.floor(chars));}
 function stop(){cancelAnimationFrame(raf);running=false;if(page==='play')draw();}
 function tick(ts){
  if(!running||!shown||document.hidden||!isBattleRunning()){stop();if(page==='play'){wait=true;resume.hidden=false;}return;}
  const dt=Math.max(0,Math.min(.05,(ts-last)/1000));last=ts;
  if(page==='intro'){chars=Math.min(lines[line].length,chars+dt*40);renderIntro();}
  if(page==='play'){g.update(dt);draw();if(s.phase==='done'){finish();return;}}
  raf=requestAnimationFrame(tick);
 }
 function start(){if(running||!shown||wait||document.hidden||!isBattleRunning()||!confirm.hidden||page==='result')return;running=true;last=performance.now();raf=requestAnimationFrame(tick);if(page==='play')draw();}
 function advance(){if(page!=='intro'||!confirm.hidden)return;if(chars<lines[line].length){chars=lines[line].length;renderIntro();return;}if(line+1<lines.length){line++;chars=0;renderIntro();return;}page='play';intro.hidden=true;play.hidden=false;wait=!isBattleRunning();resume.hidden=!wait;start();draw();api.panel.focus({preventScroll:true});}
 function finish(){stop();page='result';play.hidden=true;let result=q('[data-duel-result]');result.hidden=false;result.querySelector('strong').textContent=s.result==='win'?'對練勝利！':'對方獲勝';result.querySelector('p').textContent='回合 '+s.round+' · 小遊戲分數 '+s.score+' / 100';q('[data-duel-quit]').hidden=true;q('[data-duel-done]').focus();}
 function choose(a){if(running&&page==='play'&&g.choose(a))draw();}
 function dodge(n){if(running&&page==='play'&&g.dodge(n))draw();}
 intro.addEventListener('click',advance,opts);renderIntro();
 for(const b of surface.querySelectorAll('[data-action]'))b.onclick=()=>{choose(b.dataset.action);api.panel.focus({preventScroll:true});};
 for(const b of surface.querySelectorAll('[data-dodge]'))b.onclick=()=>{dodge(Number(b.dataset.dodge));api.panel.focus({preventScroll:true});};
 api.panel.addEventListener('keydown',e=>{if(e.repeat)return;if(page==='intro'&&['Enter',' '].includes(e.key)&&!e.target.closest('button')){e.preventDefault();advance();return;}if(!running||page!=='play')return;const a=['strike','heavy','guard','focus'][Number(e.key)-1];if(a){e.preventDefault();choose(a);}else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();dodge(e.key==='ArrowLeft'?-1:1);}},opts);
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&running){stop();if(page==='play'){wait=true;resume.hidden=false;}}else if(shown&&page==='intro')start();},opts);
 resume.onclick=()=>{if(isBattleRunning()){wait=false;resume.hidden=true;start();api.panel.focus({preventScroll:true});}};
 q('[data-duel-quit]').onclick=()=>{stop();confirm.hidden=false;};
 q('[data-duel-keep]').onclick=()=>{confirm.hidden=true;start();};q('[data-duel-abandon]').onclick=()=>api.abandon();q('[data-duel-done]').onclick=()=>api.complete();
 return {resume(){shown=true;if(page==='play'){wait=true;resume.hidden=false;draw();}else start();},suspend(){shown=false;stop();},interrupt(dismiss){stop();if(page==='play'){wait=true;resume.hidden=false;}dismiss();},destroy(){stop();ac.abort();}};
 }};
}
window.KnightDuel={entry,createGame};
})();
