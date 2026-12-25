'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),{JSDOM}=require('jsdom');
const State=require('../web/state'),Model=require('../web/model');

test('save and migrate songs without changing their words, verse boundaries, case or authored font',()=>{
 const verses=Model.lyricSlides('You are the Lord\nALMIGHTY GOD\nFor eternity\nYou are God\n\nFirst\nSecond\nThird');
 const p=State.create(),item=p.library[0];
 item.contentType='lyrics';item.slides=verses.map(text=>({...State.newSlide(text),font:39}));
 const saved=State.migrate(structuredClone(p)).library[0].slides;
 assert.deepEqual(saved.map(s=>s.text),['You are the Lord\nALMIGHTY GOD\nFor eternity\nYou are God','First\nSecond\nThird']);
 assert.ok(saved.every(s=>s.textLayout==='lyrics'&&s.font===39));
 assert.equal(State.lyricSlide('Hello').textLayout,'lyrics');
});

test('all lyric frames keep the authored lines and use contrast only while lyrics are present',()=>{
 const {window:w}=new JSDOM('<div id="preview"></div><div id="screen"></div><div id="thumbnail"></div>',{runScripts:'outside-only'});
 try{
  w.requestAnimationFrame=()=>{};
  w.eval(fs.readFileSync(require.resolve('../web/render.js'),'utf8'));
  const verse='You are the Lord\nALMIGHTY GOD\nFor eternity\nYou are God',slide=State.lyricSlide(verse);
  for(const stage of w.document.querySelectorAll('div')){
   w.renderSlide(stage,slide,false,stage.id==='screen');
   assert.equal(stage.dataset.slideLayout,'lyrics');
   assert.equal(stage.dataset.lyricInk,'light');
   assert.equal(stage.querySelector('.lyric-contrast').getAttribute('aria-hidden'),'true');
   assert.equal(stage.querySelector('.slide-text').textContent,verse);
   assert.deepEqual([...stage.querySelectorAll('.lyric-line')].map(s=>s.textContent),verse.split('\n'));
   w.renderSlide(stage,slide,false,stage.id==='screen',true);
   assert.equal(stage.querySelector('.lyric-contrast'),null);
   assert.equal(stage.querySelector('.slide-text'),null);
   w.renderSlide(stage,{...slide,fg:'#211b18',bg:'#eee3d4',design:undefined});
   assert.equal(stage.dataset.lyricInk,'dark');
   assert.equal(stage.querySelector('.lyric-contrast'),null);
   w.renderSlide(stage,State.newTextSlide('Operator copy'));
   assert.equal(stage.dataset.lyricInk,undefined);
   assert.equal(stage.querySelector('.lyric-line'),null);
  }
 }finally{w.close();}
});

test('fit checks centred text that overflows left even when scroll width reports no overflow',()=>{
 const {window:w}=new JSDOM('<div id="stage"><div class="slide-text" style="font-size:var(--desk-fit-font, 40px)" data-text-layout="lyrics"><span>Long centred line</span></div></div>',{runScripts:'outside-only'});
 try{
  w.requestAnimationFrame=()=>{};
  w.eval(fs.readFileSync(require.resolve('../web/render.js'),'utf8'));
  const stage=w.document.getElementById('stage'),el=stage.firstElementChild;
  Object.defineProperties(stage,{clientWidth:{value:200},clientHeight:{value:112}});
  Object.defineProperties(el,{clientWidth:{value:170},scrollWidth:{value:170},scrollHeight:{value:18}});
  stage.getBoundingClientRect=()=>({left:0,right:200,top:0,bottom:112,width:200,height:112});
  el.getBoundingClientRect=()=>({left:15,right:185,top:43,bottom:69,width:170,height:26});
  w.getComputedStyle=()=>({fontSize:'40px'});
  w.document.createRange=()=>({selectNodeContents(){},getClientRects(){const font=parseFloat(el.style.getPropertyValue('--desk-fit-font'))||40;return [{left:100-font*3,right:100+font*3,top:45,bottom:65,width:font*6,height:20}]}});
  w.AxiomFitDeskText(stage);
  assert.ok(parseFloat(el.style.getPropertyValue('--desk-fit-font'))<30);
 }finally{w.close();}
});
