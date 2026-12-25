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
   const c=first.known[0],real=frame(f,first.time).find(x=>x.id===c.id),age=first.time-c.at;
   points.push({id:'first-intel',type:'intel-delay',time:first.time,focus:[c.id],old:c,lines:[
    '欸，等一下。你看這個敵軍，斥候是快兩分鐘前看到的，回到本陣時它早就移動了。',
    '切換兩張圖看看，落差還真不小呢。你當時有想到這件事嗎？'
   ],choices:[choice('沒有欸，我看的是軍報。','我也是，回放時才特別有感覺。好，我們繼續看吧。'),choice('有，我一直在想情報是不是太舊。','原來你有注意到啊。實際上差了 '+delta(age)+' ，比想像中還久呢。')]});
  }
  const returned=f.reportLog.find(r=>r.title==='潰兵返營'&&r.unitId==='p1');
  if(returned){
   const unit=frame(f,returned.time).find(u=>u.id===returned.unitId);
   points.push({id:'regroup',type:'regroup',time:returned.time,focus:[unit.id],lines:[
    '啊，你看！剛才潰逃的第一隊回來了。原來還有約 '+approx(unit.n)+' 人平安返營。',
    '戰鬥時只顧著前線，有注意到他們後來怎麼了嗎？'
   ],choices:[choice('我以為這隊已經完全沒了。','其實還有這麼多人呢。剛才聽到軍報時，心裡的畫面跟現在看到的完全不同。'),choice('有，我還在等他們回來。','你有一直留意他們啊。那我也放心了一點。')]});
  }
  return points.sort((a,b)=>a.time-b.time);
 }
 // Ambient lines are non-blocking; attach observations to game time, not playback speed.
 function ambient(f){
  const first=f.intelTimeline.find(x=>x.known.length),decision=f.decisions.find(x=>x.known.length>=2&&!x.id.startsWith('ps'));
  const returned=f.reportLog.find(r=>r.title==='潰兵返營'&&r.unitId==='p1');
  return [
    {time:35,text:'這時候還挺平靜的呢。回頭看，雙方的棋子其實已經開始動了。'},
    {time:130,text:'在本陣等消息的時候，時間好像過得特別慢。你也是嗎？'},
    {time:(first?.time||240)+75,text:'從這個角度看，平常隔著情報的那種不安感，好像小了一點。'},
    {time:405,text:'咦，你看北邊。兩邊已經越來越接近了。'},
    {time:(decision?.time||500)+10,text:'剛收到前線消息，第三隊的命令也送出去了。大家開始忙起來了呢。'},
    {time:650,text:'第一隊現在看起來很辛苦。戰鬥時我們還只能等新的消息。'},
    {time:790,text:'剛才還在前線呢，現在已經有人往本陣走了。'},
    {time:(returned?.time||980)+130,text:'原來第三隊也繞到了北側林緣。走了好一段路啊。'},
    {time:1515,text:'這幾隊都回到本陣附近了。回放時才看得出來，他們究竟走過哪些地方。'},
    {time:1770,text:'後面的戰場比前面安靜多了。這樣慢慢看，感覺和當時完全不一樣。'},
    {time:2050,text:'說起來，跟你這樣邊看邊聊，比我一個人整理軍報有趣多了。'},
    {time:2260,text:'快到尾聲了。今天還真的有不少意想不到的地方呢。'}
  ].filter(x=>x.time>0&&x.time<f.duration).sort((a,b)=>a.time-b.time);
 }
 if(typeof module==='object'&&module.exports)module.exports={clock,frame,knowledge,derive,ambient};else g.ReviewModel={clock,frame,knowledge,derive,ambient};
})(typeof globalThis!=='undefined'?globalThis:this);
