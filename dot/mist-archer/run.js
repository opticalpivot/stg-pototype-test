/* Fictional Kawanakajima rail-archery exercise. Movement belongs to the game, never to input. */
(() => {
'use strict';
const W=320,H=180,RUN=42000,NEAR=.21,HEARTS=3;
const SHOT_DELAY=310,FLIGHT=1500,ALERT=.61,PARRY_RADIUS=18;
const root=new URL('./',document.currentScript.src);
const art=name=>new URL(name,root).href;
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const path=z=>Math.sin(z/325)*30+Math.sin(z/710)*19;
const grounds=[
 {at:0,name:'河岸晨霧',kind:'river',dirt:['#bcac86','#a8936f'],bank:['#81998c','#768e87']},
 {at:8400,name:'逆風葦灘',kind:'reed',dirt:['#b6aa82','#a99c75'],bank:['#838f69','#748261']},
 {at:17000,name:'松林急彎',kind:'pine',dirt:['#ac9876','#9e8b68'],bank:['#647969','#596d60']},
 {at:24400,name:'渡口木棧',kind:'bridge',dirt:['#a28162','#82674f'],bank:['#638e9a','#537e8e']},
 {at:32700,name:'河階碎石',kind:'stony',dirt:['#9f9c8e','#928e80'],bank:['#789186','#617f77']}
];
const attackers=new Set([1,4,8,10,13,16,19,22,26,29,31]);
const hurdles=[11600,26750];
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
 '甘粕的人在渡口接應。馬會自己穿霧、過彎和躍過水溝，你只管瞄準，不用拉韁。這是虛構演練。',
 '按住拉弓，放開射箭。朱紅標記是對手，藍旗是自己人。敵箭亮起金圈時，直接點箭用劍格擋；沒擋住會掉一格體力。'
];
function entry({delay=0,background,portrait,isBattleRunning=()=>true}={}){
 return {title:'霧中一騎',delay,notify:true,waitLabel:'即將開放：霧中一騎',mount(surface,api){
  surface.innerHTML=`<div class="mist-card">
   <div data-mist-intro tabindex="0" role="button" aria-label="點按推進夏凜的對話"><img alt=""><div><small>八幡原晨霧・虛構演練</small><strong>夏凜</strong><p></p><span>▼ 點一下繼續</span></div></div>
   <section data-mist-play hidden>
    <div class="mist-hud"><span data-mist-area></span><b data-mist-health aria-label="體力 3／3">♥♥♥</b><b data-mist-time>42 秒</b><b data-mist-score>0 分</b></div>
    <div class="mist-view"><canvas width="320" height="180" aria-label="沿河岸自動騎行。按住拉弓放開射箭，點亮金圈的箭可格擋。"></canvas><b data-mist-warning aria-live="polite" hidden></b><b data-mist-note aria-live="polite" hidden></b></div>
    <div class="mist-help"><span>按住拉弓・放開射箭・亮箭可點擊格擋</span><button data-mist-resume type="button" hidden>繼續騎行</button></div>
   </section>
   <section data-mist-result hidden><strong>抵達渡口</strong><p></p><button type="button" data-mist-done>完成</button></section>
   <section data-mist-ask hidden><p>放棄後不會記錄這輪分數。</p><button type="button" data-mist-keep>繼續演練</button> <button type="button" data-mist-abandon>確認放棄</button></section>
   <footer><button type="button" data-mist-quit>放棄小遊戲</button></footer>
  </div>`;
  const q=s=>surface.querySelector(s),intro=q('[data-mist-intro]'),play=q('[data-mist-play]'),canvas=q('canvas'),g=canvas.getContext('2d');
  const ask=q('[data-mist-ask]'),resume=q('[data-mist-resume]'),note=q('[data-mist-note]'),warning=q('[data-mist-warning]'),healthHUD=q('[data-mist-health]');
  const listeners=new AbortController(),opt={signal:listeners.signal},keys=new Set(),removed=new Set(),fired=new Map(),fog=new Image(),ally=new Image(),enemy=new Image();
  fog.src=art('mist.webp');ally.src=art('ally.webp?v=mist2');enemy.src=art('enemy.webp?v=mist2');
  const poses=Object.fromEntries(['ally','enemy'].map(role=>[role,Array.from({length:3},(_,i)=>{
    const img=new Image();img.src=art(role+'-'+i+'.webp?v=mist3');return img;
  })]));
  if(portrait)intro.querySelector('img').src=portrait;
  api.backdrop(background);
  let phase='intro',line=0,elapsed=0,last=0,frame=0,shown=false,running=false,blocked=false,aimX=160,aimY=93,nextFire=0,score=0,hits=0,mistakes=0,streak=0,headline='',noteUntil=0,trace=null;
  let health=HEARTS,parries=0,incoming=null,hold=null,release=null,slash=null,hurtUntil=0;
  const rect=(color,x,y,w,h)=>{g.fillStyle=color;g.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));};
  function polygon(color,pts){g.fillStyle=color;g.beginPath();for(let i=0;i<pts.length;i++){const [x,y]=pts[i];if(i)g.lineTo(Math.round(x),Math.round(y));else g.moveTo(Math.round(x),Math.round(y));}g.closePath();g.fill();}
  const write=(sel,x)=>{const e=q(sel);if(e.textContent!==x)e.textContent=x;};
  const world=()=>elapsed*.103;
  const loaded=img=>img.complete&&img.naturalWidth>0;
  const ground=()=>grounds.findLast(g=>elapsed>=g.at);
  function jumping(){
   const start=hurdles.find(at=>elapsed>=at&&elapsed<at+950);
   if(start===undefined)return 0;
   const arc=Math.sin((elapsed-start)/950*Math.PI);
   return arc*arc*8;
  }
  const swing=()=>path(world())*.14;
  const horizon=()=>69+jumping();
  function proj(depth,lane){
   const z=world(),near=1-depth;
   const mid=W/2+swing()+(path(z+depth*240)-path(z))*(.48+.19*near);
   return {x:mid+lane*(12+near*143),y:horizon()+near*near*86};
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
   const side=Math.round(swing()*.84),lift=Math.round(jumping()*.67),zone=ground(),bridge=zone.kind==='bridge';
   if(loaded(fog))g.drawImage(fog,-22+side,-9+lift,W+44,191);
   else{
    polygon('#7d9295',[[0,62],[22,39],[58,50],[99,34],[131,50],[169,49],[222,36],[267,42],[320,34],[320,78],[0,78]]);
    rect('#8eb0ae',0,79,320,52);
   }
   // Keep a continuous painted landscape; perspective comes from scenery,
   // not lanes, repetitive racing stripes, or a per-frame view bounce.
   g.globalAlpha=bridge?.23:.12;
   rect(zone.bank[0],0,horizon(),W,H-horizon());
   g.globalAlpha=1;
   for(let i=23;i>=0;i--){
    const z=i*13-(world()%13),d=z/300;if(d<=0||d>=1)continue;
    const n=1-d,seed=i+Math.floor(world()/13),lanes=[-.94,-.60,-.31,.18,.58,.91];
    const lane=lanes[(seed*7)%lanes.length],p=proj(d,lane);
    const sx=3+n*18,sy=1+n*4,q=seed%5;
    if(zone.kind==='river'&&lane<-.4){
     g.globalAlpha=.37;rect('#bbcfcb',p.x-sx,p.y,sx*(1.6+n),sy*.5);
    }else if(bridge&&q<=1){
     const l=proj(d,-.76).x,r=proj(d,.76).x;
     g.globalAlpha=.58;
     polygon(zone.dirt[q],[[l+2,p.y-sy],[r-3,p.y-sy*.75],[r-2,p.y+sy*.6],[l,p.y+sy]]);
     g.globalAlpha=.5;rect('#594c43',l+3,p.y+sy,r-l-6,1);
    }else{
     g.globalAlpha=q===1?.64:.39;
     polygon(q<=1?zone.dirt[1]:zone.bank[q%2],[[p.x-sx,p.y],[p.x-sx*.52,p.y-sy],[p.x+sx*.38,p.y-sy*.83],[p.x+sx,p.y+.5],[p.x+sx*.30,p.y+sy]]);
    }
    g.globalAlpha=1;
   }
   const gap=hurdles.find(at=>at>=elapsed-450&&at<=elapsed+1850);
   if(gap!==undefined){
    const depth=clamp((gap-elapsed+440)/2300,.02,.95),p=proj(depth,0),l=proj(depth,-.6),r=proj(depth,.62),sz=(1-depth)*6;
    polygon('#64777a',[[l.x,p.y+2],[l.x+7,p.y-sz-1],[r.x-6,p.y-sz],[r.x,p.y+1],[r.x-11,p.y+sz],[l.x+12,p.y+sz*.75]]);
    polygon('#c8c2a5',[[l.x+4,p.y+1],[r.x-4,p.y+2],[r.x-11,p.y+sz],[l.x+12,p.y+sz*.75]]);
   }
   for(let i=11;i>=0;i--){
    const dist=(i*22-world()%22)/250;
    if(dist<0||dist>1)continue;
    const seed=i+Math.floor(world()/22);
    for(const side of [-1,1]){
     const p=proj(dist,side*((bridge?.78:1.04)+(seed%4)*.075)),s=(1-dist)*26;
     if(s<2)continue;
     if(zone.kind==='pine'&&seed%3!==1){
      rect('#645e4d',p.x-1,p.y-s*1.4,s*.13,s*1.4);
      polygon('#38544f',[[p.x-s*.64,p.y-s*.35],[p.x+s*.06,p.y-s*1.85],[p.x+s*.60,p.y-s*.38]]);
      polygon('#527068',[[p.x-s*.48,p.y-s*.64],[p.x+s*.06,p.y-s*1.85],[p.x+s*.3,p.y-s*.72]]);
     }else if(bridge){
      rect('#533f32',p.x,p.y-s*1.33,Math.max(1,s*.13),s*1.4);
      rect('#e0bf8b',p.x,p.y-s*1.38,s*.18,2);
     }else if(zone.kind==='stony'&&seed%2===0){
      polygon('#687374',[[p.x-s*.42,p.y],[p.x-s*.28,p.y-s*.45],[p.x+s*.22,p.y-s*.62],[p.x+s*.5,p.y+s*.02]]);
      polygon('#8c9a94',[[p.x-s*.28,p.y-s*.45],[p.x+s*.22,p.y-s*.62],[p.x+s*.23,p.y-s*.28]]);
     }else{
      polygon(seed%2?'#45605c':'#626a51',[[p.x-s*.53,p.y],[p.x-s*.16,p.y-s*.86],[p.x,p.y-s*.32],[p.x+s*.43,p.y-s*1.2],[p.x+s*.14,p.y],[p.x+s*.5,p.y]]);
     }
    }
   }
   const drift=(elapsed/52)%360,hill=horizon();
   g.globalAlpha=zone.kind==='reed'?.40:.26;
   rect('#e5e2cd',-120+drift,Math.round(hill-10),151,4);
   rect('#eee9d5',198-drift*.7,Math.round(hill+8),169,4);
   g.globalAlpha=1;
  }
  function paintTarget(t){
   const {i,type,px:x,py:y,size:s}=t,isAlly=type==='ally';
   const role=isAlly?'ally':'enemy',age=elapsed-shots[i][0];
   const cast=fired.get(i);
   const pose=isAlly?[0,1,2,1][Math.floor(age/170)%4]:
     attackers.has(i)?(cast!==undefined?(elapsed-cast<380?2:0):age<740?0:1):[0,1,0][Math.floor(age/210)%3];
   const tile=poses[role][pose],img=loaded(tile)?tile:isAlly?ally:enemy;
   if(t.t<NEAR)g.globalAlpha=.48;
   rect('#535548',x-s*.40,y+s*.82,s*.80,2);
   if(loaded(img)){
    const h=Math.max(11,Math.round(s*1.81)),w=Math.max(7,Math.round(h*img.naturalWidth/img.naturalHeight));
    const stride=(isAlly||!attackers.has(i))&&pose===1?Math.min(3,s*.08):0;
    g.drawImage(img,Math.round(x-w*.5),Math.round(y+s*.88-h-stride),w,h);
   }else{
    rect(isAlly?'#4c6376':'#704540',x-s*.29,y-s*.53,s*.58,s*1.4);
    rect('#d6b899',x-s*.19,y-s*.84,s*.37,s*.34);
   }
   const m=Math.max(3,s*.22),mx=x+s*.52,my=y-s*.55;
   if(isAlly){
    rect('#e1e4d5',mx-1,my-m,2,m*2.4);
    polygon('#3966b7',[[mx,my-m],[mx+m*2.1,my],[mx,my+m*.65]]);
   }else{
    rect('#f5ddae',mx-m-1,my-m-1,m*2+2,m*2+2);rect('#a72b30',mx-m,my-m,m*2,m*2);
   }
   g.globalAlpha=1;
  }
  function announce(line,ms=870){headline=line;noteUntil=elapsed+ms;}
  function arrowPoint(){
   if(!incoming)return null;
   const p=clamp((elapsed-incoming.at)/FLIGHT,0,1),ease=p*p*(2-p);
   return {x:incoming.x+(incoming.toX-incoming.x)*ease,y:incoming.y+(incoming.toY-incoming.y)*ease,p,ready:p>=ALERT};
  }
  function arrowUpdate(){
   if(incoming){
    if(removed.has(incoming.shooter)){incoming=null;return;}
    if(elapsed>=incoming.at+FLIGHT){
     incoming=null;health=Math.max(0,health-1);hurtUntil=elapsed+360;streak=0;announce('被箭擦中 · 體力 −1');
    }
    return;
   }
   if(hurtUntil>elapsed)return;
   for(const i of attackers){
    if(fired.has(i)||removed.has(i)||elapsed<shots[i][0]+1300||elapsed>shots[i][0]+1810)continue;
    const t=targetBox(i);
    if(!t||t.type==='ally')continue;
    fired.set(i,elapsed);
    incoming={shooter:i,at:elapsed,x:t.px,y:t.py,toX:122+(i*23)%86,toY:89+(i*11)%36};
    break;
   }
  }
  function paintIncoming(){
   const a=arrowPoint();
   const state=a?(a.ready?'warn':'fly'):'clear';
   if(canvas.dataset.enemyArrow!==state)canvas.dataset.enemyArrow=state;
   warning.hidden=!a?.ready;
   if(a?.ready&&warning.textContent!=='金圈亮起 · 點箭格擋')warning.textContent='金圈亮起 · 點箭格擋';
   if(!a)return;
   const dx=incoming.toX-incoming.x,dy=incoming.toY-incoming.y,m=Math.max(1,Math.hypot(dx,dy));
   const n=7+a.p*15;
   g.strokeStyle=a.ready?'#ffdf71':'#982e32';g.lineWidth=a.ready?2:1;
   g.beginPath();g.moveTo(a.x-dx*n/m,a.y-dy*n/m);g.lineTo(a.x,a.y);g.stroke();
   polygon(a.ready?'#fff5c0':'#efc283',[[a.x+dx*4/m,a.y+dy*4/m],[a.x-dy*3/m,a.y+dx*3/m],[a.x+dy*3/m,a.y-dx*3/m]]);
   if(a.ready){
    const ring=PARRY_RADIUS-3 + (Math.sin(elapsed*.023)+1)*1.1;
    g.strokeStyle='#5e3527';g.lineWidth=3;g.beginPath();g.arc(Math.round(a.x),Math.round(a.y),ring,0,Math.PI*2);g.stroke();
    g.strokeStyle='#f8d46d';g.lineWidth=1.5;g.stroke();
   }
  }
  function bowPose(){
   const held=hold?clamp((elapsed-hold.at)/580,0,1):0;
   const mode=hold?'draw':release&&elapsed-release.at<240?'release':'idle';
   if(canvas.dataset.bow!==mode)canvas.dataset.bow=mode;
   const recoil=release?Math.max(0,1-(elapsed-release.at)/240):0;
   const s=jumping()*.27,r=hold?held:recoil*.5;
   const y=159+s+r*2,x=275-r*20+recoil*3;
   // Deliberately chunky, stylized silhouettes rather than a realistic weapon diagram.
   polygon('#332b29',[[x+4,y+25],[x-5,y+11],[x+2,y-10],[x+15,y-27],[x+22,y-43],[x+24,y-31],[x+19,y-18],[x+9,y-3],[x+3,y+10],[x+9,y+23]]);
   polygon('#b39158',[[x+4,y+25],[x-2,y+11],[x+5,y-8],[x+16,y-25],[x+22,y-40],[x+20,y-29],[x+16,y-16],[x+7,y+1],[x+4,y+13],[x+9,y+24]]);
   g.strokeStyle='#e3d3a9';g.lineWidth=1;
   g.beginPath();g.moveTo(x+22,y-39);g.lineTo(x+14,y-r*13);g.lineTo(x+8,y+22);g.stroke();
   if(hold){
    g.strokeStyle='#e9c98b';g.beginPath();g.moveTo(x+12,y-r*13);g.lineTo(x-29-r*10,y-r*13-18);g.stroke();
   }
   if(slash&&elapsed<slash.until){
    const f=1-(slash.until-elapsed)/290;
    g.lineWidth=4;g.strokeStyle='#f4ebbe';g.beginPath();g.arc(slash.x,slash.y,7+25*f,-1.7+f*2.4,.1+f*2.4);g.stroke();
    const v=5+f*17;
    rect('#ffe7a0',slash.x-v,slash.y-v*.42,4,2);
    rect('#e8cd98',slash.x+v*.75,slash.y+v*.55,4,2);
   }
  }
  function paint(){
   scenery();
   for(let i=shots.length-1;i>=0;i--){const t=targetBox(i);if(t)paintTarget(t);}
   const s=jumping()*.26;
   polygon('#3f3530',[[106,180],[132,162+s],[134,149+s],[143,160+s],[169,160+s],[177,148+s],[180,164+s],[202,180]]);
   polygon('#725a4e',[[124,179],[143,166+s],[170,166+s],[187,180]]);
   bowPose();paintIncoming();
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
   if(hurtUntil>elapsed){g.globalAlpha=.23;rect('#782f30',0,0,W,5);rect('#782f30',0,H-5,W,5);g.globalAlpha=1;}
   const leap=jumping()>1.5;
   const area=leap?'跨過路障':ground().name;
   canvas.dataset.terrain=ground().kind;
   canvas.dataset.jumping=String(leap);
   write('[data-mist-area]',area);
   const hearts='♥'.repeat(health)+'♡'.repeat(HEARTS-health);
   write('[data-mist-health]',hearts);if(healthHUD.getAttribute('aria-label')!=='體力 '+health+'／'+HEARTS)healthHUD.setAttribute('aria-label','體力 '+health+'／'+HEARTS);
   note.hidden=elapsed>=noteUntil;if(!note.hidden&&note.textContent!==headline)note.textContent=headline;
  }
  function parry(){
   const a=arrowPoint();
   if(!running||!a?.ready||Math.hypot(aimX-a.x,aimY-a.y)>PARRY_RADIUS)return false;
   incoming=null;parries++;score+=50;slash={x:a.x,y:a.y,until:elapsed+290};announce('格擋成功 ＋50');paint();return true;
  }
  function begin(id){
   if(!running||hold)return;
   if(parry())return;
   hold={id,at:elapsed};paint();
  }
  function end(id){
   if(hold?.id!==id)return;
   hold=null;
   if(!running||parry()||elapsed<nextFire)return;
   nextFire=elapsed+SHOT_DELAY;release={at:elapsed};
   trace={x:aimX,y:aimY,until:elapsed+160};
   let hit=null;
   for(let i=0;i<shots.length;i++){
    const t=targetBox(i);
    if(!t||t.t<NEAR)continue;
    const onBody=Math.abs(t.px-aimX)<=t.size*.57&&Math.abs(t.py-aimY)<=t.size*.90;
    const onMarker=Math.abs(t.px+t.size*.52-aimX)<=t.size*.38&&Math.abs(t.py-t.size*.55-aimY)<=t.size*.36;
    if((onBody||onMarker)&&(!hit||t.t>hit.t))hit=t;
   }
   if(!hit){streak=0;headline='未命中';}
   else if(hit.type==='ally'){mistakes++;score=Math.max(0,score-100);streak=0;removed.add(hit.i);headline='誤射藍旗 −100';}
   else{
    hits++;streak++;const add=100+Math.min(streak-1,4)*25;score+=add;removed.add(hit.i);
    if(incoming?.shooter===hit.i)incoming=null;
    headline='命中 ＋'+add+(streak>1?' · '+streak+' 連中':'');
   }
   noteUntil=elapsed+880;
   paint();
  }
  function stop(){cancelAnimationFrame(frame);running=false;keys.clear();hold=null;}
  function finish(){
   stop();phase='result';play.hidden=true;q('[data-mist-quit]').hidden=true;
   const result=q('[data-mist-result]');result.hidden=false;
   result.querySelector('strong').textContent=health?'抵達渡口':'體力耗盡';
   result.querySelector('p').textContent='本輪 '+score+' 分 · 命中 '+hits+' · 格擋 '+parries+' · 誤射 '+mistakes;
   q('[data-mist-done]').focus();
  }
  function tick(ts){
   if(!running||!shown||!isBattleRunning()||document.hidden){stop();if(phase==='play'){blocked=true;resume.hidden=false;}return;}
   const dt=clamp(ts-last,0,55);last=ts;elapsed=Math.min(RUN,elapsed+dt);
   const dx=Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft'));
   const dy=Number(keys.has('ArrowDown'))-Number(keys.has('ArrowUp'));
   aimX=clamp(aimX+dx*dt*.17,0,W-1);aimY=clamp(aimY+dy*dt*.17,0,H-1);
   arrowUpdate();paint();
   if(elapsed>=RUN||health<=0)finish();else frame=requestAnimationFrame(tick);
  }
  function start(){if(!running&&shown&&phase==='play'&&!blocked&&ask.hidden&&isBattleRunning()&&!document.hidden){running=true;last=performance.now();frame=requestAnimationFrame(tick);}}
  function advance(){
   if(phase!=='intro'||!ask.hidden)return;
   if(++line<lines.length){intro.querySelector('p').textContent=lines[line];return;}
   phase='play';intro.hidden=true;play.hidden=false;blocked=!isBattleRunning();resume.hidden=!blocked;
   api.panel.focus({preventScroll:true});paint();start();
  }
  function pointer(e){const b=canvas.getBoundingClientRect();aimX=clamp((e.clientX-b.left)*W/b.width,0,W-1);aimY=clamp((e.clientY-b.top)*H/b.height,0,H-1);}
  canvas.addEventListener('pointermove',e=>{if(running&&(e.pointerType!=='touch'||hold?.id===e.pointerId))pointer(e);},opt);
  canvas.addEventListener('pointerdown',e=>{if(!running||e.button!==0||hold)return;e.preventDefault();pointer(e);api.panel.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);begin(e.pointerId);},opt);
  canvas.addEventListener('pointerup',e=>{if(hold?.id===e.pointerId){pointer(e);end(e.pointerId);}},opt);
  for(const evt of ['pointercancel','lostpointercapture'])canvas.addEventListener(evt,e=>{if(hold?.id===e.pointerId)hold=null;},opt);
  intro.querySelector('p').textContent=lines[0];intro.addEventListener('click',advance,opt);
  api.panel.addEventListener('keydown',e=>{
   if(e.target.closest('button')||e.target.closest('[data-mist-ask]'))return;
   if(phase==='intro'&&(e.key==='Enter'||e.key===' ')){e.preventDefault();if(!e.repeat)advance();return;}
   if(!running)return;
   if(e.key===' '){e.preventDefault();if(!e.repeat)begin('space');}
   else if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();keys.add(e.key);}
  },opt);
  window.addEventListener('keyup',e=>{keys.delete(e.key);if(e.key===' ')end('space');},opt);
  window.addEventListener('blur',()=>{keys.clear();hold=null;},opt);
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
