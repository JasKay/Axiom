'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),{JSDOM,VirtualConsole}=require('jsdom'),{IDBFactory,IDBKeyRange}=require('fake-indexeddb');
async function open(){const vc=new VirtualConsole(),errors=[];vc.on('jsdomError',e=>errors.push(e.message));const dom=await JSDOM.fromFile(path.resolve(__dirname,'../web/studio.html'),{runScripts:'dangerously',resources:'usable',pretendToBeVisual:true,virtualConsole:vc,beforeParse(w){w.structuredClone=structuredClone;w.indexedDB=new IDBFactory();w.IDBKeyRange=IDBKeyRange;w.BroadcastChannel=class{postMessage(){}};w.HTMLMediaElement.prototype.pause=function(){};w.HTMLMediaElement.prototype.play=async()=>{};w.HTMLDialogElement.prototype.show=function(){this.open=true;};w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'));};w.confirm=()=>true;w.prompt=()=> 'Test';}});const w=dom.window;for(let i=0;i<150&&!w.AxiomNext;i++)await new Promise(r=>setTimeout(r,20));assert.ok(w.AxiomNext,'Production workspace did not initialise: '+errors.join(';'));return {w,d:w.document,errors,close:()=>w.close()};}
test('production Prepare/Present relocation preserves actual Live and saves layout preferences',async()=>{const {w,d,close}=await open();try{assert.equal(d.querySelector('.preview-monitor').parentElement.id,'next-edit-canvas');const before=w.eval('JSON.stringify(live)');w.AxiomNext.mode('present');assert.ok(d.querySelector('.premium-monitor-slot>.preview-monitor'));assert.equal(w.eval('JSON.stringify(live)'),before);d.querySelector('#next-running-panel [aria-label="Close Running Order"]').click();assert.ok(d.body.classList.contains('next-sidebar-collapsed'));d.querySelector('#next-slides-per-row').value='4';d.querySelector('#next-slides-per-row').dispatchEvent(new w.Event('input'));assert.equal(d.querySelector('.desk-canvas').style.getPropertyValue('--next-grid-columns'),'4');assert.equal(d.body.dataset.nextMode,'present');}finally{close();}});
test('native-engine batch deletion across sections can be undone without changing the Live snapshot',async()=>{const {w,d,close}=await open();try{w.eval("mutate(()=>{const content={id:State.uid(),title:'Second section',slides:[State.newSlide('Second')]};project.library.push(content);AxiomPresentations.attach(service(),content.id,State.uid);});go();");const before=w.eval('JSON.stringify(live)'),original=w.eval('service().entries.length');d.querySelector('#next-select').click();d.querySelector('.desk-group-slides>button').dispatchEvent(new w.MouseEvent('click',{bubbles:true}));assert.equal(w.AxiomNext.picked.size,2);d.querySelector('#next-delete').click();assert.equal(w.eval('service().entries.length'),original-2);assert.equal(w.eval('JSON.stringify(live)'),before);d.querySelector('#next-undo').click();assert.equal(w.eval('service().entries.length'),original);assert.equal(w.eval('JSON.stringify(live)'),before);}finally{close();}});
test('real motion metadata validates, persists and renders without a watermark',async()=>{const State=require('../web/state.js'),p=State.create();p.library[0].slides[0].motion='ribbons';assert.equal(State.validate(structuredClone(p)).library[0].slides[0].motion,'ribbons');p.library[0].slides[0].motion='untrusted';assert.throws(()=>State.validate(p),/motion/);const {w,d,close}=await open();try{w.eval("mutate(()=>{slide().motion='ribbons';});");assert.equal(d.querySelector('#preview').dataset.motion,'ribbons');d.querySelector('#go-live').click();assert.equal(d.querySelector('#live-preview').dataset.motion,'ribbons');assert.equal(d.querySelector('.slide-watermark'),null);}finally{close();}});
test('quick Scripture uses actual edition data and records displayed text in the active service',async()=>{const {w,d,close}=await open();try{w.AxiomBibles.search=async version=>({translation:version,canPresent:true,verses:[{book:'John',chapter:3,verse:16,text:'Exact source fixture'}]});w.AxiomNext.openQuick();d.querySelector('#next-quick-query').value='joh 3 16';d.querySelector('#next-quick-query').dispatchEvent(new w.KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));await new Promise(r=>setTimeout(r,20));assert.equal(w.eval('live.slide'),null);assert.equal(w.eval('slide().text'),'Exact source fixture');d.querySelector('#go-live').click();assert.equal(w.eval('service().shownScriptures[0].slide.text'),'Exact source fixture');assert.match(w.eval('service().shownScriptures[0].translation'),/KJV|WEB/);}finally{close();}});

test('the inspector shows exactly one tool and retains a reliable Go Live action',async()=>{
 const {w,d,close}=await open();const $=id=>d.getElementById(id);
 try{
  const go=$('go-live');assert.ok(go.closest('.inspector'));assert.equal(go.hidden,false);
  go.click();const before=w.eval('JSON.stringify(live)');
  const panels=['premium-program-panel','next-slide-inspector','premium-timer-panel','next-production-panel'];
  const controls=['next-live-tab','next-design-tab','next-timer','next-production-tab'];
  const exposed=id=>{const p=$(id);return p&&!p.closest('[hidden]');};
  for(const [index,id] of controls.entries()){
   $(id).click();
   assert.equal($(id).getAttribute('aria-expanded'),'true',id);
   assert.deepEqual(panels.map(exposed),panels.map((_,i)=>i===index),id);
   assert.equal(exposed('go-live'),true,id);
   assert.equal(w.eval('JSON.stringify(live)'),before,id+' must not change Live');
  }
  $('next-design-tab').click();assert.ok(exposed('next-direct-route'));assert.ok(exposed('next-preview-route'));
  w.AxiomNext.mode('present');assert.equal($('next-notes-tab'),null);assert.ok(exposed('premium-program-panel'));assert.equal($('next-design-tab').disabled,true);
  assert.equal(w.eval('JSON.stringify(live)'),before);
 }finally{close();}
});

test('section actions remain reachable in Prepare and Present and use the real move dialog',async()=>{const {w,d,close}=await open();try{for(const mode of ['prepare','present']){w.AxiomNext.mode(mode);d.querySelector('.next-section-actions').open=true;assert.ok(d.querySelector('.next-section-menu>#move-item'));d.getElementById('move-item').click();assert.ok(d.getElementById('move-content-dialog').open);d.getElementById('move-content-dialog').close();assert.equal(d.querySelector('.next-section-actions').open,false);}}finally{close();}});

test('slide edits preserve stored notes, support Undo and do not change program until Go live',async()=>{const {w,d,close}=await open();try{w.eval("mutate(()=>{slide().notes='Pause before this cue';});");d.getElementById('go-live').click();const onAir=w.eval('JSON.stringify(live)'),original=w.eval('slide().text');const input=d.getElementById('next-slide-text');input.value='Prepared in the real inspector';input.dispatchEvent(new w.Event('input'));assert.equal(w.eval('slide().text'),input.value);assert.equal(w.eval('JSON.stringify(live)'),onAir);assert.equal(d.getElementById('next-slide-notes'),null);assert.equal(w.eval('State.validate(structuredClone(project)).library.find(item=>item.slides.some(s=>s.notes)).slides.find(s=>s.notes).notes'),'Pause before this cue');d.getElementById('next-undo').click();assert.equal(w.eval('slide().text'),original);assert.equal(w.eval('slide().notes'),'Pause before this cue');assert.equal(w.eval('JSON.stringify(live)'),onAir);input.value='Prepared in the real inspector';input.dispatchEvent(new w.Event('input'));d.getElementById('go-live').click();assert.equal(w.eval('live.slide.text'),'Prepared in the real inspector');}finally{close();}});
test('Canvas, All slides, templates and sequence navigation use one production selection without broadcasting',async()=>{const {w,d,close}=await open();try{w.eval("mutate(()=>{const content={id:State.uid(),title:'Second section',slides:[State.newSlide('Second section cue')]};project.library.push(content);AxiomPresentations.attach(service(),content.id,State.uid);});go();");const onAir=w.eval('JSON.stringify(live)');d.getElementById('next-grid-view').click();assert.equal(d.body.dataset.nextView,'grid');assert.ok(d.querySelector('.premium-monitor-slot>.preview-monitor'));d.getElementById('next-canvas-view').click();assert.equal(d.body.dataset.nextView,'canvas');d.querySelector('.next-preview-steps button:last-child').click();assert.equal(w.eval('slide().text'),'Second section cue');d.querySelector('[aria-label="Dawn background"]').click();assert.equal(w.eval('slide().bg'),'#382749');assert.equal(w.eval('slide().fontFamily'),'Sora');assert.equal(w.eval('JSON.stringify(live)'),onAir);assert.equal(d.getElementById('next-service-switch').getAttribute('aria-label'),'Services');w.eval("setView('library')");assert.equal(d.getElementById('next-assets').getAttribute('aria-expanded'),'true');assert.equal(d.body.dataset.nextLibraryTab,'content');}finally{close();}});

test('the Songs shelf adds an independent copy to the open presentation without changing Live',async()=>{
 const {w,d,close}=await open();try{
  w.eval(`mutate(()=>{const content={id:State.uid(),title:'Saved song',contentType:'lyrics',slides:[State.lyricSlide('Saved chorus')]};project.library.push(content);project.playlists=[{id:State.uid(),name:'Songs',itemIds:[content.id]}];});go();`);
  d.getElementById('next-songs').click();
  const before=w.eval('service().entries.length'),program=w.eval('JSON.stringify(live)');
  const add=d.querySelector('button[aria-label="Add Saved song to the presentation"]');
  assert.ok(add&&!add.closest('[hidden]'));assert.ok(add.closest('#next-sidebar-panel'));add.click();
  assert.equal(w.eval('service().entries.length'),before+1);
  assert.equal(w.eval('slide().text'),'Saved chorus');
  assert.notEqual(w.eval('item().id'),w.eval('project.playlists[0].itemIds[0]'));
  assert.equal(w.eval('JSON.stringify(live)'),program);
 }finally{close();}
});

test('focus opens a private full canvas and restores the previous workspace mode without changing output',async()=>{const {w,d,close}=await open();try{d.getElementById('go-live').click();const onAir=w.eval('JSON.stringify(live)');w.AxiomNext.mode('present');d.getElementById('next-focus').click();assert.equal(d.body.dataset.nextMode,'prepare');assert.equal(d.body.dataset.nextView,'canvas');assert.ok(d.body.classList.contains('next-focused'));d.getElementById('next-focus').click();assert.equal(d.body.dataset.nextMode,'present');assert.equal(w.eval('JSON.stringify(live)'),onAir);}finally{close();}});


test('secondary actions stay in Settings and team messages have their own panel',async()=>{
 const {w,d,close}=await open();const $=id=>d.getElementById(id);
 try{
  assert.equal(d.querySelector('.app-header .desk-ai,.app-header .desk-theme-toggle,.app-header #next-focus'),null);
  assert.equal(d.querySelector('.app-header :is(.desk-gear,#next-service-switch)'),null);
  assert.ok(d.querySelector('.next-sidebar-rail .desk-gear'));
  d.querySelector('.desk-gear').click();assert.equal($('next-settings-panel').hidden,false);assert.ok(!$('desk-settings').open);
  assert.ok($('next-settings-panel').contains($('next-focus')));
  assert.equal($('next-settings-panel').querySelector('.desk-ai-settings'),null);assert.ok($('next-bible-panel').contains(d.querySelector('.desk-ai')));
  assert.deepEqual([...$('next-settings-panel').querySelectorAll('h3')].map(e=>e.textContent),['Appearance','Workspace','Church & account','Updates']);
  const theme=$('desk-theme');theme.value='light';theme.dispatchEvent(new w.Event('change'));assert.equal(d.body.dataset.deskTheme,'light');
  $('next-open-messages').click();assert.equal($('next-messages').hidden,false);assert.equal($('next-settings-panel').hidden,true);
  assert.ok($('next-messages').contains($('team-view')));assert.ok($('team-view').hidden);
  assert.ok(!$('next-connect-church').closest('[hidden]'));
  w.AxiomCloud.load=async()=>({user:null});
  await $('next-connect-church').onclick();
  const login=$('account-dialog');assert.ok(login.open&&$('next-messages').contains(login));
  assert.equal($('next-connect-church').closest('.sidebar-message-empty').hidden,true);
  $('next-close-messages').click();assert.equal(login.open,false);assert.equal(login.querySelector('#account-password').value,'');assert.equal($('next-messages').hidden,true);
  assert.equal($('sermon-start').getAttribute('aria-pressed'),'false');
 }finally{close();}
});


test('sidebar collapses its panel without removing named library shortcuts or changing Live',async()=>{
 const {w,d,close}=await open();const pick=id=>d.getElementById(id);
 try{
   pick('go-live').click();const before=w.eval('JSON.stringify(live)');
   const toggle=pick('next-running-order'),panel=pick('next-sidebar-panel'),rail=d.querySelector('.next-sidebar-rail');
   assert.equal(toggle.getAttribute('aria-controls'),'next-running-panel');assert.equal(panel.hidden,false);assert.equal(pick('next-sidebar-toggle'),null);
   assert.deepEqual([...rail.querySelectorAll('button')].map(b=>b.ariaLabel),['Services','Running Order','Add','Songs','Bible','Assets','Messages','Settings']);
   for(const id of ['next-service-switch','next-songs','next-bible','next-open-messages','next-assets'])assert.ok(rail.contains(pick(id))&&pick(id).getAttribute('aria-label'));
   d.querySelector('#next-running-panel [aria-label="Close Running Order"]').click();assert.equal(panel.hidden,true);assert.equal(toggle.getAttribute('aria-expanded'),'false');
   assert.ok(rail.contains(toggle));assert.equal(w.eval('JSON.stringify(live)'),before);
   toggle.click();assert.equal(panel.hidden,false);assert.equal(toggle.getAttribute('aria-expanded'),'true');
 }finally{close();}
});

test('rail opens categorized services, cues existing presentations and leaves Live untouched',async()=>{
 const {w,d,close}=await open();const $=id=>d.getElementById(id);
 try{
  $('go-live').click();const before=w.eval('JSON.stringify(live)');
  w.eval(`mutate(()=>{for(const name of ['Sunday Morning','Wednesday Prayer','Training Night']){
   const s={id:State.uid(),name,entries:[]};AxiomPresentations.ensure(s);project.services.push(s);
  }});`);
  const rail=d.querySelector('.next-resources'),picker=$('next-service-picker'),trigger=$('next-service-switch');
  for(const name of ['Running Order','Services','Songs','Bible','Messages','Assets','Settings','Add'])assert.ok([...d.querySelectorAll('.next-sidebar-rail button')].some(b=>b.ariaLabel===name),name);
  assert.equal(picker.hidden,true);trigger.click();assert.equal(trigger.getAttribute('aria-expanded'),'true');
  assert.deepEqual([...picker.querySelectorAll('.service-category > summary')].map(e=>e.textContent),['Sunday','Midweek','Other services']);
  const sunday=picker.querySelector('[data-service-category=Sunday] .studio-service');
  sunday.querySelector('summary').click();assert.equal(w.eval('service().name'),'Sunday Morning');
  picker.querySelector('[data-service-category=Sunday] .studio-deck').click();
  assert.equal(picker.hidden,true);assert.equal(w.eval('JSON.stringify(live)'),before);
  $('next-assets').click();assert.equal($('next-assets').getAttribute('aria-expanded'),'true');
 }finally{close();}
});

test('Services stays in the sidebar, lists accessible plans together and restores collapsed layout',async()=>{
 const {w,d,close}=await open();const $=id=>d.getElementById(id);
 try{
  $('go-live').click();const before=w.eval('JSON.stringify(live)');
  w.eval(`AxiomProMode.visible=s=>!s.cloud||s.cloud.churchId==='fixture-church';
  mutate(()=>{for(const [name,churchId] of [['Sunday on device',''],['Sunday church plan','fixture-church'],['Sunday private plan','another-church']]){
   const s={id:State.uid(),name,entries:[]};if(churchId)s.cloud={churchId,serviceId:State.uid()};
   AxiomPresentations.ensure(s);project.services.push(s);
  }});`);
  const panel=$('next-sidebar-panel'),picker=$('next-service-picker'),railToggle=$('next-running-order'),services=$('next-service-switch');
  railToggle.click();assert.equal(panel.hidden,true);
  services.click();assert.ok(panel.contains(picker));assert.equal(panel.hidden,false);
  assert.equal(panel.querySelector('.next-current').hidden,true);
  const sunday=picker.querySelector('[data-service-category=Sunday]');
  assert.equal(sunday.querySelector('.service-source-group,.tree-cloud'),null);
  assert.deepEqual([...sunday.querySelectorAll(':scope > .studio-service .service-row-name')].map(el=>el.textContent),['Sunday on device','Sunday church plan']);
  assert.equal(sunday.querySelectorAll(':scope > .studio-service').length,2);
  $('next-services-back').click();assert.equal(panel.hidden,true);
  assert.equal(picker.hidden,true);assert.equal(w.eval('JSON.stringify(live)'),before);
  railToggle.click();assert.equal(panel.hidden,false);assert.equal(panel.querySelector('.next-current').hidden,false);
 }finally{close();}
});

test('Media houses the real library inside the left pane without moving the canvas or routing to Live',async()=>{
 const {w,d,close}=await open();const $=id=>d.getElementById(id);
 try{
  const media=$('next-assets'),library=$('library-view'),sidebar=$('next-sidebar-panel');
  assert.equal(d.querySelector('main #library-view'),null);assert.ok(sidebar.contains(library));
  assert.equal(library.hidden,true);$('go-live').click();const before=w.eval('JSON.stringify(live)');
  d.querySelector('#next-running-panel [aria-label="Close Running Order"]').click();assert.equal(sidebar.hidden,true);
  media.click();assert.equal(media.getAttribute('aria-expanded'),'true');assert.equal(library.hidden,false);assert.equal(sidebar.hidden,false);
  assert.equal(sidebar.querySelector('.next-current').hidden,true);
  $('next-library-backgrounds').click();assert.equal(d.body.dataset.nextLibraryTab,'backgrounds');
  d.querySelector('[aria-label="Apply Dawn background"]').click();
  assert.equal(w.eval('slide().bg'),'#382749');assert.equal(w.eval('JSON.stringify(live)'),before);
  $('next-library-content').click();assert.equal(d.body.dataset.nextLibraryTab,'content');
  assert.ok(library.contains($('library-grid'))&&library.contains($('desk-add-content')));
  $('next-media-close').click();assert.equal(sidebar.hidden,true);assert.equal(library.hidden,true);
  media.click();$('next-service-switch').click();assert.equal(library.hidden,true);assert.equal($('next-service-picker').hidden,false);
  $('next-services-back').click();media.click();w.AxiomNext.mode('present');
  assert.equal(media.disabled,false);assert.equal(library.hidden,false);assert.equal(w.eval('JSON.stringify(live)'),before);
 }finally{close();}
});

test('All Slides is a private view with Go live and Blackout reachable when the panes collapse',async()=>{
 const {w,d,close}=await open();const $=id=>d.getElementById(id);
 try{
  assert.equal(d.querySelector('.app-header #next-prepare,.app-header #next-present'),null);
  assert.equal($('next-assets').ariaLabel,'Assets');
  w.eval(`mutate(()=>{const item={id:State.uid(),title:'A second section',slides:[State.newSlide('New cue')]};project.library.push(item);AxiomPresentations.attach(service(),item.id,State.uid);})`);
  $('go-live').click();const before=w.eval('JSON.stringify(live)');
  $('next-grid-view').click();assert.equal(d.body.dataset.nextView,'grid');assert.ok($('go-live').closest('.inspector'));
  d.querySelector('#next-running-panel [aria-label="Close Running Order"]').click();$('next-close-live').click();
  assert.ok(d.body.classList.contains('next-sidebar-collapsed'));assert.ok(d.body.classList.contains('next-right-collapsed'));
  assert.equal($('next-operator').hidden,true);assert.equal($('next-rail-blackout').hidden,false);
  d.querySelector('.desk-group-slides>button').click();assert.equal(w.eval('slide().text'),'New cue');assert.equal(w.eval('JSON.stringify(live)'),before);
  const collapsedGo=[...d.querySelectorAll('.next-right-rail button')].find(b=>/go live/i.test(b.ariaLabel||b.textContent));
  assert.ok(collapsedGo&&!collapsedGo.hidden);collapsedGo.click();assert.equal(w.eval('live.slide.text'),'New cue');
  $('next-rail-blackout').click();assert.equal(w.eval('live.black'),true);
  $('next-live-tab').click();assert.equal($('next-operator').hidden,false);
  $('next-canvas-view').click();assert.ok($('go-live').closest('.inspector'));
 }finally{close();}
});

test('compact Add group leaves slide actions off the canvas and reachable from a slide',async()=>{
 const {w,d,close}=await open();const $=id=>d.getElementById(id);
 try{
  assert.equal(d.querySelector('main #next-page-actions'),null);assert.equal($('next-page-actions').hidden,true);
  assert.equal(d.querySelector('main .next-add-group'),null);
  $('next-add').click();assert.equal($('next-add-panel').hidden,false);
  for(const id of ['desk-add-text','desk-add-media','next-add-song','desk-add-bible'])assert.ok($('next-add-panel').contains($(id)),id);
  $('next-add').click();
  assert.ok(d.querySelector('.next-grid-density').hidden);$('next-grid-view').click();assert.equal(d.querySelector('.next-grid-density').hidden,false);
  $('go-live').click();const live=w.eval('JSON.stringify(live)');
  const card=d.querySelector('.slide-card');
  card.dispatchEvent(new w.KeyboardEvent('keydown',{key:'F10',shiftKey:true,bubbles:true,cancelable:true}));
  assert.equal($('next-page-actions').hidden,false);assert.equal(d.activeElement,$('next-format-selection'));
  $('next-select').dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
  assert.equal($('next-page-actions').hidden,true);assert.equal(d.activeElement,card);
  card.dispatchEvent(new w.MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:160,clientY:200}));
  assert.equal($('next-page-actions').hidden,false);assert.equal(d.querySelector('.premium-context').hidden,true,'only the workspace slide menu may open');
  const canvas=d.querySelector('.desk-canvas');canvas.dispatchEvent(new w.Event('scroll'));
  assert.equal($('next-page-actions').hidden,false,'a queued same-position scroll must not close the menu');
  canvas.scrollLeft=20;canvas.dispatchEvent(new w.Event('scroll'));assert.equal($('next-page-actions').hidden,true);
  card.dispatchEvent(new w.MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:160,clientY:200}));
  $('next-move-pages').click();
  assert.equal($('next-page-actions').hidden,true);assert.ok($('next-page-move-dialog').open);
  assert.equal(w.eval('JSON.stringify(live)'),live);
 }finally{close();}
});

