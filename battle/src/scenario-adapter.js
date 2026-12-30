// Optional dispatch-map import. Original battle remains unchanged when no map is loaded.
let activeScenario=null;
let campaignFieldOptions={};
const scenarioTerrainCache={map:null,style:null,canvas:null};
addEventListener('sengoku-paper-ready',()=>{scenarioTerrainCache.map=null;});
const originalWorld={bases:bases.map(b=>({...b})),places:JSON.parse(JSON.stringify(places)),roads:roadPaths.map(p=>p.map(v=>({...v})))};
function scenarioContact(a,b){if(!activeScenario)return true;const m=activeScenario,n=Math.ceil(dist(a,b)/4);for(let i=1;i<n;i++)if(!SCENARIO.speed(m,{x:a.x+(b.x-a.x)*i/n,y:a.y+(b.y-a.y)*i/n}))return false;return true;}
// ---- Enemy personalities for scenario battles (single definition; battle/index.html gets this via shared/build-sengoku.py) ----
// A personality only decides WHERE a unit goes from what the enemy HQ already knows (`intel`) plus the
// scenario's own published objectives. It never reads live player positions. Reaction speed stays a separate global setting.
const ENEMY_PERSONALITIES={
  steady:{label:_t('field.ENEMY_PERSONALITIES.steady.1'),wait:120},
  rush:{label:_t('field.ENEMY_PERSONALITIES.rush.1'),wait:30},
  cautious:{label:_t('field.ENEMY_PERSONALITIES.cautious.1'),wait:60},
  grab:{label:_t('field.ENEMY_PERSONALITIES.grab.1'),wait:30}
};
// Strategic points = non-base objects the scenario's win/lose rules care about (our capture/protect targets and
// any non-base the enemy must take). `hq` = what the enemy must capture to defeat the player.
function scenarioObjectives(m){
  const s=m.scenario,pt=id=>{const o=m.objects.find(o=>o.id===id);return o&&!/^base/.test(o.type)?{id,...SCENARIO.world(m,o)}:null;},seen=new Set(),points=[];
  for(const r of [...s.victory.filter(r=>r.side===0&&(r.type==='capture'||r.type==='protect')),...s.defeat.filter(r=>r.side===1&&r.type==='capture')]){
    const p=r.target&&!seen.has(r.target)&&pt(r.target);if(p){seen.add(r.target);points.push(p);}
  }
  const hq=s.defeat.find(r=>r.type==='capture'&&r.side===1),hqObj=hq&&m.objects.find(o=>o.id===hq.target);
  return{points,hq:hqObj?SCENARIO.world(m,hqObj):{x:bases[0].x,y:bases[0].y},needsPoint:s.victory.some(r=>r.type==='capture'),limit:s.timeLimit||1500};
}
function scenarioEnemyPlan(known,intel,time,personality='steady'){
  if(personality==='hold')personality='cautious'; // legacy test URL
  const m=activeScenario,s=m.scenario,P=ENEMY_PERSONALITIES[personality]||ENEMY_PERSONALITIES.steady,o=scenarioObjectives(m),idx=(Number(known.id.slice(1))||1)-1,
    byDist=(a,b)=>dist(known,a)-dist(known,b),nearest=[...intel].sort(byDist)[0],
    threat=intel.filter(c=>dist(c,bases[1])<220).sort(byDist)[0],
    go=(g,task='move')=>({goal:{x:g.x,y:g.y},task});
  // Standing by (no plan returned) never arms the order/arrival machinery or disturbs the AI reaction cadence.
  if(!threat&&!intel.length&&time<P.wait)return null;
  if(personality==='rush'){
    // Everything toward the nearest known enemy; with none known, go for the point the player must hold (else the player's base). Ignores base defence.
    const target=nearest||(o.needsPoint&&o.points[idx%Math.max(1,o.points.length)])||o.hq;
    return go(target);
  }
  if(personality==='cautious'){
    // Move toward the player's mission point in stages, not back to our own HQ.
    // The first stage is a reachable route waypoint. After a bounded opening
    // window, always continue to the objective; no waiting for the defender to attack.
    const objective=o.points[idx%Math.max(1,o.points.length)]||o.hq;
    const target=threat||objective;
    if(!threat&&time<Math.min(180,o.limit*.12)){
      const route=SCENARIO.route(m,known,target);
      if(route?.length>4){
        const waypoint=route[Math.max(1,Math.floor((route.length-1)*.45))];
        return go(waypoint);
      }
    }
    return go(target);
  }
  if(personality==='grab'){
    // Strategic objectives first, one per unit; a base threat pulls the last unit home. No objectives: nearest non-base place, then behave like rush.
    if(threat&&idx>=2)return go(threat);
    if(o.points.length)return go(o.points[idx%o.points.length]);
    const places=m.objects.filter(x=>!/^base/.test(x.type)).map(x=>SCENARIO.world(m,x)).filter(p=>SCENARIO.speed(m,p)>0).sort(byDist);
    return go(places[0]||nearest||o.hq);
  }
  // steady (previous behaviour): defend the base against a close threat, else advance on the mission targets.
  const missions=[...s.defeat.filter(r=>r.type==='capture'&&r.side===1),...s.victory.filter(r=>r.type==='protect'&&r.side===0)],
    chosen=missions[idx%Math.max(1,missions.length)],obj=chosen&&m.objects.find(x=>x.id===chosen.target);
  return go(threat||(obj?SCENARIO.world(m,obj):nearest||bases[0]));
}
// In a scenario the random draw covers these personalities; elsewhere the original profiles.
const originalResolveEnemyProfile=resolveEnemyProfile;
resolveEnemyProfile=function(choice,rng=Math.random){
  if(!activeScenario)return originalResolveEnemyProfile(choice,rng);
  if(choice==='hold')return 'cautious'; // old bookmarks still run the replacement
  if(ENEMY_PERSONALITIES[choice])return choice;
  // Test aid: ?enemy=steady|rush|cautious|grab on the campaign (or battle) page forces a personality.
  for(const w of [window,window.parent]){try{const f=new URLSearchParams(w.location.search).get('enemy');if(f==='hold')return 'cautious';if(ENEMY_PERSONALITIES[f])return f;}catch(e){}}
  const ids=Object.keys(ENEMY_PERSONALITIES);return ids[Math.min(ids.length-1,Math.floor(rng()*ids.length))];
};
function enemyProfileLabel(id){return(activeScenario&&ENEMY_PERSONALITIES[id]?.label)||ENEMY_PROFILES[id]?.label||id;}
function checkScenario(dt){const result=SCENARIO.evaluate(activeScenario,game,dt,game.scenarioState??={});if(result){game.scenarioOutcome=result;finish(result==='win'?_t('field.checkScenario.1'):result==='lose'?_t('field.checkScenario.2'):_t('field.checkScenario.3'),result);}}
const originalFresh=fresh;fresh=function(){const g=originalFresh();if(!activeScenario)return g;const m=activeScenario;g.units=m.scenario.units.map(u=>{const p=SCENARIO.world(m,u);return unit(u.id,u.side,p.x,p.y,u.n);});
g.units.push(...[0,1].flatMap(side=>[0,1,2].map(i=>unit((side?'es':'ps')+i,side,bases[side].x,bases[side].y,1,true))));g.next=Math.max(...g.units.filter(u=>u.side===0&&!u.scout).map(u=>Number(u.id.slice(1))))+1;g.scenarioState={};return g;};
const originalTerrainFactor=terrainFactor;terrainFactor=function(p){return activeScenario?SCENARIO.speed(activeScenario,p)*.6:originalTerrainFactor(p);};
const originalSight=sightRange;sightRange=function(scout,p){if(!activeScenario)return originalSight(scout,p);const q=SCENARIO.cell(activeScenario,p),ch=activeScenario.terrain[q.y][q.x];return SIGHT[scout?'scout':'troop'][ch==='f'||ch==='v'?'forest':'open'];};
const originalVisible=visibleEnemies;visibleEnemies=function(u){const list=originalVisible(u);if(!activeScenario)return list;return list.filter(v=>{const n=Math.ceil(dist(u,v)/10);for(let i=1;i<n;i++){const q=SCENARIO.cell(activeScenario,{x:u.x+(v.x-u.x)*i/n,y:u.y+(v.y-u.y)*i/n});const a=SCENARIO.cell(activeScenario,u),b=SCENARIO.cell(activeScenario,v);if((q.x!==a.x||q.y!==a.y)&&(q.x!==b.x||q.y!==b.y)&&['f','v'].includes(activeScenario.terrain[q.y][q.x]))return false;}return true;});};
// Grid-space traffic: maintain the existing friendly token gap rather than pushing moving
// tokens apart every frame. When a path is blocked, route around occupied grid cells.
function gridPeers(u){return game.units.filter(v=>v.side===u.side&&v.id!==u.id&&!v.scout&&v.n>0&&((!v.routing&&!v.withdrawing&&!v.escaped)||v.task==='regroupWait'));}
function gridStepClear(u,next){
 if(!SCENARIO.directPassable(activeScenario,u,next))return false;
 return gridPeers(u).every(v=>{
  const before=dist(u,v),after=dist(next,v);
  return after>=TROOP_GAP-.01 || (before<TROOP_GAP && after>before+.00001);
 });
}
function gridDetour(u,goal){
 const m=activeScenario,peers=gridPeers(u),start=SCENARIO.cell(m,u),w=900/m.cols,h=620/m.rows;
 const terrain=m.terrain.map((row,y)=>[...row].map((ch,x)=>{
  if(x===start.x&&y===start.y)return ch;
  return peers.some(v=>dist(v,SCENARIO.world(m,{x,y}))<TROOP_GAP+Math.min(w,h)*.15)?'~':ch;
 }).join(''));
 const masked={...m,terrain},goalBlocked=!SCENARIO.speed(masked,goal);
 const candidates=goalBlocked?[]:[goal];
 if(goalBlocked){
  const gc=SCENARIO.cell(m,goal);
  for(let y=Math.max(0,gc.y-2);y<=Math.min(m.rows-1,gc.y+2);y++)
   for(let x=Math.max(0,gc.x-2);x<=Math.min(m.cols-1,gc.x+2);x++){
    const p=SCENARIO.world(m,{x,y});
    if(dist(goal,p)<=TROOP_GAP*1.45&&SCENARIO.speed(masked,p))candidates.push(p);
   }
  candidates.sort((a,b)=>dist(a,goal)+dist(a,u)*.15-dist(b,goal)-dist(b,u)*.15);
 }
 for(const endpoint of candidates){
  const route=SCENARIO.route(masked,u,endpoint);
  if(route?.length)return {route,endpoint};
 }
 return null;
}
const originalMove=moveUnit;function previousGridMove(u,dt){if(!activeScenario||!u.target||u.n<=0||u.engaged||u.escaped)return originalMove(u,dt);const goal={...u.target},goalCell=SCENARIO.cell(activeScenario,goal),key=goalCell.x+','+goalCell.y;
if(u.routing&&dist(u,goal)<TROOP_GAP*1.6&&!regroupClear(u,goal)){
  if(game.time>=(u.regroupRetryAt||0)){u.regroupRetryAt=game.time+2;moveToNewRegroupSlot(u);}
  return;
}
if(u.directOrder&&u.planGoal&&!u.routing&&['move','hold'].includes(u.task)&&dist(u.planGoal,goal)<.01){
  const speed=1.5*terrainFactor(u)*troopMoveFactor(u),distance=dist(u,goal);
  const fraction=distance?Math.min(1,speed*dt/distance):0;
  const next={x:u.x+(goal.x-u.x)*fraction,y:u.y+(goal.y-u.y)*fraction};
  if(SCENARIO.directPassable(activeScenario,u,next))return originalMove(u,dt);
  u.target=null;u.task='blocked';u.receipt={seq:u.activeOrderSeq,ok:false,reason:_t('field.receipt.reason.1')};sendReport(u,[]);return;
}
const here=SCENARIO.cell(activeScenario,u),head=u.gridRoute?.length?SCENARIO.cell(activeScenario,u.gridRoute[0]):null;
if(u.gridGoal!==key||head&&Math.abs(head.x-here.x)+Math.abs(head.y-here.y)>1||!head&&dist(u,goal)>Math.hypot(900/activeScenario.cols,620/activeScenario.rows)){u.gridGoal=key;u.gridRoute=SCENARIO.route(activeScenario,u,goal);}
if(!u.gridRoute){u.target=null;u.task='blocked';u.receipt={seq:u.activeOrderSeq,ok:false,reason:_t('field.receipt.reason.2')};sendReport(u,[]);return;}
while(u.gridRoute.length&&dist(u,u.gridRoute[0])<.01)u.gridRoute.shift();
if(u.gridRoute.length<=1)return originalMove(u,dt);
const p=u.gridRoute[0],d=dist(u,p),speed=(u.scout?5:u.withdrawing?3:u.routing?2.3:1.5)*terrainFactor(u)*troopMoveFactor(u),travel=Math.min(d,speed*dt);
if(d){u.x+=(p.x-u.x)/d*travel;u.y+=(p.y-u.y)/d*travel;}if(travel>=d)u.gridRoute.shift();};

