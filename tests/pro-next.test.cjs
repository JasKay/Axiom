'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),{JSDOM,VirtualConsole}=require('jsdom'),{IDBFactory,IDBKeyRange}=require('fake-indexeddb');
async function open(){const vc=new VirtualConsole(),errors=[];vc.on('jsdomError',e=>errors.push(e.message));const dom=await JSDOM.fromFile(path.resolve(__dirname,'../web/studio.html'),{runScripts:'dangerously',resources:'usable',pretendToBeVisual:true,virtualConsole:vc,beforeParse(w){w.structuredClone=structuredClone;w.indexedDB=new IDBFactory();w.IDBKeyRange=IDBKeyRange;w.BroadcastChannel=class{postMessage(){}};w.HTMLMediaElement.prototype.pause=function(){};w.HTMLMediaElement.prototype.play=async()=>{};w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'));};w.confirm=()=>true;w.prompt=()=> 'Test';}});const w=dom.window;for(let i=0;i<150&&!w.AxiomNext;i++)await new Promise(r=>setTimeout(r,20));assert.ok(w.AxiomNext,'Production workspace did not initialise: '+errors.join(';'));return {w,d:w.document,errors,close:()=>w.close()};}
test('production Prepare/Present relocation preserves actual Live and saves layout preferences',async()=>{const {w,d,close}=await open();try{assert.equal(d.querySelector('.preview-monitor').parentElement.id,'next-edit-canvas');const before=w.eval('JSON.stringify(live)');w.AxiomNext.mode('present');assert.ok(d.querySelector('.premium-monitor-slot>.preview-monitor'));assert.equal(w.eval('JSON.stringify(live)'),before);d.querySelector('#next-sidebar-toggle').click();assert.ok(d.body.classList.contains('next-sidebar-collapsed'));d.querySelector('#next-slides-per-row').value='4';d.querySelector('#next-slides-per-row').dispatchEvent(new w.Event('input'));assert.equal(d.querySelector('.desk-canvas').style.getPropertyValue('--next-grid-columns'),'4');assert.equal(d.body.dataset.nextMode,'present');}finally{close();}});
test('native-engine batch deletion across sections can be undone without changing the Live snapshot',async()=>{const {w,d,close}=await open();try{w.eval("mutate(()=>{const content={id:State.uid(),title:'Second section',slides:[State.newSlide('Second')]};project.library.push(content);AxiomPresentations.attach(service(),content.id,State.uid);});go();");const before=w.eval('JSON.stringify(live)'),original=w.eval('service().entries.length');d.querySelector('#next-select').click();d.querySelector('.desk-group-slides>button').dispatchEvent(new w.MouseEvent('click',{bubbles:true}));assert.equal(w.AxiomNext.picked.size,2);d.querySelector('#next-delete').click();assert.equal(w.eval('service().entries.length'),original-2);assert.equal(w.eval('JSON.stringify(live)'),before);d.querySelector('#next-undo').click();assert.equal(w.eval('service().entries.length'),original);assert.equal(w.eval('JSON.stringify(live)'),before);}finally{close();}});
test('real motion metadata validates, persists and renders without a watermark',async()=>{const State=require('../web/state.js'),p=State.create();p.library[0].slides[0].motion='ribbons';assert.equal(State.validate(structuredClone(p)).library[0].slides[0].motion,'ribbons');p.library[0].slides[0].motion='untrusted';assert.throws(()=>State.validate(p),/motion/);const {w,d,close}=await open();try{w.eval("mutate(()=>{slide().motion='ribbons';});");assert.equal(d.querySelector('#preview').dataset.motion,'ribbons');d.querySelector('#go-live').click();assert.equal(d.querySelector('#live-preview').dataset.motion,'ribbons');assert.equal(d.querySelector('.slide-watermark'),null);}finally{close();}});
test('quick Scripture uses actual edition data and records displayed text in the active service',async()=>{const {w,d,close}=await open();try{w.AxiomBibles.search=async version=>({translation:version,canPresent:true,verses:[{book:'John',chapter:3,verse:16,text:'Exact source fixture'}]});w.AxiomNext.openQuick();d.querySelector('#next-quick-query').value='joh 3 16';d.querySelector('#next-quick-query').dispatchEvent(new w.KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));await new Promise(r=>setTimeout(r,20));assert.equal(w.eval('live.slide'),null);assert.equal(w.eval('slide().text'),'Exact source fixture');d.querySelector('#go-live').click();assert.equal(w.eval('service().shownScriptures[0].slide.text'),'Exact source fixture');assert.match(w.eval('service().shownScriptures[0].translation'),/KJV|WEB/);}finally{close();}});

test('right rail shows one operator panel without taking the live monitor away',async()=>{
 const {w,d,close}=await open();const $=id=>d.getElementById(id);
 try{
  $('go-live').click();const before=w.eval('JSON.stringify(live)');
  const rail=d.querySelector('.next-right-rail'),panels=d.querySelector('.next-right-panels');
  assert.deepEqual([...rail.querySelectorAll('button[aria-controls]:not(#next-right-toggle)')].map(b=>b.ariaLabel),['Slide','Notes','Timer','Production']);
  assert.equal($('next-slide-inspector').hidden,false);
  $('next-timer').click();assert.equal($('premium-timer-panel').hidden,false);assert.equal($('next-slide-inspector').hidden,true);
  assert.equal($('next-timer').getAttribute('aria-expanded'),'true');
  $('next-production-tab').click();assert.ok(panels.contains($('next-production-record')));
  assert.equal($('next-production-panel').hidden,false);assert.equal($('premium-timer-panel').hidden,true);
  $('next-notes-tab').click();assert.equal($('next-production-panel').hidden,true);
  w.AxiomNext.mode('present');assert.equal($('next-slide-notes').readOnly,true);assert.equal($('next-design-tab').disabled,true);
  $('next-direct-route').click();assert.equal($('premium-program-panel').parentElement.className,'next-operator-monitors');
  assert.equal($('premium-program-panel').hidden,false);assert.equal(w.eval('JSON.stringify(live)'),before);
  $('next-bible').click();assert.ok($('bible-dialog').open);assert.equal($('next-scripture-history').closest('dialog'),$('bible-dialog'));
  $('next-scripture-history').click();assert.equal($('bible-dialog').open,false);assert.equal($('next-quick-dialog').open,true);
 }finally{close();}
});

test('section actions remain reachable in Prepare and Present and use the real move dialog',async()=>{const {w,d,close}=await open();try{for(const mode of ['prepare','present']){w.AxiomNext.mode(mode);d.querySelector('.next-section-actions').open=true;assert.ok(d.querySelector('.next-section-menu>#move-item'));d.getElementById('move-item').click();assert.ok(d.getElementById('move-content-dialog').open);d.getElementById('move-content-dialog').close();assert.equal(d.querySelector('.next-section-actions').open,false);}}finally{close();}});

test('approved inspector edits the real saved slide and notes privately, with Undo and explicit Go live',async()=>{const {w,d,close}=await open();try{d.getElementById('go-live').click();const onAir=w.eval('JSON.stringify(live)');const input=d.getElementById('next-slide-text');input.value='Prepared in the real inspector';input.dispatchEvent(new w.Event('input'));assert.equal(w.eval('slide().text'),input.value);assert.equal(w.eval('JSON.stringify(live)'),onAir);d.getElementById('next-notes-tab').click();const notes=d.getElementById('next-slide-notes');notes.value='Pause before this cue';notes.dispatchEvent(new w.Event('input'));assert.equal(w.eval('slide().notes'),notes.value);w.eval('State.validate(structuredClone(project))');d.getElementById('next-undo').click();assert.notEqual(w.eval('slide().notes'),'Pause before this cue');assert.equal(w.eval('JSON.stringify(live)'),onAir);d.getElementById('go-live').click();assert.equal(w.eval('live.slide.text'),'Prepared in the real inspector');}finally{close();}});
test('Canvas, All slides, templates and sequence navigation use one production selection without broadcasting',async()=>{const {w,d,close}=await open();try{w.eval("mutate(()=>{const content={id:State.uid(),title:'Second section',slides:[State.newSlide('Second section cue')]};project.library.push(content);AxiomPresentations.attach(service(),content.id,State.uid);});go();");const onAir=w.eval('JSON.stringify(live)');d.getElementById('next-grid-view').click();assert.equal(d.body.dataset.nextView,'grid');assert.ok(d.querySelector('.premium-monitor-slot>.preview-monitor'));d.getElementById('next-canvas-view').click();assert.equal(d.body.dataset.nextView,'canvas');d.querySelector('.next-preview-steps button:last-child').click();assert.equal(w.eval('slide().text'),'Second section cue');d.querySelector('[aria-label="Dawn background"]').click();assert.equal(w.eval('slide().design'),'dawn');assert.equal(w.eval('slide().fontFamily'),'Sora');assert.equal(w.eval('JSON.stringify(live)'),onAir);assert.equal(d.getElementById('next-service-switch').getAttribute('aria-label'),'Services');w.eval("setView('library')");assert.equal(d.getElementById('next-assets').getAttribute('aria-expanded'),'true');assert.equal(d.body.dataset.nextLibraryTab,'content');}finally{close();}});

test('saved-song context actions stay inside the active library dialog and add real service content',async()=>{const {w,d,close}=await open();try{w.eval("mutate(()=>{const content={id:State.uid(),title:'Saved song',contentType:'lyrics',slides:[State.newSlide('Saved chorus')]};project.library.push(content);project.playlists=[{id:State.uid(),name:'Songs',itemIds:[content.id]}];});");d.getElementById('next-songs').click();const before=w.eval('service().entries.length');d.querySelector('.premium-playlist-item').dispatchEvent(new w.MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:100,clientY:100}));assert.equal(d.querySelector('.premium-context').closest('dialog').id,'next-songs-dialog');const add=[...d.querySelectorAll('.premium-context [role=menuitem]')].find(b=>b.textContent==='Add to slides');assert.ok(add);add.click();assert.equal(w.eval('service().entries.length'),before+1);d.getElementById('next-songs-close').click();assert.equal(d.querySelector('.premium-context').parentElement,d.body);}finally{close();}});

test('focus opens a private full canvas and restores the previous workspace mode without changing output',async()=>{const {w,d,close}=await open();try{d.getElementById('go-live').click();const onAir=w.eval('JSON.stringify(live)');w.AxiomNext.mode('present');d.getElementById('next-focus').click();assert.equal(d.body.dataset.nextMode,'prepare');assert.equal(d.body.dataset.nextView,'canvas');assert.ok(d.body.classList.contains('next-focused'));d.getElementById('next-focus').click();assert.equal(d.body.dataset.nextMode,'present');assert.equal(w.eval('JSON.stringify(live)'),onAir);}finally{close();}});


test('secondary actions stay in Settings and team messages have their own panel',async()=>{
 const {w,d,close}=await open();const $=id=>d.getElementById(id);
 try{
  assert.equal(d.querySelector('.app-header .desk-ai,.app-header .desk-theme-toggle,.app-header #next-focus,.sidebar #team-view'),null);
  assert.equal(d.querySelector('.app-header :is(.desk-gear,#next-service-switch)'),null);
  assert.ok(d.querySelector('.next-sidebar-rail .desk-gear'));
  d.querySelector('.desk-gear').click();assert.ok($('desk-settings').open);
  assert.equal($('next-focus').closest('dialog'),$('desk-settings'));
  assert.equal(d.querySelector('.desk-ai-settings summary').textContent,'Live Bible Find');
  const theme=$('desk-theme');theme.value='light';theme.dispatchEvent(new w.Event('change'));assert.equal(d.body.dataset.deskTheme,'light');
  $('desk-settings').close();$('next-open-messages').click();assert.ok($('next-messages').open);assert.ok(!$('desk-settings').open);
  assert.equal($('team-view').closest('dialog'),$('next-messages'));
  $('next-close-messages').click();assert.ok(!$('next-messages').open);
  assert.equal($('sermon-start').getAttribute('aria-pressed'),'false');
 }finally{close();}
});


test('sidebar collapses its panel without removing named library shortcuts or changing Live',async()=>{
 const {w,d,close}=await open();const pick=id=>d.getElementById(id);
 try{
   pick('go-live').click();const before=w.eval('JSON.stringify(live)');
   const toggle=pick('next-sidebar-toggle'),panel=pick('next-sidebar-panel'),rail=d.querySelector('.next-sidebar-rail');
   assert.equal(toggle.getAttribute('aria-controls'),panel.id);assert.equal(panel.hidden,false);
   for(const id of ['next-service-switch','next-songs','next-bible','next-open-messages','next-assets'])assert.ok(rail.contains(pick(id))&&pick(id).getAttribute('aria-label'));
   toggle.click();assert.equal(panel.hidden,true);assert.equal(toggle.getAttribute('aria-expanded'),'false');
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
  assert.deepEqual([...rail.children].map(b=>b.ariaLabel),['Services','Songs','Bible','Messages','Assets','Settings']);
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
  const panel=$('next-sidebar-panel'),picker=$('next-service-picker'),railToggle=$('next-sidebar-toggle'),services=$('next-service-switch');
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
  assert.equal(d.querySelector('main #library-view'),null);assert.equal(library.parentElement,sidebar);
  assert.equal(library.hidden,true);$('go-live').click();const before=w.eval('JSON.stringify(live)');
  $('next-sidebar-toggle').click();assert.equal(sidebar.hidden,true);
  media.click();assert.equal(media.getAttribute('aria-expanded'),'true');assert.equal(library.hidden,false);assert.equal(sidebar.hidden,false);
  assert.equal(sidebar.querySelector('.next-current').hidden,true);
  $('next-library-backgrounds').click();assert.equal(d.body.dataset.nextLibraryTab,'backgrounds');
  d.querySelector('[aria-label="Apply Dawn background"]').click();
  assert.equal(w.eval('slide().design'),'dawn');assert.equal(w.eval('JSON.stringify(live)'),before);
  $('next-library-content').click();assert.equal(d.body.dataset.nextLibraryTab,'content');
  assert.ok(library.contains($('library-grid'))&&library.contains($('desk-add-content')));
  $('next-media-close').click();assert.equal(sidebar.hidden,true);assert.equal(library.hidden,true);
  media.click();$('next-service-switch').click();assert.equal(library.hidden,true);assert.equal($('next-service-picker').hidden,false);
  $('next-services-back').click();media.click();w.AxiomNext.mode('present');
  assert.equal(media.disabled,true);assert.equal(library.hidden,true);assert.equal(w.eval('JSON.stringify(live)'),before);
 }finally{close();}
});

test('All Slides is a private view with Go live and Blackout reachable when the panes collapse',async()=>{
 const {w,d,close}=await open();const $=id=>d.getElementById(id);
 try{
  assert.equal(d.querySelector('.app-header #next-prepare,.app-header #next-present'),null);
  assert.equal($('next-assets').ariaLabel,'Assets');
  w.eval(`mutate(()=>{const item={id:State.uid(),title:'A second section',slides:[State.newSlide('New cue')]};project.library.push(item);AxiomPresentations.attach(service(),item.id,State.uid);})`);
  $('go-live').click();const before=w.eval('JSON.stringify(live)');
  $('next-grid-view').click();assert.equal(d.body.dataset.nextView,'grid');assert.ok($('go-live').closest('.next-grid-go'));
  $('next-sidebar-toggle').click();$('next-right-toggle').click();
  assert.ok(d.body.classList.contains('next-sidebar-collapsed'));assert.ok(d.body.classList.contains('next-right-collapsed'));
  assert.equal($('next-operator').hidden,true);assert.equal($('next-rail-blackout').hidden,false);
  d.querySelector('.desk-group-slides>button').click();assert.equal(w.eval('slide().text'),'New cue');assert.equal(w.eval('JSON.stringify(live)'),before);
  $('go-live').click();assert.equal(w.eval('live.slide.text'),'New cue');
  $('next-rail-blackout').click();assert.equal(w.eval('live.black'),true);
  $('next-right-toggle').click();assert.equal($('next-operator').hidden,false);
  $('next-canvas-view').click();assert.ok($('go-live').closest('.next-preview-caption,.next-canvas-go'));
 }finally{close();}
});

test('compact Add group leaves slide actions off the canvas and reachable from a slide',async()=>{
 const {w,d,close}=await open();const $=id=>d.getElementById(id);
 try{
  assert.equal(d.querySelector('main #next-page-actions'),null);assert.equal($('next-page-actions').hidden,true);
  assert.deepEqual([...d.querySelectorAll('.next-add-group button')].map(b=>b.textContent),['Text','Media','Song','Scripture']);
  assert.ok(d.querySelector('.next-grid-density').hidden);$('next-grid-view').click();assert.equal(d.querySelector('.next-grid-density').hidden,false);
  $('go-live').click();const live=w.eval('JSON.stringify(live)');
  const card=d.querySelector('.slide-card');
  card.dispatchEvent(new w.KeyboardEvent('keydown',{key:'F10',shiftKey:true,bubbles:true,cancelable:true}));
  assert.equal($('next-page-actions').hidden,false);assert.equal(d.activeElement,$('next-select'));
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
  assert.equal(external.ariaLabel,'Open external display');assert.equal(go.hidden,true);
  assert.equal(external.closest('.next-canvas-go')!==null,true);
  $('next-grid-view').click();assert.ok(external.closest('.next-grid-go'));
  const before=w.eval('JSON.stringify(live)');
  external.click();assert.equal(openedPath,'output.html');assert.equal(go.hidden,false);
  assert.equal(w.eval('JSON.stringify(live)'),before);
  assert.equal(external.hidden,true);assert.equal($('next-external-status').hidden,false);
  $('next-external-status').click();assert.equal(popup.refocused,true);go.click();assert.notEqual(w.eval('JSON.stringify(live)'),before);
  popup.closed=true;w.dispatchEvent(new w.Event('focus'));assert.equal(go.hidden,true);assert.equal(external.hidden,false);assert.equal($('next-external-status').hidden,true);assert.equal(external.ariaLabel,'Open external display');
 }finally{close();}
});

test('Slides per row controls exact grid columns from one to seven and restores the preferred count',async()=>{
 const {w,d,close}=await open();const $=id=>d.getElementById(id);
 try{
  $('next-grid-view').click();const control=$('next-slides-per-row'),canvas=d.querySelector('.desk-canvas');
  assert.equal(control.ariaLabel,'Slides per row');assert.equal(control.max,'5');
  control.value='1';control.dispatchEvent(new w.Event('input'));assert.equal(canvas.style.getPropertyValue('--next-grid-columns'),'1');
  $('next-sidebar-toggle').click();assert.equal(control.max,'6');$('next-right-toggle').click();assert.equal(control.max,'7');
  control.value='7';control.dispatchEvent(new w.Event('input'));assert.equal(canvas.style.getPropertyValue('--next-grid-columns'),'7');
  $('next-right-toggle').click();assert.equal(control.value,'6');$('next-right-toggle').click();assert.equal(control.value,'7');
 }finally{close();}
});

test('double-click and F2 edit each selected slide privately, including when the right pane was collapsed',async()=>{
 const {w,d,close}=await open();const $=id=>d.getElementById(id);
 try{
  w.eval(`mutate(()=>{const content={id:State.uid(),title:'Songs',slides:[State.newSlide('Opening song')]};project.library.push(content);AxiomPresentations.attach(service(),content.id,State.uid);})`);
  $('go-live').click();const before=w.eval('JSON.stringify(live)');
  $('next-grid-view').click();$('next-right-toggle').click();assert.equal($('next-operator').hidden,true);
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

test('toolbar Add song previews generated lyrics in the active presentation, without going Live or leaving cancelled drafts',async()=>{
 const {w,d,close}=await open();const $=id=>d.getElementById(id);
 try{
  $('go-live').click();const onAir=w.eval('JSON.stringify(live)'),oldDeck=w.eval('service().activeDeckId');
  w.eval(`mutate(()=>{const s=service(),deck={name:'Evening worship',id:State.uid()};s.decks.push(deck);s.activeDeckId=deck.id;});`);
  const destination=w.eval('service().activeDeckId'),before=w.eval('project.library.length');
  const dialog=$('premium-new-song'),form=dialog.querySelector('form'),title=form.querySelector('input'),lyrics=form.querySelector('textarea'),submit=form.querySelector('button[type=submit]');
  $('next-add-song').click();assert.equal(dialog.open,true);assert.match(dialog.textContent,/Adding to Evening worship/);assert.equal(d.activeElement,title);assert.equal(submit.disabled,true);
  title.value='Draft';form.dispatchEvent(new w.Event('input',{bubbles:true}));dialog.querySelector('.premium-dialog-footer button').click();
  assert.equal(dialog.open,false);assert.equal(w.eval('project.library.length'),before);
  $('next-add-song').click();assert.equal(title.value,'');
  title.value='Test song';lyrics.value='One\nTwo\nThree\nFour\nFive\n\nChorus';lyrics.dispatchEvent(new w.Event('input',{bubbles:true}));
  assert.equal(form.querySelector('[role=status]').textContent,'3 slides');assert.equal(submit.disabled,false);submit.click();
  assert.equal(dialog.open,false);assert.equal($('premium-destination').open,false);assert.equal(w.eval('project.library.length'),before+1);
  assert.equal(w.eval('item().title'),'Test song');assert.equal(w.eval('slide().text'),'One\nTwo\nThree\nFour');
  assert.equal(w.eval('item().slides[2].text'),'Chorus');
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
  w.eval('drawEditor()');assert.equal($('preview').querySelector('video'),preview);assert.equal(preview.currentTime,3.25);
  $('go-live').click();assert.equal(w.eval('live.videoStart'),3.25);assert.equal($('live-preview').querySelector('video').currentTime,3.25);
  const videoEntry=w.eval("selectedEntry");
  w.eval("selectedEntry=AxiomPresentations.entries(service())[0].id;page=0;drawEditor();");
  assert.equal(seek.parentNode.hidden,true);
  w.eval("selectedEntry="+JSON.stringify(videoEntry)+";drawEditor();");assert.equal(seek.value,'0');
  assert.equal(w.eval('live.videoStart'),3.25);
 }finally{close();}
});
