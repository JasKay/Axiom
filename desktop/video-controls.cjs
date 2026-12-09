'use strict';
const assert=require('node:assert/strict');
module.exports=async(app,p)=>{const popup=app.waitForEvent('window');await p.locator('#open-output').click();const out=await popup;try{
 const liveBefore=await p.evaluate(()=>JSON.stringify(live)),cue=p.getByRole('slider',{name:'Preview video start time'});
 await p.waitForFunction(()=>document.querySelector('#preview video')?.readyState>=2);
 const forward=p.getByRole('button',{name:'Skip forward 5 seconds'}),backward=p.getByRole('button',{name:'Skip back 5 seconds'});
 await forward.click();assert.equal(Number(await cue.inputValue()),5);
 await backward.click();assert.equal(Number(await cue.inputValue()),0);
 await cue.focus();await cue.press('ArrowRight');assert.equal(Number(await cue.inputValue()),1);
 await cue.press('Home');assert.equal(Number(await cue.inputValue()),0);
 const rect=await cue.boundingBox();assert.ok(rect&&rect.width>=36,'Preview timeline is visible');
 await p.mouse.move(rect.x+5,rect.y+rect.height/2);await p.mouse.down();
 await p.mouse.move(rect.x+rect.width/2,rect.y+rect.height/2,{steps:10});await p.mouse.up();
 const start=Number(await cue.inputValue());
 assert.ok(start>2&&start<6,`Dragged Preview cue to ${start}s`);
 await p.waitForFunction(t=>Math.abs(document.querySelector('#preview video')?.currentTime-t)<.12,start);
 assert.equal(await p.evaluate(()=>JSON.stringify(live)),liveBefore);
 assert.equal(await out.locator('#screen video').count(),0);
 await p.locator('#go-live').evaluate(button=>button.click());
 await Promise.all([[p,'#live-preview video'],[out,'#screen video']].map(([view,selector])=>view.waitForFunction(({selector,start})=>{
  const video=document.querySelector(selector);return video&&!video.paused&&video.currentTime>=start-.12;
 },{selector,start})));
 await p.evaluate(()=>playback('pause'));await out.waitForFunction(()=>document.querySelector('#screen video')?.paused);assert.equal(await p.locator('#live-preview video').evaluate(v=>v.paused),true);await p.evaluate(()=>playback('restart'));await Promise.all([[p,'#live-preview video'],[out,'#screen video']].map(([page,selector])=>page.waitForFunction(s=>document.querySelector(s)?.currentTime>.2&&!document.querySelector(s).paused,selector)));await p.evaluate(()=>{live.clearText=true;send();});assert.equal(await p.locator('#live-preview video').evaluate(v=>v.paused),false);await p.evaluate(()=>{live.black=true;send();});await out.waitForFunction(()=>!document.querySelector('#screen video'));await p.evaluate(()=>{live.black=false;send();});await Promise.all([[p,'#live-preview video'],[out,'#screen video']].map(([page,selector])=>page.waitForFunction(s=>document.querySelector(s)?.currentTime>.2,selector)));}finally{await out.close();}};
