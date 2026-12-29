/* Fictional Kawanakajima rail-archery exercise. Movement belongs to the game, never to input. */
(() => {
'use strict';
if(typeof require==='function'){require('../../shared/i18n/i18n.js');require('../../shared/i18n/zh-Hant/game-mist.js');}
var _t=(key,params)=>globalThis.I18N.t(key,params);
const W=320,H=180,RUN=61000,NEAR=.21;
const RAIL_SPACING=.62,LOOK=2550;
const SHOT_DELAY=310;
const MODES={easy:{hearts:5,flight:1900,alert:.50,radius:23,spread:150,jitter:90,doubles:0,extra:0},normal:{hearts:4,flight:1650,alert:.56,radius:20,spread:160,jitter:160,doubles:3,extra:0},hard:{hearts:3,flight:1260,alert:.68,radius:14,spread:180,jitter:220,doubles:6,extra:7}};
const root=typeof document==='undefined'?null:new URL('./',document.currentScript.src);
const art=name=>new URL(name,root).href;
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const path=z=>Math.sin(z/325)*30+Math.sin(z/710)*19;
const grounds=[
 {at:0,name:_t('game-mist.grounds.name.1'),kind:'river',dirt:['#bcac86','#a8936f'],bank:['#81998c','#768e87']},
 {at:8400,name:_t('game-mist.grounds.name.2'),kind:'reed',dirt:['#b6aa82','#a99c75'],bank:['#838f69','#748261']},
 {at:17000,name:_t('game-mist.grounds.name.3'),kind:'pine',dirt:['#ac9876','#9e8b68'],bank:['#647969','#596d60']},
 {at:24400,name:_t('game-mist.grounds.name.4'),kind:'bridge',dirt:['#a28162','#82674f'],bank:['#638e9a','#537e8e']},
 {at:32700,name:_t('game-mist.grounds.name.5'),kind:'stony',dirt:['#9f9c8e','#928e80'],bank:['#789186','#617f77']},
 {at:47100,name:_t('game-mist.grounds.name.6'),kind:'reed',dirt:['#baaa8a','#9e9073'],bank:['#72877c','#647a73']}
];
const attackers=new Set([1,4,8,10,13,16,19,22,26,29,31,34,38,41,45]);
const hurdles=[11600,26750];
const LANE=[_t('game-mist.LANE.1'),_t('game-mist.LANE.2'),_t('game-mist.LANE.3')];
const objects={rocks:_t('game-mist.objects.rocks.1'),fence:_t('game-mist.objects.fence.1'),pine:_t('game-mist.objects.pine.1')};
const blocks=[
 [7900,0,'rocks',-1],[14300,-1,'fence',0],[20100,0,'pine',1],
 [27000,1,'rocks',0],[32600,0,'fence',-1],[38900,-1,'pine',0],
 [44700,0,'rocks',1],[50800,1,'fence',0],[56500,0,'rocks',-1]
];
let current=0;
const route=blocks.map(([at,blocked,kind,preferred])=>{
 const from=current;
 if(current===blocked)current=[-1,0,1].filter(l=>l!==blocked&&Math.abs(l-from)===1)
  .sort((a,b)=>Math.abs(a-preferred)-Math.abs(b-preferred))[0];
 return {at,blocked,kind,from,to:current};
});
const baseShots=[
 [1200,-.48,'target'],[3450,.48,'target'],[5600,-.73,'ally'],[6360,.67,'target'],[7750,-.3,'target'],
 [9600,.36,'target'],[10350,-.64,'target'],[12220,.68,'ally'],[12520,-.58,'target'],[14340,.76,'target'],
 [15500,-.38,'target'],[16600,.18,'ally'],[17720,.62,'target'],[18320,-.70,'target'],[20080,.18,'target'],
 [21320,-.65,'ally'],[21750,.62,'target'],[23120,-.42,'target'],[24400,.58,'target'],[24820,-.70,'target'],
 [26200,.59,'ally'],[27140,-.56,'target'],[28220,.73,'target'],[28820,-.56,'target'],[30200,-.08,'ally'],
 [31400,.52,'target'],[32540,-.72,'target'],[33600,.76,'target'],[34960,.36,'ally'],[35550,-.57,'target'],
 [36460,.60,'target'],[37140,-.72,'target'],[38400,.15,'target'],
 [40200,-.56,'ally'],[41340,.65,'target'],[42420,-.7,'target'],[44400,.31,'target'],
 [45700,.64,'ally'],[46800,-.55,'target'],[47950,.59,'target'],[49350,-.20,'ally'],
 [50700,.72,'target'],[52460,-.66,'target'],[54050,.21,'target'],[55200,-.69,'ally'],
 [56580,.67,'target'],[57880,-.54,'target']
];
function setup(difficulty='normal',random=Math.random){
 const mode=MODES[difficulty]||MODES.normal;
 const rows=baseShots.map(([at,lane,type],i)=>({at:at+(i<12?0:Math.round((random()*2-1)*mode.jitter)),lane,type,archer:attackers.has(i)&&type==='target',base:i}));
 // Hard mode adds seven ordinary targets in open spaces of the existing rail.
 const extra=[[19250,-.2],[22550,.34],[25500,.28],[30700,-.35],[34300,.15],[41950,-.33],[53100,.34]];
 for(const [at,lane] of extra.slice(0,mode.extra))rows.push({at:at+Math.round((random()*2-1)*120),lane:random()<.5?lane:-lane,type:'target',archer:false,base:-1});
 rows.sort((a,b)=>a.at-b.at);
 const shots=rows.map(r=>[r.at,r.lane,r.type]);
 const archers=new Set(rows.flatMap((r,i)=>r.archer?[i]:[]));
 const double=new Set(), possible=[...archers].filter(i=>rows[i].base>=12);
 // First pair is introduced after two ordinary volleys; later pairs are randomized.
 if(mode.doubles){double.add(rows.findIndex(r=>r.base===8));while(double.size<mode.doubles&&possible.length){const i=possible.splice(Math.floor(random()*possible.length),1)[0];double.add(i);}}
 const timings=rows.map((r,i)=>({
  cast:r.base>=0&&r.base<12?1300:Math.round(1300+random()*420),
  flight:r.base>=0&&r.base<12?mode.flight:mode.flight+Math.round((random()*2-1)*mode.spread),
  count:double.has(i)?2:1
 }));
 return {mode,shots,timings,attackers:archers};
}
function makeVolley(i,elapsed,t,timing){
 const base={shooter:i,at:elapsed,flight:timing.flight,x:t.px,y:t.py,warned:false};
 if(timing.count===1)return [{...base,toX:122+(i*23)%86,toY:89+(i*11)%36}];
 // Both arrows appear together. Separate gold rings and slightly stagger their arrival.
 const order=i%2?[-1,1]:[1,-1];
 return order.map((side,j)=>({...base,x:t.px+side*3,toX:160+side*38,toY:99+j*14,flight:timing.flight+j*300}));
}
function point(arrow,elapsed,mode){
 const p=clamp((elapsed-arrow.at)/arrow.flight,0,1),ease=p*p*(2-p);
 return {arrow,x:arrow.x+(arrow.toX-arrow.x)*ease,y:arrow.y+(arrow.toY-arrow.y)*ease,p,ready:p>=mode.alert&&p<1};
}
function parryIndex(arrows,elapsed,mode,x,y){
 let index=-1,dist=Infinity;
 for(let i=0;i<arrows.length;i++){const a=point(arrows[i],elapsed,mode),d=Math.hypot(x-a.x,y-a.y);if(a.ready&&d<=mode.radius&&d<dist){index=i;dist=d;}}
 return index;
}
// All distant figures use the same neutral silhouette. Color and allegiance
// become readable with distance, not according to the unit's team.
function identityVisibility(t){
 const smooth=(from,to)=>{const p=clamp((t-from)/(to-from),0,1);return p*p*(3-2*p);};
 return {body:smooth(.30,.44),flag:smooth(.35,.40)};
}
function rating({hits,parries,mistakes,health,elapsed,mode,shots}){
 const total=shots.filter(s=>s[2]==='target').length;
 return clamp(Math.round(60*hits/total+25*elapsed/RUN+15*health/mode.hearts+Math.min(10,parries*2)-mistakes*4),0,100);
}
function closing(score,health){
 if(!health)return _t('game-mist.closing.1');
 if(score>=85)return _t('game-mist.closing.2');
 if(score>=60)return _t('game-mist.closing.3');
 return _t('game-mist.closing.4');
}
const lines=[
 _t('game-mist.lines.1'),
 _t('game-mist.lines.2')
];
// Sound effects (#28), in this campaign's instruments. Drawing the bow and a plain miss are silent.
const SOUNDS={
 shoot:[[0,'noise',1500,.11,.22],[0,'lute',196,.12,.12]],
 hit:[[0,'wood',520,.09,.2],[.05,'lute',587.33,.22,.18]],
 wrong:[[0,'drum',130,.3,.34],[.02,'lute',207.65,.3,.14]],
 warn:[[0,'wood',1250,.08,.14],[.11,'wood',1250,.08,.14]],
 parry:[[0,'metal',1170,.16,.14],[0,'noise',2200,.05,.14]],
 hurt:[[0,'drum',160,.26,.4]],
 arrive:[[0,'fue',440,.3,.14],[.26,'fue',493.88,.3,.14],[.52,'fue',587.33,.9,.15],[.52,'lute',293.66,.7,.12]],
 fail:[[0,'fue',440,.4,.13],[.36,'fue',311.13,.9,.13],[.36,'drum',100,.6,.26]]
};
function reward(score,arrived){return {tier:score>=70?3:score>=40?2:1,line:arrived?_t('game-mist.reward.line.1'):_t('game-mist.reward.line.2')};}
function entry({delay=0,background,portrait,isBattleRunning=()=>true}={}){
 return {title:_t('game-mist.entry.1'),delay,notify:true,waitLabel:_t('game-mist.entry.waitLabel.1'),mount(surface,api){
  const {mode,shots,timings,attackers}=setup(api.difficulty?.()||'normal');
  const HEARTS=mode.hearts,PARRY_RADIUS=mode.radius;
  surface.innerHTML=`<div class="mist-card">
   <div data-mist-intro tabindex="0" role="button" aria-label="${_t('game-mist.mount.innerHTML.14')}"><img alt=""><div><small>${_t('game-mist.mount.innerHTML.1')}</small><strong>${_t('game-mist.mount.innerHTML.2')}</strong><p></p><span>${_t('game-mist.mount.innerHTML.3')}</span></div></div>
   <section data-mist-play hidden>
    <div class="mist-hud"><span data-mist-area></span><b data-mist-health aria-label="${_t('game-mist.mount.innerHTML.15')}">♥♥♥</b><b data-mist-time>${_t('game-mist.mount.innerHTML.4')}</b><b data-mist-score>${_t('game-mist.mount.innerHTML.5')}</b></div>
    <div class="mist-view"><canvas width="320" height="180" aria-label="${_t('game-mist.mount.innerHTML.16')}"></canvas><span data-mist-route hidden></span><b data-mist-warning aria-live="polite" hidden></b><b data-mist-note aria-live="polite" hidden></b></div>
    <div class="mist-help"><span>${_t('game-mist.mount.innerHTML.6')}</span><button data-mist-resume type="button" hidden>${_t('game-mist.mount.innerHTML.7')}</button></div>
   </section>
   <section data-mist-result hidden><img class="mist-result-portrait" alt="${_t('game-mist.mount.innerHTML.2')}"><div><strong>${_t('game-mist.mount.innerHTML.8')}</strong><p></p><p class="mist-result-line"></p><button type="button" data-mist-done>${_t('game-mist.mount.innerHTML.9')}</button></div></section>
   <section data-mist-ask hidden><p>${_t('game-mist.mount.innerHTML.10')}</p><button type="button" data-mist-keep>${_t('game-mist.mount.innerHTML.11')}</button> <button type="button" data-mist-abandon>${_t('game-mist.mount.innerHTML.12')}</button></section>
   <footer><button type="button" data-mist-quit>${_t('game-mist.mount.innerHTML.13')}</button></footer>
  </div>`;
  const q=s=>surface.querySelector(s),intro=q('[data-mist-intro]'),play=q('[data-mist-play]'),canvas=q('canvas'),g=canvas.getContext('2d');
  const ask=q('[data-mist-ask]'),resume=q('[data-mist-resume]'),note=q('[data-mist-note]'),warning=q('[data-mist-warning]'),healthHUD=q('[data-mist-health]');
  const listeners=new AbortController(),opt={signal:listeners.signal},keys=new Set(),removed=new Set(),fired=new Map(),fog=new Image(),ally=new Image(),enemy=new Image();
  fog.src=art('mist.webp');ally.src=art('ally.webp?v=mist2');enemy.src=art('enemy.webp?v=mist2');
  const terrainArt=Object.fromEntries(['dirt','grass','reeds','rocks','pine','fence'].map(name=>{
    const img=new Image();img.src=art(name+'.webp?v=mist4');return [name,img];
  }));
  const poses=Object.fromEntries(['ally','enemy'].map(role=>[role,Array.from({length:3},(_,i)=>{
    const img=new Image();img.src=art(role+'-'+i+'.webp?v=mist3');return img;
  })]));
  if(portrait){intro.querySelector('img').src=portrait;q('.mist-result-portrait').src=portrait;}
  api.backdrop(background);
  let phase='intro',line=0,elapsed=0,last=0,frame=0,shown=false,running=false,blocked=false,aimX=160,aimY=93,nextFire=0,score=0,hits=0,mistakes=0,streak=0,headline='',noteUntil=0,trace=null;
  const sound=window.SideGameSfx?.create(SOUNDS)||{unlock(){},play(){},close(){},played:[]};
  const ring=id=>{sound.play(id);surface.dataset.sfxPlayed=JSON.stringify(sound.played);};
  for(const type of ['pointerdown','keydown'])api.panel.addEventListener(type,sound.unlock,{...opt,capture:true,passive:true});
  let health=HEARTS,parries=0,incoming=[],hold=null,release=null,slash=null,hurtUntil=0;
  const rect=(color,x,y,w,h)=>{g.fillStyle=color;g.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));};
  function polygon(color,pts){g.fillStyle=color;g.beginPath();for(let i=0;i<pts.length;i++){const [x,y]=pts[i];if(i)g.lineTo(Math.round(x),Math.round(y));else g.moveTo(Math.round(x),Math.round(y));}g.closePath();g.fill();}
  const write=(sel,x)=>{const e=q(sel);if(e.textContent!==x)e.textContent=x;};
  const world=()=>elapsed*.103;
  const loaded=img=>img.complete&&img.naturalWidth>0;
  const ground=()=>grounds.findLast(g=>elapsed>=g.at);
  function jumping(){
   const start=hurdles.find(at=>elapsed>=at&&elapsed<at+950);
   if(start===undefined)return 0;
   const arc=Math.sin((elapsed-start)/950*Math.PI);
   return arc*arc*8;
  }
  const swing=()=>path(world())*.14;
  const horizon=()=>69+jumping();
  let cameraRail=0,travelRail=0,gateCue=null;
  function followRoute(){
   cameraRail=0;travelRail=0;gateCue=null;
   for(const g of route){
    if(elapsed>=g.at-420){cameraRail=g.to;travelRail=g.to;}
    else if(elapsed>=g.at-1670){
     const f=(elapsed-g.at+1670)/1250,e=f*f*(3-2*f);
     cameraRail=g.from+(g.to-g.from)*e;travelRail=Math.round(cameraRail);
    }
    if(!gateCue&&elapsed>=g.at-2160&&elapsed<g.at+330)gateCue=g;
    if(elapsed<g.at-1670)break;
   }
  }
  function proj(depth,lane){
   const z=world(),near=1-depth;
   const mid=W/2+swing()+(path(z+depth*260)-path(z))*(.48+.19*near);
   return {x:mid+(lane-cameraRail*RAIL_SPACING)*(14+near*132),y:horizon()+near*near*86};
  }
  function targetBox(i){
   const [at,lane,type]=shots[i],t=(elapsed-at)/3050;
   if(t<0||t>1||removed.has(i))return null;
   const part=clamp(t,0,1),p=proj(1-part,lane+Math.sin(t*4+i)*Math.min(.18,part*.20));
   const size=5+24*part;
   return {i,type,t,px:p.x,py:p.y-size*.8,size};
  }
  function bitmapFloor(tile,x0,x1,y,depth,kind){
   if(x1-x0<1)return;
   const img=terrainArt[tile];
   if(!loaded(img)){rect(tile==='grass'?'#748976':'#b5a383',x0,y,x1-x0,1);return;}
   const iw=img.naturalWidth,ih=img.naturalHeight;
   const beyond=Math.max(0,y-horizon()-86);
   const row=Math.floor((world()+depth*260-beyond*2.25)*.53);
   const sy=((row%ih)+ih)%ih;
   const sw=Math.max(1,Math.round(iw*(tile==='grass'?.88:.72)));
   const sx=Math.max(0,Math.min(iw-sw,(kind+1)*Math.round((iw-sw)/2)));
   // A perspective scanline samples bitmap grain; there are no drawn lane markings.
   g.drawImage(img,sx,sy,sw,1,Math.round(x0),y,Math.max(1,Math.round(x1)-Math.round(x0)),1);
  }
  function prop(name,depth,lane,scale=1){
   const img=terrainArt[name];if(!loaded(img)||depth<=0||depth>=1)return;
   const p=proj(depth,lane),n=1-depth;
   const h=Math.max(2,Math.round((name==='pine'?57:name==='fence'?34:28)*scale*n));
   const w=Math.max(2,Math.round(h*img.naturalWidth/img.naturalHeight));
   const mist=depth*.45;
   g.globalAlpha=1-mist;
   g.drawImage(img,Math.round(p.x-w*.5),Math.round(p.y-h),w,h);
   g.globalAlpha=1;
  }
  function scenery(){
   g.imageSmoothingEnabled=false;rect('#a8b0a4',0,0,W,H);
   const side=Math.round(swing()*.84-cameraRail*9),lift=Math.round(jumping()*.67),zone=ground(),bridge=zone.kind==='bridge';
   if(loaded(fog))g.drawImage(fog,-24+side,-9+lift,W+48,191);
   const hill=horizon(),from=Math.floor(hill)+1;
   for(let y=from;y<H;y++){
    const near=Math.sqrt(clamp((y-hill)/86,0,1)),depth=1-near;
    const shore=proj(depth,(zone.kind==='river'||bridge)?-1.08:-1.7).x;
    g.globalAlpha=.12+near*.78;
    bitmapFloor('grass',Math.max(0,shore),W,y,depth,0);
    for(const n of [-1,0,1]){
     const wobble=Math.sin((world()+depth*260)/96+n)*.020;
     const l=proj(depth,n*RAIL_SPACING-.235+wobble).x,r=proj(depth,n*RAIL_SPACING+.235+wobble).x;
     g.globalAlpha=.16+near*.81;
     bitmapFloor('dirt',l,r,y,depth,n);
    }
   }
   g.globalAlpha=1;
   const stuff=[];
   for(let i=13;i>=0;i--){
    const d=(i*23-world()%23)/300;
    if(d<=0||d>=1)continue;
    const seed=i+Math.floor(world()/23);
    for(const side of [-1,1]){
     const pick=zone.kind==='pine'?[ 'pine','reeds','pine','rocks' ]:bridge?[ 'fence','reeds','rocks','fence' ]:
       zone.kind==='stony'?[ 'rocks','reeds','rocks','pine' ]:['reeds','rocks','reeds','pine'];
     stuff.push([d,side*(1.06+(seed%4)*.105),pick[Math.abs(seed+side)%pick.length],.78+(seed%3)*.16]);
    }
    if(seed%3===1)stuff.push([d,seed%2?.29:-.29,zone.kind==='stony'?'rocks':'reeds',.54]);
   }
   for(const block of route){
    const d=(block.at-elapsed)/LOOK;
    if(d>0&&d<1)stuff.push([d,block.blocked*RAIL_SPACING,block.kind,block.kind==='pine'?.76:1.14]);
   }
   for(const at of hurdles){
    const d=(at-elapsed+440)/2300;
    if(d>0&&d<.95)stuff.push([d,cameraRail*RAIL_SPACING,'fence',.65]);
   }
   stuff.sort((a,b)=>b[0]-a[0]);
   for(const [depth,lane,name,scale] of stuff)prop(name,depth,lane,scale);
   const drift=(elapsed/52)%360;
   g.globalAlpha=zone.kind==='reed'?.31:.19;
   rect('#e5e2cd',-120+drift,Math.round(hill-10),151,3);
   rect('#eee9d5',198-drift*.7,Math.round(hill+8),169,3);
   g.globalAlpha=1;
  }
  function paintTarget(t){
   const {i,type,px:x,py:y,size:s}=t,isAlly=type==='ally';
   const role=isAlly?'ally':'enemy',age=elapsed-shots[i][0];
   const visibility=identityVisibility(t.t);
   const cast=fired.get(i);
   const pose=isAlly?[0,1,2,1][Math.floor(age/170)%4]:
     attackers.has(i)?(cast!==undefined?(elapsed-cast<380?2:0):age<740?0:1):[0,1,0][Math.floor(age/210)%3];
   const tile=poses[role][pose],img=loaded(tile)?tile:isAlly?ally:enemy;
   // At far distance both sides have the same animation, color, shape and marker-free silhouette.
   const shadow=poses.ally[[0,1,0,2][Math.floor(age/200)%4]];
   const silhouette=loaded(shadow)?shadow:ally;
   g.save();
   g.globalAlpha=.65+.35*visibility.body;
   rect('#535548',x-s*.40,y+s*.82,s*.80,2);
   const figure=(sprite,alpha,neutral,stride=0)=>{
    if(alpha<=0)return;
    g.globalAlpha=alpha;
    g.filter=neutral?'grayscale(1) brightness(.65)':'none';
    if(loaded(sprite)){
     const h=Math.max(11,Math.round(s*1.81)),w=Math.max(7,Math.round(h*sprite.naturalWidth/sprite.naturalHeight));
     g.drawImage(sprite,Math.round(x-w*.5),Math.round(y+s*.88-h-stride),w,h);
    }else{
     rect(neutral?'#535a54':isAlly?'#4c6376':'#704540',x-s*.29,y-s*.53,s*.58,s*1.4);
     rect(neutral?'#535a54':'#d6b899',x-s*.19,y-s*.84,s*.37,s*.34);
    }
    g.filter='none';
   };
   figure(silhouette,(1-visibility.body)*.48,true);
   figure(img,visibility.body,false,(isAlly||!attackers.has(i))&&pose===1?Math.min(3,s*.08):0);
   const m=Math.max(3,s*.22),mx=x+s*.52,my=y-s*.55;
   if(visibility.flag>0){
    g.globalAlpha=visibility.flag;
    if(isAlly){
     rect('#e1e4d5',mx-1,my-m,2,m*2.4);
     polygon('#3966b7',[[mx,my-m],[mx+m*2.1,my],[mx,my+m*.65]]);
    }else{
     rect('#f5ddae',mx-m-1,my-m-1,m*2+2,m*2+2);rect('#a72b30',mx-m,my-m,m*2,m*2);
    }
   }
   g.restore();
  }
  function announce(line,ms=870){headline=line;noteUntil=elapsed+ms;}
  function arrowUpdate(){
   if(incoming.length){
    const missed=incoming.filter(a=>elapsed>=a.at+a.flight).length;
    if(missed){
     incoming=incoming.filter(a=>elapsed<a.at+a.flight);
     health=Math.max(0,health-missed);ring('hurt');hurtUntil=elapsed+360;streak=0;
     announce(_t('game-mist.mount.arrowUpdate.1',{missed}));
    }
    return;
   }
   if(hurtUntil>elapsed)return;
   for(const i of attackers){
    if(fired.has(i)||removed.has(i)||elapsed<shots[i][0]+timings[i].cast||elapsed>shots[i][0]+timings[i].cast+510)continue;
    const t=targetBox(i);
    if(!t||t.type==='ally')continue;
    fired.set(i,elapsed);
    incoming=makeVolley(i,elapsed,t,timings[i]);
    break;
   }
  }
  function paintIncoming(){
   const points=incoming.map(arrow=>point(arrow,elapsed,mode)),ready=points.filter(a=>a.ready);
   const state=ready.length?'warn':points.length?'fly':'clear';
   canvas.dataset.enemyArrow=state;
   canvas.dataset.arrowCount=String(points.length);
   canvas.dataset.readyCount=String(ready.length);
   if(ready.some(a=>!a.arrow.warned)){ring('warn');ready.forEach(a=>a.arrow.warned=true);}
   warning.hidden=!ready.length;
   const tip=points.length>1?_t('game-mist.paintIncoming.tip.1'):_t('game-mist.paintIncoming.tip.2');
   if(ready.length&&warning.textContent!==tip)warning.textContent=tip;
   for(const a of points){
    const arrow=a.arrow,dx=arrow.toX-arrow.x,dy=arrow.toY-arrow.y,m=Math.max(1,Math.hypot(dx,dy));
    const n=7+a.p*15;
    g.strokeStyle=a.ready?'#ffdf71':'#982e32';g.lineWidth=a.ready?2:1;
    g.beginPath();g.moveTo(a.x-dx*n/m,a.y-dy*n/m);g.lineTo(a.x,a.y);g.stroke();
    polygon(a.ready?'#fff5c0':'#efc283',[[a.x+dx*4/m,a.y+dy*4/m],[a.x-dy*3/m,a.y+dx*3/m],[a.x+dy*3/m,a.y-dx*3/m]]);
    if(a.ready){
     const ring=PARRY_RADIUS-3 + (Math.sin(elapsed*.023)+1)*1.1;
     g.strokeStyle='#5e3527';g.lineWidth=3;g.beginPath();g.arc(Math.round(a.x),Math.round(a.y),ring,0,Math.PI*2);g.stroke();
     g.strokeStyle='#f8d46d';g.lineWidth=1.5;g.stroke();
    }
   }
  }
  function bowPose(){
   const held=hold?clamp((elapsed-hold.at)/580,0,1):0;
   const mode=hold?'draw':release&&elapsed-release.at<240?'release':'idle';
   if(canvas.dataset.bow!==mode)canvas.dataset.bow=mode;
   const recoil=release?Math.max(0,1-(elapsed-release.at)/240):0;
   const s=jumping()*.27,r=hold?held:recoil*.5;
   const y=159+s+r*2,x=275-r*20+recoil*3;
   // Deliberately chunky, stylized silhouettes rather than a realistic weapon diagram.
   polygon('#332b29',[[x+4,y+25],[x-5,y+11],[x+2,y-10],[x+15,y-27],[x+22,y-43],[x+24,y-31],[x+19,y-18],[x+9,y-3],[x+3,y+10],[x+9,y+23]]);
   polygon('#b39158',[[x+4,y+25],[x-2,y+11],[x+5,y-8],[x+16,y-25],[x+22,y-40],[x+20,y-29],[x+16,y-16],[x+7,y+1],[x+4,y+13],[x+9,y+24]]);
   g.strokeStyle='#e3d3a9';g.lineWidth=1;
   g.beginPath();g.moveTo(x+22,y-39);g.lineTo(x+14,y-r*13);g.lineTo(x+8,y+22);g.stroke();
   if(hold){
    g.strokeStyle='#e9c98b';g.beginPath();g.moveTo(x+12,y-r*13);g.lineTo(x-29-r*10,y-r*13-18);g.stroke();
   }
   if(slash&&elapsed<slash.until){
    const f=1-(slash.until-elapsed)/290;
    g.lineWidth=4;g.strokeStyle='#f4ebbe';g.beginPath();g.arc(slash.x,slash.y,7+25*f,-1.7+f*2.4,.1+f*2.4);g.stroke();
    const v=5+f*17;
    rect('#ffe7a0',slash.x-v,slash.y-v*.42,4,2);
    rect('#e8cd98',slash.x+v*.75,slash.y+v*.55,4,2);
   }
  }
  function paint(){
   followRoute();scenery();
   let unknown=0,identified=0;
   for(let i=shots.length-1;i>=0;i--){const t=targetBox(i);if(t){paintTarget(t);if(identityVisibility(t.t).flag===0)unknown++;else identified++;}}
   canvas.dataset.unknownTargets=String(unknown);canvas.dataset.identifiedTargets=String(identified);
   const s=jumping()*.26;
   polygon('#3f3530',[[106,180],[132,162+s],[134,149+s],[143,160+s],[169,160+s],[177,148+s],[180,164+s],[202,180]]);
   polygon('#725a4e',[[124,179],[143,166+s],[170,166+s],[187,180]]);
   bowPose();paintIncoming();
   if(trace&&elapsed<trace.until){
    const frac=1-(trace.until-elapsed)/160;
    const tipX=242+(trace.x-242)*frac,tipY=175+(trace.y-175)*frac;
    g.strokeStyle='#f2e4b1';g.lineWidth=1;g.beginPath();g.moveTo(tipX+7,tipY+10);g.lineTo(tipX,tipY);g.stroke();
   }
   const active=elapsed>=nextFire,ink=active?'#fff2c9':'#d5d3c3';
   rect('#334343',aimX-9,aimY-1,19,3);rect('#334343',aimX-1,aimY-9,3,19);
   rect(ink,aimX-8,aimY,17,1);rect(ink,aimX,aimY-8,1,17);
   rect('#3c4b48',aimX-2,aimY-2,5,5);rect(ink,aimX,aimY,1,1);
   write('[data-mist-time]',_t('game-mist.mount.paint.1',{n:Math.ceil(Math.max(0,RUN-elapsed)/1000)}));
   write('[data-mist-score]',_t('game-mist.mount.paint.2',{score}));
   if(hurtUntil>elapsed){g.globalAlpha=.23;rect('#782f30',0,0,W,5);rect('#782f30',0,H-5,W,5);g.globalAlpha=1;}
   const leap=jumping()>1.5;
   const area=leap?_t('game-mist.paint.area.1'):ground().name;
   canvas.dataset.terrain=ground().kind;
   canvas.dataset.jumping=String(leap);
   canvas.dataset.rail=String(travelRail);
   const routeNote=q('[data-mist-route]');
   routeNote.hidden=!gateCue;
   if(gateCue)write('[data-mist-route]',_t('game-mist.mount.paint.4',{value:(objects[gateCue.kind]||_t('game-mist.mount.paint.3')),value2:LANE[gateCue.to+1]}));
   write('[data-mist-area]',area+' · '+LANE[travelRail+1]);
   const hearts='♥'.repeat(health)+'♡'.repeat(HEARTS-health);
   write('[data-mist-health]',hearts);if(healthHUD.getAttribute('aria-label')!==_t('game-mist.mount.paint.5',{health,HEARTS}))healthHUD.setAttribute('aria-label',_t('game-mist.mount.paint.5',{health,HEARTS}));
   note.hidden=elapsed>=noteUntil;if(!note.hidden&&note.textContent!==headline)note.textContent=headline;
  }
  function parry(){
   if(!running)return false;
   const i=parryIndex(incoming,elapsed,mode,aimX,aimY);if(i<0)return false;
   const a=point(incoming[i],elapsed,mode);incoming.splice(i,1);parries++;score+=50;ring('parry');slash={x:a.x,y:a.y,until:elapsed+290};announce(_t('game-mist.mount.parry.1'));paint();return true;
  }
  function begin(id){
   if(!running||hold)return;
   if(parry())return;
   hold={id,at:elapsed};paint();
  }
  function end(id){
   if(hold?.id!==id)return;
   hold=null;
   if(!running||parry()||elapsed<nextFire)return;
   nextFire=elapsed+SHOT_DELAY;release={at:elapsed};
   trace={x:aimX,y:aimY,until:elapsed+160};
   let hit=null;
   for(let i=0;i<shots.length;i++){
    const t=targetBox(i);
    if(!t||t.t<NEAR)continue;
    const onBody=Math.abs(t.px-aimX)<=t.size*.57&&Math.abs(t.py-aimY)<=t.size*.90;
    const onMarker=identityVisibility(t.t).flag>0&&Math.abs(t.px+t.size*.52-aimX)<=t.size*.38&&Math.abs(t.py-t.size*.55-aimY)<=t.size*.36;
    if((onBody||onMarker)&&(!hit||t.t>hit.t))hit=t;
   }
   if(!hit){streak=0;headline=_t('game-mist.mount.end.1');}
   else if(hit.type==='ally'){mistakes++;score=Math.max(0,score-100);streak=0;removed.add(hit.i);headline=identityVisibility(hit.t).flag>0?_t('game-mist.mount.end.2'):_t('game-mist.mount.end.3');}
   else{
    hits++;streak++;const add=100+Math.min(streak-1,4)*25;score+=add;removed.add(hit.i);
     headline=_t('game-mist.mount.end.5',{add,extra:(streak>1?_t('game-mist.mount.end.4',{streak}):'')});
   }
   noteUntil=elapsed+880;
   ring(!hit?'shoot':hit.type==='ally'?'wrong':'hit');
   paint();
  }
  function stop(){cancelAnimationFrame(frame);running=false;keys.clear();hold=null;}
  function finish(){
   stop();phase='result';play.hidden=true;q('[data-mist-quit]').hidden=true;
   ring(health?'arrive':'fail');
   const result=q('[data-mist-result]');result.hidden=false;
   result.querySelector('strong').textContent=health?_t('game-mist.finish.textContent.1'):_t('game-mist.finish.textContent.2');
   const final=rating({hits,parries,mistakes,health,elapsed,mode,shots});
   result.dataset.score=String(final);
   result.querySelector('p').textContent=_t('game-mist.finish.textContent.3',{final,hits,parries,mistakes});
   result.querySelector('.mist-result-line').textContent=_t('game-mist.finish.textContent.4',{closing:closing(final,health)});
   q('[data-mist-done]').focus();
  }
  function tick(ts){
   if(!running||!shown||!isBattleRunning()||document.hidden){stop();if(phase==='play'){blocked=true;resume.hidden=false;}return;}
   const dt=clamp(ts-last,0,55);last=ts;elapsed=Math.min(RUN,elapsed+dt);
   const dx=Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft'));
   const dy=Number(keys.has('ArrowDown'))-Number(keys.has('ArrowUp'));
   aimX=clamp(aimX+dx*dt*.17,0,W-1);aimY=clamp(aimY+dy*dt*.17,0,H-1);
   arrowUpdate();paint();
   if(elapsed>=RUN||health<=0)finish();else frame=requestAnimationFrame(tick);
  }
  function start(){if(!running&&shown&&phase==='play'&&!blocked&&ask.hidden&&isBattleRunning()&&!document.hidden){running=true;last=performance.now();frame=requestAnimationFrame(tick);}}
  function advance(){
   if(phase!=='intro'||!ask.hidden)return;
   if(++line<lines.length){intro.querySelector('p').textContent=lines[line];return;}
   phase='play';intro.hidden=true;play.hidden=false;blocked=!isBattleRunning();resume.hidden=!blocked;
   api.panel.focus({preventScroll:true});paint();start();
  }
  function pointer(e){const b=canvas.getBoundingClientRect();aimX=clamp((e.clientX-b.left)*W/b.width,0,W-1);aimY=clamp((e.clientY-b.top)*H/b.height,0,H-1);}
  canvas.addEventListener('pointermove',e=>{if(running&&(e.pointerType!=='touch'||hold?.id===e.pointerId))pointer(e);},opt);
  canvas.addEventListener('pointerdown',e=>{if(!running||e.button!==0||hold)return;e.preventDefault();pointer(e);api.panel.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);begin(e.pointerId);},opt);
  canvas.addEventListener('pointerup',e=>{if(hold?.id===e.pointerId){pointer(e);end(e.pointerId);}},opt);
  for(const evt of ['pointercancel','lostpointercapture'])canvas.addEventListener(evt,e=>{if(hold?.id===e.pointerId)hold=null;},opt);
  intro.querySelector('p').textContent=lines[0];intro.addEventListener('click',advance,opt);
  api.panel.addEventListener('keydown',e=>{
   if(e.target.closest('button')||e.target.closest('[data-mist-ask]'))return;
   if(phase==='intro'&&(e.key==='Enter'||e.key===' ')){e.preventDefault();if(!e.repeat)advance();return;}
   if(!running)return;
   if(e.key===' '){e.preventDefault();if(!e.repeat)begin('space');}
   else if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();keys.add(e.key);}
  },opt);
  window.addEventListener('keyup',e=>{keys.delete(e.key);if(e.key===' ')end('space');},opt);
  window.addEventListener('blur',()=>{keys.clear();hold=null;},opt);
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&running){stop();blocked=true;resume.hidden=false;}},opt);
  resume.onclick=()=>{if(!isBattleRunning())return;blocked=false;resume.hidden=true;start();api.panel.focus({preventScroll:true});};
  q('[data-mist-quit]').onclick=()=>{stop();ask.hidden=false;q('[data-mist-keep]').focus();};
  q('[data-mist-keep]').onclick=()=>{ask.hidden=true;start();api.panel.focus({preventScroll:true});};
  q('[data-mist-abandon]').onclick=()=>api.abandon();
  q('[data-mist-done]').onclick=()=>api.complete(reward(Number(q('[data-mist-result]').dataset.score)||0,health>0));
  return {
   resume(){shown=true;if(phase==='play'){blocked=true;resume.hidden=false;paint();}},
   suspend(){shown=false;stop();},
   interrupt(dismiss){stop();if(phase==='play'){blocked=true;resume.hidden=false;}dismiss();},
   destroy(){stop();listeners.abort();sound.close();}
  };
 }};
}
if(typeof module!=='undefined'&&module.exports)module.exports={setup,rating,closing,makeVolley,point,parryIndex,reward,identityVisibility,RUN};
else window.MistArchery={entry,reward};
})();
