/* Golden Road: an original fictional arcade brawler, not a historical reconstruction. */
(() => {
'use strict';
if(typeof require==='function'){require('../../shared/i18n/i18n.js');require('../../shared/i18n/zh-Hant/game-gold.js');}
var _t=(key,params)=>globalThis.I18N.t(key,params);
const asset=new URL('./',document.currentScript.src),art=n=>new URL(n,asset).href;
const W=480,H=270,MINY=158,MAXY=253,LENGTH=2440;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),dist=(a,b)=>Math.hypot(a.x-b.x,(a.y-b.y)*1.8);
const WAVES=[
 {trigger:178,gate:455,foes:[['guard',348,192],['guard',397,237]],name:_t('game-gold.WAVES.name.1')},
 {trigger:565,gate:875,foes:[['guard',728,182],['guard',808,233],['guard',674,250]],name:_t('game-gold.WAVES.name.2')},
 {trigger:1010,gate:1360,foes:[['guard',1180,188],['guard',1280,230],['guard',1250,250]],name:_t('game-gold.WAVES.name.3')},
 {trigger:1490,gate:1850,foes:[['guard',1655,177],['guard',1780,204],['guard',1740,249],['guard',1580,239]],name:_t('game-gold.WAVES.name.4')},
 {trigger:2020,gate:2400,foes:[['boss',2310,217],['guard',2180,180],['guard',2240,250]],name:_t('game-gold.WAVES.name.5')}
];
const ATTACKS=[null,{name:_t('game-gold.ATTACKS.name.1'),duration:.35,hit:.19,damage:13,range:49,lane:16,maxTargets:1},{name:_t('game-gold.ATTACKS.name.2'),duration:.38,hit:.21,damage:15,range:51,lane:17,maxTargets:1},{name:_t('game-gold.ATTACKS.name.3'),duration:.57,hit:.30,damage:25,range:60,lane:22,maxTargets:2}];
// Three readable enemy behaviors, reusing the existing sprites.
const INFANTRY={
 rush:{hp:56,speed:83,wind:.30,reach:48,cool:.83,guardOffset:0},
 shield:{hp:68,speed:53,wind:.39,reach:39,cool:.95,guardOffset:-1},
 flank:{hp:60,speed:71,wind:.34,reach:40,cool:.88,guardOffset:0}
};
const DIFFICULTIES={easy:{damage:.75,guardHits:3,guardTime:.48,heal:30},normal:{damage:1,guardHits:2,guardTime:.62,heal:26},hard:{damage:1.25,guardHits:2,guardTime:.78,heal:18}};
function createGame(difficulty='normal',seed=Date.now(),emit=()=>{}){
 const rules=DIFFICULTIES[difficulty]||DIFFICULTIES.normal;
 let rng=seed>>>0;const random=()=>((rng=Math.imul(rng,1664525)+1013904223>>>0)/4294967296);
 const s={player:{x:78,y:218,hp:100,stamina:100,face:1,walk:0,attack:0,attackAge:0,attackHit:false,combo:0,chain:.0,guard:false,hurt:0,invuln:0,damageInvuln:false},foes:[],wave:-1,locked:false,camera:0,score:0,kills:0,blocks:0,enemyBlocks:0,counters:0,time:0,end:null,endAge:0,banner:_t('game-gold.createGame.banner.1'),bannerAge:2,fx:[],comboCount:0,boss:null,jumps:0};
 s.difficulty=DIFFICULTIES[difficulty]?difficulty:'normal';const p=s.player;
 let followUp=null;
 function addWave(i){
  emit(i===WAVES.length-1?'boss':'wave');let w=WAVES[i];s.wave=i;s.locked=true;s.banner=i===WAVES.length-1?_t('game-gold.addWave.banner.1'):w.name;s.bannerAge=2.1;
  s.foes=w.foes.map(([kind,x,y],j)=>{const type=kind==='boss'?'boss':['rush','shield','flank'][(i+j)%3],hp=kind==='boss'?180:INFANTRY[type].hp;return {kind,type,x,y,hp,max:hp,face:-1,walk:0,hurt:0,stun:0,wind:0,attack:0,cool:.6+j*.35,mode:'walk',swing:0,dead:0,special:'',jumpAge:0,jumpFrom:null,jumpTo:null,z:0,jumpCount:0,guard:0,guardHits:0,guardLimit:Math.max(2,rules.guardHits+(kind==='boss'?0:INFANTRY[type].guardOffset)+(random()<.35?1:0)),counter:false,lane:[-12,12,0,6][j],braced:false,sidestep:0,pendingDefense:false,comboGrace:0,flankSide:j%2?1:-1};});
  s.boss=s.foes.find(x=>x.kind==='boss')||null;
 }
 function pop(x,y,text,color='#f8d699',type='text'){
  s.fx.push({x,y,text,color,type,t:0,life:type==='spark'?.26:.66});
 }
 function hitEnemy(e,n){
  if(e.special==='air')return;
  if(e.guard>0){
   s.enemyBlocks++;emit('block');pop(e.x,e.y-48,_t('game-gold.createGame.hitEnemy.1'),'#a6d3e8');
   if(p.combo!==3){
    if(e.type==='shield'){e.guard=0;e.counter=true;e.wind=.25;e.mode='wind';e.swing++;s.counters++;}
    return;
   }
   e.guard=0;e.guardHits=0;n=Math.round(n*.55);
   pop(e.x,e.y-64,_t('game-gold.createGame.hitEnemy.2'),'#f6c97e');
  }
  e.hp=Math.max(0,e.hp-n);e.hurt=.25;
  // A landed infantry hit always interrupts its wind-up/attack/move. A successful block is not a landed hit.
  if(e.kind!=='boss'){
   e.hurt=.32;e.stun=.32;e.wind=0;e.attack=0;e.counter=false;e.sidestep=0;e.guard=0;e.mode='hurt';e.cool=Math.max(e.cool,.32);
   e.x=clamp(e.x+p.face*(p.combo===3?11:3),s.camera+12,WAVES[s.wave].gate-9);
   // Keep a landed opening slash's follow-up window open; already raised shields still block.
   e.comboGrace=p.combo===3?0:.56;
   followUp=p.combo===3?null:e;
   if(e.hp>0&&++e.guardHits>=e.guardLimit){e.guardHits=0;e.pendingDefense=true;}
  }else if(!e.special&&!e.counter&&!e.sidestep){e.stun=e.kind==='boss'?.20:.38;e.wind=0;e.attack=0;e.mode='hurt';e.x=clamp(e.x+p.face*(e.kind==='boss'?5:11),s.camera+12,WAVES[s.wave].gate-9);}
  if(e.kind==='boss'&&e.hp>0&&!e.special&&!e.counter&&!e.sidestep&&++e.guardHits>=e.guardLimit){
   e.guardHits=0;e.stun=0;e.hurt=0;e.wind=0;e.attack=0;e.face=p.x<e.x?-1:1;
   if(e.type==='flank'){
    e.sidestep=.34;e.flankSide=e.y<=(MINY+MAXY)/2?1:-1;e.mode='walk';
   }else{e.guard=rules.guardTime;e.mode='guard';}
  }
  emit(e.hp?'strike':'down');s.comboCount++;pop(e.x,e.y-48,String(n),'#ffe9b1');pop(e.x,e.y-35,'','#f6c97e','spark');
  if(!e.hp){e.dead=.55;s.kills++;s.score=clamp(s.score+(e.kind==='boss'?18:3),0,100);pop(e.x,e.y-58,e.kind==='boss'?'+18':'+3','#b7e4a8');}
 }
 function hitPlayer(e,jump=false){
  if(p.invuln>0)return;
  const sameFacing=p.face===Math.sign(e.x-p.x||p.face),heavy=e.kind==='boss'&&e.swing%2===0;
  const damage=Math.round((jump?30:heavy?22:e.kind==='boss'?15:10)*rules.damage),cost=jump?32:heavy?25:15;
  if(p.guard&&sameFacing&&p.stamina>=cost){
   emit('block');p.stamina-=cost;p.invuln=.24;s.blocks++;if(s.blocks<=5)s.score=clamp(s.score+2,0,100);if(!e.special){e.stun=.58;e.mode='hurt';e.counter=false;}pop(p.x,p.y-48,_t('game-gold.createGame.hitPlayer.1'),'#a6d3e8');p.chain=1.2;return;
  }
  emit('hurt');p.hp=Math.max(0,p.hp-damage);p.hurt=.32;p.invuln=1.4;p.damageInvuln=true;p.attack=0;p.guard=false;p.combo=0;p.x=clamp(p.x+Math.sign(p.x-e.x)*14,s.camera+8,LENGTH-10);
  pop(p.x,p.y-50,'−'+damage,'#e6a097');s.comboCount=0;
  if(!p.hp){s.end='lose';s.banner=_t('game-gold.hitPlayer.banner.1');s.bannerAge=3;}
 }
 function attack(){
  p.combo=p.chain>0?p.combo%3+1:1;emit(p.combo===3?'spin':'swing');p.attack=ATTACKS[p.combo].duration;p.chain=p.attack+.32;p.attackAge=0;p.attackHit=false;p.guard=false;
 }
 function update(dt,input={}){
  dt=clamp(dt,0,.05);if(s.end){s.endAge+=dt;s.fx=s.fx.filter(v=>(v.t+=dt)<v.life);for(const e of s.foes)if(!e.hp)e.dead=Math.max(0,e.dead-dt);return;}s.time+=dt;s.bannerAge=Math.max(0,s.bannerAge-dt);
  for(let k of ['hurt','invuln','chain'])p[k]=Math.max(0,p[k]-dt);if(!p.invuln)p.damageInvuln=false;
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
  // Only a live chain keeps its original victim open through the next impact.
  if(!p.chain||p.hurt||!followUp?.hp)followUp=null;
  if(p.attack>0){
   p.attackAge+=dt;p.attack=Math.max(0,p.attack-dt);
   const a=ATTACKS[p.combo];if(!p.attackHit&&p.attackAge>=a.hit){p.attackHit=true;const targets=s.foes.filter(e=>e.hp>0&&Math.abs(e.y-p.y)<a.lane&&Math.abs(e.x-p.x)<a.range&&(p.combo===3||(e.x-p.x)*p.face>=-5)).sort((e,f)=>Number(f===followUp)-Number(e===followUp)||dist(p,e)-dist(p,f));
    followUp=null;
    for(const e of targets.slice(0,a.maxTargets))hitEnemy(e,a.damage);
   }
  }
  if(!s.locked&&s.wave+1<WAVES.length&&p.x>=WAVES[s.wave+1].trigger)addWave(s.wave+1);
  for(const e of s.foes){
   if(!e.hp){e.dead=Math.max(0,e.dead-dt);continue;}
   e.hurt=Math.max(0,e.hurt-dt);e.stun=Math.max(0,e.stun-dt);e.cool=Math.max(0,e.cool-dt);e.comboGrace=Math.max(0,e.comboGrace-dt);
   let ex=p.x-e.x,ey=p.y-e.y;const d=Math.hypot(ex,ey*1.8),style=INFANTRY[e.type],reach=e.kind==='boss'?53:style.reach;
   // Boss jump chop: telegraph a fixed landing zone; leap on a visual arc, then resolve one impact.
   if(e.special){
    e.jumpAge+=dt;
    if(e.special==='wind'){
     e.mode='jumpWind';e.z=0;
     if(e.jumpAge>=.75){e.special='air';e.jumpAge=0;e.jumpFrom={x:e.x,y:e.y};}
    }else if(e.special==='air'){
     const t=Math.min(1,e.jumpAge/.82),a=e.jumpFrom,b=e.jumpTo;
     e.x=a.x+(b.x-a.x)*t;e.y=a.y+(b.y-a.y)*t;e.z=Math.sin(t*Math.PI)*78;e.mode=t<.56?'jumpUp':'jumpDown';
     if(t>=1){e.z=0;e.special='land';e.jumpAge=0;e.mode='jumpLand';s.jumps++;emit('slam');pop(e.x,e.y-3,'','#eaca95','shock');
      if(Math.abs(p.x-e.x)<=56&&Math.abs(p.y-e.y)<=30)hitPlayer(e,true);
     }
    }else{e.mode='jumpLand';if(e.jumpAge>=.48){e.special='';e.jumpAge=0;e.cool=1.1;e.mode='idle';}}
    continue;
   }
   if(e.kind!=='boss'&&e.stun){e.mode='hurt';continue;}
   if(e.kind!=='boss'&&e.pendingDefense&&!e.comboGrace&&e!==followUp){
    e.pendingDefense=false;e.face=ex<0?-1:1;
    if(e.type==='flank'){e.sidestep=.34;e.flankSide=e.y<=(MINY+MAXY)/2?1:-1;e.mode='walk';}
    else{e.guard=rules.guardTime;e.mode='guard';}
    continue;
   }
   if(e.sidestep>0){e.sidestep=Math.max(0,e.sidestep-dt);e.y=clamp(e.y+e.flankSide*128*dt,MINY,MAXY);e.walk+=dt*10;e.mode='walk';if(!e.sidestep)e.cool=.15;continue;}
   if(e.guard>0){
    e.guard=Math.max(0,e.guard-dt);e.mode='guard';e.face=ex<0?-1:1;
    if(!e.guard){e.counter=true;e.wind=.34;e.mode='wind';e.swing++;s.counters++;}
    continue;
   }
   if(e.stun){e.mode='hurt';continue;}
   if(e.kind==='boss'&&!e.cool&&(e.jumpCount===0||e.swing>=e.jumpCount*3)){
    emit('warn');e.jumpCount++;e.special='wind';e.jumpAge=0;e.mode='jumpWind';e.face=ex<0?-1:1;
    e.jumpTo={x:clamp(p.x,Math.max(s.camera+18,e.x-155),Math.min(WAVES[s.wave].gate-15,e.x+155)),y:clamp(p.y,MINY,MAXY)};
    continue;
   }
   if(e.wind>0){e.wind-=dt;e.mode='wind';if(e.wind<=0){e.wind=0;e.counter=false;e.attack=.28;e.mode='attack';e.cool=e.kind==='boss'?.74:style.cool;
    const range=e.kind==='boss'&&e.swing%2===0?75:reach+13;
    if(e.type==='rush'&&Math.abs(ey)<25){e.x=clamp(e.x+e.face*Math.min(16,Math.max(0,Math.abs(ex)-22)),s.camera+12,WAVES[s.wave].gate-8);ex=p.x-e.x;}
    if(Math.abs(ex)<range&&Math.abs(ey)<(e.kind==='boss'?28:22)&&ex*e.face>=-8)hitPlayer(e);
    if(e.kind==='boss'&&e.swing%2===1)e.x=clamp(e.x+e.face*20,s.camera+12,WAVES[s.wave].gate-8);
   }continue;}
   if(e.attack){e.attack=Math.max(0,e.attack-dt);e.mode='attack';continue;}
   e.face=ex<0?-1:1;
   // Only fresh shield bearers in alternating waves open with a block.
   if(e.type==='shield'&&!e.braced&&e.hp===e.max&&s.wave%2===0&&d<reach+9&&Math.abs(ey)<18&&!e.cool){
    e.braced=true;e.guard=rules.guardTime;e.mode='guard';continue;
   }
   const boss=e.kind==='boss';
   const tracking=e===followUp;
   const wrap=!tracking&&e.type==='flank'&&p.x>s.camera+52&&e.x>p.x-24;
   // Give an ally on this side a head start, but allow simultaneous pincers.
   const waiting=!boss&&s.foes.some(o=>o!==e&&o.hp&&o.wind>0&&o.face===e.face&&Math.abs(o.y-e.y)<24);
   if(!wrap&&d<reach+9&&Math.abs(ey)<20&&!e.cool&&!waiting){e.swing++;e.wind=boss?(e.swing%2===0?.60:.39):style.wind;if(e.type==='rush')e.counter=true;e.mode='wind';continue;}
   if(boss){
    if(d>reach-3||Math.abs(ey)>15){
     const mag=Math.max(1,Math.hypot(ex,ey*2));
     e.x+=ex/mag*61*dt;e.y+=ey/mag*61*1.35*dt;e.walk+=dt*7;e.mode='walk';
    }else e.mode='idle';
    for(const other of s.foes)if(other!==e&&other.hp>0&&Math.abs(e.x-other.x)<20&&Math.abs(e.y-other.y)<13)e.y+=(e.y<=other.y?-1:1)*18*dt;
   }else{
    // Take a wide lane to the rear when there is room beyond the player.
    const lane=tracking?0:wrap?(p.y>MAXY-33?-32:p.y<MINY+33?32:e.flankSide*32):e.lane;
    const tx=tracking?e.x:p.x+(wrap?-34:-e.face*(reach-(e.type==='rush'?9:13)));
    const ty=clamp(p.y+lane,MINY,MAXY);
    let vx=tx-e.x,vy=(ty-e.y)*1.5;
    // Steer only mobile fighters. Never push a stunned target out of a combo.
    for(const o of s.foes){
     if(tracking||o===e||!o.hp||o.z>0)continue;
     const x=e.x-o.x,y=e.y-o.y;
     if(Math.abs(x)>=31||Math.abs(y)>=19)continue;
     const side=x?Math.sign(x):e.lane<o.lane?-1:1;
     vx+=side*(31-Math.abs(x))*(1-Math.abs(y)/19)*2;
     vy+=(Math.sign(y)||side)*(19-Math.abs(y))*(1-Math.abs(x)/31)*2;
    }
    const length=Math.hypot(vx,vy);
    if(length>1){
     const step=Math.min(1,style.speed*dt/length);
     e.x+=vx*step;e.y+=vy*step;e.walk+=dt*7;e.mode='walk';
    }else e.mode='idle';
   }
   e.x=clamp(e.x,Math.max(8,s.camera+5),WAVES[s.wave].gate-8);e.y=clamp(e.y,MINY,MAXY);
  }
  if(s.locked&&s.foes.every(e=>!e.hp)&&!s.end){
   s.locked=false;if(s.wave===WAVES.length-1){s.score=clamp(s.score+10+Math.round(p.hp/100*20),0,100);s.end='win';s.banner=_t('game-gold.update.banner.1');s.bannerAge=2;}
   else{emit('clear');p.hp=clamp(p.hp+rules.heal,0,100);s.banner=_t('game-gold.update.banner.2');s.bannerAge=2;pop(p.x,p.y-48,_t('game-gold.createGame.update.1',{heal:rules.heal}),'#c5e0a5');}
  }
  const desired=clamp(p.x-170,0,LENGTH-W);
  s.camera+=(desired-s.camera)*Math.min(1,dt*7);
  s.fx=s.fx.filter(v=>(v.t+=dt)<v.life);
 }
 return {state:s,update};
}
// Sound effects (#28), in this campaign's instruments. A swing is very soft; contact is what you hear.
const SOUNDS={
 swing:[[0,'noise',900,.1,.09]],
 spin:[[0,'noise',800,.22,.16]],
 strike:[[0,'drum',210,.12,.26],[0,'noise',1600,.05,.12]],
 down:[[0,'drum',130,.3,.34],[.06,'lute',146.83,.3,.14]],
 block:[[0,'metal',820,.14,.13],[0,'noise',2200,.04,.12]],
 hurt:[[0,'drum',120,.26,.4],[.02,'lute',155.56,.2,.12]],
 warn:[[0,'ocarina',622.25,.14,.13],[.16,'ocarina',622.25,.22,.13]],
 slam:[[0,'drum',90,.5,.45],[0,'noise',500,.25,.2]],
 wave:[[0,'noise',1800,.08,.16],[.12,'drum',200,.14,.22],[.26,'drum',200,.14,.22]],
 boss:[[0,'drum',100,.4,.4],[.35,'drum',100,.4,.4],[.7,'ocarina',311.13,.6,.13]],
 clear:[[0,'lute',293.66,.16,.15],[.1,'lute',369.99,.16,.15],[.2,'lute',440,.3,.16]],
 win:[[0,'ocarina',293.66,.3,.14],[.27,'ocarina',369.99,.3,.14],[.54,'ocarina',440,.9,.15],[.54,'lute',146.83,.7,.14]],
 lose:[[.3,'ocarina',392,.35,.13],[.62,'ocarina',311.13,.35,.13],[.94,'ocarina',293.66,.9,.13]]
};
const lines=[
 _t('game-gold.lines.1'),
 _t('game-gold.lines.2'),
 _t('game-gold.lines.3'),
 _t('game-gold.lines.4')
];
// Draw only: all damage, wind-up durations, hit windows and AI stay in the model.
function enemyAttackFrame(e){
 if(e.special||!e.hp)return -1;
 if(e.mode==='wind')return 0;
 if(e.mode==='attack')return Math.min(3,1+Math.floor((Math.max(0,.28-e.attack)+1e-6)/.09));
 return -1;
}
// Campaign reward (#29): finishing counts, win or lose; the score sets the tier.
function reward(score,won){return {tier:score>=70?3:score>=40?2:1,line:won?_t('game-gold.reward.line.1'):_t('game-gold.reward.line.2')};}
function entry({delay=0,portrait,background,isBattleRunning=()=>true}={}){
 return {title:_t('game-gold.entry.1'),delay,notify:true,kind:'mini',waitLabel:_t('game-gold.entry.waitLabel.1'),mount(surface,api){
  surface.innerHTML=`<div class="gold-game"><div class="gold-intro" data-intro role="button" tabindex="0" aria-label="${_t('game-gold.mount.innerHTML.22')}"><img alt="${_t('game-gold.mount.innerHTML.3')}"><div class="karin-script"><strong class="karin-name">${_t('game-gold.mount.innerHTML.1')}</strong><p></p><span class="karin-cue">${_t('game-gold.mount.innerHTML.2')}</span></div></div>
  <section class="gold-play" data-play hidden>
    <div class="gold-hud"><div><b>${_t('game-gold.mount.innerHTML.3')}</b> <label>${_t('game-gold.mount.innerHTML.4')} <meter data-hp min="0" max="100" value="100"></meter></label><label>${_t('game-gold.mount.innerHTML.5')} <meter data-stamina min="0" max="100" value="100"></meter></label></div><div><b data-level>${_t('game-gold.mount.innerHTML.6')}</b><label>${_t('game-gold.mount.innerHTML.7')} <meter data-distance min="0" max="100" value="0"></meter></label><label>${_t('game-gold.mount.innerHTML.8')} <meter data-score min="0" max="100" value="0" aria-label="${_t('game-gold.mount.innerHTML.23')}"></meter> <span data-score-num>0</span></label></div></div>
    <div class="gold-stage"><canvas width="480" height="270" aria-label="${_t('game-gold.mount.innerHTML.24')}"></canvas><div data-wait class="gold-wait" hidden><b>${_t('game-gold.mount.innerHTML.9')}</b><button data-continue>${_t('game-gold.mount.innerHTML.10')}</button></div></div>
    <div class="gold-controls"><span>${_t('game-gold.mount.innerHTML.11')}<br><small>${_t('game-gold.mount.innerHTML.12')}</small></span><button data-control="attack">${_t('game-gold.mount.innerHTML.13')}</button><button data-control="guard">${_t('game-gold.mount.innerHTML.14')}</button></div>
  </section>
  <section data-result class="gold-result gold-intro" hidden tabindex="0" aria-label="${_t('game-gold.mount.innerHTML.25')}"><img alt="${_t('game-gold.mount.innerHTML.3')}"><div class="karin-script"><strong class="karin-name">${_t('game-gold.mount.innerHTML.15')}</strong><p></p><span data-final-score></span><button data-done>${_t('game-gold.mount.innerHTML.16')}</button></div></section>
  <button data-quit class="gold-quit">${_t('game-gold.mount.innerHTML.17')}</button><section data-confirm class="gold-confirm" hidden><div><strong>${_t('game-gold.mount.innerHTML.18')}</strong><p>${_t('game-gold.mount.innerHTML.19')}</p><button data-keep>${_t('game-gold.mount.innerHTML.20')}</button> <button data-abandon>${_t('game-gold.mount.innerHTML.21')}</button></div></section></div>`;
  const q=s=>surface.querySelector(s),intro=q('[data-intro]'),play=q('[data-play]'),canvas=q('canvas'),ctx=canvas.getContext('2d'),wait=q('[data-wait]'),confirm=q('[data-confirm]'),stage=q('.gold-stage');
  if(portrait){intro.querySelector('img').src=portrait;q('[data-result] img').src=portrait;}if(background)api.backdrop(background);
  const sound=window.SideGameSfx?.create(SOUNDS)||{unlock(){},play(){},close(){},played:[]};
  const ring=id=>{sound.play(id);surface.dataset.sfxPlayed=JSON.stringify(sound.played);};
  let g=createGame(),s=g.state,p=s.player;const ac=new AbortController(),opt={signal:ac.signal};
  const atlas=new Image(),karinMoves=new Image(),foeMoves=new Image(),foeAttacks=new Image(),scene=new Image();atlas.src=art('fighters.webp');karinMoves.src=art('karin-moves.webp');foeMoves.src=art('foe-moves.webp');foeAttacks.src=art('foe-attacks.webp');scene.src=art('road-long.webp');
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
   ctx.save();ctx.translate(x,y);ctx.scale(face,1);if(a===p)ctx.scale(.82,.70);
   ctx.lineWidth=kind===3?4:3;ctx.strokeStyle='#f6d096';ctx.beginPath();
   if(kind===3){const angle=(a.attackAge||.25)*13;ctx.ellipse(0,8,44,24,0,angle,angle+Math.PI*1.6);}
   else if(kind===2)ctx.ellipse(17,-11,30,23,-.26,-1.5,1.1);
   else ctx.ellipse(22,6,29,15,.2,-1.35,1.35);
   ctx.stroke();ctx.strokeStyle='#a27342';ctx.lineWidth=1;ctx.stroke();ctx.restore();
  }
  function targetRing(e){if(!e.jumpTo||!['wind','air'].includes(e.special))return;const x=e.jumpTo.x-s.camera,y=e.jumpTo.y;
   ctx.save();ctx.fillStyle='#a2402955';ctx.strokeStyle='#efc17a';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(x,y,56,28,0,0,Math.PI*2);ctx.fill();ctx.stroke();boxText(_t('game-gold.mount.targetRing.1'),x,y+4,10,'#ffe4a2');ctx.restore();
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
     walkFrame=row*4+col;ctx.globalAlpha=p.damageInvuln&&p.invuln>0?(Math.floor(s.time*5)%2?.52:1):1;
     // The spin is genuinely four drawings including a turned-back pose (not interpolated still images).
     sprite(row,col,p,1,p.face<0,src,rows);ctx.globalAlpha=1;
     if(p.attack&&p.attackAge>ATTACKS[p.combo].hit-.045&&p.attackAge<ATTACKS[p.combo].hit+.14)slash(p,p.combo);
    }else{
     if(!a.hp)ctx.globalAlpha=a.dead/.55;let row=a.kind==='boss'?3:2,col=a.mode==='hurt'?3:(a.mode==='wind'||a.mode==='attack')?2:0,src=atlas,rows=4;
     if(ready(foeMoves)&&a.mode==='walk'){src=foeMoves;rows=3;row=a.kind==='boss'?1:0;col=Math.floor(a.walk)%4;}
     else if(ready(foeMoves)&&a.special){src=foeMoves;rows=3;row=2;col=a.special==='wind'?0:a.mode==='jumpUp'?1:a.mode==='jumpDown'?2:3;}
     else if(ready(foeAttacks)&&enemyAttackFrame(a)>=0){src=foeAttacks;rows=2;row=a.kind==='boss'?1:0;col=enemyAttackFrame(a);}
     sprite(row,col,a,a.kind==='boss'?1.07:1,a.face<0,src,rows);ctx.globalAlpha=1;
     if(a.hp>0){const x=Math.round(a.x-s.camera),y=a.y-(a.z||0);bar(x-17,y-(a.kind==='boss'?108:76),34,a.hp/a.max,a.kind==='boss'?'#b55f4e':'#c9974e');
      if(a.guard>0){ctx.strokeStyle='#a6d3e8';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(x+a.face*15,y-36,10,20,0,0,Math.PI*2);ctx.fillStyle='#a6d3e833';ctx.fill();ctx.stroke();boxText(_t('game-gold.mount.draw.1'),x,y-(a.kind==='boss'?116:84),11,'#b7e8f9');}if(a.attack>0)slash(a,a.kind==='boss'?2:1);}
    }
   }
   for(const e of s.fx){ctx.globalAlpha=1-e.t/e.life;const x=e.x-s.camera,y=e.y-e.t*18;if(e.type==='shock'){ctx.strokeStyle='#e9ca88';ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(x,e.y,16+e.t*94,5+e.t*38,0,0,Math.PI*2);ctx.stroke();}else if(e.type==='spark'){ctx.fillStyle=e.color;for(let i=0;i<6;i++){const a=i*Math.PI/3;ctx.fillRect(Math.round(x+Math.cos(a)*e.t*46),Math.round(y+Math.sin(a)*e.t*46),3,3);}}else boxText(e.text,x,y,12,e.color);ctx.globalAlpha=1;}
   if(s.bannerAge>0){ctx.fillStyle='#30271ccb';ctx.fillRect(98,8,284,23);boxText(s.banner,240,25,14);}
   if(s.boss&&s.boss.hp>0){boxText(_t('game-gold.mount.draw.2'),240,43,12);bar(150,47,180,s.boss.hp/s.boss.max,'#bf6a52');}
   if(s.comboCount>1)boxText(s.comboCount+' HIT',62,28,12,'#f4c37a');
   stage.dataset.atlas=String(ready(atlas)&&ready(karinMoves)&&ready(foeMoves));stage.dataset.attackAtlas=String(ready(foeAttacks));stage.dataset.pose=pose;stage.dataset.jump=s.boss?.special||'';stage.dataset.jumps=String(s.jumps);stage.dataset.z=String(s.boss?.z||0);stage.dataset.background=String(ready(scene));stage.dataset.enemies=JSON.stringify(s.foes.filter(e=>e.hp>0).map(e=>({x:e.x,y:e.y,hp:e.hp,wind:e.wind,kind:e.kind,type:e.type,guard:e.guard,counter:e.counter,mode:e.mode,stun:e.stun,attackFrame:enemyAttackFrame(e)})));stage.dataset.difficulty=s.difficulty||'normal';stage.dataset.enemyBlocks=String(s.enemyBlocks);stage.dataset.time=s.time.toFixed(3);stage.dataset.x=p.x.toFixed(2);stage.dataset.y=p.y.toFixed(2);stage.dataset.camera=s.camera.toFixed(2);stage.dataset.frame=String(walkFrame);stage.dataset.wave=String(s.wave);stage.dataset.foes=String(s.foes.filter(e=>e.hp>0).length);stage.dataset.health=String(p.hp);stage.dataset.invuln=p.invuln.toFixed(3);stage.dataset.outcome=s.end||'';stage.dataset.boss=s.boss?String(s.boss.hp):'';
   q('[data-hp]').value=p.hp;q('[data-stamina]').value=p.stamina;q('[data-score]').value=s.score;q('[data-score-num]').textContent=s.score;q('[data-distance]').value=Math.round(p.x/LENGTH*100);q('[data-level]').textContent=s.wave<0?_t('game-gold.draw.textContent.1'):WAVES[s.wave].name;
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
  function nextIntro(){if(page!=='intro'||!confirm.hidden)return;if(chars<lines[line].length){chars=lines[line].length;drawIntro();return;}if(line<lines.length-1){line++;chars=0;drawIntro();return;}g=createGame(api.difficulty?.()||'normal',Date.now(),ring);s=g.state;p=s.player;page='play';intro.hidden=true;play.hidden=false;draw();api.panel.focus({preventScroll:true});}
  function finish(){stop();ring(s.end==='win'?'win':'lose');page='result';play.hidden=true;let r=q('.gold-result');r.hidden=false;
   const line=s.score>=90?_t('game-gold.finish.line.1'):s.score>=70?_t('game-gold.finish.line.2'):s.score>=40?_t('game-gold.finish.line.3'):_t('game-gold.finish.line.4');
   r.querySelector('p').textContent=(s.end==='win'?_t('game-gold.finish.textContent.1'):_t('game-gold.finish.textContent.2'))+' '+line;
   q('[data-final-score]').textContent=_t('game-gold.finish.textContent.3',{score:s.score});q('[data-quit]').hidden=true;q('[data-done]').focus();
  }
  function pointer(e){let r=canvas.getBoundingClientRect();target={x:clamp((e.clientX-r.left)*W/r.width,0,W),y:clamp((e.clientY-r.top)*H/r.height,MINY,MAXY)};mode='mouse';}
  intro.addEventListener('click',nextIntro,opt);drawIntro();
  for(const type of ['pointerdown','keydown'])api.panel.addEventListener(type,sound.unlock,{...opt,capture:true,passive:true});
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
  q('[data-quit]').onclick=()=>{stop();confirm.hidden=false;};q('[data-keep]').onclick=()=>{confirm.hidden=true;start();};q('[data-abandon]').onclick=()=>api.abandon();q('[data-result]').onclick=()=>api.complete(reward(s.score,s.end==='win'));
  return {resume(){shown=true;if(page==='play'){waited=true;wait.hidden=false;draw();}else start();},suspend(){shown=false;stop();},interrupt(dismiss){stop();if(page==='play'){waited=true;wait.hidden=false;}dismiss();},destroy(){stop();ac.abort();sound.close();}};
 }};
}
window.GoldenRoad={entry,reward,createGame,WAVES,enemyAttackFrame};
})();

