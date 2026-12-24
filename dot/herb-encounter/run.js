/* Original turn-based pixel-art encounter. No main campaign state is read or changed. */
(function(root){
'use strict';
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const ALLIES=[
 ['阿凜（夏凜）',94,25,4,8,'鼓舞・回復全隊'],
 ['長槍兵',112,29,8,6,'破陣・強擊'],
 ['弓手',82,27,3,9,'疾射・強擊'],
 ['護衛',100,22,8,5,'包紮・回復一人']
];
const ENEMIES=[
 ['巡哨',78,23,3,7,''],
 ['弓兵',76,25,2,8,''],
 ['斧兵',92,29,5,5,''],
 ['巡隊長',116,26,7,6,'']
];
function createGame(random=Math.random){
 const make=(arr,side)=>arr.map((u,i)=>({id:(side?'e':'a')+i,side,i,name:u[0],max:u[1],hp:u[1],atk:u[2],armor:u[3],speed:u[4],skill:u[5],sp:2,guard:false}));
 const a=make(ALLIES,0),e=make(ENEMIES,1),units=[...a,...e],by=id=>units.find(u=>u.id===id);
 const s={units,a,e,phase:'plan',round:1,orders:[],queue:[],actor:a[0].id,med:3,event:null,message:'阿凜：先讓大家準備好。',history:[],score:0,result:null};
 const alive=side=>units.filter(u=>u.side===side&&u.hp>0);
 function note(t){s.message=t;s.history.push(t);if(s.history.length>5)s.history.shift();}
 function score(){const n=e.filter(u=>u.hp===0).length,remain=a.reduce((v,u)=>v+u.hp,0)/a.reduce((v,u)=>v+u.max,0);return clamp(n*20+Math.round(remain*10)+(s.result==='win'?10:0),0,100);}
 function finish(r){s.result=r;s.phase='done';s.actor=null;s.event=null;s.score=score();note(r==='win'?'敵人撤退了，採藥小隊可以平安回城。':r==='retreat'?'夏凜帶隊暫時撤回城內。':'隊伍已無力繼續，先撤往安全處。');}
 const targetType=(u,kind)=>kind==='attack'?'enemy':kind==='med'?'ally':kind==='skill'?(u.i===0?'none':u.i===3?'ally':'enemy'):'none';
 const available=(u,kind)=>Boolean(u&&u.hp>0&&(['attack','guard','all'].includes(kind)||(kind==='skill'&&u.sp>0)||(kind==='med'&&s.med-s.orders.filter(o=>o.kind==='med').length>0)));
 function nextPlan(){const next=a.find(u=>u.hp>0&&!s.orders.some(o=>o.actor===u.id));if(next){s.actor=next.id;return;}beginRound();}
 function choose(kind,target){
  if(s.phase!=='plan')return false;const u=by(s.actor);if(!available(u,kind))return false;
  if(kind==='all'){for(const p of a.filter(p=>p.hp>0&&!s.orders.some(o=>o.actor===p.id)))s.orders.push({actor:p.id,kind:'attack',target:alive(1)[0]?.id});beginRound();return true;}
  const type=targetType(u,kind), t=by(target);
  if(type!=='none'&&(!t||t.hp<=0||t.side!==(type==='ally'?0:1)))return false;
  s.orders.push({actor:u.id,kind,target:t?.id??null});nextPlan();return true;
 }
 function undo(){if(s.phase!=='plan'||!s.orders.length)return false;const prev=s.orders.pop();s.actor=prev.actor;return true;}
 function foeAction(u){const allies=alive(0);let target=allies[Math.floor(random()*allies.length)];if(u.i===1)target=allies.slice().sort((x,y)=>x.hp-y.hp)[0];let kind='attack';if(u.i===3&&s.round%3===0)kind='heavy';if(u.i===2&&s.round%2===0)kind='heavy';if(u.i===0&&s.round>=3&&s.round%3===0)kind='guard';return{actor:u.id,target:target?.id??null,kind};}
 function beginRound(){
  s.phase='resolve';s.event=null;s.actor=null;
  for(const u of units)u.guard=false;
  const foes=alive(1).map(foeAction);
  for(const o of [...s.orders,...foes])if(o.kind==='guard')by(o.actor).guard=true;
  s.queue=[...s.orders,...foes].sort((x,y)=>by(y.actor).speed-by(x.actor).speed||by(x.actor).side-by(y.actor).side);
  nextEvent();
 }
 function nextEvent(){
  if(!alive(1).length){finish('win');return;}if(!alive(0).length){finish('lose');return;}
  let o;while(s.queue.length){const p=s.queue.shift();if(by(p.actor).hp>0){o=p;break;}}
  if(!o){
   if(s.round>=12){finish('retreat');return;}
   s.round++;s.phase='plan';s.orders=[];s.event=null;s.actor=alive(0)[0].id;
   for(const u of units)u.guard=false;note('第 '+s.round+' 回合，請安排下一步。');return;
  }
  const actor=by(o.actor);let target=by(o.target);
  const heal=o.kind==='med'||(o.kind==='skill'&&actor.i===3&&actor.side===0);
  const allheal=o.kind==='skill'&&actor.i===0&&actor.side===0;
  if((heal||o.kind==='attack'||o.kind==='heavy'||(o.kind==='skill'&&!allheal))&&(!target||target.hp<=0))target=alive(heal?actor.side:1-actor.side)[0];
  const kind=o.kind, targets=allheal?alive(0).map(u=>u.id):kind==='guard'?[actor.id]:[target?.id].filter(Boolean);
  s.actor=actor.id;s.event={actor:actor.id,targets,kind,age:0,applied:false,hits:[]};
  const label=kind==='guard'?'舉盾防守':kind==='med'?'使用藥草':kind==='skill'?actor.skill.split('・')[0]:kind==='heavy'?'蓄力突擊':'攻擊';
  note(actor.name+'・'+label+(target&&kind!=='guard'&&!allheal?' → '+target.name:''));
 }
 function impact(ev){
  const actor=by(ev.actor);const heal=ev.kind==='med'||(ev.kind==='skill'&&actor.side===0&&(actor.i===0||actor.i===3));
  if(ev.kind==='guard'){note(actor.name+'做好了防禦準備。');ev.hits=[];return;}
  if(ev.kind==='skill')actor.sp--;if(ev.kind==='med')s.med=Math.max(0,s.med-1);
  for(const id of ev.targets){const t=by(id);if(!t||t.hp<=0)continue;
   let amount;
   if(heal){amount=Math.min(t.max-t.hp,ev.kind==='med'?32:actor.i===0?17:39);t.hp+=amount;}
   else {amount=clamp(Math.round(actor.atk+(ev.kind==='skill'?15:ev.kind==='heavy'?10:0)+(random()-.5)*10-t.armor*.45),5,60);if(t.guard)amount=Math.max(3,Math.round(amount*.5));amount=Math.min(t.hp,amount);t.hp-=amount;}
   ev.hits.push({id,amount,heal});}
  const summary=ev.hits.map(h=>by(h.id).name+(h.heal?' 回復 ':' 受傷 ')+h.amount+(by(h.id).hp===0?'・倒下':''));
  note(summary.join('　')||'行動完成。');s.score=score();
 }
 function update(dt){if(s.phase!=='resolve'||!s.event)return;const ev=s.event;ev.age+=Math.max(0,dt);if(ev.age>=.34&&!ev.applied){ev.applied=true;impact(ev);}if(ev.age>=.83)nextEvent();}
 function retreat(){if(s.phase==='done')return;finish('retreat');}
 return {s,by,alive,targetType,available,choose,undo,update,retreat};
}
const source=(typeof document!=='undefined'&&document.currentScript?.src)||'';
const art=name=>source?new URL(name,source).href:name;
function entry({delay=0,background,portrait,isBattleRunning=()=>true}={}){
 return {kind:'mini',title:'山徑遇敵',delay,notify:true,waitLabel:'採藥小隊準備中',mount(surface,api){
 const g=createGame(),s=g.s,ac=new AbortController(),opts={signal:ac.signal};
 const lines=['阿凜：城裡的藥草快用完了，趁山徑安靜，我們出去採一點吧。','士兵：小聲些！前面林子有幾個敵軍巡哨，似乎已發現我們。','阿凜：別慌，逐個照應。受傷就用藥，無法應付時我們先回城。'];
 let mode='intro',introLine=0,chars=0,shown=false,running=false,raf=0,last=0,wait=false,targetKind=null,menuCursor=0,selected=null,renderKey='',finishType='';
 surface.innerHTML='<section class="herb-game" aria-label="山徑遇敵"><div class="herb-intro" data-intro><div class="herb-intro-pixel"></div><span class="herb-fiction">虛構情境・釣魚城 1259</span><div class="herb-intro-dialog"><strong data-intro-name>阿凜（夏凜）</strong><p data-intro-text></p><small>點畫面／Enter 繼續 ▷</small><button data-intro-quit type="button">放棄</button></div></div><div class="herb-play" data-play hidden><div class="herb-top"><strong>山徑遇敵</strong><span>第 <b data-round>1</b> 回合</span><label>分數 <b data-score>0</b> / 100 <meter data-score-meter max="100" value="0"></meter></label><span>藥草 × <b data-med>3</b></span></div><div class="herb-field"><div class="herb-team herb-team-allies" data-allies></div><div class="herb-middle"><span data-middle>兩隊對峙</span><div data-flight class="herb-flight" hidden></div></div><div class="herb-team herb-team-enemies" data-enemies></div></div><div class="herb-bottom"><div class="herb-active"><div data-portrait class="herb-portrait"></div><b data-actor-name>阿凜（夏凜）</b><small data-actor-sp></small></div><div class="herb-command"><div class="herb-command-head" data-prompt>給阿凜下令</div><div class="herb-menu" data-menu></div><div class="herb-log" data-log hidden aria-live="polite"></div></div></div><div class="herb-footer"><span>點選指令／目標 · 方向鍵＋Enter · Esc 返回</span><button data-undo type="button">上一步</button><button data-quit type="button">放棄</button></div></div><div class="herb-overlay" data-pause hidden><div><strong>遭遇戰暫停</strong><p>回合與已選指令已保留。</p><button data-resume type="button">繼續遭遇戰</button></div></div><div class="herb-overlay" data-confirm hidden><div><strong>確定撤退？</strong><p>將結束本輪，不影響原本戰役。</p><button data-keep type="button">繼續挑戰</button> <button data-abandon type="button">確認撤退</button></div></div><div class="herb-overlay herb-result" data-result hidden><div><strong data-result-title></strong><p data-result-message></p><p>小遊戲分數 <b data-result-score></b> / 100</p><button data-done type="button">結束</button></div></div></section>';
 const stage=surface.querySelector('.herb-game'),q=sel=>stage.querySelector(sel),intro=q('[data-intro]'),play=q('[data-play]'),menus=q('[data-menu]'),log=q('[data-log]'),pause=q('[data-pause]'),confirm=q('[data-confirm]'),result=q('[data-result]');
 stage.style.setProperty('--herb-field','url("'+art('field.webp')+'")');
 stage.style.setProperty('--herb-allies','url("'+art('allies.webp')+'")');
 stage.style.setProperty('--herb-enemies','url("'+art('enemies.webp')+'")');
 stage.style.setProperty('--herb-portraits','url("'+art('portraits.webp')+'")');
 api.backdrop(background||art('field.webp'));
 const unitsUI=new Map();
 for(const u of s.units){
  const b=document.createElement('button');b.type='button';b.className='herb-unit';b.dataset.unit=u.id;
  b.innerHTML='<div class="herb-unit-stat"><b data-unit-name></b><span data-hp></span><span class="herb-hp" role="meter" aria-valuemin="0"><i></i></span></div><span class="herb-sprite" aria-hidden="true"></span><span class="herb-damage" data-damage hidden></span>';
  b.querySelector('[data-unit-name]').textContent=u.name;b.querySelector('.herb-sprite').style.setProperty('--col',u.i);
  b.onclick=()=>{if(mode==='play'&&running&&targetKind&&validTarget(u))selectTarget(u.id);};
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
  if(mode==='play'){g.update(dt);draw();if(s.phase==='done'){showResult();return;}}
  raf=requestAnimationFrame(tick);
 }
 function renderIntro(){txt('[data-intro-name]',introLine===1?'士兵':'阿凜（夏凜）');txt('[data-intro-text]',lines[introLine].slice(0,Math.floor(chars)).replace(/^.+?：/,''));}
 function advanceIntro(){if(mode!=='intro'||!running)return;if(chars<lines[introLine].length){chars=lines[introLine].length;renderIntro();return;}if(introLine<lines.length-1){introLine++;chars=0;renderIntro();return;}mode='play';intro.hidden=true;play.hidden=false;selected=null;menuCursor=0;draw();focusPanel();}
 function buildMenu(){
  const actor=g.by(s.actor),isPlan=s.phase==='plan';
  const key=[s.phase,s.actor,targetKind,s.med,actor?.sp,s.orders.length].join('/');
  if(key===renderKey)return;renderKey=key;menus.replaceChildren();
  menus.hidden=!isPlan;log.hidden=isPlan;
  if(!isPlan){txt('[data-prompt]','行動結算');return;}
  if(targetKind){
   txt('[data-prompt]',(g.targetType(actor,targetKind)==='ally'?'選擇我方目標':'選擇敵方目標')+'　（Esc 返回）');
   const hint=document.createElement('span');hint.className='herb-target-hint';hint.textContent='點選戰場上的目標，或以方向鍵切換、Enter 決定。';menus.append(hint);
   const back=document.createElement('button');back.type='button';back.textContent='返回指令';back.onclick=backTarget;menus.append(back);return;
  }
  txt('[data-prompt]',actor.name+'　選擇指令');
  const entries=[['attack','攻擊'],['all','總攻擊'],['skill','戰技'],['guard','固守'],['med','藥草'],['retreat','撤退']];
  for(const [id,label] of entries){const b=document.createElement('button');b.type='button';b.dataset.command=id;b.innerHTML='<span></span><small></small>';b.firstChild.textContent=label;
   b.lastChild.textContent=id==='skill'?actor.skill+' '+actor.sp+'/2':id==='med'?'剩 '+Math.max(0,s.med-s.orders.filter(o=>o.kind==='med').length):id==='all'?'剩餘隊員總攻':id==='guard'?'減輕傷害':'';
   b.disabled=id!=='retreat'&&!g.available(actor,id);b.onclick=()=>chooseCommand(id);menus.append(b);}
 }
 function draw(){
  if(mode!=='play')return;
  txt('[data-round]',s.round);txt('[data-score]',s.score);q('[data-score-meter]').value=s.score;txt('[data-med]',Math.max(0,s.med-s.orders.filter(o=>o.kind==='med'&&s.phase==='plan').length));
  stage.dataset.phase=s.phase;stage.dataset.round=s.round;stage.dataset.actor=s.actor||'';stage.dataset.pose=s.event?(s.event.age<.34?'action':'impact'):'idle';
  stage.dataset.hp=s.units.map(u=>u.hp).join(',');stage.dataset.health=s.a.reduce((n,u)=>n+u.hp,0);
  for(const u of s.units){
   const el=unitsUI.get(u.id),spr=el.querySelector('.herb-sprite'),damage=el.querySelector('[data-damage]'),hp=el.querySelector('[data-hp]'),bar=el.querySelector('.herb-hp'),fill=bar.firstChild;
   const pose=u.hp===0?2:s.event?.actor===u.id&&s.event.age<.34?1:s.event?.applied&&s.event.targets.includes(u.id)?2:0;
   spr.style.setProperty('--row',pose);el.dataset.pose=pose;el.dataset.dead=String(u.hp===0);el.dataset.current=String(s.actor===u.id);el.dataset.target=String(validTarget(u));el.dataset.selected=String(selected===u.id&&validTarget(u));
   el.dataset.planned=String(s.phase==='plan'&&s.orders.some(o=>o.actor===u.id));el.dataset.guard=String(u.guard);
   el.setAttribute('aria-label',u.name+' 體力 '+u.hp+'／'+u.max+(validTarget(u)?'，可選擇':''));
   el.disabled=!(running&&validTarget(u));hp.textContent=u.hp;bar.setAttribute('aria-valuemax',u.max);bar.setAttribute('aria-valuenow',u.hp);fill.style.width=(u.hp/u.max*100)+'%';
   const hit=s.event?.hits.find(x=>x.id===u.id);damage.hidden=!hit||!s.event.applied;damage.textContent=hit?(hit.heal?'+':'−')+hit.amount:'';damage.dataset.heal=String(Boolean(hit?.heal));
  }
  const actor=g.by(s.actor)||s.a[0];q('[data-portrait]').style.setProperty('--col',actor.i);q('[data-portrait]').style.setProperty('--row',actor.side);
  txt('[data-actor-name]',actor.name);txt('[data-actor-sp]',!actor.side?'戰技 '+actor.sp+' / 2':'敵方行動');
  txt('[data-middle]',s.phase==='plan'?'兩隊對峙':s.event?.kind==='guard'?'防守':s.event?.age<.34?'出招':'結算');
  const flight=q('[data-flight]'),attack=s.event&&['attack','heavy','skill'].includes(s.event.kind);
  flight.hidden=!attack||s.event.applied||actor.i===0&&s.event.kind==='skill';if(attack){flight.style.setProperty('--travel',(clamp(s.event.age/.34,0,1)*70)+'%');flight.dataset.side=actor.side;}
  buildMenu();
  if(s.phase==='plan'&&!targetKind){const buttons=[...menus.querySelectorAll('button')];buttons.forEach((b,i)=>{b.dataset.cursor=String(i===menuCursor);});}
  if(s.phase!=='plan')txt('[data-log]',s.message);
  q('[data-undo]').disabled=!running||s.phase!=='plan'||(!targetKind&&!s.orders.length);
 }
 function chooseCommand(kind){
  if(!running||s.phase!=='plan')return;
  if(kind==='retreat'){showConfirm();return;}
  const actor=g.by(s.actor);if(!g.available(actor,kind))return;
  if(g.targetType(actor,kind)!=='none'&&kind!=='all'){targetKind=kind;selected=g.alive(g.targetType(actor,kind)==='ally'?0:1)[0]?.id;renderKey='';draw();focusPanel();return;}
  if(g.choose(kind)){targetKind=null;selected=null;menuCursor=0;renderKey='';draw();focusPanel();}
 }
 function selectTarget(id){if(!targetKind||!running||!validTarget(g.by(id)))return;if(g.choose(targetKind,id)){targetKind=null;selected=null;menuCursor=0;renderKey='';draw();focusPanel();}}
 function backTarget(){targetKind=null;selected=null;renderKey='';draw();focusPanel();}
 function showConfirm(){stop();confirm.hidden=false;q('[data-keep]').focus();}
 function showResult(){stop();mode='result';intro.hidden=true;play.hidden=false;result.hidden=false;finishType=s.result;txt('[data-result-title]',s.result==='win'?'遭遇戰勝利！':s.result==='lose'?'小隊失利':'撤回釣魚城');txt('[data-result-message]',s.message);txt('[data-result-score]',s.score);q('[data-done]').focus();}
 intro.addEventListener('click',advanceIntro,opts);renderIntro();
 q('[data-resume]').onclick=()=>{if(!isBattleRunning())return;wait=false;pause.hidden=true;start();focusPanel();};
 q('[data-undo]').onclick=()=>{if(targetKind){backTarget();return;}if(g.undo()){menuCursor=0;renderKey='';draw();focusPanel();}};
 q('[data-quit]').onclick=showConfirm;q('[data-intro-quit]').onclick=e=>{e.stopPropagation();showConfirm();};
 q('[data-keep]').onclick=()=>{confirm.hidden=true;start();focusPanel();};
 q('[data-abandon]').onclick=()=>{confirm.hidden=true;g.retreat();showResult();};
 q('[data-done]').onclick=()=>finishType==='retreat'?api.abandon():api.complete();
 api.panel.addEventListener('keydown',ev=>{
  if(ev.repeat)return;const k=ev.key;
  if(k==='Escape'&&(!confirm.hidden||targetKind)){ev.preventDefault();ev.stopImmediatePropagation();if(!confirm.hidden)q('[data-keep]').click();else backTarget();return;}
  if(!running)return;
  if(mode==='intro'&&['Enter',' '].includes(k)&&!ev.target.closest('button')){ev.preventDefault();advanceIntro();return;}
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
 Promise.all(['allies.webp','enemies.webp','portraits.webp','field.webp'].map(n=>new Promise(resolve=>{const im=new Image();im.onload=()=>resolve(true);im.onerror=()=>resolve(false);im.src=art(n);}))).then(v=>{if(!ac.signal.aborted)stage.dataset.assets=String(v.every(Boolean));});
 return {resume(){shown=true;if(mode==='play'&&wait){pause.hidden=false;draw();}else start();},suspend(){shown=false;stop();if(mode==='play')wait=true;},interrupt(dismiss){stop();if(mode==='play')wait=true;dismiss();},destroy(){shown=false;stop();ac.abort();}};
 }};
}
const api={createGame,entry};
if(typeof module==='object'&&module.exports)module.exports=api;else root.HerbEncounter=api;
})(typeof self!=='undefined'?self:globalThis);
