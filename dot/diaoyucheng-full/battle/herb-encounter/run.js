/* Original turn-based pixel-art encounter. No main campaign state is read or changed. */
(function(root){
'use strict';
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const ALLIES=[
 ['阿凜（夏凜）',94,25,4,8,'鼓舞'],
 ['長槍兵',112,29,8,6,'破陣'],
 ['弓手',82,27,3,9,'疾射'],
 ['護衛',100,22,8,5,'包紮'],
 ['刀兵',90,28,5,10,'突擊']
];
const ENEMIES=[
 ['巡哨',78,22,3,7,''],
 ['弓兵',76,24,2,8,''],
 ['斧兵',92,27,5,5,''],
 ['巡隊長',116,25,7,6,''],
 ['矛兵',88,23,4,9,'']
];
const TACTICS={power:{label:'破陣',cost:1,type:'enemy'},heal:{label:'包紮',cost:1,type:'ally'},ward:{label:'整隊防守',cost:1,type:'none'},rally:{label:'鼓舞全隊',cost:2,type:'none'}};
const IMPACT=0.94;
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
function createGame(random=Math.random){
 const make=(arr,side)=>arr.map((u,i)=>({id:(side?'e':'a')+i,side,i,name:u[0],max:u[1],hp:u[1],atk:u[2],armor:u[3],speed:u[4],skill:u[5],sp:2,guard:false}));
 const a=make(ALLIES,0),e=make(ENEMIES,1),units=[...a,...e],by=id=>units.find(u=>u.id===id);
 const s={units,a,e,phase:'plan',round:1,orders:[],queue:[],actor:a[0].id,med:3,event:null,message:'阿凜：先讓大家準備好。',history:[],score:0,result:null,serial:0};
 const alive=side=>units.filter(u=>u.side===side&&u.hp>0);
 function note(t){s.message=t;s.history.push(t);if(s.history.length>5)s.history.shift();}
 function score(){const n=e.filter(u=>u.hp===0).length,remain=a.reduce((v,u)=>v+u.hp,0)/a.reduce((v,u)=>v+u.max,0);return clamp(n*16+Math.round(remain*10)+(s.result==='win'?10:0),0,100);}
 function finish(r){s.result=r;s.phase='done';s.actor=null;s.event=null;s.score=score();note(r==='win'?'敵人撤退了，採藥小隊可以平安回城。':r==='retreat'?'夏凜帶隊暫時撤回城內。':'隊伍已無力繼續，先撤往安全處。');}
 const targetType=(u,kind)=>kind==='attack'?'enemy':kind==='med'?'ally':TACTICS[kind]?.type||'none';
 const available=(u,kind)=>Boolean(u&&u.hp>0&&(['attack','guard','all'].includes(kind)||(kind==='skill'&&u.sp>0)||(TACTICS[kind]&&u.sp>=TACTICS[kind].cost)||(kind==='med'&&s.med-s.orders.filter(o=>o.kind==='med').length>0)));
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
  s.event={serial:++s.serial,actor:s.actor,targets:priorTargets||[...left,...right].map(u=>u.id),kind:'all',age:0,applied:false,hits:[],pairs,intro:'雙方總攻擊！',report:[],continued,stopRequested:false,returnAt:null,duration:continued?1.78:2.38};
  note(s.event.intro);
 }
 function massImpact(ev){
  for(const hit of ev.pairs){
   if(hit.done||ev.age<hit.at)continue;hit.done=true;
   const actor=by(hit.actor),t=by(hit.target);
   // Already-committed attacks are simultaneous in intent: a fallen fighter still resolves its charge.
   if(!t||t.hp<=0)continue;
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
  if(!o){if(s.round>=12){finish('retreat');return;}s.round++;s.phase='plan';s.orders=[];s.event=null;s.actor=alive(0)[0].id;for(const u of units)u.guard=false;note('第 '+s.round+' 回合，請安排下一步。');return;}
  const actor=by(o.actor);let target=by(o.target);const kind=o.kind,heal=kind==='med'||kind==='heal',allheal=kind==='rally';
  if((heal||['attack','heavy','power'].includes(kind))&&(!target||target.hp<=0))target=alive(heal?actor.side:1-actor.side)[0];
  const targets=(allheal||kind==='ward')?alive(actor.side).map(u=>u.id):kind==='guard'?[actor.id]:[target?.id].filter(Boolean);
  const label=kind==='guard'?'防守':kind==='med'?'使用藥草':TACTICS[kind]?'施展計略：'+TACTICS[kind].label:kind==='heavy'?'蓄力突擊':'攻擊';
  const intro=actor.name+' '+label+'！';
  s.actor=actor.id;s.event={serial:++s.serial,actor:actor.id,targets,kind,age:0,applied:false,hits:[],intro,report:[],duration:2.05};
  note(intro);
 }
 function impact(ev){
  const actor=by(ev.actor),kind=ev.kind,heal=['med','heal','rally'].includes(kind),tactic=Boolean(TACTICS[kind]);
  if(tactic&&!actor.side)actor.sp-=TACTICS[kind].cost;if(kind==='med')s.med=Math.max(0,s.med-1);
  if(kind==='guard'||kind==='ward'){ev.report=[kind==='ward'?'計略成功！':'做好防禦準備。',kind==='ward'?'我方全隊本回合傷害減半。':'本回合傷害減半。'];note(ev.report.join(' '));return;}
  const failed=kind==='power'&&random()<.10;
  if(failed){ev.report=['計略失敗！','敵人避過了攻勢。'];note(ev.report.join(' '));return;}
  for(const id of ev.targets){const t=by(id);if(!t||t.hp<=0)continue;let amount;
   if(heal){amount=Math.min(t.max-t.hp,kind==='med'?32:kind==='rally'?19:39);t.hp+=amount;}
   else{amount=clamp(Math.round(actor.atk+(kind==='power'?21:kind==='heavy'?11:0)+(random()-.5)*10-t.armor*.45),5,62);if(t.guard)amount=Math.max(3,Math.round(amount*.5));amount=Math.min(t.hp,amount);t.hp-=amount;}
   ev.hits.push({id,amount,heal});}
  if(tactic)ev.report.push('計略成功！');
  if(kind==='rally')ev.report.push('全隊恢復 '+ev.hits.reduce((n,h)=>n+h.amount,0)+' HP。');
  else for(const h of ev.hits)ev.report.push(by(h.id).name+(h.heal?' 恢復 ':' 損失 ')+h.amount+' HP。'+(by(h.id).hp===0?' 倒下了！':''));
  if(!ev.report.length)ev.report.push('行動完成。');note(ev.report.join(' '));s.score=score();
 }
 function update(dt){if(s.phase!=='resolve'||!s.event)return;const ev=s.event;ev.age+=Math.max(0,dt);if(ev.kind==='all'){updateMass(ev);return;}if(ev.age>=IMPACT&&!ev.applied){ev.applied=true;impact(ev);ev.duration=Math.max(2.05,IMPACT+.28+ev.report.join('').length/27+.38);}if(ev.age>=ev.duration)nextEvent();}
 function retreat(){if(s.phase==='done')return;finish('retreat');}
 return {s,by,alive,targetType,available,choose,undo,update,retreat,stopMass};
}
const source=(typeof document!=='undefined'&&document.currentScript?.src)||'';
const art=name=>{const path=['allies.webp','enemies.webp'].includes(name)?name+'?v=herb3':name==='portraits.webp'?name+'?v=herb7':name;return source?new URL(path,source).href:path;};
function entry({delay=0,background,portrait,isBattleRunning=()=>true}={}){
 return {kind:'mini',title:'山徑遇敵',delay,notify:true,waitLabel:'採藥小隊準備中',mount(surface,api){
 const g=createGame(),s=g.s,ac=new AbortController(),opts={signal:ac.signal};
 const lines=['阿凜：城裡的藥草快用完了，趁山徑安靜，我們出去採一點吧。','士兵：小聲些！前面林子有幾個敵軍巡哨，似乎已發現我們。','阿凜：別慌，逐個照應。受傷就用藥，無法應付時我們先回城。'];
 let mode='intro',introLine=0,chars=0,shown=false,running=false,raf=0,last=0,wait=false,targetKind=null,menuCursor=0,selected=null,renderKey='',finishType='',tactics=false,speed=1;
 surface.innerHTML='<section class="herb-game" aria-label="山徑遇敵"><div class="herb-intro" data-intro><div class="herb-intro-pixel"></div><span class="herb-fiction">虛構情境・釣魚城 1259</span><div class="herb-intro-dialog"><strong data-intro-name>阿凜（夏凜）</strong><p data-intro-text></p><small>點畫面／Enter 繼續 ▷</small><button data-intro-quit type="button">放棄</button></div></div><div class="herb-play" data-play hidden><div class="herb-top"><strong>山徑遇敵</strong><span>回合 <b data-round>1</b></span><label>分數 <b data-score>0</b> / 100 <meter data-score-meter max="100" value="0"></meter></label><span>藥草 × <b data-med>3</b></span></div><div class="herb-field"><div class="herb-team herb-team-allies" data-allies></div><div class="herb-middle"></div><div class="herb-team herb-team-enemies" data-enemies></div></div><div class="herb-bottom"><div class="herb-active"><div data-portrait class="herb-portrait"></div><b data-actor-name>阿凜（夏凜）</b><small data-actor-sp></small></div><div class="herb-command"><div class="herb-command-head" data-prompt>給阿凜下令</div><div class="herb-menu" data-menu></div><div class="herb-log" data-log hidden aria-live="polite"></div><button type="button" data-stop-mass hidden>停止總攻擊</button></div><div class="herb-mass-portrait herb-portrait" data-mass-portrait hidden></div></div><div class="herb-footer"><span>點選指令／目標 · 方向鍵＋Enter · Esc 返回</span><button data-speed type="button">演出 1×</button><button data-undo type="button">上一步</button><button data-quit type="button">放棄</button></div></div><div class="herb-overlay" data-pause hidden><div><strong>遭遇戰暫停</strong><p>回合與已選指令已保留。</p><button data-resume type="button">繼續遭遇戰</button></div></div><div class="herb-overlay" data-confirm hidden><div><strong>確定撤退？</strong><p>將結束本輪，不影響原本戰役。</p><button data-keep type="button">繼續挑戰</button> <button data-abandon type="button">確認撤退</button></div></div><div class="herb-overlay herb-result" data-result hidden><div><strong data-result-title></strong><p data-result-message></p><p>小遊戲分數 <b data-result-score></b> / 100</p><button data-done type="button">結束</button></div></div></section>';
 const stage=surface.querySelector('.herb-game'),q=sel=>stage.querySelector(sel),intro=q('[data-intro]'),play=q('[data-play]'),menus=q('[data-menu]'),log=q('[data-log]'),pause=q('[data-pause]'),confirm=q('[data-confirm]'),result=q('[data-result]');
 stage.style.setProperty('--herb-field','url("'+art('field.webp')+'")');
 stage.style.setProperty('--herb-intro-bg','url("'+art('intro-jianbi.webp')+'")');
 stage.style.setProperty('--herb-allies','url("'+art('allies.webp')+'")');
 stage.style.setProperty('--herb-enemies','url("'+art('enemies.webp')+'")');
 stage.style.setProperty('--herb-portraits','url("'+art('portraits.webp')+'")');
 api.backdrop(background||art('field.webp'));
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
  if(mode==='intro'){chars=Math.min(lines[introLine].length,chars+dt*32);renderIntro();}
  if(mode==='play'){g.update(dt*speed);draw();if(s.phase==='done'){showResult();return;}}
  raf=requestAnimationFrame(tick);
 }
 function renderIntro(){txt('[data-intro-name]',introLine===1?'士兵':'阿凜（夏凜）');txt('[data-intro-text]',lines[introLine].slice(0,Math.floor(chars)).replace(/^.+?：/,''));}
 function advanceIntro(){if(mode!=='intro'||!running)return;if(chars<lines[introLine].length){chars=lines[introLine].length;renderIntro();return;}if(introLine<lines.length-1){introLine++;chars=0;renderIntro();return;}mode='play';intro.hidden=true;play.hidden=false;selected=null;menuCursor=0;draw();focusPanel();}
 function buildMenu(){
  const actor=g.by(s.actor),isPlan=s.phase==='plan';
  const key=[s.phase,s.actor,targetKind,tactics,s.med,actor?.sp,s.orders.length].join('/');
  if(key===renderKey)return;renderKey=key;menus.replaceChildren();
  menus.hidden=!isPlan;log.hidden=isPlan;
  if(!isPlan){txt('[data-prompt]','');return;}
  if(targetKind){
   txt('[data-prompt]',(g.targetType(actor,targetKind)==='ally'?'選擇我方目標':'選擇敵方目標')+'　（Esc 返回）');
   const hint=document.createElement('span');hint.className='herb-target-hint';hint.textContent='點選戰場上的目標，或以方向鍵切換、Enter 決定。';menus.append(hint);
   const back=document.createElement('button');back.type='button';back.textContent='返回指令';back.onclick=backTarget;menus.append(back);return;
  }
  txt('[data-prompt]',actor.name+'　選擇指令');
  const entries=tactics?[['power','破陣'],['heal','包紮'],['ward','整隊防守'],['rally','鼓舞全隊'],['back','返回']]:[['attack','攻擊'],['all','總攻擊'],['skill','計略'],['guard','固守'],['med','藥草'],['retreat','撤退']];
  for(const [id,label] of entries){const b=document.createElement('button');b.type='button';b.dataset.command=id;b.innerHTML='<span></span><small></small>';b.firstChild.textContent=label;
   b.lastChild.textContent=TACTICS[id]?TACTICS[id].cost+' SP':id==='skill'?actor.sp+'/2 SP':id==='med'?'剩 '+Math.max(0,s.med-s.orders.filter(o=>o.kind==='med').length):id==='all'?'持續交鋒':id==='guard'?'減輕傷害':'';
   b.disabled=!['retreat','back'].includes(id)&&!g.available(actor,id);b.onclick=()=>chooseCommand(id);menus.append(b);}
 }
 function draw(){
  if(mode!=='play')return;
  txt('[data-round]',s.round);txt('[data-score]',s.score);q('[data-score-meter]').value=s.score;txt('[data-med]',Math.max(0,s.med-s.orders.filter(o=>o.kind==='med'&&s.phase==='plan').length));
  const amplitude=reducedMotion.matches?4:clamp(Math.round(play.clientHeight*.028),6,14);
  const screenY=screenShakeOffset(s.event,speed,amplitude);
  play.style.transform=screenY?'translateY('+screenY+'px)':'';stage.dataset.screenShake=String(screenY!==0);
  stage.dataset.mass=String(s.event?.kind==='all');stage.dataset.phase=s.phase;stage.dataset.round=s.round;stage.dataset.actor=s.actor||'';stage.dataset.pose=s.event?(s.event.age<IMPACT?'action':'impact'):'idle';
  stage.dataset.hp=s.units.map(u=>u.hp).join(',');stage.dataset.health=s.a.reduce((n,u)=>n+u.hp,0);
  const fieldWidth=q('.herb-field').clientWidth;
  for(const u of s.units){
   const el=unitsUI.get(u.id),spr=el.querySelector('.herb-sprite'),damage=el.querySelector('[data-damage]'),hp=el.querySelector('[data-hp]'),bar=el.querySelector('.herb-hp'),fill=bar.firstChild;
   const ev=s.event,age=ev?.age||0,isActor=ev?.actor===u.id,isHit=ev?.applied&&ev.hits.some(h=>h.id===u.id&&!h.heal),isMagic=ev&&Boolean(TACTICS[ev.kind]);
   const mass=ev?.kind==='all',massHit=mass&&ev.hits.slice().reverse().find(h=>h.id===u.id&&age-h.at<.32),massAttack=mass&&ev.pairs.find(h=>h.actor===u.id&&age>=h.at-.13&&age<h.at+.16);
   const pose=u.hp===0?2:mass?(massHit?2:massAttack?1:0):isActor&&age>=.56&&age<1.25?1:isHit&&age<IMPACT+.35?2:0;
   const shake=mass?(massHit?Math.round(Math.sin((age-massHit.at)*67)*4):0):isHit&&age<IMPACT+.31?Math.round(Math.sin((age-IMPACT)*67)*4*(1-(age-IMPACT)/.31)):0;
   const charge=mass&&ev.targets.includes(u.id)?(ev.returnAt!==null?Math.max(0,1-(age-ev.returnAt)/.45):ev.continued?1:Math.min(1,Math.floor(age/.08)/4))*fieldWidth*.075:0;
   spr.style.transform='translateX('+(shake+charge*(u.side?-1:1))+'px)';
   el.dataset.flash=String(mass?Boolean(massHit&&age-massHit.at<.13):isHit&&age<IMPACT+.13);el.dataset.magic=String(Boolean(ev?.applied&&ev.targets.includes(u.id)&&isMagic&&age<IMPACT+.4));
   spr.style.setProperty('--row',pose);el.dataset.pose=pose;el.dataset.dead=String(u.hp===0);el.dataset.current=String(s.actor===u.id);el.dataset.target=String(validTarget(u));el.dataset.selected=String(selected===u.id&&validTarget(u));
   el.dataset.planned=String(s.phase==='plan'&&s.orders.some(o=>o.actor===u.id));el.dataset.guard=String(u.guard);
   el.setAttribute('aria-label',u.name+' HP '+u.hp+'／'+u.max+(validTarget(u)?'，可選擇':''));
   el.disabled=!(running&&validTarget(u));hp.textContent=u.hp;bar.setAttribute('aria-valuemax',u.max);bar.setAttribute('aria-valuenow',u.hp);fill.style.width=(u.hp/u.max*100)+'%';
   const hit=mass?ev.hits.slice().reverse().find(x=>x.id===u.id):s.event?.hits.find(x=>x.id===u.id);damage.hidden=!hit||!s.event.applied||(mass?age-hit.at>.55:s.event.age>IMPACT+.7);damage.textContent=hit?(hit.heal?'+':'−')+hit.amount:'';damage.dataset.heal=String(Boolean(hit?.heal));
  }
  const actor=g.by(s.actor)||s.a[0];q('[data-portrait]').style.setProperty('--col',actor.i);q('[data-portrait]').style.setProperty('--row',actor.side);
  txt('[data-actor-name]',actor.name);txt('[data-actor-sp]',!actor.side?'SP '+actor.sp+' / 2':'敵方行動');
  play.dataset.actorSide=actor.side;
  const mp=q('[data-mass-portrait]');mp.hidden=s.event?.kind!=='all';mp.style.setProperty('--row',1);mp.style.setProperty('--col',s.e.find(u=>u.hp>0)?.i??0);
  const stopButton=q('[data-stop-mass]'),massEvent=s.event?.kind==='all'?s.event:null;
  stopButton.hidden=!massEvent;stopButton.disabled=!running||!massEvent||massEvent.stopRequested||massEvent.returnAt!==null;
  if(massEvent)txt('[data-stop-mass]',massEvent.stopRequested||massEvent.returnAt!==null?'本輪結束後返回':'停止總攻擊');
  buildMenu();
  if(s.phase==='plan'&&!targetKind){const buttons=[...menus.querySelectorAll('button')];buttons.forEach((b,i)=>{b.dataset.cursor=String(i===menuCursor);});}
  if(s.phase!=='plan'&&s.event){const ev=s.event;const first=ev.intro.slice(0,Math.floor(ev.age*38));let t=first,remain=Math.max(0,Math.floor((ev.age-IMPACT-.15)*30));for(const line of ev.report){if(remain<=0)break;t+='\n'+line.slice(0,remain);remain-=line.length+4;}txt('[data-log]',ev.kind==='all'?(ev.stopRequested?'準備停止總攻擊…':'總攻擊進行中'):t);}
  q('[data-undo]').disabled=!running||s.phase!=='plan'||(!targetKind&&!tactics&&!s.orders.length);
 }
 function chooseCommand(kind){
  if(!running||s.phase!=='plan')return;
  if(kind==='retreat'){showConfirm();return;}
  if(kind==='skill'||kind==='back'){tactics=kind==='skill';menuCursor=0;renderKey='';draw();focusPanel();return;}
  const actor=g.by(s.actor);if(!g.available(actor,kind))return;
  if(g.targetType(actor,kind)!=='none'&&kind!=='all'){targetKind=kind;selected=g.alive(g.targetType(actor,kind)==='ally'?0:1)[0]?.id;renderKey='';draw();focusPanel();return;}
  if(g.choose(kind)){targetKind=null;tactics=false;selected=null;menuCursor=0;renderKey='';draw();focusPanel();}
 }
 function selectTarget(id){if(!targetKind||!running||!validTarget(g.by(id)))return;if(g.choose(targetKind,id)){targetKind=null;tactics=false;selected=null;menuCursor=0;renderKey='';draw();focusPanel();}}
 function backTarget(){if(!targetKind)tactics=false;targetKind=null;selected=null;renderKey='';draw();focusPanel();}
 function showConfirm(){stop();confirm.hidden=false;q('[data-keep]').focus();}
 function showResult(){stop();mode='result';intro.hidden=true;play.hidden=false;result.hidden=false;finishType=s.result;txt('[data-result-title]',s.result==='win'?'遭遇戰勝利！':s.result==='lose'?'小隊失利':'撤回釣魚城');txt('[data-result-message]',s.message);txt('[data-result-score]',s.score);q('[data-done]').focus();}
 intro.addEventListener('click',advanceIntro,opts);renderIntro();
 q('[data-resume]').onclick=()=>{if(!isBattleRunning())return;wait=false;pause.hidden=true;start();focusPanel();};
 q('[data-undo]').onclick=()=>{if(targetKind||tactics){backTarget();return;}if(g.undo()){menuCursor=0;renderKey='';draw();focusPanel();}};
 q('[data-speed]').onclick=()=>{speed=speed===1?3:1;txt('[data-speed]','演出 '+speed+'×');focusPanel();};
 q('[data-stop-mass]').onclick=()=>{if(running&&g.stopMass()){draw();focusPanel();}};
 q('[data-quit]').onclick=showConfirm;q('[data-intro-quit]').onclick=e=>{e.stopPropagation();showConfirm();};
 q('[data-keep]').onclick=()=>{confirm.hidden=true;start();focusPanel();};
 q('[data-abandon]').onclick=()=>{confirm.hidden=true;g.retreat();showResult();};
 q('[data-done]').onclick=()=>finishType==='retreat'?api.abandon():api.complete();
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
   if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(k)){ev.preventDefault();const offset=k==='ArrowUp'?-2:k==='ArrowDown'?2:k==='ArrowLeft'?-1:1;const bs=[...menus.querySelectorAll('button')];let i=menuCursor;for(let j=0;j<bs.length;j++){i=(i+offset+bs.length)%bs.length;if(!bs[i]?.disabled){menuCursor=i;break;}}draw();focusPanel();return;}
   if(['Enter',' '].includes(k)&&!ev.target.closest('button')){ev.preventDefault();menus.querySelectorAll('button')[menuCursor]?.click();return;}
   if(k==='Backspace'){ev.preventDefault();q('[data-undo]').click();}
  }
 },{...opts,capture:true});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&running){stop();if(mode==='play'){wait=true;pause.hidden=false;}}else if(shown&&mode==='intro')start();},opts);
 Promise.all(['allies.webp','enemies.webp','portraits.webp','field.webp','intro-jianbi.webp'].map(n=>new Promise(resolve=>{const im=new Image();im.onload=()=>resolve(true);im.onerror=()=>resolve(false);im.src=art(n);}))).then(v=>{if(!ac.signal.aborted)stage.dataset.assets=String(v.every(Boolean));});
 return {resume(){shown=true;if(mode==='play'&&wait){pause.hidden=false;draw();}else start();},suspend(){shown=false;stop();if(mode==='play')wait=true;},interrupt(dismiss){stop();if(mode==='play')wait=true;dismiss();},destroy(){shown=false;stop();ac.abort();}};
 }};
}
const api={createGame,entry,screenShakeOffset};
if(typeof module==='object'&&module.exports)module.exports=api;else root.HerbEncounter=api;
})(typeof self!=='undefined'?self:globalThis);
