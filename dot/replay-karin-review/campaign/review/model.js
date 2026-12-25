'use strict';
(function(g){
 const clock=t=>String(Math.floor(Math.max(t,0)/60)).padStart(2,'0')+':'+String(Math.floor(Math.max(t,0)%60)).padStart(2,'0');
 const lastAt=(rows,t,get=x=>x.time)=>{let l=0,h=rows.length-1;while(l<h){const m=Math.ceil((l+h)/2);if(get(rows[m])<=t+1e-6)l=m;else h=m-1;}return rows[l];};
 const row=(f,t)=>lastAt(f.samples,t,x=>x[0]);
 function frame(f,t){
  const a=row(f,t),idx=f.samples.indexOf(a),b=f.samples[Math.min(idx+1,f.samples.length-1)],w=b[0]>a[0]?Math.max(0,Math.min(1,(t-a[0])/(b[0]-a[0]))):0;
  return f.units.map((u,i)=>{const k=6*i,x=a[1],y=b[1];return {...u,x:x[k]+(y[k]-x[k])*w,y:x[k+1]+(y[k+1]-x[k+1])*w,n:x[k+2],morale:x[k+3],flags:x[k+4],task:x[k+5]};});
 }
 const knowledge=(f,t)=>lastAt(f.intelTimeline,t);
 const nearest=(f,p)=>[...f.points].sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))[0]?.name||'附近';
 const approx=n=>Math.round(n/100)*100;
 const delta=s=>{let n=Math.round(s);return n>=60?Math.floor(n/60)+' 分 '+n%60+' 秒':n+' 秒';};
 const name=(f,id)=>f.units.find(u=>u.id===id)?.name||id;
 const choice=(label,reply)=>({label,reply});
 // Event analysis is independent of the UI. Text providers can later be replaced by per-scenario/affection packs.
 function events(f){
  const out=[],seen=new Set(),near=(a,b,d=33)=>Math.hypot(a.x-b.x,a.y-b.y)<=d;
  const add=(key,e)=>{if(seen.has(key))return;seen.add(key);out.push(e);};
  const troops=f.units.filter(u=>!u.scout),index=new Map(f.units.map((u,i)=>[u.id,i]));
  let prev=null;
  for(const [time,data] of f.samples){
   const rows=troops.map(u=>{const k=index.get(u.id)*6;return {...u,x:data[k],y:data[k+1],n:data[k+2],flags:data[k+4],task:data[k+5]};});
   for(const u of rows.filter(u=>u.side===0&&u.n>0)){
    const prior=prev?.find(v=>v.id===u.id),foes=rows.filter(v=>v.side===1&&v.n>0&&!(v.flags&6)&&near(u,v));
    if((u.flags&1)&&!(prior?.flags&1)){
     const v=foes[0];add('combat:'+u.id,{time,type:'combat',focus:[u.id,...(v?[v.id]:[])],unit:u.id,text:'阿，'+u.name+'這裡已經打起來了呢。'});
    }
    if(u.flags&1){const enemies=foes.filter(v=>v.flags&1);for(let i=0;i<enemies.length;i++)for(let j=i+1;j<enemies.length;j++){
     const a=enemies[i],b=enemies[j],ax=a.x-u.x,ay=a.y-u.y,bx=b.x-u.x,by=b.y-u.y,den=Math.hypot(ax,ay)*Math.hypot(bx,by);
     if(den>0&&(ax*bx+ay*by)/den<-.25)add('flank:'+u.id,{time,type:'flank',focus:[u.id,a.id,b.id],unit:u.id,text:'咦，你看'+u.name+'。兩邊同時有敵軍接戰，原來是被夾住了啊。'});
    }}
    if((u.flags&2)&&!(prior?.flags&2))add('route:'+u.id,{time,type:'route',focus:[u.id],unit:u.id,text:'啊，'+u.name+'開始往回撤了。原來在重現裡看得這麼清楚。'});
    if(u.task===13&&prior?.task!==13)add('return:'+u.id,{time,type:'return',focus:[u.id],unit:u.id,n:u.n,text:'你看，'+u.name+'回營了。還有大約 '+approx(u.n)+' 人在這裡呢。'});
    if(prev&&time>20&&!(u.flags&6))for(const p of f.points.filter(p=>(p.type==='place'||p.id.startsWith('point:')))){
     if(near(u,p,26)&&prior&&!near(prior,p,26))add('arrival:'+u.id+':'+p.id,{time,type:'arrival',focus:[u.id],unit:u.id,point:p.id,text:'喔，'+u.name+'到'+p.name+'附近了呢。'});
    }
   }
   prev=rows;
  }
  for(const p of f.pointEvents||[]){const point=f.points.find(o=>o.id===p.id);if(!point)continue;add('capture:'+p.id+':'+p.time,{time:p.time,type:'capture',focus:[],point:{x:point.x,y:point.y},title:point.name,side:p.side,text:'你看，'+(p.side===0?'我軍':'敵軍')+'這時候已經佔領'+point.name+'了呢。'});}
  for(const k of f.intelTimeline){const c=k.known.find(r=>r.at>0&&k.time-r.at>25);if(c){add('old-intel',{time:k.time,type:'intel',focus:[c.id],old:c,text:'等一下，你看這個位置。斥候是 '+delta(k.time-c.at)+' 前看到這裡的。'});break;}}
  return out.filter(e=>e.time>0&&e.time<=f.duration).sort((a,b)=>a.time-b.time);
 }
 const priority={intel:8,capture:9,flank:9,combat:6,return:6,route:5,arrival:3};
 function question(e,f){
  const base={id:e.type+':'+e.time,time:e.time,type:e.type,focus:e.focus,old:e.old,point:e.point,lines:[e.text],choices:[]};
  if(e.type==='intel'){base.lines.push('切換兩張圖看看。你當時有注意到時間差嗎？');base.choices=[choice('沒有，回放才發現。','對吧，當時我們只能靠一封封軍報。這樣重新看，好像才把事情串起來。'),choice('有，我一直有留意。','原來你有注意到啊。跟實際位置對照起來還是挺有意思的呢。')];}
  else if(e.type==='capture'){base.lines.push('這個時候你在看哪邊？');base.choices=[choice('我剛好一直注意這裡。','難怪！回來看還是會覺得這個瞬間很特別。'),choice('我那時在忙其他事情。','原來如此。回放的好處就是能補看這些沒注意到的瞬間呢。')];}
  else if(e.type==='flank'||e.type==='combat'){base.lines.push('你當時有看到這邊已經打起來了嗎？');base.choices=[choice('有，我很緊張。','可以想像。當時只能等消息，現在終於知道那時發生了什麼。'),choice('我那時還沒有收到消息。','啊，難怪。這是重現裡的真實畫面，跟當時我們看到的確實不同。')];}
  else {base.lines.push('你還記得這一段嗎？');base.choices=[choice('記得，當時一直在注意。','你真的有一直在看呢。那我們再看看後來的情況吧。'),choice('老實說剛才沒注意到。','沒關係。現在重新看到，反而會覺得有趣吧。')];}
  return base;
 }
 function derive(f){
  const all=events(f).filter(e=>e.time>=20&&e.time<=f.duration&&e.type!=='arrival');
  const gap=Math.min(220,Math.max(60,f.duration*.14)),chosen=[];
  // Prefer evidence-rich events, then spread questions across the replay.
  for(const e of [...all].sort((a,b)=>(priority[b.type]||0)-(priority[a.type]||0)||a.time-b.time)){
   if(chosen.length>=Math.min(f.reviewPack?.questions?.length?2:3,Math.max(1,Math.floor(f.duration/300))))break;
   if(!chosen.some(c=>c.type===e.type)&&chosen.every(c=>Math.abs(c.time-e.time)>=gap))chosen.push(e);
  }
  const output=chosen.map(e=>question(e,f));
  // A scenario pack adds map-specific questions, not invented combat events.
  for(const [i,q] of (f.reviewPack?.questions||[]).slice(0,2).entries()){
   if(!q.prompt||!Array.isArray(q.choices)||q.choices.length<2||f.duration<90)continue;
   const positions=[.32,.68,.18,.48,.82,.58].map(n=>Math.round(f.duration*n));
   const time=positions.slice(i).concat(positions.slice(0,i)).find(t=>t>=25&&t<=f.duration-15&&output.every(e=>Math.abs(e.time-t)>=Math.min(130,Math.max(30,f.duration*.11))));
   if(time!==undefined&&output.length<4)output.push({id:'scenario:'+i,time,type:'scenario',focus:[],lines:[q.prompt],choices:q.choices});
  }
  return output.sort((a,b)=>a.time-b.time);
 }
 function ambient(f){
  const questions=derive(f),all=events(f),topics=[
   '這樣回頭看，比在本陣等消息輕鬆多了呢。',
   '你有沒有覺得，整個戰場的樣子和當時想像的不太一樣？',
   '不用急著做決定，現在可以慢慢看看了。',
   '說起來，我很喜歡這種一起回顧的時間。',
   '剛才我也很想知道，畫面另一邊究竟發生了什麼事。',
   '果然，軍報裡短短一句話，背後可能有好多事情呢。',
   '跟你一起看這張地圖，感覺和一個人看不太一樣。',
   '如果有哪裡想重看，停一下也沒關係。',
   '我剛才看得很專心，現在才覺得可以喘口氣了。',
   '快到後半段了。你有發現什麼意外的地方嗎？'
  ];
  const result=[],gap=Math.min(110,Math.max(45,f.duration/24));
  const candidates=all.filter(e=>!questions.some(q=>Math.abs(q.time-e.time)<gap*.45));
  // Prefer factual remarks, but avoid a rapid string of duplicate comments.
  for(const e of [...candidates].sort((a,b)=>(priority[b.type]||0)-(priority[a.type]||0)||a.time-b.time)){
   if(result.length>=24)break;
   if(result.every(r=>Math.abs(r.time-e.time)>=gap*.75))result.push(e);
  }
  const specific=(f.reviewPack?.ambient||[]).filter(s=>typeof s==='string'&&s.trim());
  let i=0;for(let t=gap*.55;t<f.duration-10;t+=gap){
   if(result.length>=28)break;
   if(questions.every(q=>Math.abs(q.time-t)>=gap*.35)&&result.every(r=>Math.abs(r.time-t)>=gap*.7))result.push({time:t,type:'chatter',focus:[],text:i<specific.length?specific[i++]:topics[(i++-specific.length)%topics.length]});
  }
  return result.sort((a,b)=>a.time-b.time);
 }
 if(typeof module==='object'&&module.exports)module.exports={clock,frame,knowledge,events,derive,ambient};else g.ReviewModel={clock,frame,knowledge,events,derive,ambient};
})(typeof globalThis!=='undefined'?globalThis:this);
