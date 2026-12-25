'use strict';
(async()=>{
 const $=id=>document.getElementById(id),M=ReviewModel;
 const canvas=$('board'),ctx=canvas.getContext('2d'),W=900,H=620;
 const image=src=>new Promise(resolve=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>resolve(null);i.src=src;});
 let fixture,points,map,pieces;
 try{const res=await fetch('fixture.json?v=review1');if(!res.ok)throw Error('無法讀取戰場紀錄');fixture=await res.json();points=M.derive(fixture);[map,pieces]=await Promise.all([image(fixture.art.map),image(fixture.art.pieces)]);$('portrait').src=fixture.art.portrait;if(!map)throw Error('無法載入顯示用地圖');}
 catch(e){$('error').hidden=false;$('error').textContent='載入失敗：'+e.message;return;}
 const speed=50,visited=new Set();
 let t=0,playing=false,commentary=true,mode='truth',active=null,phase='intro',lines=[],lineIdx=0,typed=0,lineAge=0,last=performance.now(),choiceMade=false,openTitle='',frameLast=-1;
 const count=n=>Math.round(n).toLocaleString('zh-TW'),approx=n=>Math.round(n/100)*100;
 $('seek').max=fixture.duration;
 function setLine(text){$('line').textContent='';lines[lineIdx]=text;typed=0;lineAge=0;drawSpeech();}
 function drawSpeech(){
  const full=lines[lineIdx]||'',chars=Array.from(full);
  $('line').textContent=chars.slice(0,typed).join('');
  const done=typed>=chars.length;
  $('cue').textContent=phase==='running'?'':done?(phase==='question'&&lineIdx===lines.length-1?'請選擇回答':'▼ 點擊繼續'):'▼ 點擊顯示全文';
  if(done&&phase==='question'&&lineIdx===lines.length-1&&active&&!choiceMade)showChoices();
 }
 function talk(nextLines,newPhase){lines=[...nextLines];lineIdx=0;phase=newPhase;typed=0;lineAge=0;$('answers').replaceChildren();drawSpeech();}
 function showChoices(){
  if($('answers').children.length)return;
  const label=document.createElement('div');label.className='choice-label';label.textContent='你怎麼想？';$('answers').append(label);
  active.choices.forEach((c,i)=>{const b=document.createElement('button');b.textContent=c.label;b.dataset.answer=String(i);b.onclick=()=>{choiceMade=true;talk([c.reply],'reply');updateControls();};$('answers').append(b);});
 }
 function speechAdvance(){
  const len=Array.from(lines[lineIdx]||'').length;
  if(typed<len){typed=len;drawSpeech();return;}
  if(lineIdx<lines.length-1){lineIdx++;typed=0;lineAge=0;drawSpeech();return;}
  if(phase==='intro'){startPlay();return;}
  if(phase==='reply'){resumeReview();return;}
  if(phase==='free'||phase==='end')return;
 }
 function setMode(v){mode=v;$('truth').classList.toggle('selected',v==='truth');$('known').classList.toggle('selected',v==='known');$('truth').setAttribute('aria-pressed',String(v==='truth'));$('known').setAttribute('aria-pressed',String(v==='known'));$('legend').textContent=v==='truth'?'實體棋子＝真實位置　虛線圈＝舊軍報位置':'只顯示本陣已收到的情報，未確認的敵軍不顯示';drawBoard();updateInfo();}
 function piece(index,x,y,size,angle=0){
  if(pieces){let s=pieces.naturalWidth/4;ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.drawImage(pieces,(index%4)*s,Math.floor(index/4)*s,s,s,-size/2,-size/2,size,size);ctx.restore();}
  else{ctx.fillStyle=index%2?'#965b45':'#597c92';ctx.beginPath();ctx.arc(x,y,size*.35,0,Math.PI*2);ctx.fill();}
 }
 function ring(x,y,r,color,dash=[]){ctx.save();ctx.strokeStyle=color;ctx.lineWidth=2.5;ctx.setLineDash(dash);ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.stroke();ctx.restore();}
 function label(text,x,y,align='center',size=12){ctx.save();ctx.font='600 '+size+'px "Noto Serif TC",serif';ctx.textAlign=align;ctx.textBaseline='middle';let w=ctx.measureText(text).width+8,xx=align==='center'?x-w/2:x;ctx.fillStyle='rgba(238,220,176,.93)';ctx.fillRect(xx,y-size*.68,w,size*1.36);ctx.strokeStyle='#766348';ctx.lineWidth=.7;ctx.strokeRect(xx,y-size*.68,w,size*1.36);ctx.fillStyle='#352b1a';ctx.fillText(text,x+(align==='left'?4:0),y);ctx.restore();}
 function viewRows(){
  const real=M.frame(fixture,t);
  if(mode==='truth')return real;
  const known=M.knowledge(fixture,t);return [...(known.own||[]),...known.known].map(c=>{const u=fixture.units.find(r=>r.id===c.id);return {...u,...c,flags:c.task==='混戰'?1:c.task==='潰逃'?2:0};});
 }
 function drawBoard(){
  if(!map)return;
  ctx.clearRect(0,0,W,H);ctx.drawImage(map,0,0,W,H);
  if(mode==='known'){ctx.fillStyle='rgba(26,39,30,.10)';ctx.fillRect(0,0,W,H);}
  for(const p of fixture.points){const base=p.id==='camp'?2:p.id==='enemy-camp'?3:p.id==='point:hotokegane'?5:4;piece(base,p.x,p.y,base===5?43:33);label(p.name,p.x,p.y+24,'center',11);}
  const rows=viewRows(),look=mode==='truth'?M.frame(fixture,Math.min(fixture.duration,t+5)):rows;
  if(active?.old&&mode==='truth'){
   const o=active.old,r=rows.find(u=>u.id===o.id);if(r){ctx.save();ctx.strokeStyle='#8a4b2c';ctx.lineWidth=2.5;ctx.setLineDash([7,5]);ctx.beginPath();ctx.moveTo(o.x,o.y);ctx.lineTo(r.x,r.y);ctx.stroke();ctx.restore();ring(o.x,o.y,26,'#8a4b2c',[5,5]);label('軍報位置 '+M.clock(o.at),o.x,o.y-33,'center',11);}
  }
  rows.forEach(u=>{
   if(u.n<=0||u.flags&4&&u.task!==13)return;
   const selected=active?.focus.includes(u.id),next=look.find(v=>v.id===u.id),ang=next&&Math.hypot(next.x-u.x,next.y-u.y)>2?Math.atan2(next.x-u.x,u.y-next.y):u.side?-Math.PI/2:Math.PI/2;
   if(selected){ring(u.x,u.y,u.scout?23:32,'#ffda68');ring(u.x,u.y,u.scout?27:36,'#71603c',[4,4]);}
   if(u.scout){piece(u.side?7:6,u.x,u.y,25,ang);if(selected)label(u.name,u.x,u.y-20,'center',10);return;}
   piece(u.side?1:0,u.x,u.y,46,ang);if(u.flags&1)ring(u.x,u.y,25,'#a53227');if(u.flags&2)ring(u.x,u.y,25,'#ad793e',[5,3]);
   const id=(u.side?'敵':'')+u.id.slice(1)+'隊',displayName=u.name.replace(/隊$/,'').replace('預備','');
   label(selected?displayName:id,u.x,u.y-29,'center',11);
   ctx.save();ctx.fillStyle='#d8cda7';ctx.fillRect(u.x-20,u.y+26,40,4);ctx.fillStyle=u.side?'#9d543f':'#3b6358';ctx.fillRect(u.x-20,u.y+26,40*Math.min(1,u.n/u.initial),4);ctx.restore();
  });
  $('map-status').textContent=(active?'檢討暫停 · '+active.tag:playing?'播放中 ×'+speed:'回放暫停')+'　|　'+(mode==='truth'?'真實戰況':'當時情報');
 }
 function updateInfo(){
  const rows=viewRows(),known=M.knowledge(fixture,t);
  const sum=side=>rows.filter(u=>u.side===side&&!u.scout).reduce((n,u)=>n+u.n,0);
  $('own-count').textContent=mode==='known'&&known.own?.some(u=>u.unknown)?'部分未確認':'約 '+count(approx(sum(0)));
  $('enemy-count').textContent=mode==='known'?(known.known.length?'已知約 '+count(approx(sum(1))):'未確認'):'約 '+count(approx(sum(1)));
  $('vision-hint').textContent=mode==='truth'?'可以看見真實位置、兵力。這些事後資訊不代表玩家當時知道。':'只顯示截至此時已到達本陣的軍報；棋子是最後已知位置。';
  if(active){$('event-tag').textContent=active.tag;$('event-title').textContent=active.title;$('event-detail').textContent=active.detail;$('report').textContent=active.report;}
  else if(t>0){const rr=fixture.reportLog.filter(r=>r.time<=t).at(-1);$('event-tag').textContent='回放中';$('event-title').textContent='隨夏凜觀察戰場';$('event-detail').textContent=rr?'收到軍報 '+M.clock(rr.time):'等待第一封軍報';$('report').textContent=rr?.report||'目前未收到新消息。';}
  else{$('event-tag').textContent='序章';$('event-title').textContent='一起回顧這場戰鬥';$('event-detail').textContent='固定測試紀錄 · 長久手';$('report').textContent='我們從開局開始看。';}
 }
 function updateControls(){
  $('seek').value=t;$('time').textContent=M.clock(t)+' / '+M.clock(fixture.duration);
  $('play').textContent=playing?'暫停':t===0?'開始回放':t>=fixture.duration?'重播':'繼續回放';
  $('play').disabled=!!active&&phase!=='reply';
  $('next-point').disabled=!points.some(p=>p.time>t+0.01);
  $('skip').disabled=!active&&phase!=='intro';
  $('commentary').textContent='解說：'+(commentary?'開':'關');$('commentary').setAttribute('aria-pressed',String(commentary));
  $('speech-mode').textContent=playing?'一起看戰場':active?active.tag:phase==='intro'?'戰後軍議':'回放';
  $('hint').textContent=active?'解說暫停回放。選回答後點對話，或按略過本段。':playing?'正在播放。重要時點夏凜會自動停下來。':'可拖動時間軸，或點下方檢討點重看。';
  for(const b of $('milestones').children){b.classList.toggle('current',b.dataset.id===active?.id);b.classList.toggle('done',visited.has(b.dataset.id));}
 }
 function open(p){active=p;t=p.time;playing=false;choiceMade=false;visited.add(p.id);setMode('truth');talk(p.lines,'question');updateControls();updateInfo();drawBoard();}
 function startPlay(){
  if(t>=fixture.duration){restart();return;}
  active=null;playing=true;talk(['我們先跟著部隊的行動看一看。等到了值得討論的地方，我再請你停一下。'],'running');updateControls();updateInfo();drawBoard();
 }
 function resumeReview(){active=null;if(t>=fixture.duration){playing=false;talk(['今天就看到這裡吧。隨時可以重看我們剛剛聊過的地方。'],'end');}else{playing=true;talk(['好，那我們繼續看接下來發生的事吧。'],'running');}updateControls();updateInfo();drawBoard();}
 function restart(){t=0;playing=false;active=null;visited.clear();setMode('truth');talk(['辛苦了！我們來看一下剛才那場長久手的戰鬥。這是測試用的固定戰役紀錄。','重現時看得到敵我實際位置，但當時的我們不一定知道。等等我會在幾個地方停下來，你也可以告訴我你的想法。'],'intro');updateControls();updateInfo();drawBoard();}
 for(const p of points){const b=document.createElement('button');b.dataset.id=p.id;b.textContent=M.clock(p.time)+'　'+p.tag;b.onclick=()=>open(p);$('milestones').append(b);}
 $('play').onclick=()=>{if(active&&phase==='reply'){resumeReview();return;}if(playing){playing=false;updateControls();drawBoard();return;}if(t>=fixture.duration){restart();return;}startPlay();};
 $('next-point').onclick=()=>{const p=points.find(p=>p.time>t+.01);if(p)open(p);};
 $('seek').oninput=()=>{playing=false;active=null;t=Number($('seek').value);talk(['慢慢看沒關係。想聊的話可以點這附近的檢討點。'],'free');updateControls();updateInfo();drawBoard();};
 $('truth').onclick=()=>setMode('truth');$('known').onclick=()=>setMode('known');$('speech').onclick=speechAdvance;$('speech').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();speechAdvance();}};
 $('skip').onclick=()=>{if(active)resumeReview();else if(phase==='intro')startPlay();};
 $('restart').onclick=restart;
 $('commentary').onclick=()=>{commentary=!commentary;if(!commentary&&active)resumeReview();updateControls();};
 restart();
 function tick(now){const dt=Math.min(.12,(now-last)/1000);last=now;const total=Array.from(lines[lineIdx]||'').length;if(typed<total){lineAge+=dt;const next=Math.min(total,Math.floor(lineAge*18));if(next>typed){typed=next;drawSpeech();}}
  if(playing){const to=Math.min(fixture.duration,t+speed*dt),p=commentary?points.find(p=>!visited.has(p.id)&&p.time>=t-.001&&p.time<=to+.001):null;if(p)open(p);else{t=to;if(t>=fixture.duration){playing=false;talk(['這場戰事重現完畢。你可以回到任何檢討點重看。'],'end');}updateControls();updateInfo();drawBoard();}}
  requestAnimationFrame(tick);
 }
 requestAnimationFrame(tick);
})().catch(e=>{const el=document.getElementById('error');if(el){el.hidden=false;el.textContent='原型初始化失敗：'+e.message;}});