moveUnit=function(u,dt){
 if(!activeScenario||!u.target||u.n<=0||u.engaged||u.escaped||u.scout||u.routing||u.withdrawing)return previousGridMove(u,dt);
 const goal={...u.target},goalCell=SCENARIO.cell(activeScenario,goal),key=goalCell.x+','+goalCell.y;
 const traffic=true;
 if(u.directOrder&&u.planGoal&&['move','hold'].includes(u.task)&&dist(u.planGoal,goal)<.01){
  const d=dist(u,goal),travel=Math.min(d,1.5*terrainFactor(u)*troopMoveFactor(u)*dt);
  const next=d?{x:u.x+(goal.x-u.x)*travel/d,y:u.y+(goal.y-u.y)*travel/d}:goal;
  if(!SCENARIO.directPassable(activeScenario,u,next))return previousGridMove(u,dt);
  if(gridStepClear(u,next))return previousGridMove(u,dt);
  // A friendly token blocks the exact direct order; detour using the existing best-path route.
  u.directOrder=false;u.gridGoal=null;
 }
 if(u.gridGoal!==key){u.gridGoal=key;u.gridRoute=null;u.gridTrafficEnd=null;u.gridRetryAt=0;}
 if(!u.gridRoute){
  u.gridRoute=SCENARIO.route(activeScenario,u,goal);
  if(!u.gridRoute){u.target=null;u.task='blocked';u.receipt={seq:u.activeOrderSeq,ok:false,reason:_t('field.receipt.reason.2')};sendReport(u,[]);return;}
 }
 const endpoint=u.gridTrafficEnd||goal;
 while(u.gridRoute.length&&dist(u,u.gridRoute[0])<.01)u.gridRoute.shift();
 const point=u.gridRoute[0]||endpoint,d=dist(u,point),
 speed=(u.scout?5:u.withdrawing?3:u.routing?2.3:1.5)*terrainFactor(u)*troopMoveFactor(u),
 travel=Math.min(d,speed*dt),next=d?{x:u.x+(point.x-u.x)*travel/d,y:u.y+(point.y-u.y)*travel/d}:{x:u.x,y:u.y};
 if(traffic && !gridStepClear(u,next)){
  if(game.time>=(u.gridRetryAt||0)){
   u.gridRetryAt=game.time+2;
   const detour=gridDetour(u,goal);
   if(detour){u.gridRoute=detour.route;u.gridTrafficEnd=detour.endpoint;}
  }
  return;
 }
 if(!u.gridTrafficEnd&&u.gridRoute.length<=1&&dist(u,goal)<=speed*dt)return originalMove(u,dt);
 if(d){u.x=next.x;u.y=next.y;}
 if(travel>=d&&u.gridRoute.length)u.gridRoute.shift();
 if(!u.gridRoute.length&&dist(u,endpoint)<.01){
  if(u.gridTrafficEnd&&dist(endpoint,goal)>.01&&traffic){
   // Intended point is occupied; settle at a free nearby position, report actual coordinates.
   u.target=null;u.gridTrafficEnd=null;u.gridRoute=null;
   completeTroopArrival(u,goal);
  }else originalMove(u,dt);
 }
};
const originalSeparate=separateTroops;separateTroops=function(dt){
 if(!activeScenario)return originalSeparate(dt);
 const troops=activeTroops();
 for(let i=0;i<troops.length;i++)for(let j=i+1;j<troops.length;j++){
  const a=troops[i],b=troops[j],d=dist(a,b);
  const aAnchor=a.engaged||isHolding(a),bAnchor=b.engaged||isHolding(b);
  if(a.side!==b.side||d>=TROOP_GAP-.01||aAnchor&&bAnchor)continue;
  const angle=d<.01?(a.id.charCodeAt(1)+b.id.charCodeAt(1))%628/100:Math.atan2(a.y-b.y,a.x-b.x);
  const amt=Math.min(TROOP_GAP-d,2*SEPARATION_SPEED*dt),wa=aAnchor?0:bAnchor?1:.5;
  const move=(u,sign,weight)=>{
   if(!weight)return;
   const p={x:u.x+sign*Math.cos(angle)*amt*weight,y:u.y+sign*Math.sin(angle)*amt*weight};
   if(gridStepClear(u,p))Object.assign(u,p);
  };
  move(a,1,wa);move(b,-1,1-wa);
 }
};
const originalRoadOrder=issueRoadOrder;issueRoadOrder=function(u,goal,task,known){return activeScenario?issue(u,goal,task||'move'):originalRoadOrder(u,goal,task,known);};
const originalIssue=issue;issue=function(u,target,task,routeMode){if(!u)return false;if(activeScenario){const known=game.own[u.side][u.id];const direct=u.side===0&&!u.scout&&['move','hold'].includes(task)&&routeMode==='direct';const reachable=direct?SCENARIO.directPassable(activeScenario,known||u,target):SCENARIO.route(activeScenario,known||u,target);if(!reachable){if(u.side===0)toast(direct?_t('field.main.1'):_t('field.main.2'));return false;}}return originalIssue(u,target,task,routeMode);};
// The scenario grid remains authoritative. AI artwork is only a decorative ground layer.
let bohemianPaper=null,bohemianSprites=null,bohemianHand=null,scenarioBattleIcons=null;
// Map pieces (optional, fieldOptions.pieces): a 1024×1024 atlas of 4×4 cells. Bodies are drawn pointing north and turn
// with the heading, and the brushed name on a unit turns with its body. 0 ally unit, 1 enemy unit, 2 ally HQ, 3 enemy HQ, 4 landmark, 5 objective,
// 6 ally scout, 7 enemy scout, 8– ally emblems (p1…), 12– enemy emblems (e1…). An atlas taller than it is wide also
// carries, from cell 16, one marker per 'place' object (in map order) with its name written on it.
let scenarioPieces=null;
const piecesReady=()=>!!scenarioPieces?.complete&&scenarioPieces.naturalWidth>0;
function drawPiece(c,index,x,y,size,deg=0){
  const s=scenarioPieces.naturalWidth/4;
  // 4 columns of square cells, however many rows
  c.save();c.translate(x,y);if(deg)c.rotate(deg*Math.PI/180);c.drawImage(scenarioPieces,(index%4)*s,Math.floor(index/4)*s,s,s,-size/2,-size/2,size,size);c.restore();
}
// Own scouts use cell 6; an atlas may paint cells 11 and 15 for scouts 2 and 3 (e.g. dice showing the number).
const painted=new Map();
function cellPainted(index){
  const key=scenarioPieces.src+'#'+index;
  if(!painted.has(key)){const c=document.createElement('canvas');c.width=c.height=8;const g=c.getContext('2d'),s=scenarioPieces.naturalWidth/4;
    g.drawImage(scenarioPieces,(index%4)*s,Math.floor(index/4)*s,s,s,0,0,8,8);painted.set(key,g.getImageData(0,0,8,8).data.some((v,i)=>i%4===3&&v>0));}
  return painted.get(key);
}
function scoutCell(id){const extra=[6,11,15][Number(id.slice(2))];return extra&&cellPainted(extra)?extra:6;}
// Heading in degrees (0 = north, clockwise). Own units face the destination the commander gave (draft plan, else last sealed
// order). Enemies face the way their *reported* position last moved, never their real target.
// Combat is a temporary visual override based on HQ reports (or historical replay frames), not live hidden positions.
function pieceCombatOpponent(r,reveal){
  if(r.scout||r.routing||r.escaped||r.n<=0)return null;
  const rows=reveal?replayUnitsAt(game.playback.time).filter(c=>c.side!==r.side):
    Object.values(r.side?game.own[0]:game.intel[0]);
  const known=reveal?r:(r.side?game.intel[0][r.id]:game.own[0][r.id])||r;
  const candidates=rows.filter(c=>{
    if(c.scout||c.routing||c.escaped||c.n<=0||dist(known,c)>34||dist(known,c)<.01)return false;
    if(reveal)return r.engaged&&c.engaged;
    // During the first contact report one side may not yet have flipped its engaged flag.
    // Only infer mutual facing from a co-observed contact, not a stale unrelated position.
    const simultaneous=Math.abs((known.at??-1e9)-(c.at??1e9))<=.2;
    return (r.engaged&&(c.engaged||simultaneous))||(r.side&&c.engaged&&simultaneous);
  });
  return candidates.sort((a,b)=>dist(known,a)-dist(known,b)||a.id.localeCompare(b.id))[0]||null;
}
let pieceHeadings=new Map(),pieceHeadingGame=null;
function pieceHeading(r,reveal){
  if(pieceHeadingGame!==game){pieceHeadingGame=game;pieceHeadings=new Map();}
  const key=(reveal?'r:':'')+r.id;let memory=pieceHeadings.get(key);
  if(!memory){const base=bases[r.side?0:1];memory={x:r.x,y:r.y,deg:Math.atan2(base.x-r.x,r.y-base.y)*180/Math.PI};pieceHeadings.set(key,memory);}
  const face=(from,to)=>Math.atan2(to.x-from.x,from.y-to.y)*180/Math.PI;
  const opponent=pieceCombatOpponent(r,reveal);
  if(Math.hypot(r.x-memory.x,r.y-memory.y)>2){
    if(!r.engaged&&!opponent)memory.deg=face(memory,r);
    memory.x=r.x;memory.y=r.y;
  }
  let target=null;
  if(reveal)target=r.target;
  else if(!r.side){
    target=plans[r.id]?.target;
    if(!target)for(let i=game.dispatches.length-1;i>=0;i--){const d=game.dispatches[i];if(d.unitId===r.id&&!['superseded','failed'].includes(d.status)){target=d.target;break;}}
  }
  if(target&&Math.hypot(target.x-r.x,target.y-r.y)>12)memory.deg=face(r,target);
  // Never overwrite the ordinary heading with the temporary combat direction.
  return opponent&&dist(r,opponent)>.01?face(r,opponent):memory.deg;
}
function pieceMarker(env,r,o){
  const {ctx:c,px,k}=env,info=markerInfo(r,o.reveal),u=px*k,d=(r.scout?34:48)*u,deg=pieceHeading(r,o.reveal);
  c.save();
  if(o.selected){c.strokeStyle='#e8b62a';c.lineWidth=3*u;c.beginPath();c.arc(r.x,r.y,d*.56,0,Math.PI*2);c.stroke();}
  if(r.scout)drawPiece(c,r.side?7:scoutCell(r.id),r.x,r.y,d,deg);
  else{
    drawPiece(c,r.side?1:0,r.x,r.y,d,deg);
    const n=Number(r.id.slice(1))-1,a=deg*Math.PI/180;
    if(n>=0&&n<3)drawPiece(c,(r.side?12:8)+n,r.x-Math.sin(a)*d*.045,r.y+Math.cos(a)*d*.045,d,deg);   // brushed on the wood, so it turns too
  }
  if(r.routing){c.strokeStyle='#2a1406';c.lineWidth=2.5*u;c.beginPath();c.moveTo(r.x-d*.34,r.y+d*.2);c.lineTo(r.x-d*.08,r.y+d*.02);c.lineTo(r.x-d*.02,r.y+d*.14);c.lineTo(r.x+d*.34,r.y-d*.22);c.stroke();}
  if(r.engaged){c.strokeStyle='#c01d18';c.lineWidth=3*u;c.beginPath();c.moveTo(r.x-d*.5,r.y-d*.3);c.lineTo(r.x-d*.34,r.y-d*.42);c.lineTo(r.x-d*.36,r.y-d*.24);c.lineTo(r.x-d*.18,r.y-d*.36);c.stroke();}
  env.text(info.num,r.x+d*.46,r.y-d*.36,Math.max(9,11*k),r.side?'#8b2a1c':'#1f4258',true);
  if(o.reveal)drawReplayStrength(env,r,d/2);
  if(info.time&&k>=.8)env.text(info.time.replace(':',''),r.x,r.y+d*.52+9*px,9,'#56392d');
  c.restore();
}
// A scout order is shown as the coin itself lying on the destination: no diamond badge and no sight circle.
function drawScoutCoin(env,id,point,alpha=1){
  const c=env.ctx,u=env.px*env.k,d=34*u,from=game.own[0][id]||bases[0];
  const deg=Math.hypot(point.x-from.x,point.y-from.y)>12?Math.atan2(point.x-from.x,from.y-point.y)*180/Math.PI:0;
  c.save();c.globalAlpha*=alpha;drawPiece(c,scoutCell(id),point.x,point.y,d,deg);
  env.text(String(Number(id.slice(2))+1),point.x+d*.46,point.y-d*.36,Math.max(9,11*env.k),'#1f4258',true);
  c.restore();
}
// HQ, landmarks and objective stones, with wooden name tags.
function drawPieceObjects(env,m){
  const c=env.ctx,u=env.px*env.k;
  const goals=new Set(m.scenario.victory.filter(rule=>['capture','protect'].includes(rule.type)).map(rule=>rule.target));
  const named=scenarioPieces.naturalHeight>scenarioPieces.naturalWidth;let place=0;
  for(const object of m.objects){
    const {x,y}=SCENARIO.world(m,object),base=object.type==='base0'?2:object.type==='base1'?3:null;
    const goal=goals.has(object.id),size=(base!==null?44:goal?42:28)*u;
    if(named&&base===null){drawPiece(c,16+place++,x,y,(goal?64:54)*u);continue;}   // the name is on the marker itself
    drawPiece(c,base??(goal?5:4),x,y,size);
    if(!object.name||(env.k<1&&!goal))continue;   // the phone minimap only keeps the objective's name
    const font=Math.max(8,10*env.k)*env.px;c.save();c.font='700 '+font+'px "Game Serif","Noto Serif TC",serif';c.textAlign='center';c.textBaseline='middle';
    const w=c.measureText(object.name).width+7*env.px,h=font+4*env.px;
    // Hastings has a reserve immediately below the HQ and a unit on the ridge flag.
    // Keep the labels beside those two pieces; the actual grid and capture circles never move.
    const beside=document.body.dataset.campaignTheme==='hastings'&&(object.id==='base0'||object.id==='ridge');
    const tx=beside?x+size*.60+w/2:x,ty=beside?y:y+size*.42+h/2;
    c.fillStyle='rgba(217,183,126,.92)';c.fillRect(tx-w/2,ty-h/2,w,h);c.strokeStyle='#6a4520';c.lineWidth=env.px;c.strokeRect(tx-w/2,ty-h/2,w,h);
    c.fillStyle='#3a2a16';c.fillText(object.name,tx,ty);c.restore();
  }
}
const battleIconsReady=()=>!!scenarioBattleIcons?.complete&&scenarioBattleIcons.naturalWidth>0;
// Optional 3×2 illustrated icon atlas. Centered on the existing logical positions; no live intelligence is added.
function battleIcon(env,index,x,y,w,h){
 const img=scenarioBattleIcons;if(!battleIconsReady())return false;
 const sw=img.naturalWidth/3,sh=img.naturalHeight/2;
 env.ctx.drawImage(img,(index%3)*sw,Math.floor(index/3)*sh,sw,sh,x-w/2,y-h/2,w,h);return true;
}
function illustratedMarker(env,r,o){
 const {ctx:c,px,k}=env,info=markerInfo(r,o.reveal),u=px*k,d=(r.scout?23:40)*u;
 c.save();
 if(o.selected){c.strokeStyle='#ffec92';c.lineWidth=3*u;c.beginPath();c.arc(r.x,r.y,d*.52,0,Math.PI*2);c.stroke();}
 battleIcon(env,r.scout?2:r.side?1:0,r.x,r.y,d,d);
 if(r.scout&&r.side){c.strokeStyle='#8b382a';c.lineWidth=2*u;c.beginPath();c.arc(r.x,r.y,d*.48,0,Math.PI*2);c.stroke();}
 if(r.routing||r.engaged){c.strokeStyle=r.engaged?'#be2823':'#6d3829';c.lineWidth=2.7*u;c.beginPath();if(r.routing){c.moveTo(r.x-d*.48,r.y+d*.48);c.lineTo(r.x+d*.48,r.y-d*.48);}else{c.arc(r.x,r.y,d*.56,0,Math.PI*2);}c.stroke();}
 env.text(info.num,r.x+d*.47,r.y-d*.37,Math.max(9,12*k),r.side?'#8b382a':'#184943',true);
 if(o.reveal)drawReplayStrength(env,r,d/2);
 if(info.time&&k>=.8)env.text(info.time.replace(':',''),r.x,r.y+d*.52+9*px,9,'#56392d');
 c.restore();
}