test('external display opens from the main action without broadcasting and Go live returns while the display is open',async()=>{
 const {w,d,close}=await open();const $=id=>d.getElementById(id);
 try{
  const external=$('open-output'),go=$('go-live'),popup={closed:false,focus(){this.refocused=true;}};
  let openedPath;w.open=(path)=>{openedPath=path;return popup;};
  assert.equal(d.querySelector('.app-header #open-output'),null);
  assert.equal(external.ariaLabel,'Open external display');assert.equal(go.hidden,false);
  assert.ok(external.closest('.inspector'));
  $('next-grid-view').click();assert.ok(external.closest('.inspector'));
  const before=w.eval('JSON.stringify(live)');
  external.click();assert.equal(openedPath,'output.html');assert.equal(go.hidden,false);
  assert.equal(w.eval('JSON.stringify(live)'),before);
  assert.equal(external.hidden,true);assert.equal($('next-external-status').hidden,false);
  $('next-external-status').click();assert.equal(popup.refocused,true);go.click();assert.notEqual(w.eval('JSON.stringify(live)'),before);
  popup.closed=true;w.dispatchEvent(new w.Event('focus'));assert.equal(go.hidden,false);assert.equal(external.hidden,false);assert.equal($('next-external-status').hidden,true);assert.equal(external.ariaLabel,'Open external display');
 }finally{close();}
});

