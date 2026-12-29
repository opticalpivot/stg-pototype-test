// #41: a short look-only guide on the first campaign battle. It points at things and never gives an order.
(() => {
'use strict';
const SEEN='stg-tutorial-seen-v1';
const t=(key,p)=>I18N.t('tutorial.'+key,p);
const STEPS=[['goal',['#mission-status','#pause-pill']],['reports',['#info-report']],['troops',['#rail .chip','.chip']],['map',null],['time',['#advance']]];
let box=null;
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
 const running=!game.paused;game.paused=true;
 box=document.createElement('div');box.className='tutorial';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');
 const hole=document.createElement('div');hole.className='tutorial-hole';
 const card=document.createElement('div');card.className='tutorial-card';
 const who=document.createElement('b'),line=document.createElement('p'),count=document.createElement('span');
 const skip=document.createElement('button'),next=document.createElement('button');skip.type=next.type='button';skip.className='tutorial-skip';next.className='tutorial-next';
 const row=document.createElement('div');row.append(count,skip,next);card.append(who,line,row);box.append(hole,card);document.body.append(box);
 let index=0;
 function place(){
  const [key,selectors]=steps[index],r=rectOf(selectors);if(!r)return;
  const pad=6,x=Math.max(2,r.left-pad),y=Math.max(2,r.top-pad),w=Math.min(innerWidth-2,r.right+pad)-x,h=Math.min(innerHeight-2,r.bottom+pad)-y;
  Object.assign(hole.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});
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
 function keys(e){e.stopImmediatePropagation();if(e.key==='Escape'){e.preventDefault();close();}else if(e.key!=='Tab'){e.preventDefault();if(e.key==='Enter'||e.key===' '||e.key==='ArrowRight')advance();}}
 addEventListener('keydown',keys,true);addEventListener('resize',place);
 skip.onclick=e=>{e.stopPropagation();close();};box.onclick=advance;
 place();next.focus();
 return true;
}
// Offer it again from the battle settings.
const again=document.createElement('div');again.id='sheet-tutorial';
const button=document.createElement('button');button.type='button';button.style.width='100%';button.textContent=t('again');
button.onclick=()=>{closeSheet();setTimeout(start,50);};again.append(button);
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
window.BattleTutorial={start};
})();
