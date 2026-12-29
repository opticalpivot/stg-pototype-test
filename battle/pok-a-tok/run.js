/* Original fictional Late Classic Maya ballgame arcade prototype. */
(() => {
'use strict';
if(typeof require==='function'){require('../../shared/i18n/i18n.js');require('../../shared/i18n/zh-Hant/game-pok.js');}
var _t=(key,params)=>globalThis.I18N.t(key,params);
const asset = typeof document==='undefined'?null:new URL('./', document.currentScript.src);
const art = name=>new URL(name,asset).href;
const GOAL=11, RING_Y=.42, RING_Z=.36, GRAVITY=3.1;
const MAX_CHARGE=100;
const MODES={
 easy:{pace:.88,cpuSpeed:.70,cpuError:1.48,cpuDelay:1.35,reachX:.30,reachY:.135,buffer:.36,cpuAim:.10,cpuReach:.18,cpuHesitate:.31,charge:45,clean:55,specialSpeed:2.15,specialHesitate:.48,specialDelay:.29,specialReach:.69},
 normal:{pace:1,cpuSpeed:.90,cpuError:1.1,cpuDelay:1.12,reachX:.25,reachY:.11,buffer:.28,cpuAim:.24,cpuReach:.20,cpuHesitate:.19,charge:40,clean:50,specialSpeed:2.05,specialHesitate:.53,specialDelay:.24,specialReach:.67},
 hard:{pace:1.13,cpuSpeed:1.10,cpuError:.85,cpuDelay:.90,reachX:.21,reachY:.096,buffer:.23,cpuAim:.42,cpuReach:.22,cpuHesitate:.09,charge:32,clean:45,specialSpeed:1.88,specialHesitate:.36,specialDelay:.16,specialReach:.82}
};
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const reflect=x=>{while(x>1||x< -1)x=x>1?2-x:-2-x;return x;};
// A ballcourt has no net; only hips can return the ball. Score/2-bounce limit
// and one-player-per-side are arcade rules, not claimed as ancient exact rules.
function createGame(random=Math.random,emit=()=>{},difficulty='normal'){
 const mode=MODES[difficulty]||MODES.normal;
 const state={elapsed:0,points:[0,0],player:{x:0,y:.76,hit:0,move:false},cpu:{x:0,y:.21,hit:0,move:false},
  ball:null,serveDelay:.65,server:1,round:0,rally:0,longest:0,finished:false,note:_t('game-pok.state.note.1'),noteUntil:1,aim:0,window:0,cpuAim:0,cpuDelay:0,charge:0,wantsSpecial:false,specialCount:0,cpuReturns:0};
 function say(note){state.note=note;state.noteUntil=state.elapsed+1.2;}
 function point(side,n,note){emit(n>1?(side===0?'ring':'ringFoe'):side===0?'point':'lost');state.points[side]=Math.min(GOAL,state.points[side]+n);state.longest=Math.max(state.longest,state.rally);state.rally=0;state.ball=null;state.window=0;state.wantsSpecial=false;state.serveDelay=.9;state.round++;state.server=1-state.server;state.finished=state.points.some(n=>n>=GOAL);say(note);}
 function pace(){return Math.min(.76,.52+.025*state.round+.026*state.rally)*mode.pace;}
 function strike(side,actor,aim=0,serve=false){
  const prev=state.ball, x=serve?actor.x:prev.x,y=serve?actor.y:prev.y;
  const special=side===0&&!serve&&state.wantsSpecial&&state.charge>=MAX_CHARGE;
  const speed=pace()*(special?mode.specialSpeed:1),vy=side===0?-speed:speed;
  let vx=(random()-.5)*.54,vz=1.35;
  const clean=!serve&&Math.abs(x-actor.x)<=.13&&Math.abs(y-actor.y)<=.052;
  // Direction is a court shot, not a ring target. The contact offset and
  // height determine the trajectory; no solving for the ring coordinates.
  if(!serve){
   const offset=clamp(x-actor.x,-.25,.25);
   const angle=aim*(1.45+(aim*x<0?.55*Math.abs(x):0)) + offset*2.1;
   const jitter=clean?0:(random()-.5)*.12;
   if(aim)vx=clamp(speed*(angle+jitter),-2.6,2.6);
   else vx=clamp(offset*2.7+(random()-.5)*(side===1?.30*mode.pace:.20),-.9,.9)*(special?1.55:1);
   const contact=clamp((prev.z-.2)*.38,-.12,.14);
   vz=special?1.10+contact:aim?1.31+contact+clamp((actor.y-y)*(side===0?1:-1)*.8,-.08,.08):1.35;
  }
  const late=side===0&&random()<mode.cpuHesitate+(clean?.08:0)+(special?mode.specialHesitate:0);
  state.ball={x,y,z:.16,vx,vy,vz,last:side,bounces:0,special,trail:[],late};
  if(special)state.cpuDelay=Math.max(state.cpuDelay,mode.specialDelay);
  emit(serve?'serve':side===1?'foe':special?'special':clean?'clean':'hit');
  actor.hit=special?.40:.30;state.window=0;state.wantsSpecial=false;
  if(!serve){
   state.rally++;state.longest=Math.max(state.longest,state.rally);
   if(side===0){
    if(special){state.charge=0;state.specialCount++;say(_t('game-pok.createGame.strike.1'));}
    else{const before=state.charge;state.charge=Math.min(MAX_CHARGE,state.charge+(clean?mode.clean:mode.charge));if(before<MAX_CHARGE&&state.charge===MAX_CHARGE)emit('ready');say(state.charge===MAX_CHARGE?_t('game-pok.createGame.strike.2'):aim&&clean?_t('game-pok.createGame.strike.3'):_t('game-pok.createGame.strike.4'));}
   }else say(_t('game-pok.createGame.strike.5'));
  }
  else say(side===0?_t('game-pok.createGame.strike.6'):_t('game-pok.createGame.strike.7'));
 }
 function press(aim=0,special=false){
  if(state.finished)return false;
  if(special&&state.charge<MAX_CHARGE){say(_t('game-pok.createGame.press.1'));return false;}
  if(!state.ball)return false;
  state.aim=clamp(aim,-1,1);state.wantsSpecial=!!special;state.window=special?mode.buffer+.06:mode.buffer;state.player.hit=special?.40:.30;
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
  if(!state.ball){state.serveDelay-=dt;if(state.serveDelay<=0)strike(state.server,state.server===0?p:c,0,true);return;}
  const ball=state.ball;
  // CPU has finite response time and movement, not a teleport to the ball.
  if(ball.vy<0){
   state.cpuDelay-=dt;
   if(state.cpuDelay<=0){
    const t=Math.max(0,(c.y-ball.y)/ball.vy);
    const error=(random()-.5)*Math.max(.12,.42-state.round*.045)*mode.cpuError;
    state.cpuAim=clamp(reflect(ball.x+ball.vx*t)+error,-.9,.9);
    state.cpuDelay=Math.max(.11,.24-state.round*.018)*mode.cpuDelay;
   }
   const step=Math.min(Math.abs(state.cpuAim-c.x),(.80+Math.min(.45,state.round*.09))*mode.cpuSpeed*dt);
   c.x+=Math.sign(state.cpuAim-c.x)*step;c.move=step>.0001;
  }else{const step=Math.min(Math.abs(c.x),.24*dt);c.x-=Math.sign(c.x)*step;c.move=step>.0001;}
  const oldX=ball.x,oldY=ball.y,oldZ=ball.z;
  if(ball.special){ball.trail.push({x:oldX,y:oldY,z:oldZ});if(ball.trail.length>12)ball.trail.shift();}
  ball.x+=ball.vx*dt;ball.y+=ball.vy*dt;ball.z+=ball.vz*dt;ball.vz-=GRAVITY*dt;
  if(ball.x>1||ball.x< -1){
   const wall=Math.sign(ball.x),fraction=clamp((wall-oldX)/(ball.x-oldX||1),0,1);
   const y=oldY+(ball.y-oldY)*fraction,z=oldZ+(ball.z-oldZ)*fraction;
   // Both axes must fit inside the smaller physical opening; a rim hit bounces.
   if(((y-RING_Y)/.048)**2+((z-RING_Z)/.095)**2<=1){
    point(ball.last,2,ball.last===0?_t('game-pok.createGame.update.1'):_t('game-pok.createGame.update.2'));return;
   }
   ball.x=reflect(ball.x);ball.vx*=-1;say(_t('game-pok.createGame.update.3'));emit('wall');
  }
  if(ball.z<=0){
   ball.z=0;ball.vz=Math.max(.42,-ball.vz*.71);
   if((ball.last===0&&ball.y<.5)||(ball.last===1&&ball.y>.5))ball.bounces++;
   if(ball.bounces>=2){point(ball.last,1,ball.last===0?_t('game-pok.createGame.update.4'):_t('game-pok.createGame.update.5'));return;}
  }
  const inReach=(a,player=false)=>Math.abs(a.x-ball.x)<=(player?mode.reachX:mode.cpuReach*(ball.special?mode.specialReach:1))&&Math.abs(a.y-ball.y)<=(player?mode.reachY:ball.special?.080:.105)&&ball.z<=.54;
  if(ball.vy>0&&state.window>0&&inReach(p,true)){strike(0,p,state.aim,false);return;}
  if(ball.vy<0&&c.hit<=0&&inReach(c)&&(!ball.late||ball.y<c.y-.065)){
   state.cpuReturns++;
   const aim=state.round>=1&&(random()<mode.cpuAim||(difficulty==='hard'&&state.cpuReturns%4===0))?(random()<.5?-1:1):0;
   strike(1,c,aim,false);return;
  }
  if(ball.y<-.025||ball.y>1.025){point(ball.last,1,ball.last===0?_t('game-pok.createGame.update.6'):_t('game-pok.createGame.update.7'));return;}
 }
 return {state,press,update,cancelInput,mode};
}
// Sound effects (#28), in this campaign's instruments. The rival's touches are quieter than yours.
const SOUNDS={
 serve:[[0,'slit',392,.16,.16]],
 hit:[[0,'drum',190,.18,.3]],
 clean:[[0,'drum',190,.18,.26],[0,'slit',659.25,.18,.18]],
 foe:[[0,'slit',330,.13,.1]],
 wall:[[0,'wood',260,.08,.1]],
 ready:[[0,'noise',2000,.07,.16],[.08,'noise',2000,.07,.16],[.16,'noise',2000,.09,.18]],
 special:[[0,'drum',130,.45,.42],[0,'noise',1800,.3,.18]],
 point:[[0,'ocarina',440,.18,.15],[.17,'ocarina',587.33,.36,.16]],
 lost:[[0,'ocarina',392,.2,.13],[.19,'ocarina',329.63,.36,.13]],
 ring:[[0,'ocarina',440,.16,.16],[.14,'ocarina',587.33,.16,.16],[.28,'ocarina',659.25,.6,.17],[.28,'noise',2000,.25,.16]],
 ringFoe:[[0,'ocarina',392,.2,.15],[.18,'ocarina',329.63,.2,.15],[.36,'ocarina',293.66,.6,.15]],
 win:[[.4,'drum',120,.3,.34],[.6,'drum',120,.5,.38],[.6,'ocarina',659.25,.9,.16]],
 lose:[[.5,'ocarina',329.63,.9,.14],[.5,'drum',90,.6,.28]]
};
const lines=[
 _t('game-pok.lines.1'),
 _t('game-pok.lines.2'),
 _t('game-pok.lines.3'),
 _t('game-pok.lines.4')
];
// Campaign reward (#29): finishing counts, win or lose; the score sets the tier.
function rating(own,foe){return own>=GOAL?Math.round(85+15*(GOAL-clamp(foe,0,GOAL))/GOAL):Math.round(70*clamp(own,0,GOAL)/GOAL);}
function closing(score,won){return won?(score>=95?_t('game-pok.closing.1'):_t('game-pok.closing.2')):score>=40?_t('game-pok.closing.3'):_t('game-pok.closing.4');}
function reward(own,foe){const score=rating(own,foe);return {tier:score>=70?3:score>=40?2:1,line:own>foe?_t('game-pok.reward.line.1'):_t('game-pok.reward.line.2')};}
function entry({delay=0,background,portrait,isBattleRunning=()=>true,random=Math.random}={}){
 return {title:_t('game-pok.entry.1'),delay,notify:true,waitLabel:_t('game-pok.entry.waitLabel.1'),mount(surface,api){
  surface.innerHTML=`<div class="pok-game">
   <div class="pok-intro" data-pok-intro tabindex="0" role="button" aria-label="${_t('game-pok.mount.innerHTML.22')}"><img alt=""><div class="karin-script"><strong class="karin-name">${_t('game-pok.mount.innerHTML.1')}</strong><p></p><span class="karin-cue">${_t('game-pok.mount.innerHTML.2')}</span></div></div>
   <section class="pok-play" data-pok-play hidden>
     <div class="pok-hud"><strong>${_t('game-pok.mount.innerHTML.3')} <b data-pok-own>0</b></strong><span data-pok-timer>${_t('game-pok.mount.innerHTML.4')}</span><strong>${_t('game-pok.mount.innerHTML.5')} <b data-pok-cpu>0</b></strong><label>${_t('game-pok.mount.innerHTML.6')} <meter min="0" max="${GOAL}" value="0" data-pok-score aria-label="${_t('game-pok.mount.innerHTML.23')}"></meter></label></div>
     <div class="pok-body"><div class="pok-field"><canvas width="320" height="240" aria-label="${_t('game-pok.mount.innerHTML.24')}"></canvas><div data-pok-feedback role="status"></div></div>
     <aside class="pok-controls"><b>${_t('game-pok.mount.innerHTML.7')}</b><small>${_t('game-pok.mount.innerHTML.8')}</small><button data-pok-hit type="button">${_t('game-pok.mount.innerHTML.9')}<br><small>${_t('game-pok.mount.innerHTML.10')}</small></button><label class="pok-energy"><span>${_t('game-pok.mount.innerHTML.11')} <b data-pok-energy-label>0%</b></span><meter data-pok-energy min="0" max="100" value="0" aria-label="${_t('game-pok.mount.innerHTML.25')}"></meter></label><button data-pok-special type="button" aria-label="${_t('game-pok.mount.innerHTML.12')}" disabled>${_t('game-pok.mount.innerHTML.12')}<br><small>${_t('game-pok.mount.innerHTML.13')}</small></button><small>${_t('game-pok.mount.innerHTML.14')}</small><span data-pok-rally></span><button data-pok-resume hidden>${_t('game-pok.mount.innerHTML.15')}</button></aside></div>
   </section>
   <section class="pok-result" data-pok-result hidden><img class="pok-result-portrait" alt=""><div class="pok-result-dialog"><strong></strong><p></p><div data-pok-result-line></div><button data-pok-done>${_t('game-pok.mount.innerHTML.16')}</button></div></section>
   <button class="pok-quit" data-pok-quit type="button">${_t('game-pok.mount.innerHTML.17')}</button>
   <div class="pok-confirm" data-pok-confirm hidden><div><strong>${_t('game-pok.mount.innerHTML.18')}</strong><p>${_t('game-pok.mount.innerHTML.19')}</p><button data-pok-keep>${_t('game-pok.mount.innerHTML.20')}</button><button data-pok-abandon>${_t('game-pok.mount.innerHTML.21')}</button></div></div>
  </div>`;
  const q=s=>surface.querySelector(s),intro=q('[data-pok-intro]'),play=q('[data-pok-play]'),canvas=q('canvas'),ctx=canvas.getContext('2d'),field=q('.pok-field'),resume=q('[data-pok-resume]'),ask=q('[data-pok-confirm]');
  if(portrait){intro.querySelector('img').src=portrait;q('.pok-result-portrait').src=portrait;}
  if(background)api.backdrop(background);
  const sound=window.SideGameSfx?.create(SOUNDS)||{unlock(){},play(){},close(){},played:[]};
  const ring=id=>{sound.play(id);surface.dataset.sfxPlayed=JSON.stringify(sound.played);};
  const difficulty=api.difficulty?.()||'normal';
  const game=createGame(random,ring,difficulty),s=game.state,keys=new Set(),ac=new AbortController(),opts={signal:ac.signal};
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
   if(s.ball&&s.ball.vy>0&&Math.abs(s.ball.x-s.player.x)<game.mode.reachX+.06&&Math.abs(s.ball.y-s.player.y)<game.mode.reachY+.035&&s.ball.z<=.6){
    const p=project(s.player.x,s.player.y);rect(p.x-10,p.y+2,20,2,Math.abs(s.ball.y-s.player.y)<=.052&&Math.abs(s.ball.x-s.player.x)<=.13?'#fff3a6':'#288e66');
   }
   field.dataset.difficulty=difficulty;field.dataset.ball=s.ball?[`${s.ball.x.toFixed(3)}`,`${s.ball.y.toFixed(3)}`,`${s.ball.z.toFixed(3)}`].join(','):'';
   field.dataset.elapsed=s.elapsed.toFixed(2);
   field.dataset.player=[s.player.x.toFixed(3),s.player.y.toFixed(3)].join(',');
   field.dataset.assets=String(!!(arena.naturalWidth&&sprites.naturalWidth));
   field.dataset.hits=String(s.rally);
   field.dataset.incoming=String(!!s.ball&&s.ball.vy>0);field.dataset.special=String(!!s.ball?.special);field.dataset.charge=String(s.charge);field.dataset.specialCount=String(s.specialCount);
   text('[data-pok-own]',s.points[0]);text('[data-pok-cpu]',s.points[1]);q('[data-pok-score]').value=s.points[0];
   const charged=s.charge>=MAX_CHARGE;q('[data-pok-energy]').value=s.charge;text('[data-pok-energy-label]',charged?_t('game-pok.mount.draw.1'):s.charge+'%');
   q('[data-pok-special]').disabled=!charged;q('[data-pok-special]').dataset.ready=String(charged);
   text('[data-pok-rally]',_t('game-pok.mount.draw.2',{rally:s.rally}));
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
   if(s.points[0]!==s.points[1])ring(s.points[0]>s.points[1]?'win':'lose');
   result.querySelector('strong').textContent=s.points[0]>s.points[1]?_t('game-pok.finish.textContent.1'):s.points[0]<s.points[1]?_t('game-pok.finish.textContent.2'):_t('game-pok.finish.textContent.3');
   result.querySelector('p').textContent=_t('game-pok.finish.textContent.4',{value:s.points[0],value2:s.points[1],longest:s.longest,rating:rating(s.points[0],s.points[1])});
   q('[data-pok-result-line]').textContent=_t('game-pok.finish.textContent.5',{closing:closing(rating(s.points[0],s.points[1]),s.points[0]>s.points[1])});
   q('[data-pok-quit]').hidden=true;q('[data-pok-done]').focus();
  }
  intro.addEventListener('click',advance,opts);renderIntro();
  for(const type of ['pointerdown','keydown'])api.panel.addEventListener(type,sound.unlock,{...opts,capture:true,passive:true});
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
  q('[data-pok-done]').onclick=()=>api.complete(reward(s.points[0],s.points[1]));
  draw();
  return {resume(){shown=true;if(phase==='play'){wait=true;resume.hidden=false;draw();}else start();},
   suspend(){shown=false;stop();},
   interrupt(dismiss){stop();if(phase==='play'){wait=true;resume.hidden=false;}dismiss();},
   destroy(){stop();ac.abort();sound.close();}};
 }};
}
const exported={entry,createGame,reward,rating,closing,MODES};
if(typeof module!=='undefined'&&module.exports)module.exports=exported;else window.PokATok=exported;
})();