test('Slides per row controls exact grid columns from one to seven and restores the preferred count',async()=>{
 const {w,d,close}=await open();const $=id=>d.getElementById(id);
 try{
  $('next-grid-view').click();const control=$('next-slides-per-row'),canvas=d.querySelector('.desk-canvas');
  assert.equal(control.ariaLabel,'Slides per row');assert.equal(control.max,'5');assert.equal(control.value,'4');
  control.value='1';control.dispatchEvent(new w.Event('input'));assert.equal(canvas.style.getPropertyValue('--next-grid-columns'),'1');
  d.querySelector('#next-running-panel [aria-label="Close Running Order"]').click();assert.equal(control.max,'6');$('next-close-live').click();assert.equal(control.max,'7');
  control.value='7';control.dispatchEvent(new w.Event('input'));assert.equal(canvas.style.getPropertyValue('--next-grid-columns'),'7');
  $('next-live-tab').click();assert.equal(control.value,'6');$('next-close-live').click();assert.equal(control.value,'7');
 }finally{close();}
});

test('double-click and F2 edit each selected slide privately, including when the right pane was collapsed',async()=>{
 const {w,d,close}=await open();const $=id=>d.getElementById(id);
 try{
  w.eval(`mutate(()=>{const content={id:State.uid(),title:'Songs',slides:[State.newSlide('Opening song')]};project.library.push(content);AxiomPresentations.attach(service(),content.id,State.uid);})`);
  $('go-live').click();const before=w.eval('JSON.stringify(live)');
  $('next-grid-view').click();$('next-close-live').click();assert.equal($('next-operator').hidden,true);
  d.querySelector('.desk-group-slides>button').dispatchEvent(new w.MouseEvent('dblclick',{bubbles:true,cancelable:true}));
  assert.equal($('next-operator').hidden,false);assert.equal(d.activeElement,$('next-slide-text'));
  assert.equal($('next-slide-text').value,'Opening song');assert.notEqual($('editor').open,true);
  $('next-slide-text').value='Updated song';$('next-slide-text').dispatchEvent(new w.Event('input'));
  $('next-slide-font').value='Georgia';$('next-slide-font').dispatchEvent(new w.Event('change'));
  assert.equal(w.eval('slide().fontFamily'),'Georgia');assert.equal(w.eval('slide().typographyScale'),'concept');
  assert.equal($('preview').dataset.typography,'concept');w.eval('State.validate(structuredClone(project))');
  $('next-direct-route').click();
  const first=d.querySelector('.desk-group:first-child .desk-group-slides>button');
  first.dispatchEvent(new w.KeyboardEvent('keydown',{key:'F2',bubbles:true,cancelable:true}));
  assert.equal(d.activeElement,$('next-slide-text'));assert.notEqual($('next-slide-text').value,'Updated song');
  assert.equal(w.eval('JSON.stringify(live)'),before);
  assert.equal(w.eval("project.library.find(i=>i.title==='Songs').slides[0].text"),'Updated song');
  assert.equal(w.eval("project.library.find(i=>i.title==='Songs').slides[0].fontFamily"),'Georgia');
 }finally{close();}
});

