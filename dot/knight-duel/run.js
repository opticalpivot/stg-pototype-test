/* Original fictional knight sparring mini-game. Arcade stats, not a fencing simulation. */
(() => {
'use strict';
const asset=new URL('./',document.currentScript.src),art=n=>new URL(n,asset).href;
const ACTIONS={strike:{name:'普通斬擊',cost:14},heavy:{name:'強力斬擊',cost:28},guard:{name:'持盾防禦',cost:0},focus:{name:'整息集氣',cost:0}};
const clamp=n=>Math.max(0,Math.min(100,n));
const DODGE_DURATION=.86, DODGE_DISTANCE=49;
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
function dodgeOffset(s){
 if(!s.dodged||s.dodgeAge>=DODGE_DURATION)return 0;
 const t=s.dodgeAge;
 const f=t<.24?smooth(t/.24):t<.40?1:1-smooth((t-.40)/(DODGE_DURATION-.40));
 return s.side*DODGE_DISTANCE*f;
}
function createGame(random=Math.random){
 const s={own:100,foe:100,energy:65,foeEnergy:65,round:1,score:0,phase:'choose',t:0,action:null,intent:'strike',dodged:false,side:0,dodgeAge:DODGE_DURATION,message:'要採取什麼行動？',lastHit:0,enemyHit:0,result:null,speaker:'我方騎士'};
 function nextIntent(){let pool=s.foe<35?['heavy','strike','strike','guard']:['strike','heavy','guard','focus'];let a=pool[Math.floor(random()*pool.length)]??'strike';return s.foeEnergy<ACTIONS[a].cost?'focus':a;}
 function set(phase,time,msg,speaker){Object.assign(s,{phase,t:time,message:msg,speaker});}
 function choose(action){
  if(s.phase!=='choose'||!ACTIONS[action]||s.energy<ACTIONS[action].cost)return false;
  Object.assign(s,{action,dodged:false,side:0,dodgeAge:DODGE_DURATION,lastHit:0,enemyHit:0});s.energy-=ACTIONS[action].cost;
  set('own',.72,ACTIONS[action].name+'！','我方騎士');return true;
 }
 function dodge(side){
  if(s.phase!=='dodge'||s.dodged)return false;
  s.dodged=true;s.side=side<0?-1:1;s.dodgeAge=0;s.message='成功閃避！';s.score=clamp(s.score+5);return true;
 }
 function advance(){
  if(s.phase==='playerReport'){
   if(s.foe<=0){s.result='win';s.score=clamp(s.score+10);set('done',0,'對練勝利！','卡琳 (夏凜)');return true;}
   set('windup',.68,s.intent==='strike'?'輪到我了！':s.intent==='heavy'?'看這一擊！':s.intent==='guard'?'這回合我先防守。':'稍微喘口氣……','對手騎士');return true;
  }
  if(s.phase==='enemyReport'){
   if(s.own<=0){s.result='lose';set('done',0,'對方獲勝。','卡琳 (夏凜)');return true;}
   s.energy=clamp(s.energy+7);s.foeEnergy=clamp(s.foeEnergy+7);s.round++;s.intent=nextIntent();s.side=0;
   set('choose',0,'要採取什麼行動？','我方騎士');return true;
  }
  return false;
 }
 function update(dt){
  dt=Math.max(0,Math.min(.05,dt));
  if(s.dodged)s.dodgeAge=Math.min(DODGE_DURATION,s.dodgeAge+dt);
  if(['choose','playerReport','enemyReport','done'].includes(s.phase))return;
  s.t-=dt;if(s.t>0)return;
  if(s.phase==='own'){
   if(s.action==='strike'||s.action==='heavy'){
    let n=s.action==='strike'?18:32;if(s.intent==='guard')n=Math.round(n*.42);
    s.lastHit=Math.min(s.foe,n);s.foe=clamp(s.foe-n);s.score=clamp(s.score+s.lastHit);
   }else if(s.action==='guard')s.energy=clamp(s.energy+12);
   else s.energy=clamp(s.energy+30);
   set('playerReport',0,s.lastHit?'命中！對手的對練值 −'+s.lastHit:s.action==='guard'?'我方舉盾，準備承受下一擊。':'耐力已恢復。','卡琳 (夏凜)');return;
  }
  if(s.phase==='windup'){
   if(s.intent==='strike'||s.intent==='heavy'){
    s.foeEnergy=clamp(s.foeEnergy-ACTIONS[s.intent].cost);set('dodge',s.intent==='heavy'?.77:.95,'閃避！按左右或點畫面兩側。','卡琳 (夏凜)');return;
   }
   s.foeEnergy=clamp(s.foeEnergy+(s.intent==='guard'?12:30));
   set('enemy',.65,s.intent==='guard'?'對手防禦。':'對手恢復耐力。','對手騎士');return;
  }
  if(s.phase==='dodge'){
   let n=s.intent==='heavy'?29:17;if(s.dodged)n=0;else if(s.action==='guard'){n=Math.round(n*.24);s.score=clamp(s.score+3);}
   s.enemyHit=Math.min(s.own,n);s.own=clamp(s.own-n);
   set('enemy',.54,n?'對手擊中！':'成功避開攻擊！','卡琳 (夏凜)');return;
  }
  if(s.phase==='enemy'){
   // Let the evasion glide home before the next command is available.
   if(s.dodged&&s.dodgeAge<DODGE_DURATION)return;
   set('enemyReport',0,s.enemyHit?'我方對練值 −'+s.enemyHit:s.dodged?'漂亮！這次沒有失分。':s.intent==='guard'?'對手沒有攻擊。':'對方重新調整了呼吸。','卡琳 (夏凜)');return;
  }
 }
 return {state:s,choose,dodge,update,advance};
}
const lines=[
 '想像一下開戰前，在營地裡舉行一場木劍與盾牌的對練。來試試吧！',
 '先選「戰鬥」，再決定普通斬擊或強力斬擊。也可以防禦、整息，或看看對手的狀態。',
 '每次出招與結算都會在下方顯示。點對話框、按 Enter 或空白，推進下一步。',
 '輪到對方時，注意出手的瞬間。提示出現就點左右或按方向鍵閃避。對練值先降到零的人落敗。'
];
function entry({delay=0,background,portrait,isBattleRunning=()=>true,random=Math.random}={}){
 return {title:'山脊對練・騎士一騎戰',delay,notify:true,waitLabel:'即將開放：山脊對練',mount(surface,api){
 surface.innerHTML=`<div class="duel-game">
 <div class="duel-intro" data-duel-intro tabindex="0" role="button" aria-label="點按推進夏凜對話"><img alt=""><div class="karin-script"><strong class="karin-name">軍務書記 卡琳 (夏凜)</strong><p></p><span class="karin-cue">▼ 點一下繼續</span></div></div>
 <section class="duel-play" data-duel-play hidden>
  <div class="duel-top"><strong class="duel-name enemy-name">對手騎士</strong>
   <div class="duel-bars"><label>耐力 <b data-foe-energy-label>65</b><meter data-foe-energy min="0" max="100" value="65"></meter></label><label>對練值 <b data-foe>100</b><meter data-foe-meter min="0" max="100" value="100"></meter></label></div>
   <div class="duel-meta"><b>第 <span data-round>1</span> 回合</b><label>分數 <b data-score-label>0</b><meter data-duel-score min="0" max="100" value="0" aria-label="小遊戲分數"></meter></label></div>
  </div>
  <div class="duel-stage"><canvas width="320" height="180" aria-label="巴約刺繡點陣騎士對練"></canvas><div class="duel-flash" data-duel-cue hidden><button data-dodge="-1">◀ 閃避</button><button data-dodge="1">閃避 ▶</button></div></div>
  <div class="duel-bottom">
   <div class="duel-player"><strong class="duel-name" data-speaker>我方騎士</strong><div class="duel-bars"><label>我方耐力 <b data-energy-label>65</b><meter data-energy min="0" max="100" value="65"></meter></label><label>我方體力 <b data-own>100</b><meter data-own-meter min="0" max="100" value="100"></meter></label></div></div>
   <div class="duel-command" data-duel-command>
    <div class="duel-menu" data-menu-main><button data-menu="fight">戰鬥</button><button data-action="guard">防禦</button><button data-action="focus">整息</button><button data-menu="talk">交談</button><button data-menu="info">觀察</button></div>
    <div class="duel-menu" data-menu-fight hidden><button data-action="strike">普通斬擊 <small>−14</small></button><button data-action="heavy">強力斬擊 <small>−28</small></button><button data-menu="back">返回</button></div>
    <button class="duel-message" data-duel-message hidden><span data-duel-note role="status"></span><small data-next-cue>▼ 繼續</small></button>
    <button class="duel-resume" data-duel-resume hidden>繼續對練</button>
   </div>
  </div>
 </section>
 <section class="duel-result" data-duel-result hidden><strong></strong><p></p><button data-duel-done>完成對練</button></section>
 <button data-duel-quit class="duel-quit">放棄小遊戲</button>
 <section class="duel-confirm" data-duel-confirm hidden><div><strong>結束這場對練？</strong><p>分數不影響戰役。</p><button data-duel-keep>繼續對練</button><button data-duel-abandon>放棄</button></div></section>
 </div>`;
 const q=x=>surface.querySelector(x),intro=q('[data-duel-intro]'),play=q('[data-duel-play]'),canvas=q('canvas'),ctx=canvas.getContext('2d'),stage=q('.duel-stage'),cue=q('[data-duel-cue]'),resume=q('[data-duel-resume]'),confirm=q('[data-duel-confirm]'),msg=q('[data-duel-message]');
 if(portrait)intro.querySelector('img').src=portrait;if(background)api.backdrop(background);
 const g=createGame(random),s=g.state,ac=new AbortController(),opts={signal:ac.signal};
 const arena=new Image(),sprites=new Image();arena.src=art('arena.webp');sprites.src=art('knights.webp');
 let page='intro',line=0,chars=0,shown=false,running=false,wait=false,raf=0,last=0,menu='main',info='',infoSpeaker='',rendered='',cursor=0;
 const txt=(sel,v)=>{let el=q(sel);if(el.textContent!==String(v))el.textContent=v;};
 function sprite(side,frame,x,y,w,h){
  if(sprites.complete&&sprites.naturalWidth){const sw=sprites.naturalWidth/3,sh=sprites.naturalHeight/2;// Align each pose to the same helmet anchor; no pose-dependent world displacement.
   const correction=side?[[0,0],[2.5,-2],[.5,-2]]:[[0,0],[-1,-2],[1.5,-2]];
   const [dx,dy]=correction[frame];ctx.drawImage(sprites,frame*sw,side*sh,sw,sh,x-w/2+dx*w/64,y-h+dy*h/64,w,h);}
  else{ctx.fillStyle=side?'#365d6b':'#a14c34';ctx.fillRect(x-10,y-48,20,32);ctx.fillStyle='#b7a06b';ctx.fillRect(x-8,y-62,16,14);}
 }
 function draw(){
  ctx.imageSmoothingEnabled=false;
  // Large, cropped back-facing player and distant upright rival. Original
  // composition inspiration only; all artwork and palette are Bayeux-themed.
  ctx.fillStyle='#201710';ctx.fillRect(0,0,320,180);
  if(arena.complete&&arena.naturalWidth&&s.phase==="choose"){ctx.globalAlpha=.09;ctx.drawImage(arena,0,0,320,180);ctx.globalAlpha=1;}
  const ownPose=s.phase==='own'?s.action==='guard'?2:s.action==='focus'?0:1:s.action==='guard'&&s.phase!=='choose'?2:0;
  const foePose=s.intent==='guard'?2:(['windup','dodge','enemy'].includes(s.phase)&&s.intent!=='focus')?1:0;
  // The virtual camera and both character anchors remain fixed during attacks.
  // Only a successful dodge smoothly translates the close-up character.
  const shift=dodgeOffset(s);
  const xf=198,yf=125,xo=130+shift,yo=330;
  ctx.fillStyle='#614832';ctx.fillRect(xf-12,yf-2,24,3);
  sprite(0,foePose,xf,yf,107,107);
  sprite(1,ownPose,xo,yo,264,264);
  stage.dataset.ownX=xo.toFixed(3);stage.dataset.ownY=String(yo);stage.dataset.foeX=String(xf);stage.dataset.foeY=String(yf);stage.dataset.ownSize='264';
  if((s.phase==='own'&&s.t<.34&&['strike','heavy'].includes(s.action))||(s.phase==='enemy'&&s.enemyHit&&s.t>.19)){
   const x=s.phase==='own'?xf-8:xo,y=s.phase==='own'?75:124;const k=s.phase==='own'?Math.round((.34-s.t)*30):Math.round((.54-s.t)*20);
   ctx.fillStyle='#a54e2b';ctx.fillRect(x-13-k,y-2,26+k*2,4);ctx.fillRect(x-2,y-12-k,4,24+k*2);ctx.fillStyle='#efce78';ctx.fillRect(x-5,y-5,10,10);
  }
  stage.dataset.assets=String(!!(arena.naturalWidth&&sprites.naturalWidth));stage.dataset.phase=s.phase;stage.dataset.poses=ownPose+','+foePose;stage.dataset.points=s.score;
  txt('[data-own]',s.own);q('[data-own-meter]').value=s.own;txt('[data-foe]',s.foe);q('[data-foe-meter]').value=s.foe;txt('[data-foe-energy-label]',s.foeEnergy);q('[data-foe-energy]').value=s.foeEnergy;
  txt('[data-energy-label]',s.energy);q('[data-energy]').value=s.energy;txt('[data-score-label]',s.score);q('[data-duel-score]').value=s.score;txt('[data-round]',s.round);
  cue.hidden=s.phase!=='dodge'||s.dodged||!running;
  const waiting=s.phase==='playerReport'||s.phase==='enemyReport';
  const menuActive=s.phase==='choose'&&!info;
  const menuName=menu==='fight'?'fight':'main';
  q('[data-menu-main]').hidden=!(menuActive&&menuName==='main');
  q('[data-menu-fight]').hidden=!(menuActive&&menuName==='fight');
  msg.hidden=menuActive;msg.disabled=!running||!(waiting||info);q('[data-next-cue]').hidden=!(waiting||info);
  txt('[data-speaker]',info?infoSpeaker:s.speaker);
  const note=info||s.message;if(rendered!==note){rendered=note;txt('[data-duel-note]',note);}
  for(const b of surface.querySelectorAll('[data-action]'))b.disabled=!running||s.phase!=='choose'||s.energy<ACTIONS[b.dataset.action].cost;
  for(const b of surface.querySelectorAll('[data-menu]'))b.disabled=!running||s.phase!=='choose';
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
 function advanceIntro(){if(page!=='intro'||!confirm.hidden)return;if(chars<lines[line].length){chars=lines[line].length;renderIntro();return;}if(line+1<lines.length){line++;chars=0;renderIntro();return;}page='play';intro.hidden=true;play.hidden=false;wait=!isBattleRunning();resume.hidden=!wait;start();draw();api.panel.focus({preventScroll:true});}
 function finish(){stop();page='result';play.hidden=true;let result=q('[data-duel-result]');result.hidden=false;result.querySelector('strong').textContent=s.result==='win'?'對練勝利！':'對方獲勝';result.querySelector('p').textContent='回合 '+s.round+' · 小遊戲分數 '+s.score+' / 100';q('[data-duel-quit]').hidden=true;q('[data-duel-done]').focus();}
 function choose(a){if(running&&page==='play'&&g.choose(a)){menu='main';info='';cursor=0;draw();}}
 function dodge(n){if(running&&page==='play'&&g.dodge(n))draw();}
 function next(){if(!running||page!=='play')return;if(info){info='';draw();return;}if(g.advance()){draw();if(s.phase==='done')finish();}}
 function select(m){if(!running||s.phase!=='choose')return;if(m==='fight'){menu='fight';cursor=0;}else if(m==='back'){menu='main';cursor=0;}else if(m==='talk'){infoSpeaker='對手騎士';info='準備好了嗎？我們點到為止。';}else if(m==='info'){infoSpeaker='卡琳 (夏凜)';info='對手：'+s.foe+' 對練值，'+s.foeEnergy+' 耐力。'+({strike:'看來他準備普通斬擊。',heavy:'他正在蓄勢。',guard:'他準備防禦。',focus:'他想恢復耐力。'}[s.intent]);}draw();}
 intro.addEventListener('click',advanceIntro,opts);renderIntro();
 for(const b of surface.querySelectorAll('[data-action]'))b.onclick=()=>{choose(b.dataset.action);api.panel.focus({preventScroll:true});};
 for(const b of surface.querySelectorAll('[data-menu]'))b.onclick=()=>{select(b.dataset.menu);api.panel.focus({preventScroll:true});};
 for(const b of surface.querySelectorAll('[data-dodge]'))b.onclick=()=>{dodge(Number(b.dataset.dodge));api.panel.focus({preventScroll:true});};
 msg.onclick=()=>{next();api.panel.focus({preventScroll:true});};
 canvas.onclick=e=>{if(s.phase==='dodge'){const r=canvas.getBoundingClientRect();dodge(e.clientX<r.left+r.width/2?-1:1);}else next();};
 api.panel.addEventListener('keydown',e=>{
  if(e.repeat)return;if(page==='intro'&&['Enter',' '].includes(e.key)&&!e.target.closest('button')){e.preventDefault();advanceIntro();return;}
  if(!running||page!=='play')return;
  if(s.phase==='dodge'&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();dodge(e.key==='ArrowLeft'?-1:1);return;}
  if(['Enter',' '].includes(e.key)&&!e.target.closest('button')&&(!msg.hidden)){e.preventDefault();next();return;}
  if(s.phase!=='choose'||info)return;
  let active=[...surface.querySelectorAll((menu==='fight'?'[data-menu-fight]':'[data-menu-main]')+' button:not(:disabled)')];
  if(e.key==='ArrowDown'||e.key==='ArrowRight'||e.key==='ArrowUp'||e.key==='ArrowLeft'){e.preventDefault();let i=active.indexOf(document.activeElement);cursor=(i<0?0:(i+(e.key==='ArrowDown'||e.key==='ArrowRight'?1:-1)+active.length)%active.length);active[cursor]?.focus();return;}
  if(e.key==='Backspace'&&menu==='fight'){e.preventDefault();select('back');return;}
  if(e.key==='Enter'&&!e.target.closest('button')){e.preventDefault();active[0]?.click();}
 },opts);
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&running){stop();if(page==='play'){wait=true;resume.hidden=false;}}else if(shown&&page==='intro')start();},opts);
 resume.onclick=()=>{if(isBattleRunning()){wait=false;resume.hidden=true;start();api.panel.focus({preventScroll:true});}};
 q('[data-duel-quit]').onclick=()=>{stop();confirm.hidden=false;};q('[data-duel-keep]').onclick=()=>{confirm.hidden=true;start();};q('[data-duel-abandon]').onclick=()=>api.abandon();q('[data-duel-done]').onclick=()=>api.complete();
 return {resume(){shown=true;if(page==='play'){wait=true;resume.hidden=false;draw();}else start();},suspend(){shown=false;stop();},interrupt(dismiss){stop();if(page==='play'){wait=true;resume.hidden=false;}dismiss();},destroy(){stop();ac.abort();}};
 }};
}
window.KnightDuel={entry,createGame,dodgeOffset};
})();
