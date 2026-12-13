'use strict';
const {_electron}=require('playwright-core'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{const profile=fs.mkdtempSync(path.join(os.tmpdir(),'axiom-workspace-')),env={...process.env,AXIOM_SMOKE_USER_DATA:profile};delete env.ELECTRON_RUN_AS_NODE;let app;try{
app=await _electron.launch({executablePath:process.env.AXIOM_DESKTOP_EXECUTABLE||(process.platform==='win32'?path.join(__dirname,'release/win-unpacked/Axiom.exe'):path.join(__dirname,'release',process.arch==='arm64'?'mac-arm64':'mac','Axiom.app/Contents/MacOS/Axiom')),env});const p=await app.firstWindow();await p.waitForFunction(()=>window.AxiomNext&&typeof project!=='undefined'&&project?.services?.length);p.setDefaultTimeout(15000);await p.evaluate(()=>document.fonts.ready);assert.deepEqual(await p.evaluate(()=>['Inter','Sora'].map(family=>[...document.fonts].some(font=>font.family===family&&font.status==='loaded'))),[true,true]);await p.locator('#next-grid-view').click();assert.equal(await p.locator('body').getAttribute('data-next-view'),'grid');await p.locator('#next-canvas-view').click();assert.equal(await p.locator('body').getAttribute('data-next-view'),'canvas');console.log('PASS approved fonts, Canvas/All slides views and production inspector');
await p.evaluate(()=>{const s=service();for(let n=0;n<3;n++){const content={id:State.uid(),title:'Section '+n,slides:[State.newSlide('Content '+n)]};project.library.push(content);AxiomPresentations.attach(s,content.id,State.uid);}draw();go();});
for(const size of [{width:1440,height:1000},{width:1024,height:768},{width:900,height:650}]){await app.evaluate(({BrowserWindow},v)=>BrowserWindow.getAllWindows()[0].setContentSize(v.width,v.height),size);for(const mode of ['prepare','present']){await p.evaluate(mode=>AxiomNext.mode(mode),mode);await p.waitForTimeout(120);const state=await p.evaluate(()=>({mode:document.body.dataset.nextMode,preview:document.getElementById('preview').getBoundingClientRect().toJSON(),program:document.getElementById('live-preview').getBoundingClientRect().toJSON(),viewport:{width:innerWidth,height:innerHeight},parent:document.querySelector('.preview-monitor').parentElement.className}));assert.equal(state.mode,mode);for(const frame of [state.preview,state.program]){assert.ok(frame.width>=120&&frame.height>30,JSON.stringify(state));assert.ok(Math.abs(frame.width/frame.height-16/9)<.1,JSON.stringify(state));assert.ok(frame.left>=0&&frame.right<=state.viewport.width+1,JSON.stringify(state));}assert.ok(state.parent.includes(mode==='prepare'?'next-edit-canvas':'premium-monitor-slot'));}console.log('PASS usable Prepare/Present monitors',size.width,size.height);}
await p.evaluate(()=>AxiomNext.mode('prepare'));
const compact=await p.evaluate(()=>{
 const layout=document.querySelector('.app-layout'),keys=['--desk-left','--desk-right'],saved=keys.map(key=>layout.style.getPropertyValue(key));
 layout.style.setProperty(keys[0],'320px');layout.style.setProperty(keys[1],'430px');
 const rect=el=>el.getBoundingClientRect().toJSON(),from=selector=>rect(document.querySelector(selector));
 const result={width:innerWidth,main:from('.app-layout>main'),inspector:from('.app-layout>.inspector'),preview:from('#preview'),
  headers:['.axiom-brand','.workspace-product','.header-tools'].map(selector=>from('.app-header>'+selector)),
  centerToolCount:document.querySelectorAll('main #next-add-panel, main #next-songs-dialog, main #next-bible-panel').length};
 keys.forEach((key,i)=>layout.style.setProperty(key,saved[i]));return result;
});
assert.ok(compact.main.width>=360&&compact.inspector.right<=compact.width+1,JSON.stringify(compact));
assert.ok(compact.headers.every((item,index)=>!index||compact.headers[index-1].right<=item.left+1),JSON.stringify(compact.headers));
assert.equal(compact.centerToolCount,0);
assert.ok(compact.preview.width>=120,JSON.stringify(compact.preview));
console.log('PASS compact desktop keeps chrome in bounds even with oversized saved panes');
const outputActions=await p.evaluate(()=>['go-live','open-output'].map(id=>{const r=document.getElementById(id).getBoundingClientRect();return {x:r.x,width:r.width,y:r.y,height:r.height};}));
assert.ok(outputActions[0].width>0&&Math.abs(outputActions[0].x-outputActions[1].x)<=1&&Math.abs(outputActions[0].width-outputActions[1].width)<=1&&outputActions[1].y>=outputActions[0].y+outputActions[0].height,JSON.stringify(outputActions));

await p.evaluate(()=>AxiomNext.mode('prepare'));const live=await p.evaluate(()=>JSON.stringify(live));await p.locator('.desk-group-slides>button').first().click();assert.equal(await p.evaluate(()=>JSON.stringify(live)),live);await p.locator('#next-design-tab').click();await p.locator('#next-direct-route').click();await p.locator('.desk-group-slides>button').first().click();assert.equal(await p.evaluate(()=>JSON.stringify(live)),live,'Prepare must stay private');await p.locator('#next-grid-view').click();await p.locator('.desk-group-slides>button').first().click();await p.waitForFunction(()=>live.slide?.text===slide()?.text);await p.locator('#next-preview-route').click();await p.locator('#next-canvas-view').click();console.log('PASS explicit Direct Live applies in All Slides and Canvas remains private');
const entries=await p.evaluate(()=>service().entries.length),onAir=await p.evaluate(()=>JSON.stringify(live));await p.locator('.slide-card').first().click({button:'right'});await p.locator('#next-select').click();await p.locator('.desk-group-slides>button').first().click();assert.ok(await p.evaluate(()=>AxiomNext.picked.size>=2));await p.locator('.desk-canvas button[aria-pressed=true].next-picked').last().click({button:'right'});await p.locator('#next-delete').click();assert.ok(await p.evaluate(n=>service().entries.length<n,entries));assert.equal(await p.evaluate(()=>JSON.stringify(live)),onAir);await p.locator('.desk-canvas').press('Shift+F10');await p.locator('#next-undo').click();assert.equal(await p.evaluate(()=>service().entries.length),entries);console.log('PASS batch delete across sections and real Undo preserve Live');
await p.evaluate(()=>AxiomNext.mode('prepare'));await p.locator('#next-assets').click();await p.locator('#next-library-backgrounds').click();await p.getByRole('button',{name:'Apply Velvet ribbons motion background',exact:true}).click();assert.equal(await p.evaluate(()=>slide().motion),'ribbons');await p.locator('#go-live').evaluate(button=>button.click());assert.equal(await p.locator('#live-preview').getAttribute('data-motion'),'ribbons');await p.evaluate(()=>State.validate(structuredClone(project)));console.log('PASS motion background renders from persisted native slide data');
await p.locator('#next-bible').click();const bible=p.locator('#next-bible-panel');assert.equal(await bible.getByText('Shortcuts',{exact:true}).count(),0);assert.equal(await bible.locator('#bible-hint').textContent(),'');const boxes=await bible.evaluate(el=>['#bible-query','#bible-version'].map(sel=>el.querySelector(sel).getBoundingClientRect().toJSON()));assert.ok(boxes[0].right<=boxes[1].left&&Math.abs(boxes[0].top-boxes[1].top)<4,JSON.stringify(boxes));await bible.getByLabel('Translation',{exact:true}).selectOption('WEB');await bible.getByLabel('Search Bible passage',{exact:true}).fill('joh 3 16');await bible.getByLabel('Search Bible passage',{exact:true}).press('Enter');await bible.getByRole('button',{name:'Go Live John 3:16',exact:true}).click();await p.waitForFunction(()=>live.slide?.footer==='John 3:16 · WEB');assert.equal(await p.evaluate(()=>service().shownScriptures[0].slide.text),await p.evaluate(()=>live.slide.text));console.log('PASS compact Bible row, abbreviated Scripture and per-service displayed history');
const scripture=await p.evaluate(()=>JSON.stringify(live));await p.locator('#next-timer').click();assert.ok(await p.locator('#premium-timer-panel').isVisible());await p.locator('#desk-clock-duration').fill('2');await p.locator('#desk-clock-duration').dispatchEvent('change');assert.equal(await p.evaluate(()=>AxiomDeskClock.read().seconds),120);await p.locator('#desk-clock-toggle').click();await p.waitForTimeout(1100);assert.ok(await p.evaluate(()=>AxiomDeskClock.read().seconds<120));await p.locator('#next-timer').click();assert.equal(await p.evaluate(()=>JSON.stringify(live)),scripture);console.log('PASS service timer does not change Live');
await p.locator('#next-sidebar-panel .sidebar-tool:visible .sidebar-panel-heading').getByRole('button',{name:/^Close /}).click();assert.ok(await p.locator('body').evaluate(e=>e.classList.contains('next-sidebar-collapsed')));await p.locator('#next-grid-view').click();await p.locator('#next-slides-per-row').evaluate(e=>{e.value='4';e.dispatchEvent(new Event('input',{bubbles:true}));});await p.reload();await p.waitForFunction(()=>window.AxiomNext&&typeof project!=='undefined'&&project);assert.ok(await p.locator('body').evaluate(e=>e.classList.contains('next-sidebar-collapsed')));assert.equal(await p.locator('#next-slides-per-row').inputValue(),'4');console.log('PASS collapse and global thumbnail preference persist after restart');

// Exercise visible controls after layout restoration, without using hidden buttons to cue.
await p.locator('#next-running-order').click();
const visible=p.waitForFunction(()=>!document.body.classList.contains('next-sidebar-collapsed'));
await visible;
await p.locator('#next-service-switch').click();
assert.ok(await p.getByRole('region',{name:'Service categories'}).isVisible());
await p.keyboard.press('Escape');
assert.ok(!(await p.getByRole('region',{name:'Service categories'}).isVisible()));
for(const [launch,section] of [['#next-songs','#next-songs-dialog'],['#next-bible','#next-bible-panel'],['#next-open-messages','#next-messages'],['.desk-gear','#next-settings-panel'],['#next-add','#next-add-panel']]){
 await p.locator(launch).click();const shelf=p.locator(section);await shelf.waitFor({state:'visible'});
 assert.ok(await shelf.evaluate(e=>!!e.closest('#next-sidebar-panel')&&!e.closest('dialog[open]')),section);
 assert.equal(await p.locator('dialog[open]').count(),0,section);
 await p.keyboard.press('Escape');await shelf.waitFor({state:'hidden'});
}
const beforeOrder=await p.evaluate(()=>service().entries.map(e=>e.id)),onAirBeforeOrder=await p.evaluate(()=>JSON.stringify(live));
if(!(await p.locator('#next-running-panel').isVisible()))await p.locator('#next-running-order').click();
const order=p.locator('#next-running-panel .next-running-item');
assert.ok(await order.count()>=2);
const selected=await order.last().getAttribute('data-entry-id');
await order.last().click();assert.equal(await p.evaluate(()=>selectedEntry),selected);
await order.first().dragTo(order.last());
await p.waitForFunction(before=>JSON.stringify(service().entries.map(e=>e.id))!==JSON.stringify(before),beforeOrder);
assert.equal(await p.evaluate(()=>JSON.stringify(live)),onAirBeforeOrder);
await p.locator('#next-assets').click();
assert.ok(await p.locator('.sidebar #library-view').isVisible());
await p.locator('#next-assets').click();
await p.locator('#next-production-tab').click();
await p.locator('#next-production-panel').waitFor({state:'visible'});
assert.ok(await p.locator('#next-production-record').isVisible());
assert.ok(await p.getByRole('heading',{name:'Live stream',exact:true}).isVisible());
assert.ok(await p.locator('#broadcast-source').isVisible());
assert.ok(!(await p.locator('#premium-program-panel').isVisible()));
assert.ok(await p.locator('#go-live').isVisible());
assert.equal(await p.locator('#next-notes-tab, #next-slide-notes').count(),0,'Notes are not exposed in the right-side editor');
await p.locator('#next-design-tab').click();
await p.getByRole('button',{name:'More formatting',exact:true}).click();
const formatting=p.locator('#desk-type-dialog');
await formatting.waitFor({state:'visible'});
const typography=await formatting.locator('#edit-font-family').evaluate(el=>{const css=getComputedStyle(el);return {font:css.fontFamily,px:css.fontSize,border:css.borderTopWidth,radius:css.borderTopLeftRadius};});
assert.match(typography.font,/Inter/);assert.equal(typography.px,'12px');assert.equal(typography.border,'1px');assert.equal(typography.radius,'6px');
await formatting.locator('#edit-font-family').selectOption('Inter');
await formatting.locator('#edit-size').selectOption('48');
await formatting.locator('#save-page').click();
assert.equal(await p.evaluate(()=>slide().fontFamily),'Inter');
assert.equal(await p.evaluate(()=>slide().font),48);
await p.locator('#next-grid-view').click();
await p.locator('#next-live-tab').click();
const windowOpen=app.waitForEvent('window');
await p.getByRole('button',{name:'Open external display',exact:true}).click();
const audience=await windowOpen;
await p.locator('#next-external-status').waitFor({state:'visible'});
assert.ok(!(await p.getByRole('button',{name:'Open external display',exact:true}).isVisible()));
await p.locator('#next-external-status').click();
assert.equal(app.windows().length,2,'Focusing the audience display must not create another window');
await p.locator('#go-live').click();
const liveBeforeEdit=await p.evaluate(()=>JSON.stringify(live));
const firstSlide=p.locator('.desk-group-slides>button').first();
await firstSlide.press('F2');
const editor=p.getByRole('textbox',{name:'Slide text',exact:true});
await p.waitForFunction(()=>document.activeElement?.id==='next-slide-text');
await editor.fill('Private test cue');
await p.getByRole('combobox',{name:'Slide font'}).selectOption('Georgia');
assert.equal(await p.evaluate(()=>slide().fontFamily),'Georgia');
assert.equal(await p.evaluate(()=>JSON.stringify(live)),liveBeforeEdit,'Editing must not change the live output');
await p.locator('#go-live').click();
await audience.waitForFunction(()=>document.getElementById('screen').textContent.includes('Private test cue'));
await p.locator('#next-close-slide').click();
assert.ok(await p.locator('#next-external-status').isVisible());
await p.locator('#next-rail-blackout').click();
await audience.waitForFunction(()=>document.getElementById('screen').style.background==='rgb(0, 0, 0)');
await audience.close();
await p.locator('#next-live-tab').click();
await p.getByRole('button',{name:'Open external display',exact:true}).waitFor({state:'visible'});
console.log('PASS workspace icons, private text and font edits, and external display lifecycle');
}finally{if(app)await app.close();fs.rmSync(profile,{recursive:true,force:true,maxRetries:5});}})().catch(e=>{console.error(e);process.exitCode=1;});