const paintedBohemianBoard=()=>campaignFieldOptions.mapArtMode==='illustration'&&bohemianPaper?.complete&&bohemianPaper.naturalWidth>0;
const BOHEMIAN_TERRAIN_SPRITES={village:0,hill:1,water:2,road:3,forest:4,landmark:5};
function bohemianSprite(ctx,id,x,y,w,h,angle=0){
 const img=bohemianSprites;
 if(!img?.complete||!img.naturalWidth||!Object.hasOwn(BOHEMIAN_TERRAIN_SPRITES,id))return false;
 const n=BOHEMIAN_TERRAIN_SPRITES[id],sw=img.naturalWidth/3,sh=img.naturalHeight/2;
 ctx.save();ctx.translate(x+w/2,y+h/2);ctx.rotate(angle);
 ctx.drawImage(img,(n%3)*sw,Math.floor(n/3)*sh,sw,sh,-w/2,-h/2,w,h);
 ctx.restore();return true;
}
MAPSTYLE.register({id:'bohemian',label:_t('field.main.3'),extends:'basic',
 background({ctx,w,h}){ctx.fillStyle='#dec79b';ctx.fillRect(0,0,w,h);if(bohemianPaper?.complete&&bohemianPaper.naturalWidth)ctx.drawImage(bohemianPaper,0,0,w,h);},
 tile({ctx,rng,near},id,x,y,s,gx,gy){
  if(paintedBohemianBoard())return; // This folio already paints all zones; the grid still handles terrain and orders.
  const hues={forest:'#647755',hill:'#ac8859',water:'#527891',village:'#945748',road:'#c3a777'};
  if(!hues[id])return;
  ctx.save();ctx.globalAlpha=id==='water'?.83:id==='road'?.80:.48;ctx.fillStyle=hues[id];ctx.fillRect(x,y,s+.35,s+.35);
  // Clip artwork to its actual terrain cell. The route network and impassable water stay legible below it.
  ctx.beginPath();ctx.rect(x,y,s,s);ctx.clip();
  ctx.globalAlpha=id==='water'?.84:.97;
  let painted=false;
  if(id==='road'){
   const h=near(gx,gy,1,0)==='road'||near(gx,gy,-1,0)==='road';
   const v=near(gx,gy,0,1)==='road'||near(gx,gy,0,-1)==='road';
   if(h||!v)painted=bohemianSprite(ctx,id,x-s*.26,y-s*.17,s*1.52,s*1.34)||painted;
   if(v)painted=bohemianSprite(ctx,id,x-s*.26,y-s*.17,s*1.52,s*1.34,Math.PI/2)||painted;
  }else if((id==='water'||id==='hill'||id==='forest')&&rng(gx,gy,83)<.48&&bohemianSprites?.naturalWidth){
   // Leave breathing room rather than stamping every cell uniformly.
   painted=true;
  }else{
   const scale=id==='village'?1.28:.82+rng(gx,gy,37)*.34;
   const dx=(rng(gx,gy,17)-.5)*s*.23,dy=(rng(gx,gy,41)-.5)*s*.20;
   painted=bohemianSprite(ctx,id,x+(1-scale)*s/2+dx,y+(1-scale)*s/2+dy,s*scale,s*scale);
  }
  if(painted){ctx.restore();return;}
  ctx.globalAlpha=.55;ctx.strokeStyle=id==='water'?'#e0d5ad':'#4f4930';ctx.lineWidth=Math.max(.6,s*.045);
  const offset=(.27+rng(gx,gy,17)*.46)*s;
  ctx.beginPath();
  if(id==='forest'){ctx.moveTo(x+s*.23,y+s*.72);ctx.lineTo(x+offset,y+s*.2);ctx.lineTo(x+s*.79,y+s*.72);ctx.closePath();ctx.moveTo(x+offset,y+s*.48);ctx.lineTo(x+offset,y+s*.9);}
  else if(id==='hill'||id==='water'){ctx.moveTo(x+s*.15,y+s*.56);ctx.quadraticCurveTo(x+offset,y+s*(id==='water'?.72:.22),x+s*.85,y+s*.55);}
  else if(id==='village'){ctx.rect(x+s*.28,y+s*.42,s*.45,s*.33);ctx.moveTo(x+s*.2,y+s*.42);ctx.lineTo(x+s*.5,y+s*.2);ctx.lineTo(x+s*.8,y+s*.42);}
  ctx.stroke();ctx.restore();
 },
 decor({ctx,w,h,cell}){ctx.strokeStyle='#735339';ctx.lineWidth=Math.max(1,cell*.10);ctx.strokeRect(cell*.17,cell*.17,w-cell*.34,h-cell*.34);}
});
function loadScenarioArtwork(options={}){
 function imageFor(url,stillCurrent){
  if(!url)return null;
  const img=new Image();img.onload=()=>{if(stillCurrent(img)){scenarioTerrainCache.map=null;draw();}};img.src=url;return img;
 }
 bohemianPaper=imageFor(options.mapArt,img=>bohemianPaper===img);
 bohemianSprites=imageFor(options.mapSprites,img=>bohemianSprites===img);
 bohemianHand=imageFor(options.moveHand,img=>bohemianHand===img);
 scenarioBattleIcons=imageFor(options.battleIcons,img=>scenarioBattleIcons===img);
 scenarioPieces=imageFor(options.pieces,img=>scenarioPieces===img);
 bohemianDepth=loadDepthArt(options.depthArt);
 scenarioTerrainCache.map=null;
}
// Whole-map artwork renders in place of terrain tiles; object and unit layers keep their real positions.
const illustratedMapStyles=['basic','ancient-japan','ukiyo-e','bohemian'];
for(const id of illustratedMapStyles)MAPSTYLE.register({id:id+'-illustration',extends:id,
 background({ctx,w,h}){ctx.drawImage(bohemianPaper,0,0,w,h);},
 tile(){},
 decor: id==='bohemian'?MAPSTYLE.hook(id,'decor'):()=>{}
});
const hasMapIllustration=()=>campaignFieldOptions.mapArtMode==='illustration'&&bohemianPaper?.complete&&bohemianPaper.naturalWidth>0;
const originalTheme=theme;theme=function(){const t=originalTheme();if(!activeScenario)return t;const paper=activeScenario.style==='bohemian'?{frame:'#454935',outside:'#b0aa86'}:styleId==='ancient-japan'&&document.body.dataset.uiStyle==='ukiyo-e'?{frame:'#243b47',outside:'#cbb888'}:null;return{...t,...paper,...(document.body.dataset.campaignTheme==='bonampak'?{frame:'#285952',outside:'#984b34'}:document.body.dataset.campaignTheme==='diaoyucheng-1259'?{frame:'#363830',outside:'#d5bb8f'}:{}),marker(env,r,o){if(piecesReady())pieceMarker(env,r,o);else if(battleIconsReady())illustratedMarker(env,r,o);else t.marker(env,r,o);},arrow(env,a,b){if(!piecesReady())t.arrow(env,a,b);},plan(env,from,to,badge){if(piecesReady()&&badge.scout)drawScoutCoin(env,'ps'+(Number(badge.num)-1),to);else t.plan(env,piecesReady()?null:from,to,badge);},ghost(env,d,badge){if(piecesReady()&&badge.scout)drawScoutCoin(env,d.unitId,d.target,.75);else t.ghost(env,d,badge);},draft(env,p){if(piecesReady()&&selected.startsWith('ps'))drawScoutCoin(env,selected,p);else t.draft(env,p);},range(env,p,radius){if(!piecesReady())t.range(env,p,radius);},terrain(env){const m=activeScenario,mapStyle=m.style==='bohemian'?'bohemian':styleId==='ancient-japan'&&m.style==='ukiyo-e'?'ukiyo-e':styleId==='ancient-japan'?'ancient-japan':'basic',cache=scenarioTerrainCache;
if(cache.map!==m||cache.style!==mapStyle){const image=document.createElement('canvas');image.width=1800;image.height=1240;const c=image.getContext('2d');c.scale(1800/(m.cols*m.cell),1240/(m.rows*m.cell));MAPSTYLE.render(c,m,hasMapIllustration()?mapStyle+'-illustration':mapStyle,{cell:m.cell,objects:!battleIconsReady()&&!piecesReady()});cache.map=m;cache.style=mapStyle;cache.canvas=image;}
drawTerrainArt(env.ctx,cache.canvas);
  const c=env.ctx;
  if(piecesReady())drawPieceObjects(env,m);
  else if(battleIconsReady())for(const object of m.objects){
    const {x,y}=SCENARIO.world(m,object),d=(object.type==='place'?29:40)*env.px*env.k;
    battleIcon(env,object.type==='base0'?3:object.type==='base1'?4:5,x,y,d,d);
  }
  for(const rule of m.scenario.victory){
    if(!['capture','protect'].includes(rule.type))continue;
    const object=m.objects.find(o=>o.id===rule.target);
    if(!object)continue;
    const {x,y}=SCENARIO.world(m,object),r=11*env.px*env.k;
    c.save();
    c.fillStyle=rule.type==='capture'?'#96365b':'#146b61';
    if(object.captureRadius!==undefined){
      c.strokeStyle=c.fillStyle;c.lineWidth=1.5*env.px;
      c.setLineDash([4*env.px,3*env.px]);
      c.beginPath();c.arc(x,y,SCENARIO.captureRadius(object),0,Math.PI*2);c.stroke();
      c.setLineDash([]);
    }
    if(piecesReady()){c.restore();continue;}   // the objective stone already marks the goal
    c.strokeStyle='#fff2cf';c.lineWidth=2*env.px*env.k;
    c.beginPath();
    if(battleIconsReady()){c.arc(x,y,1.5*r,0,Math.PI*2);c.strokeStyle='#f5e0ad';c.stroke();c.lineWidth=1.1*env.px*env.k;c.strokeStyle=c.fillStyle;c.stroke();}
    else{c.moveTo(x,y-r);c.lineTo(x+r,y);c.lineTo(x,y+r);c.lineTo(x-r,y);c.closePath();c.fill();c.stroke();}
    c.restore();
  }}};};
