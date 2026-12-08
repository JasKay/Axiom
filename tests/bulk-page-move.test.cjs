'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const State=require('../web/state'),Presentations=require('../web/presentations');
function model(){
 const p=State.create(),s=Presentations.ensure(State.service(p)),from=s.activeDeckId,entry=s.entries[0],content=p.library[0];
 const image={id:State.uid(),kind:'image',title:'Imported image',src:'data:image/png;base64,YQ=='};
 content.slides.push(image,State.newSlide('Third'));
 const second={id:State.uid(),title:'Another section',slides:[State.newSlide('From second section')]};
 p.library.push(second);const secondEntry=Presentations.attach(s,second.id,State.uid,from);
 const to=Presentations.create(s,'Destination',State.uid).id;s.activeDeckId=from;
 return {p,s,from,to,entry,content,image,secondEntry,second};
}
test('bulk move appends selected pages in source order, retaining media and a reusable original',()=>{
 const {p,s,from,to,entry,content,image,secondEntry,second}=model();
 p.playlists=[{id:'saved',name:'Saved',itemIds:[content.id]}];
 const original=structuredClone(content);
 const result=Presentations.movePages(p,s.id,from,s.id,to,[{entryId:secondEntry.id,slideId:second.slides[0].id},{entryId:entry.id,slideId:image.id}],State.uid);
 assert.deepEqual(content,original);
 assert.deepEqual(Presentations.entries(s,from).map(e=>e.id),[entry.id]);
 const remaining=p.library.find(i=>i.id===entry.itemId);
 assert.deepEqual(remaining.slides,[original.slides[0],original.slides[2]]);
 assert.deepEqual(Presentations.entries(s,to),result);
 const found=p.library.find(i=>i.id===result[0].itemId).slides[0];
 assert.equal(found.src,image.src);assert.notEqual(found.id,image.id);
 assert.equal(result[1].id,secondEntry.id);State.validate(p);
});
test('bulk move is all or nothing for bad references, same deck, shared Main, or archived targets',()=>{
 const {p,s,from,to,entry,image}=model(),request=[{entryId:entry.id,slideId:image.id}];
 function reject(target,deck,refs){const snapshot=structuredClone(p);assert.throws(()=>Presentations.movePages(p,s.id,from,target,deck,refs,State.uid));assert.deepEqual(p,snapshot);}
 reject(s.id,to,[...request,{entryId:entry.id,slideId:'missing'}]);
 reject(s.id,from,request);
 s.cloud={};reject(s.id,to,request);delete s.cloud;
 const external=Presentations.ensure({id:'archive',name:'Archive',entries:[],archived:true});p.services.push(external);
 reject(external.id,external.activeDeckId,request);
 delete external.archived;
 const result=Presentations.movePages(p,s.id,from,external.id,external.activeDeckId,request,State.uid);
 assert.deepEqual(external.entries,result);assert.equal(p.library[0].slides.length,2);State.validate(p);
});
test('production editor selects across sections and moves into another presentation without affecting Live; Undo restores',async()=>{
 const {JSDOM,VirtualConsole}=require('jsdom'),{IDBFactory,IDBKeyRange}=require('fake-indexeddb');
 const errors=[],vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e.message));
 const dom=await JSDOM.fromFile(path.resolve(__dirname,'../web/studio.html'),{runScripts:'dangerously',resources:'usable',pretendToBeVisual:true,virtualConsole:vc,beforeParse(w){w.structuredClone=structuredClone;w.indexedDB=new IDBFactory();w.IDBKeyRange=IDBKeyRange;w.BroadcastChannel=class{postMessage(){}};w.HTMLMediaElement.prototype.pause=function(){};w.HTMLMediaElement.prototype.play=async()=>{};w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};w.HTMLDialogElement.prototype.close=function(){this.open=false;};}});
 try{
  await new Promise(resolve=>dom.window.addEventListener('load',()=>setTimeout(resolve,140)));
  const w=dom.window,d=w.document,$=id=>d.getElementById(id);
  w.eval(`addItem('Second section',[State.newSlide('Other page')],{skipChoice:true});mutate(()=>{const original=service().activeDeckId;AxiomPresentations.create(service(),'Sunday evening',State.uid);service().activeDeckId=original;});history.length=0;draw();`);
  const cards=()=>Array.from(d.querySelectorAll('.desk-canvas .slide-card,.desk-group-slides>button'));
  const press=(card,keys={})=>card.dispatchEvent(new w.MouseEvent('click',{bubbles:true,cancelable:true,...keys}));
  const count=()=>$('next-selection-count').textContent;
  assert.equal(cards().length,2);
  assert.equal($('next-select').textContent,'Select pages');
  assert.equal(count(),'');
  assert.equal($('next-undo').hidden,true);
  assert.equal($('next-delete-slide'),null);
  w.AxiomNext.mode('present');
  for(const id of ['next-select','next-move-pages','next-delete','next-undo'])assert.equal($(id).hidden,true);
  assert.ok(d.querySelector('.next-section-actions .next-section-menu'));
  w.AxiomNext.mode('prepare');
  press(cards()[0]);press(cards()[1],{shiftKey:true});
  assert.equal(count(),'2 selected');
  assert.equal(cards().filter(b=>b.getAttribute('aria-pressed')==='true').length,2);
  press(cards()[1],{ctrlKey:true});assert.equal(count(),'1 selected');
  press(cards()[0],{ctrlKey:true});assert.equal(count(),'0 selected');assert.equal($('next-move-pages').disabled,true);
  assert.equal($('next-select').textContent,'Done');
  $('next-select').dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
  assert.equal(count(),'');
  assert.equal(d.activeElement,d.querySelector('.desk-canvas'));
  $('next-select').click();assert.equal(count(),'1 selected');press(cards()[1]);assert.equal(count(),'2 selected');
  const sourceBefore=w.eval('service().entries.length'),liveBefore=w.eval('JSON.stringify(live)');
  $('next-move-pages').click();
  assert.equal($('next-page-move-dialog').open,true);assert.equal($('next-page-move-target').options.length,2);
  const submit=$('next-page-move-form').querySelector('button[type=submit]');
  assert.equal(submit.disabled,true);
  $('next-page-move-target').value='0';
  $('next-page-move-target').dispatchEvent(new w.Event('change'));
  assert.equal(submit.disabled,false);submit.click();
  assert.equal($('next-page-move-dialog').open,false);assert.equal(cards().length,0);
  assert.equal(w.eval('JSON.stringify(live)'),liveBefore);
  assert.equal(w.eval('AxiomPresentations.entries(service(),service().decks[1].id).length'),2);
  $('next-undo').click();assert.equal(cards().length,sourceBefore);
  assert.equal(w.eval('AxiomPresentations.entries(service(),service().decks[1].id).length'),0);
  press(cards()[0]);$('go-live').click();$('next-move-pages').click();
  assert.match($('next-page-move-note').textContent,/current Live page/);assert.equal(submit.disabled,true);
  assert.deepEqual(errors,[]);
 }finally{dom.window.close();}
});
