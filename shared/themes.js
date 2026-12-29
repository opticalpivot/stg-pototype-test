if(typeof require==='function')require('./i18n/i18n.js');
if(typeof require==='function')require('./i18n/zh-Hant/shared-themes.js');
var _t=(key,params)=>globalThis.I18N.t(key,params);
// ===========================================================================
// Map styles. A style only decides how a map LOOKS; the map data (terrain, objects) never changes.
// A style is a plain object registered with MAPSTYLE.register(). Every hook is optional except in 'basic';
// anything a style does not define is taken from the style it `extends` (default 'basic'), so a new
// style can start by restyling one thing (say, forests) and grow from there.
//
//   id, label, extends
//   background(env)                          paint the whole sheet before tiles
//   tile(env, terrainId, px, py, s, x, y)    one cell; (px,py) = top-left in canvas px, s = cell size in px
//   decor(env)                               after all tiles: coast lines, road smoothing, borders, labels...
//   object(env, obj, px, py, s)              base / place marker
//
// env = { ctx, map, cell (px per cell), w, h (canvas px of the map), at(x,y) -> terrain id or null,
//         near(x,y,dx,dy) -> terrain id or null (for edge/auto-tile logic), rng(x,y,k) -> 0..1 stable per cell }
// ancient-japan uses sengoku-art.js; retro and medieval-eu are future styles.
// ===========================================================================
(function (root) {
'use strict';
const M = root.MAP;
const STYLES = {};
const HOOKS = ['background', 'tile', 'decor', 'object'];

function register(style) {
  if (!style || !style.id) throw new Error('style needs an id');
  if (style.id !== 'basic' && style.extends && !STYLES[style.extends]) throw new Error('unknown base style ' + style.extends);
  STYLES[style.id] = style;
  return style;
}
const list = () => Object.values(STYLES).map(s => ({ id: s.id, label: s.label || s.id }));
function hook(id, name) {   // walk the extends chain
  for (let s = STYLES[id] || STYLES.basic, guard = 0; s && guard < 10; s = STYLES[s.extends || 'basic'], guard++) {
    if (typeof s[name] === 'function') return s[name];
    if (s.id === 'basic') break;
  }
  return STYLES.basic[name];
}
function hash(x, y, k) { let h = (x * 374761393 + y * 668265263 + k * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }

// Paints the map into ctx at (ox,oy) with `cell` px per cell.
function render(ctx, map, styleId, opts = {}) {
  const cell = opts.cell || 16, ox = opts.ox || 0, oy = opts.oy || 0;
  const id = STYLES[styleId] ? styleId : 'basic';
  ctx.save(); ctx.translate(ox, oy);
  const env = { ctx, map, cell, w: map.cols * cell, h: map.rows * cell, styleId: id,
    at: (x, y) => M.inside(map, x, y) ? M.terrainAt(map, x, y).id : null,
    near: (x, y, dx, dy) => M.inside(map, x + dx, y + dy) ? M.terrainAt(map, x + dx, y + dy).id : null,
    rng: (x, y, k = 0) => hash(x, y, k) };
  hook(id, 'background')(env);
  const tile = hook(id, 'tile');
  const x0 = opts.view ? Math.max(0, Math.floor((opts.view.x - ox) / cell)) : 0, x1 = opts.view ? Math.min(map.cols - 1, Math.ceil((opts.view.x + opts.view.w - ox) / cell)) : map.cols - 1;
  const y0 = opts.view ? Math.max(0, Math.floor((opts.view.y - oy) / cell)) : 0, y1 = opts.view ? Math.min(map.rows - 1, Math.ceil((opts.view.y + opts.view.h - oy) / cell)) : map.rows - 1;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) tile(env, env.at(x, y), x * cell, y * cell, cell, x, y);
  hook(id, 'decor')(env);
  if (opts.objects !== false) { const obj = hook(id, 'object'); for (const o of map.objects) obj(env, o, o.x * cell, o.y * cell, cell); }
  ctx.restore();
}

// ---- the default style: flat colours, readable at a glance ----
const COL = { plain: '#c9d9a0', road: '#e0cf9c', forest: '#5e8f4e', hill: '#b59c6a', water: '#6aa6d6', village: '#c9a98a' };
register({
  id: 'basic', label: _t('shared-themes.main.1'),
  background(env) { env.ctx.fillStyle = '#c9d9a0'; env.ctx.fillRect(0, 0, env.w, env.h); },
  tile(env, id, px, py, s, x, y) {
    const c = env.ctx; c.fillStyle = COL[id] || COL.plain; c.fillRect(px, py, s, s);
    if (id === 'forest') { c.fillStyle = '#3d6b34'; const t = Math.max(2, s * .28); for (let i = 0; i < 2; i++) c.fillRect(px + env.rng(x, y, i) * (s - t), py + env.rng(x, y, i + 5) * (s - t), t, t); }
    else if (id === 'hill') { c.strokeStyle = '#7d6a40'; c.lineWidth = Math.max(1, s * .08); c.beginPath(); c.moveTo(px + s * .2, py + s * .72); c.lineTo(px + s * .5, py + s * .3); c.lineTo(px + s * .8, py + s * .72); c.stroke(); }
    else if (id === 'water') { c.strokeStyle = '#a9d0ec'; c.lineWidth = Math.max(1, s * .07); c.beginPath(); c.moveTo(px + s * .15, py + s * .5); c.quadraticCurveTo(px + s * .35, py + s * .3, px + s * .5, py + s * .5); c.quadraticCurveTo(px + s * .65, py + s * .7, px + s * .85, py + s * .5); c.stroke(); }
    else if (id === 'village') { c.fillStyle = '#8a6a4a'; const w = s * .34; c.fillRect(px + s * .12, py + s * .18, w, w); c.fillRect(px + s * .54, py + s * .46, w, w); }
    else if (id === 'road') { c.fillStyle = '#d2bd85'; c.fillRect(px + s * .3, py + s * .3, s * .4, s * .4); }
  },
  decor() {},
  object(env, o, px, py, s) {
    const c = env.ctx, cx = px + s / 2, cy = py + s / 2;
    if (o.type === 'place') {
      c.fillStyle = '#fff'; c.strokeStyle = '#222'; c.lineWidth = Math.max(1, s * .08);
      c.beginPath(); c.moveTo(cx, cy - s * .38); c.lineTo(cx + s * .32, cy); c.lineTo(cx, cy + s * .38); c.lineTo(cx - s * .32, cy); c.closePath(); c.fill(); c.stroke();
    } else {
      const col = o.type === 'base0' ? '#285d7b' : '#9c4239';
      c.fillStyle = col; c.strokeStyle = '#111'; c.lineWidth = Math.max(1, s * .08);
      c.fillRect(px - s * .1, py - s * .25, s * 1.2, s * 1.5); c.strokeRect(px - s * .1, py - s * .25, s * 1.2, s * 1.5);
      c.fillStyle = '#fff'; c.fillRect(px + s * .2, py + s * .1, s * .6, s * .8);
    }
  }
});


// Trace continuous terrain from the grid and round its printed boundaries.
function paintRegion(e, terrain, pigment, ink, marks) {
  const {ctx:c,map,cell:s}=e;
  const edges=new Map(), key=(x,y)=>y*(map.cols+1)+x;
  function edge(x,y,dx,dy,d) {
    const k=key(x,y);
    if(!edges.has(k))edges.set(k,[]);
    edges.get(k).push({x,y,dx,dy,d});
  }
  for(let y=0;y<map.rows;y++)for(let x=0;x<map.cols;x++){
    if(e.at(x,y)!==terrain)continue;
    if(e.at(x,y-1)!==terrain)edge(x,y,1,0,0);
    if(e.at(x+1,y)!==terrain)edge(x+1,y,0,1,1);
    if(e.at(x,y+1)!==terrain)edge(x+1,y+1,-1,0,2);
    if(e.at(x-1,y)!==terrain)edge(x,y+1,0,-1,3);
  }
  if(!edges.size)return;
  c.save();c.beginPath();
  while(edges.size){
    const start=edges.values().next().value[0], vertices=[];
    let current=start;
    for(;;){
      const {x,y,dx,dy,d}=current, k=key(x,y), list=edges.get(k);
      vertices.push(current);list.splice(list.indexOf(current),1);
      if(!list.length)edges.delete(k);
      if(x+dx===start.x&&y+dy===start.y)break;
      const choices=edges.get(key(x+dx,y+dy));
      current=[1,0,3,2].map(turn=>choices.find(next=>next.d===(d+turn)%4)).find(Boolean);
    }
    const point=vertex=>({
      x:(vertex.x+(vertex.x>0&&vertex.x<map.cols?(e.rng(vertex.x,vertex.y,73)-.5)*.22:0))*s,
      y:(vertex.y+(vertex.y>0&&vertex.y<map.rows?(e.rng(vertex.x,vertex.y,74)-.5)*.22:0))*s
    });
    const last=vertices.at(-1), first=point(vertices[0]);
    const r=s*.36;
    c.moveTo(first.x-last.dx*r,first.y-last.dy*r);
    for(let i=0;i<vertices.length;i++){
      const {dx,dy}=vertices[i], here=point(vertices[i]), next=point(vertices[(i+1)%vertices.length]);
      c.quadraticCurveTo(here.x,here.y,here.x+dx*r,here.y+dy*r);
      c.lineTo(next.x-dx*r,next.y-dy*r);
    }
    c.closePath();
  }
  c.fillStyle=pigment;c.fill('evenodd');
  c.strokeStyle=ink;c.lineWidth=Math.max(.7,s*.055);c.stroke();
  c.clip('evenodd');c.strokeStyle=marks;c.lineWidth=Math.max(.5,s*.035);
  c.beginPath();
  for(let y=0;y<map.rows;y++)for(let x=0;x<map.cols;x++){
    if(e.at(x,y)!==terrain||e.rng(x,y,80)<.32)continue;
    const left=(x+.14)*s, cy=(y+.25+e.rng(x,y,81)*.52)*s;
    if(terrain==='forest'){
      const treeX=left+e.rng(x,y,82)*s*.24;
      c.moveTo(treeX,cy+s*.2);c.lineTo(treeX+s*.14,cy-s*.1);c.lineTo(treeX+s*.29,cy+s*.18);
      c.moveTo(treeX+s*.12,cy+s*.06);c.lineTo(treeX+s*.29,cy-s*.18);c.lineTo(treeX+s*.46,cy+s*.1);
    }else{
      c.moveTo(left,cy);c.quadraticCurveTo(left+.22*s,cy-s*(terrain==='water'?.08:.29),left+.67*s,cy);
    }
  }
  c.stroke();c.restore();
}

// Same paper, ink symbols and headquarters plaques as the index6 staff map.
register({id:'ancient-japan',label:_t('shared-themes.main.2'),extends:'basic',
 background(e){SENGOKU.paper(e.ctx,e.w,e.h);},
 tile(e,id,x,y,s,gx,gy){const c=e.ctx,A=SENGOKU,cx=x+s/2,cy=y+s/2;
  if(id==='forest'){c.fillStyle='#78815915';c.fillRect(x,y,s,s);A.tree(c,cx,cy+s*.15,s/20);}
  else if(id==='hill'){c.strokeStyle='#786849';c.fillStyle='#9c8d6140';c.lineWidth=Math.max(.6,s*.04);c.beginPath();c.moveTo(x+s*.05,y+s*.85);c.quadraticCurveTo(cx,y-s*.25,x+s*.95,y+s*.85);c.fill();c.stroke();for(let i=0;i<3;i++){c.beginPath();c.moveTo(cx+s*i*.1,y+s*.3);c.lineTo(cx+s*(i+1)*.13,y+s*.7);c.stroke();}}
  else if(id==='village')A.house(c,cx,cy,s/20);
  else if(id==='road'){c.strokeStyle='#9b4f38';c.lineWidth=Math.max(1,s*.12);c.lineCap='round';c.beginPath();let n=0;for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[1,-1],[-1,1],[1,1]])if(e.near(gx,gy,dx,dy)==='road'){SENGOKU.inkLine(c,[{x:cx,y:cy},{x:cx+dx*s/2,y:cy+dy*s/2}],'#934c32',Math.max(2,s*.32),gx*71+gy*97);n++;}if(!n){c.moveTo(cx-s*.2,cy);c.lineTo(cx+s*.2,cy);}c.stroke();}
 },
 decor(e){paintRegion(e,'water',SENGOKU.P.water,'#536e72','#d3e4da');},
 object(e,o,x,y,s){const A=SENGOKU,c=e.ctx;if(o.type==='place'){c.fillStyle=A.P.red;c.beginPath();c.arc(x+s/2,y+s/2,s*.13,0,7);c.fill();}else {A.headquarters(c,x+s/2,y+s/2,s/25,o.type==='base1');}}
});

