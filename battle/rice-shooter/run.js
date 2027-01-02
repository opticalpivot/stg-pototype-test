/* 飯糰大軍: Nagakute mini-game (move-and-shoot). Owns no campaign or battle state. */
(function(root){
'use strict';
if(typeof require==='function'){require('../../shared/i18n/i18n.js');require('../../shared/i18n/zh-Hant/game-shooter.js');}
const t=(key,params)=>(root.I18N||globalThis.I18N).t('shooter.'+key,params);
const base=typeof document==='object'&&document.currentScript?new URL('.',document.currentScript.src).href:'';
const W=800,H=520;
// Perspective: k is the scale. The camp line is k=1; larger depth d is farther and closer to the vanishing point.
const LIMIT=60,HORIZON=60,GROUND=365,DEEP=3.5,MUZZLE=-.2,FLY=5.5,AMMO=80,FIRE=.11,REFILL=3/FIRE,FULL=60,BOSS_AT=45,CLONE_TIME=6;
const CLONES=[-140,-70,0,70,140];
const DIFF={easy:{rate:2.6,speed:.07,life:18,surge:10,boss:40},normal:{rate:4,speed:.082,life:15,surge:14,boss:60},hard:{rate:5,speed:.1,life:10,surge:20,boss:80}};
// Cut-in frame durations (ms) of the supplied animation, and its sheet cell.
const CUT_MS=[160,30,30,30,30,30,30,30,30,30,30,30,90,160,130,190,160,130,160,160,130,30,30,30,30,30,30,30,30,30,290];
const CUT=CUT_MS.reduce((a,b)=>a+b)/1000,CELL_W=640,CELL_H=336;
const GAUGE={x:757,y:296,r:34},POT={x:757,y:381,r:37};
// [start, voice, frequency, seconds, level]
const SOUNDS={
 fire:[[0,'wood',560,.05,.09]],feed:[[0,'koto',880,.14,.14]],refill:[[0,'wood',320,.06,.12]],
 fault:[[0,'drum',160,.22,.3]],wave:[[0,'drum',200,.2,.3],[.18,'drum',200,.2,.3]],
 full:[[0,'koto',587.33,.14,.17],[.07,'koto',880,.22,.2]],special:[[0,'fue',587.33,.25,.15],[.22,'fue',880,.5,.15]],
 done:[[0,'fue',587.33,.3,.14],[.26,'fue',783.99,.3,.14],[.52,'fue',880,.8,.14]]
};
// Campaign reward (#29): finishing counts, win or lose.
function reward({survived,boss}){return {tier:survived?boss?3:2:1,line:t('reward')};}
const kOf=d=>1/(1+d),px=(X,k)=>400+X*k,py=k=>HORIZON+GROUND*k;
const depth=f=>(1-Math.min(1,f.z))*DEEP;
const tall=f=>100*kOf(depth(f))*(f.type==='boss'?3:f.type==='big'?1.5:1);
const fx=f=>px(f.X,kOf(depth(f)));

// One round. The page feeds input and calls step(); sound(id) reports what happened.
function round(difficulty='normal',random=Math.random,sound=()=>{}){
 const d=DIFF[difficulty]||DIFF.normal;
 const s={t:0,d,over:false,foes:[],balls:[],pops:[],acc:0,cool:0,ammo:AMMO,fed:0,life:d.life,combo:0,best:0,score:0,boss:null,bossDone:false,
  input:{mx:400,fire:false,fill:false},filling:false,charge:0,cut:null,ult:0,x:400,toss:0,surge:0,knead:0,tock:0};
 const pop=(text,x,y,time)=>s.pops.push({x,y,s:text,t:time});
 function add(){
  const r=random(),late=s.t>18,type=late&&r<.08?'big':late&&r<.22?'fast':'normal';
  s.foes.push({X:(random()*2-1)*290,z:0,type,hp:type==='big'?5:1,v:d.speed*(type==='big'?.6:type==='fast'?1.8:.85+random()*.3),full:0,phase:random()*7});
 }
 function fire(){
  const clones=s.ult>0;
  if(!clones&&s.ammo<1){sound('fault');s.cool=.2;return;}
  if(!clones)s.ammo--;
  s.cool=FIRE;s.toss=.07;
  for(const off of clones?CLONES:[0])s.balls.push({X:(s.x+off-400)/kOf(MUZZLE),d:MUZZLE,spin:0});
  sound('fire');
 }
 function feed(f){
  f.full=.001;s.fed++;s.combo++;s.best=Math.max(s.best,s.combo);
  s.score+=(f.type==='big'?50:f.type==='fast'?20:10)+Math.min(20,s.combo/5|0);
  if(s.ult<=0&&s.charge<FULL&&++s.charge===FULL){pop(t('full'),400,200,1.4);sound('full');}
  if(s.combo%20===0)pop(t('combo',{count:s.combo}),400,160,1);
 }
 function callBoss(){
  s.boss={X:0,z:0,type:'boss',hp:d.boss,v:1/14,full:0,phase:0};s.foes.push(s.boss);
  pop(t('bossCome'),400,190,1.8);sound('wave');
 }
 function step(dt){
  if(s.over)return;
  // The cut-in freezes the whole round and cannot be skipped.
  if(s.cut!==null){s.cut+=dt;if(s.cut>=CUT){s.cut=null;s.ult=CLONE_TIME;pop(t('clones'),400,220,1.4);}return;}
  s.t+=dt;s.cool-=dt;s.toss-=dt;
  if(s.ult>0)s.ult=Math.max(0,s.ult-dt);
  if(!s.boss&&s.t>=BOSS_AT)callBoss();
  s.x+=(Math.max(30,Math.min(770,s.input.mx))-s.x)*Math.min(1,dt*18);
  s.filling=s.input.fill;
  if(s.filling){
   s.knead+=dt;s.ammo=Math.min(AMMO,s.ammo+REFILL*dt);
   if(s.ammo<AMMO&&(s.tock-=dt)<=0){s.tock=.17;sound('refill');}
  }else if(s.input.fire&&s.cool<=0)fire();
  s.acc+=dt*d.rate*(.45+s.t/LIMIT*1.1)*(s.boss?.6:1);
  while(s.acc>=1){s.acc--;add();}
  const surge=Math.floor(s.t/15);
  if(surge>s.surge&&surge<3){
   s.surge=surge;
   for(let i=0;i<d.surge+surge*d.surge*.6;i++){add();s.foes.at(-1).z=-random()*.18;}
   pop(t('surge'),400,190,1.4);sound('wave');
  }
  for(const f of s.foes){
   if(f.full){f.full+=dt;f.z-=dt*.08;continue;}
   f.z+=f.v*dt;
   if(f.z>=1){
    const boss=f.type==='boss';f.gone=true;s.life-=boss?5:1;s.combo=0;
    pop(t(boss?'bossMiss':'miss'),fx(f),py(1)-30,boss?1.6:.7);sound('fault');
   }
  }
  for(const b of s.balls){
   const next=b.d+FLY*dt;let hit=null;
   for(const f of s.foes){
    if(f.full||f.gone||f.z<0)continue;
    const fd=depth(f);if(fd<b.d-.08||fd>next+.08)continue;
    if(Math.abs(b.X-f.X)<(f.type==='boss'?80:f.type==='big'?42:30)&&(!hit||fd<depth(hit)))hit=f;
   }
   b.d=next;b.spin+=dt*12;
   if(hit){
    b.gone=true;
    if(--hit.hp<=0){
     if(hit.type==='boss'){s.bossDone=true;s.score+=500;pop(t('bossFed'),400,200,2);}
     feed(hit);sound('feed');
    }
   }else if(b.d>DEEP+.3){b.gone=true;s.combo=0;}
  }
  s.balls=s.balls.filter(b=>!b.gone);
  s.foes=s.foes.filter(f=>!f.gone&&f.full<.7);
  for(const p of s.pops){p.t-=dt;p.y-=dt*20;}
  s.pops=s.pops.filter(p=>p.t>0);
  if(s.life<=0||s.t>=LIMIT)s.over=true;
 }
 s.step=step;
 s.special=()=>{if(s.over||s.cut!==null||s.ult>0||s.charge<FULL)return false;s.charge=0;s.cut=0;sound('special');return true;};
 return s;
}

function drawer(g,art){
 const ready=img=>img.complete&&img.naturalWidth;
 function sprite(img,x,y,h,filter){
  if(!ready(img))return;
  const w=h*img.naturalWidth/img.naturalHeight;
  g.save();g.imageSmoothingEnabled=false;if(filter)g.filter=filter;g.drawImage(img,x-w/2,y-h,w,h);g.restore();
 }
 function riceBall(x,y,r,spin=0){
  g.save();g.translate(x,y);g.rotate(spin);
  g.fillStyle='#fdf6da';g.strokeStyle='#6b5330';g.lineWidth=Math.max(1,r*.15);
  g.beginPath();g.moveTo(0,-r);g.quadraticCurveTo(r*.35,-r,r,r*.6);g.quadraticCurveTo(r*.8,r,0,r);g.quadraticCurveTo(-r*.8,r,-r,r*.6);g.quadraticCurveTo(-r*.35,-r,0,-r);g.fill();g.stroke();
  g.fillStyle='#456041';g.fillRect(-r*.35,r*.2,r*.7,r*.8);g.restore();
 }
 function text(str,x,y,size=16,color='#3f2919',align='center'){
  g.font='bold '+size+'px system-ui,"Microsoft JhengHei",sans-serif';g.textAlign=align;g.textBaseline='middle';
  g.lineWidth=4;g.strokeStyle='#fff3d6';g.strokeText(str,x,y);g.fillStyle=color;g.fillText(str,x,y);
 }
 function tub(x,y){
  g.fillStyle='#8a5a32';g.strokeStyle='#3b2414';g.lineWidth=2;g.beginPath();g.moveTo(x-19,y-8);g.lineTo(x+19,y-8);g.lineTo(x+15,y+12);g.lineTo(x-15,y+12);g.closePath();g.fill();g.stroke();
  g.fillStyle='#fdf6da';g.beginPath();g.ellipse(x,y-8,17,8,0,Math.PI,0);g.fill();g.stroke();
  g.strokeStyle='#d9b26a';g.beginPath();g.moveTo(x-17,y+1);g.lineTo(x+17,y+1);g.stroke();
 }
 function field(){
  const sky=g.createLinearGradient(0,0,0,HORIZON+40);sky.addColorStop(0,'#9db8c4');sky.addColorStop(1,'#eadbb5');
  g.fillStyle=sky;g.fillRect(0,0,W,HORIZON+40);
  g.fillStyle='#8a9a78';g.beginPath();g.moveTo(0,HORIZON+20);
  for(const [x,y] of [[90,30],[190,62],[300,40],[400,66],[520,28],[640,60],[730,38],[800,55]])g.lineTo(x,y);
  g.lineTo(800,HORIZON+20);g.fill();
  const land=g.createLinearGradient(0,HORIZON+15,0,H);land.addColorStop(0,'#c9b48a');land.addColorStop(.35,'#b7975f');land.addColorStop(1,'#6f5334');
  g.fillStyle=land;g.fillRect(0,HORIZON+15,W,H);
  const edge=kOf(DEEP+1.6);
  for(let i=0;i<24;i++){
   const a=i*.4-.4,k0=kOf(a),k1=kOf(a+.2);if(k0<edge)break;
   g.fillStyle='#4a331826';g.fillRect(0,py(k1),W,py(k0)-py(k1));
  }
  g.strokeStyle='#4a331845';g.lineWidth=1.5;
  for(let X=-1440;X<=1440;X+=120){g.beginPath();g.moveTo(px(X,edge),py(edge));g.lineTo(px(X,1.6),py(1.6));g.stroke();}
  g.fillStyle='#e0c58f66';g.beginPath();g.moveTo(px(-330,edge),py(edge));g.lineTo(px(330,edge),py(edge));g.lineTo(px(330,1.6),py(1.6));g.lineTo(px(-330,1.6),py(1.6));g.fill();
  const haze=g.createLinearGradient(0,HORIZON+15,0,HORIZON+110);haze.addColorStop(0,'#eadbb5ee');haze.addColorStop(1,'#eadbb500');
  g.fillStyle=haze;g.fillRect(0,HORIZON+15,W,95);
 }
 function cutin(c){
  let f=0,ms=c*1000;while(f<CUT_MS.length-1&&ms>=CUT_MS[f])ms-=CUT_MS[f++];
  g.save();g.fillStyle='rgba(18,11,8,'+.5*Math.max(0,Math.min(1,c/.15,(CUT-c)/.25))+')';g.fillRect(0,0,W,H);
  if(ready(art.cutin)){
   const h=CELL_H*W/CELL_W;
   g.imageSmoothingEnabled=false;g.drawImage(art.cutin,f%6*CELL_W,Math.floor(f/6)*CELL_H,CELL_W,CELL_H,0,H-h,W,h);
  }
  g.restore();
 }
 return function draw(s){
  field();
  g.strokeStyle='#8a3d22';g.lineWidth=4;g.setLineDash([14,8]);g.beginPath();g.moveTo(0,py(1));g.lineTo(W,py(1));g.stroke();g.setLineDash([]);
  if(!s.over){
   const X=(s.x-400)/kOf(MUZZLE);g.strokeStyle='#fff3a055';g.lineWidth=2;g.setLineDash([6,10]);
   g.beginPath();g.moveTo(s.x,py(1));g.lineTo(px(X,kOf(DEEP)),py(kOf(DEEP)));g.stroke();g.setLineDash([]);
  }
  const items=[...s.foes.filter(f=>f.z>=0).map(f=>({d:depth(f),f})),...s.balls.map(b=>({d:b.d,b}))].sort((a,b)=>b.d-a.d);
  for(const {d,f,b} of items){
   const k=kOf(d);
   if(b){riceBall(px(b.X,k),py(k)-45*k,Math.max(2,11*k),b.spin);continue;}
   const h=tall(f),x=fx(f)+(f.full?0:Math.sin(s.t*9+f.phase)*3*k),y=py(k);
   g.globalAlpha=f.full?Math.max(0,1-f.full/.7):1;
   g.fillStyle='#3b2a1b40';g.beginPath();g.ellipse(x,y,h*.25,h*.07,0,0,7);g.fill();
   sprite(f.full?art.back:art.soldier,x,y,f.full?h*.75:h,f.type==='boss'?'sepia(.35) saturate(1.7) hue-rotate(-18deg) brightness(.92)':f.type==='big'?'hue-rotate(-30deg) saturate(1.3)':f.type==='fast'?'hue-rotate(40deg) brightness(1.15)':null);
   g.globalAlpha=1;
   if(f.full)text('♥',x,y-h,8+h*.15,'#b3432c');
   else if(f.type==='big')text('●'.repeat(Math.max(0,f.hp)),x,y-h-6,10,'#8a3d22');
  }
  art.village.forEach((v,i)=>{
   const x=i?744:56,beat=(s.knead*2.2+i*.5)%1,busy=s.filling&&s.ammo<AMMO,img=busy&&beat<.35?v.toss:v.hold;
   if(ready(img)){
    const k=90/67,w=img.naturalWidth*k,bob=busy&&beat>.65?2:0;
    g.save();g.imageSmoothingEnabled=false;g.translate(x,531+bob);if(i)g.scale(-1,1);g.drawImage(img,-23*k,-90,w,90);g.restore();
   }
   tub(x+(i?-46:46),506);
   if(busy)riceBall(x+(s.x-x)*beat,450-Math.sin(beat*Math.PI)*110,9,beat*8*(i?-1:1));
  });
  if(s.ult>0){
   g.globalAlpha=s.ult<1.5&&Math.floor(s.ult*10)%2?.35:.8;
   for(const off of CLONES)if(off)sprite(s.toss>0?art.toss:art.karin,s.x+off,517,82);
   g.globalAlpha=1;text(t('cloneTime',{count:s.ult.toFixed(1)}),s.x,405,18,'#8a3d22');
  }
  sprite(s.toss>0?art.toss:art.karin,s.x,517,90);
  const boss=s.boss;
  if(boss&&!boss.full&&!boss.gone){
   g.fillStyle='#3b2a1bcc';g.fillRect(240,40,320,20);g.fillStyle='#d0553a';g.fillRect(242,42,316*Math.max(0,boss.hp)/s.d.boss,16);
   text(t('bossLeft',{count:Math.max(0,boss.hp)}),400,50,14);
  }
  g.fillStyle='#3b2a1bcc';g.fillRect(14,42,204,24);g.fillStyle=s.filling?'#77a7c9':s.ammo<=20?'#d0553a':'#e8c26a';
  g.fillRect(16,44,200*s.ammo/AMMO,20);text(t(s.filling?'filling':'ammo',{count:Math.floor(s.ammo),max:AMMO}),116,54,14);
  const full=s.charge>=FULL;
  g.fillStyle=full&&Math.floor(s.t*6)%2?'#f2a23c':'#5a4028';g.beginPath();g.arc(GAUGE.x,GAUGE.y,GAUGE.r,0,7);g.fill();
  g.strokeStyle=full?'#fff3a0':'#e8c26a';g.lineWidth=7;g.beginPath();g.arc(GAUGE.x,GAUGE.y,GAUGE.r,-Math.PI/2,-Math.PI/2+Math.PI*2*s.charge/FULL);g.stroke();
  text(t(full?'ready':'charge'),GAUGE.x,GAUGE.y-8,14);text(full?t('readyKey'):s.charge+'／'+FULL,GAUGE.x,GAUGE.y+12,12);
  g.fillStyle='#7a5232';g.beginPath();g.arc(POT.x,POT.y,POT.r,0,7);g.fill();riceBall(POT.x,POT.y-11,15);text(t('pot'),POT.x,POT.y+19,12);
  if(!s.over&&!s.filling&&s.ult<=0&&s.ammo<=20)text(t(s.ammo>=1?'low':'empty'),s.x,395,18,'#a0402a');
  for(const p of s.pops)text(p.s,p.x,p.y,22,'#8a3d22');
  text(t('time',{count:Math.ceil(LIMIT-s.t)}),16,24,18,'#3f2919','left');text(t('score',{count:s.score}),784,24,18,'#3f2919','right');
  text(t('status',{fed:s.fed,life:Math.max(0,s.life)}),400,24,16);
  if(s.cut!==null)cutin(s.cut);
 };
}

function entry({delay=7,background,portrait,isBattleRunning}){
 return {title:t('title'),delay,notify:true,waitLabel:t('wait'),mount(surface,api){
  api.backdrop(background);
  surface.innerHTML=`<div class="rs-card">
   <div data-shooter-intro tabindex="0" aria-label="${t('talkLabel')}">
    <div class="karin-cast" aria-hidden="true"></div><div class="karin-script"><strong class="karin-name">${t('karin')}</strong>
    <small class="rs-fiction">${t('fiction')}</small><p></p><span class="karin-reader" aria-live="polite"></span><small class="karin-cue"></small></div>
   </div>
   <div data-shooter-play hidden>
    <canvas data-shooter-board width="${W}" height="${H}" aria-label="${t('board')}"></canvas>
    <div class="rs-controls"><span data-shooter-hint aria-live="polite"></span><button data-shooter-resume type="button" hidden>${t('resume')}</button><button data-shooter-back type="button" hidden>${t('back')}</button></div>
   </div>
   <div data-shooter-result hidden><div class="rs-end"><img class="rs-portrait" alt=""><div><strong data-shooter-end-title></strong><p data-shooter-end-line></p><p data-shooter-final></p><button type="button" data-shooter-done>${t('done')}</button></div></div></div>
   <button type="button" class="rs-quit" data-shooter-quit>${t('quit')}</button>
   <div data-shooter-confirm hidden><p>${t('confirm')}</p><button type="button" data-shooter-cancel>${t('keep')}</button> <button type="button" data-shooter-leave>${t('leave')}</button></div>
  </div>`;
  const q=s=>surface.querySelector(s),ctl=new AbortController(),opts={signal:ctl.signal};
  const intro=q('[data-shooter-intro]'),play=q('[data-shooter-play]'),result=q('[data-shooter-result]'),confirm=q('[data-shooter-confirm]');
  const canvas=q('[data-shooter-board]'),g=canvas.getContext('2d');
  const close=api.panel.querySelector('[data-close]');
  const load=src=>{const i=new Image();i.onload=()=>{if(phase==='play'&&!running)paint();};i.src=src;return i;};
  let phase='intro',line=0,letters=0,typing=0,shown=false,running=false,af=0,last=0,game=null,sent=false;
  const art={karin:load(base+'../rice-karin.webp?v=rice3'),toss:load(base+'../rice-karin-throw.webp?v=rice4'),soldier:load(base+'../rice-soldier.webp?v=rice3'),
   back:load(base+'../rice-soldier-return.webp?v=rice5'),cutin:load(base+'karin-cutin-sheet.webp?v=1'),
   village:['a','b'].map(n=>({hold:load(base+'village-'+n+'.png?v=1'),toss:load(base+'village-'+n+'-throw.png?v=1')}))};
  const draw2d=drawer(g,art),paint=()=>{if(game)draw2d(game);};
  const sound=root.SideGameSfx.create(SOUNDS);
  const ring=id=>{sound.play(id);surface.dataset.sfxPlayed=JSON.stringify(sound.played);};
  for(const type of ['pointerdown','keydown'])surface.addEventListener(type,sound.unlock,{...opts,capture:true,passive:true});
  const story=[t('story1'),t('story2'),t('story3')];
  if(portrait){const pic=document.createElement('img');pic.alt='';pic.src=portrait;intro.querySelector('.karin-cast').append(pic);q('.rs-portrait').src=portrait;}else q('.rs-portrait').hidden=true;

  // Input. Buttons are read from e.buttons: a second button pressed while one is held only sends pointermove.
  let potHeld=false,keyHeld=false,right=false,left=false;
  const release=()=>{potHeld=keyHeld=right=left=false;apply();};
  function apply(){if(game){game.input.fire=left&&!potHeld;game.input.fill=right||keyHeld||potHeld;}}
  function point(e){
   // The canvas keeps its aspect ratio inside its box (object-fit: contain).
   const r=canvas.getBoundingClientRect(),k=Math.min(r.width/W,r.height/H)||1;
   return {x:(e.clientX-r.left-(r.width-W*k)/2)/k,y:(e.clientY-r.top-(r.height-H*k)/2)/k};
  }
  const on=(p,c)=>Math.hypot(p.x-c.x,p.y-c.y)<c.r;
  function read(e){
   if(!running)return;
   const p=point(e);game.input.mx=p.x;
   if(e.button===1&&(e.buttons&4))game.special();
   left=!!(e.buttons&1);right=!!(e.buttons&2);if(!left)potHeld=false;
   apply();
  }
  canvas.addEventListener('pointerdown',e=>{
   e.preventDefault();if(!running)return;
   const p=point(e);
   if(e.button===1){game.special();return;}
   canvas.setPointerCapture(e.pointerId);
   if(e.button===0&&on(p,GAUGE)){game.special();return;}
   if(e.button===0&&on(p,POT))potHeld=true;
   read(e);
  },opts);
  canvas.addEventListener('pointermove',read,opts);
  canvas.addEventListener('pointerup',read,opts);
  canvas.addEventListener('pointercancel',release,opts);
  canvas.addEventListener('contextmenu',e=>e.preventDefault(),opts);
  canvas.addEventListener('mousedown',e=>e.preventDefault(),opts);
  document.addEventListener('keydown',e=>{
   if(!running||e.ctrlKey||e.metaKey||e.altKey||e.target?.closest?.('input, textarea, select'))return;
   if(e.code==='KeyR'){keyHeld=true;apply();}
   else if(e.code==='Space'){if(!e.repeat)game.special();}
   else return;
   e.preventDefault();e.stopPropagation();sound.unlock();
  },{...opts,capture:true});
  window.addEventListener('keyup',e=>{if(e.code==='KeyR'){keyHeld=false;apply();}},opts);
  window.addEventListener('blur',release,opts);

  const stop=()=>{running=false;cancelAnimationFrame(af);af=0;clearTimeout(typing);typing=0;release();};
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
   // Difficulty is read once, at the first real start.
   phase='play';game=round(api.difficulty?.()||'normal',Math.random,ring);draw();start();
  }
  intro.addEventListener('click',progress,opts);
  intro.addEventListener('keydown',e=>{if(!e.repeat&&(e.key==='Enter'||e.key===' ')){e.preventDefault();progress();}},opts);
  function draw(){
   intro.hidden=phase!=='intro'||!confirm.hidden;play.hidden=phase!=='play'||!confirm.hidden;result.hidden=phase!=='result'||!confirm.hidden;
   q('[data-shooter-quit]').hidden=phase==='result'||!confirm.hidden;
   if(phase==='intro'){write();return;}
   if(phase==='result'){
    const survived=game.life>0;
    q('[data-shooter-end-title]').textContent=t(survived?'survived':'overrun');
    q('[data-shooter-end-line]').textContent=t(!survived?'endLost':game.bossDone?'endFull':'endHungry');
    q('[data-shooter-final]').textContent=t('result',{score:game.score,fed:game.fed,best:game.best});
    return;
   }
   const battle=isBattleRunning();
   const hint=running?t('help'):t(battle?'hintKept':'hintPaused');
   if(q('[data-shooter-hint]').textContent!==hint)q('[data-shooter-hint]').textContent=hint;
   q('[data-shooter-resume]').hidden=running||!battle;q('[data-shooter-back]').hidden=running||battle;
   canvas.dataset.time=String(Math.floor(game.t*10));
   paint();
  }
  function tick(now){
   if(!running||!shown||document.hidden||!isBattleRunning()){stop();draw();return;}
   game.step(Math.max(0,Math.min(.05,(now-last)/1000)));last=now;
   if(game.over){stop();phase='result';ring('done');draw();q('[data-shooter-done]').focus();return;}
   draw();af=requestAnimationFrame(tick);
  }
  function start(){if(!shown||document.hidden||!isBattleRunning()||!confirm.hidden||running||phase!=='play')return;running=true;last=performance.now();draw();af=requestAnimationFrame(tick);}
  q('[data-shooter-resume]').onclick=start;q('[data-shooter-back]').onclick=api.hide;
  q('[data-shooter-done]').onclick=()=>{if(sent)return;sent=true;api.complete(reward({survived:!!game&&game.life>0,boss:!!game&&game.bossDone}));};
  q('[data-shooter-quit]').onclick=()=>{confirm.hidden=false;stop();draw();q('[data-shooter-cancel]').focus();};
  q('[data-shooter-cancel]').onclick=()=>{confirm.hidden=true;draw();if(phase==='intro')intro.focus();else q('[data-shooter-resume]').focus();};
  q('[data-shooter-leave]').onclick=()=>api.abandon();
  document.addEventListener('visibilitychange',()=>{if(document.hidden){stop();draw();}else if(phase==='intro')write();},opts);
  return {
   resume(){shown=true;api.panel.dataset.shooter='true';close.textContent=t('back');draw();if(phase==='intro')say();},
   suspend(){shown=false;stop();delete api.panel.dataset.shooter;close.textContent=(root.I18N||globalThis.I18N).t('host.close');},
   interrupt(dismiss){stop();dismiss();},
   destroy(){stop();ctl.abort();sound.close();delete api.panel.dataset.shooter;}
  };
 }};
}
const api={entry,round,reward,FULL,AMMO,CUT};
if(typeof module==='object'&&module.exports)module.exports=api;else root.RiceShooter=api;
})(typeof self==='undefined'?globalThis:self);
