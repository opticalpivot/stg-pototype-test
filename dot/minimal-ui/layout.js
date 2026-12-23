/* Isolated presentation-only experiment. Loaded solely by the UI lab wrapper. */
(() => {
  const baseLayout=layout, baseDesktop=isDesktop, baseFeed=renderFeed, baseRefresh=refresh;
  let variant='original', open=false, pauseId=0, autoOpened=false, lastReport=0, unseen=0, callback, select, badge;
  const d=document, el=id=>d.getElementById(id), box=(id,pos)=>applyBox(el(id),pos);
  const topControls=['advance','auto-scout','gear'];
  const stage=el('stage'), clockBar=el('clock'), feedPanel=el('feed');
  let scoutsOpen=false;const scouts=d.createElement('button');scouts.id='lab-scouts';scouts.type='button';scouts.onclick=()=>{scoutsOpen=!scoutsOpen;scoutUI();};
  function scoutUI(){const auto=modeActive()&&variant==='d'&&!!game?.autoScout;d.body.dataset.labAuto=auto?'1':'0';d.body.dataset.labScouts=scoutsOpen?'1':'0';scouts.textContent='自動斥候 '+el('rail').querySelectorAll('.chip.scout').length+' 隊 '+(scoutsOpen?'▴':'▾');scouts.setAttribute('aria-expanded',String(scoutsOpen));scouts.hidden=!auto;}
  const toggle=d.createElement('button');toggle.id='lab-reports';toggle.type='button';toggle.textContent='軍報 ▾';toggle.setAttribute('aria-expanded','false');
  toggle.onclick=()=>{open=!open;autoOpened=false;applyOpen();};
  el('advance').addEventListener('click',()=>{if(modeActive()&&autoOpened&&!game.paused){open=false;autoOpened=false;applyOpen();}});
  function applyOpen(){if(open)unseen=0;d.body.dataset.labOpen=open?'1':'0';toggle.textContent=(variant==='d'?'軍報／對話':'軍報')+(unseen?' '+Math.min(unseen,99):'')+(open?' ▴':' ▾');toggle.setAttribute('aria-expanded',String(open));}
  function modeActive(){return variant!=='original'&&!game?.reveal;}
  isDesktop=()=>modeActive()&&stage.clientWidth>=600?true:baseDesktop();
  const showControls=()=>{
    if(!select)return;
    for(const id of topControls){const n=el(id);if(n.parentElement!==clockBar)clockBar.insertBefore(n,el('hint'))}
    if(select.parentElement!==clockBar)clockBar.insertBefore(select,el('hint'));
    if(toggle.parentElement!==clockBar)clockBar.insertBefore(toggle,el('hint'));
    if(badge.parentElement!==clockBar)clockBar.append(badge);
  };
  const restore=()=>{
    delete d.body.dataset.lab;delete d.body.dataset.labOpen;delete d.body.dataset.labSmall;delete d.body.dataset.labAuto;delete d.body.dataset.labScouts;scouts.remove();
    if(select){select.remove();toggle.remove();badge.remove()}
    // The original layout restores geometry; relocate gear/advance through its own adapter.
  };
  function placeReport(x,y,w,h,fx,fy){feedPanel.style.setProperty('--lab-rx',(x-fx-feedPanel.clientLeft)+'px');feedPanel.style.setProperty('--lab-ry',(y-fy-feedPanel.clientTop)+'px');feedPanel.style.setProperty('--lab-rw',w+'px');feedPanel.style.setProperty('--lab-rh',Math.max(70,h)+'px');}
  function setThumb(x,y,w,h){for(const [k,v] of Object.entries({x,y,w,h}))d.body.style.setProperty('--lab-thumb-'+k,v+'px')}
  layout=function(){
    if(!modeActive()){restore();baseLayout();return}
    baseLayout();
    if(!game||stage.clientWidth<600)return;
    d.body.dataset.lab=variant;
    showControls();applyOpen();if(!scouts.isConnected)el('rail').after(scouts);scoutUI();
    const w=stage.clientWidth,h=stage.clientHeight,compact=w<1000||h<550;
    d.body.dataset.labSmall=compact?'1':'0';
    const gap=compact?5:10,top=compact?39:48,bot=gap,
      roster=compact?132:Math.min(240,Math.max(194,Math.round(w*.15))),
      left=compact?126:Math.min(250,Math.max(204,Math.round(w*.16))),
      thumbH=compact?58:90, thumbW=compact?112:148;
    let mx=gap,my=top+gap,mw=w-2*gap-roster-gap,mh=h-my-bot;
    const right=w-gap-roster,available=h-my-bot;
    let fx=gap,fy=my,fw=left,fh=100;
    if(variant==='a'){
      mx=left+2*gap;mw=right-gap-mx;
      const talkH=compact?104:Math.min(200,Math.round(available*.27));fy=h-bot-thumbH-gap-talkH;fh=talkH;
      placeReport(gap,my,left,fy-my-gap,fx,fy);
      box('command-dock',{left:right,top:my,width:roster,height:available});
      setThumb(gap,h-bot-thumbH,left,thumbH);
    }else if(variant==='b'){
      const side=compact?156:Math.min(305,Math.max(248,Math.round(w*.19))),sx=w-gap-side;
      mw=sx-gap-mx;
      const dockH=Math.round(available*(compact?.50:.39));
      box('command-dock',{left:sx,top:my,width:side,height:dockH});
      fx=sx;fw=side;fh=compact?78:Math.min(166,Math.max(100,Math.floor(available*.21)));fy=h-bot-thumbH-gap-fh;
      if(compact)placeReport(gap,my,Math.min(240,sx-gap*2),Math.min(235,available),fx,fy);
      else placeReport(sx,my+dockH+gap,side,fy-my-dockH-2*gap,fx,fy);
      setThumb(sx,h-bot-thumbH,side,thumbH);
    }else if(variant==='c'){
      const strip=compact?68:88;
      mh=available-strip-gap;fx=gap+thumbW+gap;fw=right-gap-fx;fy=h-bot-strip;fh=strip;
      const reportH=Math.min(mh,compact?176:230);placeReport(fx,fy-reportH-gap,Math.min(fw,compact?220:300),reportH,fx,fy);
      box('command-dock',{left:right,top:my,width:roster,height:available});
      setThumb(gap,h-bot-strip,thumbW,strip);
    }else{
      const slim=compact?126:Math.min(182,roster);const sx=w-gap-slim;
      mw=sx-gap-mx;
      box('command-dock',{left:sx,top:my,width:slim,height:available-thumbH-gap});
      fx=gap;fw=compact?232:340;fh=compact?98:142;fy=h-bot-fh;
      placeReport(fx,Math.max(my,fy-(compact?170:220)-gap),fw,Math.min(fy-my-gap,compact?170:220),fx,fy);
      setThumb(sx,h-bot-thumbH,slim,thumbH);
    }
    box('feed',{left:fx,top:fy,width:fw,height:fh});
    // Keep original map projection/hit testing in sync; never stretch or cut the world.
    const scale=Math.min(Math.max(30,mw)/900,Math.max(30,mh)/620),mapW=900*scale,mapH=620*scale;
    const ox=mx+(mw-mapW)/2,oy=my+(mh-mapH)/2;
    Object.assign(view,{scale,ox,oy,clip:{x:ox,y:oy,w:mapW,h:mapH}});
    badge.textContent=(compact?'圖 ':'地圖 ')+Math.round(100*mapH/(h||1))+'%';badge.title='地圖實際高度／畫面高度（未扣除視窗外框）';
    renderBubble();draw();
  };
  renderFeed=function(){
    baseFeed();
    const latest=game?.briefings[0]?.id||0;if(latest!==lastReport){if(lastReport&&latest>lastReport&&!open)unseen++;lastReport=latest;if(modeActive())applyOpen();}
    if(modeActive()&&game?.paused&&feed.pauseId&&feed.pauseId!==pauseId){pauseId=feed.pauseId;if(!open){autoOpened=true;open=true;}applyOpen();}
  };
  refresh=function(){baseRefresh();if(modeActive())scoutUI();};
  window.UILab={connect(choices,get,change){
    callback=change;select=d.createElement('select');select.id='lab-layout';select.setAttribute('aria-label','UI 版面');select.title='不重開戰役，直接比較版面';
    for(const [value,label] of choices){const o=d.createElement('option');o.value=value;o.textContent=label;select.append(o)}
    select.onchange=()=>callback(select.value);
    badge=d.createElement('span');badge.id='lab-ratio';this.set(get());
  },set(v){variant=v;autoOpened=false;open=v==='a'||(v==='b'&&stage.clientWidth>=1000&&stage.clientHeight>=550);if(game?.paused&&feed.pauseId&&v!=='original'){open=true;autoOpened=true;}if(select)select.value=v;layout();},get mode(){return variant}};
})();
