'use strict';
const go=document.querySelector('#go'),back=document.querySelector('#back');
let paused=false;
const host=SideGameHost.create({isAvailable:()=>true,isRunning:()=>!paused,
 statusText:()=>({paused,label:paused?'Ⅱ 模擬暫停':'▶ 試玩中'}),returnFocus:()=>back.focus()});
const launch=document.querySelector('#karin-launch');
document.querySelector('main').append(launch);
const scene=new URL('../../campaign/scenarios/kawanakajima/',location.href);
const meta={title:'霧中一騎',portrait:new URL('portraits/rin.webp',scene).href,background:new URL('art/hachimanbara.webp',scene).href};
go.onclick=()=>{
 paused=false;back.hidden=true;host.configure(meta,[MistArchery.entry({...meta,isBattleRunning:()=>!paused})]);
 const report=document.createElement('button');report.textContent='模擬軍報';report.type='button';
 report.onclick=()=>{paused=true;back.hidden=false;host.interrupt();host.refresh();};
 host.header.append(report);launch.click();
};
back.onclick=()=>{paused=false;back.hidden=true;host.refresh();launch.click();};
