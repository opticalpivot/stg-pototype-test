/* Golden Road: an original fictional arcade brawler, not a historical reconstruction. */
(() => {
'use strict';
const asset=new URL('./',document.currentScript.src),art=n=>new URL(n,asset).href;
const W=480,H=270,MINY=158,MAXY=253,LENGTH=2440;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),dist=(a,b)=>Math.hypot(a.x-b.x,(a.y-b.y)*1.8);
const WAVES=[
 {trigger:178,gate:455,foes:[['guard',348,192],['guard',397,237]],name:'營地外圍'},
 {trigger:565,gate:875,foes:[['guard',728,182],['guard',808,233],['guard',674,250]],name:'丘陵小徑'},
 {trigger:1010,gate:1360,foes:[['guard',1180,188],['guard',1280,230],['guard',1250,250]],name:'石牆小徑'},
 {trigger:1490,gate:1850,foes:[['guard',1655,177],['guard',1780,204],['guard',1740,249],['guard',1580,239]],name:'營外高地'},
 {trigger:2020,gate:2400,foes:[['boss',2310,217],['guard',2180,180],['guard',2240,250]],name:'營門前'}
];
const ATTACKS=[null,{name:'左斬',duration:.35,hit:.19,damage:13,range:53},{name:'右斬',duration:.38,hit:.21,damage:15,range:56},{name:'迴旋斬',duration:.57,hit:.30,damage:25,range:69}];
function createGame(){
 const s={player:{x:78,y:218,hp:100,stamina:100,face:1,walk:0,attack:0,attackAge:0,attackHit:false,combo:0,chain:.0,guard:false,hurt:0,invuln:0},foes:[],wave:-1,locked:false,camera:0,score:0,kills:0,time:0,end:null,endAge:0,banner:'前往拜占庭營地',bannerAge:2,fx:[],comboCount:0,boss:null,jumps:0};
 const p=s.player;
 function addWave(i){
  let w=WAVES[i];s.wave=i;s.locked=true;s.banner=i===WAVES.length-1?'頭目戰：營門隊長':w.name;s.bannerAge=2.1;
  s.foes=w.foes.map(([kind,x,y],j)=>({kind,x,y,hp:kind==='boss'?180:34,max:kind==='boss'?180:34,face:-1,walk:0,hurt:0,stun:0,wind:0,attack:0,cool:.6+j*.35,mode:'walk',swing:0,dead:0,special:'',jumpAge:0,jumpFrom:null,jumpTo:null,z:0,jumpCount:0}));
  s.boss=s.foes.find(x=>x.kind==='boss')||null;
 }
 function pop(x,y,text,color='#f8d699',type='text'){
  s.fx.push({x,y,text,color,type,t:0,life:type==='spark'?.26:.66});
 }
 function hitEnemy(e,n){
  if(e.special==='air')return;
  e.hp=Math.max(0,e.hp-n);e.hurt=.25;if(!e.special){e.stun=e.kind==='boss'?.20:.38;e.wind=0;e.attack=0;e.mode='hurt';e.x=clamp(e.x+p.face*(e.kind==='boss'?5:11),s.camera+12,WAVES[s.wave].gate-9);}
  s.comboCount++;pop(e.x,e.y-48,String(n),'#ffe9b1');pop(e.x,e.y-35,'','#f6c97e','spark');
  if(!e.hp){e.dead=.55;s.kills++;s.score=clamp(s.score+(e.kind==='boss'?38:4),0,100);pop(e.x,e.y-58,e.kind==='boss'?'+38':'+4','#b7e4a8');}
 }
 function hitPlayer(e,jump=false){
  if(p.invuln>0)return;
  const sameFacing=p.face===Math.sign(e.x-p.x||p.face),heavy=e.kind==='boss'&&e.swing%2===0;
  const damage=jump?30:heavy?22:e.kind==='boss'?15:10,cost=jump?32:heavy?25:15;
  if(p.guard&&sameFacing&&p.stamina>=cost){
   p.stamina-=cost;p.invuln=.24;if(!e.special){e.stun=.58;e.mode='hurt';}pop(p.x,p.y-48,'格擋','#a6d3e8');p.chain=1.2;return;
  }
  p.hp=Math.max(0,p.hp-damage);p.hurt=.32;p.invuln=.7;p.attack=0;p.guard=false;p.combo=0;p.x=clamp(p.x+Math.sign(p.x-e.x)*14,s.camera+8,LENGTH-10);
  pop(p.x,p.y-50,'−'+damage,'#e6a097');s.comboCount=0;
  if(!p.hp){s.end='lose';s.banner='未能通過營門';s.bannerAge=3;}
 }
 function attack(){
  p.combo=p.chain>0?p.combo%3+1:1;p.attack=ATTACKS[p.combo].duration;p.chain=p.attack+.32;p.attackAge=0;p.attackHit=false;p.guard=false;
 }
 function update(dt,input={}){
  dt=clamp(dt,0,.05);if(s.end){s.endAge+=dt;s.fx=s.fx.filter(v=>(v.t+=dt)<v.life);for(const e of s.foes)if(!e.hp)e.dead=Math.max(0,e.dead-dt);return;}s.time+=dt;s.bannerAge=Math.max(0,s.bannerAge-dt);
  for(let k of ['hurt','invuln','chain'])p[k]=Math.max(0,p[k]-dt);
  p.guard=!!input.guard&&p.stamina>0&&!p.attack&&!p.hurt;
  if(!p.guard)p.stamina=clamp(p.stamina+dt*22,0,100);
  let dx=Number(input.dx)||0,dy=Number(input.dy)||0;
  if(input.target&&!dx&&!dy){let tx=input.target.x-p.x,ty=input.target.y-p.y;if(Math.hypot(tx,ty)>6){dx=tx;dy=ty;}}
  const m=Math.hypot(dx,dy);if(m>0){dx/=m;dy/=m;}
  if(Math.abs(dx)>.15&&!p.attack&&!p.guard&&!p.hurt)p.face=dx<0?-1:1;
  if(input.attack&&!p.attack&&!p.hurt&&!p.guard)attack();
  if(p.attack||p.hurt||p.guard){dx=dy=0;}
  const vx=107,vy=77;
  p.x=clamp(p.x+dx*vx*dt,s.locked?Math.max(12,WAVES[s.wave].trigger-110):12,s.locked?WAVES[s.wave].gate-10:LENGTH-20);
  p.y=clamp(p.y+dy*vy*dt,MINY,MAXY);
  p.moving=Math.hypot(dx,dy)>.1;if(p.moving)p.walk+=dt*10;
  if(p.attack>0){
   p.attackAge+=dt;p.attack=Math.max(0,p.attack-dt);
   const a=ATTACKS[p.combo];if(!p.attackHit&&p.attackAge>=a.hit){p.attackHit=true;for(let e of s.foes)if(e.hp>0&&Math.abs(e.y-p.y)<(p.combo===3?30:23)&&Math.abs(e.x-p.x)<a.range&&(p.combo===3||(e.x-p.x)*p.face>=-8))hitEnemy(e,a.damage);}
  }
  if(!s.locked&&s.wave+1<WAVES.length&&p.x>=WAVES[s.wave+1].trigger)addWave(s.wave+1);
  for(const e of s.foes){
   if(!e.hp){e.dead=Math.max(0,e.dead-dt);continue;}
   e.hurt=Math.max(0,e.hurt-dt);e.stun=Math.max(0,e.stun-dt);e.cool=Math.max(0,e.cool-dt);
   let ex=p.x-e.x,ey=p.y-e.y;const d=Math.hypot(ex,ey*1.8),reach=e.kind==='boss'?53:39;
   // Boss jump chop: telegraph a fixed landing zone; leap on a visual arc, then resolve one impact.
   if(e.special){
    e.jumpAge+=dt;
    if(e.special==='wind'){
     e.mode='jumpWind';e.z=0;
     if(e.jumpAge>=.75){e.special='air';e.jumpAge=0;e.jumpFrom={x:e.x,y:e.y};}
    }else if(e.special==='air'){
     const t=Math.min(1,e.jumpAge/.82),a=e.jumpFrom,b=e.jumpTo;
     e.x=a.x+(b.x-a.x)*t;e.y=a.y+(b.y-a.y)*t;e.z=Math.sin(t*Math.PI)*78;e.mode=t<.56?'jumpUp':'jumpDown';
     if(t>=1){e.z=0;e.special='land';e.jumpAge=0;e.mode='jumpLand';s.jumps++;pop(e.x,e.y-3,'','#eaca95','shock');
      if(Math.abs(p.x-e.x)<=56&&Math.abs(p.y-e.y)<=30)hitPlayer(e,true);
     }
    }else{e.mode='jumpLand';if(e.jumpAge>=.48){e.special='';e.jumpAge=0;e.cool=1.1;e.mode='idle';}}
    continue;
   }
   if(e.stun){e.mode='hurt';continue;}
   if(e.kind==='boss'&&!e.cool&&(e.jumpCount===0||e.swing>=e.jumpCount*3)){
    e.jumpCount++;e.special='wind';e.jumpAge=0;e.mode='jumpWind';e.face=ex<0?-1:1;
    e.jumpTo={x:clamp(p.x,Math.max(s.camera+18,e.x-155),Math.min(WAVES[s.wave].gate-15,e.x+155)),y:clamp(p.y,MINY,MAXY)};
    continue;
   }
   if(e.wind>0){e.wind-=dt;e.mode='wind';if(e.wind<=0){e.wind=0;e.attack=.28;e.mode='attack';e.cool=e.kind==='boss'?.78:1.0;
    const range=e.kind==='boss'&&e.swing%2===0?75:reach+13;
    if(Math.abs(ex)<range&&Math.abs(ey)<(e.kind==='boss'?28:22)&&ex*e.face>=-8)hitPlayer(e);
    if(e.kind==='boss'&&e.swing%2===1)e.x=clamp(e.x+e.face*20,s.camera+12,WAVES[s.wave].gate-8);
   }continue;}
   if(e.attack){e.attack=Math.max(0,e.attack-dt);e.mode='attack';continue;}
   e.face=ex<0?-1:1;
   if(d<reach+9&&Math.abs(ey)<20&&!e.cool){e.swing++;e.wind=e.kind==='boss'?(e.swing%2===0?.66:.43):.44;e.mode='wind';continue;}
   if(d>reach-3||Math.abs(ey)>15){
    const speed=e.kind==='boss'?61:66,mag=Math.max(1,Math.hypot(ex,ey*2));
    e.x+=ex/mag*speed*dt;e.y+=ey/mag*speed*1.35*dt;e.walk+=dt*7;e.mode='walk';
   }else e.mode='idle';
   // Arcade spacing: enemies do not stack into one unreadable sprite.
   for(const other of s.foes)if(other!==e&&other.hp>0&&Math.abs(e.x-other.x)<20&&Math.abs(e.y-other.y)<13)e.y+=(e.y<=other.y?-1:1)*18*dt;
   e.x=clamp(e.x,Math.max(8,s.camera+5),WAVES[s.wave].gate-8);e.y=clamp(e.y,MINY,MAXY);
  }
  if(s.locked&&s.foes.every(e=>!e.hp)&&!s.end){
   s.locked=false;if(s.wave===WAVES.length-1){s.score=clamp(s.score+Math.round(p.hp/100*6),0,100);s.end='win';s.banner='營門已開！';s.bannerAge=2;}
   else{p.hp=clamp(p.hp+16,0,100);s.banner='繼續向右！';s.bannerAge=2;pop(p.x,p.y-48,'體力 +16','#c5e0a5');}
  }
  const desired=clamp(p.x-170,0,LENGTH-W);
  s.camera+=(desired-s.camera)*Math.min(1,dt*7);
  s.fx=s.fx.filter(v=>(v.t+=dt)<v.life);
 }
 return {state:s,update};
}
const lines=[
 '軍營就設在曼齊刻爾特附近。當時的記錄提到皇帝下令設營、挖掘壕溝，讓部隊有地方整備。',
 '想像一下：我得把一份營門通行文書送回營地。路上有一群阻攔的人，先把他們擊退吧！',
 '方向鍵或 WASD 移動，Z 三連斬、X 持盾。只用滑鼠也行：游標移動，左鍵攻擊、右鍵防禦。手機拖曳畫面，按住下方攻擊或格擋。',
 '左斬、右斬、迴旋斬，連續出招就會切換。隊長蓄力跳起時，注意地上的落點，移開或格擋。這段是想像中的動作小遊戲。'
];
function entry({delay=0,portrait,background,isBattleRunning=()=>true}={}){
 return {title:'金石回營路',delay,notify:true,kind:'mini',waitLabel:'即將開放：金石回營路',mount(surface,api){
  surface.innerHTML=`<div class="gold-game"><div class="gold-intro" data-intro role="button" tabindex="0" aria-label="點按推進夏凜對話"><img alt="夏凜"><div class="karin-script"><strong class="karin-name">軍務書記 卡琳 (夏凜)</strong><p></p><span class="karin-cue">▼ 點一下繼續</span></div></div>
  <section class="gold-play" data-play hidden>
    <div class="gold-hud"><div><b>夏凜</b> <label>體力 <meter data-hp min="0" max="100" value="100"></meter></label><label>耐力 <meter data-stamina min="0" max="100" value="100"></meter></label></div><div><b data-level>營地外圍</b><label>進度 <meter data-distance min="0" max="100" value="0"></meter></label><label>分數 <meter data-score min="0" max="100" value="0" aria-label="小遊戲分數"></meter> <span data-score-num>0</span></label></div></div>
    <div class="gold-stage"><canvas width="480" height="270" aria-label="古金馬賽克點陣橫向動作場景"></canvas><div data-wait class="gold-wait" hidden><b>遊戲暫停</b><button data-continue>繼續挑戰</button></div></div>
    <div class="gold-controls"><span>方向鍵／WASD・Z 攻擊・X 防禦<br><small>滑鼠移動／左擊／右擊・觸控拖動</small></span><button data-control="attack">⚔ 攻擊 / Z</button><button data-control="guard">盾 防禦 / X</button></div>
  </section>
  <section data-result class="gold-result" hidden><strong></strong><p></p><button data-done>完成</button></section>
  <button data-quit class="gold-quit">放棄小遊戲</button><section data-confirm class="gold-confirm" hidden><div><strong>結束這段小遊戲？</strong><p>不影響戰役或好感度。</p><button data-keep>繼續</button> <button data-abandon>放棄</button></div></section></div>`;
  const q=s=>surface.querySelector(s),intro=q('[data-intro]'),play=q('[data-play]'),canvas=q('canvas'),ctx=canvas.getContext('2d'),wait=q('[data-wait]'),confirm=q('[data-confirm]'),stage=q('.gold-stage');
  if(portrait)intro.querySelector('img').src=portrait;if(background)api.backdrop(background);
  const g=createGame(),s=g.state,p=s.player,ac=new AbortController(),opt={signal:ac.signal};
  const atlas=new Image(),karinMoves=new Image(),foeMoves=new Image(),scene=new Image();atlas.src=art('fighters.webp');karinMoves.src=art('karin-moves.webp');foeMoves.src=art('foe-moves.webp');scene.src=art('road-long.webp');
  let page='intro',line=0,chars=0,shown=false,running=false,last=0,raf=0,waited=false,mode='keyboard',target=null,keys=new Set(),held=new Set(),mouse=new Set();
  const clear=()=>{keys.clear();held.clear();mouse.clear();target=null;};
  const ready=im=>im.complete&&im.naturalWidth>0;
  function sprite(row,col,a,scale=1,flip=false,source=atlas,rows=4){
   const x=Math.round(a.x-s.camera),y=Math.round(a.y-(a.z||0)),sz=Math.round((a.kind==='boss'?116:96)*scale),w=sz,h=sz;
   ctx.save();ctx.translate(x,y);if(flip)ctx.scale(-1,1);
   if(ready(source)){const sw=source.naturalWidth/4,sh=source.naturalHeight/rows;ctx.drawImage(source,col*sw,row*sh,sw,sh,-w/2,-h,w,h);}
   else{ctx.fillStyle=a.kind==='boss'?'#7c5262':row<2?'#41748c':'#98523b';ctx.fillRect(-10,-47,20,43);ctx.fillStyle='#cdac6a';ctx.fillRect(-8,-57,16,11);}
   ctx.restore();
  }
  function shadow(a){const x=Math.round(a.x-s.camera),y=Math.round(a.y);ctx.fillStyle='#38281955';ctx.beginPath();ctx.ellipse(x,y-2,a.kind==='boss'?24:16,4,0,0,Math.PI*2);ctx.fill();}
  function bar(x,y,w,val,col){ctx.fillStyle='#2f211b';ctx.fillRect(x,y,w,6);ctx.fillStyle=col;ctx.fillRect(x+1,y+1,Math.max(0,Math.round((w-2)*val)),4);}
  function boxText(t,x,y,size=13,color='#fff0c5',align='center'){ctx.font='bold '+size+'px system-ui';ctx.textAlign=align;ctx.strokeStyle='#3d2c20';ctx.lineWidth=3;ctx.strokeText(t,x,y);ctx.fillStyle=color;ctx.fillText(t,x,y);}
  function slash(a,kind=1){const x=Math.round(a.x-s.camera),y=Math.round(a.y-42),face=a.face;
   ctx.save();ctx.translate(x,y);ctx.scale(face,1);
   ctx.lineWidth=kind===3?4:3;ctx.strokeStyle='#f6d096';ctx.beginPath();
   if(kind===3){const angle=(a.attackAge||.25)*13;ctx.ellipse(0,8,44,24,0,angle,angle+Math.PI*1.6);}
   else if(kind===2)ctx.ellipse(17,-11,30,23,-.26,-1.5,1.1);
   else ctx.ellipse(22,6,29,15,.2,-1.35,1.35);
   ctx.stroke();ctx.strokeStyle='#a27342';ctx.lineWidth=1;ctx.stroke();ctx.restore();
  }
  function targetRing(e){if(!e.jumpTo||!['wind','air'].includes(e.special))return;const x=e.jumpTo.x-s.camera,y=e.jumpTo.y;
   ctx.save();ctx.fillStyle='#a2402955';ctx.strokeStyle='#efc17a';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(x,y,56,28,0,0,Math.PI*2);ctx.fill();ctx.stroke();boxText('跳斬落點',x,y+4,10,'#ffe4a2');ctx.restore();
  }
  function draw(){
   ctx.imageSmoothingEnabled=false;
   if(ready(scene)){const iw=scene.naturalWidth,ih=scene.naturalHeight,world=W*ih/H,span=Math.max(0,iw-world),sx=Math.round(span*clamp(s.camera/(LENGTH-W),0,1));ctx.drawImage(scene,sx,0,Math.min(iw,world),ih,0,0,W,H);}
   else{ctx.fillStyle='#c3a273';ctx.fillRect(0,0,W,H);ctx.fillStyle='#a48860';ctx.fillRect(0,130,W,H-130);}
   // subtle floor guides and camp-gate progression marks; no collision with scenery
   if(s.locked){const edge=WAVES[s.wave].gate-s.camera;if(edge>16&&edge<W-16){ctx.fillStyle='#704a3060';ctx.fillRect(edge,MINY-7,3,MAXY-MINY+11);boxText('STOP',edge-14,MAXY-8,10,'#edc889');}}
   else if(!s.end&&p.x>110)boxText('GO  ▶',W-38,28,16,'#f9d889');
   for(const e of s.foes)if(e.hp>0)targetRing(e);
   let actors=[p,...s.foes.filter(e=>e.hp>0||e.dead>0)].sort((a,b)=>a.y-b.y);for(let a of actors)shadow(a);
   let walkFrame=0,pose='idle';
   for(let a of actors){
    if(a===p){let row=0,col=0,src=atlas,rows=4;
     if(p.hurt){row=1;col=2;pose='hurt';}
     else if(p.guard){row=1;col=1;pose='guard';}
     else if(p.attack){pose=['','left','right','spin'][p.combo];if(ready(karinMoves)){src=karinMoves;row=p.combo;col=Math.min(3,Math.floor(p.attackAge/ATTACKS[p.combo].duration*4));}
      else{row=p.combo===1?0:1;col=p.combo===1?3:p.combo===2?0:3;}}
     else if(p.moving){pose='walk';if(ready(karinMoves)){src=karinMoves;col=Math.floor(p.walk)%4;}else col=Math.floor(p.walk)%2+1;}
     walkFrame=row*4+col;ctx.globalAlpha=p.invuln>0&&p.hurt>0?.73:1;
     // The spin is genuinely four drawings including a turned-back pose (not interpolated still images).
     sprite(row,col,p,1,p.face<0,src,rows);ctx.globalAlpha=1;
     if(p.attack&&p.attackAge>ATTACKS[p.combo].hit-.045&&p.attackAge<ATTACKS[p.combo].hit+.14)slash(p,p.combo);
    }else{
     if(!a.hp)ctx.globalAlpha=a.dead/.55;let row=a.kind==='boss'?3:2,col=a.mode==='hurt'?3:(a.mode==='wind'||a.mode==='attack')?2:0,src=atlas,rows=4;
     if(ready(foeMoves)&&a.mode==='walk'){src=foeMoves;rows=3;row=a.kind==='boss'?1:0;col=Math.floor(a.walk)%4;}
     else if(ready(foeMoves)&&a.special){src=foeMoves;rows=3;row=2;col=a.special==='wind'?0:a.mode==='jumpUp'?1:a.mode==='jumpDown'?2:3;}
     sprite(row,col,a,a.kind==='boss'?1.07:1,a.face<0,src,rows);ctx.globalAlpha=1;
     if(a.hp>0){const x=Math.round(a.x-s.camera),y=a.y-(a.z||0);bar(x-17,y-(a.kind==='boss'?108:76),34,a.hp/a.max,a.kind==='boss'?'#b55f4e':'#c9974e');
      if(a.wind>0||a.special==='wind')boxText('!',x,y-(a.kind==='boss'?116:84),15,'#ffe9a0');if(a.attack>0)slash(a,a.kind==='boss'?2:1);}
    }
   }
   for(const e of s.fx){ctx.globalAlpha=1-e.t/e.life;const x=e.x-s.camera,y=e.y-e.t*18;if(e.type==='shock'){ctx.strokeStyle='#e9ca88';ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(x,e.y,16+e.t*94,5+e.t*38,0,0,Math.PI*2);ctx.stroke();}else if(e.type==='spark'){ctx.fillStyle=e.color;for(let i=0;i<6;i++){const a=i*Math.PI/3;ctx.fillRect(Math.round(x+Math.cos(a)*e.t*46),Math.round(y+Math.sin(a)*e.t*46),3,3);}}else boxText(e.text,x,y,12,e.color);ctx.globalAlpha=1;}
   if(s.bannerAge>0){ctx.fillStyle='#30271ccb';ctx.fillRect(98,8,284,23);boxText(s.banner,240,25,14);}
   if(s.boss&&s.boss.hp>0){boxText('營門隊長',240,43,12);bar(150,47,180,s.boss.hp/s.boss.max,'#bf6a52');}
   if(s.comboCount>1)boxText(s.comboCount+' HIT',62,28,12,'#f4c37a');
   stage.dataset.atlas=String(ready(atlas)&&ready(karinMoves)&&ready(foeMoves));stage.dataset.pose=pose;stage.dataset.jump=s.boss?.special||'';stage.dataset.jumps=String(s.jumps);stage.dataset.z=String(s.boss?.z||0);stage.dataset.background=String(ready(scene));stage.dataset.enemies=JSON.stringify(s.foes.filter(e=>e.hp>0).map(e=>({x:e.x,y:e.y,hp:e.hp,wind:e.wind,kind:e.kind})));stage.dataset.time=s.time.toFixed(3);stage.dataset.x=p.x.toFixed(2);stage.dataset.y=p.y.toFixed(2);stage.dataset.camera=s.camera.toFixed(2);stage.dataset.frame=String(walkFrame);stage.dataset.wave=String(s.wave);stage.dataset.foes=String(s.foes.filter(e=>e.hp>0).length);stage.dataset.health=String(p.hp);stage.dataset.outcome=s.end||'';stage.dataset.boss=s.boss?String(s.boss.hp):'';
   q('[data-hp]').value=p.hp;q('[data-stamina]').value=p.stamina;q('[data-score]').value=s.score;q('[data-score-num]').textContent=s.score;q('[data-distance]').value=Math.round(p.x/LENGTH*100);q('[data-level]').textContent=s.wave<0?'營地外圍':WAVES[s.wave].name;
  }
  function drawIntro(){intro.querySelector('p').textContent=Array.from(lines[line]).slice(0,Math.floor(chars)).join('');}
  function stop(){cancelAnimationFrame(raf);running=false;clear();}
  function tick(ts){if(!running||!shown||document.hidden||!isBattleRunning()){stop();if(page==='play'){waited=true;wait.hidden=false;}return;}const dt=clamp((ts-last)/1000,0,.05);last=ts;
   if(page==='intro'){chars=Math.min(lines[line].length,chars+dt*40);drawIntro();}
   else if(page==='play'){const dx=(keys.has('ArrowRight')||keys.has('d')?1:0)-(keys.has('ArrowLeft')||keys.has('a')?1:0),dy=(keys.has('ArrowDown')||keys.has('s')?1:0)-(keys.has('ArrowUp')||keys.has('w')?1:0);
    g.update(dt,{dx,dy,target:mode==='mouse'&&target?{x:target.x+s.camera,y:target.y}:null,attack:keys.has('z')||keys.has(' ')||held.has('attack')||mouse.has(0),guard:keys.has('x')||held.has('guard')||mouse.has(2)});draw();if(s.end&&s.endAge>=.8){finish();return;}
   }raf=requestAnimationFrame(tick);
  }
  function start(){if(running||!shown||waited||document.hidden||!isBattleRunning()||!confirm.hidden||page==='result')return;running=true;last=performance.now();raf=requestAnimationFrame(tick);}
  function nextIntro(){if(page!=='intro'||!confirm.hidden)return;if(chars<lines[line].length){chars=lines[line].length;drawIntro();return;}if(line<lines.length-1){line++;chars=0;drawIntro();return;}page='play';intro.hidden=true;play.hidden=false;draw();api.panel.focus({preventScroll:true});}
  function finish(){stop();page='result';play.hidden=true;let r=q('.gold-result');r.hidden=false;r.querySelector('strong').textContent=s.end==='win'?'營門已開！順利回營':'挑戰結束';r.querySelector('p').textContent='擊退 '+s.kills+' 人 ・ 小遊戲分數 '+s.score+' / 100';q('[data-quit]').hidden=true;q('[data-done]').focus();}
  function pointer(e){let r=canvas.getBoundingClientRect();target={x:clamp((e.clientX-r.left)*W/r.width,0,W),y:clamp((e.clientY-r.top)*H/r.height,MINY,MAXY)};mode='mouse';}
  intro.addEventListener('click',nextIntro,opt);drawIntro();
  canvas.addEventListener('pointermove',e=>{if(page==='play'&&running&&(e.pointerType==='mouse'||e.buttons))pointer(e);},opt);
  canvas.addEventListener('pointerdown',e=>{if(!running)return;e.preventDefault();canvas.setPointerCapture?.(e.pointerId);pointer(e);if(e.pointerType==='mouse')mouse.add(e.button);},opt);
  canvas.addEventListener('pointerleave',()=>{target=null;},opt);
  document.addEventListener('pointerup',e=>{mouse.delete(e.button);if(e.pointerType!=='mouse')target=null;},opt);
  canvas.addEventListener('pointercancel',clear,opt);canvas.addEventListener('contextmenu',e=>e.preventDefault(),opt);
  for(const b of surface.querySelectorAll('[data-control]')){const k=b.dataset.control;b.addEventListener('pointerdown',e=>{e.preventDefault();if(running){held.add(k);b.setPointerCapture?.(e.pointerId);}},opt);for(const ev of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,()=>held.delete(k),opt);}
  api.panel.addEventListener('keydown',e=>{let k=e.key.length===1?e.key.toLowerCase():e.key;if(page==='intro'&&['Enter',' '].includes(k)&&!e.target.closest('button')){e.preventDefault();if(!e.repeat)nextIntro();return;}if(page==='play'&&running&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','w','a','s','d','z','x',' '].includes(k)){e.preventDefault();mode='keyboard';target=null;keys.add(k);}},opt);
  document.addEventListener('keyup',e=>keys.delete(e.key.length===1?e.key.toLowerCase():e.key),opt);
  window.addEventListener('blur',clear,opt);document.addEventListener('visibilitychange',()=>{if(document.hidden&&running){stop();if(page==='play'){waited=true;wait.hidden=false;}}else if(shown&&page==='intro')start();},opt);
  q('[data-continue]').onclick=()=>{if(isBattleRunning()){waited=false;wait.hidden=true;start();api.panel.focus({preventScroll:true});}};
  q('[data-quit]').onclick=()=>{stop();confirm.hidden=false;};q('[data-keep]').onclick=()=>{confirm.hidden=true;start();};q('[data-abandon]').onclick=()=>api.abandon();q('[data-done]').onclick=()=>api.complete();
  return {resume(){shown=true;if(page==='play'){waited=true;wait.hidden=false;draw();}else start();},suspend(){shown=false;stop();},interrupt(dismiss){stop();if(page==='play'){waited=true;wait.hidden=false;}dismiss();},destroy(){stop();ac.abort();}};
 }};
}
window.GoldenRoad={entry,createGame,WAVES};
})();

