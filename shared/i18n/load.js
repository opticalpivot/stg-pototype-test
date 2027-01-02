// Loads the core and the text tables while the page is parsing: include it before any script that shows text.
(function(){
const base=new URL('./',document.currentScript.src).href;
for(const file of ['i18n.js','tables.js'])document.write('<script src="'+base+file+'?v=demo8'+'"><\/script>');
})();
