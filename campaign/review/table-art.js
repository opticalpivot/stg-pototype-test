'use strict';
// Physical review art is independent of the AVG theme and never inferred from translated labels.
(function(g){
 const THEMES=Object.freeze({'nagakute':'nagakute-survey','kawanakajima':'ukiyo-e','sudomer-1420':'bohemian','bonampak':'bonampak','hastings':'hastings','manzikert-1071':'manzikert-1071','diaoyucheng-1259':'diaoyucheng-1259'});
 const ALIGNED=new Set(['nagakute','diaoyucheng-1259']); // field props changed after the original replay artwork
 const EDGES=Object.freeze({'bonampak':'mural-fragment-v11.webp','manzikert-1071':'map-mosaic-edge.webp'});
 const known=id=>typeof id==='string'&&Object.hasOwn(THEMES,id);
 function scenarioId(f){
  if(known(f.scenarioId))return f.scenarioId;
  if(known(f.scenario))return f.scenario;
  for(const src of Object.values(f.art||{})){
   const m=typeof src==='string'&&src.match(/(?:^|\/)scenarios\/([^/]+)\//);
   if(m&&known(m[1]))return m[1];
  }
  return Object.keys(THEMES).find(id=>THEMES[id]===f.theme)||null;
 }
 function assets(f){
  const id=scenarioId(f);if(!id)return null;
  const dir='../scenarios/'+id+'/art/table/';
  return {id,theme:THEMES[id],board:dir+'replay-board.webp'+(ALIGNED.has(id)?'?v=54':''),fallback:dir+(ALIGNED.has(id)?'field-platform-responsive-wide.webp':'field-platform-baked.webp'),paper:dir+'note-a.webp',slat:dir+'field-slat.webp',edge:dir+(EDGES[id]||'map-paper-edge.webp')};
 }
 // A missing texture must never erase the map (in particular, never set a missing CSS mask).
 async function apply(doc,f,image){
  const a=assets(f);if(!a)return;
  const set=(name,url)=>doc.body.style.setProperty(name,'url("'+url+'")');
  doc.body.dataset.reviewScenario=a.id;
  doc.body.dataset.scenarioCursor=a.id;
  doc.body.dataset.theme=a.theme;
  const board=async()=>{if(await image(a.board))set('--replay-board',a.board);else if(await image(a.fallback))set('--replay-board',a.fallback);};
  const paper=async()=>{if(await image(a.paper)){set('--paper-art',a.paper);doc.body.dataset.tablePaper='1';}};
  const slat=async()=>{if(await image(a.slat)){set('--slat-art',a.slat);doc.body.dataset.tableSlat='1';}};
  const edge=async()=>{if(await image(a.edge)){set('--map-edge',a.edge);doc.body.dataset.tableEdge='1';}};
  await Promise.all([board(),paper(),slat(),edge()]);
 }
 // Safe initial-only fallback if there is no simulated record on a test site.
 // It is a frozen deployment from the scenario data, not a fabricated battle.
 function initialFixture(id,title,config,map){
  const stage=config.stages.find(s=>s.type==='battle'),fo=stage.fieldOptions||{};
  const coord=u=>({x:(u.x+.5)*900/map.cols,y:(u.y+.5)*620/map.rows});
  const units=map.scenario.units.map(u=>({id:u.id,name:u.name||u.id,side:u.side,scout:false,initial:u.n}));
  const raw=map.scenario.units.map(u=>({...u,...coord(u)}));
  const data=raw.flatMap(u=>[u.x,u.y,u.n,100,0,0]);
  const points=map.objects.map(o=>({id:o.id,name:o.name,type:o.type,objective:map.scenario.victory.some(v=>v.target===o.id),...coord(o)}));
  const own=raw.filter(u=>u.side===0).map(u=>({id:u.id,x:u.x,y:u.y,at:0,n:u.n,task:'idle',unknown:false}));
  const asset=p=>p?'../'+p:undefined;
  return {scenarioId:id,title,theme:THEMES[id],previewOnly:true,duration:60,units,points,decisions:[],reportLog:[],intelTimeline:[{time:0,known:[],own}],pointEvents:[],samples:[[0,data],[60,data]],art:{map:asset(fo.mapArt),pieces:asset(fo.pieces),portrait:asset(fo.portrait)}};
 }
 if(typeof module==='object'&&module.exports)module.exports={scenarioId,assets,apply,initialFixture,known};else g.ReplayTable={scenarioId,assets,apply,initialFixture,known};
})(typeof globalThis!=='undefined'?globalThis:this);
