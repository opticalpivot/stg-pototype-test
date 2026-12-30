// Which way each AVG portrait looks on screen as drawn. On the left a face must look right, on the right it must
// look left. Prefer the separately drawn opposite-facing asset when clothing is asymmetric.
// Other portraits keep the existing CSS mirroring. Add a line for every new portrait.
(function(root){
'use strict';
const FACING={
 'bonampak/portraits/commander.webp':'right','bonampak/portraits/karin.webp':'right','bonampak/portraits/messenger.webp':'right',
 'diaoyucheng-1259/portraits/karin.webp':'front','diaoyucheng-1259/portraits/wang-jian.webp':'left','diaoyucheng-1259/portraits/zhang-jue.webp':'right',
 'hastings/portraits/harold.webp':'right','hastings/portraits/karin.webp':'right','hastings/portraits/william.webp':'left',
 'kawanakajima/portraits/amakasu.webp':'right','kawanakajima/portraits/rin.webp':'right','kawanakajima/portraits/takeda.webp':'right','kawanakajima/portraits/uesugi.webp':'right',
 'manzikert-1071/portraits/karin.webp':'front','manzikert-1071/portraits/officer.webp':'front','manzikert-1071/portraits/romanos.webp':'front',
 'nagakute/portraits/ieyasu.webp':'right','nagakute/portraits/naomasa.webp':'right',
 'sudomer-1420/art/figure-0.webp':'right','sudomer-1420/art/figure-1.webp':'right','sudomer-1420/art/figure-2.webp':'right','sudomer-1420/art/figure-adjutant.webp':'right',
 'art/portraits/karin-nagakute.webp':'right','art/portraits/player-bonampak.webp':'right','art/portraits/player-nagakute.webp':'right',
 'art/portraits/player.webp':'right','art/portraits/player-puzzled.webp':'right',
 'art/portraits/player-home.webp':'right','art/portraits/player-home-puzzled.webp':'right',
 'shared/assets/sengoku-adjutant.webp':'right','shared/assets/sengoku-adjutant.png':'right',
};
const ALTERNATES={
 'nagakute/portraits/naomasa.webp':'naomasa-left.webp',
 'art/portraits/karin-nagakute.webp':'karin-nagakute-left.webp',
 'shared/assets/sengoku-adjutant.webp':'sengoku-adjutant-left.webp',
 'kawanakajima/portraits/takeda.webp':'takeda-left.webp',
 'kawanakajima/portraits/rin.webp':'rin-left.webp',
 'diaoyucheng-1259/portraits/zhang-jue.webp':'zhang-jue-left.webp',
 'diaoyucheng-1259/portraits/wang-jian.webp':'wang-jian-right.webp',
 'shared/assets/sengoku-adjutant.png':'sengoku-adjutant-left.webp',
};
for(const [key,name] of Object.entries(ALTERNATES)){
 const alt=key.replace(/[^/]+$/,name);
 FACING[alt]=FACING[key]==='left'?'right':'left';
}
const keyOf=src=>{const path=String(src||'').split(/[?#]/)[0];const key=Object.keys(FACING).find(k=>path===k||path.endsWith('/'+k));return key||null;};
const of=src=>FACING[keyOf(src)]||null;
const mirrored=(facing,pos)=>(pos==='left'&&facing==='left')||(pos==='right'&&facing==='right');
// Keep URL prefix, query and fragment. The original remains the source for center and correct-facing slots.
function resolve(src,pos){
 const key=keyOf(src);
 if(!mirrored(FACING[key],pos))return {src,mirror:false};
 const alt=ALTERNATES[key];
 if(!alt)return {src,mirror:true};
 return {src:src.replace(/[^/?#]+(?=[?#]|$)/,alt),mirror:false};
}
root.PortraitFacing={of,mirrored,resolve,table:FACING};
if(typeof module==='object'&&module.exports)module.exports=root.PortraitFacing;
})(typeof globalThis!=='undefined'?globalThis:this);
