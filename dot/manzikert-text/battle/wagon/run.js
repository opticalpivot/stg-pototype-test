/* Fictional Sudoměř supply run. The adapter owns all motion, cargo and input. */
(() => {
'use strict';
const asset = new URL('./', document.currentScript.src);
const ART = name => new URL(name, asset).href;
const ROUTE=2450,LOOK=192,HORIZON=64,FLOOR=165,WIDTH=320;
const sections=[[0,'塘邊小路'],[350,'泥濘彎道'],[696,'林口小徑'],[980,'堤外追車'],[1500,'林外長堤'],[1980,'接應點前']];
const features=[
 [106,-.55,'log'],[177,.5,'rock'],[232,0,'mud'],[303,-.63,'rock'],[319,.48,'mud'],
 [401,.1,'log'],[472,.54,'rock'],[489,-.5,'mud'],[614,-.6,'log'],[729,.4,'mud'],
 [779,.12,'rock'],[870,-.45,'rock'],[945,.46,'log'],[1068,-.51,'mud'],
 [1200,.52,'log'],[1235,.08,'rock'],[1355,-.47,'rock'],[1430,.43,'mud'],
 [1555,-.55,'log'],[1620,.50,'rock'],[1740,-.43,'mud'],
 [1910,.48,'log'],[1982,-.5,'rock'],[2120,.17,'mud'],[2235,-.60,'log'],[2365,.48,'rock']
];
const encounters=[
 [340,-1.05,'runner'],[570,1.07,'runner'],[798,-1.04,'runner'],
 [979,.62,'cart'],[1180,-1.06,'runner'],[1302,-.6,'cart'],
 [1470,1.05,'runner'],[1815,.55,'cart'],[2100,-1.04,'runner']
];
const lines = [
 '車隊正在往塔博爾走。前面兩座魚塘間有個接應點，這車布包和糧食先送過去。',
 '馬會自己跑。按 ←／→ 轉向，↓ 慢行；在道路上按住拖曳時，往左右轉向、往下拉就會慢行。',
 '搶匪還會駕車追過來。集氣滿時按 ↑，或在道路上往上拖，就能衝刺。用完要等一會兒，別太早把衝刺用掉。'
];
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
// Set-piece bends with straight stretches between them. Projection offsets the
// road ahead but anchors the wagon's own cross-section, including each obstacle.
const curves=[
 {from:145,to:286,shift:-154,name:'塘邊大左彎'},
 {from:435,to:586,shift:166,name:'泥路大右彎'},
 {from:750,to:870,shift:-146,name:'林邊大左彎'},
 {from:1140,to:1310,shift:178,name:'堤外大右彎'},
 {from:1475,to:1648,shift:-168,name:'林堤大左彎'},
 {from:1990,to:2190,shift:169,name:'接應點大右彎'}
];
const curve=z=>curves.reduce((sum,c)=>{
 const f=clamp((z-c.from)/(c.to-c.from),0,1);
 return sum+c.shift*f*f*(3-2*f);
},0);
const FORWARD=52.5,BRAKE=23.75,MUD=30,BOOST=91.25,BOOST_TIME=2.3,REFILL=7.5;
const project=(dz,x,at)=>{
 const s=clamp(1-dz/LOOK,0,1);
 const mid=WIDTH/2+(curve(at+dz)-curve(at))*(.47+.36*s);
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
     <span data-wagon-bend hidden></span><b data-wagon-slow hidden></b>
     <span data-wagon-threat hidden></span><b data-wagon-feedback aria-live="polite" hidden></b></div>
    <div class="wagon-controls"><button data-wagon-brake type="button" aria-pressed="false">慢行 ↓</button><button data-wagon-unpause type="button" hidden>繼續運補</button>
     <label class="wagon-boost"><meter data-wagon-charge min="0" max="100" value="100" aria-label="衝刺集氣"></meter><b data-wagon-boost-label>↑ 可衝刺</b></label>
     <span class="wagon-drag-hint">左右轉向・下拖煞車・上拖衝刺</span></div>
   </section>
   <section data-wagon-result hidden><strong></strong><p></p><button data-wagon-done type="button">完成</button></section>
   <section data-wagon-ask hidden><p>放棄後不記這趟分數。</p><button data-wagon-keep type="button">返回運補</button> <button data-wagon-abandon type="button">確認放棄</button></section>
   <footer><button data-wagon-quit type="button">放棄小遊戲</button></footer>
  </div>`;
  const q=s=>surface.querySelector(s), intro=q('[data-wagon-intro]'), play=q('[data-wagon-play]'), ask=q('[data-wagon-ask]'), canvas=q('canvas'), ctx=canvas.getContext('2d');
  const field=q('.wagon-field'),feedback=q('[data-wagon-feedback]'), bend=q('[data-wagon-bend]'), slowdown=q('[data-wagon-slow]'),resume=q('[data-wagon-unpause]'),brake=q('[data-wagon-brake]');
  const ac=new AbortController(), opts={signal:ac.signal}, keys=new Set(), heldBrakes=new Set(), passed=new Set(),chases=[];
  const chargeMeter=q('[data-wagon-charge]'), threat=q('[data-wagon-threat]');
  const wagon=new Image(),hill=new Image(),art={};
  wagon.src=ART('wagon.webp');hill.src=ART('landscape.webp');
  for(const type of ['log','rock','mud','bandit','raider-cart','runner-0','runner-1','runner-2']){const img=new Image();img.src=ART(type+'.webp?v=wagon4');art[type]=img;}
  if(portrait)intro.querySelector('img').src=portrait;
  api.backdrop(background);
  let phase='intro', line=0, distance=0, cargo=6, x=0, velocity=0, last=0, id=0, shown=false, running=false, wait=false, flashAt=0, slow=0, note='', drag=null, braking=false;
  let driveTime=0,boostEnd=0,charge=1,nextEncounter=0;
  const text=(s,v)=>{const el=q(s);if(el.textContent!==v)el.textContent=v;};
  const rect=(color,a,b,w,h)=>{ctx.fillStyle=color;ctx.fillRect(Math.round(a),Math.round(b),Math.round(w),Math.round(h));};
  const loaded=img=>img.complete&&img.naturalWidth>0;
  const boosting=()=>boostEnd>driveTime;
  function boost(){
   if(!running||charge<1||keys.has(0)||heldBrakes.size||drag?.brake)return;
   charge=0;boostEnd=driveTime+BOOST_TIME;
  }
  function hit(kind){
   slow=kind==='mud'?1:.6;
   if(kind!=='mud')cargo=Math.max(0,cargo-1);
   note=({mud:'陷入泥地・減速',runner:'搶匪追上了・貨物 −1',cart:'被搶匪馬車擦撞・貨物 −1'})[kind]??'撞到路障・貨物 −1';
   flashAt=distance+39;
  }
  function pursuit(dt,speed){
   while(nextEncounter<encounters.length&&distance>=encounters[nextEncounter][0]){
    const [,lane,kind]=encounters[nextEncounter++];
    chases.push({kind,lane,gap:kind==='cart'?-84:121,age:0});
   }
   for(let i=chases.length-1;i>=0;i--){
    const c=chases[i];c.age+=dt;
    const cart=c.kind==='cart';
    // Runners stay on screen long enough for their stride to read before they close in.
    c.gap+=dt*(cart?81.25-speed-(speed===BOOST?16.25:0):c.age<1.15?-23:-speed-15);
    // Chase the player's lane until close, then commit: the final dodge remains readable.
    if((cart&&c.gap< -28)||(!cart&&c.gap>33)){
     const rate=cart?.35:.72;
     c.lane+=clamp(x-c.lane,-rate*dt,rate*dt);
    }
    if(c.gap<(cart?-99:-18)||c.age>(cart?7:5)){
     if(cart&&distance>=flashAt){note='甩開了追車';flashAt=distance+45;}
     chases.splice(i,1);continue;
    }
    if(cart?c.gap>=-6:c.gap<=5){
     if(Math.abs(c.lane-x)<(cart?.35:.235))hit(c.kind);
     chases.splice(i,1);
    }
   }
  }
  function drawThreat(c){
   const cart=c.kind==='cart';
   const frame=cart?Math.floor(c.age*13)%3:[0,2,1,2][Math.floor(c.age*10)%4];
   const stand=cart?project(0,c.lane,distance):project(c.gap,c.lane,distance);
   const t=cart?clamp(1+c.gap/115,0,1):stand.s;
   const h=cart?Math.max(22,Math.round(65*t)):Math.max(17,Math.round(69*t));
   const y=cart?176:Math.round(stand.y);
   const x=Math.round(stand.x)+[0,-1,1][frame];
   const bob=[0,Math.max(1,Math.round(4*t)),Math.max(1,Math.round(2*t))][frame];
   // Keep gameplay telling the same story with reduced-motion enabled.
   // Charge and stride are driven by play time, never by CSS animation preferences.
   const stepArt=art['runner-'+frame],useStep=!cart&&loaded(stepArt);
   const img=cart?art['raider-cart']:useStep?stepArt:art.bandit;
   if(loaded(img)){
    const iw=img.naturalWidth,ih=img.naturalHeight;
    const w=Math.min(cart?84:45,Math.max(4,Math.round(h*iw/ih)));
    const left=x-Math.round(w/2);
    rect('#6c4835',x-w*.44,y-2,w*.88,3);
    if(cart||useStep){
     ctx.drawImage(img,left,y-h-bob,w,h);
     if(!cart&&t>.3){
      const stride=frame===1?-1:1;
      rect('#cfab72',x+stride*(w*.4),y+1,2,1);
      rect('#ddbb84',x-stride*(w*.55),y-1,2,1);
     }
    }else{
     // Three sight-readable running poses: independently alternate the lower legs
     // and rock the upper body. Keep the face and red hood intact in every frame.
     const cut=Math.round(ih*.65),cap=Math.round(h*.65),half=Math.floor(iw/2),dw=Math.max(1,Math.floor(w/2));
     ctx.drawImage(img,0,0,iw,cut,left,y-h-bob,w,cap);
     const leftStride=frame===1?Math.max(1,Math.round(4*t)):0;
     const rightStride=frame===2?Math.max(1,Math.round(4*t)):0;
     ctx.drawImage(img,0,cut,half,ih-cut,left,y-h+cap-leftStride,dw,Math.max(1,h-cap+leftStride));
     ctx.drawImage(img,half,cut,iw-half,ih-cut,left+dw,y-h+cap-rightStride,Math.max(1,w-dw),Math.max(1,h-cap+rightStride));
    }
   }else{
    rect(cart?'#4b261e':'#743d2e',x-h*.28,y-h-bob,h*.56,h);
    rect('#ce9861',x-h*.13,y-h-bob,h*.26,h*.2);
   }
   if(!cart&&field.dataset.runnerFrame!==String(frame))field.dataset.runnerFrame=String(frame);
  }
  function drawCart(at){
   // Three render frames: the body rocks while the near and far wheels bounce out of phase.
   // The brake pose compresses and lowers the bed; pale square dust shows deceleration.
   const frame=running?Math.floor(distance/(braking||slow>0?7:3.5))%3:0;
   const compressed=braking||slow>0, bob=[0,-2,1][frame], shift=[0,-1,1][frame];
   if(field.dataset.cartPose!==(compressed?'brake':'roll'))field.dataset.cartPose=compressed?'brake':'roll';
   if(field.dataset.cartFrame!==String(frame))field.dataset.cartFrame=String(frame);
   rect('#6e5338',at.x-29,166,58,4);rect('#523724',at.x-19,168,38,3);
   if(boosting()){
    for(let k=0;k<8;k++){
     const dy=(Math.floor(distance)*3+k*11)%53,dx=24+(k%4)*8+dy*.15;
     const length=5+Math.floor(dy/5);
     rect(k%2?'#edd7a5':'#b56f35',at.x-dx,FLOOR-dy,length,1);
     rect(k%2?'#edd7a5':'#b56f35',at.x+dx-length,FLOOR-dy,length,1);
    }
   }
   if(compressed){
    for(let k=0;k<5;k++){
     const dy=(frame*2+k*3)%9, dx=20+k*3;
     rect(k%2?'#e7c895':'#c79961',at.x-dx,164+dy,4,2);
     rect(k%2?'#e7c895':'#c79961',at.x+dx-3,162+dy,3,2);
    }
   }
   if(loaded(wagon)){
    const w=65,h=Math.round(Math.min(62,w*wagon.naturalHeight/wagon.naturalWidth));
    const iw=wagon.naturalWidth,ih=wagon.naturalHeight, origin=Math.round(at.x-w/2+shift);
    const y=169-h+bob+(compressed?6:0), height=h-(compressed?5:0);
    const split=Math.round(ih*.70), cap=Math.round(height*.70);
    // Copy the lower quarter of each outer side separately, placing each wheel
    // after the bed so the left/right bounce is readable at one-pixel scale.
    ctx.drawImage(wagon,0,0,iw,split,origin,y,w,cap);
    ctx.drawImage(wagon,0,split,iw,ih-split,origin,y+cap,w,height-cap);
    if(frame!==0||compressed){
     const edge=Math.round(iw*.25),dw=Math.round(w*.25);
     const small=frame===1?2:0, high=frame===2?2:0;
     ctx.drawImage(wagon,0,split,edge,ih-split,origin,y+cap,dw,height-cap+small);
     ctx.drawImage(wagon,iw-edge,split,edge,ih-split,origin+w-dw,y+cap,dw,height-cap+high);
    }
   }else{
    rect('#352a22',at.x-24,145+bob,8,23);rect('#352a22',at.x+16,145+bob,8,23);
    rect('#915333',at.x-22,135+bob,44,23);rect('#e5ba6d',at.x-17,131+bob,34,12);rect('#563b30',at.x-24,152+bob,48,7);
   }
  }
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
    const p=project(z,v[1],distance),w=Math.max(3,(v[2]==='mud'?45:v[2]==='log'?48:33)*p.s);
    const img=art[v[2]];
    if(loaded(img)){
     const h=Math.max(1,Math.round((v[2]==='mud'?15:27)*p.s));
     ctx.drawImage(img,Math.round(p.x-w/2),Math.round(p.y-h),Math.round(w),h);
    }else{
     rect('#785a40',p.x-w/2,p.y-2,w,4);
     rect(v[2]==='rock'?'#70685b':'#805438',p.x-w/2,p.y-w*.25,w,w*.28);
    }
   }
   const gate=ROUTE-distance;
   if(gate>=0&&gate<LOOK){
    const p=project(gate,0,distance), h=37*p.s, w=118*p.s;
    rect('#563820',p.x-w*.52,p.y-h,3*p.s,h);rect('#563820',p.x+w*.5,p.y-h,3*p.s,h);
    rect('#8f6642',p.x-w*.55,p.y-h,w*1.1,9*p.s);rect('#e9c377',p.x-w*.22,p.y-h+2*p.s,w*.44,5*p.s);
   }
   for(const c of chases)if(c.kind==='runner')drawThreat(c);
   drawCart(project(0,x,distance));
   for(const c of chases)if(c.kind==='cart')drawThreat(c);
   const cartWarning=chases.some(c=>c.kind==='cart'),incoming=cartWarning?'搶匪馬車追上來了':chases.length?'搶匪從路邊衝來':'';
   threat.hidden=!incoming;
   if(incoming)text('[data-wagon-threat]',incoming);
   if(!chases.some(c=>c.kind==='runner'))delete field.dataset.runnerFrame;
   const boostMode=boosting()?'active':charge===1?'ready':'charging';
   if(field.dataset.boost!==boostMode)field.dataset.boost=boostMode;
   if(chargeMeter.value!==Math.floor(charge*100))chargeMeter.value=Math.floor(charge*100);
   text('[data-wagon-boost-label]',boostMode==='active'?'衝刺中':boostMode==='ready'?'↑ 可衝刺':'集氣中');
   const turn=curves.find(c=>distance>=c.from-58&&distance<=c.to);
   bend.hidden=!turn;
   if(turn&&bend.textContent!==turn.name)bend.textContent=turn.name;
   slowdown.hidden=!braking&&slow<=0;
   if(!slowdown.hidden)text('[data-wagon-slow]',braking?'慢行中':'速度降低');
   const pressed=String(braking);
   if(brake.getAttribute('aria-pressed')!==pressed)brake.setAttribute('aria-pressed',pressed);
   text('[data-wagon-section]',(sections.findLast(([from])=>distance>=from)??sections[0])[1]);
   text('[data-wagon-distance]',Math.ceil(Math.max(0,ROUTE-distance))+' 步');
   q('meter').value=cargo;
   text('[data-wagon-crates]',cargo+'／6');
   feedback.hidden=distance>=flashAt;
   if(!feedback.hidden&&feedback.textContent!==note)feedback.textContent=note;
  }
  function clearInput(){keys.clear();heldBrakes.clear();drag=null;braking=false;}
  function stop(){cancelAnimationFrame(id);running=false;clearInput();}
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
   // A frame callback can carry a timestamp from before start() or resume().
    const dt=clamp((ts-last)/1000,0,.05);last=Math.max(last,ts);
   const steering=Number(keys.has(1))-Number(keys.has(-1));
   const wanted=drag&&!steering?clamp((drag.aim-x)*14,-3.8,3.8):steering*1.82;
   velocity+=(wanted-velocity)*Math.min(1,dt*(drag&&!steering?18:9));
   x=clamp(x+velocity*dt,-.86,.86);
   if(drag&&!steering&&Math.abs(drag.aim-x)<.006){x=drag.aim;velocity=0;}
   const from=distance;slow=Math.max(0,slow-dt);driveTime+=dt;
   braking=keys.has(0)||heldBrakes.size>0||!!drag?.brake;
   if(braking&&boosting())boostEnd=driveTime;
   if(!boosting())charge=Math.min(1,charge+dt/REFILL);
   const speed=braking?BRAKE:slow>0?MUD:boosting()?BOOST:FORWARD;
   distance=Math.min(ROUTE,distance+dt*speed);
   for(let i=0;i<features.length;i++){
    const v=features[i];if(v[0]>distance||v[0]<from||passed.has(i))continue;
    passed.add(i);
    const width=v[2]==='mud'?.28:.23;
    if(Math.abs(v[1]-x)>width)continue;
    hit(v[2]);
   }
   pursuit(dt,speed);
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
   if(phase!=='play'||!running)return;
   if(e.key==='ArrowUp'||e.key==='w'){e.preventDefault();if(!e.repeat)boost();return;}
   if(!(e.key in controls))return;
   e.preventDefault();keys.add(controls[e.key]);
  },opts);
  window.addEventListener('keyup',e=>keys.delete(controls[e.key]),opts);
  window.addEventListener('blur',clearInput,opts);
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&running){stop();wait=true;resume.hidden=false;}},opts);
  field.addEventListener('pointerdown',e=>{
   if(!running||drag||e.button!==0)return;
   e.preventDefault();
   field.setPointerCapture(e.pointerId);
   const rect=field.getBoundingClientRect();
   drag={id:e.pointerId,begin:e.clientX,beginY:e.clientY,origin:x,aim:x,scale:2.8/rect.width,threshold:clamp(rect.height*.18,24,54),brake:false,up:false};
   velocity=0;
  },opts);
  field.addEventListener('pointermove',e=>{
   if(drag?.id!==e.pointerId)return;
   drag.aim=clamp(drag.origin+(e.clientX-drag.begin)*drag.scale,-.86,.86);
   const dy=e.clientY-drag.beginY,t=drag.threshold;
   drag.brake=drag.brake?dy>t*.52:dy>t;
   if(dy < -t&&!drag.up){drag.up=true;boost();}
   else if(dy> -t*.48)drag.up=false;
  },opts);
  brake.addEventListener('pointerdown',e=>{
   if(!running||e.button!==0)return;
   e.preventDefault();brake.setPointerCapture(e.pointerId);heldBrakes.add(e.pointerId);
  },opts);
  for(const event of ['pointerup','pointercancel','lostpointercapture']){
   field.addEventListener(event,e=>{if(drag?.id===e.pointerId){drag=null;velocity=0;}},opts);
   brake.addEventListener(event,e=>heldBrakes.delete(e.pointerId),opts);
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
