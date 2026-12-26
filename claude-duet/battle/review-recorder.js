/* Optional post-battle review capture. Active only for a campaign that opts in. */
(() => {
'use strict';
let recording=null;
const round=n=>Math.round(n*10)/10;
const active=()=>!!(game&&activeScenario&&campaignFieldOptions.reviewCapture);
function current(){
 if(!active())return null;
 if(recording?.owner!==game)recording={owner:game,knowledge:[],reports:[],decisions:[],pointEvents:[],owners:{},key:''};
 return recording;
}
const concise=(c)=>({id:c.id,x:Math.round(c.x),y:Math.round(c.y),at:round(c.at||0),n:Math.round(c.n),task:c.task,holding:!!c.holding,unknown:!!c.nUnknown});
function captureKnowledge(){
 const r=current();if(!r)return;
 const own=Object.values(game.own[0]).map(concise),known=Object.values(game.intel[0]).map(concise),key=JSON.stringify([known,own]);
 if(r.key===key)return;r.key=key;
 const item={time:round(game.time),known,own};
 if(r.knowledge.at(-1)?.time===item.time)r.knowledge[r.knowledge.length-1]=item;else r.knowledge.push(item);
}
function checkPoints(){
 const r=current();if(!r)return;
 for(const [id,state] of Object.entries(game.scenarioState?.points||{})){
  const previous=Object.hasOwn(r.owners,id)?r.owners[id]:(activeScenario.objects.find(o=>o.id===id)?.type==='base0'?0:activeScenario.objects.find(o=>o.id===id)?.type==='base1'?1:null);
  if(previous!==state.owner&&state.owner!==null)r.pointEvents.push({time:round(game.time),id,side:state.owner});
  r.owners[id]=state.owner;
 }
}
const oldRecord=recordHistory;
recordHistory=function(){oldRecord();const r=current();if(!r)return;if(!r.knowledge.length)captureKnowledge();checkPoints();};
const oldDeliver=deliver;
deliver=function(side,own,contacts){const result=oldDeliver(side,own,contacts);if(side===0)captureKnowledge();return result;};
const oldIssue=issue;
issue=function(u,target,task,routeMode){const r=current(),known=r&&u?.side===0?Object.values(game.intel[0]).map(concise):null;const ok=oldIssue(u,target,task,routeMode);if(ok&&r&&u.side===0)r.decisions.push({time:round(game.time),id:u.id,target:{x:Math.round(target.x),y:Math.round(target.y)},task,known});return ok;};
const oldLog=log;
log=function(message,options={}){oldLog(message,options);const r=current(),e=options.entry;if(r&&e&&!e.chat)r.reports.push({time:round(game.time),observedAt:e.observedAt==null?null:round(e.observedAt),kind:e.kind,title:e.title,where:e.where?{x:Math.round(e.where.x),y:Math.round(e.where.y)}:null,report:e.report||e.text,unitId:e.unitId||null,important:e.important});};
function exportFixture(){
 const r=current();if(!r||!game.over||!game.history.length)return null;
 captureKnowledge();checkPoints();
 const samples=[],stride=REPLAY_STRIDE,meta=game.units.map(u=>({id:u.id,side:u.side,scout:u.scout,name:name(u.id),initial:game.startN[u.id]??u.initialN??u.n}));
 const special=new Set([...r.knowledge,...r.reports,...r.decisions,...r.pointEvents].map(x=>round(x.time)));
 let previous=null,nextSample=0;
 for(const [i,h] of game.history.entries()){
  const t=round(h.time),changed=previous&&meta.some((u,j)=>{const k=j*stride;return (h.data[k+4]&23)!==(previous[k+4]&23)||h.data[k+5]!==previous[k+5];});
  if(i===0||i===game.history.length-1||t>=nextSample||changed||special.has(t)){
   const data=meta.flatMap((u,j)=>{const k=j*stride;return [Math.round(h.data[k]??0),Math.round(h.data[k+1]??0),Math.round(h.data[k+2]??0),Math.round(h.data[k+3]??0),(h.data[k+4]??0)&23,h.data[k+5]??-1];});
   if(samples.at(-1)?.[0]===t)samples[samples.length-1]=[t,data];else samples.push([t,data]);
   if(t>=nextSample)nextSample=t+5;
  }
  previous=h.data;
 }
 return {schema:2,fixtureType:'live battle replay',title:activeScenario.name,theme:document.body.dataset.campaignTheme||document.body.dataset.uiStyle||'default',duration:round(game.time),outcome:game.scenarioOutcome||null,result:game.result||'',units:meta,points:activeScenario.objects.map(o=>({id:o.id,name:o.name,type:o.type,objective:activeScenario.scenario.victory.some(v=>v.target===o.id),...SCENARIO.world(activeScenario,o)})),decisions:r.decisions,reportLog:r.reports,intelTimeline:r.knowledge,pointEvents:r.pointEvents,samples,art:{map:campaignFieldOptions.mapArt,pieces:campaignFieldOptions.pieces,portrait:campaignFieldOptions.portrait}};
}
window.DispatchReview={exportFixture};
})();