// What the player reads: conditions in plain words. Exact seconds and ratios stay in the data (and in the editor).
function missionText(m,r){
  const name=m.objects.find(o=>o.id===r.target)?.name||m.scenario.units.find(u=>u.id===r.target)?.name||r.target||'';
  const span=r.seconds<=180?_t('field.missionText.span.1'):r.seconds<=600?_t('field.missionText.span.2'):_t('field.missionText.span.3'),own=r.side===0;
  if(r.type==='capture')return own?_t('field.missionText.1',{name,span}):_t('field.missionText.2',{name});
  if(r.type==='protect')return _t(own?'field.mission.protectOwn':'field.mission.protectEnemy',{name,span});
  if(r.type==='delay')return _t(own?'field.mission.delayOwn':'field.mission.delayEnemy',{span});
  if(r.type==='strength_at_most'){
    const tenths=Math.round((1-r.ratio)*10);
    if(campaignFieldOptions.fuzzyStrength===false)return _t(own?'field.mission.ownStrength':'field.mission.enemyStrength',{value:_t('field.mission.tenths')[tenths]});
    const loss=_t('field.mission.lossWords')[tenths];
    return _t(own?'field.mission.ownLoss':'field.mission.enemyLoss',{loss});
  }
  if(r.type==='eliminate_all')return own?_t('field.missionText.11'):_t('field.missionText.12');
  if(r.type==='eliminate_unit')return _t(own?'field.mission.loseUnit':'field.mission.defeatUnit',{name});
  return SCENARIO.describe(m,r);
}
// '' not yet, 'active' being worked on, 'done' met right now, 'failed' can no longer be met.
function missionState(m,r){
  const units=game.units.filter(u=>!u.scout),point=game.scenarioState?.points?.[r.target],alive=units.some(u=>u.side===r.side&&u.n>0);
  if(r.type==='capture')return point?.owner===r.side&&point.captured[r.side]>=r.seconds?'done':point?.progress[r.side]>0?'active':'';
  if(r.type==='protect')return point?.lost[r.side]?'failed':game.time>=r.seconds?'done':'';
  if(r.type==='delay')return game.time>=r.seconds&&alive?'done':'';
  if(r.type==='strength_at_most'){
    const initial=m.scenario.units.filter(u=>u.side===r.side).reduce((t,u)=>t+u.n,0);
    return initial>0&&units.filter(u=>u.side===r.side).reduce((t,u)=>t+Math.max(0,u.n),0)<=initial*r.ratio?'done':'';
  }
  if(r.type==='eliminate_all')return alive?'':'done';
  if(r.type==='eliminate_unit')return units.find(u=>u.id===r.target)?.n<=0?'done':'';
  return '';
}
const originalSuggestions=suggestionsFor;suggestionsFor=function(own,acceptedOwn,previous,arrival,accepted){
if(!activeScenario||own?.engaged||own?.routing||own?.task==='regroupWait')return originalSuggestions(own,acceptedOwn,previous,arrival,accepted);
const m=activeScenario,mission=m.scenario.victory.find(r=>['capture','protect','delay'].includes(r.type)&&r.side===0);if(!mission)return originalSuggestions(own,acceptedOwn,previous,arrival,accepted);
return {advice:_t('field.advice.1',{missionText:missionText(m,mission)})};
};
const originalRefresh=refresh;refresh=function(){originalRefresh();if(activeScenario){$('#split').disabled=true;$('#split-note').textContent=_t('field.textContent.1');}};
function scenarioBriefing(){const own=game.units.filter(u=>u.side===0&&!u.scout),enemy=game.units.filter(u=>u.side===1&&!u.scout);const total=list=>list.reduce((t,u)=>t+u.n,0);const report=_t('field.scenarioBriefing.report.1',{name:activeScenario.name,length:own.length,total:total(own),length2:enemy.length,total2:total(enemy)});return makeEntry({kind:_t('field.scenarioBriefing.kind.1'),title:_t('field.scenarioBriefing.1'),important:true,observedAt:0,report,lines:campaignFieldOptions.adjutant==='nagakute'?[_t('field.scenarioBriefing.lines.1')]:[vagueFigures(report),_t('field.scenarioBriefing.lines.4',{extra:(activeScenario.scenario.victoryMode==='all'?_t('field.scenarioBriefing.lines.2'):_t('field.scenarioBriefing.lines.3')),join:activeScenario.scenario.victory.map(r=>missionText(activeScenario,r)).join('；')}),_t('field.scenarioBriefing.lines.5',{extra:(activeScenario.scenario.defeatMode==='all'?_t('field.scenarioBriefing.lines.2'):_t('field.scenarioBriefing.lines.3')),join:activeScenario.scenario.defeat.map(r=>missionText(activeScenario,r)).join('；')})],meta:_t('field.scenarioBriefing.meta.1')});}
function applyScenario(data){const m=MAP.fromJSON(data);m.scenario??=SCENARIO.defaults(m);const errors=MAP.validate(m).filter(p=>p.level==='error');if(errors.length)throw new Error(errors[0].msg);
$('#scenario-error').textContent='';$('#start-scenario-error').textContent='';activeScenario=m;
const uiStyle=campaignFieldOptions.uiStyle??(['ukiyo-e','bohemian'].includes(m.style)?m.style:null);
if(uiStyle)document.body.dataset.uiStyle=uiStyle;else delete document.body.dataset.uiStyle;
for(const side of [0,1])Object.assign(bases[side],SCENARIO.world(m,m.objects.find(o=>o.type==='base'+side)));
for(const key of Object.keys(places))delete places[key];for(const o of m.objects){const key=o.type==='base0'?'camp':o.type==='base1'?'enemy-camp':'point:'+o.id;places[key]={...SCENARIO.world(m,o),label:o.name};}
roadPaths.splice(0);$('#start-card').hidden=true;setStyle(['bohemian','song-ink'].includes(uiStyle)?'wargame':(uiStyle||['ancient-japan','ukiyo-e'].includes(m.style))?'ancient-japan':'wargame',false);init();setMapMode('big');$('#scenario-summary').textContent=_t('field.applyScenario.textContent.1',{name:m.name,join:m.scenario.victory.map(r=>SCENARIO.describe(m,r)).join('；'),join2:m.scenario.defeat.map(r=>SCENARIO.describe(m,r)).join('；'),timeLimit:m.scenario.timeLimit,value:{win:_t('field.textContent.win.1'),lose:_t('field.textContent.lose.1'),draw:_t('field.textContent.draw.1')}[m.scenario.timeout]});for(const b of document.querySelectorAll('[data-units]'))b.disabled=true;}
function restoreDefaultScenario(){activeScenario=null;campaignFieldOptions={};dispatchEvent(new Event('battle-interlude-ready'));loadScenarioArtwork();delete document.body.dataset.uiStyle;originalWorld.bases.forEach((b,i)=>Object.assign(bases[i],b));for(const key of Object.keys(places))delete places[key];Object.assign(places,JSON.parse(JSON.stringify(originalWorld.places)));roadPaths.splice(0,roadPaths.length,...originalWorld.roads.map(p=>p.map(v=>({...v}))));for(const b of document.querySelectorAll('[data-units]'))b.disabled=false;$('#scenario-summary').textContent=_t('field.restoreDefaultScenario.textContent.1');$('#split-note').textContent=_t('field.restoreDefaultScenario.textContent.2');init();}
function chooseScenario(){const input=document.createElement('input');input.type='file';input.accept='.json,application/json';input.onchange=async()=>{if(!input.files[0])return;try{applyScenario(JSON.parse(await input.files[0].text()));closeSheet(false);}catch(e){const message=_t('field.onchange.message.1',{message:e.message});$('#scenario-error').textContent=message;$('#start-scenario-error').textContent=message;toast(message);}};input.click();}
$('#load-scenario').onclick=chooseScenario;$('#start-load-scenario').onclick=chooseScenario;$('#reset-scenario').onclick=restoreDefaultScenario;

