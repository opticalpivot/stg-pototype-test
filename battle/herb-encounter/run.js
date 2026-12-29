/* Original turn-based pixel-art encounter. No main campaign state is read or changed. */
(function(root){
'use strict';
if(typeof require==='function'){require('../../shared/i18n/i18n.js');require('../../shared/i18n/zh-Hant/game-herb.js');}
var _t=(key,params)=>globalThis.I18N.t(key,params);
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const ALLIES=[
 [_t('game-herb.ALLIES.1'),94,25,4,8,_t('game-herb.ALLIES.2')],
 [_t('game-herb.ALLIES.3'),112,29,8,6,_t('game-herb.ALLIES.4')],
 [_t('game-herb.ALLIES.5'),82,27,3,9,_t('game-herb.ALLIES.6')],
 [_t('game-herb.ALLIES.7'),100,22,8,5,_t('game-herb.ALLIES.8')],
 [_t('game-herb.ALLIES.9'),90,28,5,10,_t('game-herb.ALLIES.10')]
];
const ENEMIES=[
 [_t('game-herb.ENEMIES.1'),78,22,3,7,''],
 [_t('game-herb.ENEMIES.2'),76,24,2,8,''],
 [_t('game-herb.ENEMIES.3'),92,27,5,5,''],
 [_t('game-herb.ENEMIES.4'),116,25,7,6,''],
 [_t('game-herb.ENEMIES.5'),88,23,4,9,'']
];
const TACTICS={power:{label:_t('game-herb.TACTICS.power.1'),cost:1,type:'enemy'},heal:{label:_t('game-herb.TACTICS.heal.1'),cost:1,type:'ally'},ward:{label:_t('game-herb.TACTICS.ward.1'),cost:1,type:'none'},rally:{label:_t('game-herb.TACTICS.rally.1'),cost:2,type:'none'},volley:{label:_t('game-herb.TACTICS.volley.1'),cost:1,type:'enemy'},rush:{label:_t('game-herb.TACTICS.rush.1'),cost:1,type:'enemy'}};
const ROLES=[{skills:['rally','heal'],item:_t('game-herb.ROLES.item.1'),stock:2,recovery:32,sp:3},{skills:['power','ward'],item:_t('game-herb.ROLES.item.2'),stock:1,recovery:20,sp:2},{skills:['volley'],item:_t('game-herb.ROLES.item.1'),stock:1,recovery:32,sp:3},{skills:['ward','heal'],item:_t('game-herb.ROLES.item.3'),stock:2,recovery:40,sp:2},{skills:['rush'],item:_t('game-herb.ROLES.item.2'),stock:1,recovery:20,sp:2}];
const DIFFICULTY={easy:{hp:.80,atk:.88,miss:.025},normal:{hp:1.08,atk:1.07,miss:.05},hard:{hp:1.34,atk:1.15,miss:.095}};
const END_LINES=[[_t('game-herb.END_LINES.1'),_t('game-herb.END_LINES.2')],[_t('game-herb.END_LINES.3'),_t('game-herb.END_LINES.4')],[_t('game-herb.END_LINES.5'),_t('game-herb.END_LINES.6')],[_t('game-herb.END_LINES.7'),_t('game-herb.END_LINES.8')]];
const IMPACT=0.94;
const INTRO_LINES=[{"speaker":_t('game-herb.INTRO_LINES.speaker.1'),"text":_t('game-herb.INTRO_LINES.1')},{"speaker":_t('game-herb.INTRO_LINES.speaker.2'),"text":_t('game-herb.INTRO_LINES.2')},{"speaker":_t('game-herb.INTRO_LINES.speaker.1'),"text":_t('game-herb.INTRO_LINES.3')}];
const HP_SCALE=160;
function introFrame(index,chars){const line=INTRO_LINES[index];return {speaker:line.speaker,text:line.text.slice(0,Math.floor(chars))};}
function hpBar(u){return {track:clamp(u.max/HP_SCALE*100,0,100),fill:clamp(u.hp/u.max*100,0,100)};}
// Retro screen shake: the entire battle view briefly shifts vertically when a friendly unit loses HP.
// Driven by combat time, not independent timers, so pause/resume cannot duplicate damage or animation.
function screenShakeOffset(ev,speed=1,amplitude=14){
 if(!ev?.applied)return 0;
 let elapsed=Infinity;
 for(const h of ev.hits||[]){
  if(h.heal||h.amount<=0||!h.id.startsWith('a'))continue;
  const t=(ev.age-(h.at??IMPACT))/Math.max(1,speed);
  if(t>=0)elapsed=Math.min(elapsed,t);
 }
 const pulse=[1,0,.8,0,.45,0];
 return Math.round((pulse[Math.floor(elapsed/.04)]||0)*amplitude);
}
function createGame(random=Math.random,difficulty='normal'){
 const tuning=DIFFICULTY[difficulty]||DIFFICULTY.normal;
 const make=(arr,side)=>arr.map((u,i)=>{const role=side?null:ROLES[i],max=Math.round(u[1]*(side?tuning.hp:1));return {id:(side?'e':'a')+i,side,i,name:u[0],max,hp:max,atk:Math.round(u[2]*(side?tuning.atk:1)),armor:u[3],speed:u[4],skills:role?.skills||[],sp:role?.sp||0,maxSp:role?.sp||0,item:role?.item||'',stock:role?.stock||0,recovery:role?.recovery||0,guard:false};});
 const a=make(ALLIES,0),e=make(ENEMIES,1),units=[...a,...e],by=id=>units.find(u=>u.id===id);
 const s={units,a,e,phase:'plan',round:1,orders:[],queue:[],actor:a[0].id,event:null,message:_t('game-herb.createGame.message.1'),history:[],score:0,result:null,serial:0,attackAttempts:0,misses:0};
 const alive=side=>units.filter(u=>u.side===side&&u.hp>0);
 function note(t){s.message=t;s.history.push(t);if(s.history.length>5)s.history.shift();}
 function score(){const n=e.filter(u=>u.hp===0).length,remain=a.reduce((v,u)=>v+u.hp,0)/a.reduce((v,u)=>v+u.max,0);return clamp(n*12+Math.round(remain*25)+(s.result==='win'?15:0),0,100);}
 function finish(r){s.result=r;s.phase='done';s.actor=null;s.event=null;s.score=score();note(r==='win'?_t('game-herb.createGame.finish.1'):r==='retreat'?_t('game-herb.createGame.finish.2'):_t('game-herb.createGame.finish.3'));}
 const targetType=(u,kind)=>kind==='attack'?'enemy':kind==='med'?'ally':TACTICS[kind]?.type||'none';
 const available=(u,kind)=>Boolean(u&&u.hp>0&&(['attack','guard','all'].includes(kind)||(kind==='skill'&&u.skills.some(k=>u.sp>=TACTICS[k].cost))||(TACTICS[kind]&&u.skills.includes(kind)&&u.sp>=TACTICS[kind].cost)||(kind==='med'&&u.stock>0)));
 function nextPlan(){const next=a.find(u=>u.hp>0&&!s.orders.some(o=>o.actor===u.id));if(next){s.actor=next.id;return;}beginRound();}
 function choose(kind,target){
  if(s.phase!=='plan')return false;const u=by(s.actor);if(!available(u,kind)||kind==='skill')return false;
  if(kind==='all'){beginMassRound();return true;}
  const type=targetType(u,kind),t=by(target);if(type!=='none'&&(!t||t.hp<=0||t.side!==(type==='ally'?0:1)))return false;
  s.orders.push({actor:u.id,kind,target:t?.id??null});nextPlan();return true;
 }
 function undo(){if(s.phase!=='plan'||!s.orders.length)return false;const prev=s.orders.pop();s.actor=prev.actor;return true;}
 function foeAction(u){const allies=alive(0);let target=allies[Math.floor(random()*allies.length)];if(u.i===1)target=allies.slice().sort((x,y)=>x.hp-y.hp)[0];let kind='attack';if(u.i===3&&s.round%3===0)kind='power';if(u.i===2&&s.round%2===0)kind='heavy';if(u.i===0&&s.round>=3&&s.round%3===0)kind='guard';return{actor:u.id,target:target?.id??null,kind};}
 // Continuous total attack: enter once, exchange waves until stop or a terminal result.
 function beginMassRound(continued=false){
  const priorTargets=continued?s.event.targets:null;
  s.phase='resolve';s.orders=[];s.queue=[];for(const u of units)u.guard=false;
  const left=alive(0),right=alive(1),pairs=[];
  // Preserve row alignment where possible; surplus fighters engage the nearest available row.
  for(const group of [left,right]){const opponents=group===left?right:left;
   for(const u of group){const t=opponents.slice().sort((x,y)=>Math.abs(x.i-u.i)-Math.abs(y.i-u.i)||x.i-y.i)[0];if(t)pairs.push({actor:u.id,target:t.id,at:(continued?.30:.90)+u.i*.25+u.side*.12,done:false});}
  }
  pairs.sort((x,y)=>x.at-y.at);s.actor=left[0].id;
  s.event={serial:++s.serial,actor:s.actor,targets:priorTargets||[...left,...right].map(u=>u.id),kind:'all',age:0,applied:false,hits:[],pairs,intro:_t('game-herb.event.intro.1'),report:[],continued,stopRequested:false,returnAt:null,duration:continued?1.78:2.38};
  note(s.event.intro);
 }
 function misses(){s.attackAttempts++;if(random()>=tuning.miss)return false;s.misses++;return true;}
 function massImpact(ev){
  for(const hit of ev.pairs){
   if(hit.done||ev.age<hit.at)continue;hit.done=true;
   const actor=by(hit.actor),t=by(hit.target);
   // Already-committed attacks are simultaneous in intent: a fallen fighter still resolves its charge.
   if(!t||t.hp<=0)continue;
   if(misses()){ev.hits.push({id:t.id,amount:0,heal:false,miss:true,at:hit.at});ev.applied=true;continue;}
   const amount=Math.min(t.hp,clamp(Math.round(actor.atk+(random()-.5)*10-t.armor*.45),5,62));t.hp-=amount;
   ev.hits.push({id:t.id,amount,heal:false,at:hit.at});ev.applied=true;
  }
  if(ev.applied)s.score=score();
 }
 function stopMass(){
  const ev=s.event;if(s.phase!=='resolve'||ev?.kind!=='all'||ev.stopRequested||ev.returnAt!==null)return false;
  ev.stopRequested=true;return true;
 }
 function updateMass(ev){
  massImpact(ev);
  if(ev.returnAt!==null){if(ev.age>=ev.duration)nextEvent();return;}
  if(ev.age<ev.duration)return;
  if(ev.stopRequested||!alive(0).length||!alive(1).length||s.round>=12){
   // Finish the already-committed exchange, then return to the original rows.
   ev.returnAt=ev.age;ev.duration=ev.age+.45;return;
  }
  s.round++;beginMassRound(true);
 }
 function beginRound(){
  s.phase='resolve';s.event=null;s.actor=null;
  for(const u of units)u.guard=false;
  const foes=alive(1).map(foeAction);
  for(const o of [...s.orders,...foes]){if(o.kind==='guard')by(o.actor).guard=true;else if(o.kind==='ward')for(const u of alive(by(o.actor).side))u.guard=true;}
  s.queue=[...s.orders,...foes].sort((x,y)=>by(y.actor).speed-by(x.actor).speed||by(x.actor).side-by(y.actor).side);nextEvent();
 }
 function nextEvent(){
  if(!alive(1).length){finish('win');return;}if(!alive(0).length){finish('lose');return;}
  let o;while(s.queue.length){const p=s.queue.shift();if(by(p.actor).hp>0){o=p;break;}}
  if(!o){if(s.round>=12){finish('retreat');return;}s.round++;s.phase='plan';s.orders=[];s.event=null;s.actor=alive(0)[0].id;for(const u of units)u.guard=false;note(_t('game-herb.createGame.nextEvent.1',{round:s.round}));return;}
  const actor=by(o.actor);let target=by(o.target);const kind=o.kind,heal=kind==='med'||kind==='heal',allheal=kind==='rally';
  if((heal||['attack','heavy','power','volley','rush'].includes(kind))&&(!target||target.hp<=0))target=alive(heal?actor.side:1-actor.side)[0];
  const targets=(allheal||kind==='ward')?alive(actor.side).map(u=>u.id):kind==='guard'?[actor.id]:[target?.id].filter(Boolean);
  const label=kind==='guard'?_t('game-herb.createGame.nextEvent.2'):kind==='med'?_t('game-herb.createGame.nextEvent.3',{item:actor.item}):TACTICS[kind]?_t('game-herb.createGame.nextEvent.4',{label:TACTICS[kind].label}):kind==='heavy'?_t('game-herb.createGame.nextEvent.5'):_t('game-herb.createGame.nextEvent.6');
  const intro=actor.name+' '+label+'！';
  s.actor=actor.id;s.event={serial:++s.serial,actor:actor.id,targets,kind,age:0,applied:false,hits:[],intro,report:[],duration:2.05};
  note(intro);
 }
 function impact(ev){
  const actor=by(ev.actor),kind=ev.kind,heal=['med','heal','rally'].includes(kind),tactic=Boolean(TACTICS[kind]);
  if(tactic&&!actor.side)actor.sp-=TACTICS[kind].cost;if(kind==='med')actor.stock=Math.max(0,actor.stock-1);
  if(kind==='guard'||kind==='ward'){ev.report=[kind==='ward'?_t('game-herb.impact.report.1'):_t('game-herb.impact.report.2'),kind==='ward'?_t('game-herb.impact.report.3'):_t('game-herb.impact.report.4')];note(ev.report.join(' '));return;}
  for(const id of ev.targets){const t=by(id);if(!t||t.hp<=0)continue;let amount;
   if(!heal&&misses()){ev.hits.push({id,amount:0,heal:false,miss:true});continue;}
   if(heal){amount=Math.min(t.max-t.hp,kind==='med'?actor.recovery:kind==='rally'?19:39);t.hp+=amount;}
   else{amount=clamp(Math.round(actor.atk+(kind==='power'?21:kind==='rush'?17:kind==='volley'?14:kind==='heavy'?11:0)+(random()-.5)*10-t.armor*.45),5,62);if(t.guard)amount=Math.max(3,Math.round(amount*.5));amount=Math.min(t.hp,amount);t.hp-=amount;}
   ev.hits.push({id,amount,heal});}
  if(tactic)ev.report.push(ev.hits.some(h=>h.miss)?_t('game-herb.createGame.impact.1'):_t('game-herb.createGame.impact.2'));
  if(kind==='rally')ev.report.push(_t('game-herb.createGame.impact.3',{reduce:ev.hits.reduce((n,h)=>n+h.amount,0)}));
  else for(const h of ev.hits)ev.report.push(h.miss?_t('game-herb.createGame.impact.4',{name:by(h.id).name}):_t(h.heal?'game-herb.hit.healed':'game-herb.hit.hurt',{name:by(h.id).name,amount:h.amount})+(by(h.id).hp===0?_t('game-herb.createGame.impact.7'):''));
  if(!ev.report.length)ev.report.push(_t('game-herb.createGame.impact.8'));note(ev.report.join(' '));s.score=score();
 }
 function update(dt){if(s.phase!=='resolve'||!s.event)return;const ev=s.event;ev.age+=Math.max(0,dt);if(ev.kind==='all'){updateMass(ev);return;}if(ev.age>=IMPACT&&!ev.applied){ev.applied=true;impact(ev);ev.duration=Math.max(2.05,IMPACT+.28+ev.report.join('').length/27+.38);}if(ev.age>=ev.duration)nextEvent();}
 function retreat(){if(s.phase==='done')return;finish('retreat');}
 return {s,by,alive,targetType,available,choose,undo,update,retreat,stopMass};
}
const source=(typeof document!=='undefined'&&document.currentScript?.src)||'';
const art=name=>{const path=['allies.webp','enemies.webp'].includes(name)?name+'?v=herb3':name==='portraits.webp'?name+'?v=herb7':name;return source?new URL(path,source).href:path;};
// Sound effects (#28), in this campaign's instruments. One sound per blow, as it appears on screen.
const SOUNDS={
 pick:[[0,'wood',820,.07,.14]],
 hit:[[0,'drum',190,.16,.3],[0,'noise',1500,.05,.1]],
 heavy:[[0,'drum',125,.35,.42],[0,'noise',1200,.1,.14]],
 heal:[[0,'lute',349.23,.16,.15],[.09,'lute',440,.16,.15],[.18,'lute',523.25,.35,.16]],
 guard:[[0,'wood',420,.1,.16],[.1,'wood',520,.12,.16]],
 miss:[[0,'noise',900,.2,.14]],
 down:[[0,'drum',100,.45,.42],[.08,'lute',174.61,.35,.14]],
 win:[[0,'dizi',349.23,.3,.11],[.27,'dizi',440,.3,.11],[.54,'dizi',523.25,.9,.12],[.54,'lute',261.63,.7,.12]],
 lose:[[0,'dizi',440,.4,.1],[.36,'dizi',392,.4,.1],[.72,'dizi',293.66,.9,.1],[.72,'drum',100,.6,.24]]
};
// Campaign reward (#29): finishing counts, win or lose; the score sets the tier.
function reward(score,won){return {tier:score>=70?3:score>=40?2:1,line:won?_t('game-herb.reward.line.1'):_t('game-herb.reward.line.2')};}
function entry({delay=0,background,portrait,isBattleRunning=()=>true}={}){
 return {kind:'mini',title:_t('game-herb.entry.1'),delay,notify:true,waitLabel:_t('game-herb.entry.waitLabel.1'),mount(surface,api){
 const g=createGame(Math.random,api.difficulty?.()||'normal'),s=g.s,ac=new AbortController(),opts={signal:ac.signal};
 const lines=INTRO_LINES;
 let mode='intro',introLine=0,chars=0,shown=false,running=false,raf=0,last=0,wait=false,targetKind=null,menuCursor=0,selected=null,renderKey='',finishType='',tactics=false,speed=1;
 surface.innerHTML=`<section class="herb-game" aria-label="${_t('game-herb.mount.innerHTML.5')}"><div class="herb-intro" data-intro><div class="herb-intro-pixel"></div><span class="herb-fiction">${_t('game-herb.mount.innerHTML.1')}</span><div class="herb-intro-dialog"><strong data-intro-name>${_t('game-herb.mount.innerHTML.2')}</strong><p data-intro-text></p><small>${_t('game-herb.mount.innerHTML.3')}</small><button data-intro-quit type="button">${_t('game-herb.mount.innerHTML.4')}</button></div></div><div class="herb-play" data-play hidden><div class="herb-top"><strong>${_t('game-herb.mount.innerHTML.5')}</strong><span>${_t('game-herb.mount.innerHTML.6')} <b data-round>1</b></span><label>${_t('game-herb.mount.innerHTML.7')} <b data-score>0</b> / 100 <meter data-score-meter max="100" value="0"></meter></label><span>${_t('game-herb.mount.innerHTML.8')} <b data-med>7</b></span></div><div class="herb-field"><div class="herb-team herb-team-allies" data-allies></div><div class="herb-middle"></div><div class="herb-team herb-team-enemies" data-enemies></div></div><div class="herb-bottom"><div class="herb-active"><div data-portrait class="herb-portrait"></div><b data-actor-name>${_t('game-herb.mount.innerHTML.2')}</b><small data-actor-sp></small></div><div class="herb-command"><div class="herb-command-head" data-prompt>${_t('game-herb.mount.innerHTML.9')}</div><div class="herb-menu" data-menu></div><div class="herb-log" data-log hidden aria-live="polite"></div><button type="button" data-stop-mass hidden>${_t('game-herb.mount.innerHTML.10')}</button></div><div class="herb-mass-portrait herb-portrait" data-mass-portrait hidden></div></div><div class="herb-footer"><span>${_t('game-herb.mount.innerHTML.11')}</span><button data-speed type="button">${_t('game-herb.mount.innerHTML.12')}</button><button data-undo type="button">${_t('game-herb.mount.innerHTML.13')}</button><button data-quit type="button">${_t('game-herb.mount.innerHTML.4')}</button></div></div><div class="herb-overlay" data-pause hidden><div><strong>${_t('game-herb.mount.innerHTML.14')}</strong><p>${_t('game-herb.mount.innerHTML.15')}</p><button data-resume type="button">${_t('game-herb.mount.innerHTML.16')}</button></div></div><div class="herb-overlay" data-confirm hidden><div><strong>${_t('game-herb.mount.innerHTML.17')}</strong><p>${_t('game-herb.mount.innerHTML.18')}</p><button data-keep type="button">${_t('game-herb.mount.innerHTML.19')}</button> <button data-abandon type="button">${_t('game-herb.mount.innerHTML.20')}</button></div></div><div class="herb-overlay herb-result" data-result hidden><div class="herb-result-card"><div class="herb-result-portrait herb-portrait" aria-hidden="true"></div><strong data-result-title></strong><p data-result-message></p><p>${_t('game-herb.mount.innerHTML.21')} <b data-result-score></b> / 100</p><button data-done type="button">${_t('game-herb.mount.innerHTML.22')}</button></div></div></section>`;
 const stage=surface.querySelector('.herb-game'),q=sel=>stage.querySelector(sel),intro=q('[data-intro]'),play=q('[data-play]'),menus=q('[data-menu]'),log=q('[data-log]'),pause=q('[data-pause]'),confirm=q('[data-confirm]'),result=q('[data-result]');
 stage.style.setProperty('--herb-field','url("'+art('field.webp')+'")');
 stage.style.setProperty('--herb-intro-bg','url("'+art('intro-jianbi.webp')+'")');
 stage.style.setProperty('--herb-allies','url("'+art('allies.webp')+'")');
 stage.style.setProperty('--herb-enemies','url("'+art('enemies.webp')+'")');
 stage.style.setProperty('--herb-portraits','url("'+art('portraits.webp')+'")');
 api.backdrop(background||art('field.webp'));
 const sound=window.SideGameSfx?.create(SOUNDS)||{unlock(){},play(){},close(){},played:[]};
 const ring=id=>{sound.play(id);surface.dataset.sfxPlayed=JSON.stringify(sound.played);};
 for(const type of ['pointerdown','keydown'])api.panel.addEventListener(type,sound.unlock,{...opts,capture:true,passive:true});
 let heardEvent=0,heardHits=0,heardDown=0;
 function hearEvent(){
  const ev=s.event;if(!ev?.applied)return;
  if(ev.serial!==heardEvent){heardEvent=ev.serial;heardHits=0;}
  else if(ev.hits.length===heardHits)return;
  const fresh=ev.hits.slice(heardHits);heardHits=ev.hits.length;
  const down=s.units.filter(u=>u.hp===0).length;
  if(down>heardDown){heardDown=down;ring('down');return;}
  if(ev.kind==='guard'||ev.kind==='ward')ring('guard');
  else if(!fresh.length||fresh.every(h=>h.miss))ring('miss');
  else if(fresh[0].heal)ring('heal');
  else ring(['heavy','power','rush','volley'].includes(ev.kind)?'heavy':'hit');
 }
 const unitsUI=new Map();
 const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
 for(const u of s.units){
  const b=document.createElement('button');b.type='button';b.className='herb-unit';b.dataset.unit=u.id;
  b.innerHTML='<div class="herb-unit-stat"><b data-unit-name></b><span data-hp></span><span class="herb-hp" role="meter" aria-valuemin="0"><i></i></span></div><span class="herb-sprite" aria-hidden="true"></span><span class="herb-damage" data-damage hidden></span>';
  b.querySelector('[data-unit-name]').textContent=u.name;b.querySelector('.herb-sprite').style.setProperty('--col',u.i);
  b.onpointerenter=()=>{if(mode==='play'&&running&&validTarget(u)){selected=u.id;draw();}};b.onclick=()=>{if(mode==='play'&&running&&targetKind&&validTarget(u))selectTarget(u.id);};
  (u.side?q('[data-enemies]'):q('[data-allies]')).append(b);unitsUI.set(u.id,b);
 }
 function txt(sel,value){const el=q(sel);let v=String(value);if(el.textContent!==v)el.textContent=v;}
 function validTarget(u){const actor=g.by(s.actor);return Boolean(u&&targetKind&&s.phase==='plan'&&actor&&u.hp>0&&u.side===(g.targetType(actor,targetKind)==='ally'?0:1));}
 function focusPanel(){api.panel.focus({preventScroll:true});}
 function front(){return shown&&!document.hidden&&isBattleRunning()&&confirm.hidden&&pause.hidden&&mode!=='result';}
 function start(){if(running||!front())return;running=true;last=performance.now();raf=requestAnimationFrame(tick);draw();}
 function stop(){running=false;cancelAnimationFrame(raf);}
 function tick(now){
  if(!running)return;
  if(!front()){stop();if(mode==='play'&&shown){wait=true;pause.hidden=false;}return;}
  const dt=clamp((now-last)/1000,0,.08);last=now;
  if(mode==='intro'){chars=Math.min(lines[introLine].text.length,chars+dt*32);renderIntro();}
  if(mode==='play'){g.update(dt*speed);draw();if(s.phase==='done'){showResult();return;}}
  raf=requestAnimationFrame(tick);
 }
 function renderIntro(){const frame=introFrame(introLine,chars);txt('[data-intro-name]',frame.speaker);txt('[data-intro-text]',frame.text);}
 function advanceIntro(){if(mode!=='intro'||!running)return;if(chars<lines[introLine].text.length){chars=lines[introLine].text.length;renderIntro();return;}if(introLine<lines.length-1){introLine++;chars=0;renderIntro();return;}mode='play';intro.hidden=true;play.hidden=false;selected=null;menuCursor=0;draw();focusPanel();}
 function buildMenu(){
  const actor=g.by(s.actor),isPlan=s.phase==='plan';
  const key=[s.phase,s.actor,targetKind,tactics,actor?.stock,actor?.sp,s.orders.length].join('/');
  if(key===renderKey)return;renderKey=key;menus.replaceChildren();
  menus.hidden=!isPlan;log.hidden=isPlan;
  if(!isPlan){txt('[data-prompt]','');return;}
  if(targetKind){
   txt('[data-prompt]',_t('game-herb.mount.buildMenu.3',{extra:(g.targetType(actor,targetKind)==='ally'?_t('game-herb.mount.buildMenu.1'):_t('game-herb.mount.buildMenu.2'))}));
   const hint=document.createElement('span');hint.className='herb-target-hint';hint.textContent=_t('game-herb.buildMenu.textContent.1');menus.append(hint);
   const back=document.createElement('button');back.type='button';back.textContent=_t('game-herb.buildMenu.textContent.2');back.onclick=backTarget;menus.append(back);return;
  }
  txt('[data-prompt]',_t('game-herb.mount.buildMenu.4',{name:actor.name}));
  const entries=tactics?[...actor.skills.map(k=>[k,TACTICS[k].label]),['back',_t('game-herb.buildMenu.entries.1')]]:[['attack',_t('game-herb.buildMenu.entries.2')],['all',_t('game-herb.buildMenu.entries.3')],['skill',_t('game-herb.buildMenu.entries.4')],['guard',_t('game-herb.buildMenu.entries.5')],['med',actor.item],['retreat',_t('game-herb.buildMenu.entries.6')]];
  for(const [id,label] of entries){const b=document.createElement('button');b.type='button';b.dataset.command=id;b.innerHTML='<span></span><small></small>';b.firstChild.textContent=label;
   b.lastChild.textContent=TACTICS[id]?TACTICS[id].cost+' SP':id==='skill'?actor.sp+'/'+actor.maxSp+' SP':id==='med'?_t('game-herb.buildMenu.textContent.3',{stock:actor.stock}):id==='all'?_t('game-herb.buildMenu.textContent.4'):id==='guard'?_t('game-herb.buildMenu.textContent.5'):'';
   b.disabled=!['retreat','back'].includes(id)&&!g.available(actor,id);b.onclick=()=>chooseCommand(id);menus.append(b);}
 }
 function draw(){
  if(mode!=='play')return;
  hearEvent();
  txt('[data-round]',s.round);txt('[data-score]',s.score);q('[data-score-meter]').value=s.score;txt('[data-med]',s.a.filter(u=>u.hp>0).reduce((n,u)=>n+u.stock,0));
  const amplitude=reducedMotion.matches?4:clamp(Math.round(play.clientHeight*.028),6,14);
  const screenY=screenShakeOffset(s.event,speed,amplitude);
  play.style.transform=screenY?'translateY('+screenY+'px)':'';stage.dataset.screenShake=String(screenY!==0);
  stage.dataset.mass=String(s.event?.kind==='all');stage.dataset.phase=s.phase;stage.dataset.round=s.round;stage.dataset.actor=s.actor||'';stage.dataset.pose=s.event?(s.event.age<IMPACT?'action':'impact'):'idle';
  stage.dataset.misses=String(s.misses);stage.dataset.hp=s.units.map(u=>u.hp).join(',');stage.dataset.health=s.a.reduce((n,u)=>n+u.hp,0);
  const fieldWidth=q('.herb-field').clientWidth;
  for(const u of s.units){
   const el=unitsUI.get(u.id),spr=el.querySelector('.herb-sprite'),damage=el.querySelector('[data-damage]'),hp=el.querySelector('[data-hp]'),bar=el.querySelector('.herb-hp'),fill=bar.firstChild;
   const ev=s.event,age=ev?.age||0,isActor=ev?.actor===u.id,isHit=ev?.applied&&ev.hits.some(h=>h.id===u.id&&!h.heal&&!h.miss&&h.amount>0),isMagic=ev&&Boolean(TACTICS[ev.kind]);
   const mass=ev?.kind==='all',massHit=mass&&ev.hits.slice().reverse().find(h=>h.id===u.id&&!h.miss&&h.amount>0&&age-h.at<.32),massAttack=mass&&ev.pairs.find(h=>h.actor===u.id&&age>=h.at-.13&&age<h.at+.16);
   const pose=u.hp===0?2:mass?(massHit?2:massAttack?1:0):isActor&&age>=.56&&age<1.25?1:isHit&&age<IMPACT+.35?2:0;
   const shake=mass?(massHit?Math.round(Math.sin((age-massHit.at)*67)*4):0):isHit&&age<IMPACT+.31?Math.round(Math.sin((age-IMPACT)*67)*4*(1-(age-IMPACT)/.31)):0;
   const charge=mass&&ev.targets.includes(u.id)?(ev.returnAt!==null?Math.max(0,1-(age-ev.returnAt)/.45):ev.continued?1:Math.min(1,Math.floor(age/.08)/4))*fieldWidth*.075:0;
   spr.style.transform='translateX('+(shake+charge*(u.side?-1:1))+'px)';
   el.dataset.flash=String(mass?Boolean(massHit&&age-massHit.at<.13):isHit&&age<IMPACT+.13);el.dataset.magic=String(Boolean(ev?.applied&&ev.targets.includes(u.id)&&isMagic&&!ev.hits.some(h=>h.id===u.id&&h.miss)&&age<IMPACT+.4));
   spr.style.setProperty('--row',pose);el.dataset.pose=pose;el.dataset.dead=String(u.hp===0);el.dataset.current=String(s.actor===u.id);el.dataset.target=String(validTarget(u));el.dataset.selected=String(selected===u.id&&validTarget(u));
   el.dataset.planned=String(s.phase==='plan'&&s.orders.some(o=>o.actor===u.id));el.dataset.guard=String(u.guard);
   el.setAttribute('aria-label',u.name+' HP '+u.hp+'／'+u.max+(validTarget(u)?_t('game-herb.mount.draw.1'):''));
   el.disabled=!(running&&validTarget(u));hp.textContent=u.hp;bar.setAttribute('aria-valuemax',u.max);bar.setAttribute('aria-valuenow',u.hp);const meter=hpBar(u);bar.style.width=meter.track+'%';fill.style.width=meter.fill+'%';
   const hit=mass?ev.hits.slice().reverse().find(x=>x.id===u.id):s.event?.hits.find(x=>x.id===u.id);damage.hidden=!hit||!s.event.applied||(mass?age-hit.at>.55:s.event.age>IMPACT+.7);damage.textContent=hit?(hit.miss?'MISS':(hit.heal?'+':'−')+hit.amount):'';damage.dataset.heal=String(Boolean(hit?.heal));damage.dataset.miss=String(Boolean(hit?.miss));
  }
  const actor=g.by(s.actor)||s.a[0];q('[data-portrait]').style.setProperty('--col',actor.i);q('[data-portrait]').style.setProperty('--row',actor.side);
  txt('[data-actor-name]',actor.name);txt('[data-actor-sp]',!actor.side?'SP '+actor.sp+' / '+actor.maxSp:_t('game-herb.mount.draw.2'));
  play.dataset.actorSide=actor.side;
  const mp=q('[data-mass-portrait]');mp.hidden=s.event?.kind!=='all';mp.style.setProperty('--row',1);mp.style.setProperty('--col',s.e.find(u=>u.hp>0)?.i??0);
  const stopButton=q('[data-stop-mass]'),massEvent=s.event?.kind==='all'?s.event:null;
  stopButton.hidden=!massEvent;stopButton.disabled=!running||!massEvent||massEvent.stopRequested||massEvent.returnAt!==null;
  if(massEvent)txt('[data-stop-mass]',massEvent.stopRequested||massEvent.returnAt!==null?_t('game-herb.mount.draw.3'):_t('game-herb.mount.draw.4'));
  buildMenu();
  if(s.phase==='plan'&&!targetKind){const buttons=[...menus.querySelectorAll('button')];buttons.forEach((b,i)=>{b.dataset.cursor=String(i===menuCursor);});}
  if(s.phase!=='plan'&&s.event){const ev=s.event;const first=ev.intro.slice(0,Math.floor(ev.age*38));let t=first,remain=Math.max(0,Math.floor((ev.age-IMPACT-.15)*30));for(const line of ev.report){if(remain<=0)break;t+='\n'+line.slice(0,remain);remain-=line.length+4;}txt('[data-log]',ev.kind==='all'?(ev.stopRequested?_t('game-herb.mount.draw.5'):_t('game-herb.mount.draw.6')):t);}
  q('[data-undo]').disabled=!running||s.phase!=='plan'||(!targetKind&&!tactics&&!s.orders.length);
 }
 function chooseCommand(kind){
  if(!running||s.phase!=='plan')return;
  if(kind==='retreat'){showConfirm();return;}
  if(kind==='skill'||kind==='back'){tactics=kind==='skill';menuCursor=0;renderKey='';draw();focusPanel();return;}
  const actor=g.by(s.actor);if(!g.available(actor,kind))return;
  if(g.targetType(actor,kind)!=='none'&&kind!=='all'){targetKind=kind;selected=g.alive(g.targetType(actor,kind)==='ally'?0:1)[0]?.id;renderKey='';draw();focusPanel();return;}
  if(g.choose(kind)){ring('pick');targetKind=null;tactics=false;selected=null;menuCursor=0;renderKey='';draw();focusPanel();}
 }
 function selectTarget(id){if(!targetKind||!running||!validTarget(g.by(id)))return;if(g.choose(targetKind,id)){ring('pick');targetKind=null;tactics=false;selected=null;menuCursor=0;renderKey='';draw();focusPanel();}}
 function backTarget(){if(!targetKind)tactics=false;targetKind=null;selected=null;renderKey='';draw();focusPanel();}
 function showConfirm(){stop();confirm.hidden=false;q('[data-keep]').focus();}
 function showResult(){stop();ring(s.result==='win'?'win':'lose');mode='result';intro.hidden=true;play.hidden=false;result.hidden=false;finishType=s.result;txt('[data-result-title]',s.result==='win'?_t('game-herb.mount.showResult.1'):s.result==='lose'?_t('game-herb.mount.showResult.2'):_t('game-herb.mount.showResult.3'));txt('[data-result-message]',_t('game-herb.mount.showResult.4',{message:s.message,join:END_LINES[s.score<40?0:s.score<70?1:s.score<90?2:3].join('\n')}));txt('[data-result-score]',s.score);q('[data-done]').focus();}
 intro.addEventListener('click',advanceIntro,opts);renderIntro();
 q('[data-resume]').onclick=()=>{if(!isBattleRunning())return;wait=false;pause.hidden=true;start();focusPanel();};
 q('[data-undo]').onclick=()=>{if(targetKind||tactics){backTarget();return;}if(g.undo()){menuCursor=0;renderKey='';draw();focusPanel();}};
 q('[data-speed]').onclick=()=>{speed=speed===1?3:1;txt('[data-speed]',_t('game-herb.mount.onclick.1',{speed}));focusPanel();};
 q('[data-stop-mass]').onclick=()=>{if(running&&g.stopMass()){draw();focusPanel();}};
 q('[data-quit]').onclick=showConfirm;q('[data-intro-quit]').onclick=e=>{e.stopPropagation();showConfirm();};
 q('[data-keep]').onclick=()=>{confirm.hidden=true;start();focusPanel();};
 q('[data-abandon]').onclick=()=>{confirm.hidden=true;g.retreat();showResult();};
 q('[data-done]').onclick=()=>finishType==='retreat'?api.abandon():api.complete(reward(s.score,finishType==='win'));
 api.panel.addEventListener('keydown',ev=>{
  if(ev.repeat)return;const k=ev.key;
  if(k==='Escape'&&(!confirm.hidden||targetKind||tactics)){ev.preventDefault();ev.stopImmediatePropagation();if(!confirm.hidden)q('[data-keep]').click();else backTarget();return;}
  if(!running)return;
  if(mode==='intro'&&['Enter',' '].includes(k)&&!ev.target.closest('button')){ev.preventDefault();advanceIntro();return;}
  if(mode==='play'&&s.event?.kind==='all'&&['Enter',' '].includes(k)&&!ev.target.closest('button')){ev.preventDefault();q('[data-stop-mass]').click();return;}
  if(mode!=='play'||s.phase!=='plan')return;
  if(targetKind){
   const pool=g.alive(g.targetType(g.by(s.actor),targetKind)==='ally'?0:1);
   if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(k)){ev.preventDefault();const i=pool.findIndex(u=>u.id===selected);selected=pool[(i+pool.length+(['ArrowDown','ArrowRight'].includes(k)?1:-1))%pool.length].id;draw();return;}
   if(['Enter',' '].includes(k)&&!ev.target.closest('button')){ev.preventDefault();selectTarget(selected);return;}
  }else{
   if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(k)){ev.preventDefault();const bs=[...menus.querySelectorAll('button')];const step=bs.length<=2?1:2;const offset=k==='ArrowUp'?-step:k==='ArrowDown'?step:k==='ArrowLeft'?-1:1;let i=menuCursor;for(let j=0;j<bs.length;j++){i=(i+offset+bs.length)%bs.length;if(!bs[i]?.disabled){menuCursor=i;break;}}draw();focusPanel();return;}
   if(['Enter',' '].includes(k)&&!ev.target.closest('button')){ev.preventDefault();menus.querySelectorAll('button')[menuCursor]?.click();return;}
   if(k==='Backspace'){ev.preventDefault();q('[data-undo]').click();}
  }
 },{...opts,capture:true});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&running){stop();if(mode==='play'){wait=true;pause.hidden=false;}}else if(shown&&mode==='intro')start();},opts);
 Promise.all(['allies.webp','enemies.webp','portraits.webp','field.webp','intro-jianbi.webp'].map(n=>new Promise(resolve=>{const im=new Image();im.onload=()=>resolve(true);im.onerror=()=>resolve(false);im.src=art(n);}))).then(v=>{if(!ac.signal.aborted)stage.dataset.assets=String(v.every(Boolean));});
 return {resume(){shown=true;if(mode==='play'&&wait){pause.hidden=false;draw();}else start();},suspend(){shown=false;stop();if(mode==='play')wait=true;},interrupt(dismiss){stop();if(mode==='play')wait=true;dismiss();},destroy(){shown=false;stop();ac.abort();sound.close();}};
 }};
}
const api={createGame,entry,reward,screenShakeOffset,introFrame,hpBar};
if(typeof module==='object'&&module.exports)module.exports=api;else root.HerbEncounter=api;
})(typeof self!=='undefined'?self:globalThis);
