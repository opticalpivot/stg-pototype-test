/* Fictional Sudoměř supply run. The adapter owns all motion, cargo and input. */
(() => {
'use strict';
const asset = new URL('./', document.currentScript.src);
const ART = name => new URL(name, asset).href;
const ROUTE = 1010, LOOK = 153, HORIZON = 64, FLOOR = 165, WIDTH = 320;
const sections = ['塘邊小路','泥濘彎道','雙塘間的接應點'];
const features = [
 [106,-.55,'log'],[177,.5,'rock'],[232,0,'mud'],[303,-.63,'rock'],[319,.48,'mud'],
 [401,.1,'log'],[472,.54,'rock'],[489,-.5,'mud'],[576,.45,'bandit'],[614,-.6,'log'],
 [683,-.47,'bandit'],[729,.4,'mud'],[779,.12,'rock'],[812,.55,'bandit'],
 [870,-.45,'rock'],[910,-.58,'bandit'],[945,.46,'log']
];
const lines = [
 '車隊正在往塔博爾走。前面兩座魚塘間有個接應點，這車布包和糧食先送過去。',
 '馬會自己往前跑。用 ←／→ 或按住畫面兩側轉向，遇到泥地或搶匪就繞開。按 ↓ 或「慢行」可以收慢。'
];
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const curve=z=>Math.sin(z*.013)*25+Math.sin(z*.023)*13;
const project=(dz,x,at)=>{
 const s=clamp(1-dz/LOOK,0,1);
 const mid=WIDTH/2+(curve(at+dz)-curve(at))*s;
 return {s,mid,y:HORIZON+(FLOOR-HORIZON)*s*s,x:mid + x*(9+115*s)};
};
function entry({delay=0,background,portrait,isBattleRunning=()=>true}={}){
 return { title:'雙塘運補', delay, notify:true, waitLabel:'即將開放：雙塘運補', mount(surface,api){
  surface.innerHTML=`<div class="wagon-card">
   <div class="wagon-intro" data-wagon-intro tabindex="0" role="button" aria-label="點按開始推進夏凜的對話">
    <img alt=""><div><small>雙塘間的虛構插曲</small><strong>瑪爾凱塔（夏凜）</strong><p></p><span>▼ 點一下繼續</span></div>
   </div>
   <section data-wagon-play hidden>
    <div class="wagon-hud"><span data-wagon-section></span><b data-wagon-distance></b>
     <label>貨物 <meter data-wagon-cargo min="0" max="6" value="6"></meter> <span data-wagon-crates></span></label></div>
    <div class="wagon-field"><canvas width="320" height="180" aria-label="從馬車後方看雙塘小徑"></canvas>
     <button data-wagon-dir="-1" aria-label="向左" type="button">◀</button><button data-wagon-dir="1" aria-label="向右" type="button">▶</button>
     <b data-wagon-feedback aria-live="polite" hidden></b></div>
    <div class="wagon-controls"><button data-wagon-brake type="button">慢行 ↓</button><button data-wagon-unpause type="button" hidden>繼續運補</button><span>← → 轉向 · ↓ 慢行</span></div>
   </section>
   <section data-wagon-result hidden><strong></strong><p></p><button data-wagon-done type="button">完成</button></section>
   <section data-wagon-ask hidden><p>放棄後不記這趟分數。</p><button data-wagon-keep type="button">返回運補</button> <button data-wagon-abandon type="button">確認放棄</button></section>
   <footer><button data-wagon-quit type="button">放棄小遊戲</button></footer>
  </div>`;
  const q=s=>surface.querySelector(s), intro=q('[data-wagon-intro]'), play=q('[data-wagon-play]'), ask=q('[data-wagon-ask]'), canvas=q('canvas'), ctx=canvas.getContext('2d');
  const feedback=q('[data-wagon-feedback]'), resume=q('[data-wagon-unpause]'), brake=q('[data-wagon-brake]');
  const ac=new AbortController(), opts={signal:ac.signal}, keys=new Set(), pointers=new Map(), passed=new Set();
  const wagon=new Image(), hill=new Image();
  wagon.src=ART('wagon.webp'); hill.src=ART('landscape.webp');
  if(portrait)intro.querySelector('img').src=portrait;
  api.backdrop(background);
  let phase='intro', line=0, distance=0, cargo=6, x=0, velocity=0, last=0, id=0, shown=false, running=false, wait=false, flashAt=0, slow=0, note='';
  const text=(s,v)=>{const el=q(s);if(el.textContent!==v)el.textContent=v;};
  const rect=(color,a,b,w,h)=>{ctx.fillStyle=color;ctx.fillRect(Math.round(a),Math.round(b),Math.round(w),Math.round(h));};
  const loaded=img=>img.complete&&img.naturalWidth>0;
  const obstacleLane=(v,index)=>v[2]==='bandit'?v[1]+.18*Math.sin(distance*.062+index):v[1];
  function draw(){
   ctx.imageSmoothingEnabled=false;rect('#d4b77f',0,0,WIDTH,180);
   if(loaded(hill)){
    // The painted road vanishes at 34% of the image: align it to the course horizon.
    ctx.drawImage(hill,0,0,WIDTH,Math.round(HORIZON/.34));
   }else{
    rect('#b0a37d',0,28,320,38);rect('#67744d',0,47,120,22);rect('#596747',202,44,118,25);
   }
   for(let yy=HORIZON;yy<180;yy++){
    const t=clamp(Math.sqrt((yy-HORIZON)/(FLOOR-HORIZON)),0,1);
    const dz=(1-t)*LOOK, p=project(dz,0,distance);
    const band=Math.floor((distance+dz)/8)%2;
    const ground=distance<335?'#66784f':distance<661?'#71694b':'#596746';
    const edge=12+112*t;
    ctx.globalAlpha=loaded(hill)?.60:1;
    rect(band?ground:'#788658',0,yy,320,1);
    if(distance<810){
     const water=distance<360?0:WIDTH-56*(.35+t)*1.1;
     rect(band?'#688582':'#748d83',water,yy,54*(.35+t)*1.1,1);
    }
    ctx.globalAlpha=1;
    rect('#594835',p.mid-edge-3,yy,(edge+3)*2,1);
    rect(band?'#bd935e':'#d0a66e',p.mid-edge,yy,edge*2,1);
    if(band){rect('#b68a59',p.mid-edge*.38-1,yy,2+t*2,1);rect('#b68a59',p.mid+edge*.36,yy,2+t*2,1);}
   }
   for(let i=features.length-1;i>=0;i--){
    const v=features[i],z=v[0]-distance;if(z<0||z>LOOK||passed.has(i))continue;
    const p=project(z,obstacleLane(v,i),distance),w=Math.max(3,(v[2]==='mud'?37:28)*p.s);
    rect('#785a40',p.x-w/2,p.y-2,w,4);
    const type=['log','rock','mud','bandit'].indexOf(v[2]);
    if(type===3){
     rect('#322638',p.x-w*.22,p.y-w*.8,w*.44,w*.7);rect('#d0aa78',p.x-w*.13,p.y-w*.92,w*.26,w*.2);
     rect('#6b3630',p.x-w*.33,p.y-w*.55,w*.66,w*.24);
    }else{
     rect(['#805438','#70685b','#594838'][type],p.x-w/2,p.y-w*.25,w,w*.28);
     rect(['#d1a161','#aaa68c','#866755'][type],p.x-w*.37,p.y-w*.24,w*.55,w*.12);
    }
   }
   const gate=ROUTE-distance;
   if(gate>=0&&gate<LOOK){
    const p=project(gate,0,distance), h=37*p.s, w=118*p.s;
    rect('#563820',p.x-w*.52,p.y-h,3*p.s,h);rect('#563820',p.x+w*.5,p.y-h,3*p.s,h);
    rect('#8f6642',p.x-w*.55,p.y-h,w*1.1,9*p.s);rect('#e9c377',p.x-w*.22,p.y-h+2*p.s,w*.44,5*p.s);
   }
   const at=project(0,x,distance);
   const bob=running?Math.floor(distance/2.8)%2:0;
   rect('#6e5338',at.x-29,166,58,4);rect('#523724',at.x-19,168,38,3);
   if(loaded(wagon)){
    const w=65,h=Math.min(62,w*wagon.naturalHeight/wagon.naturalWidth);
    ctx.drawImage(wagon,Math.round(at.x-w/2),Math.round(169-h+bob),w,h);
   }else{
    rect('#352a22',at.x-24,145+bob,8,23);rect('#352a22',at.x+16,145+bob,8,23);
    rect('#915333',at.x-22,135+bob,44,23);rect('#e5ba6d',at.x-17,131+bob,34,12);rect('#563b30',at.x-24,152+bob,48,7);
   }
   text('[data-wagon-section]',sections[Math.min(2,Math.floor(distance/337))]);
   text('[data-wagon-distance]',Math.ceil(Math.max(0,ROUTE-distance))+' 步');
   q('meter').value=cargo;
   text('[data-wagon-crates]',cargo+'／6');
   feedback.hidden=distance>=flashAt;
   if(!feedback.hidden&&feedback.textContent!==note)feedback.textContent=note;
  }
  function stop(){cancelAnimationFrame(id);running=false;keys.clear();pointers.clear();}
  function finish(success){
   stop();phase='result';play.hidden=true;
   const result=q('[data-wagon-result]');result.hidden=false;
   result.querySelector('strong').textContent=success?'抵達接應點':'這趟沒能送達';
   result.querySelector('p').textContent='送達貨物 '+(success?cargo:0)+'／6 · 本輪 '+(success?cargo*100:0)+' 分';
   q('[data-wagon-quit]').hidden=true;
   q('[data-wagon-done]').focus();
  }
  function tick(ts){
   if(!running||!shown||document.hidden||!isBattleRunning()){stop();if(phase==='play'){wait=true;resume.hidden=false;}return;}
   const dt=Math.min(.05,(ts-last)/1000);last=ts;
   const input=[...keys,...pointers.values()];
   const steering=Number(input.includes(1))-Number(input.includes(-1));
   velocity+=(steering*1.82-velocity)*Math.min(1,dt*9);
   x=clamp(x+velocity*dt,-.86,.86);
   const from=distance;slow=Math.max(0,slow-dt);
   distance=Math.min(ROUTE,distance+dt*(input.includes(0)?14:slow>0?17:27));
   for(let i=0;i<features.length;i++){
    const v=features[i];if(v[0]>distance||v[0]<from||passed.has(i))continue;
    passed.add(i);
    const width=v[2]==='mud'?.28:v[2]==='bandit'?.19:.23;
    if(Math.abs(obstacleLane(v,i)-x)>width)continue;
    slow=v[2]==='mud'?1.1:.65;
    if(v[2]!=='mud')cargo--;
    note=v[2]==='mud'?'陷入泥地・減速':v[2]==='bandit'?'被攔了一下・貨物 −1':'撞到路障・貨物 −1';
    flashAt=distance+38;
   }
   draw();
   if(!cargo||distance>=ROUTE)finish(cargo>0);else id=requestAnimationFrame(tick);
  }
  function start(){
   if(running||!shown||phase!=='play'||wait||!ask.hidden||document.hidden||!isBattleRunning())return;
   running=true;last=performance.now();id=requestAnimationFrame(tick);
  }
  function advance(){
   if(phase!=='intro'||!ask.hidden)return;
   if(++line<lines.length){intro.querySelector('p').textContent=lines[line];return;}
   phase='play';intro.hidden=true;play.hidden=false;wait=!isBattleRunning();resume.hidden=!wait;
   api.panel.focus({preventScroll:true});draw();start();
  }
  intro.querySelector('p').textContent=lines[0];
  intro.addEventListener('click',advance,opts);
  const controls={ArrowLeft:-1,a:-1,ArrowRight:1,d:1,ArrowDown:0,s:0};
  api.panel.addEventListener('keydown',e=>{
   if(phase==='intro'&&['Enter',' '].includes(e.key)&&!e.target.closest('button')){
    e.preventDefault();if(!e.repeat)advance();return;
   }
   if(!(e.key in controls)||phase!=='play'||!running)return;
   e.preventDefault();keys.add(controls[e.key]);
  },opts);
  window.addEventListener('keyup',e=>keys.delete(controls[e.key]),opts);
  window.addEventListener('blur',()=>{keys.clear();pointers.clear();},opts);
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&running){stop();wait=true;resume.hidden=false;}},opts);
  for(const b of [...surface.querySelectorAll('[data-wagon-dir]'),brake]){
   b.addEventListener('pointerdown',e=>{if(running){e.preventDefault();b.setPointerCapture(e.pointerId);pointers.set(e.pointerId,b===brake?0:Number(b.dataset.wagonDir));}},opts);
   for(const ev of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,e=>pointers.delete(e.pointerId),opts);
  }
  resume.onclick=()=>{if(!isBattleRunning())return;wait=false;resume.hidden=true;start();api.panel.focus({preventScroll:true});};
  q('[data-wagon-quit]').onclick=()=>{stop();ask.hidden=false;};
  q('[data-wagon-keep]').onclick=()=>{ask.hidden=true;start();};
  q('[data-wagon-abandon]').onclick=()=>api.abandon();
  q('[data-wagon-done]').onclick=()=>api.complete();
  return {
   resume(){shown=true;draw();if(phase==='play'){wait=true;resume.hidden=false;}else start();},
   suspend(){shown=false;stop();},
   interrupt(dismiss){stop();if(phase==='play'){wait=true;resume.hidden=false;}dismiss();},
   destroy(){stop();ac.abort();}
  };
 }};
}
window.SudomerWagon={entry};
})();
