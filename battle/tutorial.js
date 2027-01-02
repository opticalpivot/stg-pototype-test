// #41: a short look-only guide on the first campaign battle. It points at things and never gives an order.
(() => {
'use strict';
const SEEN='stg-tutorial-seen-v1';
const t=(key,p)=>I18N.t('tutorial.'+key,p);
const STEPS=[['goal',['#mission-status','#pause-pill']],['reports',['#info-report']],['troops',['#rail .chip','.chip']],['map',null],['orders',null],['routes',null],['scouting',null],['time',['#advance']]];
let box=null;
const examples={
 orders:[['move','moving'],['hold','holding'],['disengage','withdrawing']],
 routes:[['best',0],['direct',1]],
 scouting:[['loop','repeat'],['observe','single'],['watch','ambush']]
};
// A fixed diagram, deliberately independent of the active battlefield and its units.
function mapExample(){
 const pair=document.createElement('section');pair.className='guide-map';
 for(const key of ['lastReport','exampleNow']){
  const panel=document.createElement('figure'),label=document.createElement('figcaption');
  const tile=document.createElement('div');
  if(key==='exampleNow'){
   const scout=document.createElement('small');
   scout.textContent=t('scoutLabel');tile.append(scout);
  }
  label.textContent=t(key);panel.append(label,tile);pair.append(panel);
 }
 const action=document.createElement('footer');action.textContent=t('mapAction');pair.append(action);
 return pair;
}
function illustrate(container,key){
 container.replaceChildren();
 for(const [name,icon] of examples[key]||[]){
  const row=document.createElement('li'),label=document.createElement('strong');
  if(key==='routes'){
   const pair=document.createElement('template');pair.innerHTML=routeSymbols(false);
   label.append(pair.content.children[icon].firstElementChild);
  }else label.append(themedIcon(icon));
  label.append(t(name));
  const detail=document.createElement('span');detail.textContent=t(name+'Text');
  row.append(label,detail);container.append(row);
 }
 container.hidden=!container.childElementCount;
}
const seen=()=>{try{return localStorage.getItem(SEEN)==='1'}catch{return true}};
const remember=()=>{try{localStorage.setItem(SEEN,'1')}catch{}};
// The union of what is visible for the selectors; the map is the drawn board itself.
function rectOf(selectors){
 if(!selectors){const c=view.clip;if(!c)return null;const s=document.querySelector('#stage').getBoundingClientRect();return {left:s.left+c.x,top:s.top+c.y,right:s.left+c.x+c.w,bottom:s.top+c.y+c.h};}
 const rects=selectors.flatMap(q=>[...document.querySelectorAll(q)]).map(e=>e.getBoundingClientRect()).filter(r=>r.width>4&&r.height>4&&r.bottom>0&&r.right>0&&r.left<innerWidth&&r.top<innerHeight);
 return rects.length?{left:Math.min(...rects.map(r=>r.left)),top:Math.min(...rects.map(r=>r.top)),right:Math.max(...rects.map(r=>r.right)),bottom:Math.max(...rects.map(r=>r.bottom))}:null;
}
function start(){
 if(box||!game||game.over||game.reveal)return false;
 const steps=STEPS.filter(([,q])=>rectOf(q));
 if(!steps.length)return false;
 clearTip();
 const running=!game.paused;game.paused=true;
 box=document.createElement('div');box.className='tutorial';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');
 const hole=document.createElement('div');hole.className='tutorial-hole';
 const card=document.createElement('div');card.className='tutorial-card';
 const who=document.createElement('b'),line=document.createElement('p'),count=document.createElement('span');
 const skip=document.createElement('button'),next=document.createElement('button');skip.type=next.type='button';skip.className='tutorial-skip';next.className='tutorial-next';
 const samples=document.createElement('ul'),pair=mapExample();
 const row=document.createElement('div');row.append(count,skip,next);card.append(who,line,pair,samples,row);box.append(hole,card);document.body.append(box);
 let index=0;
 function place(){
  const [key,selectors]=steps[index],r=rectOf(selectors);if(!r)return;
  const pad=6,x=Math.max(2,r.left-pad),y=Math.max(2,r.top-pad),w=Math.min(innerWidth-2,r.right+pad)-x,h=Math.min(innerHeight-2,r.bottom+pad)-y;
  Object.assign(hole.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});
  illustrate(samples,key);
  pair.hidden=key!=='map';
  card.classList.toggle('tutorial-example',!pair.hidden||!!examples[key]);
  who.textContent=adj().name;line.textContent=t(key);count.textContent=(index+1)+' / '+steps.length;
  skip.textContent=t('skip');next.textContent=t(index===steps.length-1?'done':'next');
  // Beside the highlighted thing when there is room, otherwise along the bottom (or top) edge.
  const cw=card.offsetWidth,ch=card.offsetHeight,gap=12,clamp=(v,max)=>Math.max(8,Math.min(v,max-8));
  let left,top;
  if(innerWidth-(x+w)>=cw+gap){left=x+w+gap;top=clamp(y,innerHeight-ch);}
  else if(x>=cw+gap){left=x-cw-gap;top=clamp(y,innerHeight-ch);}
  else{left=(innerWidth-cw)/2;top=y+h/2<innerHeight/2?innerHeight-ch-8:8;}
  card.style.left=left+'px';card.style.top=top+'px';
 }
 function close(){
  remember();removeEventListener('keydown',keys,true);removeEventListener('resize',place);box.remove();box=null;
  if(running&&!game.over&&!game.reveal){game.paused=false;simulationRemainder=0;}
  refresh();
 }
 const advance=()=>{if(++index>=steps.length)close();else place();};
 // While the guide is up, game shortcuts (Space, numbers, Esc) must not reach the board.
 function keys(e){
  e.stopImmediatePropagation();e.preventDefault();
  if(e.key==='Tab')return (document.activeElement===next?skip:next).focus();
  const activate=e.key==='Enter'||e.key===' ';
  if(e.key==='Escape'||(activate&&document.activeElement===skip))close();
  else if(activate||e.key==='ArrowRight')advance();
 }
 addEventListener('keydown',keys,true);addEventListener('resize',place);
 skip.onclick=e=>{e.stopPropagation();close();};box.onclick=advance;
 place();next.focus();
 return true;
}
// Offer it again from the battle settings.
const again=document.createElement('div');again.id='sheet-tutorial';
const button=document.createElement('button');button.type='button';button.style.width='100%';button.textContent=t('again');
button.onclick=()=>{closeSheet();start();};again.append(button);
document.querySelector('#sheet h2')?.after(again);
const begin=DispatchBattle.start;
DispatchBattle.start=function(map,options){
 const result=begin.call(this,map,options);
 // First campaign battle only. Automated test browsers are left alone.
 if(!seen()&&!navigator.webdriver)Promise.resolve(result).then(()=>{
  // The host reveals the frame after the art is ready; wait until the board is really on screen.
  let tries=0;const wait=()=>{if(seen()||box)return;const f=window.frameElement;if((f&&f.style.visibility==='hidden')||!view.clip){if(++tries<200)setTimeout(wait,100);return;}start();};
  setTimeout(wait,200);
 });
 return result;
};
// Both command surfaces rebuild their buttons when the draft changes.
const tip=document.createElement('div');
tip.className='command-tip';tip.id='command-tip';tip.hidden=true;tip.setAttribute('role','tooltip');
document.body.append(tip);
let target=null,timer,previousTitle;
function clearTip(){
 clearTimeout(timer);tip.hidden=true;
 if(target){
  target.removeAttribute('aria-describedby');
  if(previousTitle===null)target.removeAttribute('title');else target.title=previousTitle;
  target=null;
 }
}
function hint(b){
 if(b.matches('.route-toggle'))return b.getAttribute('aria-pressed')==='true'?'tipDirect':'tipBest';
 if(b.dataset.task==='disengage'&&b.disabled){
  const u=game.own[0][selected];
  return u&&(u.withdrawing||u.routing||u.escaped)?'busy':'noReport';
 }
 return {move:'moveText',hold:'tipHold',disengage:'tipOut',loop:'loopText',observe:'tipOnce',watch:'watchText'}[b.dataset.task];
}
function offer(e){
 const b=e.target.closest?.('button[data-task],button.route-toggle');
 if(!b||!b.closest('#cmdbar,#bubble')||box||e.pointerType==='touch')return;
 const keyboard=e.type==='focusin';
 if(keyboard&&!b.matches(':focus-visible'))return;
 if(target===b&&!keyboard)return;
 clearTip();
 const key=hint(b);if(!key)return;
 target=b;previousTitle=b.getAttribute('title');b.title='';
 const show=()=>{
  if(!b.isConnected||!b.getClientRects().length||box||!document.querySelector('#sheet').hidden)return clearTip();
  tip.textContent=t(key);tip.hidden=false;b.setAttribute('aria-describedby',tip.id);
  const r=b.getBoundingClientRect(),w=tip.offsetWidth,h=tip.offsetHeight;
  tip.style.left=Math.max(6,Math.min(innerWidth-w-6,r.left+(r.width-w)/2))+'px';
  tip.style.top=(r.top>=h+8?r.top-h-6:r.bottom+6)+'px';
 };
 if(keyboard)show();else timer=setTimeout(show,600);
}
for(const type of ['pointerover','focusin'])document.addEventListener(type,offer,true);
for(const type of ['pointerout','focusout'])document.addEventListener(type,e=>{
 if(target&&target.contains(e.target)&&!target.contains(e.relatedTarget))clearTip();
},true);
for(const type of ['pointerdown','click','resize','blur','scroll'])window.addEventListener(type,clearTip,true);
document.addEventListener('keydown',e=>{if(e.key==='Escape')clearTip()},true);
const observer=new MutationObserver(()=>{if(target&&(!target.isConnected||!target.getClientRects().length))clearTip()});
for(const id of ['cmdbar','bubble'])observer.observe(document.getElementById(id),{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});
window.BattleTutorial={start};
})();