test('sidebar Add Song places prepared lyrics on the current presentation without going Live',async()=>{
 const {w,d,close}=await open();const $=id=>d.getElementById(id);
 try{
  $('go-live').click();const onAir=w.eval('JSON.stringify(live)'),oldDeck=w.eval('service().activeDeckId');
  w.eval(`mutate(()=>{const s=service(),deck={name:'Evening worship',id:State.uid()};s.decks.push(deck);s.activeDeckId=deck.id;});`);
  const destination=w.eval('service().activeDeckId'),before=w.eval('project.library.length');
  $('next-add').click();$('next-add-song').click();
  const shelf=$('next-add-panel'),form=shelf.querySelector('form'),title=form.querySelector('input'),lyrics=form.querySelector('textarea'),submit=form.querySelector('button[type=submit]');
  assert.ok(!form.closest('[hidden]'));assert.equal(d.activeElement,title);
  title.value='Draft';form.querySelector('button[type=button]').click();assert.equal(w.eval('project.library.length'),before);
  $('next-add-song').click();assert.equal(title.value,'');
  title.value='Test song';lyrics.value='One\nTwo\nThree\nFour\nFive\n\nChorus';
  lyrics.dispatchEvent(new w.Event('input',{bubbles:true}));assert.equal(form.querySelector('[role=status]').textContent,'2 slides');form.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));
  await new Promise(r=>setTimeout(r,15));assert.equal(w.eval('project.library.length'),before+1);
  assert.equal(w.eval('item().title'),'Test song');assert.equal(w.eval('slide().text'),'One\nTwo\nThree\nFour\nFive');
  assert.equal(w.eval('slide().textLayout'),'lyrics');
  assert.equal(w.eval('item().slides[1].text'),'Chorus');
  assert.equal(w.eval('service().entries.find(e=>e.id===selectedEntry).deckId'),destination);assert.notEqual(destination,oldDeck);
  assert.equal(w.eval('JSON.stringify(live)'),onAir);
  $('next-undo').click();assert.equal(w.eval('project.library.length'),before);assert.equal(w.eval('JSON.stringify(live)'),onAir);
 }finally{close();}
});

