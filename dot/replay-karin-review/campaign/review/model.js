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
 function derive(f){
  const points=[],first=f.intelTimeline.find(x=>x.known.length);
  if(first){
   const c=first.known[0],real=frame(f,first.time).find(x=>x.id===c.id),age=first.time-c.at,rr=f.reportLog.find(r=>Math.abs(r.time-first.time)<.15&&r.important);
   points.push({id:'first-intel',type:'intel-delay',time:first.time,focus:[c.id],old:c,report:rr?.report||'斥候首次回報',title:'原來斥候回來時，敵人已經走了',tag:'情報時間差',detail:'觀測 '+clock(c.at)+'　收到 '+clock(first.time)+'　相差約 '+delta(age),lines:[
    '等一下，你看這個位置。斥候在 '+clock(c.at)+' 看到'+name(f,c.id)+'；我們到了 '+clock(first.time)+' 才收到消息。',
    '也就是說，這份情報已經是約 '+delta(age)+' 前的了。把「當時情報」和「真實戰況」切換看看，敵人其實已經從'+nearest(f,c)+'附近往'+nearest(f,real)+'方向移動。這種落差，光看軍報很難察覺吧？'
   ],choices:[choice('原來如此，我當時只看了軍報。','對，那完全合理。情報並不是錯的，只是它描述的是過去。我們下次可以多留意觀測的時間。'),choice('那我是不是該再等等斥候？','也可以，不過等到新報抵達，地圖還是可能再變一次。重點不是一直等，而是知道自己有多少不確定。'),choice('我想再對照一下兩個位置。','好啊。切到「當時情報」，淡色標記就是當時我們知道的位置；切回真實戰況，就能看到實際的棋子。看完再繼續就好。')]});
  }
  const decision=f.decisions.find(x=>x.known.length>=2&&!x.id.startsWith('ps')),receipt=decision?f.reportLog.filter(r=>r.important&&r.time<=decision.time).at(-1):null;
  if(decision){
   const actual=frame(f,decision.time),ally=actual.find(u=>u.id==='p1'),enemies=decision.known.reduce((n,c)=>n+c.n,0),own=actual.find(u=>u.id===decision.id),idle=own?.n;
   points.push({id:'decision',type:'reinforce',time:decision.time,focus:[decision.id,'p1','e1'],report:receipt?.report||'接到前線軍報',title:'收到交戰消息後的下一步',tag:'判斷時機',detail:clock(decision.time)+'　'+name(f,decision.id)+'下令前往佛ヶ根',lines:[
    '你看，'+clock(decision.time)+' 時你讓'+name(f,decision.id)+'離開本陣。這是收到第一隊接敵軍報之後的決定。',
    '當時已知敵軍約 '+approx(enemies)+' 人。重現畫面裡，第一隊此刻只剩約 '+approx(ally.n)+' 人，但這個即時數字當時還沒傳到本陣。要不要聊聊你會怎麼判斷？'
   ],choices:[choice('我是因為第一隊的軍報才決定的。','嗯，這是依據已到達的消息所作的決定。我喜歡你有注意到前線變化，而不是只盯著目標。'),choice('後來才發現，情報比我想像的舊。','沒錯。真實畫面讓我們看到了結果演變，但當時不能要求你知道這一切。下次可以留意收到軍報和觀測時間的差距。'),choice('沒有把握時，我可能會先保留選項。','也是一種取捨。保留選項能讓人有後續反應空間，代價是可能錯過了時機。這裡沒有一道唯一的正解。')]});
  }
  const returned=f.reportLog.find(r=>r.title==='潰兵返營'&&r.unitId==='p1');
  if(returned){
   const actual=frame(f,returned.time),unit=actual.find(u=>u.id===returned.unitId),later=f.decisions.filter(d=>d.id===unit.id&&d.time>returned.time),hasOrders=later.length>0;
   points.push({id:'regroup',type:'regroup',time:returned.time,focus:[unit.id],report:returned.report,title:'回到本陣的人，後來去了哪裡？',tag:'重新發現',detail:clock(returned.time)+'　'+name(f,unit.id)+' 殘部返營',lines:[
    '這裡先停一下，'+name(f,unit.id)+'有約 '+approx(unit.n)+' 人回到本陣。剛才戰報只說他們潰逃，其實這些人沒有全部消失。',
    hasOrders?'後面還有新的命令。我們看看它們的後續。':'接下來的紀錄裡沒有這隊的新命令。你可以拖一下時間軸；這隊其實一直留在本陣。是不是跟戰鬥時的印象不太一樣？'
   ],choices:[choice('我以為潰逃就代表全滅。','很容易誤會，兩個狀態在這款遊戲裡不同。殘部還活著，這就是為什麼回放能幫我們重新理解軍報。'),choice('原來他們後面都在這裡。','對。戰鬥忙起來，有時候一份訊息讀完就忘了。戰後慢慢看反而容易發現這種被忽略的小事。'),choice('我下次想特別留意返營的軍報。','好，我記住你這次想留意什麼了。每場不一定要做到完美，多發現一件事就有收穫。')]});
  }
  const end=frame(f,f.duration),own=end.filter(u=>!u.side&&!u.scout).reduce((n,u)=>n+u.n,0),enemy=end.filter(u=>u.side&&!u.scout).reduce((n,u)=>n+u.n,0);
  points.push({id:'end',type:'summary',time:f.duration,focus:[],title:'這場戰事結束了',tag:'回顧',detail:clock(f.duration)+'　'+(f.outcome==='draw'?'和局':f.outcome==='win'?'勝利':'失敗'),report:f.result,lines:[
   '這場最後是'+(f.outcome==='draw'?'和局':f.outcome==='win'?'勝利':'失敗')+'。重現紀錄中，我軍還有約 '+approx(own)+' 人，敵軍約 '+approx(enemy)+' 人。',
   '不過，今天比起結果，我更想知道你從剛才的回顧中發現了什麼。'
  ],choices:[choice('情報的時間差比我想像得重要。','對吧！我們看到的不是戰場本身，而是一封封從戰場送回來的消息。這大概是最有意思的地方。'),choice('我想再看一遍剛剛的某個時點。','當然，你可以重看任意一段；這次不急著下命令。'),choice('這場雖然和局，但我覺得很有收穫。','那就好。下次換一個戰役，一起看看又會發現什麼吧。')]});
  return points.sort((a,b)=>a.time-b.time);
 }
 if(typeof module==='object'&&module.exports)module.exports={clock,frame,knowledge,derive};else g.ReviewModel={clock,frame,knowledge,derive};
})(typeof globalThis!=='undefined'?globalThis:this);
