/* Approved Axiom Pro workspace, connected to the persistent studio/output engine. */
(()=>{'use strict';
const get=id=>document.getElementById(id),make=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;},button=(text,id,fn)=>{const n=make('button','next-button',text);n.id=id;n.type='button';n.onclick=fn;return n;};
const main=document.querySelector('.app-layout>main'),sidebar=document.querySelector('.app-layout>.sidebar'),dock=document.querySelector('.app-layout>.inspector'),header=document.querySelector('.app-header'),canvas=document.querySelector('.desk-canvas'),preview=document.querySelector('.preview-monitor'),program=document.querySelector('.output-monitor'),slot=document.querySelector('.premium-monitor-slot'),library=get('library-view');
let parityInspector=null;let prefs={mode:'prepare',collapsed:false,thumb:200,direct:false},scope='',anchor=null,picked=null,selecting=false;
try{prefs={...prefs,...JSON.parse(localStorage.getItem('axiom-pro-layout-v5')||'{}')};}catch{}
prefs.mode='prepare';if(!prefs.unifiedDesk){prefs.unifiedDesk=true;prefs.direct=false;}prefs.thumb=Math.max(130,Math.min(230,Number(prefs.thumb)||164));document.body.classList.add('pro-next');
const persist=()=>{try{localStorage.setItem('axiom-pro-layout-v5',JSON.stringify(prefs));}catch{}};
const switcher=button('Services','next-service-switch',toggleServices);
const serviceHeading=document.querySelector('.app-header>.page-heading');if(serviceHeading)get('services-dialog').append(serviceHeading);const newService=get('quick-new-service'),createService=newService.onclick;newService.onclick=()=>{if(!project||project.services.length>=100){createService?.();return;}createService?.();get('services-dialog').showModal();selectEditable(get('view-title'));};get('view-title').addEventListener('keydown',e=>{if(e.key==='Enter')setTimeout(()=>get('services-dialog').close(),0);});
const collapse=button('◧','next-sidebar-toggle',()=>{prefs.collapsed=!document.body.classList.contains('next-sidebar-collapsed');closeServices();closeMedia();apply();});collapse.setAttribute('aria-label','Collapse sidebar');sidebar.prepend(collapse);
const current=make('div','next-current'),running=make('nav','next-running');running.setAttribute('aria-label','Running order');current.append(make('span','next-eyebrow','RUNNING ORDER'),running);sidebar.insertBefore(current,sidebar.querySelector('#team-view'));
const resources=make('nav','next-resources');
const railButtons=[
  [switcher,'folder','Services'],
  [button('Songs','next-songs',()=>{get('next-songs-dialog').showModal();get('right-playlist')?.click();}),'song','Songs'],
  [button('Bible','next-bible',()=>openAsset('bible')),'book','Bible'],
  [button('Messages','next-open-messages',openMessages),'message','Messages'],
  [button('Assets','next-assets',toggleMedia),'image','Assets']
];
const team=get('team-view'),messages=make('dialog','asset-dialog next-messages-dialog'),messageHeader=make('div','asset-dialog-header');
messages.id='next-messages';messages.setAttribute('aria-labelledby','next-messages-title');
const messageTitle=make('h2','','Team messages');messageTitle.id='next-messages-title';
messageHeader.append(messageTitle,button('Close','next-close-messages',()=>messages.close()));
messages.append(messageHeader,team);document.body.append(messages);
function openMessages(){const settings=get('desk-settings');if(settings.open)settings.close();if(!messages.open)messages.showModal();}
const purpose=make('div','next-purpose');purpose.id='next-purpose';document.querySelector('.deck-toolbar').after(purpose);
const work=make('div','next-edit-canvas');work.id='next-edit-canvas';canvas.before(work);work.append(preview);
const sequence=make('div','next-sequence next-page-actions'),selection=make('span','next-selection-count');selection.id='next-selection-count';selection.setAttribute('aria-live','polite');const select=button('Select pages','next-select',()=>{if(prefs.mode!=='prepare')return;const active=currentRef(refs());selecting=!selecting&&!picked;picked=selecting?new Set(active?[active.key]:[]):null;anchor=selecting?(active?.key||null):null;decorateSelection();}),movePages=button('Move to…','next-move-pages',()=>openPageMove()),del=button('Delete','next-delete',()=>removeSelected()),undo=button('Undo','next-undo',()=>historyStep(false)),thumb=make('input');thumb.id='next-slides-per-row';thumb.type='range';thumb.min=1;thumb.max=5;thumb.step=1;thumb.value=prefs.gridColumns||3;thumb.ariaLabel='Slides per row';
const thumbLabel=make('label','next-grid-density','Slides per row'),gridDensityValue=make('output');gridDensityValue.setAttribute('for',thumb.id);thumbLabel.append(thumb,gridDensityValue);
thumb.oninput=()=>{prefs.gridColumns=Number(thumb.value);const layout=get('presentation-layout');if(layout.value!=='thumbnails'){layout.value='thumbnails';layout.dispatchEvent(new Event('change',{bubbles:true}));}paintGridDensity();persist();};
function paintGridDensity(){
  const active=document.body.dataset.nextView==='grid';thumbLabel.hidden=!active;if(!active)return;
  const sideClosed=Number(!!prefs.rightCollapsed)+Number(document.body.classList.contains('next-sidebar-collapsed'));
  const available=canvas.clientWidth?Math.floor((canvas.clientWidth-18)/87):5+sideClosed;
  const max=Math.max(1,Math.min(5+sideClosed,available)),count=Math.max(1,Math.min(max,Number(prefs.gridColumns)||3));
  thumb.max=max;thumb.value=count;gridDensityValue.textContent=String(count);canvas.style.setProperty('--next-grid-columns',String(count));
}
if(window.ResizeObserver)new ResizeObserver(paintGridDensity).observe(canvas);
const sectionActions=make('details','next-section-actions'),sectionLabel=make('summary','','Section'),sectionMenu=make('div','next-section-menu');sectionActions.append(sectionLabel,sectionMenu);for(const id of ['duplicate-item','move-item','remove-item'])sectionMenu.append(get(id));sectionMenu.addEventListener('click',e=>{if(e.target.closest('button'))sectionActions.open=false;});sequence.id='next-page-actions';sequence.hidden=true;sequence.setAttribute('role','group');sequence.setAttribute('aria-label','Slide actions');
sequence.append(selection,select,movePages,del,undo,sectionActions);document.body.append(sequence);
program.querySelector('h2').lastChild.textContent='Live';const origin=make('p','next-live-origin');origin.id='next-live-origin';program.querySelector('.program-frame').after(origin);
const route=make('div','next-route'),previewRoute=button('Preview first','next-preview-route',()=>{prefs.direct=false;apply();}),directRoute=button('Direct Live','next-direct-route',()=>{prefs.direct=true;apply();});route.append(previewRoute,directRoute);program.append(route);
const bibleDialog=get('bible-dialog'),scriptureTools=make('div','next-scripture-tools');
function openFromBible(history=false){if(bibleDialog.open)bibleDialog.close();openQuick(history);}
scriptureTools.append(button('Quick Scripture','next-quick-scripture',()=>openFromBible()),button('History','next-scripture-history',()=>openFromBible(true)));
bibleDialog.querySelector('.asset-dialog-header').after(scriptureTools);
const timerPanel=document.querySelector('.desk-countdown');
const operator=make('div','next-operator'),monitors=make('div','next-operator-monitors'),rightPanels=make('div','next-right-panels'),rightRail=make('nav','next-right-rail');
rightRail.setAttribute('aria-label','Operator tools');operator.append(monitors,rightPanels);dock.prepend(operator,rightRail);
// Keep the original View/Timer controls and event paths available to accessibility and settings.
const advanced=make('details','next-monitor-options');advanced.append(make('summary','','Monitor options'),slot);monitors.append(advanced,program);slot.append(preview);advanced.open=false;
const originalView=setView;setView=function(next){if(next==='team'){openMessages();return;}if(next==='library'){showMedia();return;}return originalView(next);};
function refs(){if(!project)return [];return AxiomPresentations.entries(service()).flatMap(e=>{const content=project.library.find(i=>i.id===e.itemId);return (content?.slides||[]).map((slide,index)=>({key:e.id+'|'+slide.id,entryId:e.id,slideId:slide.id,index,slide}));});}
function target(el,byKey){const b=el.closest('.slide-card,.desk-group-slides>button'),group=b?.closest('.desk-group');if(!b||!group)return null;const key=group.dataset.entryId+'|'+b.dataset.slideId;return byKey?byKey.get(key):refs().find(x=>x.key===key);}
function currentRef(list){return list.find(r=>r.entryId===selectedEntry&&r.index===page);}
function selectionRefs(list){return picked?list.filter(r=>picked.has(r.key)):[currentRef(list)].filter(Boolean);}
function decorateSelection(){
  const list=refs(),byKey=new Map(list.map(r=>[r.key,r]));if(picked)picked=new Set([...picked].filter(key=>byKey.has(key)));
  const chosen=selectionRefs(list),keys=new Set(chosen.map(r=>r.key));
  selectedSlides=new Set(chosen.filter(r=>r.entryId===selectedEntry).map(r=>r.slideId));
  if(project)paintMultiSelection();
  for(const b of canvas.querySelectorAll('.slide-card,.desk-group-slides>button')){
    const r=target(b,byKey),on=!!r&&keys.has(r.key);
    b.classList.toggle('next-picked',on);b.classList.toggle('selected',on&&b.classList.contains('slide-card'));b.classList.toggle('multi-selected',on&&chosen.length>1);
    b.setAttribute('aria-pressed',String(on));b.draggable=prefs.mode==='prepare';
  }
  const n=chosen.length,editing=prefs.mode==='prepare',multiple=editing&&(selecting||picked!==null);
  selection.textContent=multiple?n+' selected':'';
  select.textContent=multiple?'Done':'Select pages';
  select.setAttribute('aria-pressed',String(multiple));
  select.title=multiple?'Finish selecting pages (Esc)':'Select more than one page. Shift-click for a range; Ctrl/Cmd-click to toggle.';
  select.hidden=!editing||!list.length;movePages.hidden=del.hidden=!editing||(!n&&!multiple);
  select.disabled=!editing||!list.length;movePages.disabled=del.disabled=!editing||!n;
  undo.hidden=!editing||!history.length;undo.disabled=!editing||!history.length;
}
function selectRef(r,e){
  const list=refs(),previous=list.find(x=>x.key===anchor)||currentRef(list)||r;
  if(e.shiftKey){const a=list.findIndex(x=>x.key===previous.key),b=list.findIndex(x=>x.key===r.key);picked=new Set(list.slice(Math.min(a,b),Math.max(a,b)+1).map(x=>x.key));}
  else if(e.ctrlKey||e.metaKey||selecting){if(!picked)picked=new Set([previous.key]);picked.has(r.key)?picked.delete(r.key):picked.add(r.key);anchor=r.key;}
  else {picked=null;anchor=r.key;}
  const entryChanged=selectedEntry!==r.entryId;
  selectedEntry=r.entryId;page=r.index;selectedSlides.clear();
  if(entryChanged)draw();else {decorateSelection();drawEditor();conceptSync();}
  [...canvas.querySelectorAll('.slide-card,.desk-group-slides>button')].find(b=>b.dataset.slideId===r.slideId&&b.closest('.desk-group')?.dataset.entryId===r.entryId)?.focus({preventScroll:true});
}
canvas.addEventListener('click',e=>{const r=target(e.target);if(!r)return;
  if(!selecting&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey){picked=null;anchor=r.key;return;}
  e.preventDefault();e.stopImmediatePropagation();selectRef(r,e);
},true);
canvas.addEventListener('click',e=>{if(!selecting&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&e.target.closest('.slide-card,.desk-group-slides>button')){decorateSelection();conceptSync();}});
function removeSelected(){const selected=selectionRefs(refs());if(prefs.mode!=='prepare'||!selected.length)return;run(()=>{mutate(()=>{for(const r of selected)AxiomCuration.deleteSlide(project,service().id,r.entryId,r.slideId,State.uid);selectedSlides.clear();picked=null;anchor=null;});notice('Removed '+selected.length+' slides. Undo restores them. Live output is unchanged.');});}
canvas.addEventListener('keydown',e=>{
  if(e.target.closest('input,textarea,[contenteditable=true],[contenteditable=plaintext-only]'))return;
  if(prefs.mode!=='prepare')return;
  if(['Delete','Backspace'].includes(e.key)){e.preventDefault();e.stopImmediatePropagation();removeSelected();}
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='a'){e.preventDefault();e.stopImmediatePropagation();picked=new Set(refs().map(x=>x.key));decorateSelection();}
  if(e.key==='Escape'&&(selecting||picked))cancelPageSelection(e);
},true);
function cancelPageSelection(event){
  event.preventDefault();event.stopImmediatePropagation();
  selecting=false;picked=null;anchor=null;decorateSelection();
}
let actionSource=null,actionPoint=null,actionScroll=null;canvas.tabIndex=0;canvas.setAttribute('aria-label','Presentation slides');
function closePageActions(restore=false){
  sequence.hidden=true;sectionActions.open=false;
  if(restore){
    const node=actionSource&&[...canvas.querySelectorAll('.slide-card,.desk-group-slides>button')].find(b=>target(b)?.key===actionSource);
    (node||canvas).focus({preventScroll:true});
  }
  actionSource=null;actionPoint=null;actionScroll=null;
}
function clampPageActions(){
  if(sequence.hidden||!actionPoint)return;
  sequence.style.left=Math.max(8,Math.min(actionPoint.x,innerWidth-sequence.offsetWidth-8))+'px';
  sequence.style.top=Math.max(8,Math.min(actionPoint.y,innerHeight-sequence.offsetHeight-8))+'px';
}
sectionActions.addEventListener('toggle',clampPageActions);
window.addEventListener('resize',clampPageActions);
function showPageActions(event,keyboard=false){
  if(prefs.mode!=='prepare')return;
  const group=event.target.closest('.desk-group-heading')?.closest('.desk-group');
  const r=target(event.target)||(group&&refs().find(item=>item.entryId===group.dataset.entryId));
  if(!r&&!history.length)return;
  event.preventDefault();event.stopImmediatePropagation();
  if(r&&!selectionRefs(refs()).some(item=>item.key===r.key)){
    const wasSelecting=selecting;selecting=false;selectRef(r,{});selecting=wasSelecting;
  }
  actionSource=r?.key||null;decorateSelection();sequence.hidden=false;
  sectionActions.open=false;
  const box=(document.activeElement.closest?.('.slide-card,.desk-group-slides>button')||event.target).getBoundingClientRect();
  actionPoint={x:keyboard?box.left+10:event.clientX,y:keyboard?box.bottom+4:event.clientY};
  clampPageActions();
  sequence.querySelector('button:not([disabled]):not([hidden])')?.focus({preventScroll:true});
  actionScroll={left:canvas.scrollLeft,top:canvas.scrollTop};
}
canvas.addEventListener('contextmenu',showPageActions,true);
canvas.addEventListener('keydown',e=>{if(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10'))showPageActions(e,true);},true);
// An already-scrolled thumbnail can queue a scroll event just before its menu
// opens. Only dismiss once the viewport actually moves away from that anchor.
canvas.addEventListener('scroll',()=>{
  if(!sequence.hidden&&actionScroll&&(Math.abs(canvas.scrollLeft-actionScroll.left)>.5||Math.abs(canvas.scrollTop-actionScroll.top)>.5))closePageActions();
},{passive:true});
document.addEventListener('pointerdown',e=>{if(!sequence.hidden&&!sequence.contains(e.target))closePageActions();},true);
sequence.addEventListener('click',e=>{if(e.target.closest('button'))closePageActions(!document.querySelector('dialog[open]'));});
sequence.addEventListener('keydown',e=>{if(e.key==='Escape'){if(selecting||picked)cancelPageSelection(e);else{e.preventDefault();e.stopImmediatePropagation();}closePageActions(true);}});
function openPageMove(){
  if(prefs.mode!=='prepare')return;
  const source=service(),fromDeckId=source.activeDeckId,chosen=selectionRefs(refs());
  if(!chosen.length)return;
  let dialog=get('next-page-move-dialog');
  if(!dialog){
    dialog=make('dialog','asset-dialog library-add-dialog');dialog.id='next-page-move-dialog';dialog.setAttribute('aria-labelledby','next-page-move-title');
    dialog.innerHTML='<div class="asset-dialog-header"><h2 id="next-page-move-title"></h2><button type="button" id="next-page-move-cancel">Cancel</button></div><form id="next-page-move-form"><label>Destination presentation<select id="next-page-move-target" required></select></label><p id="next-page-move-note" role="status"></p><button type="submit" class="primary">Move pages</button></form>';
    document.body.append(dialog);get('next-page-move-cancel').onclick=()=>dialog.close();
  }
  const choices=[];
  for(const target of project.services)if(!window.AxiomProMode||AxiomProMode.visible(target)){
    for(const deck of target.decks||[])if(AxiomPresentations.canMovePagesTo(source,target,deck.id,fromDeckId))choices.push({target,deck});
  }
  const picker=get('next-page-move-target'),note=get('next-page-move-note'),form=get('next-page-move-form'),submit=form.querySelector('[type=submit]');
  get('next-page-move-title').textContent='Move '+chosen.length+' selected '+(chosen.length===1?'page':'pages');
  const placeholder=new Option(choices.length?'Choose a presentation':'No other presentation available','');placeholder.disabled=true;
  picker.replaceChildren(placeholder,...choices.map(({target,deck},i)=>new Option(target.name+' / '+deck.name,String(i))));picker.value='';
  const includesLive=()=>liveCursor?.serviceId===source.id&&chosen.some(r=>r.entryId===liveCursor.entryId&&r.slideId===liveCursor.slideId);
  function update(){submit.disabled=!picker.value||includesLive();note.textContent=includesLive()?'This selection contains the current Live page. Cue a different page before moving it.':choices.length?'Pages will be added at the end of the destination in running order. Live output stays as it is.':'Create another available presentation first. Shared plans can only move pages between their local presentations.';}
  picker.onchange=update;update();
  form.onsubmit=e=>{e.preventDefault();const destination=picker.value&&choices[Number(picker.value)];if(!destination||includesLive())return update();
    run(()=>{if(service()!==source||source.activeDeckId!==fromDeckId)throw Error('The source presentation changed. Select the pages again.');
      mutate(()=>{AxiomPresentations.movePages(project,source.id,fromDeckId,destination.target.id,destination.deck.id,chosen,State.uid);picked=null;anchor=null;selecting=false;selectedSlides.clear();page=0;});
      dialog.close();notice('Moved '+chosen.length+' '+(chosen.length===1?'page':'pages')+' to '+destination.deck.name+'. Undo restores the source. Live output is unchanged.');
    });
  };
  dialog.showModal();
}
function mode(value){closePageActions();prefs.mode=value;if(value==='present'){selecting=false;picked=null;anchor=null;}apply();}
function apply(){document.body.dataset.nextMode=prefs.mode;syncSidebar();document.body.style.setProperty('--next-thumb',prefs.thumb+'px');previewRoute.setAttribute('aria-pressed',String(!prefs.direct));directRoute.setAttribute('aria-pressed',String(!!prefs.direct));
 const radio=document.querySelector('input[name=presentation-workflow][value="'+(prefs.direct?'direct':'preview')+'"]');if(radio&&!radio.checked){radio.checked=true;radio.dispatchEvent(new Event('change',{bubbles:true}));}
 const inCanvas=prefs.mode==='prepare'&&prefs.view!=='grid';const liveTarget=inCanvas?canvasGoSlot:gridGoSlot;if(outputControls.parentElement!==liveTarget)liveTarget.append(outputControls);syncExternalDisplay();advanced.open=!inCanvas;if(inCanvas)work.append(preview);else slot.append(preview);preview.hidden=false;program.hidden=false;if(program.parentElement!==monitors)monitors.append(program);purpose.replaceChildren(make('strong','',prefs.mode==='prepare'?'Prepare privately':'Present the room'),make('span','',prefs.mode==='prepare'?'Changes stay private until Go live.':prefs.direct?'Click a slide to send it straight to Live. Modifier-clicks select privately.':'Choose a cue, check Preview, then Go live.'));decorateSelection();if(parityInspector)conceptSync();persist();requestAnimationFrame(()=>{window.AxiomFitDeskText(get('preview'));window.AxiomFitDeskText(get('live-preview'));});}
function sync(){if(!project)return;get('browse-services').parentElement.hidden=project.services.filter(s=>!window.AxiomProMode||AxiomProMode.visible(s)).length<=5;const next=service().id+'|'+service().activeDeckId;if(next!==scope){scope=next;picked=null;anchor=null;selecting=false;}running.replaceChildren();for(const entry of AxiomPresentations.entries(service())){const content=project.library.find(i=>i.id===entry.itemId),b=button('','',()=>{selectedEntry=entry.id;page=0;draw();});b.removeAttribute('id');b.className='next-running-item';b.title=b.ariaLabel=content?.title||'Section';b.append(make('i','next-running-dot'),make('span','',content?.title||'Section'),make('small','',String(content?.slides.length||0)));b.setAttribute('aria-current',entry.id===selectedEntry?'true':'false');running.append(b);}decorateSelection();apply();}
window.addEventListener('axiom-project-change',sync);window.addEventListener('axiom-output-change',decorateSelection);
// Fast Scripture uses the same edition loader/imports as the full Bible library.
const quick=make('dialog','asset-dialog next-quick-dialog');quick.id='next-quick-dialog';const qHead=make('div','asset-dialog-header');qHead.append(make('h2','','Quick Scripture'),button('×','next-quick-close',()=>quick.close()));const hint=make('p','secondary','Space twice to open. Type joh 3 16 or words from a verse. Space twice again sends it Live. Enter follows your output mode.'),query=make('input'),edition=make('select'),resultHost=make('div','next-quick-results'),status=make('p','secondary'),recent=make('div','next-recent-scripture');query.id='next-quick-query';query.ariaLabel='Quick Scripture search';query.placeholder='joh 3 16 · God so loved the world';edition.id='next-quick-edition';edition.ariaLabel='Quick Scripture translation';const queryRow=make('div','next-quick-query-row');queryRow.append(query,edition);quick.append(qHead,hint,queryRow,status,resultHost,make('h3','','Shown in this service'),recent);document.body.append(quick);
const bibleIds=new WeakMap();let bibleSequence=0;
let revision=0,timer=0,space=null,querySpace=null,answer=null,answerQuery='',highlight=0;const lookupCache=new Map();
function editionOptions(){const chosen=edition.value||get('bible-version').value;edition.replaceChildren(...[...get('bible-version').options].map(o=>new Option(o.textContent,o.value)));edition.value=chosen;if(!edition.value)edition.value='WEB';}
async function lookup(v,q){q=AxiomBibles.normalizeQuery(q);const imported=(project.bibles||[]).find(b=>b.translation.toUpperCase()===v)|| (project.bible?.translation.toUpperCase()===v?project.bible:null);if(imported&&!bibleIds.has(imported))bibleIds.set(imported,++bibleSequence);const key=v+'|'+q+'|'+(imported?bibleIds.get(imported):'');if(lookupCache.has(key))return lookupCache.get(key);const result=imported?{translation:v,verses:Model.searchBible(imported,q),canPresent:true}:await AxiomBibles.search(v,q);if(result.translation.toUpperCase()!==v)throw Error('The source returned a different translation. Live is unchanged.');const value={...result,verses:result.verses.map(v=>({...v,book:v.book||v.book_name,reference:v.reference||((v.book||v.book_name)+' '+v.chapter+':'+v.verse)}))};lookupCache.set(key,value);while(lookupCache.size>30)lookupCache.delete(lookupCache.keys().next().value);return value;}
function recentPassages(){recent.replaceChildren();for(const record of (project?.services.find(s=>s.id===service().id)?.shownScriptures||[])){const b=button(record.reference+' · '+record.translation,'',()=>showVerse(record.slide,record.translation,prefs.direct));b.removeAttribute('id');recent.append(b);}if(!recent.children.length)recent.append(make('p','secondary','Passages you send Live in this service appear here.'));}
function openQuick(historyOnly=false){editionOptions();query.value='';answer=null;revision++;resultHost.replaceChildren();recentPassages();status.textContent=historyOnly?'Recall a passage below, or search for another.':'Ready for a reference or phrase.';quick.showModal();query.focus();space=querySpace=null;}
function rememberScripture(slide,translation){if(!project||!slide||!translation)return;const source=project.services.find(s=>s.id===(liveCursor?.serviceId||live.serviceId))||service(),reference=slide.title||slide.footer;source.shownScriptures||=[];source.shownScriptures=source.shownScriptures.filter(r=>r.reference!==reference||r.translation!==translation);source.shownScriptures.unshift({reference,translation,slide:clone(slide)});source.shownScriptures=source.shownScriptures.slice(0,50);save();}
const originalSend=send;send=function(){const value=originalSend();const source=project?.services.find(s=>s.id===(liveCursor?.serviceId||live.serviceId));const liveDeckId=source?.entries.find(e=>e.id===liveCursor?.entryId)?.deckId||source?.activeDeckId,liveDeck=source?.decks?.find(d=>d.id===liveDeckId);origin.textContent=live.slide?(source?.name||service().name)+' / '+(liveDeck?.name||'Presentation'):'';if(live.slide?.design==='scripture'&&!live.black){const translation=live.slide.footer?.split(' · ').at(-1);rememberScripture(live.slide,translation);}return value;};
function showVerse(s,translation,goLive){if(goLive){live={serviceId:service().id,slide:clone(s),black:false,clearText:false,revision:State.uid()};liveCursor=null;send();}else{const record=project.library.find(i=>i.contentType==='scripture-quick'&&i.slides[0]?.text===s.text&&i.slides[0]?.footer===s.footer);mutate(()=>{let content=record;if(!content){content={id:State.uid(),title:s.title,contentType:'scripture-quick',slides:[{...clone(s),id:State.uid()}]};project.library.push(content);}let entry=AxiomPresentations.entries(service()).find(e=>e.itemId===content.id);if(!entry)entry=AxiomPresentations.attach(service(),content.id,State.uid);selectedEntry=entry.id;page=0;});}quick.close();}
function paintResults(){resultHost.replaceChildren();answer?.verses.slice(0,12).forEach((v,i)=>{const b=button('','',()=>showVerse(State.scriptureSlide(v,answer.translation),answer.translation,prefs.direct));b.removeAttribute('id');b.className='next-quick-verse';b.setAttribute('aria-pressed',String(i===highlight));b.disabled=answer.canPresent===false;b.append(make('strong','',v.reference+' · '+answer.translation),make('span','',v.text));resultHost.append(b);});}
async function search(){const q=query.value.trim(),v=edition.value,id=++revision;answer=null;highlight=0;resultHost.replaceChildren();if(q.length<3)return null;status.textContent='Finding '+v+'…';try{const response=await lookup(v,q);if(id!==revision||q!==query.value.trim()||v!==edition.value||!quick.open)return null;answer=response;answerQuery=q;paintResults();status.textContent=answer.verses.length?answer.canPresent===false?'This connection supports search preview only. Import an authorised edition for presentation.':'Enter '+(prefs.direct?'goes Live':'previews')+' · Space twice goes Live.':'No matches. Try a reference or a shorter phrase.';return answer;}catch(e){if(id===revision)status.textContent=e.message;return null;}}
async function sendQuick(force){clearTimeout(timer);const q=query.value.trim(),v=edition.value,result=answer||await search();if(!result||result.canPresent===false||!result.verses.length||q!==query.value.trim()||v!==edition.value||!quick.open)return;showVerse(State.scriptureSlide(result.verses[highlight]||result.verses[0],v),v,force||(prefs.direct&&prefs.mode==='present'));}
query.oninput=()=>{revision++;clearTimeout(timer);if(answer&&answerQuery===query.value.trim())return;answer=null;timer=setTimeout(search,160);};edition.onchange=()=>{answer=null;revision++;search();};query.onkeydown=e=>{if(e.isComposing||e.ctrlKey||e.metaKey||e.altKey)return;if(e.key===' '){const now=performance.now();if(querySpace!==null&&now-querySpace<350){e.preventDefault();query.value=query.value.trimEnd();querySpace=null;sendQuick(true);return;}querySpace=now;return;}querySpace=null;if(e.key==='Enter'){e.preventDefault();sendQuick(false);}if(['ArrowDown','ArrowUp'].includes(e.key)&&answer?.verses.length){e.preventDefault();const length=Math.min(12,answer.verses.length);highlight=(highlight+(e.key==='ArrowDown'?1:-1)+length)%length;paintResults();}};
quick.addEventListener('close',()=>{revision++;answer=null;clearTimeout(timer);});document.addEventListener('keydown',e=>{if(e.defaultPrevented||e.repeat||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||document.querySelector('dialog[open]')||e.target.closest('input,textarea,select,[contenteditable=true],button:not(.slide-card):not(.desk-group-slides>button),a')){space=null;return;}if(e.key!==' '){space=null;return;}e.preventDefault();const now=performance.now();if(space!==null&&now-space<350)openQuick();else space=now;},true);
function motionBackgrounds(){if(!get('backgrounds-dialog').open)return;const grid=get('background-grid');if(grid.querySelector('[data-next-motion]'))return;for(const preset of AxiomMotion.styles){const card=button('','',()=>{const pages=get('background-scope').value==='page'?(slide()?.kind==='text'?[slide()]:[]):service().entries.flatMap(e=>project.library.find(i=>i.id===e.itemId)?.slides||[]).filter(s=>s.kind==='text');if(!pages.length){get('background-status').textContent='Select a text slide first.';return;}mutate(()=>{for(const s of pages){s.motion=preset.id;s.bg=preset.bg;s.fg='#f4edf6';s.fontFamily='Sora';delete s.design;delete s.bgImage;}});get('backgrounds-dialog').close();});card.removeAttribute('id');card.className='background-card';card.dataset.nextMotion=preset.id;card.ariaLabel='Apply '+preset.name+' motion background';const stage=make('span','background-sample stage');stage.dataset.motion=preset.id;stage.textContent='Aa';card.append(stage,make('strong','',preset.name),make('small','','Free · Motion'));grid.append(card);}}
window.addEventListener('axiom-asset-open',e=>{if(e.detail==='backgrounds')motionBackgrounds();});window.addEventListener('axiom-project-change',motionBackgrounds);
// The approved concept's chrome, bound to the production studio model.
const glyphs={message:'M21 4H3v13h4v4l5-4h9z M7 9h10 M7 13h7',gear:'M12 3l2 2 3-.2 1.2 2.7L21 9v3l-2 2-.2 3-2.7 1.2L15 21h-3l-2-2-3 .2-1.2-2.7L3 15v-3l2-2 .2-3L8 5.8 9 3z M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6',folder:'M3 7h7l2-3h9v16H3z',grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',canvas:'M3 5h18v14H3z M6 8h12v8H6z',collapse:'M3 4h18v16H3z M15 4v16',chevron:'m8 10 4 4 4-4',text:'M4 5h16 M12 5v15 M8 20h8',song:'M9 18V5l11-2v12 M9 7l11-2 M9 18a3 3 0 1 1-3-3 M20 15a3 3 0 1 1-3-3',book:'M12 5C8 2 4 3 2 4v15c4-2 7-1 10 1 3-2 6-3 10-1V4c-4-2-7-1-10 1z M12 5v15',image:'M3 4h18v16H3z m0 12 5-5 4 4 3-3 6 7 M16 8h.01',video:'M3 6h12v12H3z m12 4 6-3v10l-6-3',display:'M3 4h18v12H3z M12 16v4 M8 20h8',stream:'M4 5a10 10 0 0 0 0 14 M8 8a6 6 0 0 0 0 8 M16 8a6 6 0 0 1 0 8 M20 5a10 10 0 0 1 0 14 M12 11v2',record:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6',edit:'m4 16 12-12 4 4L8 20H4z M14 6l4 4',trash:'M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13 M10 11v5 M14 11v5',copy:'M8 8h12v13H8z M16 8V3H3v13h5',plus:'M12 5v14 M5 12h14',focus:'M4 9V4h5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5',sun:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M12 2v2 M12 20v2 M2 12h2 M20 12h2 M5 5l1 1 M18 18l1 1 M5 19l1-1 M18 6l1-1',arrow:'m9 5 7 7-7 7',play:'m8 5 11 7-11 7z',notes:'M5 3h14v18H5z M8 7h8 M8 11h8 M8 15h5',timer:'M9 2h6 M12 2v3 M19 6l2-2 M12 9v4l2 2 M20 13a8 8 0 1 1-16 0 8 8 0 1 1 16 0',blackout:'M3 5h18v14H3z M3 19 21 5',production:'M5 4v16 M12 4v16 M19 4v16 M2 8h6 M9 15h6 M16 10h6'};
function icon(name){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',glyphs[name]||glyphs.grid);svg.append(path);return svg;}
function labelIcon(node,name,label){node.replaceChildren(icon(name),make('span','',label));}
const workspaceSettings=get('desk-settings'),workspaceActions=make('div','next-settings-actions');
const focusButton=button('Focus mode','next-focus',()=>{prefs.focused=!prefs.focused;if(prefs.focused){prefs.focusOrigin={mode:prefs.mode,view:prefs.view};prefs.mode='prepare';prefs.view='canvas';}else if(prefs.focusOrigin){prefs.mode=prefs.focusOrigin.mode;prefs.view=prefs.focusOrigin.view;}apply();workspaceSettings.close();});
workspaceActions.append(focusButton);
const resetSizes=get('desk-reset'),workspaceHeading=resetSizes.previousElementSibling,profileHeading=get('desk-account').previousElementSibling;
profileHeading.before(workspaceHeading,resetSizes,workspaceActions);
// The Appearance selector in Settings is the one visible theme control.
const themeShortcut=document.querySelector('.desk-theme-toggle');workspaceSettings.append(themeShortcut);themeShortcut.hidden=true;
const bibleSettings=document.querySelector('.desk-ai-settings'),bibleControls=document.querySelector('.desk-tabs'),bibleSwitch=bibleControls.querySelector('.desk-ai');

bibleSettings.querySelector('summary').textContent='Live Bible Find';
workspaceActions.after(bibleSettings);
bibleSettings.insertBefore(bibleControls,bibleSettings.children[1]||null);
bibleControls.setAttribute('aria-label','Live Bible Find controls');
const bibleStatus=make('span','next-listening-status'),bibleStatusText=make('span','','Live Bible Find listening');
bibleStatus.id='next-listening-status';bibleStatus.hidden=true;
const stopListening=button('Stop','next-stop-listening',()=>{if(get('sermon-start').getAttribute('aria-pressed')==='true')get('sermon-start').click();});
stopListening.setAttribute('aria-label','Stop Live Bible Find listening');
bibleStatus.append(bibleStatusText,stopListening);document.querySelector('.studio-statusbar .status-product').before(bibleStatus);
function syncBibleLabel(){
  const active=get('sermon-start').getAttribute('aria-pressed')==='true',label=active?'Stop listening':'Start listening';
  bibleSwitch.querySelector('.desk-ai-label').textContent=label;bibleSwitch.setAttribute('aria-label',label);bibleSwitch.title=label;bibleStatus.hidden=!active;
}
new MutationObserver(syncBibleLabel).observe(get('sermon-start'),{attributes:true,attributeFilter:['aria-pressed']});syncBibleLabel();
const oldPreferences=prefs.design!=='concept04';if(oldPreferences){prefs.design='concept04';prefs.thumb=200;prefs.view='canvas';get('desk-reset').click();}prefs.view=prefs.view==='grid'?'grid':'canvas';
collapse.replaceChildren(icon('collapse'));
const audience=make('select','next-audience');audience.id='next-audience';audience.ariaLabel='Audience setting';for(const [value,label]of [['church','Worship'],['education','Education'],['meetings','Meetings'],['events','Live events']])audience.append(new Option(label,value));audience.value=prefs.audience||'church';audience.onchange=()=>{prefs.audience=audience.value;persist();};const audienceLabel=make('label','','Audience');audienceLabel.append(audience);workspaceActions.after(audienceLabel);
const modeControl=document.querySelector('.pro-mode-control');if(modeControl)workspaceSettings.append(modeControl);
const gear=document.querySelector('.desk-gear');railButtons.push([gear,'gear','Settings']);
sidebar.prepend(resources);resources.setAttribute('aria-label','Workspace tools');for(const [node,glyph,label] of railButtons){node.ariaLabel=label;node.title=label;labelIcon(node,glyph,label);if(node!==switcher&&node.id!=='next-assets')node.addEventListener('click',()=>{closeServices();closeMedia();},true);resources.append(node);}
for(const [node,id] of [[gear,'desk-settings'],[get('next-open-messages'),'next-messages'],[get('next-songs'),'next-songs-dialog'],[get('next-bible'),'bible-dialog']]){node.setAttribute('aria-controls',id);node.setAttribute('aria-haspopup','dialog');}
const mediaButton=get('next-assets');mediaButton.setAttribute('aria-controls','library-view');mediaButton.setAttribute('aria-expanded','false');
const sidebarRail=make('div','next-sidebar-rail'),sidebarPanel=make('div','next-sidebar-panel');sidebarPanel.id='next-sidebar-panel';
collapse.setAttribute('aria-controls',sidebarPanel.id);
sidebarRail.append(collapse,resources);sidebarPanel.append(current);sidebar.prepend(sidebarRail,sidebarPanel);
const servicePicker=document.querySelector('.service-navigator');servicePicker.id='next-service-picker';servicePicker.classList.add('next-service-picker');servicePicker.hidden=true;servicePicker.setAttribute('role','region');servicePicker.setAttribute('aria-label','Service categories');switcher.setAttribute('aria-controls',servicePicker.id);switcher.setAttribute('aria-expanded','false');
sidebarPanel.append(servicePicker,library);
const mediaHeading=library.querySelector('.desk-library-heading'),mediaTitle=mediaHeading.querySelector('h2');
mediaTitle.id='next-media-title';mediaTitle.textContent='Assets';library.setAttribute('aria-labelledby',mediaTitle.id);
const mediaClose=button('×','next-media-close',()=>closeMedia(true));mediaClose.title=mediaClose.ariaLabel='Close Assets';mediaHeading.append(mediaClose);
mediaHeading.after(get('library-search'));
let mediaOpen=false;library.hidden=true;
function showMedia(){if(prefs.mode!=='prepare'||prefs.focused)return;closeServices();mediaOpen=true;syncSidebar();mediaClose.focus({preventScroll:true});}
function closeMedia(restoreFocus=false){mediaOpen=false;syncSidebar();if(restoreFocus)mediaButton.focus({preventScroll:true});}
function toggleMedia(){if(mediaOpen)closeMedia(true);else showMedia();}
document.addEventListener('keydown',e=>{if(!e.defaultPrevented&&e.key==='Escape'&&mediaOpen&&!document.querySelector('dialog[open]')&&library.contains(document.activeElement)){e.preventDefault();closeMedia(true);}});

const serviceTitle=servicePicker.querySelector('h2');serviceTitle.textContent='Services';
const exitServices=button('×','next-services-back',()=>closeServices(true));exitServices.ariaLabel=exitServices.title='Close services';servicePicker.querySelector('.navigator-heading').append(exitServices);
let pickerPinned=false,pickerTimer;
function syncSidebar(){
  const panel=get('next-sidebar-panel'),picker=get('next-service-picker'),open=!!picker&&!picker.hidden;
  const canOpenMedia=prefs.mode==='prepare'&&!prefs.focused;
  if(!canOpenMedia)mediaOpen=false;
  const collapsed=!!prefs.collapsed&&!open&&!mediaOpen;
  library.hidden=!mediaOpen;mediaButton.disabled=!canOpenMedia;mediaButton.title=canOpenMedia?'Assets':'Assets are available while editing';
  mediaButton.setAttribute('aria-expanded',String(mediaOpen));
  document.body.classList.toggle('next-sidebar-collapsed',collapsed);
  collapse.ariaLabel=collapse.title=collapsed?'Expand sidebar':'Collapse sidebar';
  collapse.setAttribute('aria-expanded',String(!collapsed));
  if(panel)panel.hidden=collapsed;
  current.hidden=open||mediaOpen;
}
function showServices(pinned=false){mediaOpen=false;clearTimeout(pickerTimer);pickerPinned=pinned;servicePicker.hidden=false;switcher.setAttribute('aria-expanded','true');syncSidebar();}
function closeServices(restoreFocus=false){clearTimeout(pickerTimer);pickerPinned=false;servicePicker.hidden=true;const actions=servicePicker.querySelector('.next-presentation-actions');if(actions)actions.open=false;switcher.setAttribute('aria-expanded','false');syncSidebar();if(restoreFocus)switcher.focus({preventScroll:true});}
function toggleServices(){if(!servicePicker.hidden&&pickerPinned){closeServices(true);return;}showServices(true);(servicePicker.querySelector('.service-category>summary')||newService).focus({preventScroll:true});}
function queueClose(){clearTimeout(pickerTimer);if(!pickerPinned)pickerTimer=setTimeout(()=>{if(!servicePicker.contains(document.activeElement))closeServices();},210);}
switcher.addEventListener('pointerenter',e=>{if(e.pointerType!=='mouse'||mediaOpen||!servicePicker.hidden&&pickerPinned||document.querySelector('dialog[open]'))return;clearTimeout(pickerTimer);pickerTimer=setTimeout(()=>showServices(),180);});
switcher.addEventListener('pointerleave',queueClose);servicePicker.addEventListener('pointerenter',()=>clearTimeout(pickerTimer));servicePicker.addEventListener('pointerleave',queueClose);
servicePicker.addEventListener('focusout',e=>{if(e.relatedTarget&&!servicePicker.contains(e.relatedTarget)&&e.relatedTarget!==switcher)closeServices();});
servicePicker.addEventListener('click',e=>{if(e.target.closest('.studio-deck'))closeServices(true);else if(e.target.closest('.tree-add-presentation,#quick-new-service,#create-meeting'))closeServices();},true);
document.addEventListener('pointerdown',e=>{if(!servicePicker.hidden&&!servicePicker.contains(e.target)&&!switcher.contains(e.target))closeServices();},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!servicePicker.hidden&&!document.querySelector('dialog[open]')){e.preventDefault();e.stopImmediatePropagation();closeServices(servicePicker.contains(document.activeElement)||document.activeElement===switcher);}},true);
get('browse-services').textContent='Search all services';get('browse-services').onclick=()=>{closeServices();get('services-dialog').showModal();};get('services-dialog').addEventListener('close',()=>{if(!document.querySelector('dialog[open]')&&document.activeElement===document.body)switcher.focus({preventScroll:true});});
const inlineManager=get('inline-services').firstElementChild,manager=get('services-dialog');for(const child of [...inlineManager.children])manager.insertBefore(child,serviceHeading);
if(get('service-search-label'))get('service-search-label').hidden=false;
get('create-meeting').onclick=newService.onclick;
const heading=document.querySelector('.deck-toolbar'),title=get('premium-presentation-title'),titleWrap=make('div','next-title-wrap');title.before(titleWrap);titleWrap.append(make('span','next-title-eyebrow','PRESENTATION'),title,get('deck-inline-name'));heading.prepend(titleWrap);const presentationActions=make('details','next-presentation-actions');presentationActions.append(make('summary','','Presentation actions'));for(const id of ['rename-deck','duplicate-deck','move-deck','delete-deck','archive-meeting']){const original=get(id);if(!original)continue;const proxy=button(original.textContent,'',()=>{closeServices();original.click();});proxy.removeAttribute('id');proxy.dataset.original=id;presentationActions.append(proxy);}servicePicker.append(presentationActions);const headingViews=make('div','next-heading-views'),slideCount=make('span','next-slide-count'),viewButtons=make('div','next-view-buttons'),canvasButton=button('','next-canvas-view',()=>{prefs.view='canvas';apply();}),gridButton=button('','next-grid-view',()=>{prefs.view='grid';apply();});canvasButton.textContent='Canvas';gridButton.textContent='All slides';viewButtons.append(canvasButton,gridButton);const gridGoSlot=make('div','next-grid-go'),gridLiveNotice=make('span','next-direct-indicator','Direct Live');gridLiveNotice.hidden=true;gridLiveNotice.title='Clicking a slide sends it straight to the audience';headingViews.append(slideCount,viewButtons,gridLiveNotice,gridGoSlot);heading.append(headingViews);
const toolbar=document.querySelector('#service-view>.toolbar'),addGroup=make('div','next-add-group');
addGroup.setAttribute('role','group');addGroup.setAttribute('aria-label','Add to presentation');addGroup.append(make('span','next-add-label','Add'));
const songsButton=button('Song','next-add-song',()=>window.AxiomPremium.openNewSong());songsButton.setAttribute('aria-haspopup','dialog');songsButton.setAttribute('aria-controls','premium-new-song');
for(const [node,text,label] of [[get('desk-add-text'),'Text','Add text'],[get('desk-add-media'),'Media','Add media'],[songsButton,'Song','Add song'],[get('desk-add-bible'),'Scripture','Add Scripture']]){
  node.textContent=text;node.ariaLabel=label;addGroup.append(node);
}toolbar.prepend(addGroup);
const editButton=button('','next-edit-slide',()=>editCurrentSlide());editButton.ariaLabel='Edit selected slide';editButton.setAttribute('aria-keyshortcuts','F2');editButton.append(icon('edit'));const duplicateButton=button('','next-duplicate-slide',()=>get('duplicate-slide').click());duplicateButton.ariaLabel='Duplicate selected slide';duplicateButton.append(icon('copy'));editButton.title='Edit selected slide (F2)';duplicateButton.title='Duplicate slide';const editTools=make('div','next-edit-tools');editTools.append(editButton,duplicateButton);toolbar.append(thumbLabel,editTools);
const addSection=get('desk-headers');labelIcon(addSection,'plus','Add section');current.append(addSection);
const privateLabel=make('span','next-private-label','ONLY YOU CAN SEE THIS');preview.querySelector('.section-heading').append(privateLabel);const artSpace=make('div','next-art-space');get('preview').before(artSpace);artSpace.append(get('preview'));const previewCaption=make('div','next-preview-caption'),steps=make('div','next-preview-steps');for(const [name,offset]of [['Previous slide',-1],['Next slide',1]]){const b=button(offset<0?'‹':'›','',()=>{const pages=refs(),at=pages.findIndex(r=>r.entryId===selectedEntry&&r.index===page),next=pages[Math.max(0,Math.min(pages.length-1,at+offset))];if(!next)return;selectedEntry=next.entryId;page=next.index;picked=null;anchor=null;selectedSlides.clear();draw();if(prefs.mode==='present'&&prefs.direct)go();});b.removeAttribute('id');b.ariaLabel=name;steps.append(b);}get('preview-label').before(previewCaption);previewCaption.append(get('preview-label'),steps);const canvasGoSlot=make('span','next-canvas-go'),outputControls=make('span','next-output-controls'),externalDisplay=get('open-output'),goLive=get('go-live');
goLive.before(canvasGoSlot);canvasGoSlot.append(outputControls);outputControls.append(externalDisplay,goLive);
goLive.replaceChildren(icon('play'),make('span','','Go live'),make('kbd','','Enter'));
labelIcon(externalDisplay,'display','Open external display');
const openExternal=externalDisplay.onclick;let displayWatch=0;
externalDisplay.onclick=()=>{const alreadyOpen=!!window.AxiomHasLiveOutput?.();openExternal?.call(externalDisplay);syncExternalDisplay();if(!alreadyOpen&&!goLive.hidden)goLive.focus({preventScroll:true});};
function syncExternalDisplay(){
  const opened=!!window.AxiomHasLiveOutput?.();
  outputControls.dataset.displayOpen=String(opened);goLive.hidden=!opened;externalDisplay.hidden=opened;displayStatus.hidden=!opened;
  externalDisplay.ariaLabel=externalDisplay.title='Open external display';
  if(opened&&!displayWatch)displayWatch=setInterval(syncExternalDisplay,500);
  if(!opened&&displayWatch){clearInterval(displayWatch);displayWatch=0;}
}
window.addEventListener('focus',syncExternalDisplay);
window.addEventListener('pagehide',()=>{if(displayWatch){clearInterval(displayWatch);displayWatch=0;}});


const streamDialog=make('dialog','asset-dialog next-stream-dialog'),streamHeader=make('div','asset-dialog-header');streamHeader.append(make('h2','','Streaming'),button('Close','next-stream-close',()=>streamDialog.close()));streamDialog.append(streamHeader);document.body.append(streamDialog);const streamPanel=get('program-streaming-panel');if(streamPanel){streamPanel.hidden=false;streamDialog.append(streamPanel);}
const production=make('div','next-production-tools');for(const [label,fn]of [['Video',()=>{get('desk-add-media').click();}],['Stream',()=>{const panel=get('program-streaming-panel');if(panel){panel.hidden=false;streamDialog.append(panel);streamDialog.showModal();}else notice('Live streaming is available in the desktop workspace.');}],['Record',()=>{if(window.AxiomRecorder)AxiomRecorder.open();else notice('Recording is available in the full desktop workspace.');}]]){const b=button(label,'next-production-'+label.toLowerCase(),fn);production.append(b);}program.querySelector('h2').hidden=false;
const liveBar=make('div','next-live-actions'),clearText=button('Clear text','next-clear-text',()=>program.querySelector('[aria-label="Clear text"]').click());liveBar.append(clearText,get('blackout'));origin.after(liveBar);const stateNote=make('p','next-route-note');route.after(stateNote);get('next-quick-scripture').append(make('kbd','','Space ×2'));
const inspector=make('section','next-slide-inspector'),inspectorHeading=make('h2','next-inspector-heading','Slide'),inspectorBody=make('div','next-inspector-body');
inspector.id='next-slide-inspector';inspectorHeading.id='next-inspector-heading';inspector.setAttribute('aria-labelledby',inspectorHeading.id);
const productionPanel=make('section','next-production-panel'),productionTitle=make('h2','next-inspector-heading','Production');productionPanel.id='next-production-panel';productionTitle.id='next-production-heading';productionPanel.setAttribute('aria-labelledby',productionTitle.id);productionPanel.append(productionTitle,production);
const designTab=button('Slide','next-design-tab',()=>openOperatorPanel('slide')),notesTab=button('Notes','next-notes-tab',()=>openOperatorPanel('notes')),timerTab=button('Timer','next-timer',()=>openOperatorPanel('timer')),productionTab=button('Production','next-production-tab',()=>openOperatorPanel('production'));
let operatorPanel=prefs.inspectorClosed?null:prefs.inspectorTab==='notes'?'notes':'slide';
const operatorButtons={slide:designTab,notes:notesTab,timer:timerTab,production:productionTab};
for(const [key,node,glyph,target] of [['slide',designTab,'canvas',inspector],['notes',notesTab,'notes',inspector],['timer',timerTab,'timer',timerPanel],['production',productionTab,'production',productionPanel]]){
  const name=node.textContent;node.classList.add('next-operator-icon');node.ariaLabel=node.title=name;
  labelIcon(node,glyph,name);node.setAttribute('aria-controls',target.id);rightRail.append(node);
}
timerPanel.querySelector('[data-clock-mode=elapsed]').textContent='Elapsed';
timerPanel.setAttribute('role','region');timerPanel.removeAttribute('aria-labelledby');timerPanel.setAttribute('aria-label','Service timer');
operator.id='next-operator';
const rightCollapse=button('','next-right-toggle',()=>{prefs.rightCollapsed=!prefs.rightCollapsed;apply();});
rightCollapse.classList.add('next-operator-icon');labelIcon(rightCollapse,'collapse','Toggle right pane');rightCollapse.setAttribute('aria-controls',operator.id);rightRail.prepend(rightCollapse);
const displayStatus=button('','next-external-status',()=>{if(window.AxiomHasLiveOutput?.())openExternal?.call(externalDisplay);syncExternalDisplay();});
displayStatus.classList.add('next-operator-icon');displayStatus.hidden=true;displayStatus.ariaLabel='External display is open. Focus display';displayStatus.title='External display open · click to focus';
labelIcon(displayStatus,'display','Display open');
const railStatus=make('span','next-compact-live'),railBlackout=button('','next-rail-blackout',()=>get('blackout').click());
railStatus.setAttribute('role','status');railBlackout.classList.add('next-operator-icon');labelIcon(railBlackout,'blackout','Blackout');rightRail.append(displayStatus,railStatus,railBlackout);
function openOperatorPanel(name){
  if(prefs.rightCollapsed){prefs.rightCollapsed=false;operatorPanel=name;rightPanels.scrollTop=0;apply();return;}
  operatorPanel=operatorPanel===name?null:name;rightPanels.scrollTop=0;paintOperator();paintInspector();
}
function paintOperator(){
  const collapsed=!!prefs.rightCollapsed,onAir=!!live.slide&&!live.black;
  document.body.classList.toggle('next-right-collapsed',collapsed);operator.hidden=collapsed;
  rightCollapse.ariaLabel=rightCollapse.title=collapsed?'Expand right pane':'Collapse right pane';rightCollapse.setAttribute('aria-expanded',String(!collapsed));
  railStatus.hidden=railBlackout.hidden=!collapsed;
  railStatus.textContent=onAir?'LIVE':'OFF';railStatus.setAttribute('aria-label',onAir?'On air':'Output is black');railStatus.dataset.state=onAir?'live':'off';
  railBlackout.ariaLabel=railBlackout.title=live.black?'Restore live output':'Blackout';railBlackout.setAttribute('aria-pressed',String(!!live.black));
  const presentMode=prefs.mode==='present';designTab.disabled=presentMode;designTab.title=presentMode?'Slide editing is available in Prepare':'Slide';
  if(presentMode&&operatorPanel==='slide')operatorPanel='notes';
  for(const [key,node] of Object.entries(operatorButtons))node.setAttribute('aria-expanded',String(!collapsed&&operatorPanel===key));
  inspector.hidden=operatorPanel!=='slide'&&operatorPanel!=='notes';timerPanel.hidden=operatorPanel!=='timer';productionPanel.hidden=operatorPanel!=='production';
  inspectorHeading.textContent=operatorPanel==='notes'?'Notes':'Slide';
}
function editCurrentSlide(ref=null){
  if(!project||prefs.mode!=='prepare')return;
  if(ref&&!refs().some(item=>item.key===ref.key))return;
  if(ref&&currentRef(refs())?.key!==ref.key){
    const savedSelecting=selecting;selecting=false;selectRef(ref,{});selecting=savedSelecting;
  }
  const active=slide();if(!active)return;
  get('editor').open=false;prefs.rightCollapsed=false;operatorPanel='slide';rightPanels.scrollTop=0;apply();
  (active.kind==='text'?textInput:moreFormatting).focus({preventScroll:true});
}
canvas.addEventListener('dblclick',e=>{
  const ref=target(e.target);if(!ref||prefs.mode!=='prepare'||document.body.dataset.nextDirectGrid==='true')return;
  e.preventDefault();e.stopImmediatePropagation();editCurrentSlide(ref);
},true);
document.addEventListener('keydown',e=>{
  if(e.key!=='F2'||e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey||e.target.closest?.('input,textarea,select,[contenteditable=true]')||document.querySelector('dialog[open]'))return;
  if(prefs.mode!=='prepare')return;e.preventDefault();editCurrentSlide(e.target instanceof Element?target(e.target):null);
});
const slideContext=make('p','next-slide-context');slideContext.id='next-slide-context';
const moreFormatting=button('More formatting','next-more-formatting',()=>{get('editor').open=true;get('edit-title').focus();});
const textLabel=make('label','','Slide text'),textInput=make('textarea');textInput.id='next-slide-text';textInput.rows=3;textInput.ariaLabel='Slide text';textInput.oninput=()=>{if(slide())mutate(()=>slide().text=textInput.value);};textLabel.append(textInput);const sizeRow=make('label','next-type-options','Size'),sizeOut=make('output'),sizeInput=make('input');sizeInput.id='next-slide-size';sizeInput.type='range';sizeInput.min=10;sizeInput.max=150;sizeInput.ariaLabel='Slide text size';sizeInput.oninput=()=>{if(slide())mutate(()=>slide().font=Number(sizeInput.value));};sizeRow.append(sizeOut,sizeInput);const fontRow=make('label','next-font-option','Font'),fontInput=make('select');fontInput.id='next-slide-font';fontInput.ariaLabel='Slide font';for(const family of ['Sora','Inter','Manrope','DM Sans','Georgia','Segoe UI','Arial'])fontInput.append(new Option(family,family));fontInput.onchange=()=>{if(slide())mutate(()=>{const s=slide();s.typographyScale??=s.fontFamily==='Sora'?'concept':'classic';s.fontFamily=fontInput.value;});};fontRow.append(fontInput);const notesLabel=make('label','','Slide notes'),notesInput=make('textarea');notesInput.id='next-slide-notes';notesInput.ariaLabel='Slide notes';notesInput.rows=5;notesInput.maxLength=4000;notesInput.oninput=()=>{if(prefs.mode==='prepare'&&slide())mutate(()=>slide().notes=notesInput.value);};notesLabel.append(notesInput);const swatchLabel=make('span','next-inspector-label','Background'),swatches=make('div','next-background-swatches');
const templates=[{id:'dawn',name:'Dawn',bg:'#382749',fg:'#f5eadc'},{id:'grove',name:'Still waters',bg:'#1b3832',fg:'#f6eede'},{id:'night',name:'After hours',bg:'#192334',fg:'#e4eaf6'},{id:'paper',name:'Warm paper',bg:'#e9dfce',fg:'#3a302d'},{id:'slate',name:'Slate',bg:'#26313d',fg:'#e6edf3'}];
function applyTemplate(preset){if(!slide()||slide().kind!=='text'){notice('Select a text slide to apply a background.');return;}mutate(()=>{const s=slide();Object.assign(s,{design:preset.id,bg:preset.bg,fg:preset.fg,fontFamily:'Sora',typographyScale:'concept',fontWeight:500,lineHeight:1.2,letterSpacing:-2,align:'center'});delete s.motion;delete s.bgImage;});}
for(const preset of templates){const b=button('','',()=>applyTemplate(preset));b.removeAttribute('id');b.dataset.style=preset.id;b.ariaLabel=preset.name+' background';b.title=preset.name;swatches.append(b);}inspectorBody.append(fontRow,textLabel,sizeRow,swatchLabel,swatches,moreFormatting,notesLabel);inspector.append(inspectorHeading,slideContext,inspectorBody);rightPanels.append(inspector,timerPanel,productionPanel);parityInspector=inspector;
const songsDialog=make('dialog','asset-dialog next-songs-dialog'),songsHead=make('div','asset-dialog-header');songsDialog.id='next-songs-dialog';songsHead.append(make('h2','','Song lyrics'),button('Close','next-songs-close',()=>songsDialog.close()));songsDialog.append(songsHead,document.querySelector('.desk-playlists'));document.body.append(songsDialog);document.addEventListener('contextmenu',e=>{const menu=document.querySelector('.premium-context');if(menu)(songsDialog.open&&songsDialog.contains(e.target)?songsDialog:document.body).append(menu);},true);songsDialog.addEventListener('close',()=>{const menu=songsDialog.querySelector('.premium-context');if(menu){menu.hidden=true;document.body.append(menu);}});
const libTabs=make('div','next-library-tabs'),backgroundTab=button('Backgrounds','next-library-backgrounds',()=>{prefs.libraryTab='backgrounds';apply();}),contentTab=button('Library','next-library-content',()=>{prefs.libraryTab='content';apply();});libTabs.append(contentTab,backgroundTab);const templateLibrary=make('div','next-template-library');templateLibrary.id='next-template-library';for(const preset of templates){const b=button('','',()=>applyTemplate(preset));b.removeAttribute('id');b.className='next-template-card';b.ariaLabel='Apply '+preset.name+' background';const sample=make('div','stage');renderSlide(sample,{...State.newSlide('Your next\ngreat moment.'),title:preset.name,design:preset.id,bg:preset.bg,fg:preset.fg,fontFamily:'Sora',fontWeight:500,lineHeight:1.2,letterSpacing:-2,font:48});b.append(sample,make('span','',preset.name),make('small','','FREE'));templateLibrary.append(b);}for(const preset of AxiomMotion.styles){const b=button('','',()=>{if(slide()?.kind!=='text')return notice('Select a text slide first.');mutate(()=>{Object.assign(slide(),{motion:preset.id,bg:preset.bg,fg:'#f4edf6',fontFamily:'Sora',typographyScale:'concept',fontWeight:500,lineHeight:1.2,align:'center'});delete slide().design;delete slide().bgImage;});});b.removeAttribute('id');b.className='next-template-card';b.ariaLabel='Apply '+preset.name+' motion background';const sample=make('div','stage');renderSlide(sample,{...State.newSlide('Your next\ngreat moment.'),motion:preset.id,bg:preset.bg,fontFamily:'Sora',fontWeight:500,lineHeight:1.2,font:48});b.append(sample,make('span','',preset.name),make('small','','FREE · MOTION'));templateLibrary.append(b);}document.querySelector('.desk-library-heading').after(libTabs,templateLibrary);
function paintInspector(){const s=slide(),notes=operatorPanel==='notes',canFormat=s?.kind==='text';slideContext.textContent=s?(s.title||'Slide '+(page+1)):'No slide selected';slideContext.title=slideContext.textContent;for(const el of [textLabel,sizeRow,fontRow,swatchLabel,swatches])el.hidden=notes||!canFormat;moreFormatting.hidden=notes||!s;editButton.disabled=!s;notesLabel.hidden=!notes;notesInput.readOnly=prefs.mode==='present';for(const el of [textInput,sizeInput,fontInput,notesInput])el.disabled=!s;if(document.activeElement!==textInput)textInput.value=s?.text||'';if(document.activeElement!==notesInput)notesInput.value=s?.notes||'';sizeInput.value=s?.font||44;sizeOut.textContent=String(s?.font||44);const family=s?.fontFamily||'Sora';if(!Array.from(fontInput.options).some(option=>option.value===family))fontInput.append(new Option(family,family));fontInput.value=family;for(const b of swatches.children)b.setAttribute('aria-pressed',String(s?.design===b.dataset.style));}
function conceptSync(){if(!project)return;const all=refs(),inCanvas=prefs.mode==='prepare'&&prefs.view!=='grid';document.body.dataset.nextView=inCanvas?'canvas':'grid';document.body.classList.toggle('next-focused',!!prefs.focused);focusButton.setAttribute('aria-pressed',String(!!prefs.focused));focusButton.textContent=prefs.focused?'Exit focus mode':'Focus mode';document.body.dataset.nextLibraryTab=prefs.libraryTab||'content';canvasButton.setAttribute('aria-pressed',String(inCanvas));gridButton.setAttribute('aria-pressed',String(!inCanvas));slideCount.textContent=all.length+' slides · 16:9';preview.querySelector('h2').textContent=inCanvas?'Editing slide':'Preview';stateNote.textContent=prefs.direct?'Click a slide to send it straight to Live.':'Select a slide to preview it privately.';clearText.disabled=!live.slide;clearText.setAttribute('aria-pressed',String(!!live.clearText));backgroundTab.setAttribute('aria-pressed',String(prefs.libraryTab==='backgrounds'));contentTab.setAttribute('aria-pressed',String(prefs.libraryTab!=='backgrounds'));for(const proxy of presentationActions.querySelectorAll('[data-original]'))proxy.textContent=get(proxy.dataset.original).textContent;const directGrid=!!prefs.direct&&!inCanvas;document.body.dataset.nextDirectGrid=String(directGrid);stateNote.hidden=!directGrid;gridLiveNotice.hidden=!directGrid;paintOperator();paintInspector();paintGridDensity();}
window.addEventListener('axiom-editor-change',()=>{decorateSelection();conceptSync();});window.addEventListener('axiom-output-change',conceptSync);window.addEventListener('axiom-recording-change',()=>{const active=!!window.AxiomRecorder?.active();get('next-production-record').classList.toggle('recording',active);productionTab.classList.toggle('recording',active);productionTab.ariaLabel=active?'Production, recording':'Production';});

window.addEventListener('resize',apply);
window.AxiomNext={mode,apply,openQuick,lookup,refs,removeSelected,get picked(){return picked||new Set();}};sync();
})();
