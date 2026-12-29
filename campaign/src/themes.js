'use strict';
// Theme stylesheet per scenario `theme`, relative to campaign/. The battle host (app.js) and the mini-game test
// lab both read this, so a game looks the same in both places.
const CAMPAIGN_THEME_STYLES={
 'nagakute-survey':'scenarios/nagakute/art/survey.css?v=nag-survey1',
 'bonampak':'scenarios/bonampak/art/mural.css?v=bon3',
 'hastings':'scenarios/hastings/art/bayeux.css?v=emb4',
 'manzikert-1071':'scenarios/manzikert-1071/art/mosaic.css?v=ui1',
 'diaoyucheng-1259':'scenarios/diaoyucheng-1259/art/song-ink.css?v=ui1'
};

// Physical tabletop art registrations are independent of illustration/AVG themes.
const CAMPAIGN_TABLE_ART=Object.freeze({
  hotokegane:'nagakute', hachimanbara:'kawanakajima', sudomer:'sudomer-1420',
  clearing:'bonampak', ridge:'hastings', 'return-road':'manzikert-1071', 'mountain-gate':'diaoyucheng-1259'
});

// Cursor IDs derive from the same scenario registry as table art, not translated theme/title text.
function campaignCursorId(config,stage){
  return CAMPAIGN_TABLE_ART[stage?.battlefield]||((config?.stages||[]).map(s=>CAMPAIGN_TABLE_ART[s.battlefield]).find(Boolean))||null;
}
function applyCampaignCursor(doc,id,embedded=false){
  if(!id){delete doc.body.dataset.scenarioCursor;return;}
  doc.body.dataset.scenarioCursor=id;
  if(embedded&&!doc.getElementById('scenario-cursor-style')){
    const link=doc.createElement('link');link.id='scenario-cursor-style';link.rel='stylesheet';
    link.href=new URL('cursors.css?v=selected1',location.href).href;
    doc.head.append(link);
  }
}
