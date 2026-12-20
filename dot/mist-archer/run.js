/* Fictional Kawanakajima rail-archery exercise. Movement belongs to the game, never to input. */
(() => {
'use strict';
const W=320,H=180,RUN=42000,NEAR=.21;
const mistUrl=new URL('mist.webp',document.currentScript.src).href;
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const path=z=>Math.sin(z/250)*38+Math.sin(z/117)*18;
const shots=[
 [1200,-.48,'target'],[3450,.48,'target'],[5600,-.73,'ally'],[6360,.67,'target'],[7750,-.3,'target'],
 [9600,.36,'target'],[10350,-.64,'target'],[12220,.68,'ally'],[12520,-.58,'target'],[14340,.76,'target'],
 [15500,-.38,'target'],[16600,.18,'ally'],[17720,.62,'target'],[18320,-.70,'target'],[20080,.18,'target'],
 [21320,-.65,'ally'],[21750,.62,'target'],[23120,-.42,'target'],[24400,.58,'target'],[24820,-.70,'target'],
 [26200,.59,'ally'],[27140,-.56,'target'],[28220,.73,'target'],[28820,-.56,'target'],[30200,-.08,'ally'],
 [31400,.52,'target'],[32540,-.72,'target'],[33600,.76,'target'],[34960,.36,'ally'],[35550,-.57,'target'],
 [36460,.60,'target'],[37140,-.72,'target'],[38400,.15,'target']
];
const lines=[
 '甘粕的人在渡口接應。霧太厚，先用這段虛構演練熟悉沿河的路和記號。馬會自己跑。',
 '追到朱紅靶牌再放箭；藍旗是自己人，別射。滑鼠瞄準後點擊，手機直接點目標。也可以用方向鍵瞄準、空白鍵放箭。'
];
function entry({delay=0,background,portrait,isBattleRunning=()=>true}={}){
 return {title:'霧中一騎',delay,notify:true,waitLabel:'即將開放：霧中一騎',mount(surface,api){
  surface.innerHTML=`<div class="mist-card">
   <div data-mist-intro tabindex="0" role="button" aria-label="點按推進夏凜的對話"><img alt=""><div><small>八幡原晨霧・虛構演練</small><strong>夏凜</strong><p></p><span>▼ 點一下繼續</span></div></div>
   <section data-mist-play hidden>
    <div class="mist-hud"><span data-mist-area></span><b data-mist-time>42 秒</b><b data-mist-score>0 分</b></div>
    <div class="mist-view"><canvas width="320" height="180" aria-label="馬背上自動前進的霧中河岸"></canvas><b data-mist-note aria-live="polite" hidden></b></div>
    <div class="mist-help"><span>朱紅靶牌可射 · 藍旗勿射 · 馬會自己跑</span><button data-mist-resume type="button" hidden>繼續騎行</button></div>
   </section>
   <section data-mist-result hidden><strong>抵達渡口</strong><p></p><button type="button" data-mist-done>完成</button></section>
   <section data-mist-ask hidden><p>放棄後不會記錄這輪分數。</p><button type="button" data-mist-keep>繼續演練</button> <button type="button" data-mist-abandon>確認放棄</button></section>
   <footer><button type="button" data-mist-quit>放棄小遊戲</button></footer>
  </div>`;
  const q=s=>surface.querySelector(s),intro=q('[data-mist-intro]'),play=q('[data-mist-play]'),canvas=q('canvas'),g=canvas.getContext('2d');
  const ask=q('[data-mist-ask]'),resume=q('[data-mist-resume]'),note=q('[data-mist-note]');
  const listeners=new AbortController(),opt={signal:listeners.signal},keys=new Set(),removed=new Set(),fog=new Image();
  fog.src=mistUrl;
  if(portrait)intro.querySelector('img').src=portrait;
  api.backdrop(background);
  let phase='intro',line=0,elapsed=0,last=0,frame=0,shown=false,running=false,blocked=false,aimX=160,aimY=93,nextFire=0,score=0,hits=0,mistakes=0,streak=0,headline='',noteUntil=0,trace=null;
  const rect=(color,x,y,w,h)=>{g.fillStyle=color;g.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));};
  function polygon(color,pts){g.fillStyle=color;g.beginPath();for(let i=0;i<pts.length;i++){const [x,y]=pts[i];if(i)g.lineTo(Math.round(x),Math.round(y));else g.moveTo(Math.round(x),Math.round(y));}g.closePath();g.fill();}
  const write=(sel,x)=>{const e=q(sel);if(e.textContent!==x)e.textContent=x;};
  const world=()=>elapsed*.064;
  const bob=()=>Math.sin(elapsed*.021)*3+Math.sin(elapsed*.0105)*1.5;
  function proj(depth,lane){
   const z=world(),near=1-depth;
   const mid=W/2+(path(z+depth*220)-path(z))*.70;
   return {x:mid+lane*(13+near*136), y:70+near*near*90+bob()*near};
  }
  function targetBox(i){
   const [at,lane,type]=shots[i],t=(elapsed-at)/3050;
   if(t<0||t>1||removed.has(i))return null;
   const part=clamp(t,0,1),p=proj(1-part,lane+Math.sin(t*4+i)*Math.min(.18,part*.20));
   const size=5+24*part;
   return {i,type,t,px:p.x,py:p.y-size*.8,size};
  }
  function scenery(){
   g.imageSmoothingEnabled=false;rect('#a8b0a4',0,0,W,H);
   const sway=Math.round(Math.sin(world()/256)*10);
   if(fog.complete&&fog.naturalWidth)g.drawImage(fog,-16+sway,-5,W+32,183);
   else{
    polygon('#7d9295',[[0,62],[22,39],[58,50],[99,34],[131,50],[169,49],[222,36],[267,42],[320,34],[320,75],[0,75]]);
    rect('#8eb0ae',0,79,320,52);
   }
   const hill=70+bob();
   for(let y=Math.floor(hill)+1;y<H;y++){
    const near=Math.sqrt(clamp((y-hill)/90,0,1));
    const z=world()+(1-near)*220;
    const left=proj(1-near,-.9).x,right=proj(1-near,.9).x;
    const band=Math.floor(z/10)%2;
    g.globalAlpha=.54;
    rect(band?'#718178':'#82918b',0,y,320,1);
    const bank=Math.sin(z/270)>-.15;
    rect(band?'#5c8996':'#6e9aa1',bank?0:W-43*near,y,44*near,1);
    g.globalAlpha=1;
    rect('#696d54',left-2,y,right-left+4,1);
    rect(band?'#b4a27b':'#bfae86',left,y,right-left,1);
    if(band)rect('#9b8964',left+(right-left)*.66,y,1+near*1.4,1);
   }
   for(let i=10;i>=0;i--){
    const dist=(i*22-world()%22)/230;
    if(dist<0||dist>1)continue;
    for(const side of [-1,1]){
     const p=proj(dist,side*(1.04+((i+Math.floor(world()/22))%4)*.085));
     const s=(1-dist)*23;
     if(s<2)continue;
     polygon(i%2?'#435959':'#58625a',[[p.x-s*.53,p.y],[p.x-s*.17,p.y-s*.8],[p.x,p.y-s*.32],[p.x+s*.42,p.y-s],[p.x+s*.15,p.y],[p.x+s*.47,p.y]]);
     if((i+Math.floor(world()/22))%5===0)rect('#526666',p.x+s*.26,p.y-s*1.5,Math.max(1,s*.13),s*1.45);
    }
   }
   const drift=(elapsed/71)%360;
   g.globalAlpha=.21;
   rect('#e0e3cd',-120+drift,61+Math.round(bob()*.4),151,3);
   rect('#f1ebd7',198-drift*.7,79+Math.round(bob()*.4),169,4);
   g.globalAlpha=1;
  }
  function paintTarget(t){
   const {type,px:x,py:y,size:s}=t;
   const show=t.t>=NEAR;
   if(!show)g.globalAlpha=.47;
   const shade=type==='target'?'#a72b30':'#436888';
   rect('#463d37',x-s*.10,y+s*.36,s*.20,s*.75);
   rect('#4a4e45',x-s*.37,y+s*1.04,s*.82,2);
   if(type==='target'){
    rect('#493232',x-s*.52-1,y-s*.52-1,s+2,s+2);
    rect(shade,x-s*.49,y-s*.49,s,s);
    rect('#f4e0ae',x-s*.27,y-s*.27,s*.54,s*.54);
    rect(shade,x-s*.11,y-s*.11,s*.22,s*.22);
   }else{
    rect('#eadab7',x-s*.5,y-s*.58,2,s*1.14);
    polygon(shade,[[x-s*.48,y-s*.57],[x+s*.59,y-s*.02],[x-s*.48,y+s*.40]]);
    polygon('#f1e3c7',[[x-s*.39,y-s*.26],[x+s*.18,y-.17*s],[x-s*.39,y+s*.01]]);
   }
   g.globalAlpha=1;
  }
  function paint(){
   scenery();
   for(let i=shots.length-1;i>=0;i--){const t=targetBox(i);if(t)paintTarget(t);}
   const s=bob();
   polygon('#3f3530',[[106,180],[132,162+s],[134,149+s],[143,160+s],[169,160+s],[177,148+s],[180,164+s],[202,180]]);
   polygon('#725a4e',[[124,179],[143,166+s],[170,166+s],[187,180]]);
   if(trace&&elapsed<trace.until){
    const frac=1-(trace.until-elapsed)/160;
    const tipX=242+(trace.x-242)*frac,tipY=175+(trace.y-175)*frac;
    g.strokeStyle='#f2e4b1';g.lineWidth=1;g.beginPath();g.moveTo(tipX+7,tipY+10);g.lineTo(tipX,tipY);g.stroke();
   }
   const active=elapsed>=nextFire,ink=active?'#fff2c9':'#d5d3c3';
   rect('#334343',aimX-9,aimY-1,19,3);rect('#334343',aimX-1,aimY-9,3,19);
   rect(ink,aimX-8,aimY,17,1);rect(ink,aimX,aimY-8,1,17);
   rect('#3c4b48',aimX-2,aimY-2,5,5);rect(ink,aimX,aimY,1,1);
   write('[data-mist-time]',Math.ceil(Math.max(0,RUN-elapsed)/1000)+' 秒');
   write('[data-mist-score]',score+' 分');
   write('[data-mist-area]',elapsed<14000?'河岸晨霧':elapsed<28000?'穿過葦叢':'渡口近了');
   note.hidden=elapsed>=noteUntil;if(!note.hidden&&note.textContent!==headline)note.textContent=headline;
  }
  function fire(){
   if(!running||elapsed<nextFire)return;
   nextFire=elapsed+300;
   trace={x:aimX,y:aimY,until:elapsed+160};
   let hit=null;
   for(let i=0;i<shots.length;i++){
    const t=targetBox(i);
    if(t&&t.t>=NEAR&&Math.abs(t.px-aimX)<=t.size*.58&&Math.abs(t.py-aimY)<=t.size*.58&&(!hit||t.t>hit.t))hit=t;
   }
   if(!hit){streak=0;headline='未命中';}
   else if(hit.type==='ally'){mistakes++;score=Math.max(0,score-100);streak=0;removed.add(hit.i);headline='誤射藍旗 −100';}
   else{hits++;streak++;const add=100+Math.min(streak-1,4)*25;score+=add;removed.add(hit.i);headline='命中 ＋'+add+(streak>1?' · '+streak+' 連中':'');}
   noteUntil=elapsed+880;
   paint();
  }
  function stop(){cancelAnimationFrame(frame);running=false;keys.clear();}
  function finish(){
   stop();phase='result';play.hidden=true;q('[data-mist-quit]').hidden=true;
   const result=q('[data-mist-result]');result.hidden=false;
   result.querySelector('p').textContent='本輪 '+score+' 分 · 命中 '+hits+'／'+shots.filter(x=>x[2]==='target').length+' · 誤射 '+mistakes;
   q('[data-mist-done]').focus();
  }
  function tick(ts){
   if(!running||!shown||!isBattleRunning()||document.hidden){stop();if(phase==='play'){blocked=true;resume.hidden=false;}return;}
   const dt=clamp(ts-last,0,55);last=ts;elapsed=Math.min(RUN,elapsed+dt);
   const dx=Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft'));
   const dy=Number(keys.has('ArrowDown'))-Number(keys.has('ArrowUp'));
   aimX=clamp(aimX+dx*dt*.17,0,W-1);aimY=clamp(aimY+dy*dt*.17,0,H-1);
   paint();
   if(elapsed>=RUN)finish();else frame=requestAnimationFrame(tick);
  }
  function start(){if(!running&&shown&&phase==='play'&&!blocked&&ask.hidden&&isBattleRunning()&&!document.hidden){running=true;last=performance.now();frame=requestAnimationFrame(tick);}}
  function advance(){
   if(phase!=='intro'||!ask.hidden)return;
   if(++line<lines.length){intro.querySelector('p').textContent=lines[line];return;}
   phase='play';intro.hidden=true;play.hidden=false;blocked=!isBattleRunning();resume.hidden=!blocked;
   api.panel.focus({preventScroll:true});paint();start();
  }
  function pointer(e){const b=canvas.getBoundingClientRect();aimX=clamp((e.clientX-b.left)*W/b.width,0,W-1);aimY=clamp((e.clientY-b.top)*H/b.height,0,H-1);}
  canvas.addEventListener('pointermove',e=>{if(running&&e.pointerType!=='touch')pointer(e);},opt);
  canvas.addEventListener('pointerdown',e=>{if(!running||e.button!==0)return;e.preventDefault();pointer(e);api.panel.focus({preventScroll:true});fire();},opt);
  intro.querySelector('p').textContent=lines[0];intro.addEventListener('click',advance,opt);
  api.panel.addEventListener('keydown',e=>{
   if(e.target.closest('button')||e.target.closest('[data-mist-ask]'))return;
   if(phase==='intro'&&(e.key==='Enter'||e.key===' ')){e.preventDefault();if(!e.repeat)advance();return;}
   if(!running)return;
   if(e.key===' '){e.preventDefault();if(!e.repeat)fire();}
   else if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();keys.add(e.key);}
  },opt);
  window.addEventListener('keyup',e=>keys.delete(e.key),opt);
  window.addEventListener('blur',()=>keys.clear(),opt);
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&running){stop();blocked=true;resume.hidden=false;}},opt);
  resume.onclick=()=>{if(!isBattleRunning())return;blocked=false;resume.hidden=true;start();api.panel.focus({preventScroll:true});};
  q('[data-mist-quit]').onclick=()=>{stop();ask.hidden=false;q('[data-mist-keep]').focus();};
  q('[data-mist-keep]').onclick=()=>{ask.hidden=true;start();api.panel.focus({preventScroll:true});};
  q('[data-mist-abandon]').onclick=()=>api.abandon();
  q('[data-mist-done]').onclick=()=>api.complete();
  return {
   resume(){shown=true;if(phase==='play'){blocked=true;resume.hidden=false;paint();}},
   suspend(){shown=false;stop();},
   interrupt(dismiss){stop();if(phase==='play'){blocked=true;resume.hidden=false;}dismiss();},
   destroy(){stop();listeners.abort();}
  };
 }};
}
window.MistArchery={entry};
})();
