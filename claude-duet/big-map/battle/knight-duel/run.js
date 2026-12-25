/* Original fictional knight sparring mini-game. Arcade stats, not a fencing simulation. */
(() => {
'use strict';
const asset=new URL('./',document.currentScript.src),art=n=>new URL(n,asset).href;
const ACTIONS={strike:{name:'普通斬擊',cost:14},heavy:{name:'強力斬擊',cost:28},guard:{name:'持盾防禦',cost:0},focus:{name:'整息集氣',cost:0}};
const clamp=n=>Math.max(0,Math.min(100,n));
const DODGE_DURATION=.86, DODGE_DISTANCE=49, TYPE=.065, OWN_FLIGHT=1.05;
const duration=text=>Array.from(text).length*TYPE;
const attack=a=>a==='strike'||a==='heavy';
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
function dodgeOffset(s){
 if(!s.dodged||s.dodgeAge>=DODGE_DURATION)return 0;
 const t=s.dodgeAge;
 const f=t<.24?smooth(t/.24):t<.40?1:1-smooth((t-.40)/(DODGE_DURATION-.40));
 return s.side*DODGE_DISTANCE*f;
}
function createGame(random=Math.random){
 const s={own:100,foe:100,energy:65,foeEnergy:65,round:1,score:0,phase:'choose',t:0,span:0,lineAge:0,action:null,intent:'strike',dodged:false,side:0,dodgeAge:DODGE_DURATION,message:'要採取什麼行動？',lastHit:0,enemyHit:0,ownResult:null,enemyResult:null,result:null,speaker:'我方騎士'};
 function nextIntent(){let pool=s.foe<35?['heavy','strike','strike','guard']:['strike','heavy','guard','focus'];let a=pool[Math.floor(random()*pool.length)]??'strike';return s.foeEnergy<ACTIONS[a].cost?'focus':a;}
 function set(phase,time,msg,speaker){
  const same=msg===s.message&&speaker===s.speaker;
  Object.assign(s,{phase,t:time,span:time,message:msg,speaker,lineAge:same?s.lineAge:0});
 }
 function speak(phase,msg,speaker,hold=.24){set(phase,duration(msg)+hold,msg,speaker);}
 function completeLine(){if(s.lineAge<duration(s.message)){s.lineAge=duration(s.message);return true;}return false;}
 function choose(action){
  if(s.phase!=='choose'||!ACTIONS[action]||s.energy<ACTIONS[action].cost)return false;
  Object.assign(s,{action,dodged:false,side:0,dodgeAge:DODGE_DURATION,lastHit:0,enemyHit:0,ownResult:null,enemyResult:null});s.energy-=ACTIONS[action].cost;
  speak('ownSpeak',action==='heavy'?'接我這一擊！':action==='strike'?'看招！':action==='guard'?'讓我先守住這一回合。':'稍微喘口氣……','我方騎士');return true;
 }
 function dodge(side){
  if(s.phase!=='dodge'||s.dodged)return false;
  s.dodged=true;s.side=side<0?-1:1;s.dodgeAge=0;s.message='成功閃避！';s.lineAge=0;s.score=clamp(s.score+5);return true;
 }
 function advance(){
  if(s.phase==='playerReport'){
   if(completeLine())return true;
   if(s.foe<=0){s.result='win';s.score=clamp(s.score+10);set('done',0,'對練勝利！','卡琳 (夏凜)');return true;}
   speak('foeReply',s.ownResult==='hit'?(s.intent==='guard'?'好，這一下擋住了大半。':'好身手。輪到我了。'):s.ownResult==='miss'?'可惜，這一擊落空了。':'別急，我準備好了。','對手騎士',.38);return true;
  }
  if(s.phase==='enemyReport'){
   if(completeLine())return true;
   if(s.own<=0){s.result='lose';set('done',0,'對方獲勝。','卡琳 (夏凜)');return true;}
   s.energy=clamp(s.energy+7);s.foeEnergy=clamp(s.foeEnergy+7);s.round++;s.intent=nextIntent();s.side=0;
   set('choose',0,'要採取什麼行動？','我方騎士');return true;
  }
  return false;
 }
 function update(dt){
  dt=Math.max(0,Math.min(.05,dt));
  if(s.dodged)s.dodgeAge=Math.min(DODGE_DURATION,s.dodgeAge+dt);
  if(s.phase!=='choose'&&s.phase!=='done')s.lineAge+=dt;
  if(['choose','playerReport','enemyReport','done'].includes(s.phase))return;
  s.t-=dt;if(s.t>0)return;
  if(s.phase==='ownSpeak'){
   set('own',attack(s.action)?OWN_FLIGHT:.55,s.message,s.speaker);return;
  }
  if(s.phase==='own'){
   if(attack(s.action)){
    const missed=random()>(s.intent==='guard'?.68:s.action==='heavy'?.84:.9);
    let n=s.action==='strike'?18:32;if(s.intent==='guard')n=Math.round(n*.42);
    s.lastHit=missed?0:Math.min(s.foe,n);s.foe=clamp(s.foe-s.lastHit);s.score=clamp(s.score+s.lastHit);
    s.ownResult=missed?'miss':'hit';
    set('ownImpact',.68,missed?'啊，沒有擊中。':'命中！','我方騎士');return;
   }
   if(s.action==='guard')s.energy=clamp(s.energy+12);else s.energy=clamp(s.energy+30);
   set('playerReport',0,s.action==='guard'?'我方舉盾，準備承受下一擊。':'耐力已恢復。','卡琳 (夏凜)');return;
  }
  if(s.phase==='ownImpact'){
   set('playerReport',0,s.ownResult==='hit'?'對手的對練值 −'+s.lastHit:'落空，對手沒有失分。','卡琳 (夏凜)');return;
  }
  if(s.phase==='foeReply'){
   speak('foeSpeak',s.intent==='strike'?'接招！':s.intent==='heavy'?'看我的強力斬擊！':s.intent==='guard'?'這回合我先防守。':'稍微喘口氣……','對手騎士');return;
  }
  if(s.phase==='foeSpeak'){
   set('windup',.42,s.message,s.speaker);return;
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
   s.enemyHit=Math.min(s.own,n);s.own=clamp(s.own-n);s.enemyResult=s.dodged?'miss':'hit';
   set('enemy',.68,n?'對手擊中！':'成功避開攻擊！','卡琳 (夏凜)');return;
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
 '看雙方逐字宣告招式，再看攻擊飛過去。點對話框、按 Enter 或空白推進結算。',
 '輪到對方時，注意出手的瞬間。提示出現就點左右或按方向鍵閃避。對練值先降到零的人落敗。'
];
function entry({delay=0,background,portrait,isBattleRunning=()=>true,random=Math.random}={}){
 return {title:'山脊對練・騎士一騎戰',delay,notify:true,waitLabel:'即將開放：山脊對練',mount(surface,api){
 surface.innerHTML=`<div class="duel-game">
 <div class="duel-intro" data-duel-intro tabindex="0" role="button" aria-label="點按推進夏凜對話"><img alt=""><div class="karin-script"><strong class="karin-name">軍務書記 卡琳 (夏凜)</strong><p></p><span class="karin-cue">▼ 點一下繼續</span></div></div>
 <section class="duel-play" data-duel-play hidden>
  <div class="duel-top"><strong class="duel-name enemy-name">對手騎士</strong>
   <div class="duel-bars" data-foe-stats><label>耐力 <b data-foe-energy-label>65</b><meter data-foe-energy min="0" max="100" value="65"></meter></label><label>對練值 <b data-foe>100</b><meter data-foe-meter min="0" max="100" value="100"></meter></label></div>
   <div class="duel-foe-talk" data-foe-talk hidden><span class="duel-foe-icon" aria-hidden="true"></span><span data-foe-line role="status"></span></div>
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
 const arena=new Image(),sprites=new Image(),reactions=new Image();arena.src=art('arena.webp');sprites.src=art('knights.webp');reactions.src=art('reactions.webp');
 let page='intro',line=0,chars=0,shown=false,running=false,wait=false,raf=0,last=0,menu='main',info='',infoSpeaker='',infoAge=0,rendered='',cursor=0;
 const txt=(sel,v)=>{let el=q(sel);if(el.textContent!==String(v))el.textContent=v;};
 function sprite(side,frame,x,y,w,h,nod=0){
  const special=frame>=3&&reactions.complete&&reactions.naturalWidth;
  const atlas=special?reactions:sprites,columns=special?2:3,idx=special?frame-3:frame>=3?frame===3?2:0:frame;
  if(atlas.complete&&atlas.naturalWidth){
   const sw=atlas.naturalWidth/columns,sh=atlas.naturalHeight/2;
   const correction=special?[[0,0],[0,0]]:side?[[0,0],[2.5,-2],[.5,-2]]:[[0,0],[-1,-2],[1.5,-2]];
   const [dx,dy]=correction[idx];const px=x-w/2+dx*w/64,py=y-h+dy*h/64;
   const sx=idx*sw,sy=side*sh;
   if(nod>0){const cut=sh*14/64,overlap=sh*2/64;
    ctx.drawImage(atlas,sx,sy+cut,sw,sh-cut,px,py+h*cut/sh,w,h*(sh-cut)/sh);
    ctx.drawImage(atlas,sx,sy,sw,cut+overlap,px,py+nod,w,h*(cut+overlap)/sh);
   }else ctx.drawImage(atlas,sx,sy,sw,sh,px,py,w,h);
  }else{ctx.fillStyle=side?'#365d6b':'#a14c34';ctx.fillRect(x-10,y-48,20,32);ctx.fillStyle='#b7a06b';ctx.fillRect(x-8,y-62,16,14);}
 }
 // Pixel threads travel from foreground to the distant opponent (or reverse).
 // A muted, single pulse on impact; never an abrupt bright full-screen flash.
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
 function impact(x,y,hit,age){
  const pulse=Math.max(0,Math.sin(Math.PI*Math.min(1,age/.32)));
  if(pulse>0){ctx.fillStyle='rgba(156,119,65,'+((hit?.13:.065)*pulse).toFixed(3)+')';ctx.fillRect(0,0,320,180);}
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
  const isFoeSpeech=s.speaker==='對手騎士'&&['foeReply','foeSpeak','windup'].includes(s.phase);
  const lineTyping=s.lineAge<duration(s.message);
  const nodPulse=(age)=>Math.round((1-Math.cos(age*14))*1.3);
  const ownNod=s.speaker==='我方騎士'&&lineTyping?nodPulse(s.lineAge):0;
  const foeNod=(isFoeSpeech&&lineTyping)||(info&&infoSpeaker==='對手騎士'&&infoAge<duration(info))?nodPulse(info?infoAge:s.lineAge):0;
  const ownPose=s.phase==='enemy'&&s.enemyResult==='hit'?3:(s.dodged&&s.dodgeAge<DODGE_DURATION)?4:s.phase==='own'?s.action==='guard'?2:s.action==='focus'?0:1:s.action==='guard'&&s.phase!=='choose'?2:0;
  const foePose=s.phase==='ownImpact'?s.ownResult==='hit'?3:4:s.intent==='guard'?2:(['windup','dodge','enemy'].includes(s.phase)&&s.intent!=='focus')?1:0;
  const shift=dodgeOffset(s);
  const xf=198,yf=125,xo=130+shift,yo=330;
  ctx.fillStyle='#614832';ctx.fillRect(xf-12,yf-2,24,3);
  sprite(0,foePose,xf,yf,107,107,foeNod);
  sprite(1,ownPose,xo,yo,264,264,ownNod*1.25);
  stage.dataset.ownX=xo.toFixed(3);stage.dataset.ownY=String(yo);stage.dataset.foeX=String(xf);stage.dataset.foeY=String(yf);stage.dataset.ownSize='264';
  let fx='none',progress=0;
  if(s.phase==='own'&&attack(s.action)){progress=Math.max(0,Math.min(1,1-s.t/s.span));threadFlight([207,132,10],[xf,72,4],progress,s.action==='heavy');fx='own-flight';}
  if(s.phase==='dodge'){progress=Math.max(0,Math.min(1,1-s.t/s.span));threadFlight([xf-17,60,4],[130,123,12],progress,s.intent==='heavy');fx='enemy-flight';}
  if(s.phase==='ownImpact'){impact(xf-4,70,s.ownResult==='hit',s.span-s.t);fx=s.ownResult==='hit'?'foe-hit':'foe-miss';}
  if(s.phase==='enemy'&&s.enemyResult){impact(130,121,s.enemyResult==='hit',s.span-s.t);fx=s.enemyResult==='hit'?'own-hit':'own-miss';}
  stage.dataset.fx=fx;stage.dataset.flight=progress.toFixed(3);stage.dataset.nod=ownNod+','+foeNod;stage.dataset.reactions=String(!!reactions.naturalWidth);
  stage.dataset.assets=String(!!(arena.naturalWidth&&sprites.naturalWidth&&reactions.naturalWidth));stage.dataset.phase=s.phase;stage.dataset.poses=ownPose+','+foePose;stage.dataset.points=s.score;
  txt('[data-own]',s.own);q('[data-own-meter]').value=s.own;txt('[data-foe]',s.foe);q('[data-foe-meter]').value=s.foe;txt('[data-foe-energy-label]',s.foeEnergy);q('[data-foe-energy]').value=s.foeEnergy;
  txt('[data-energy-label]',s.energy);q('[data-energy]').value=s.energy;txt('[data-score-label]',s.score);q('[data-duel-score]').value=s.score;txt('[data-round]',s.round);
  cue.hidden=s.phase!=='dodge'||s.dodged||!running;
  const waiting=s.phase==='playerReport'||s.phase==='enemyReport';
  const menuActive=s.phase==='choose'&&!info;
  const menuName=menu==='fight'?'fight':'main';
  q('[data-menu-main]').hidden=!(menuActive&&menuName==='main');
  q('[data-menu-fight]').hidden=!(menuActive&&menuName==='fight');
  msg.hidden=menuActive;msg.disabled=!running||!(waiting||info);q('[data-next-cue]').hidden=!(waiting||info);
  const foeTalk=isFoeSpeech||(info&&infoSpeaker==='對手騎士');
  q('[data-foe-stats]').hidden=foeTalk;q('[data-foe-talk]').hidden=!foeTalk;
  const raw=info||s.message,age=info?infoAge:s.lineAge;
  const shownLine=Array.from(raw).slice(0,Math.floor(age/TYPE)).join('');
  if(foeTalk)txt('[data-foe-line]',shownLine);
  txt('[data-speaker]',foeTalk?'我方騎士':info?infoSpeaker:s.speaker);
  const note=foeTalk?'等待對手行動…':shownLine;if(rendered!==note){rendered=note;txt('[data-duel-note]',note);}
  stage.dataset.typing=String(age<duration(raw));
  for(const b of surface.querySelectorAll('[data-action]'))b.disabled=!running||s.phase!=='choose'||s.energy<ACTIONS[b.dataset.action].cost;
  for(const b of surface.querySelectorAll('[data-menu]'))b.disabled=!running||s.phase!=='choose';
 }
 function renderIntro(){intro.querySelector('p').textContent=lines[line].slice(0,Math.floor(chars));}
 function stop(){cancelAnimationFrame(raf);running=false;if(page==='play')draw();}
 function tick(ts){
  if(!running||!shown||document.hidden||!isBattleRunning()){stop();if(page==='play'){wait=true;resume.hidden=false;}return;}
  const dt=Math.max(0,Math.min(.05,(ts-last)/1000));last=ts;
  if(page==='intro'){chars=Math.min(lines[line].length,chars+dt*40);renderIntro();}
  if(page==='play'){if(info)infoAge+=dt;g.update(dt);draw();if(s.phase==='done'){finish();return;}}
  raf=requestAnimationFrame(tick);
 }
 function start(){if(running||!shown||wait||document.hidden||!isBattleRunning()||!confirm.hidden||page==='result')return;running=true;last=performance.now();raf=requestAnimationFrame(tick);if(page==='play')draw();}
 function advanceIntro(){if(page!=='intro'||!confirm.hidden)return;if(chars<lines[line].length){chars=lines[line].length;renderIntro();return;}if(line+1<lines.length){line++;chars=0;renderIntro();return;}page='play';intro.hidden=true;play.hidden=false;wait=!isBattleRunning();resume.hidden=!wait;start();draw();api.panel.focus({preventScroll:true});}
 function finish(){stop();page='result';play.hidden=true;let result=q('[data-duel-result]');result.hidden=false;result.querySelector('strong').textContent=s.result==='win'?'對練勝利！':'對方獲勝';result.querySelector('p').textContent='回合 '+s.round+' · 小遊戲分數 '+s.score+' / 100';q('[data-duel-quit]').hidden=true;q('[data-duel-done]').focus();}
 function choose(a){if(running&&page==='play'&&g.choose(a)){menu='main';info='';cursor=0;draw();}}
 function dodge(n){if(running&&page==='play'&&g.dodge(n))draw();}
 function next(){if(!running||page!=='play')return;if(info){if(infoAge<duration(info))infoAge=duration(info);else info='';draw();return;}if(g.advance()){draw();if(s.phase==='done')finish();}}
 function select(m){if(!running||s.phase!=='choose')return;if(m==='fight'){menu='fight';cursor=0;}else if(m==='back'){menu='main';cursor=0;}else if(m==='talk'){infoAge=0;infoSpeaker='對手騎士';info='準備好了嗎？我們點到為止。';}else if(m==='info'){infoAge=0;infoSpeaker='卡琳 (夏凜)';info='對手：'+s.foe+' 對練值，'+s.foeEnergy+' 耐力。'+({strike:'看來他準備普通斬擊。',heavy:'他正在蓄勢。',guard:'他準備防禦。',focus:'他想恢復耐力。'}[s.intent]);}draw();}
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
