(function(root){
'use strict';
const t=(key,p)=>root.I18N?.t('story-flow.'+key,p)||key+(p?' '+JSON.stringify(p):'');
const id=/^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/;
const storyPath=/^stories\/[a-zA-Z0-9_-]+\.json$/;
const outcomes=['win','lose','draw'];
const edges=n=>n.type==='if'?[n.then,n.else]:n.type==='end'?[]:[n.next];
function validate(flow,catalog){
 const errors=[],err=(key,p)=>errors.push(t(key,p));
 if(!flow||flow.format!=='dispatch-story-flow'||flow.version!==1||!id.test(flow.id||'')||!Array.isArray(flow.nodes)||!flow.nodes.length||flow.nodes.length>128){err('invalidFlow');return errors;}
 const nodes=new Map(),catalogIds=new Set((catalog||[]).map(x=>x.id));
 for(const n of flow.nodes){if(!n||!id.test(n.id||'')||nodes.has(n.id)){err('invalidId',{id:n?.id||''});continue;}nodes.set(n.id,n);}
 if(!nodes.has(flow.start))err('invalidStart');
 for(const n of nodes.values()){
  if(!['avg','campaign','if','end'].includes(n.type)){err('invalidType',{id:n.id});continue;}
  if(n.type==='avg'&&!storyPath.test(n.story||''))err('invalidStory',{id:n.id});
  if(n.type==='campaign'&&!catalogIds.has(n.campaignId))err('invalidCampaign',{id:n.id});
  if(n.type==='if'&&(nodes.get(n.campaignNode)?.type!=='campaign'||!outcomes.includes(n.equals)))err('invalidCondition',{id:n.id});
  for(const dest of edges(n))if(!nodes.has(dest))err('invalidEdge',{id:n.id,dest:dest||''});
 }
 const seen=new Set(),visiting=new Set();
 function visit(key){if(visiting.has(key)){err('cycle',{id:key});return;}if(seen.has(key)||!nodes.has(key))return;visiting.add(key);for(const next of edges(nodes.get(key)))visit(next);visiting.delete(key);seen.add(key);}
 visit(flow.start);
 for(const key of nodes.keys())if(!seen.has(key))err('unreachable',{id:key});
 if(![...nodes.values()].some(n=>seen.has(n.id)&&n.type==='end'))err('noEnd');
 for(const n of nodes.values())if(n.type==='if'&&nodes.get(n.campaignNode)?.type==='campaign'){
  const checked=new Set();
  function bypass(key){if(key===n.campaignNode||checked.has(key)||!nodes.has(key))return false;if(key===n.id)return true;checked.add(key);return edges(nodes.get(key)).some(bypass);}
  if(bypass(flow.start))err('invalidCondition',{id:n.id});
 }
 return errors;
}
function node(flow,id){return flow.nodes.find(n=>n.id===id);}
function resolve(flow,state){
 let next=node(flow,state.nodeId);
 for(let guard=0;next?.type==='if'&&guard<128;guard++){
  const equal=state.results[next.campaignNode]?.outcome===next.equals;
  next=node(flow,equal?next.then:next.else);
 }
 if(!next||next.type==='if')throw Error(t('invalidFlow'));
 return next;
}
function advance(flow,state,completedId,result){
 const current=node(flow,state.nodeId);
 if(!current||current.id!==completedId||!['avg','campaign'].includes(current.type))throw Error(t('invalidTransition'));
 const results={...state.results},flags={...state.flags};
 if(current.type==='campaign'){
  if(!outcomes.includes(result?.outcome))throw Error(t('invalidTransition'));
  results[current.id]={outcome:result.outcome,message:String(result.message||'')};
  flags.lastOutcome=result.outcome;
 }else if(result?.flags&&typeof result.flags==='object'){
  for(const [key,value] of Object.entries(result.flags))if(id.test(key)&&!['__proto__','constructor','prototype','lastOutcome'].includes(key)&&['string','number','boolean'].includes(typeof value))flags[key]=value;
 }
 const next={...state,nodeId:current.next,results,flags};next.nodeId=resolve(flow,next).id;return next;
}
function initial(flow){let s={flowId:flow.id,version:flow.version,nodeId:flow.start,flags:{},results:{}};s.nodeId=resolve(flow,s).id;return s;}
function validSave(flow,s){
 return !!(s&&s.flowId===flow.id&&s.version===flow.version&&node(flow,s.nodeId)&&node(flow,s.nodeId).type!=='if'&&s.flags&&typeof s.flags==='object'&&!Array.isArray(s.flags)&&s.results&&typeof s.results==='object'&&!Array.isArray(s.results)&&Object.entries(s.results).every(([k,v])=>node(flow,k)?.type==='campaign'&&outcomes.includes(v?.outcome)));
}
// What "initialise" removes: progress and story bookmarks. Preferences and editor drafts stay.
const isProgressKey=k=>/^(stg-story-flow-(save|started)-v1(-draft)?$|stg-tutorial-seen-v1$|stg-player-name-v1$|campaign-story-|dispatch-avg-save:)/.test(k);
// The protagonist's name, chosen at New Game. Story text writes it as {hero}.
const NAME_KEY='stg-player-name-v1',DEFAULT_NAME='\u5b99',NAME_MAX=8;
const cleanName=v=>[...String(v??'').replace(/[\u0000-\u001f{}<>]/g,'').trim()].slice(0,NAME_MAX).join('').trim();
function applyName(story,name){
 const hero=cleanName(name)||DEFAULT_NAME;
 const walk=v=>typeof v==='string'?v.split('{hero}').join(hero):Array.isArray(v)?v.map(walk):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,walk(x)])):v;
 const out=walk(story);
 for(const [key,c] of Object.entries(out.characters||{}))if(key.startsWith('player'))c.name=hero;
 return out;
}
const api={NAME_KEY,DEFAULT_NAME,NAME_MAX,cleanName,applyName,isProgressKey,validate,node,resolve,advance,initial,validSave,edges,storyPath};
if(typeof module==='object'&&module.exports)module.exports=api;else root.FlowModel=api;
})(typeof globalThis!=='undefined'?globalThis:this);
