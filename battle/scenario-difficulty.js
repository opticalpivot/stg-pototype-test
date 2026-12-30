// Scenario difficulty policy: pure decisions receive public geography & delivered HQ snapshots only.
// This file is loaded after the existing engine; classic standalone battles stay unchanged.
(function(root){
'use strict';
const LEVELS=Object.freeze({
 easy:Object.freeze({reaction:75,report:140,courier:1.25,stale:210,opening:55,stagger:155,replan:Infinity}),
 normal:Object.freeze({reaction:30,report:90,courier:1,stale:240,opening:35,stagger:28,replan:150}),
 hard:Object.freeze({reaction:6,report:55,courier:.75,stale:180,opening:12,stagger:6,replan:65})
});
const KEY='stg-battle-difficulty',valid=v=>Object.hasOwn(LEVELS,v)?v:'normal';
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const sign=(i)=>i%2===0?1:-1;
function point(map,o){return{x:(o.x+.5)*900/map.cols,y:(o.y+.5)*620/map.rows}}
function fromId(map,id){const o=map.objects.find(o=>o.id===id);return o?point(map,o):null}
function publicMap(map){const {cols,rows,terrain,objects,scenario}=map;return {cols,rows,terrain,objects,scenario:{victory:scenario.victory,defeat:scenario.defeat,timeLimit:scenario.timeLimit}}}
function contactsAt(intel,time,level){
 const max=LEVELS[valid(level)].stale;
 return intel.filter(c=>!c.scout&&c.n>0&&!c.routing&&!c.escaped&&c.at>0&&c.at<=time&&time-c.at<=max);
}
function targets(m){
 const base=m.objects.find(o=>o.type==='base0'),home=m.objects.find(o=>o.type==='base1');
 const by=(id)=>fromId(m,id);
 const capture=m.scenario.victory.filter(r=>r.side===0&&r.type==='capture').map(r=>by(r.target)).filter(Boolean);
 const protect=m.scenario.victory.filter(r=>r.side===0&&r.type==='protect').map(r=>by(r.target)).filter(Boolean);
 const attack=m.scenario.defeat.filter(r=>r.side===1&&r.type==='capture').map(r=>by(r.target)).filter(Boolean);
 const distinct=xs=>xs.filter((p,i)=>xs.findIndex(q=>distance(p,q)<1)===i);
 const primary=capture[0]||protect[0]||attack[0]||point(m,base);
 return {primary,alternates:distinct([...capture,...protect,...attack,point(m,base)]).filter(p=>distance(p,primary)>55),home:point(m,home),base:point(m,base),defensive:capture.length===0};
}
function passable(m,p){const x=Math.floor(p.x*m.cols/900),y=Math.floor(p.y*m.rows/620);return y>=0&&y<m.rows&&x>=0&&x<m.cols&&m.terrain[y][x]!=='~'}
function nearestGround(map,p,preferCover=false){
 let result=null,best=Infinity;
 const gx=Math.floor(p.x*map.cols/900),gy=Math.floor(p.y*map.rows/620);
 if(!preferCover&&passable(map,p))return{x:p.x,y:p.y};
 for(let y=Math.max(0,gy-3);y<=Math.min(map.rows-1,gy+3);y++)for(let x=Math.max(0,gx-3);x<=Math.min(map.cols-1,gx+3);x++){
  const ch=map.terrain[y][x];if(ch==='~')continue;
  const q=point(map,{x,y}),d=distance(q,p)-(preferCover&&['f','v','^'].includes(ch)?14:0);
  if(d<best){best=d;result=q}
 }
 return result;
}
function flankPoint(m,target,home,offset,forward=0,cover=false){
 const dx=target.x-home.x,dy=target.y-home.y,len=Math.hypot(dx,dy)||1;
 return nearestGround(m,{x:target.x-dy/len*offset+dx/len*forward,y:target.y+dx/len*offset+dy/len*forward},cover)||target;
}
function opening(ctx,idx){
 const p=LEVELS[valid(ctx.level)];
 // Arrival waves intentionally spread novice opposition, with a cap so short campaigns still have combat.
 const limit=ctx.map.scenario.timeLimit,o=targets(ctx.map);
 if(ctx.level==='easy'){
  if(o.defensive){
   const order=(ctx.own||[]).filter(u=>!u.scout).sort((a,b)=>distance(a,o.primary)-distance(b,o.primary)||a.id.localeCompare(b.id));
   const rank=Math.max(0,order.findIndex(u=>u.id===ctx.known.id));
   // Stagger expected arrivals rather than dispatches so distant formations don't accidentally converge.
   return Math.max(0,Math.min(limit*.32,limit*.26+rank*280-distance(ctx.known,o.primary)/.7));
  }
  return Math.min(limit*.15+idx*145,limit*.42);
 }
 if(ctx.level==='normal'&&ctx.personality==='steady'&&!o.defensive)return Math.min(limit*.10+idx*55,limit*.17);
 return Math.min(p.opening+idx*p.stagger,limit*.13);
}
function decide(ctx){
 const {map,known,time,personality='steady'}=ctx,level=valid(ctx.level),p=LEVELS[level],o=targets(map);
 const enemy=contactsAt(ctx.intel||[],time,level);
 const own=(ctx.own||[]).filter(a=>!a.scout&&a.n>0&&!a.routing&&!a.escaped);
 const idx=Math.max(0,Number(known.id.slice(known.scout?2:1))-(known.scout?0:1));
 const nearest=[...enemy].sort((a,b)=>distance(known,a)-distance(known,b))[0];
 const campThreat=enemy.filter(c=>distance(c,o.home)<185).sort((a,b)=>distance(o.home,a)-distance(o.home,b))[0];
 const nearObjective=enemy.filter(c=>distance(c,o.primary)<210).sort((a,b)=>distance(o.primary,a)-distance(o.primary,b))[0];
 const go=(g,task='move')=>g?{goal:nearestGround(map,g)||o.primary,task}:null;
 if(known.scout){
  if(time<Math.min(25+idx*12,p.opening))return null;
  const spots=[o.primary,...o.alternates,...map.objects.filter(a=>a.type==='place').map(a=>point(map,a))];
  if(level==='hard'){
   const focus=idx===0?(nearObjective||o.primary):idx===1?(campThreat||o.alternates[0]||o.primary):(o.alternates[1]||flankPoint(map,o.primary,o.home,75));
   return go(focus,'observe');
  }
  return go(spots[(idx+Math.max(0,known.scoutTrips||0))%spots.length]||o.primary,'observe');
 }
 if(known.engaged&&!known.withdrawing&&known.morale<(level==='hard'?42:level==='normal'?30:18))return go(o.home,'disengage');
 if(time<opening(ctx,idx)&&!campThreat)return null;
 if(level==='easy'){
  // Individual units act in staggered waves and pursue reported contacts rather than coordinating.
  // Inexperienced attackers commit separately, and do not actively defend the exact control circle.
  // Their destination is a public approach unless a delivered report identifies a nearby opponent.
  if(!o.defensive && !nearest)return go(flankPoint(map,o.primary,o.home,sign(idx)*48,20,false));
  return go(nearest||o.primary);
 }
 if(level==='normal'){
  if(campThreat&&personality!=='rush'&&idx===own.length-1)return go(campThreat);
  if(personality==='rush')return go(nearest||o.primary);
  if((personality==='grab'||personality==='steady'&&o.defensive)&&idx%3===2&&o.alternates.length)return go(o.alternates[idx%o.alternates.length]);
  if(personality==='cautious'&&!nearObjective&&time<opening(ctx,idx)+95&&!known.arrival)
   return go(flankPoint(map,o.primary,o.home,sign(idx)*42,-70,true));
  return go(nearObjective||o.primary);
 }
 // Hard: clear roles. Reevaluate only from recently received contacts and own snapshots.
 // A static reserve prevents every unit chasing one reported contact; a support role moves
 // to a nearby reported engagement, and one unit can pressure a separate published objective.
 const role=idx%4,alt=o.alternates[(personality==='grab'?idx+1:idx)%Math.max(1,o.alternates.length)]||o.base;
 const endangered=own.filter(a=>a.engaged&&!a.routing).sort((a,b)=>a.morale-b.morale)[0];
 const support=enemy.filter(e=>endangered&&distance(e,endangered)<100).sort((a,b)=>distance(a,endangered)-distance(b,endangered))[0];
 if(o.defensive&&idx>=2&&o.alternates.length){
  // A second group approaches the alternative public objective instead of feeding the defended point.
  // Waypoint choice is not derived from invisible units; the next order waits for the arrival report.
  if(!known.arrival&&time<Math.max(400,map.scenario.timeLimit*.35))
   return go(flankPoint(map,o.primary,o.home,sign(idx)*105,25,true));
  return go(alt);
 }
 if(campThreat&&role>=2)return go(flankPoint(map,campThreat,o.home,sign(idx)*32,0,true));
 if(role===0)return go(o.primary,o.defensive?'move':'hold');
 if(role===1)return go(flankPoint(map,nearObjective||o.primary,o.home,sign(personality==='rush'?idx+1:idx)*46,0,true));
 if(role===2){
  if(support)return go(flankPoint(map,support,o.home,sign(idx)*36,0,true));
  if(o.alternates.length&&personality!=='cautious')return go(alt);
  return go(flankPoint(map,o.primary,o.home,sign(idx)*49,-28,true),o.defensive?'move':'hold');
 }
 if(support)return go(support);
 if(o.defensive)return go(flankPoint(map,o.primary,o.home,sign(idx)*55,8,true));
 return go(o.alternates.length?alt:flankPoint(map,o.primary,o.home,75,-35,true),o.alternates.length?'move':'hold');
}
const API={LEVELS,KEY,valid,publicMap,contactsAt,targets,opening,decide,nearestGround};
if(typeof module!=='undefined'&&module.exports){module.exports=API;return}
root.ScenarioDifficulty=API;
if(typeof DispatchBattle==='undefined')return;
const original={ai,init,observe,sendReport,issue,enemyReactionDelay,troopMoveFactor};
const preferred=()=>{try{return valid(localStorage.getItem(KEY))}catch{return 'normal'}};
const active=()=>!!activeScenario&&game&&!!game.battleDifficulty;
const current=()=>valid(game?.battleDifficulty);
const conf=()=>LEVELS[current()];
function explicitProfile(){
 try{return ['steady','rush','cautious','grab','hold'].includes(new URLSearchParams(window.parent.location.search).get('enemy'))||['steady','rush','cautious','grab','hold'].includes(new URLSearchParams(location.search).get('enemy'))}catch{return false}
}
const configured=()=>valid(campaignFieldOptions?.battleDifficulty||preferred());
const t=k=>I18N.t('field.difficulty.'+k);
const oldControl=document.getElementById('enemy-reaction')?.parentElement;
const row=document.createElement('div');row.id='scenario-difficulty-row';row.hidden=true;
const heading=document.createElement('h3');heading.textContent=t('label');
const select=document.createElement('select');select.id='scenario-difficulty';select.setAttribute('aria-label',t('label'));
for(const v of Object.keys(LEVELS)){const opt=document.createElement('option');opt.value=v;opt.textContent=t(v);select.append(opt)}
const hint=document.createElement('small');hint.textContent=t('hint');row.append(heading,select,hint);oldControl?.before(row);
function display(){
 const legacy=!activeScenario||explicitProfile();
 row.hidden=legacy;if(oldControl)oldControl.hidden=!legacy;
 select.value=preferred();
 hint.textContent=active()&&current()!==preferred()?t('next'):t('hint');
}
function selectLevel(value,persist=true){
 const tier=valid(value);
 if(persist)try{localStorage.setItem(KEY,tier)}catch{}
 // Changes before any battle time/order take effect now; otherwise wait for the next chapter.
 if(activeScenario)campaignFieldOptions.battleDifficulty=tier;
 if(activeScenario&&game.time===0&&!game.orders.length&&!game.dispatches.length){
  game.battleDifficulty=tier;
  game.enemyAI={};display();
 }
 return tier;
}
select.onchange=()=>{const v=select.value;selectLevel(v);display()};
init=function(){const r=original.init();if(activeScenario){game.battleDifficulty=configured();game.enemyAI={};}hint.textContent=t('hint');display();return r};
enemyReactionDelay=function(){return active()&&!explicitProfile()?conf().reaction:original.enemyReactionDelay()};
sendReport=function(u,contacts){const r=original.sendReport(u,contacts);if(active()&&!explicitProfile()&&u.side===1){
 const report=game.reports.at(-1);if(report?.side===1)report.due=game.time+Math.max(4,(report.due-game.time)*conf().courier)
 }return r};
issue=function(u,target,task,routeMode){const r=original.issue(u,target,task,routeMode);if(r&&active()&&!explicitProfile()&&u.side===1){
 const order=game.orders.find(o=>o.id===u.id&&o.seq===u.orderSeq);
 if(order)order.due=game.time+Math.max(4,(order.due-game.time)*conf().courier)
 }return r};
// Higher difficulty executes the same physical, terrain-limited marches more efficiently.
// Positions, sight range, damage, morale, force size and mission thresholds remain unchanged.
troopMoveFactor=function(u){return original.troopMoveFactor(u)*(active()&&!explicitProfile()&&u.side===1&&current()==='hard'?(u.scout?1.1:1.2):1)};
observe=function(u){
 if(!active()||explicitProfile()||u.side!==1||u.scout)return original.observe(u);
 if(u.n>0&&!u.escaped&&game.time-u.reportAt>=conf().report)sendReport(u,visibleEnemies(u));
};
ai=function(){
 if(!active()||explicitProfile())return original.ai();
 const level=current(),p=conf(),map=publicMap(activeScenario),time=game.time,own=Object.values(game.own[1]),intel=contactsAt(Object.values(game.intel[1]),time,level);
 const latest=intel.reduce((a,c)=>Math.max(a,c.at),0);
 for(const known of own){
  const state=game.enemyAI[known.id]||={command:null,due:null,noticedAt:time,intelAt:0};
  const command=state.command;
  if(known.n<=0||known.routing||known.escaped&&known.task!=='regroupWait'){state.due=null;continue}
  const acknowledged=!command||known.receipt?.seq===command.seq,failed=!!(command&&acknowledged&&known.receipt?.ok===false);
  const arrived=command&&known.arrival?.seq===command.seq,returned=known.scout&&known.task==='returned'&&acknowledged;
  const regroup=known.task==='regroupWait',retreat=known.engaged&&!known.withdrawing&&known.morale<(level==='hard'?42:level==='normal'?30:18);
  const revision=level!=='easy'&&!known.scout&&command&&acknowledged&&latest>(state.intelAt||0)&&time-command.sentAt>=p.replan&&!known.engaged;
  const waiting=(!acknowledged&&!regroup)||(!known.scout&&command&&!arrived&&!failed&&!regroup&&!retreat&&!revision)||
   (known.scout&&command&&!returned&&!failed)||known.withdrawing||(known.engaged&&!retreat);
  if(waiting){state.due=null;continue}
  if(state.due===null){state.noticedAt=time;state.due=time+p.reaction}
  if(time+1e-8<state.due)continue;
  state.due=null;
  // All decision inputs are delivered snapshots and public mission geography. Live unit lookup
  // below is for executing the dispatch only; it cannot influence the policy.
  if(regroup){const local=game.units.find(u=>u.id===known.id);if(local)reformUnit(local.id);state.command=null;continue}
  const plan=decide({map,known,own,intel,time,level,personality:game.enemyProfile});
  state.intelAt=latest;
  if(!plan)continue;
  if(command&&!failed&&!known.scout&&distance(command.goal||command.target,plan.goal)<25&&command.task===plan.task)continue;
  const unit=game.units.find(u=>u.id===known.id);if(!unit)continue;
  if(issueRoadOrder(unit,plan.goal,plan.task,known)){
   const sent=game.orders.find(o=>o.id===known.id);
   if(sent)state.command={seq:sent.seq,target:{...sent.target},goal:{...plan.goal},task:plan.task,sentAt:time}
  }
 }
};
root.DispatchDifficulty={get:()=>active()?current():preferred(),select:selectLevel,levels:LEVELS};
display();
})(globalThis);
