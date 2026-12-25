'use strict';
(async()=>{
 const $=id=>document.getElementById(id),M=ReviewModel,canvas=$('board'),ctx=canvas.getContext('2d'),W=900,H=620;
 const image=src=>new Promise(resolve=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>resolve(null);i.src=src;});
 let fixture,points,chats,map,pieces;let tagBG='#eedcb0ed',tagLine='#766348',tagInk='#352b1a';
 const live=new URLSearchParams(location.search).get('live')==='1';
 const notify=type=>{if(live&&parent!==window)parent.postMessage({type},location.origin);};
 async function loadFixture(){
  if(!live){const res=await fetch('fixture.json?v=review1');if(!res.ok)throw Error('無法讀取戰場紀錄');const fixture=await res.json();try{const pack=await fetch('../scenarios/nagakute/review.json?v=review4');if(pack.ok)fixture.reviewPack=await pack.json();}catch{}fixture.theme='nagakute-survey';return fixture;}
  if(parent===window)throw Error('請從戰役結束畫面開啟這個回顧');
  return new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>{window.removeEventListener('message',receive);reject(Error('戰場紀錄傳送逾時'));},15000);
   function receive(e){if(e.source!==parent||e.origin!==location.origin||e.data?.type!=='dispatch-review-data')return;clearTimeout(timer);window.removeEventListener('message',receive);resolve(e.data.fixture);}
   window.addEventListener('message',receive);parent.postMessage({type:'dispatch-review-ready'},location.origin);
  });
 }
 try{fixture=await loadFixture();if(!fixture?.samples?.length||!fixture.intelTimeline?.length)throw Error('戰場紀錄無效');points=M.derive(fixture);chats=M.ambient(fixture);$('review-title').textContent=fixture.title+'　｜　和夏凜一起回顧';$('review-note').textContent=live?'功能開發測試用 · 本場實際紀錄':'功能開發測試用 · 固定模擬紀錄';document.body.dataset.theme=fixture.theme||'default';
 if(typeof getComputedStyle==='function'){const css=getComputedStyle(document.body);tagBG=css.getPropertyValue('--tag-bg').trim()||tagBG;tagLine=css.getPropertyValue('--tag-line').trim()||tagLine;tagInk=css.getPropertyValue('--tag-ink').trim()||tagInk;}
 [map,pieces]=await Promise.all([image(fixture.art.map),image(fixture.art.pieces)]);if(fixture.art.portrait)$('portrait').src=fixture.art.portrait;if(!map)throw Error('無法載入顯示用地圖');notify('dispatch-review-loaded');}
 catch(e){$('error').hidden=false;$('error').textContent='載入失敗：'+e.message;notify('dispatch-review-failed');return;}
 const speeds=[10,20,30],visited=new Set(),heard=new Set();let speed=20;
 let t=0,playing=false,commentary=true,mode='truth',active=null,ambientEvent=null,phase='intro',lines=[],lineIdx=0,typed=0,lineAge=0,last=performance.now(),choiceMade=false;
 $('seek').max=fixture.duration;
 function hideChoices(){$('answers').replaceChildren();$('answers').hidden=true;$('dialogue').classList.toggle('has-choices',false);}
 function drawSpeech(){
  const chars=Array.from(lines[lineIdx]||'');$('line').textContent=chars.slice(0,typed).join('');
  const done=typed>=chars.length;
  $('cue').textContent=phase==='running'||phase==='free'?'':done?(phase==='question'&&lineIdx===lines.length-1?'':'▼ 點擊繼續'):'▼ 點擊顯示全文';
  if(done&&phase==='question'&&lineIdx===lines.length-1&&active&&!choiceMade)showChoices();
 }
 function talk(nextLines,newPhase){lines=[...nextLines];lineIdx=0;phase=newPhase;typed=0;lineAge=0;hideChoices();drawSpeech();}
 function showChoices(){
  if($('answers').children.length)return;
  const label=document.createElement('div');label.className='choice-label';label.textContent='你：';$('answers').append(label);
  active.choices.forEach((c,i)=>{const b=document.createElement('button');b.textContent=c.label;b.dataset.answer=String(i);b.onclick=()=>{choiceMade=true;talk([c.reply],'reply');updateControls();};$('answers').append(b);});
  const skip=document.createElement('button');skip.textContent='先繼續看吧。';skip.onclick=resumeReview;$('answers').append(skip);
  $('answers').hidden=false;$('dialogue').classList.toggle('has-choices',true);
 }
 function speechAdvance(){
  const len=Array.from(lines[lineIdx]||'').length;
  if(typed<len){typed=len;drawSpeech();return;}
  if(lineIdx<lines.length-1){lineIdx++;typed=0;lineAge=0;drawSpeech();return;}
  if(phase==='intro'){startPlay();return;}
  if(phase==='reply'){resumeReview();return;}
  if(phase==='outro'&&live){notify('dispatch-review-complete');return;}
 }
 function setMode(v){mode=v;$('truth').classList.toggle('selected',v==='truth');$('known').classList.toggle('selected',v==='known');$('truth').setAttribute('aria-pressed',String(v==='truth'));$('known').setAttribute('aria-pressed',String(v==='known'));$('legend').textContent=active?.old&&v==='truth'?'虛線圈：剛收到的軍報位置':v==='known'?'最後收到的軍報位置':' ';drawBoard();}
 function piece(index,x,y,size,angle=0){
  if(pieces){let s=pieces.naturalWidth/4;ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.drawImage(pieces,(index%4)*s,Math.floor(index/4)*s,s,s,-size/2,-size/2,size,size);ctx.restore();}
  else{ctx.fillStyle=index%2?'#965b45':'#597c92';ctx.beginPath();ctx.arc(x,y,size*.35,0,Math.PI*2);ctx.fill();}
 }
 function ring(x,y,r,color,dash=[]){ctx.save();ctx.strokeStyle=color;ctx.lineWidth=2.5;ctx.setLineDash(dash);ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.stroke();ctx.restore();}
 function label(text,x,y,align='center',size=12){ctx.save();ctx.font='600 '+size+'px "Noto Serif TC",serif';ctx.textAlign=align;ctx.textBaseline='middle';let w=ctx.measureText(text).width+8,xx=align==='center'?x-w/2:x;ctx.fillStyle=tagBG;ctx.fillRect(xx,y-size*.68,w,size*1.36);ctx.strokeStyle=tagLine;ctx.lineWidth=.7;ctx.strokeRect(xx,y-size*.68,w,size*1.36);ctx.fillStyle=tagInk;ctx.fillText(text,x+(align==='left'?4:0),y);ctx.restore();}
 function viewRows(){
  const real=M.frame(fixture,t);
  if(mode==='truth')return real;
  const known=M.knowledge(fixture,t);return [...(known.own||[]),...known.known].map(c=>{const u=fixture.units.find(r=>r.id===c.id);return {...u,...c,flags:(c.task==='混戰'?1:c.task==='潰逃'?2:0)|(c.holding?16:0)};});
 }
 function drawBoard(){
  if(!map)return;
  ctx.clearRect(0,0,W,H);ctx.drawImage(map,0,0,W,H);
  if(mode==='known'){ctx.fillStyle='rgba(26,39,30,.10)';ctx.fillRect(0,0,W,H);}
  for(const p of fixture.points){const base=p.type==='base0'||p.id==='camp'?2:p.type==='base1'||p.id==='enemy-camp'?3:p.objective||p.id==='point:hotokegane'?5:4;piece(base,p.x,p.y,base===5?43:33);label(p.name,p.x,p.y+24,'center',11);}
  const rows=viewRows(),look=mode==='truth'?M.frame(fixture,Math.min(fixture.duration,t+5)):rows;
  const highlight=active||ambientEvent;if(highlight?.point&&mode==='truth')ring(highlight.point.x,highlight.point.y,34,'#ffda68');
  if(active?.old&&mode==='truth'){
   const o=active.old,r=rows.find(u=>u.id===o.id);if(r){ctx.save();ctx.strokeStyle='#8a4b2c';ctx.lineWidth=2.5;ctx.setLineDash([7,5]);ctx.beginPath();ctx.moveTo(o.x,o.y);ctx.lineTo(r.x,r.y);ctx.stroke();ctx.restore();ring(o.x,o.y,26,'#8a4b2c',[5,5]);label('軍報位置 '+M.clock(o.at),o.x,o.y-33,'center',11);}
  }
  rows.forEach(u=>{
   if(u.n<=0||u.flags&4&&u.task!==13)return;
   const selected=(active||ambientEvent)?.focus?.includes(u.id),next=look.find(v=>v.id===u.id),ang=next&&Math.hypot(next.x-u.x,next.y-u.y)>2?Math.atan2(next.x-u.x,u.y-next.y):u.side?-Math.PI/2:Math.PI/2;
   if(selected){ring(u.x,u.y,u.scout?23:32,'#ffda68');ring(u.x,u.y,u.scout?27:36,'#71603c',[4,4]);}
   if(u.scout){piece(u.side?7:6,u.x,u.y,25,ang);if(selected)label(u.name,u.x,u.y-20,'center',10);return;}
   piece(u.side?1:0,u.x,u.y,46,ang);const unitIndex=Number(u.id.slice(1))-1;if(Number.isInteger(unitIndex)&&unitIndex>=0&&unitIndex<3)piece((u.side?12:8)+unitIndex,u.x-Math.sin(ang)*2.1,u.y+Math.cos(ang)*2.1,46,ang);if(u.flags&16)ring(u.x,u.y,30,'#4a6a56',[3,3]);if(u.flags&1)ring(u.x,u.y,25,'#a53227');if(u.flags&2)ring(u.x,u.y,25,'#ad793e',[5,3]);
   const id=(u.side?'敵':'')+u.id.slice(1)+'隊',displayName=u.name.replace(/隊$/,'').replace('預備','');
   label(selected?displayName:id,u.x,u.y-29,'center',11);
   ctx.save();ctx.fillStyle='#d8cda7';ctx.fillRect(u.x-20,u.y+26,40,4);ctx.fillStyle=u.side?'#9d543f':'#3b6358';ctx.fillRect(u.x-20,u.y+26,40*Math.min(1,u.n/u.initial),4);ctx.restore();
  });
  $('map-status').textContent=active?'夏凜暫停了回放':playing?'播放中':'回放暫停';
 }

 function updateControls(){
  $('seek').value=t;$('time').textContent=M.clock(t)+' / '+M.clock(fixture.duration);
  $('play').textContent=active?'繼續看':playing?'暫停':t===0?'開始回放':t>=fixture.duration?'重播':'繼續回放';
  $('speed').textContent='×'+speed;
  $('commentary').textContent='聊天：'+(commentary?'開':'關');$('commentary').setAttribute('aria-pressed',String(commentary));
 }
 function open(p){ambientEvent=null;active=p;t=p.time;playing=false;choiceMade=false;visited.add(p.id);setMode(mode);talk(p.lines,'question');updateControls();drawBoard();}
 function startPlay(){
  if(t>=fixture.duration){restart();return;}
  active=null;ambientEvent=null;playing=true;talk(commentary?['好，那就一起慢慢看吧。']:[''],'running');setMode(mode);updateControls();
 }
 function resumeReview(){active=null;ambientEvent=null;if(t>=fixture.duration){finish();return;}playing=true;talk(commentary?['嗯，我們再看下去吧。']:[''],'running');setMode(mode);updateControls();}
 function finish(){playing=false;active=null;ambientEvent=null;const finalEvent=M.events(fixture).filter(e=>e.type==='capture'&&Math.abs(e.time-fixture.duration)<.6&&!visited.has(e.type+':'+e.time)).at(-1);talk(commentary?[...(finalEvent?[finalEvent.text]:[]),'結束了。這樣跟你一起慢慢看剛才發生的事，還挺有意思的呢。']:['回放結束。'],'outro');$('finish-review').hidden=!live;setMode(mode);updateControls();}
 function restart(){$('finish-review').hidden=true;t=0;playing=false;active=null;ambientEvent=null;visited.clear();heard.clear();setMode('truth');talk(commentary?['辛苦了！陪我一起回顧剛才那場戰鬥吧。']:['準備好就開始吧。'],'intro');updateControls();drawBoard();}
 $('play').onclick=()=>{if(active){resumeReview();return;}if(playing){playing=false;updateControls();drawBoard();return;}if(t>=fixture.duration){restart();return;}startPlay();};
 $('seek').oninput=()=>{$('finish-review').hidden=true;playing=false;active=null;ambientEvent=null;t=Number($('seek').value);for(const p of points){if(p.time<t)visited.add(p.id);else visited.delete(p.id);}for(const c of chats){if(c.time<t)heard.add(c.time);else heard.delete(c.time);}talk(commentary?['慢慢看沒關係。']:[''],'free');setMode(mode);updateControls();drawBoard();};
 $('truth').onclick=()=>setMode('truth');$('known').onclick=()=>setMode('known');$('speech').onclick=speechAdvance;$('speech').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();speechAdvance();}};
 $('finish-review').onclick=()=>notify('dispatch-review-complete');$('restart').onclick=restart;$('speed').onclick=()=>{speed=speeds[(speeds.indexOf(speed)+1)%speeds.length];updateControls();};
 $('commentary').onclick=()=>{commentary=!commentary;if(!commentary){ambientEvent=null;if(active)resumeReview();else talk([''],playing?'running':'free');}else if(playing)talk(['好，我們一起看。'],'running');updateControls();};
 restart();
 function tick(now){
  const dt=Math.min(.12,(now-last)/1000);last=now;const total=Array.from(lines[lineIdx]||'').length;
  if(typed<total){lineAge+=dt;const next=Math.min(total,Math.floor(lineAge*18));if(next>typed){typed=next;drawSpeech();}}
  if(playing){const to=Math.min(fixture.duration,t+speed*dt),p=commentary?points.find(p=>!visited.has(p.id)&&p.time>=t-.001&&p.time<=to+.001):null;
   if(p)open(p);else{const due=chats.filter(c=>!heard.has(c.time)&&c.time<=to+.001&&c.time>=t-.001);due.forEach(c=>heard.add(c.time));t=to;
    if(t>=fixture.duration)finish();
    else if(commentary&&due.length){ambientEvent=due.at(-1);talk([ambientEvent.text],'running');}
    updateControls();drawBoard();
   }
  }
  requestAnimationFrame(tick);
 }
 requestAnimationFrame(tick);
})().catch(e=>{const el=document.getElementById('error');if(el){el.hidden=false;el.textContent='原型初始化失敗：'+e.message;}});
