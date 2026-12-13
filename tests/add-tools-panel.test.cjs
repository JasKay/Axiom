'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {JSDOM,VirtualConsole}=require('jsdom'),{IDBFactory,IDBKeyRange}=require('fake-indexeddb');
const Model=require('../web/model.js');
async function open(){
 const errors=[],vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e.message));
 const dom=await JSDOM.fromFile(path.resolve(__dirname,'../web/studio.html'),{
  runScripts:'dangerously',resources:'usable',pretendToBeVisual:true,virtualConsole:vc,beforeParse(w){
   w.structuredClone=structuredClone;w.indexedDB=new IDBFactory();w.IDBKeyRange=IDBKeyRange;
   w.BroadcastChannel=class{postMessage(){} close(){}};
   w.HTMLMediaElement.prototype.pause=function(){};w.HTMLMediaElement.prototype.play=async()=>{};
   w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};w.HTMLDialogElement.prototype.show=function(){this.open=true;};
   w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'));};
  }
 });
 for(let i=0;i<200&&!dom.window.AxiomNext;i++)await new Promise(r=>setTimeout(r,20));
 assert.ok(dom.window.AxiomNext,'Production workspace did not initialise: '+errors.join(';'));
 const w=dom.window,d=w.document,$=id=>d.getElementById(id);
 return {w,d,$,close:()=>w.close()};
}
const fill=(w,el,text)=>{el.value=text;el.dispatchEvent(new w.Event('input',{bubbles:true}));};
const submit=form=>form.onsubmit({preventDefault(){}});

test('blank lines, including whitespace-only lines, split text while preserving internal line breaks',()=>{
 assert.deepEqual(Model.textSlides('  First\r\nSecond\r\n \t\r\n \r\nThird\n\n\nFourth\n  '),['First\nSecond','Third','Fourth']);
 assert.deepEqual(Model.textSlides(' \r\n '),[]);
});

test('Add Text creates the previewed slide count at the selected running-order position',async()=>{
 const {w,$,close}=await open();
 try{
  w.eval(`mutate(()=>{const content={id:State.uid(),title:'Later cue',slides:[State.newTextSlide('Later')]};
   project.library.push(content);AxiomPresentations.attach(service(),content.id,State.uid);});go();`);
  const onAir=w.eval('JSON.stringify(live)');
  $('next-add').click();$('desk-add-text').click();
  const form=$('next-add-panel').querySelector('form');
  fill(w,form.querySelector('input'),'Announcements');
  fill(w,form.querySelector('textarea'),'Line one\nLine two\n \nLine three');
  assert.equal(form.querySelector('small').textContent,'2 slides');
  await submit(form);
  assert.deepEqual(JSON.parse(w.eval("JSON.stringify(AxiomPresentations.entries(service()).map(e=>project.library.find(i=>i.id===e.itemId).title))")),['Welcome','Announcements','Later cue']);
  assert.deepEqual(JSON.parse(w.eval('JSON.stringify(item().slides.map(s=>s.text))')),['Line one\nLine two','Line three']);
  assert.equal(w.eval('JSON.stringify(live)'),onAir);
 }finally{close();}
});

test('one song title opens a canonical song without overwriting previously prepared cues',async()=>{
 const {w,$,close}=await open();
 try{
  $('next-songs').click();$('next-new-song').click();const shelf=$('next-songs-dialog'),form=shelf.querySelector('form');
  fill(w,form.querySelector('input'),'Amazing Grace');fill(w,form.querySelector('textarea'),'First verse\n\nChorus');
  await submit(form);$('go-live').click();
  const original=w.eval('item().id'),onAir=w.eval('JSON.stringify(live)');
  w.eval(`mutate(()=>{const previous={id:State.uid(),name:'Past service',entries:[]};AxiomPresentations.ensure(previous);
   AxiomPresentations.attach(previous,item().id,State.uid);project.services.push(previous);
   project.library.push({...clone(item()),id:State.uid(),slides:[State.lyricSlide('Older variant')]});});`);
  assert.equal(shelf.querySelectorAll('.sidebar-song-row').length,1);
  $('next-new-song').click();fill(w,form.querySelector('input'),' ＡＭＡＺＩＮＧ   grace ');
  fill(w,form.querySelector('textarea'),'An attempted duplicate');
  await submit(form);assert.match(form.querySelector('[role=alert]').textContent,/already exists/);
  assert.equal(w.eval('service().entries.length'),2);
  [...form.querySelectorAll('button')].find(b=>b.textContent==='Edit existing song').click();
  assert.equal(form.querySelector('textarea').value,'First verse\n\nChorus');
  fill(w,form.querySelector('textarea'),'Revised verse\n\nRevised chorus');
  await submit(form);
  assert.equal(w.eval('item().slides[0].text'),'First verse');
  assert.equal(w.eval("project.library.find(i=>i.id===project.services.find(s=>s.name==='Past service').entries[0].itemId).slides[0].text"),'First verse');
  assert.equal(w.eval(`project.library.find(i=>i.id===${JSON.stringify(original)}).slides[0].text`),'Revised verse');
  assert.equal(w.eval('JSON.stringify(live)'),onAir);assert.equal(shelf.querySelectorAll('.sidebar-song-row').length,1);
  shelf.querySelector('[aria-label="Add Amazing Grace to the presentation"]').click();
  assert.equal(w.eval('item().slides[0].text'),'Revised verse');
  assert.equal(shelf.querySelectorAll('.sidebar-song-row').length,1);
  w.eval('State.validate(structuredClone(project))');
 }finally{close();}
});

test('Add Media routes each labelled option to the existing importer and returns to Add',async()=>{
 const {w,$,close}=await open();
 try{
  w.eval(`window.mediaChecks=[];importMedia=async(kind,_replace,options)=>{mediaChecks.push([kind,options.target]);return true;};
   importSlideDocument=async options=>{mediaChecks.push(['document',options.target]);return true;}`);
  $('next-add').click();$('desk-add-media').click();
  const panel=$('next-add-panel').querySelector('.sidebar-media');
  assert.equal(panel.querySelector('h3').textContent,'Add media');
  for(const name of ['images','videos','document'])await $('next-add-'+name).onclick();
  assert.deepEqual(JSON.parse(w.eval('JSON.stringify(mediaChecks.map(([kind])=>kind))')),['image','video','document']);
  assert.ok(w.eval('mediaChecks.every(([,target])=>target.entryId===selectedEntry)'));
  assert.equal(panel.querySelector('[role=status]').textContent,'Added to the current presentation.');
  panel.querySelector('.sidebar-media-back').click();assert.ok(panel.hidden);
  assert.equal($('desk-add-media').closest('[hidden]'),null);
 }finally{close();}
});