test('video timeline cues the selected preview privately and hands the start to Go live',async()=>{
 const {w,d,close}=await open(),$=id=>d.getElementById(id);
 try{
  Object.defineProperties(w.HTMLMediaElement.prototype,{duration:{get:()=>12,configurable:true},readyState:{get:()=>2,configurable:true}});
  $('go-live').click();const before=w.eval('JSON.stringify(live)');
  w.eval("mutate(()=>{const media={id:State.uid(),title:'Test video',slides:[{...State.newSlide(''),kind:'video',src:'data:video/webm;base64,AA=='}]};project.library.push(media);selectedEntry=AxiomPresentations.attach(service(),media.id,State.uid).id;page=0;});");
  const preview=$('preview').querySelector('video'),seek=d.querySelector('.preview-video-transport input');
  assert.equal(seek.disabled,false);
  seek.value='3.25';seek.dispatchEvent(new w.Event('input',{bubbles:true}));assert.equal(preview.currentTime,3.25);
  assert.equal(w.eval('JSON.stringify(live)'),before);
  preview.currentTime=6.4;preview.dispatchEvent(new w.Event('timeupdate'));
  assert.equal(Number(seek.value),6.4);
  assert.equal(d.querySelector('[data-preview-elapsed]').textContent,'0:06');
  assert.equal(d.querySelector('[data-preview-remaining]').textContent,'−0:06');
  assert.equal(d.querySelector('.preview-cue-time').textContent,'Go live from 0:03');
  assert.equal(w.eval('JSON.stringify(live)'),before);
  w.eval('drawEditor()');assert.equal($('preview').querySelector('video'),preview);assert.equal(preview.currentTime,6.4);
  $('go-live').click();assert.equal(w.eval('live.videoStart'),3.25);assert.equal($('live-preview').querySelector('video').currentTime,3.25);
  const program=d.querySelector('.program-video-transport'),liveVideo=$('live-preview').querySelector('video');
  assert.equal(program.hidden,false);
  assert.equal(program.querySelector('input'),null,'Program is read-only, not a seek control');
  liveVideo.currentTime=7.2;liveVideo.dispatchEvent(new w.Event('timeupdate'));
  assert.equal(program.querySelector('progress').value,7.2);
  assert.equal(program.querySelector('[data-program-elapsed]').textContent,'0:07');
  assert.equal(program.querySelector('[data-program-remaining]').textContent,'−0:05');
  assert.equal(Number(seek.value),6.4,'Program timing is independent of Preview');
  const videoEntry=w.eval("selectedEntry");
  w.eval("selectedEntry=AxiomPresentations.entries(service())[0].id;page=0;drawEditor();");
  assert.equal(seek.parentNode.hidden,true);
  w.eval("selectedEntry="+JSON.stringify(videoEntry)+";drawEditor();");assert.equal(seek.value,'0');
  assert.equal(w.eval('live.videoStart'),3.25);
 }finally{close();}
});