function paintPrintRoads(e){
  const {ctx:c,cell:s,map}=e;
  const directions=[[-1,0],[1,0],[0,-1],[0,1]];
  const paths=new Path2D();
  for(let y=0;y<map.rows;y++)for(let x=0;x<map.cols;x++){
    if(e.at(x,y)!=='road')continue;
    const cx=(x+.5)*s,cy=(y+.5)*s;
    const bendX=(e.rng(x,y,7)-.5)*s*.22;
    const bendY=(e.rng(x,y,8)-.5)*s*.22;
    const edges=directions.filter(([dx,dy])=>e.near(x,y,dx,dy)==='road')
      .map(([dx,dy])=>[cx+dx*s*.5,cy+dy*s*.5]);
    if(edges.length===2){
      paths.moveTo(...edges[0]);
      paths.quadraticCurveTo(cx+bendX,cy+bendY,...edges[1]);
    }else if(edges.length){
      for(const edge of edges){
        paths.moveTo(cx+bendX,cy+bendY);
        paths.lineTo(...edge);
      }
    }else{
      paths.moveTo(cx-s*.15,cy+bendY);
      paths.lineTo(cx+s*.15,cy-bendY);
    }
  }
  c.save();c.lineJoin='round';c.lineCap='round';
  for(const [width,color] of [[.54,'#795844'],[.44,'#c9a36c'],[.28,'#dcc192']]){
    c.lineWidth=s*width;c.strokeStyle=color;c.stroke(paths);
  }
  c.restore();
}

