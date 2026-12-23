/* Isolated information-first UI lab: same battle, no simulation change. */
(() => {
 const baseLayout=layout,baseDesktop=isDesktop,baseFeed=renderFeed,baseRefresh=refresh,baseReports=renderReports;
 const d=document,el=id=>d.getElementById(id),stage=el('stage'),clockBar=el('clock'),feedPanel=el('feed'),dock=el('command-dock'),hint=el('hint');
 let variant='original',opened=false,goalOpen=true,autoOpened=false,handledPause=0,lastSeen=0,scoutExpanded=false,selector,thumbNode,thumbAnchor,previousHistory=null;
 const active=()=>variant!=='original'&&!game?.reveal;
 const refined=()=> (variant==='f2'||(variant.startsWith('f3')||variant==='f4'))&&active();
 const belowCommands=()=>variant==='f3a'||variant==='f3c';
 const columns=()=>active()&&variant!=='e'&&stage.clientWidth>=600;
 isDesktop=()=>columns()?true:baseDesktop();
 const report=d.createElement('button');report.id='lab-report';report.type='button';report.setAttribute('aria-controls','reports');
 const goal=d.createElement('button');goal.id='lab-goal';goal.type='button';goal.textContent='勝利條件 ▾';goal.setAttribute('aria-controls','mission-status');
 const remaining=d.createElement('span');remaining.id='lab-remaining';
 const caption=d.createElement('div');caption.id='lab-caption';
 const scout=d.createElement('button');scout.id='lab-scout';scout.type='button';
 const reportEntries=()=>game?.briefings.filter(e=>e.report)||[];
 function state(){
  if(!active())return;
  if(opened)lastSeen=reportEntries()[0]?.id||lastSeen;
  const unread=reportEntries().filter(e=>e.id>lastSeen).length;
  const urgent=!!(game?.paused&&feed.pauseId&&reportEntries().some(e=>e.id===feed.pauseId&&e.important));
  d.body.dataset.infoOpen=opened?'1':'0';d.body.dataset.infoGoal=goalOpen?'1':'0';
  report.textContent=(urgent?'！':'')+'軍報'+(!opened&&unread?' '+Math.min(99,unread):'')+(opened?' ▴':' ▾');
  report.dataset.urgent=urgent?'1':'0';report.setAttribute('aria-expanded',String(opened));
  goal.textContent='勝利條件'+(goalOpen?' ▴':' ▾');goal.setAttribute('aria-expanded',String(goalOpen));
  const time=el('mission-status').textContent.match(/餘\s*([\d:]+)/);
  remaining.textContent=time?'剩餘 '+time[1]:'';
  remaining.hidden=goalOpen||!time;
  const auto=variant==='g'&&!!game?.autoScout;
  scout.hidden=!auto;scout.textContent='斥候 '+el('rail').querySelectorAll('.chip.scout').length+' 隊'+(scoutExpanded?' ▴':' ▾');scout.setAttribute('aria-expanded',String(scoutExpanded));
  d.body.dataset.infoAuto=auto?'1':'0';d.body.dataset.infoScouts=scoutExpanded?'1':'0';
 }
 report.onclick=()=>{opened=!opened;autoOpened=false;state();};
 goal.onclick=()=>{goalOpen=!goalOpen;state();layout();};
 scout.onclick=()=>{scoutExpanded=!scoutExpanded;state();};
 el('advance').addEventListener('click',()=>{if(active()&&autoOpened&&!game.paused){opened=false;autoOpened=false;state();}});
 function moveThumbnail(){
  const thumb=el('karin-launch');
  if(!thumb||!refined()||!columns())return;
  if(thumb!==thumbNode){thumbAnchor?.remove();thumbNode=thumb;thumbAnchor=d.createComment('preview thumbnail origin');thumb.before(thumbAnchor);}
  if(belowCommands()){if(thumb.previousElementSibling!==el('cmdbar'))el('cmdbar').after(thumb);}
  else if(thumb.parentElement!==el('desktop-tools'))el('desktop-tools').append(thumb);
  const a=el('advance').getBoundingClientRect();
  if(a.width&&a.height){for(const [k,v] of [['--karin-button-width',a.width],['--karin-button-height',a.height]])if(d.body.style.getPropertyValue(k)!==v+'px')d.body.style.setProperty(k,v+'px');}
 }
 function restoreThumbnail(){
  if(thumbNode&&thumbAnchor?.isConnected){thumbAnchor.after(thumbNode);thumbAnchor.remove();}
  thumbNode=null;thumbAnchor=null;
 }
 function clear(){
  restoreThumbnail();previousHistory=null;
  for(const id of ['infoLab','infoOpen','infoGoal','infoAuto','infoScouts','infoSmall'])delete d.body.dataset[id];
  for(const n of [report,goal,remaining,caption,scout,selector])n?.remove();
  for(const k of ['left','right','top','width','height','bottom'])clockBar.style[k]='';
  for(const id of ['reform','end-chip'])if(el(id).parentElement!==hint)hint.append(el(id));
  // Original layout owns all restored map, command and replay geometry.
 }
 function reportAt(x,y,w,h,fx,fy){
  for(const [key,val] of Object.entries({x:x-fx-feedPanel.clientLeft,y:y-fy-feedPanel.clientTop,w,h:Math.max(64,h)}))feedPanel.style.setProperty('--info-r'+key,val+'px');
 }
 function thumbAt(x,y,w,h){
  for(const [key,val] of Object.entries({x,y,w,h}))d.body.style.setProperty('--info-t'+key,val+'px');
 }
 function pane(id,box){applyBox(el(id),box);}
 layout=function(){
  if(!active()){clear();baseLayout();return;}
  // Reset moved elements before entering a different original layout mode.
  if(!columns()){
   for(const n of [selector,goal,remaining,caption,scout])n?.remove();
   for(const k of ['left','right','top','width','height','bottom'])clockBar.style[k]='';
   for(const id of ['reform','end-chip'])if(el(id).parentElement!==hint)hint.append(el(id));
  }
  baseLayout();
  if(!game)return;
  d.body.dataset.infoLab=variant;
  const w=stage.clientWidth,h=stage.clientHeight,small=w<1000||h<550;
  d.body.dataset.infoSmall=small?'1':'0';
  state();
  if(!columns()){
   // E: do not change the original map or dialogue sizes, only the report area.
   if(baseDesktop()){
    const side=Math.min(222,Math.floor(w*.18)),x=12,y=64,btnH=36;
    if(report.parentElement!==stage)stage.append(report);
    Object.assign(report.style,{position:'absolute',left:x+'px',top:y+'px',width:side+'px',height:btnH+'px'});
    const fr=feedPanel.getBoundingClientRect(),th=el('karin-launch')?.getBoundingClientRect();
    reportAt(x,y+btnH+7,side,Math.max(90,(th?.top||h-12)-y-btnH-15),fr.left,fr.top);
   }else{
    if(report.parentElement!==feedPanel)feedPanel.insertBefore(report,el('reports'));
    report.removeAttribute('style');
   }
   return;
  }
  if(selector.parentElement!==clockBar)clockBar.prepend(selector);
  if(caption.parentElement!==clockBar)clockBar.append(caption);
  if(remaining.parentElement!==clockBar)clockBar.append(remaining);
  if(goal.parentElement!==clockBar)clockBar.append(goal);
  if(report.parentElement!==clockBar)clockBar.append(report);
  report.removeAttribute('style');
  caption.textContent=activeScenario?.name||'戰場軍議';
  if(scout.parentElement!==dock)el('rail').after(scout);
  for(const id of ['reform','end-chip'])if(el(id).parentElement!==el('desktop-tools'))el('desktop-tools').append(el(id));
  const gap=small?6:12,left=small?132:Math.min(224,Math.round(w*.17)),rightW=small?148:Math.min(250,Math.max(212,Math.round(w*.19)));
  const sx=w-gap-rightW,center=left+2*gap,cw=sx-gap-center;
  const speech=small?Math.min(118,Math.max(94,Math.round(h*.28))):Math.min(205,Math.max(170,Math.round(h*.25)));
  const y=gap,fy=h-gap-speech,thumbH=small?66:Math.min(132,Math.round(h*.16));
  Object.assign(clockBar.style,{left:gap+'px',right:'auto',top:y+'px',width:left+'px',height:'auto',bottom:'auto'});
  const reportY=Math.round(clockBar.getBoundingClientRect().bottom)+gap;
  pane('feed',{left:center,top:fy,width:cw,height:speech});
  reportAt(gap,reportY,left,h-reportY-gap,center,fy);
  pane('command-dock',{left:sx,top:y,width:rightW,height:refined()?h-y-gap:h-y-gap-thumbH-gap});
  if(refined()){moveThumbnail();d.body.style.setProperty('--f2-thumbnail',thumbH+'px');}else thumbAt(sx,h-gap-thumbH,rightW,thumbH);
  const mapH=Math.max(40,fy-y-gap),scale=Math.min(cw/900,mapH/620),mw=900*scale,mh=620*scale;
  const ox=center+(cw-mw)/2,oy=y+(mapH-mh)/2;
  Object.assign(view,{scale,ox,oy,clip:{x:ox,y:oy,w:mw,h:mh}});
  renderBubble();draw();state();
 };
 // The base list emits newest received entries in reverse display order.
 // Reorder only F2 and its refined variants; never change the briefing queue or delivery time.
 renderReports=function(){
  const list=el('rep-list'),oldTop=list.scrollTop,history=!!histOpen;
  baseReports();
  if(!refined())return;
  const timestamp=node=>(node.querySelector('.rep-t')?.textContent.match(/\d+(?::\d+)+/)?.[0]||'0').split(':').reduce((sum,x)=>sum*60+Number(x),0);
  const rows=Array.from(list.children).reverse().sort((a,b)=>timestamp(b)-timestamp(a));
  list.replaceChildren(...rows);
  // Normal feed pins the latest at top. History can stay at the user's scroll position.
  list.scrollTop=history&&previousHistory===history?oldTop:0;
  previousHistory=history;
 };
 renderFeed=function(){
  baseFeed();
  if(active()&&variant==='g'&&game?.paused&&feed.pauseId&&feed.pauseId!==handledPause){
   handledPause=feed.pauseId;if(!opened){opened=true;autoOpened=true;}
  }
  state();
 };
 refresh=function(){baseRefresh();if(refined())moveThumbnail();state();};
 window.UILab={connect(choices,get,change){
  selector=d.createElement('select');selector.id='lab-layout';selector.setAttribute('aria-label','UI 版面');selector.title='同一局比較版面';
  for(const [value,label] of choices){const o=d.createElement('option');o.value=value;o.textContent=label;selector.append(o);}
  selector.onchange=()=>change(selector.value);this.set(get());
 },set(v){
  clear();variant=v;opened=v==='f2'||(v.startsWith('f3')||v==='f4');goalOpen=v!=='g';autoOpened=false;scoutExpanded=false;
  if(v==='g'&&game?.paused&&feed.pauseId){opened=true;autoOpened=true;handledPause=feed.pauseId;}
  if(selector)selector.value=v;
  layout();if(game)renderFeed();
 },get mode(){return variant;}};
})();