// The campaign hosts this same battle page in an iframe.
window.DispatchBattle = {
  start(map, options={}) {
    bonampakMergedReady=false;tablePushHand=null;tablePushProfile=null;
    $('#stage').style.removeProperty('--bonampak-merged-map');$('#stage').style.removeProperty('--bonampak-clean-board');
    delete document.body.dataset.tablePlatform;$('#stage').style.removeProperty('--table-platform-photo');
    campaignFieldOptions=options;responsivePlatformImages=null;
    loadScenarioArtwork(options);
    document.body.dataset.campaign = '';
    closeSheet(false);
    if(options.adjutant)setAdjutant(options.adjutant,false);
    applyScenario(map);
    if(options.showObjective)setMapMode('mini');
    closeSheet(false);
    dispatchEvent(new Event('battle-interlude-ready'));
    // The host must not expose the canvas while its illustrated map is still loading.
    // A failed image is settled too, so the original terrain remains a usable fallback.
    const images=[bohemianPaper,bohemianSprites,scenarioBattleIcons,scenarioPieces].filter(Boolean);
    // Pre-decode physical report textures and composite the existing artwork before exposing the board.
    const tabletopArt={},tableTheme=document.body.dataset.tableTheme;
    if(TABLE_PLATFORM_SAFE[tableTheme]){
      const img=new Image();img.src='../campaign/scenarios/'+tableTheme+'/art/table/field-platform-baked.webp?v=table-fans4';
      images.push(img);tabletopArt.platform=img;
    }
    if(RESPONSIVE_TABLE_ART[tableTheme])for(const kind of ['wide','tall']){const img=new Image();img.src='../campaign/scenarios/'+tableTheme+'/art/table/field-platform-responsive-'+kind+'.webp?v='+(tableTheme==='nagakute'?'3':'4');images.push(img);tabletopArt[kind]=img;}
    if(TABLE_PUSH_PROFILES[tableTheme]){
      tablePushProfile=TABLE_PUSH_PROFILES[tableTheme];
      tablePushHand=new Image();tablePushHand.src='../campaign/scenarios/'+tableTheme+'/art/table/karin-push-hand.webp';images.push(tablePushHand);
    }
    if(tableTheme==='bonampak'){
      for(const name of ['letters','note-a','note-b','note-c','rolled-top','tag','order','copal-smoke','mural-fragment-v11','field-board','karin-wave-a','karin-wave-b']){
        const img=new Image();img.src='../campaign/scenarios/bonampak/art/table/'+name+'.webp'+(name.startsWith('karin-wave-')?'?v=table22':'');images.push(img);tabletopArt[name]=img;
      }
    }
    if(document.body.dataset.tableTheme==='kawanakajima'){
      for(const name of ['letters','note-a','note-b','note-c','rolled-top','tag','order','map-paper-edge','field-board','field-ground-dawn','karin-wave-a-v18','karin-wave-b-v18']){
        const img=new Image();img.src='../campaign/scenarios/kawanakajima/art/table/'+name+'.webp'+(name.startsWith('karin-wave-')?'?v=table19':'');images.push(img);tabletopArt[name]=img;
      }
    }
    const finalFive=['nagakute','sudomer-1420','hastings','manzikert-1071','diaoyucheng-1259'];
    if(finalFive.includes(tableTheme)){
      const edge=tableTheme==='manzikert-1071'?'map-mosaic-edge':'map-paper-edge';
      for(const name of ['letters','note-a','note-b','note-c','rolled-top','tag','order',edge,'field-board','field-ground','karin-wave-a','karin-wave-b']){
        const img=new Image();img.src='../campaign/scenarios/'+tableTheme+'/art/table/'+name+'.webp';images.push(img);tabletopArt[name]=img;
      }
    }
    return Promise.allSettled(images.map(img=>img.decode())).then(()=>{
      if(campaignFieldOptions!==options)return;
      if(RESPONSIVE_TABLE_ART[tableTheme])responsivePlatformImages={wide:tabletopArt.wide,tall:tabletopArt.tall,fallback:tabletopArt.platform};
      if(tabletopArt.platform?.naturalWidth||RESPONSIVE_TABLE_ART[tableTheme]&&(tabletopArt.wide?.naturalWidth||tabletopArt.tall?.naturalWidth)){
        $('#stage').style.setProperty('--table-platform-photo','url("'+(tabletopArt.platform?.naturalWidth?tabletopArt.platform:tabletopArt.wide?.naturalWidth?tabletopArt.wide:tabletopArt.tall).src+'")');
        document.body.dataset.tablePlatform='1';
      }
      if(tabletopArt['field-board']){
        // The new physical boards have true alpha on disk; retain the legacy cleanup for the two pilot themes.
        if(!finalFive.includes(tableTheme)){
          try{bonampakComposeBoard(tabletopArt['field-board']);}catch(e){console.warn('Table alpha fallback',e);}
        }
        try{bonampakComposeMural(tabletopArt['map-paper-edge']||tabletopArt['map-mosaic-edge']||tabletopArt['mural-fragment-v11'],bohemianPaper,!!tabletopArt['map-paper-edge']);}catch(e){console.warn('Map surface compositing fallback',e);}
      }
      scenarioTerrainCache.map=null;
      if(RESPONSIVE_TABLE_ART[tableTheme])layout();
      draw();
    });
  },
  startReplay() {
    if (game.over && !game.reveal) toggleReplay();
  }
};
