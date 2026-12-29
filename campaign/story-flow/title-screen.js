// A title composition is separate from the story flow and battle data.
(function(root){
'use strict';
// A menu session chooses once from registered themes which exist in the local catalog.
const surfaces='../scenarios/';
const defaultStyle={'--title-ink':'#f5e4bf','--title-text':'#d5ccba','--title-accent':'#c18b43','--title-surface':'#201c16','--title-glow-x':'21%','--title-glow-y':'37%','--title-wick-x':'42.95%','--title-flame-y':'46.1%','--title-smoke-y':'30.9%'};
function theme(id,style={},version='1'){
 const path='art/title/'+id+'/';
 return {id,base:path+'title-bg.webp?v='+version,logo:path+'title-logo.webp',flame:'../../shared/assets/title-flame.webp',smoke:'../../shared/assets/title-smoke.webp',style:{...defaultStyle,...style}};
}
const defaultTheme=theme('kawanakajima',{},'fan2');
// Per-theme coordinates are measured against the 1920x1080 art, not CSS viewport pixels.
const themes=[defaultTheme,
 theme('manzikert-1071',{"--title-ink":"#f5e4bf","--title-text":"#dfd1b8","--title-accent":"#c79d52","--title-surface":"#261c15","--title-glow-x":"-11%","--title-glow-y":"50.2%","--title-glow-w":"43%","--title-glow-h":"44%","--title-wick-x":"10.89%","--title-flame-y":"61.6%","--title-flame-w":"1.25%","--title-flame-h":"6.9%","--title-smoke-y":"46.4%"},'live1'),
 theme('diaoyucheng-1259',{"--title-ink":"#f6e8cb","--title-text":"#e0d5c0","--title-accent":"#bca37b","--title-surface":"#242c27","--title-glow-x":"-4.32%","--title-glow-y":"34.25%","--title-glow-w":"34%","--title-glow-h":"46%","--title-wick-x":"13.02%","--title-flame-y":"48.52%","--title-flame-w":".94%","--title-flame-h":"5.09%","--title-smoke-y":"32.1%"},'live1')];
// The opening pixel composition is not part of the returning-player random pool.
const firstPath=surfaces+'nagakute/art/';
const firstTheme={id:'nagakute-first',catalogId:'nagakute',base:firstPath+'title-first-bg.webp?v=1',logo:firstPath+'title-first-logo.webp',flame:firstPath+'title-first-flame.webp',smoke:firstPath+'title-first-smoke.webp',style:{...defaultStyle,...{"--title-ink":"#f7dfb5","--title-text":"#e2d4be","--title-accent":"#c7945b","--title-surface":"#1b2030","--title-glow-x":"19.4%","--title-glow-y":"36.4%","--title-glow-w":"43%","--title-glow-h":"44%","--title-wick-x":"41.35%","--title-flame-y":"48.1%","--title-flame-w":"1.8%","--title-flame-h":"7.1%","--title-smoke-y":"33.7%","--title-smoke-w":"3.1%","--title-smoke-h":"15.8%"}}};
const neutralTheme={id:'neutral',style:defaultStyle};
function readyImage(src){
 return new Promise(resolve=>{const i=new Image();const timer=setTimeout(()=>resolve(false),8000);const end=ok=>{clearTimeout(timer);resolve(ok)};i.onload=()=>end(true);i.onerror=()=>end(false);i.src=src});
}
async function selectTheme(catalog,requested,verify=readyImage,random=Math.random,firstVisit=false){
 const ids=new Set(catalog.map(c=>c.id)),allowed=themes,firstAllowed=ids.has(firstTheme.catalogId);
 const explicit=allowed.find(t=>t.id===requested)||(firstAllowed&&requested===firstTheme.id?firstTheme:null);
 const chosen=explicit||(firstVisit&&firstAllowed?firstTheme:allowed[Math.floor(random()*allowed.length)]);
 // A missing image falls back only to other catalog-allowed returning themes.
 for(const t of [chosen,...allowed.filter(t=>t!==chosen)].filter(Boolean))if(await verify(t.base))return t;
 return neutralTheme;
}
function node(tag,cls){const e=document.createElement(tag);e.className=cls;return e}
function picture(cls,src){const e=node('img',cls);e.src=src;e.alt='';e.draggable=false;return e}
function frame(motion,art=defaultTheme){
 const page=node('section','title-page'),stage=node('div','title-stage');stage.dataset.motion=motion?'on':'off';stage.dataset.theme=art.id;page.append(stage);for(const [key,value] of Object.entries(art.style||{}))stage.style.setProperty(key,value);
 const scene=node('div','title-art');scene.setAttribute('aria-hidden','true');stage.append(scene);
 if(!art.base)return {page,stage};
 const bg=picture('title-background',art.base);bg.onload=()=>{scene.dataset.loaded='1'};bg.onerror=()=>{bg.hidden=true};scene.append(bg);
 const glow=node('div','title-lamp-light'),flame=picture('title-flame',art.flame),smoke=node('div','title-smoke'),smoke2=node('div','title-smoke title-smoke-two');
 flame.onerror=()=>{flame.hidden=true};
 for(const wisp of [smoke,smoke2])wisp.style.backgroundImage='url("'+art.smoke+'")';
 scene.append(glow,smoke,smoke2,flame);
 return {page,stage};
}
function create(title,notice,motion,art=defaultTheme){
 const {page,stage}=frame(motion,art);
 const heading=node('h1','title-logo');if(art.logo){const logo=picture('title-lettering',art.logo);logo.alt=title;logo.onerror=()=>{heading.replaceChildren(document.createTextNode(title))};heading.append(logo)}else heading.textContent=title;stage.append(heading);
 const controls=node('nav','title-controls');controls.setAttribute('aria-label',title);stage.append(controls);
 const footer=node('div','title-footer'),mark=node('small','title-notice');mark.textContent=notice;footer.append(mark);stage.append(footer);
 return {page,stage,controls,footer};
}
function subpage(title,motion,kind,art=defaultTheme){
 const {page,stage}=frame(motion,art);
 stage.classList.add('title-substage','title-'+kind);
 const box=node('section','title-subpanel');const heading=node('h1','title-subheading');heading.textContent=title;box.append(heading);stage.append(box);
 return {page,stage,box};
}
root.WarTableTitle={create,subpage,defaultTheme,selectTheme,firstId:firstTheme.id};
})(globalThis);
