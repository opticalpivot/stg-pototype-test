'use strict';
var _t=(key,params)=>globalThis.I18N.t(key,params);
(async()=>{
 const $=id=>document.getElementById(id),M=ReviewModel,canvas=$('board'),ctx=canvas.getContext('2d'),W=900,H=620;
 const image=src=>new Promise(resolve=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>resolve(null);i.src=src;});
 let fixture,points,chats,story,map,pieces;let tagBG='#eedcb0ed',tagLine='#766348',tagInk='#352b1a';
 const params=new URLSearchParams(location.search),live=params.get('live')==='1';
 const notify=type=>{if(live&&parent!==window)parent.postMessage({type},location.origin);};
 async function json(url){const res=await fetch(url);if(!res.ok)throw Error(_t('review-ui.loadFixture.1'));return res.json();}
 async function loadDemo(){
  // Use the local catalog as an allowlist. A public build cannot request a private scenario.
  const catalog=(await json('../scenarios/catalog.json?v=names1')).filter(c=>ReplayTable.known(c.id));
  const requested=params.get('scenario'),item=requested?catalog.find(c=>c.id===requested):catalog.find(c=>c.id==='nagakute')||catalog[0];
  if(!item)throw Error(_t('review-ui.demo.unavailable'));
  const picker=$('scenario-select');picker.setAttribute('aria-label',_t('review-ui.demo.select'));
  for(const c of catalog){const option=document.createElement('option');option.value=c.id;option.textContent=c.title;picker.append(option);}
  picker.value=item.id;picker.hidden=catalog.length<2;
  picker.onchange=()=>{const next=new URL(location.href);next.searchParams.set('scenario',picker.value);location.href=next.href;};
  let f;
  try{f=await json(item.id==='nagakute'?'fixture.json?v=review1':'demo/'+item.id+'.json?v=table37');}
  catch{
   const config=await json('../'+item.config),stage=config.stages.find(s=>s.type==='battle');
   const map=config.battlefields?.[stage.battlefield]||await json('../'+item.battlefields[stage.battlefield]);
   f=ReplayTable.initialFixture(item.id,item.title,config,map);
  }
  f.scenarioId=item.id;f.theme=ReplayTable.assets(f)?.theme||f.theme;
  if(item.review&&!f.previewOnly){try{f.reviewPack=await json('../'+item.review);}catch{}}
  return f;
 }
 async function loadFixture(){
  if(!live){location.replace("../story-flow/");return new Promise(()=>{});}
  if(parent===window)throw Error(_t('review-ui.loadFixture.2'));
  return new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>{window.removeEventListener('message',receive);reject(Error(_t('review-ui.loadFixture.timer.1')));},15000);
   function receive(e){if(e.source!==parent||e.origin!==location.origin||e.data?.type!=='dispatch-review-data')return;clearTimeout(timer);window.removeEventListener('message',receive);resolve(e.data.fixture);}
   window.addEventListener('message',receive);parent.postMessage({type:'dispatch-review-ready'},location.origin);
  });
 }
 try{
  fixture=await loadFixture();if(!fixture?.samples?.length||!fixture.intelTimeline?.length)throw Error(_t('review-ui.main.1'));
  fixture.variation??=Math.floor(Math.random()*1e9);
  if(fixture.previewOnly){points=[];chats=[];story={intro:[_t('review-ui.demo.initial')],outro:[_t('review-ui.demo.initialEnd')]};}
  else{points=M.derive(fixture);chats=M.ambient(fixture);story=M.narrate(fixture);}
  $('review-title').textContent=fixture.title;$('review-note').textContent=live?_t('review-ui.textContent.2'):fixture.previewOnly?_t('review-ui.demo.note'):_t('review-ui.textContent.3');
  $('view-caption').textContent=_t('review-ui.viewCaption');$('settings-caption').textContent=_t('review-ui.settingsCaption');$('restart').textContent=_t('review-ui.restartLabel');
  document.body.dataset.theme=fixture.theme||'default';
  // Art is optional, the map/record is not. Do not let a missing plate or edge mask the canvas.
  [map,pieces]=await Promise.all([image(fixture.art.map),fixture.art.pieces?image(fixture.art.pieces):null,ReplayTable.apply(document,fixture,image)]);
  if(fixture.art.portrait)$('portrait').src=fixture.art.portrait;
  if(!map)throw Error(_t('review-ui.main.2'));
  if(typeof getComputedStyle==='function'){const css=getComputedStyle(document.body);tagBG=css.getPropertyValue('--tag-bg').trim()||tagBG;tagLine=css.getPropertyValue('--tag-line').trim()||tagLine;tagInk=css.getPropertyValue('--tag-ink').trim()||tagInk;}
  notify('dispatch-review-loaded');
 }
 catch(e){$('error').hidden=false;$('error').textContent=_t('review-ui.textContent.4',{message:e.message});notify('dispatch-review-failed');return;}
 const speeds=[10,20,30],visited=new Set(),heard=new Set();let speed=20;
 let t=0,playing=false,commentary=true,mode='truth',active=null,ambientEvent=null,phase='intro',lines=[],lineIdx=0,typed=0,lineAge=0,last=performance.now(),choiceMade=false,viewBefore=null,pending=[];
 $('seek').max=fixture.duration;
 function hideChoices(){$('answers').replaceChildren();$('answers').hidden=true;$('dialogue').classList.toggle('has-choices',false);}
 function drawSpeech(){
  const chars=Array.from(lines[lineIdx]||'');$('line').textContent=chars.slice(0,typed).join('');
  const done=typed>=chars.length;
  $('cue').textContent=phase==='running'||phase==='free'?'':done?(phase==='question'&&lineIdx===lines.length-1?'':_t('review-ui.drawSpeech.textContent.1')):_t('review-ui.drawSpeech.textContent.2');
  if(done&&phase==='question'&&lineIdx===lines.length-1&&active&&!choiceMade)showChoices();
 }
 function talk(nextLines,newPhase){lines=[...nextLines];lineIdx=0;phase=newPhase;typed=0;lineAge=0;hideChoices();drawSpeech();}
 function showChoices(){
  if($('answers').children.length)return;
  const label=document.createElement('div');label.className='choice-label';label.textContent=_t('review-ui.showChoices.textContent.1');$('answers').append(label);
  active.choices.forEach((c,i)=>{const b=document.createElement('button');b.textContent=c.label;b.dataset.answer=String(i);b.onclick=()=>{choiceMade=true;talk([c.reply],'reply');updateControls();};$('answers').append(b);});
  const skip=document.createElement('button');skip.textContent=_t('review-ui.showChoices.textContent.2');skip.onclick=resumeReview;$('answers').append(skip);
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
 // A question about what headquarters knew switches to that view; leaving the question switches back.
 function restoreView(){if(viewBefore){const v=viewBefore;viewBefore=null;setMode(v);}}
 function setMode(v){mode=v;$('truth').classList.toggle('selected',v==='truth');$('known').classList.toggle('selected',v==='known');$('truth').setAttribute('aria-pressed',String(v==='truth'));$('known').setAttribute('aria-pressed',String(v==='known'));$('legend').textContent=active?.old&&v==='truth'?_t('review-ui.setMode.textContent.1'):v==='known'?_t('review-ui.setMode.textContent.2'):' ';drawBoard();}
 function piece(index,x,y,size,angle=0){
  if(index<8)pieceBoxes.push({x:x-size*.34,y:y-size*.34,w:size*.68,h:size*.68});
  if(pieces){let s=pieces.naturalWidth/4;ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.drawImage(pieces,(index%4)*s,Math.floor(index/4)*s,s,s,-size/2,-size/2,size,size);ctx.restore();}
  else{ctx.fillStyle=index%2?'#965b45':'#597c92';ctx.beginPath();ctx.arc(x,y,size*.35,0,Math.PI*2);ctx.fill();}
 }
 function ring(x,y,r,color,dash=[]){ctx.save();ctx.strokeStyle=color;ctx.lineWidth=2.5;ctx.setLineDash(dash);ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.stroke();ctx.restore();}
 let labelQueue=[],pieceBoxes=[];
 function label(text,x,y,align='center',size=12){labelQueue.push({text,x,y,align,size});}
 function flushLabels(){
  const used=[],overlap=(a,b)=>Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));
  for(const l of labelQueue){
   ctx.save();ctx.font='600 '+l.size+'px "Game Serif","Noto Serif TC",serif';ctx.textAlign='center';ctx.textBaseline='middle';
   const w=ctx.measureText(l.text).width+8,h=l.size*1.36+2,cx=l.align==='left'?l.x+w/2:l.x;
   const shifts=[[0,0],[0,-19],[0,19],[-28,0],[28,0],[-28,-19],[28,-19],[-28,19],[28,19],[0,-39],[0,39],[-58,0],[58,0],[-58,-19],[58,-19],[-58,19],[58,19],[-75,-39],[75,-39],[-75,39],[75,39]];
   let best=null,score=Infinity;
   for(const [dx,dy] of shifts){
    const box={x:Math.max(5,Math.min(W-w-5,cx+dx-w/2)),y:Math.max(5,Math.min(H-h-5,l.y+dy-h/2)),w,h};
    const penalty=used.reduce((n,b)=>n+overlap(box,b)*10,0)+pieceBoxes.reduce((n,b)=>n+overlap(box,b)*2,0)+Math.hypot(dx,dy)*.1;
    if(penalty<score){best=box;score=penalty;}if(penalty===0)break;
   }
   used.push(best);ctx.fillStyle=tagBG;ctx.fillRect(best.x,best.y,w,h);ctx.strokeStyle=tagLine;ctx.lineWidth=.7;ctx.strokeRect(best.x,best.y,w,h);ctx.fillStyle=tagInk;ctx.fillText(l.text,best.x+w/2,best.y+h/2);ctx.restore();
  }
 }
 function viewRows(){
  const real=M.frame(fixture,t);
  if(mode==='truth')return real;
  const known=M.knowledge(fixture,t);return [...(known.own||[]),...known.known].map(c=>{const u=fixture.units.find(r=>r.id===c.id);return {...u,...c,flags:(c.task==='melee'?1:c.task==='routed'?2:0)|(c.holding?16:0)};});
 }
 function drawBoard(){
  if(!map)return;
  labelQueue=[];pieceBoxes=[];ctx.clearRect(0,0,W,H);ctx.drawImage(map,0,0,W,H);
  if(mode==='known'){ctx.fillStyle='rgba(26,39,30,.10)';ctx.fillRect(0,0,W,H);}
  for(const p of fixture.points){const base=p.type==='base0'||p.id==='camp'?2:p.type==='base1'||p.id==='enemy-camp'?3:p.objective||p.id==='point:hotokegane'?5:4;piece(base,p.x,p.y,base===5?43:33);label(p.name,p.x,p.y+24,'center',11);}
  const rows=viewRows(),look=mode==='truth'?M.frame(fixture,Math.min(fixture.duration,t+5)):rows;
  const highlight=active||ambientEvent;if(highlight?.point&&mode==='truth')ring(highlight.point.x,highlight.point.y,34,'#ffda68');
  if(active?.old&&mode==='truth'){
   const o=active.old,r=rows.find(u=>u.id===o.id);if(r){ctx.save();ctx.strokeStyle='#8a4b2c';ctx.lineWidth=2.5;ctx.setLineDash([7,5]);ctx.beginPath();ctx.moveTo(o.x,o.y);ctx.lineTo(r.x,r.y);ctx.stroke();ctx.restore();ring(o.x,o.y,26,'#8a4b2c',[5,5]);label(_t('review-ui.drawBoard.1',{clock:M.clock(o.at)}),o.x,o.y-33,'center',11);}
  }
  rows.forEach(u=>{
   if(u.n<=0||u.flags&4&&u.task!==13)return;
   const selected=(active||ambientEvent)?.focus?.includes(u.id),next=look.find(v=>v.id===u.id),ang=next&&Math.hypot(next.x-u.x,next.y-u.y)>2?Math.atan2(next.x-u.x,u.y-next.y):u.side?-Math.PI/2:Math.PI/2;
   if(selected){ring(u.x,u.y,u.scout?23:32,'#ffda68');ring(u.x,u.y,u.scout?27:36,'#71603c',[4,4]);}
   if(u.scout){piece(u.side?7:6,u.x,u.y,25,ang);if(selected)label(u.name,u.x,u.y-20,'center',10);return;}
   piece(u.side?1:0,u.x,u.y,46,ang);const unitIndex=Number(u.id.slice(1))-1;if(Number.isInteger(unitIndex)&&unitIndex>=0&&unitIndex<3)piece((u.side?12:8)+unitIndex,u.x-Math.sin(ang)*2.1,u.y+Math.cos(ang)*2.1,46,ang);if(u.flags&16)ring(u.x,u.y,30,'#4a6a56',[3,3]);if(u.flags&1)ring(u.x,u.y,25,'#a53227');if(u.flags&2)ring(u.x,u.y,25,'#ad793e',[5,3]);
   const id=_t(u.side?'review-ui.drawBoard.enemyId':'review-ui.drawBoard.id.2',{value:u.id.slice(1)}),displayName=I18N.raw('battle-compact.unitName').reduce((name,[rx,to])=>name.replace(new RegExp(rx),to),u.name);
   label(selected?displayName:id,u.x,u.y-29,'center',11);
   ctx.save();ctx.fillStyle='#d8cda7';ctx.fillRect(u.x-20,u.y+26,40,4);ctx.fillStyle=u.side?'#9d543f':'#3b6358';ctx.fillRect(u.x-20,u.y+26,40*Math.min(1,u.n/u.initial),4);ctx.restore();
  });
  flushLabels();
  const status=active?_t('review-ui.drawBoard.textContent.1'):playing?_t('review-ui.drawBoard.textContent.2'):_t('review-ui.drawBoard.textContent.3');
  if($('map-status').textContent!==status)$('map-status').textContent=status;
 }

 function updateControls(){
  $('seek').value=t;$('seek').style.setProperty('--seek-fill',(Math.min(100,t/Math.max(1,fixture.duration)*100))+'%');$('time').textContent=M.clock(t)+' / '+M.clock(fixture.duration);
  const action=active?_t('review-ui.updateControls.textContent.1'):playing?_t('review-ui.updateControls.textContent.2'):t===0?_t('review-ui.updateControls.textContent.3'):t>=fixture.duration?_t('review-ui.updateControls.textContent.4'):_t('review-ui.updateControls.textContent.5');
  $('play').textContent=playing?_t('review-ui.playing'):(active||t>0&&t<fixture.duration)?_t('review-ui.paused'):action;
  $('play').setAttribute('aria-label',action);$('play').title=action;
  $('speed').textContent=_t('review-ui.speed',{speed});
  $('commentary').textContent=_t('review-ui.updateControls.textContent.8',{extra:(commentary?_t('review-ui.updateControls.textContent.6'):_t('review-ui.updateControls.textContent.7'))});$('commentary').setAttribute('aria-pressed',String(commentary));
 }
 function open(p){restoreView();ambientEvent=null;active=p;t=p.time;playing=false;choiceMade=false;visited.add(p.id);if(p.view){viewBefore=mode;setMode(p.view);}else setMode(mode);talk(p.lines,'question');updateControls();drawBoard();}
 function startPlay(){
  if(t>=fixture.duration){restart();return;}
  restoreView();active=null;ambientEvent=null;playing=true;talk(commentary?[fixture.previewOnly?_t('review-ui.demo.initial'):_t('review-ui.startPlay.1')]:[''],'running');setMode(mode);updateControls();
 }
 function resumeReview(){restoreView();active=null;ambientEvent=null;if(t>=fixture.duration){finish();return;}playing=true;talk(commentary?[_t('review-ui.resumeReview.1')]:[''],'running');setMode(mode);updateControls();}
 function finish(){restoreView();playing=false;active=null;ambientEvent=null;pending=[];const finalEvent=(fixture.previewOnly?[]:M.events(fixture)).filter(e=>e.type==='capture'&&Math.abs(e.time-fixture.duration)<.6&&!visited.has(e.type+':'+e.time)).at(-1);talk(commentary?[...(finalEvent?[finalEvent.text]:[]),...story.outro]:[_t('review-ui.finish.2')],'outro');$('finish-review').hidden=!live;setMode(mode);updateControls();}
 function restart(){restoreView();pending=[];$('finish-review').hidden=true;t=0;playing=false;active=null;ambientEvent=null;visited.clear();heard.clear();setMode('truth');talk(commentary?story.intro:[_t('review-ui.restart.2')],'intro');updateControls();drawBoard();}
 $('play').onclick=()=>{if(active){resumeReview();return;}if(playing){playing=false;updateControls();drawBoard();return;}if(t>=fixture.duration){restart();return;}startPlay();};
 $('seek').oninput=()=>{restoreView();pending=[];$('finish-review').hidden=true;playing=false;active=null;ambientEvent=null;t=Number($('seek').value);for(const p of points){if(p.time<t)visited.add(p.id);else visited.delete(p.id);}for(const c of chats){if(c.time<t)heard.add(c.time);else heard.delete(c.time);}talk(commentary?[fixture.previewOnly?_t('review-ui.demo.initial'):_t('review-ui.oninput.1')]:[''],'free');setMode(mode);updateControls();drawBoard();};
 $('truth').onclick=()=>setMode('truth');$('known').onclick=()=>setMode('known');$('speech').onclick=speechAdvance;$('speech').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();speechAdvance();}};
 $('finish-review').onclick=()=>notify('dispatch-review-complete');$('restart').onclick=restart;$('speed').onclick=()=>{speed=speeds[(speeds.indexOf(speed)+1)%speeds.length];updateControls();};
 $('commentary').onclick=()=>{commentary=!commentary;if(!commentary){ambientEvent=null;pending=[];if(active)resumeReview();else talk([''],playing?'running':'free');}else if(playing)talk([_t('review-ui.onclick.1')],'running');updateControls();};
 restart();
 // A remark stays until it has been typed and there was time to read it. Waiting ones are kept briefly,
 // facts before small talk; anything that has waited too long is no longer "now" and is dropped.
 function speakNext(now){
  if(ambientEvent&&lineAge<Array.from(lines[0]||'').length/18+2)return;
  pending=pending.filter(c=>now-c.queued<8000);
  if(!commentary||!pending.length)return;
  const i=Math.max(0,pending.findIndex(c=>c.type!=='chatter'));ambientEvent=pending.splice(i,1)[0];talk([ambientEvent.text],'running');
 }
 function tick(now){
  const dt=Math.min(.12,(now-last)/1000);last=now;const total=Array.from(lines[lineIdx]||'').length;
  lineAge+=dt;if(typed<total){const next=Math.min(total,Math.floor(lineAge*18));if(next>typed){typed=next;drawSpeech();}}
  if(playing){const to=Math.min(fixture.duration,t+speed*dt),p=commentary?points.find(p=>!visited.has(p.id)&&p.time>=t-.001&&p.time<=to+.001):null;
   if(p)open(p);else{const due=chats.filter(c=>!heard.has(c.time)&&c.time<=to+.001&&c.time>=t-.001);due.forEach(c=>heard.add(c.time));if(commentary)pending.push(...due.map(c=>({...c,queued:now})));t=to;
    if(t>=fixture.duration)finish();
    else speakNext(now);
    updateControls();drawBoard();
   }
  }
  requestAnimationFrame(tick);
 }
 requestAnimationFrame(tick);
})().catch(e=>{const el=document.getElementById('error');if(el){el.hidden=false;el.textContent=_t('review-ui.textContent.5',{message:e.message});}});
