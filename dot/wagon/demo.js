'use strict';
const go=document.querySelector('#go'),back=document.querySelector('#back');
let paused=false;
const host=SideGameHost.create({isAvailable:()=>true,isRunning:()=>!paused,
 statusText:()=>({paused,label:paused?'Ⅱ 模擬暫停':'▶ 試玩中'}),returnFocus:()=>back.focus()});
const launch=document.querySelector('#karin-launch');
document.querySelector('main').append(launch);
const art=new URL('../../campaign/scenarios/sudomer-1420/art/',location.href);
const meta={title:'雙塘運補',portrait:new URL('figure-adjutant.webp',art).href,background:new URL('ponds.webp',art).href};
function setReport(){paused=true;back.hidden=false;host.interrupt();host.refresh();}
go.onclick=()=>{
 paused=false;back.hidden=true;host.configure(meta,[SudomerWagon.entry({...meta,isBattleRunning:()=>!paused})]);
 const b=document.createElement('button');b.textContent='模擬軍報';b.type='button';b.id='report-in';b.onclick=setReport;host.header.append(b);
 launch.click();
};
back.onclick=()=>{paused=false;back.hidden=true;host.refresh();launch.click();};
