/* Original fictional Late Classic Maya ballgame arcade prototype. */
(() => {
'use strict';
const asset = new URL('./', document.currentScript.src);
const art = name=>new URL(name,asset).href;
const GOAL=5, LIMIT=90, RING_Y=.42, RING_Z=.36, GRAVITY=3.1;
const MAX_CHARGE=100, CHARGE_HIT=35, CHARGE_CLEAN=50, SPECIAL_MULT=1.58;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const reflect=x=>{while(x>1||x< -1)x=x>1?2-x:-2-x;return x;};
// A ballcourt has no net; only hips can return the ball. Score/2-bounce limit
// and one-player-per-side are arcade rules, not claimed as ancient exact rules.
function createGame(random=Math.random){
 const state={elapsed:0,points:[0,0],player:{x:0,y:.76,hit:0,move:false},cpu:{x:0,y:.21,hit:0,move:false},
  ball:null,serveDelay:.65,server:1,round:0,rally:0,longest:0,finished:false,note:'準備開球',noteUntil:1,aim:0,window:0,cpuAim:0,cpuDelay:0,charge:0,wantsSpecial:false,specialCount:0};
 function say(note){state.note=note;state.noteUntil=state.elapsed+1.2;}
 function point(side,n,note){state.points[side]=Math.min(GOAL,state.points[side]+n);state.longest=Math.max(state.longest,state.rally);state.rally=0;state.ball=null;state.window=0;state.wantsSpecial=false;state.serveDelay=.9;state.round++;state.server=1-state.server;state.finished=state.points.some(n=>n>=GOAL);say(note);}
 function pace(){return Math.min(.76,.52+.025*state.round+.026*state.rally);}
 function strike(side,actor,aim=0,serve=false){
  const prev=state.ball, x=serve?actor.x:prev.x,y=serve?actor.y:prev.y;
  const special=side===0&&!serve&&state.wantsSpecial&&state.charge>=MAX_CHARGE;
  const speed=pace()*(special?SPECIAL_MULT:1),vy=side===0?-speed:speed;
  let vx=(random()-.5)*.54,vz=1.35;
  const clean=!serve&&Math.abs(x-actor.x)<=.13&&Math.abs(y-actor.y)<=.052;
  const t=(RING_Y-y)/vy;
  if(aim&&t>.16){
   vx=clamp((Math.sign(aim)-x)/t*(clean?1:.68),-2.6,2.6);
   vz=clamp((RING_Z-.16+GRAVITY*t*t/2)/t,.7,2.1);
  }else if(!serve)vx=clamp((x-actor.x)*2.7+(random()-.5)*.20,-.9,.9);
  if(special&&!aim)vx*=1.55;
  state.ball={x,y,z:.16,vx,vy,vz,last:side,bounces:0,special,trail:[]};
  actor.hit=special?.40:.30;state.window=0;state.wantsSpecial=false;
  if(!serve){
   state.rally++;state.longest=Math.max(state.longest,state.rally);
   if(side===0){
    if(special){state.charge=0;state.specialCount++;say('日輪強擊！');}
    else{state.charge=Math.min(MAX_CHARGE,state.charge+(clean?CHARGE_CLEAN:CHARGE_HIT));say(state.charge===MAX_CHARGE?'集氣完成・日輪強擊可用':aim&&clean?'準拍・瞄準石環！':'髖部擊球！');}
   }else say('對方回擊');
  }
  else say(side===0?'我方開球':'對方開球');
 }
 function press(aim=0,special=false){
  if(state.finished)return false;
  if(special&&state.charge<MAX_CHARGE){say('能量尚未集滿');return false;}
  if(!state.ball)return false;
  state.aim=clamp(aim,-1,1);state.wantsSpecial=!!special;state.window=special?.32:.26;state.player.hit=special?.40:.30;
  return true;
 }
 function cancelInput(){state.window=0;state.wantsSpecial=false;}
 function update(dt,input={}){
  if(state.finished)return;
  dt=clamp(dt,0,.05);state.elapsed+=dt;
  const p=state.player,c=state.cpu;
  const dx=clamp(input.x||0,-1,1),dy=clamp(input.y||0,-1,1);
  const px=p.x,py=p.y;
  p.x=clamp(p.x+dx*1.65*dt,-.92,.92);p.y=clamp(p.y+dy*.66*dt,.55,.94);p.move=Math.abs(p.x-px)+Math.abs(p.y-py)>.0001;
  p.hit=Math.max(0,p.hit-dt);c.hit=Math.max(0,c.hit-dt);state.window=Math.max(0,state.window-dt);if(!state.window)state.wantsSpecial=false;
  if(state.elapsed>=LIMIT){state.finished=true;state.ball=null;say('時間到');return;}
  if(!state.ball){state.serveDelay-=dt;if(state.serveDelay<=0)strike(state.server,state.server===0?p:c,0,true);return;}
  const ball=state.ball;
  // CPU has finite response time and movement, not a teleport to the ball.
  if(ball.vy<0){
   state.cpuDelay-=dt;
   if(state.cpuDelay<=0){
    const t=Math.max(0,(c.y-ball.y)/ball.vy);
    const error=(random()-.5)*Math.max(.12,.42-state.round*.045);
    state.cpuAim=clamp(reflect(ball.x+ball.vx*t)+error,-.9,.9);
    state.cpuDelay=Math.max(.11,.24-state.round*.018);
   }
   const step=Math.min(Math.abs(state.cpuAim-c.x),(.80+Math.min(.45,state.round*.09))*dt);
   c.x+=Math.sign(state.cpuAim-c.x)*step;c.move=step>.0001;
  }else{const step=Math.min(Math.abs(c.x),.5*dt);c.x-=Math.sign(c.x)*step;c.move=step>.0001;}
  const oldX=ball.x,oldY=ball.y,oldZ=ball.z;
  if(ball.special){ball.trail.push({x:oldX,y:oldY,z:oldZ});if(ball.trail.length>9)ball.trail.shift();}
  ball.x+=ball.vx*dt;ball.y+=ball.vy*dt;ball.z+=ball.vz*dt;ball.vz-=GRAVITY*dt;
  if(ball.x>1||ball.x< -1){
   const wall=Math.sign(ball.x),fraction=clamp((wall-oldX)/(ball.x-oldX||1),0,1);
   const y=oldY+(ball.y-oldY)*fraction,z=oldZ+(ball.z-oldZ)*fraction;
   if(Math.abs(y-RING_Y)<.092&&Math.abs(z-RING_Z)<.23){
    point(ball.last,2,ball.last===0?'穿過石環！我方 +2':'對方穿環 +2');return;
   }
   ball.x=reflect(ball.x);ball.vx*=-1;say('側壁反彈');
  }
  if(ball.z<=0){
   ball.z=0;ball.vz=Math.max(.42,-ball.vz*.71);
   if((ball.last===0&&ball.y<.5)||(ball.last===1&&ball.y>.5))ball.bounces++;
   if(ball.bounces>=2){point(ball.last,1,ball.last===0?'對手漏接 +1':'我方漏接');return;}
  }
  const inReach=(a)=>Math.abs(a.x-ball.x)<=.23&&Math.abs(a.y-ball.y)<=.105&&ball.z<=.54;
  if(ball.vy>0&&state.window>0&&inReach(p)){strike(0,p,state.aim,false);return;}
  if(ball.vy<0&&c.hit<=0&&inReach(c)){
   const aim=state.round>=2&&random()<.25?(random()<.5?-1:1):0;
   strike(1,c,aim,false);return;
  }
  if(ball.y<-.025||ball.y>1.025){point(ball.last,1,ball.last===0?'對方未能回球 +1':'我方未能回球');return;}
 }
 return {state,press,update,cancelInput};
}
const lines=[
 '附近的雅什奇蘭就有石造球場。讓我們想像一場戰前的練習賽，看看你的身手吧！',
 '這是瑪雅球戲。沒有球網，也不能用手、腳或球拍打球；靠腰臀把橡膠球回過去。',
 '滑鼠在球場上移動，左鍵直接髖擊；鍵盤方向鍵移動、Z 或空白鍵擊球。手機仍可拖曳加髖擊鍵。',
 '球到腰旁時配合左右移動，準拍可瞄準石環。回球可集氣，滿氣時右鍵或 X 發動日輪強擊；擊中才消耗。',
 '側牆反彈仍可繼續。對手漏接得一分，穿過石環得兩分，先到五分者勝；這是為原型簡化的規則。'
];
function entry({delay=0,background,portrait,isBattleRunning=()=>true,random=Math.random}={}){
 return {title:'石環球戲・Pok-a-Tok',delay,notify:true,waitLabel:'即將開放：石環球戲',mount(surface,api){
  surface.innerHTML=`<div class="pok-game">
   <div class="pok-intro" data-pok-intro tabindex="0" role="button" aria-label="點按推進夏凜的對話"><img alt=""><div class="karin-script"><strong class="karin-name">札記書記 伊希（夏凜）</strong><p></p><span class="karin-cue">▼ 點一下繼續</span></div></div>
   <section class="pok-play" data-pok-play hidden>
     <div class="pok-hud"><strong>我方 <b data-pok-own>0</b></strong><span data-pok-timer>90 秒</span><strong>對手 <b data-pok-cpu>0</b></strong><label>得分 <meter min="0" max="5" value="0" data-pok-score aria-label="小遊戲得分"></meter></label></div>
     <div class="pok-body"><div class="pok-field"><canvas width="320" height="240" aria-label="瑪雅石環球場"></canvas><div data-pok-feedback role="status"></div></div>
     <aside class="pok-controls"><b>滑鼠移動／左鍵擊球</b><small>方向鍵、Z／手機拖曳</small><button data-pok-hit type="button">髖擊<br><small>Z／空白鍵</small></button><label class="pok-energy"><span>集氣 <b data-pok-energy-label>0%</b></span><meter data-pok-energy min="0" max="100" value="0" aria-label="必殺球集氣"></meter></label><button data-pok-special type="button" aria-label="日輪強擊" disabled>日輪強擊<br><small>右鍵／X</small></button><small>左右＋準拍瞄石環</small><span data-pok-rally></span><button data-pok-resume hidden>繼續比賽</button></aside></div>
   </section>
   <section class="pok-result" data-pok-result hidden><strong></strong><p></p><button data-pok-done>結束練習</button></section>
   <button class="pok-quit" data-pok-quit type="button">放棄小遊戲</button>
   <div class="pok-confirm" data-pok-confirm hidden><div><strong>結束這輪練習？</strong><p>分數不影響戰役。</p><button data-pok-keep>繼續</button><button data-pok-abandon>放棄</button></div></div>
  </div>`;
  const q=s=>surface.querySelector(s),intro=q('[data-pok-intro]'),play=q('[data-pok-play]'),canvas=q('canvas'),ctx=canvas.getContext('2d'),field=q('.pok-field'),resume=q('[data-pok-resume]'),ask=q('[data-pok-confirm]');
  if(portrait)intro.querySelector('img').src=portrait;
  if(background)api.backdrop(background);
  const game=createGame(random),s=game.state,keys=new Set(),ac=new AbortController(),opts={signal:ac.signal};
  const arena=new Image(),sprites=new Image();arena.src=art('arena.webp');sprites.src=art('sprites.webp');
  let phase='intro',shown=false,running=false,wait=false,line=0,chars=0,frame=0,clock=0,drag=null,mouse=null,lastAim=0,lastAimAt=-1;
  const text=(sel,value)=>{let el=q(sel);if(el.textContent!==String(value))el.textContent=value;};
  const project=(x,y,z=0)=>({x:160+x*(65+75*y),y:78+140*y-z*(62+45*y),scale:.58+.65*y});
  const rect=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));};
  function fallbackArena(){
   rect(0,0,320,240,'#22574b');rect(0,56,320,184,'#a43b25');
   ctx.fillStyle='#f2cb7d';ctx.beginPath();ctx.moveTo(95,78);ctx.lineTo(225,78);ctx.lineTo(300,218);ctx.lineTo(20,218);ctx.closePath();ctx.fill();
   for(const x of [64,256]){ctx.fillStyle='#cda35d';ctx.fillRect(x-7,96,14,18);ctx.fillStyle='#33534b';ctx.fillRect(x-3,101,6,8);}
  }
  function actor(a,side){
   const p=project(a.x,a.y),f=a.hit>0?3:a.move?1+(Math.floor(s.elapsed*10)%2):0,hh=Math.round(34*p.scale),ww=hh;
   rect(p.x-ww/2,p.y-2,ww,3,'#a57b4a');
   if(sprites.complete&&sprites.naturalWidth){
    const cw=sprites.naturalWidth/4,ch=sprites.naturalHeight/2;
    ctx.drawImage(sprites,f*cw,side*ch,cw,ch,Math.round(p.x-ww/2),Math.round(p.y-hh),ww,hh);
   }else{
    rect(p.x-4*p.scale,p.y-hh,8*p.scale,8*p.scale,'#713b21');rect(p.x-5*p.scale,p.y-hh+8*p.scale,10*p.scale,12*p.scale,side?'#a9472d':'#286b60');rect(p.x-7*p.scale,p.y-hh+19*p.scale,14*p.scale,5*p.scale,'#fff0bd');rect(p.x-4*p.scale,p.y-9*p.scale,3*p.scale,9*p.scale,'#713b21');rect(p.x+2*p.scale,p.y-9*p.scale,3*p.scale,9*p.scale,'#713b21');
   }
   if(side===0)field.dataset.playerFrame=String(f);else field.dataset.cpuFrame=String(f);
  }
  function draw(){
   ctx.imageSmoothingEnabled=false;
   if(arena.complete&&arena.naturalWidth)ctx.drawImage(arena,0,0,320,240);else fallbackArena();
   // A tiny mid-court ground marker, not a net or tennis boundary.
   const mid=project(0,RING_Y);rect(mid.x-3,mid.y-1,6,2,'#bd944e');rect(mid.x-1,mid.y-3,2,6,'#bd944e');
   actor(s.cpu,1);
   if(s.ball&&s.ball.y<s.player.y)ballDraw();
   actor(s.player,0);
   if(s.ball&&s.ball.y>=s.player.y)ballDraw();
   if(s.ball&&s.ball.vy>0&&Math.abs(s.ball.x-s.player.x)<.29&&Math.abs(s.ball.y-s.player.y)<.14&&s.ball.z<=.6){
    const p=project(s.player.x,s.player.y);rect(p.x-10,p.y+2,20,2,Math.abs(s.ball.y-s.player.y)<=.052&&Math.abs(s.ball.x-s.player.x)<=.13?'#fff3a6':'#288e66');
   }
   field.dataset.ball=s.ball?[`${s.ball.x.toFixed(3)}`,`${s.ball.y.toFixed(3)}`,`${s.ball.z.toFixed(3)}`].join(','):'';
   field.dataset.elapsed=s.elapsed.toFixed(2);
   field.dataset.player=[s.player.x.toFixed(3),s.player.y.toFixed(3)].join(',');
   field.dataset.assets=String(!!(arena.naturalWidth&&sprites.naturalWidth));
   field.dataset.hits=String(s.rally);
   field.dataset.incoming=String(!!s.ball&&s.ball.vy>0);field.dataset.special=String(!!s.ball?.special);field.dataset.charge=String(s.charge);field.dataset.specialCount=String(s.specialCount);
   text('[data-pok-own]',s.points[0]);text('[data-pok-cpu]',s.points[1]);q('[data-pok-score]').value=s.points[0];
   const charged=s.charge>=MAX_CHARGE;q('[data-pok-energy]').value=s.charge;text('[data-pok-energy-label]',charged?'就緒':s.charge+'%');
   q('[data-pok-special]').disabled=!charged;q('[data-pok-special]').dataset.ready=String(charged);
   text('[data-pok-timer]',Math.ceil(Math.max(0,LIMIT-s.elapsed))+' 秒');text('[data-pok-rally]','來回 '+s.rally+' 次');
   text('[data-pok-feedback]',s.elapsed<=s.noteUntil?s.note:'');
  }
  function ballDraw(){
   const a=s.ball,shadow=project(a.x,a.y),p=project(a.x,a.y,a.z),size=Math.max(4,Math.round(6*p.scale));
   rect(shadow.x-size/2,shadow.y-1,size,3,'#a6763e');
   if(a.special){
    for(let i=0;i<a.trail.length;i++){const t=a.trail[i],q=project(t.x,t.y,t.z),k=2+Math.floor(i*.45);rect(q.x-k/2,q.y-k/2,k,k,i<4?'#b53d23':i<7?'#f88b2b':'#fff0a2');}
    rect(p.x-size/2-3,p.y-size/2-3,size+6,size+6,'#ba4c24');rect(p.x-size/2-2,p.y-size/2-2,size+4,size+4,'#ffc75e');
    rect(p.x-size/2,p.y-size/2,size,size,'#fff3bf');rect(p.x-size/2+2,p.y-size/2+2,Math.max(1,size/3),2,'#8e391c');
   }else{rect(p.x-size/2,p.y-size/2,size,size,'#35271f');rect(p.x-size/2+1,p.y-size/2+1,Math.max(1,size/3),2,'#ad7450');}
  }
  function input(){
   let x=Number(keys.has('right'))-Number(keys.has('left')),y=Number(keys.has('down'))-Number(keys.has('up'));
   const aim=drag||mouse;
   if(aim){const dy=aim.y-s.player.y,dx=aim.x-s.player.x;if(!x)x=clamp(dx*12,-1,1);if(!y)y=clamp(dy*12,-1,1);}
   if(Math.abs(x)>.35){lastAim=Math.sign(x);lastAimAt=s.elapsed;}
   return {x,y};
  }
  function clear(){keys.clear();drag=null;mouse=null;lastAim=0;lastAimAt=-1;game.cancelInput();}
  function stop(){cancelAnimationFrame(frame);running=false;clear();}
  function renderIntro(){const str=lines[line];intro.querySelector('p').textContent=str.slice(0,Math.floor(chars));}
  function tick(ts){
   if(!running||!shown||document.hidden||!isBattleRunning()){stop();if(phase==='play'){wait=true;resume.hidden=false;}return;}
   const dt=clamp((ts-clock)/1000,0,.05);clock=Math.max(ts,clock);
   if(phase==='intro'){chars=Math.min(lines[line].length,chars+dt*35);renderIntro();}
   if(phase==='play'){game.update(dt,input());draw();if(s.finished){finish();return;}}
   frame=requestAnimationFrame(tick);
  }
  function start(){if(running||!shown||wait||document.hidden||!isBattleRunning()||!ask.hidden||phase==='result')return;running=true;clock=performance.now();frame=requestAnimationFrame(tick);}
  function advance(){
   if(phase!=='intro'||!ask.hidden)return;
   if(chars<lines[line].length){chars=lines[line].length;renderIntro();return;}
   if(line+1<lines.length){line++;chars=0;renderIntro();return;}
   phase='play';intro.hidden=true;play.hidden=false;wait=!isBattleRunning();resume.hidden=!wait;draw();api.panel.focus({preventScroll:true});start();
  }
  function hit(special=false){
   if(phase!=='play'||!running)return;
   const steer=Number(keys.has('right'))-Number(keys.has('left'));
   const aim=mouse&&Math.abs(mouse.x-s.player.x)>.065?Math.sign(mouse.x-s.player.x):s.elapsed-lastAimAt<.28?lastAim:0;
   game.press(steer||aim,special);
  }
  function finish(){
   stop();phase='result';play.hidden=true;const result=q('[data-pok-result]');result.hidden=false;
   result.querySelector('strong').textContent=s.points[0]>s.points[1]?'練習賽勝利！':s.points[0]<s.points[1]?'這次對手勝出':'練習賽和局';
   result.querySelector('p').textContent=`${s.points[0]} : ${s.points[1]}　最長來回 ${s.longest} 次　小遊戲分數 ${s.points[0]*100}`;
   q('[data-pok-quit]').hidden=true;q('[data-pok-done]').focus();
  }
  intro.addEventListener('click',advance,opts);renderIntro();
  const controls={ArrowLeft:'left',a:'left',ArrowRight:'right',d:'right',ArrowUp:'up',w:'up',ArrowDown:'down',s:'down'};
  api.panel.addEventListener('keydown',e=>{
   if(phase==='intro'&&['Enter',' '].includes(e.key)&&!e.target.closest('button')){e.preventDefault();if(!e.repeat)advance();return;}
   if(phase!=='play'||!running)return;
   if(e.key===' '||e.key.toLowerCase()==='z'||e.key.toLowerCase()==='x'){e.preventDefault();if(!e.repeat)hit(e.key.toLowerCase()==='x');return;}
   const k=controls[e.key];if(k){e.preventDefault();keys.add(k);}
  },opts);
  window.addEventListener('keyup',e=>keys.delete(controls[e.key]),opts);window.addEventListener('blur',clear,opts);
  const pointerTarget=e=>{
   const r=canvas.getBoundingClientRect(),sx=(e.clientX-r.left)*320/r.width,sy=(e.clientY-r.top)*240/r.height,y=clamp((sy-78)/140,.55,.94);
   return {id:e.pointerId,x:clamp((sx-160)/(65+75*y),-.92,.92),y};
  };
  // Mouse: hover steers, a click anywhere in the court strikes. Touch still
  // uses drag plus the large on-screen buttons; context menu is suppressed only here.
  canvas.addEventListener('pointerdown',e=>{
   if(!running)return;
   if(e.pointerType==='mouse'){
    if(e.button!==0&&e.button!==2)return;
    e.preventDefault();mouse=pointerTarget(e);hit(e.button===2);api.panel.focus({preventScroll:true});return;
   }
   if(e.button!==0)return;e.preventDefault();canvas.setPointerCapture(e.pointerId);drag=pointerTarget(e);
  },opts);
  canvas.addEventListener('pointermove',e=>{if(!running)return;if(e.pointerType==='mouse')mouse=pointerTarget(e);else if(drag?.id===e.pointerId)drag=pointerTarget(e);},opts);
  canvas.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')mouse=null;},opts);
  canvas.addEventListener('contextmenu',e=>e.preventDefault(),opts);
  for(const evt of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(evt,e=>{if(drag?.id===e.pointerId)drag=null;},opts);
  for(const [selector,special] of [['[data-pok-hit]',false],['[data-pok-special]',true]]){
   const button=q(selector);
   button.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();hit(special);api.panel.focus({preventScroll:true});},opts);
   button.addEventListener('click',e=>{if(e.detail===0)hit(special);},opts);
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&running){stop();if(phase==='play'){wait=true;resume.hidden=false;}}else if(!document.hidden&&shown&&phase==='intro')start();},opts);
  resume.onclick=()=>{if(!isBattleRunning())return;wait=false;resume.hidden=true;start();api.panel.focus({preventScroll:true});};
  q('[data-pok-quit]').onclick=()=>{stop();ask.hidden=false;};
  q('[data-pok-keep]').onclick=()=>{ask.hidden=true;start();};
  q('[data-pok-abandon]').onclick=()=>api.abandon();
  q('[data-pok-done]').onclick=()=>api.complete();
  draw();
  return {resume(){shown=true;if(phase==='play'){wait=true;resume.hidden=false;draw();}else start();},
   suspend(){shown=false;stop();},
   interrupt(dismiss){stop();if(phase==='play'){wait=true;resume.hidden=false;}dismiss();},
   destroy(){stop();ac.abort();}};
 }};
}
window.PokATok={entry,createGame};
})();
