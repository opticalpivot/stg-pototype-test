// Player-visible text lookup (#36). Tables live in shared/i18n/<lang>/<module>.js; zh-Hant is the source.
// Language: ?lang=ja|en|zh-Hant on any page; frames follow their parent and the choice lasts for the tab.
(function(root){
'use strict';
if(root.I18N){if(typeof module==='object'&&module.exports)module.exports=root.I18N;return;}
// qps is the pseudo language (#36 step 5): every looked-up line is lengthened and bracketed, so
// text that never went through a table, or a layout that cannot take longer lines, shows up.
const LANGS=['zh-Hant','ja','en','qps'],SOURCE='zh-Hant';
const CJK=/[\u3040-\u30ff\u3400-\u9fff]/;
const pseudo=s=>'⟦'+s+'~'.repeat(Math.ceil(s.length*.4))+'⟧';
function pick(){
  try{const q=new URLSearchParams(root.location.search).get('lang');if(LANGS.includes(q)){root.sessionStorage?.setItem('stg-lang',q);return q;}}catch{}
  try{if(root.parent!==root&&root.parent.I18N)return root.parent.I18N.lang;}catch{}
  try{const saved=root.sessionStorage?.getItem('stg-lang');if(LANGS.includes(saved))return saved;}catch{}
  return SOURCE;
}
const tables=Object.fromEntries(LANGS.map(l=>[l,{}])),warned=new Set();
function add(lang,entries){Object.assign(tables[lang],entries);}
// A value is a string, an array of strings, or {one,other} chosen by params.count. {name} is replaced by params.name.
function t(key,params={}){
  let lang=api.lang,value=tables[lang][key];
  if(value===undefined){
    if(lang!==SOURCE&&lang!=='qps'&&!warned.has(lang+key)){warned.add(lang+key);console.warn('missing '+lang+' text: '+key);}
    lang=SOURCE;value=tables[SOURCE][key];
  }
  if(value===undefined)return key;
  const fill=s=>s.replace(/\{(\w+)\}/g,(m,n)=>n in params?String(params[n]):m);
  const out=s=>api.lang==='qps'&&CJK.test(s)?pseudo(fill(s)):fill(s);
  if(Array.isArray(value))return value.map(out);
  if(typeof value==='object')value=value[new Intl.PluralRules(lang).select(Number(params.count))]??value.other;
  return out(value);
}
// Language data that is not a sentence (rewrite rules for short reports). Falls back like t().
function raw(key){return api.lang==='qps'?[]:tables[api.lang][key]??tables[SOURCE][key];}
// Story and scenario text stays in its own JSON. An overlay maps each Chinese line to its translation,
// so reordering lines is harmless and an edited source line shows up as untranslated again.
function translate(data,strings){
  if(typeof data==='string'&&api.lang==='qps')return CJK.test(data)&&!/\.(webp|png|css|json|js)\b/.test(data)?pseudo(data):data;
  if(typeof data==='string')return Object.prototype.hasOwnProperty.call(strings,data)&&strings[data]?strings[data]:data;
  if(Array.isArray(data))return data.map(v=>translate(v,strings));
  if(data&&typeof data==='object')return Object.fromEntries(Object.entries(data).map(([k,v])=>[k,translate(v,strings)]));
  return data;
}
// Static page markup keeps its Chinese source; tables 'page-*' list it and give each line a key.
function dom(){
  if(api.lang===SOURCE||!root.document)return;
  const lines=new Map(),css=[];
  for(const [key,value] of Object.entries(tables[SOURCE])){
    if(key.startsWith('page-css.'))css.push(key);
    else if(key.startsWith('page-'))lines.set(value,key);
  }
  const swap=text=>{const core=text.trim(),key=lines.get(core);return key?text.replace(core,()=>t(key)):text;};
  const walker=root.document.createTreeWalker(root.document.documentElement,4);
  for(let node;(node=walker.nextNode());)if(CJK.test(node.data)&&!/^(SCRIPT|STYLE)$/.test(node.parentNode.nodeName))node.data=swap(node.data);
  for(const el of root.document.querySelectorAll('[title],[aria-label],[alt],[placeholder]'))
    for(const name of ['title','aria-label','alt','placeholder'])if(CJK.test(el.getAttribute(name)||''))el.setAttribute(name,swap(el.getAttribute(name)));
  for(const key of css)root.document.documentElement.style.setProperty('--l10n-'+key.slice(9),JSON.stringify(t(key)));
}
const api={LANGS,SOURCE,lang:pick(),add,t,raw,dom,translate,tables};
root.I18N=api;
if(root.document?.documentElement)root.document.documentElement.lang=api.lang;
if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
