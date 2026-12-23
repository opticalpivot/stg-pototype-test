/* Preview-only battle/side-game scheduling. The battle remains paused, never the mini-game. */
(() => {
 const baseReceive=receive,basePause=pauseForReport,baseTick=tickSpeech,baseFinish=finish,baseToggle=togglePlay;
 let mini=false,pending=null,queued=[],ending=null,owner=null;
 function lock(reason){
   if(!pending){owner=game;pending=reason;game.paused=true;game.pauseReason=reason;simulationRemainder=0;}
   document.body.dataset.sideEventPending='1';
   document.getElementById('stage').inert=true;
 }
 function unlock(){
   delete document.body.dataset.sideEventPending;
   document.getElementById('stage').inert=false;
 }
 function flush(){
   mini=false;const report=pending,events=queued,outcome=ending,valid=owner===game;
   pending=null;queued=[];ending=null;owner=null;unlock();
   if(!valid)return;
   for(const entry of events)baseReceive(entry);
   if(outcome!==null)baseFinish(outcome);
   else if(report){
     basePause(report);
     // Show the actual stop-triggering report in the conversation as well as the log/camera.
     const entry=game.briefings.find(e=>e.id===feed.pauseId);
     if(entry){speechFinishCurrent();speech.queue=speech.queue.filter(e=>e!==entry);entry.done=true;adjShown=entry;renderFeed();}
   }
   refresh();draw();
 }
 // Reports still update HQ's intelligence at their real delivery time. Their presentation is
 // held only while the side game is visible; an urgent stop freezes the actual simulation.
 receive=function(entry){if(mini){queued.push(entry);}else baseReceive(entry);};
 pauseForReport=function(reason){if(mini){lock(reason);}else basePause(reason);};
 tickSpeech=function(elapsed){if(!mini)baseTick(elapsed);};
 finish=function(msg){
   if(mini){ending??=msg;lock('戰役事件等待處理');}else baseFinish(msg);
 };
 togglePlay=function(){if(!pending)baseToggle();};
 document.getElementById('advance').onclick=togglePlay;
 window.BattleSideFlow={
   openMini(){mini=true;owner=game;},
   closeMini(){if(mini||pending)flush();},
   get pending(){return !!pending;},
   get mini(){return mini;},
   canRunMini(){return !game.over&&!game.reveal&&(!game.paused||!!pending);},
   reset(){mini=false;pending=null;queued=[];ending=null;owner=null;unlock();}
 };
})();
