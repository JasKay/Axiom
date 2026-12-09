'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),{JSDOM}=require('jsdom'),State=require('../web/state.js');
test('background images stay embedded and reject remote or executable sources',()=>{for(const value of ['https://example.com/bg.png','javascript:alert(1)','data:image/svg+xml;base64,AAAA','data:image/jpeg;base64,x);url(https://example.com)']){const p=State.create();p.library[0].slides[0].bgImage=value;assert.throws(()=>State.validate(p));}const p=State.create();p.library[0].slides[0].bgImage='data:image/jpeg;base64,AAAA';p.backgrounds=[{id:'one',name:'Church',src:'data:image/png;base64,AAAA'}];assert.equal(State.validate(p),p);assert.equal(State.migrate(JSON.parse(JSON.stringify(p))).backgrounds[0].name,'Church');});
test('background rendering survives clear text, resets on a new slide and respects blackout',()=>{const dom=new JSDOM('<div id="screen"></div>',{runScripts:'outside-only'}),w=dom.window;w.requestAnimationFrame=()=>{};w.eval(fs.readFileSync(require.resolve('../web/render.js'),'utf8'));const screen=w.document.getElementById('screen'),slide={kind:'text',text:'Psalm 46',bg:'#183c35',bgImage:'data:image/jpeg;base64,AAAA'};w.renderSlide(screen,slide,false,true,true);assert.ok(screen.style.backgroundImage.includes(slide.bgImage));assert.equal(screen.querySelector('.slide-text'),null);w.renderSlide(screen,{kind:'text',text:'Next',bg:'#000000'});assert.ok(['','none'].includes(screen.style.backgroundImage));w.renderSlide(screen,slide,true);assert.ok(['','none'].includes(screen.style.backgroundImage));assert.equal(screen.children.length,0);dom.window.close();});
test('photo framing and text contrast survive round trips without changing authored text',()=>{
 const photo='data:image/jpeg;base64,AAAA';
 const project=State.create(),page=project.library[0].slides[0];
 Object.assign(page,{kind:'text',text:'Same lyrics',fg:'#171717',bgImage:photo,bgFit:'contain',bgDim:60});
 assert.equal(State.validate(project),project);
 const saved=State.migrate(JSON.parse(JSON.stringify(project))).library[0].slides[0];
 assert.equal(saved.fg,'#171717');
 assert.equal(saved.bgFit,'contain');
 assert.equal(saved.bgDim,60);
 for(const [key,value]of [['bgFit','stretch'],['bgDim',200],['bgDim','60']]){
   const bad=structuredClone(project);
   bad.library[0].slides[0][key]=value;
   assert.throws(()=>State.validate(bad),/background/i);
 }
 const dom=new JSDOM('<div id="screen"></div>',{runScripts:'outside-only'}),w=dom.window;
 try{
   w.requestAnimationFrame=()=>{};
   w.eval(fs.readFileSync(require.resolve('../web/render.js'),'utf8'));
   const screen=w.document.getElementById('screen');
   w.renderSlide(screen,saved,false,true);
   assert.equal(screen.style.backgroundSize,'contain');
   assert.match(screen.style.backgroundImage,/linear-gradient\(rgba\(255, 255, 255, 0.6\)/);
   assert.match(screen.querySelector('.slide-text').textContent,/Same lyrics/);
   w.renderSlide(screen,{...saved,fg:'#ffffff',bgFit:'cover'},false,true,true);
   assert.match(screen.style.backgroundImage,/linear-gradient\(rgba\(0, 0, 0, 0.6\)/);
   assert.equal(screen.style.backgroundSize,'cover');
   assert.equal(screen.querySelector('.slide-text'),null);
   w.renderSlide(screen,saved,false,true,false,false,{clearImage:true});
   assert.ok(['','none'].includes(screen.style.backgroundImage));
 }finally{w.close();}
});
test('off-centre text remains inside the rendered slide without changing saved placement',()=>{
 const dom=new JSDOM('<div id="screen"></div>',{runScripts:'outside-only'}),w=dom.window;
 try{
   w.requestAnimationFrame=()=>{};
   w.eval(fs.readFileSync(require.resolve('../web/render.js'),'utf8'));
   const screen=w.document.getElementById('screen');
   const box={x:25,y:8,width:80};
   w.renderSlide(screen,{kind:'text',text:'Short lyrics',textBox:box},false,true);
   const text=screen.querySelector('.slide-text');
   assert.equal(text.style.left,'25%');
   assert.equal(text.style.top,'8%');
   assert.equal(text.style.width,'50%');
   assert.deepEqual(box,{x:25,y:8,width:80});
 }finally{w.close();}
});