register({
  id:'ukiyo-e',label:_t('shared-themes.main.3'),extends:'ancient-japan',
  background(e){
    const {ctx:c,w,h,cell:s}=e;
    c.fillStyle='#eaddb9';c.fillRect(0,0,w,h);
    for(let y=0;y<h;y+=s*.14)for(let x=0;x<w;x+=s*.37){
      const grain=e.rng(Math.round(x*11),Math.round(y*13),14);
      c.fillStyle=grain>.53?'#fff7dd66':'#82673517';
      c.fillRect(x+grain*s*.22,y,s*(.08+grain*.18),s*.02);
    }
  },
  tile(e,id,x,y,s,gx,gy){
    const c=e.ctx;
    if(id==='village')SENGOKU.house(c,x+s/2,y+s/2,s/20);
    else if(id==='plain'&&e.rng(gx,gy,5)>.62){
      c.strokeStyle='#8a754e66';c.lineWidth=s*.04;c.beginPath();
      c.moveTo(x+s*.24,y+s*.65);c.lineTo(x+s*.72,y+s*.6);c.stroke();
    }
  },
  decor(e){
    paintRegion(e,'hill','#c8a776','#8d6947','#927252');
    paintRegion(e,'forest','#7f9390','#465e59','#354d48');
    paintRegion(e,'water','#557e9a','#253f55','#b7d1d0');
    paintPrintRoads(e);
  }
});

root.MAPSTYLE = { register, list, hook, render, STYLES, HOOKS };
})(typeof self !== 'undefined' ? self : this);
