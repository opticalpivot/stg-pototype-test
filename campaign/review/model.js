'use strict';
if(typeof require==='function'){require('../../shared/i18n/i18n.js');require('../../shared/i18n/zh-Hant/review.js');}
var _t=(key,params)=>globalThis.I18N.t(key,params);
(function(g){
 const clock=t=>String(Math.floor(Math.max(t,0)/60)).padStart(2,'0')+':'+String(Math.floor(Math.max(t,0)%60)).padStart(2,'0');
 const lastAt=(rows,t,get=x=>x.time)=>{let l=0,h=rows.length-1;while(l<h){const m=Math.ceil((l+h)/2);if(get(rows[m])<=t+1e-6)l=m;else h=m-1;}return rows[l];};
 const row=(f,t)=>lastAt(f.samples,t,x=>x[0]);
 function frame(f,t){
  const a=row(f,t),idx=f.samples.indexOf(a),b=f.samples[Math.min(idx+1,f.samples.length-1)],w=b[0]>a[0]?Math.max(0,Math.min(1,(t-a[0])/(b[0]-a[0]))):0;
  return f.units.map((u,i)=>{const k=6*i,x=a[1],y=b[1];return {...u,x:x[k]+(y[k]-x[k])*w,y:x[k+1]+(y[k+1]-x[k+1])*w,n:x[k+2],morale:x[k+3],flags:x[k+4],task:x[k+5]};});
 }
 const knowledge=(f,t)=>lastAt(f.intelTimeline,t);
 const nearest=(f,p)=>[...f.points].sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))[0]?.name||_t('review.nearest.1');
 const approx=n=>Math.round(n/100)*100;
 const delta=s=>{let n=Math.round(s);return n>=60?_t('review.delta.1',{n:Math.floor(n/60),value:n%60}):_t('review.delta.2',{n});};
 const name=(f,id)=>f.units.find(u=>u.id===id)?.name||id;
 const choice=(label,reply)=>({label,reply});
 // Variation: the same record with the same f.variation tells the same story; the player page draws a new one each time.
 const hash=s=>{let h=2166136261;for(const c of String(s)){h^=c.codePointAt(0);h=Math.imul(h,16777619);}h^=h>>>15;h=Math.imul(h,2246822519);return (h^(h>>>13))>>>0;};
 const seedOf=f=>f.variation??f.duration;
 // Every line has several phrasings (an array in the table); consecutive i never repeat until the pool is used up.
 const lines=(key,params)=>[].concat(_t('review.'+key,params));
 const say=(f,key,i=0,params={})=>{const pool=lines(key,params);return pool[(hash(seedOf(f)+'|'+key)+i)%pool.length];};
 const shuffled=(f,list,key)=>list.map((v,i)=>[hash(seedOf(f)+'|'+key+'|'+i),v]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
 const foe=(f,id)=>f.units.find(u=>u.id===id)?.name||_t('review.foe',{n:id.slice(1)});
 const troopsOf=(f,side)=>f.units.filter(u=>u.side===side&&!u.scout);
 const orders=f=>(f.decisions||[]).filter(d=>troopsOf(f,0).some(u=>u.id===d.id));
 // When did the headquarters table first show this unit fighting or breaking? null: it never arrived.
 const heardAt=(f,id,task,since)=>f.intelTimeline.find(k=>k.time>=since-.5&&(k.own||[]).some(r=>r.id===id&&r.task===task))?.time??null;
 // How this battle was played, read only from what was recorded.
 function profile(f){
  const troops=troopsOf(f,0),list=orders(f),later=list.filter(d=>d.time>=30),opening=list.filter(d=>d.time<30&&typeof d.target==='object');
  const firstNews=f.intelTimeline.find(k=>k.known.length)?.time??null,firstOrder=list[0]?.time??null;
  let width=null;for(const a of opening)for(const b of opening)width=Math.max(width??0,Math.hypot(a.target.x-b.target.x,a.target.y-b.target.y));
  const last=f.samples.at(-1)[1],first=f.samples[0][1];
  let start=0,end=0;f.units.forEach((u,i)=>{if(u.side===0&&!u.scout){start+=first[6*i+2];end+=last[6*i+2];}});
  const quiet=troops.filter(u=>{const i=f.units.indexOf(u);return f.samples.every(s=>!(s[1][6*i+4]&1));});
  const holds=list.filter(d=>d.task==='hold').length,pulls=list.filter(d=>d.task==='disengage').length;
  const style=!list.length?'none':later.length>=6?'busy':pulls||holds>=2?'careful':firstNews!==null&&firstOrder>=firstNews?'scout':later.length<=1?'steady':'active';
  return {style,formation:width===null?null:width<=60?'together':width>=130?'spread':null,later:later.length,holds,pulls,quiet,loss:start?1-end/start:0,firstNews,firstOrder};
 }
 // Event analysis is independent of the UI. Text providers can later be replaced by per-scenario/affection packs.
 function events(f){
  const out=[],seen=new Set(),near=(a,b,d=33)=>Math.hypot(a.x-b.x,a.y-b.y)<=d,count={};
  const add=(key,e,params)=>{if(seen.has(key))return;seen.add(key);const kind=e.say||e.type;count[kind]=(count[kind]||0)+1;out.push({...e,text:say(f,kind,count[kind],params)});};
  const troops=f.units.filter(u=>!u.scout),index=new Map(f.units.map((u,i)=>[u.id,i]));
  let prev=null;
  for(const [time,data] of f.samples){
   const rows=troops.map(u=>{const k=index.get(u.id)*6;return {...u,x:data[k],y:data[k+1],n:data[k+2],flags:data[k+4],task:data[k+5]};});
   for(const u of rows.filter(u=>u.side===0&&u.n>0)){
    const prior=prev?.find(v=>v.id===u.id),foes=rows.filter(v=>v.side===1&&v.n>0&&!(v.flags&6)&&near(u,v));
    if((u.flags&1)&&!(prior?.flags&1)){
     const v=foes[0];add('combat:'+u.id,{time,type:'combat',focus:[u.id,...(v?[v.id]:[])],unit:u.id},{name:u.name});
    }
    if(u.flags&1){const enemies=foes.filter(v=>v.flags&1);for(let i=0;i<enemies.length;i++)for(let j=i+1;j<enemies.length;j++){
     const a=enemies[i],b=enemies[j],ax=a.x-u.x,ay=a.y-u.y,bx=b.x-u.x,by=b.y-u.y,den=Math.hypot(ax,ay)*Math.hypot(bx,by);
     if(den>0&&(ax*bx+ay*by)/den<-.25)add('flank:'+u.id,{time,type:'flank',focus:[u.id,a.id,b.id],unit:u.id},{name:u.name});
    }}
    if((u.flags&2)&&!(prior?.flags&2))add('route:'+u.id,{time,type:'route',focus:[u.id],unit:u.id},{name:u.name});
    if(u.task===13&&prior?.task!==13)add('return:'+u.id,{time,type:'return',focus:[u.id],unit:u.id,n:u.n},{name:u.name,approx:approx(u.n)});
    if(prev&&time>20&&!(u.flags&6))for(const p of f.points.filter(p=>(p.type==='place'||p.id.startsWith('point:')))){
     if(near(u,p,26)&&prior&&!near(prior,p,26))add('arrival:'+u.id+':'+p.id,{time,type:'arrival',focus:[u.id],unit:u.id,point:p.id},{name:u.name,place:p.name});
    }
   }
   for(const u of rows.filter(u=>u.side===1&&u.n>0&&(u.flags&2))){
    if(prev&&!(prev.find(v=>v.id===u.id)?.flags&2))add('foeRoute:'+u.id,{time,type:'foeRoute',focus:[u.id]},{name:foe(f,u.id)});
   }
   prev=rows;
  }
  for(const p of f.pointEvents||[]){const point=f.points.find(o=>o.id===p.id);if(!point)continue;add('capture:'+p.id+':'+p.time,{time:p.time,type:'capture',say:p.side===0?'captureOurs':'captureTheirs',focus:[],point:{x:point.x,y:point.y},title:point.name,side:p.side},{name:point.name});}
  // The letters themselves: how long after a fight or a rout the news reached the table.
  for(const e of out.filter(e=>e.type==='combat'||e.type==='route')){
   const at=heardAt(f,e.unit,e.type==='combat'?'melee':'routed',e.time);e.heard=at;
   if(at!==null&&at-e.time>=25)add('letter:'+e.type+':'+e.unit,{time:at,type:'letter',focus:[e.unit],unit:e.unit,lag:at-e.time},{name:name(f,e.unit),delta:delta(at-e.time)});
  }
  for(const k of f.intelTimeline){const c=k.known.find(r=>r.at>0&&k.time-r.at>25);if(c){add('old-intel',{time:k.time,type:'intel',say:'old-intel',focus:[c.id],old:c},{delta:delta(k.time-c.at)});break;}}
  return out.filter(e=>e.time>0&&e.time<=f.duration).sort((a,b)=>a.time-b.time);
 }
 const priority={intel:8,letter:9,capture:9,flank:9,combat:6,return:6,route:5,foeRoute:5,arrival:3};
 // Every question is about one concrete moment of this battle, and both replies answer from the record.
 function candidates(f,all){
  const out=[],prof=profile(f),list=orders(f);
  const ask=(topic,time,score,lines,replies,extra={})=>out.push({id:topic+':'+Math.round(time),time:Math.max(1,Math.min(f.duration,time)),type:topic,score,focus:[],lines,choices:replies.map(([label,reply])=>choice(label,reply)),...extra});
  const pair=(key,params,replyKeys)=>lines(key+'.labels',params).map((label,i)=>[label,say(f,replyKeys[i],0,params)]);
  // The order with the most to talk about: a later one, given while there was old news of the enemy.
  const order=[...list].sort((a,b)=>(b.time>=30)-(a.time>=30)||(b.known?.length?1:0)-(a.known?.length?1:0)||hash(seedOf(f)+a.time+a.id)-hash(seedOf(f)+b.time+b.id))[0];
  if(order){
   const c=[...(order.known||[])].filter(c=>c.id.startsWith('e')).sort((a,b)=>b.at-a.at)[0],params={name:name(f,order.id)};
   let replies;
   if(!c){replies=['order.blind.guess','order.blind.wait'];}
   else{
    const real=frame(f,order.time).find(u=>u.id===c.id),moved=real&&Math.hypot(real.x-c.x,real.y-c.y)>50;
    Object.assign(params,{foe:foe(f,c.id),delta:delta(Math.max(0,order.time-c.at))});
    replies=moved?['order.moved.trust','order.moved.doubt']:['order.same.trust','order.same.doubt'];
   }
   ask('order',order.time,order.time>=30?10:c?7:5,[say(f,'order.ask',0,params),say(f,c?'order.table':'order.empty',0,params)],pair(c?'order':'order.blind',params,replies),{focus:[order.id],view:'known'});
  }
  // The fight whose news was slowest to arrive.
  const fights=all.filter(e=>e.type==='combat').sort((a,b)=>(b.heard===null?1e9:b.heard-b.time)-(a.heard===null?1e9:a.heard-a.time));
  if(fights.length){
   const e=fights[0],params={name:name(f,e.unit),delta:e.heard===null?'':delta(e.heard-e.time)};
   const kind=e.heard===null?'heard.never':e.heard-e.time>=25?'heard.late':'heard.quick';
   ask('heard',e.time,kind==='heard.quick'?5:9,[say(f,'heard.ask',0,params)],pair('heard',params,[kind+'.yes',kind+'.no']),{focus:[e.unit]});
  }
  const rout=all.find(e=>e.type==='route');
  if(rout&&rout.heard!==null){
   const acted=list.some(d=>d.id!==rout.unit&&d.time>=rout.time&&d.time<=(rout.heard??rout.time)+90),params={name:name(f,rout.unit)};
   ask('rout',rout.time,8,[say(f,'rout.ask',0,params)],pair('rout',params,acted?['rout.acted.help','rout.acted.safe']:['rout.still.help','rout.still.safe']),{focus:[rout.unit]});
  }
  const back=all.find(e=>e.type==='return');
  if(back){
   const again=list.some(d=>d.id===back.unit&&d.time>back.time),params={name:name(f,back.unit),approx:approx(back.n)};
   ask('back',back.time,7,[say(f,'back.ask',0,params)],pair('back',params,again?['back.again.out','back.again.rest']:['back.stayed.out','back.stayed.rest']),{focus:[back.unit]});
  }
  const lost=all.find(e=>e.type==='capture'&&e.side===1),won=all.find(e=>e.type==='capture'&&e.side===0&&e.time>60);
  for(const [e,key,score] of [[lost,'lost',8],[won,'won',6]])if(e){const params={name:e.title};ask(key,e.time,score,[say(f,key+'.ask',0,params)],pair(key,params,[key+'.a',key+'.b']),{point:e.point});}
  if(prof.formation&&troopsOf(f,0).length>1){
   const at=Math.min(f.duration*.25,Math.max(30,(prof.firstOrder??0)+45));
   ask('formation',at,6,[say(f,prof.formation+'.ask')],pair(prof.formation,{},[prof.formation+'.a',prof.formation+'.b']),{focus:troopsOf(f,0).map(u=>u.id)});
  }
  if(prof.quiet.length&&prof.quiet.length<troopsOf(f,0).length){const u=prof.quiet[0];ask('reserve',f.duration*.7,7,[say(f,'reserve.ask',0,{name:u.name})],pair('reserve',{},['reserve.a','reserve.b']),{focus:[u.id]});}
  if(prof.firstNews!==null&&prof.firstOrder!==null){const early=prof.firstOrder<prof.firstNews;ask(early?'early':'waited',prof.firstNews,6,[say(f,(early?'early':'waited')+'.ask')],pair(early?'early':'waited',{},early?['early.a','early.b']:['waited.a','waited.b']));}
  const old=all.find(e=>e.type==='intel');
  if(old)ask('intel',old.time,6,[old.text,say(f,'intel.ask')],pair('intel',{},['intel.a','intel.b']),{old:old.old,focus:old.focus});
  return out;
 }
 function derive(f){
  const all=events(f),gap=Math.min(150,Math.max(40,f.duration*.09));
  // Weighty moments first; the variation decides between moments of similar weight.
  const ranked=candidates(f,all).map(q=>({q,w:q.score+hash(seedOf(f)+'|pick|'+q.type)%400/100})).sort((a,b)=>b.w-a.w);
  const limit=Math.min(3,Math.max(2,Math.floor(f.duration/300))),output=[];
  for(const {q} of ranked){
   if(output.length>=limit)break;
   if(output.every(e=>Math.abs(e.time-q.time)>=gap))output.push(q);
  }
  // One question about the place itself, from the scenario pack.
  const pack=shuffled(f,(f.reviewPack?.questions||[]).filter(q=>q.prompt&&Array.isArray(q.choices)&&q.choices.length>=2),'pack')[0];
  if(pack&&f.duration>=90){
   const time=shuffled(f,[.18,.32,.48,.58,.68,.82],'when').map(n=>Math.round(f.duration*n)).find(t=>t>=25&&t<=f.duration-15&&output.every(e=>Math.abs(e.time-t)>=Math.min(130,Math.max(30,f.duration*.1))));
   if(time!==undefined)output.push({id:'scenario:0',time,type:'scenario',focus:[],lines:[pack.prompt],choices:pack.choices});
  }
  return output.sort((a,b)=>a.time-b.time);
 }
 function ambient(f){
  const questions=derive(f),all=events(f),first=String(f.theme||'').startsWith('nagakute');
  const result=[],gap=Math.min(120,Math.max(75,f.duration/20));
  const usable=all.filter(e=>!questions.some(q=>Math.abs(q.time-e.time)<gap*.4));
  for(const e of [...usable].sort((a,b)=>(priority[b.type]||0)-(priority[a.type]||0)||a.time-b.time)){
   if(result.length>=24)break;
   if(result.every(r=>Math.abs(r.time-e.time)>=gap*.75))result.push(e);
  }
  // Quiet stretches: place talk from the scenario, then talk that fits how close the two are.
  const talk=[...shuffled(f,(f.reviewPack?.ambient||[]).filter(s=>typeof s==='string'&&s.trim()),'place').slice(0,5),...shuffled(f,lines(first?'chat.first':'chat.later'),'chat').slice(0,5)];
  const mixed=shuffled(f,talk,'mix');
  let i=0;for(let t=gap*.55;t<f.duration-10&&i<mixed.length;t+=gap){
   if(result.length>=28)break;
   if(questions.every(q=>Math.abs(q.time-t)>=gap*.35)&&result.every(r=>Math.abs(r.time-t)>=gap*.7))result.push({time:t,type:'chatter',focus:[],text:mixed[i++]});
  }
  return result.sort((a,b)=>a.time-b.time);
 }
 // Opening and closing words: they depend on how the battle was played and how it ended.
 function narrate(f){
  const p=profile(f),all=events(f),intro=[say(f,'intro.hello'),say(f,'style.'+p.style,0,{count:p.later})],outro=[];
  const outcome=['win','lose'].includes(f.outcome)?f.outcome:'draw';
  outro.push(say(f,'end.'+outcome+(p.loss>=.45?'.heavy':'.light')));
  const slow=all.filter(e=>e.type==='letter').sort((a,b)=>b.lag-a.lag)[0];
  if(slow)outro.push(say(f,'end.slowest',0,{name:name(f,slow.unit),delta:delta(slow.lag)}));
  outro.push(say(f,'end.bye'));
  return {intro,outro};
 }
 if(typeof module==='object'&&module.exports)module.exports={clock,frame,knowledge,events,derive,ambient,narrate,profile};else g.ReviewModel={clock,frame,knowledge,events,derive,ambient,narrate,profile};
})(typeof globalThis!=='undefined'?globalThis:this);
