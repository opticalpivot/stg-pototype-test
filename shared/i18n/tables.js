// Written after i18n.js by load.js. A new module is added here once, for every language.
(function(){
const MODULES=["avg-battle","avg-player","battle","battle-compact","battle-ui","campaign","field","game-duel","game-gold","game-herb","game-mist","game-pok","game-rice","game-shooter","game-wagon","host","interlude","lab","page-battle","page-campaign","page-css","page-review","page-sidegames","review","review-ui","shared-map","shared-scenario","shared-themes","story-flow","story-flow-editor","tutorial"];
const base=new URL('./',document.currentScript.src).href;
for(const lang of new Set([I18N.SOURCE,I18N.lang]))if(lang!=='qps')
  for(const name of MODULES)document.write('<script src="'+base+lang+'/'+name+'.js?v=demo7"><\/script>');
})();
