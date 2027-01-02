if(typeof require==='function'){require('../shared/i18n/i18n.js');require('../shared/i18n/zh-Hant/avg-battle.js');}
var _t=(key,params)=>globalThis.I18N.t(key,params);
/* AVG adapter for the shared optional side-game shell. */
(() => {
 function mountAvg(scene,chapter,nextStart,shared,surface,api){
   surface.innerHTML=`<div class="karin-cast"></div><div class="karin-choices" role="group" aria-label="${_t('avg-battle.mountAvg.innerHTML.3')}" hidden></div><div class="karin-script"><button type="button" data-skip title="${_t('avg-battle.skip.hint')}" aria-label="${_t('avg-battle.skip.hint')}">${_t('avg-battle.skip.label')}</button><strong class="karin-name"></strong><p aria-hidden="true"></p><span class="karin-reader" role="status"></span><span class="karin-cue" aria-hidden="true"></span><button type="button" data-reread hidden>${_t('avg-battle.mountAvg.innerHTML.1')}</button><button id="karin-handoff" type="button" hidden>${_t('avg-battle.mountAvg.innerHTML.2')}</button></div>`;
   const q=s=>surface.querySelector(s), cast=q('.karin-cast'),choices=q('.karin-choices'),name=q('.karin-name'),msg=q('p'),reader=q('.karin-reader'),cue=q('.karin-cue'),reread=q('[data-reread]'),handoff=q('#karin-handoff');
   let node=chapter.start,typing=null,finishLine=null,interruptTimer=null,dismiss=null;
   // Both campaign and lab resolve the scene's original art directory before mounting.
   const hearts={};
   if(scene.affection&&scene.background){
     for(const direction of ['up','down']){
       const image=new Image();
       image.src=new URL('affection-'+direction+'.webp',new URL(scene.background,document.baseURI)).href;
       hearts[direction]=image;
     }
   }
   let skipWait=0,skipRun=0,heartTimer=null;
   const stopSkip=()=>{clearTimeout(skipWait);clearInterval(skipRun);skipWait=skipRun=0;};
   function suspend(){
     clearTimeout(heartTimer);cast.querySelector('.karin-heart')?.remove();
     stopSkip();clearTimeout(typing);clearTimeout(interruptTimer);finishLine=null;dismiss=null;
     delete api.panel.dataset.handoff;handoff.hidden=true;
   }
   function reveal(line,then,pace=66){
     clearTimeout(typing);
     const chars=typeof Intl.Segmenter==='function'?Array.from(new Intl.Segmenter('zh-Hant',{granularity:'grapheme'}).segment(line),x=>x.segment):Array.from(line);
     reader.textContent=line;msg.textContent='';cue.textContent=_t('avg-battle.reveal.textContent.1');
     let cursor=0;
     finishLine=()=>{clearTimeout(typing);finishLine=null;msg.textContent=line;then();};
     const step=()=>{msg.textContent+=chars[cursor++];if(cursor>=chars.length)finishLine();else typing=setTimeout(step,/[。，！？、]/.test(chars[cursor-1])?110:pace);};
     if(chars.length)step();else finishLine();
   }
   const portrait=(id,i=0,all=[id])=>{const img=document.createElement('img');img.alt=scene.characters[id].name;const src=scene.characters[id].image;
    // Two or three people stand left to right; faces on either side look into the picture.
    const pos=all.length<2||(all.length===3&&i===1)?'center':i===0?'left':'right';
    const resolved=window.PortraitFacing?.resolve(src,pos)||{src,mirror:false};img.src=resolved.src;
    if(resolved.mirror)img.style.transform='scaleX(-1)';return img;};
   function go(id){
     if(id===nextStart){api.complete();return;}
     node=id;render();api.panel.focus({preventScroll:true});
   }
   function tap(){
     if(finishLine){finishLine();return;}
     if(dismiss){dismiss();return;}
     const n=scene.nodes[node];
     if(n.choices)return;
     if(n.next)go(n.next);else if(scene.chapters)api.complete();else api.hide();
   }
   function render(){
     const n=scene.nodes[node],speaker=n.speaker??scene.lead;
     api.backdrop(n.background??scene.background);name.textContent=scene.characters[speaker].name;
     cast.replaceChildren(...(n.cast??[speaker]).map(portrait));
     choices.replaceChildren();choices.hidden=true;reread.hidden=true;q('[data-skip]').hidden=!!n.choices;
     for(const c of n.choices??[]){
       const b=document.createElement('button');b.type='button';b.textContent=c.label;
       b.onclick=e=>{
         e.stopPropagation();
         const before=shared.affinity;
         if(scene.affection&&c.affectionDelta!==undefined&&!shared.applied.has(node)){
           shared.applied.add(node);shared.affinity=Math.max(0,Math.min(100,shared.affinity+10*c.affectionDelta));shared.update();
         }
         go(c.to);
         // Attach only to the response portrait. A new line or interruption replaces the cast.
         const delta=shared.affinity-before;
         if(delta && !api.panel.hidden){
           const heart=document.createElement('span');
           const direction=delta>0?'up':'down',image=hearts[direction];
           heart.className='karin-heart '+direction;
           // Keep the original Nagakute CSS image if a theme asset failed to load.
           if(image?.naturalWidth)heart.style.backgroundImage='url("'+image.src+'")';
           heart.setAttribute('aria-hidden','true');
           // Reduced-motion themes may disable animation events entirely.
           clearTimeout(heartTimer);
           heartTimer=setTimeout(()=>heart.remove(),1000);
           cast.append(heart);
         }
       };
       choices.append(b);
     }
     reveal(n.text,()=>{
       choices.hidden=!n.choices;reread.hidden=!!(scene.chapters||n.choices||n.next);
       cue.textContent=n.choices?_t('avg-battle.render.textContent.1'):n.next&&n.next!==nextStart?_t('avg-battle.render.textContent.2'):nextStart?_t('avg-battle.render.textContent.3'):_t('avg-battle.render.textContent.4');
       if(n.choices&&document.activeElement===api.panel)choices.firstElementChild?.focus({preventScroll:true});
     });
   }
   const listeners=new AbortController();
   api.panel.addEventListener('click',e=>{
     if(!e.target.closest('header,.karin-choices,button')&&!getSelection()?.toString())tap();
   },{signal:listeners.signal});
   api.panel.addEventListener('keydown',e=>{
     if(e.target===api.panel&&(e.key==='Enter'||e.key===' ')){e.preventDefault();if(!e.repeat)tap();}
   },{signal:listeners.signal});
   // Hold Ctrl to run through the lines; choices, the last line and a waiting report stop it.
   const skipStep=()=>{
     if(api.panel.hidden||!surface.isConnected){stopSkip();return;}
     if(dismiss)return;
     if(finishLine){finishLine();return;}
     const n=scene.nodes[node];
     if(!n.choices&&n.next&&n.next!==nextStart){go(n.next);finishLine?.();}
   };
   const skipDown=e=>{
     if(e.key!=='Control'||e.altKey||e.metaKey||e.shiftKey){stopSkip();return;}
     if(e.repeat||skipWait||skipRun||api.panel.hidden||!surface.isConnected)return;
     skipWait=setTimeout(()=>{skipWait=0;skipStep();skipRun=setInterval(skipStep,90);},180);
   };
   const skipUp=e=>{if(e.key==='Control')stopSkip();};
   // The button does the same for mouse and touch: one line at once, then keeps going while held.
   const skipButton=q('[data-skip]');
   const pressSkip=()=>{if(skipWait||skipRun)return;skipStep();skipWait=setTimeout(()=>{skipWait=0;skipRun=setInterval(skipStep,90);},300);};
   skipButton.addEventListener('pointerdown',e=>{if(e.button)return;e.preventDefault();e.stopPropagation();skipButton.setPointerCapture?.(e.pointerId);pressSkip();});
   for(const type of ['pointerup','pointercancel','lostpointercapture','blur'])skipButton.addEventListener(type,stopSkip);
   skipButton.addEventListener('click',e=>e.stopPropagation());
   skipButton.addEventListener('contextmenu',e=>e.preventDefault());
   skipButton.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();if(!e.repeat)pressSkip();}});
   skipButton.addEventListener('keyup',e=>{if(e.key===' '||e.key==='Enter')stopSkip();});
   // The panel keeps its key presses to itself, so listen there as well as on the page around it.
   for(const target of [api.panel,document]){
     target.addEventListener('keydown',skipDown,{signal:listeners.signal});
     target.addEventListener('keyup',skipUp,{signal:listeners.signal});
   }
   window.addEventListener('blur',stopSkip,{signal:listeners.signal});
   reread.onclick=()=>go(chapter.start);handoff.onclick=()=>dismiss?.();
   return {
     resume:render,suspend,destroy(){suspend();listeners.abort();},
     interrupt(done){
       if(dismiss)return;
       dismiss=done;api.panel.dataset.handoff='true';
       name.textContent=scene.characters[scene.lead].name;cast.replaceChildren(portrait(scene.lead));
       reread.hidden=true;choices.hidden=true;handoff.hidden=false;q('[data-skip]').hidden=true;
       reveal(scene.interrupt??_t('avg-battle.mountAvg.interrupt.1'),()=>{cue.textContent='';interruptTimer=setTimeout(done,1350);},44);
       handoff.focus({preventScroll:true});
     }
   };
 }
 if(!document.querySelector('#start-card')){window.BattleAvgMount=mountAvg;return;}
 const host=SideGameHost.create({
   flow:BattleSideFlow,
   isAvailable:()=>!!activeScenario&&!!campaignFieldOptions.interlude&&!game.over&&!game.reveal&&
      document.querySelector('#start-card').hidden&&document.querySelector('#sheet').hidden,
   isRunning:()=>!game.paused,
   statusText:()=>({paused:game.paused,label:_t(game.paused?'avg-battle.host.statusText.1':'avg-battle.host.statusText.2',{clock:clock(game.time)})}),
   returnFocus:()=>document.querySelector('#advance').focus({preventScroll:true})
 });
 let scene=null,configuredGame=null;
 function sync(){
   if(scene!==campaignFieldOptions.interlude||configuredGame!==game){
     scene=campaignFieldOptions.interlude;configuredGame=game;
     document.body.toggleAttribute('data-interlude',!!scene);
     document.body.toggleAttribute('data-interlude-affection',!!scene?.affection);
     if(!scene){host.configure(null);return;}
     const current=scene, chapters=scene.chapters??[{title:scene.title,start:scene.start,delay:scene.unlockAfter??0}];
     const shared={affinity:50,applied:new Set(),update:()=>{}};
     const lead=scene.characters[scene.lead], meta={title:scene.title,background:scene.background,portrait:lead.image};
     const entries=chapters.map((c,i)=>({
       title:c.title,delay:c.delay,notify:!!current.chapters||!!c.delay,
       waitLabel:i?_t('avg-battle.entries.waitLabel.1',{title:c.title}):_t('avg-battle.entries.waitLabel.2',{title:c.title}),
       mount:(surface,api)=>mountAvg(current,c,chapters[i+1]?.start,shared,surface,api)
     }));
     const adapter=campaignFieldOptions.sideGame==='wagon'?window.SudomerWagon:
       campaignFieldOptions.sideGame==='mist'?window.MistArchery:
       campaignFieldOptions.sideGame==='pok'?window.PokATok:
       campaignFieldOptions.sideGame==='duel'?window.KnightDuel:
       campaignFieldOptions.sideGame==='gold'?window.GoldenRoad:
       campaignFieldOptions.sideGame==='herb'?window.HerbEncounter:
       campaignFieldOptions.adjutant==='nagakute'?window.RiceShooter:null;
     if(adapter&&current.chapters){
       const initial=entries[0].delay;
       // Shuffle the AVG chapters once per battle (authored nextStart links stay fixed), then put the
       // mini-game first or second so its reward arrives while there is still a battle to use it in.
       for(let i=entries.length-1;i>0;i--){
         const j=Math.floor(Math.random()*(i+1));
         [entries[i],entries[j]]=[entries[j],entries[i]];
       }
       entries.splice(Math.floor(Math.random()*2),0,{...adapter.entry({background:meta.background,portrait:meta.portrait,isBattleRunning:()=>BattleSideFlow.canRunMini()}),kind:'mini'});
       entries.forEach((entry,i)=>{
         entry.delay=i?10:initial;
         entry.waitLabel=_t(i?'avg-battle.entries.waitLabel.1':'avg-battle.entries.waitLabel.2',{title:entry.title});
       });
     }
     host.configure(meta,entries);
     if(scene.affection){
       const meters=[host.caption,host.header].map(el=>{
         el.innerHTML=`<span class="karin-affection">${_t('avg-battle.meters.innerHTML.1')} <meter min="0" max="100" value="50" aria-label="${_t('avg-battle.meters.innerHTML.2')}"></meter></span>`;
         return el.querySelector('meter');
       });
       shared.update=()=>{for(const m of meters){m.value=shared.affinity;m.setAttribute('aria-valuetext',shared.affinity+' / 100');}};
       shared.update();
     }
   }
   host.refresh();
 }
 const observer=new MutationObserver(sync);
 for(const selector of ['#start-card','#sheet'])observer.observe(document.querySelector(selector),{attributes:true,attributeFilter:['hidden']});
 addEventListener('battle-interlude-ready',()=>{scene=null;sync();});
 addEventListener('battle-interlude-pause',()=>host.interrupt());
 addEventListener('dispatch-battle-finished',()=>host.end());
 sync();
})();