test('canvas properties and Assets share the same independent cross-section selection',async()=>{
 const {w,d,close}=await open();const $=id=>d.getElementById(id);
 const click=(el,options={})=>el.dispatchEvent(new w.MouseEvent('click',{bubbles:true,cancelable:true,...options}));
 const thumb=(entry,index=0)=>d.querySelectorAll('.desk-group[data-entry-id="'+entry+'"] :is(.slide-card,.desk-group-slides>button)')[index];
 try {
  w.eval(`mutate(()=>{
   const content=item();content.slides[0].fontFamily='Georgia';content.slides[0].font=34;content.slides[0].text='First';
   content.slides.push({...State.newTextSlide('Unselected'),font:20});
   const second={id:State.uid(),title:'Second',slides:[{...State.newTextSlide('Second'),font:52}]};
   project.library.push(second);AxiomPresentations.attach(service(),second.id,State.uid);
   project.playlists=[{id:State.uid(),name:'Saved content',itemIds:[content.id]}];
   const backup={id:State.uid(),name:'Another service',entries:[]};AxiomPresentations.ensure(backup);AxiomPresentations.attach(backup,content.id,State.uid);project.services.push(backup);
   project.backgrounds=[{id:State.uid(),name:'Test photo',src:'data:image/png;base64,iVBORw0KGgo='}];
  });go();`);
  const [first,second]=JSON.parse(w.eval('JSON.stringify(AxiomPresentations.entries(service()).map(e=>e.id))'));
  const onAir=w.eval('JSON.stringify(live)'),state=()=>JSON.parse(w.eval(`JSON.stringify(AxiomNext.refs().map(r=>[r.slide.text,r.slide.fontFamily,r.slide.font,r.slide.bg,r.slide.bgImage||null]))`));
  $('next-grid-view').click();click(thumb(first));click(thumb(second),{ctrlKey:true});
  assert.equal(w.AxiomNext.picked.size,2);
  thumb(first).dispatchEvent(new w.MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
  $('next-format-selection').click();
  assert.equal($('next-slide-context').textContent,'2 slides selected');
  assert.equal($('next-slide-text').parentElement.hidden,true);
  assert.equal($('next-slide-font').value,'');
  $('next-slide-font').value='Manrope';$('next-slide-font').dispatchEvent(new w.Event('change',{bubbles:true}));
  assert.deepEqual(state().map(s=>s.slice(0,3)),[['First','Manrope',34],['Unselected','Inter',20],['Second','Manrope',52]]);
  const size=$('next-slide-size');size.value='60';size.dispatchEvent(new w.Event('input',{bubbles:true}));size.dispatchEvent(new w.Event('change',{bubbles:true}));
  assert.deepEqual(state().map(s=>s[2]),[60,20,60]);
  $('next-assets').click();$('next-library-backgrounds').click();
  assert.equal($('next-asset-target').hidden,true);
  d.querySelector('[aria-label="Apply After hours background"]').click();
  assert.deepEqual(state().map(s=>s.slice(1,4)),[['Manrope',60,'#192334'],['Inter',20,'#382749'],['Manrope',60,'#192334']]);
  d.querySelector('[aria-label="Apply Test photo photo background"]').click();
  assert.deepEqual(state().map(s=>s[4]),['data:image/png;base64,iVBORw0KGgo=',null,'data:image/png;base64,iVBORw0KGgo=']);
  $('next-library-props').click();
  d.querySelector('[aria-label="Apply Warm paper prop"]').click();
  assert.deepEqual(state().map(s=>s.slice(1)),[['Georgia',36,'#e9dfce',null],['Inter',20,'#382749',null],['Georgia',36,'#e9dfce',null]]);
  assert.deepEqual(JSON.parse(w.eval('JSON.stringify(project.library.find(i=>i.id===project.playlists[0].itemIds[0]).slides.map(s=>[s.fontFamily,s.font]))')),[['Georgia',34],['Inter',20]]);
  assert.equal(w.eval("project.library.find(i=>i.id===project.services.find(s=>s.name==='Another service').entries[0].itemId).slides[0].font"),34);
  assert.equal(w.eval('JSON.stringify(live)'),onAir);
  $('next-undo').click();
  assert.deepEqual(state().map(s=>s[4]),['data:image/png;base64,iVBORw0KGgo=',null,'data:image/png;base64,iVBORw0KGgo=']);
  assert.equal(w.eval('JSON.stringify(live)'),onAir);
  const palette=['Wine velvet','Deep cobalt','Soft sage','Burnished copper'];
  for(const name of palette){
   assert.ok($('next-template-library').querySelector('[aria-label="Apply '+name+' background"]'),name);
   assert.ok($('next-prop-library').querySelector('[aria-label="Apply '+name+' prop"]'),name);
  }
  $('next-library-backgrounds').click();
  $('next-template-library').querySelector('[aria-label="Apply Deep cobalt background"]').click();
  assert.deepEqual(state().map(s=>s.slice(1)),[['Manrope',60,'#123358',null],['Inter',20,'#382749',null],['Manrope',60,'#123358',null]]);
  $('next-library-props').click();
  $('next-prop-library').querySelector('[aria-label="Apply Soft sage prop"]').click();
  assert.deepEqual(state().map(s=>s.slice(1)),[['Manrope',41,'#dee9de',null],['Inter',20,'#382749',null],['Manrope',41,'#dee9de',null]]);
  assert.equal(w.eval('slide().fg'),'#213831');
  $('next-prop-library').querySelector('[aria-label="Apply Quiet current prop"]').click();
  assert.deepEqual(JSON.parse(w.eval('JSON.stringify(AxiomNext.refs().map(r=>r.slide.motion))')),['ocean',null,'ocean']);
  assert.equal(w.eval('JSON.stringify(live)'),onAir);
  const decoration=()=>JSON.parse(w.eval('JSON.stringify(AxiomNext.refs().map(r=>[r.slide.design??null,r.slide.font,r.slide.motion??null]))'));
  $('next-library-backgrounds').click();
  for(const [name,design] of [['Evergreen candlelight','christmas-evergreen'],['Midnight star','christmas-star'],['Cranberry glow','christmas-cranberry']]){
   const card=$('next-template-library').querySelector('[aria-label="Apply '+name+' background"]');
   assert.equal(card.querySelector('.stage').dataset.design,design);
   card.click();
   assert.deepEqual(decoration(),[[design,47,null],['dawn',20,null],[design,47,null]]);
  }
  $('next-library-props').click();
  for(const [name,design,font] of [['Foyer arch','title-foyer',62],['Double frame','title-frame',54],['Golden divider','title-divider',58]]){
   const card=$('next-prop-library').querySelector('[aria-label="Apply '+name+' prop"]');
   assert.equal(card.querySelector('.stage').dataset.design,design);
   assert.equal(card.querySelector('.slide-text').textContent,'Worship');
   card.click();
   assert.deepEqual(decoration(),[[design,font,null],['dawn',20,null],[design,font,null]]);
  }
  assert.equal($('preview').dataset.design,'title-divider');
  assert.equal(w.eval('JSON.stringify(live)'),onAir);
  w.eval('State.validate(structuredClone(project))');
 }finally{close();}
});

test('Songs composes in place and leaves saved playlist links and the output untouched',async()=>{
 const {w,d,close}=await open();const $=id=>d.getElementById(id);
 try{
  $('go-live').click();const program=w.eval('JSON.stringify(live)'),lists=w.eval('JSON.stringify(project.playlists)');
  $('next-songs').click();const shelf=$('next-songs-dialog');assert.ok(!shelf.textContent.includes('Manage playlists'));
  $('next-new-song').click();const form=shelf.querySelector('form');assert.ok(form&&!form.closest('[hidden]'));
  assert.equal(shelf.querySelector('h2').textContent,'New song');assert.equal(d.querySelector('dialog[open]'),null);
  const lyrics=form.querySelector('textarea');form.querySelector('input').value='Sunday song';lyrics.value='First verse\n\nChorus';
  lyrics.dispatchEvent(new w.Event('input',{bubbles:true}));assert.equal(form.querySelector('small').textContent,'2 slides');
  await form.onsubmit({preventDefault(){}});assert.equal(shelf.querySelector('h2').textContent,'Songs');
  assert.equal(w.eval('item().title'),'Sunday song');assert.equal(w.eval('item().slides.length'),2);
  assert.equal(w.eval('JSON.stringify(project.playlists)'),lists);assert.equal(w.eval('JSON.stringify(live)'),program);
  assert.ok(shelf.querySelector('[aria-label="Add Sunday song to the presentation"]'));
 }finally{close();}
});

test('Bible drawer has compact search and authorized verse results without promotional copy',async()=>{
 const {w,d,close}=await open();const $=id=>d.getElementById(id);
 try{
  w.AxiomBibles.search=async version=>({translation:version,canPresent:true,copyright:'Licensed attribution',verses:[{book:'John',chapter:3,verse:16,text:'Test Scripture'}]});
  $('next-bible').click();const shelf=$('next-bible-panel'),row=shelf.querySelector('.sidebar-bible-toolbar');
  assert.ok(row.contains($('bible-query'))&&row.contains($('bible-version'))&&row.contains($('search-bible')));
  assert.equal($('bible-hint').textContent,'');assert.ok(!shelf.textContent.includes('Shortcuts'));assert.ok($('add-bible').hidden);
  $('bible-version').value='WEB';$('bible-query').value='John 3:16';$('search-bible').click();
  await new Promise(r=>setTimeout(r,20));assert.ok(!$('add-bible').hidden);
  assert.equal($('bible-attribution').textContent,'Licensed attribution');
  assert.match($('bible-results').textContent,/John 3:16.*Test Scripture/);
  assert.equal(w.eval('live.slide'),null);$('add-bible').click();await new Promise(r=>setTimeout(r,20));assert.equal(w.eval('slide().text'),'Test Scripture');
  assert.equal(w.eval('live.slide'),null);
 }finally{close();}
});

test('workspace route and audience state are visible, preview stays private, and blackout restores the previous slide',async()=>{
 const {w,d,close}=await open();const $=id=>d.getElementById(id);
 try{
  w.eval("mutate(()=>{const content={id:State.uid(),title:'Test cue',slides:[State.newSlide('Preview test')]};project.library.push(content);AxiomPresentations.attach(service(),content.id,State.uid);});");
  $('next-grid-view').click();
  const route=d.querySelector('.next-direct-indicator'),panel=$('premium-program-panel');
  assert.equal(route.hidden,false);assert.equal(route.textContent,'Preview first');
  assert.equal(panel.querySelector('h2').hidden,false);assert.equal(panel.querySelector('h2').textContent,'Live output');
  assert.equal(panel.dataset.liveState,'blackout');
  const before=w.eval('JSON.stringify(live)');
  d.querySelector('.desk-group-slides>button').click();assert.equal(w.eval('JSON.stringify(live)'),before);
  $('go-live').click();assert.equal(panel.dataset.liveState,'on-air');
  const content=w.eval('JSON.stringify(live.slide)');
  $('blackout').click();assert.equal(panel.dataset.liveState,'blackout');assert.equal($('blackout').getAttribute('aria-pressed'),'true');
  $('blackout').click();assert.equal(panel.dataset.liveState,'on-air');assert.equal(w.eval('JSON.stringify(live.slide)'),content);
  $('next-design-tab').click();$('next-direct-route').click();assert.equal(route.dataset.route,'direct');assert.match(route.textContent,/click sends live/);
  $('next-preview-route').click();assert.equal(route.dataset.route,'preview');
 }finally{close();}
});
