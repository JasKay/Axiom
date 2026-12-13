'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),{JSDOM,VirtualConsole}=require('jsdom'),{IDBFactory,IDBKeyRange}=require('fake-indexeddb');
async function open(){const vc=new VirtualConsole(),errors=[];vc.on('jsdomError',e=>errors.push(e.message));const dom=await JSDOM.fromFile(path.resolve(__dirname,'../web/studio.html'),{runScripts:'dangerously',resources:'usable',pretendToBeVisual:true,virtualConsole:vc,beforeParse(w){w.structuredClone=structuredClone;w.indexedDB=new IDBFactory();w.IDBKeyRange=IDBKeyRange;w.BroadcastChannel=class{postMessage(){}};w.HTMLMediaElement.prototype.pause=function(){};w.HTMLMediaElement.prototype.play=async()=>{};w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'));};w.confirm=()=>true;w.prompt=()=> 'Test';}});const w=dom.window;for(let i=0;i<150&&!w.AxiomNext;i++)await new Promise(r=>setTimeout(r,20));assert.ok(w.AxiomNext,'Production workspace did not initialise: '+errors.join(';'));return {w,d:w.document,errors,close:()=>w.close()};}

test('Running Order groups new named cues under an editable header, preserves Live, and moves whole sections',async()=>{
 const {w,d,close}=await open(),el=id=>d.getElementById(id);
 try{
  el('go-live').click();const onAir=w.eval('JSON.stringify(live)');
  const panel=el('next-running-panel');if(panel.hidden)el('next-running-order').click();
  assert.equal(panel.querySelector('h2').textContent,'Running Order');
  const addHeader=name=>{el('desk-headers').click();const form=d.querySelector('.desk-heading-form');form.querySelector('input').value=name;form.dispatchEvent(new w.Event('submit',{cancelable:true}));};
  addHeader('Worship');
  await w.eval("addItem('Amazing Grace',[State.lyricSlide('Amazing grace')],{target:editorInsertTarget(),lyrics:true})");
  addHeader('Message');
  await w.eval("addItem('John 3:16',[State.newTextSlide('Scripture')],{target:editorInsertTarget()})");
  const group=name=>panel.querySelector('.next-running-group[aria-label="'+name+'"]');
  assert.equal(group('Worship').querySelector('.next-running-child button').ariaLabel,'Amazing Grace');
  assert.equal(group('Message').querySelector('.next-running-child button').ariaLabel,'John 3:16');
  assert.equal(w.eval("project.library.filter(i=>i.sectionHeader).every(i=>i.slides.length===0)"),true);
  group('Worship').querySelector('.next-running-child button').click();
  assert.equal(w.eval('item().title'),'Amazing Grace');
  assert.equal(d.querySelector('.desk-group.premium-current').dataset.entryId,w.eval('selectedEntry'));
  group('Worship').querySelector('[aria-label="Rename Worship"]').click();
  const rename=panel.querySelector('.next-running-rename');rename.querySelector('input').value='Praise';
  rename.dispatchEvent(new w.Event('submit',{cancelable:true}));
  assert.ok(group('Praise'));assert.equal(group('Worship'),null);
  group('Message').querySelector('.next-running-header .next-running-item').dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowUp',altKey:true,bubbles:true,cancelable:true}));
  const order=()=>[...panel.querySelectorAll('.next-running-group.is-sectioned')].map(node=>node.getAttribute('aria-label'));
  assert.deepEqual(order(),['Message','Praise']);
  const from=group('Message').querySelector('.next-running-header .next-running-item'),to=group('Praise').querySelector('.next-running-child button');
  const drag=new Map();
  const dispatch=(node,type)=>{const event=new w.Event(type,{bubbles:true,cancelable:true});Object.defineProperty(event,'dataTransfer',{value:{setData:(k,v)=>drag.set(k,v),getData:k=>drag.get(k)}});node.dispatchEvent(event);};
  dispatch(from,'dragstart');dispatch(to,'dragover');dispatch(to,'drop');
  assert.deepEqual(order(),['Praise','Message']);
  assert.equal(group('Message').querySelector('.next-running-child button').ariaLabel,'John 3:16');
  assert.equal(w.eval('JSON.stringify(live)'),onAir);
  w.eval('State.validate(structuredClone(project))');
 }finally{close();}
});

test('explicit sub-headers can be placed under a chosen header and collapsed without changing Live',async()=>{
 const {w,d,close}=await open(),el=id=>d.getElementById(id);
 try{
  const panel=el('next-running-panel');if(panel.hidden)el('next-running-order').click();
  assert.equal(el('desk-headers').textContent,'Header');
  assert.equal(el('desk-subheaders').textContent,'Sub-header');
  assert.equal(el('desk-subheaders').disabled,true);
  el('go-live').click();const onAir=w.eval('JSON.stringify(live)');
  const create=(button,name,parentName)=>{
   el(button).click();const form=d.querySelector('.desk-heading-form');
   form.querySelector('input').value=name;
   if(parentName){const select=form.querySelector('select');select.value=[...select.options].find(o=>o.textContent===parentName).value;}
   form.dispatchEvent(new w.Event('submit',{cancelable:true}));
  };
  create('desk-headers','Worship');
  create('desk-subheaders','Opening set','Worship');
  await w.eval("addItem('Amazing Grace',[State.lyricSlide('Amazing grace')],{target:editorInsertTarget(),lyrics:true})");
  create('desk-headers','Message');
  create('desk-subheaders','Response','Message');
  await w.eval("addItem('Prayer cue',[State.newTextSlide('Please stand')],{target:editorInsertTarget()})");
  create('desk-subheaders','Closing set','Worship');
  await w.eval("addItem('Doxology',[State.lyricSlide('Praise God')],{target:editorInsertTarget(),lyrics:true})");
  const group=name=>panel.querySelector('.next-running-group[aria-label="'+name+'"]');
  const subsection=name=>panel.querySelector('.next-running-subsection[aria-label="'+name+'"]');
  assert.equal(subsection('Closing set').closest('.next-running-group'),group('Worship'));
  assert.equal(subsection('Closing set').querySelector('.next-running-subcue button').ariaLabel,'Doxology');
  assert.equal(subsection('Opening set').querySelector('.next-running-subcue button').ariaLabel,'Amazing Grace');
  assert.equal(subsection('Response').querySelector('.next-running-subcue button').ariaLabel,'Prayer cue');
  group('Worship').querySelector('.next-running-disclosure').click();
  assert.equal(group('Worship').querySelector('.next-running-disclosure').getAttribute('aria-expanded'),'false');
  assert.equal(group('Worship').querySelector('.next-running-children').hidden,true);
  assert.equal(group('Message').querySelector('.next-running-children').hidden,false);
  group('Worship').querySelector('.next-running-disclosure').click();
  assert.equal(group('Worship').querySelector('.next-running-children').hidden,false);
  const button=subsection('Closing set').querySelector('.next-running-subheader .next-running-item');
  button.dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowUp',altKey:true,bubbles:true,cancelable:true}));
  assert.deepEqual([...group('Worship').querySelectorAll('.next-running-subsection')].map(g=>g.getAttribute('aria-label')),['Closing set','Opening set']);
  assert.equal(subsection('Closing set').querySelector('.next-running-subcue button').ariaLabel,'Doxology');
  subsection('Closing set').querySelector('.next-running-subcue button').click();
  assert.equal(w.eval('item().title'),'Doxology');
  assert.equal(w.eval('JSON.stringify(live)'),onAir);
  assert.equal(w.eval("State.validate(structuredClone(project)).library.filter(item=>item.sectionLevel===2).length"),3);
  assert.equal(w.eval("project.library.filter(item=>item.sectionHeader).every(item=>item.slides.length===0)"),true);
 }finally{close();}
});
