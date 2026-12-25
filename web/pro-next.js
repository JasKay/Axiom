/* Approved Axiom Pro workspace, connected to the persistent studio/output engine. */
(()=>{'use strict';
const get=id=>document.getElementById(id),make=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;},button=(text,id,fn)=>{const n=make('button','next-button',text);n.id=id;n.type='button';n.onclick=fn;return n;};
const main=document.querySelector('.app-layout>main'),sidebar=document.querySelector('.app-layout>.sidebar'),dock=document.querySelector('.app-layout>.inspector'),header=document.querySelector('.app-header'),canvas=document.querySelector('.desk-canvas'),preview=document.querySelector('.preview-monitor'),program=document.querySelector('.output-monitor'),slot=document.querySelector('.premium-monitor-slot'),library=get('library-view');
let parityInspector=null;let prefs={mode:'prepare',collapsed:false,thumb:200,gridColumns:4,direct:false},scope='',anchor=null,picked=null,selecting=false;
try{prefs={...prefs,...JSON.parse(localStorage.getItem('axiom-pro-layout-v5')||'{}')};}catch{}
prefs.mode='prepare';if(!prefs.unifiedDesk){prefs.unifiedDesk=true;prefs.direct=false;}prefs.thumb=Math.max(130,Math.min(230,Number(prefs.thumb)||164));document.body.classList.add('pro-next');
const persist=()=>{try{localStorage.setItem('axiom-pro-layout-v5',JSON.stringify(prefs));}catch{}};
const switcher=button('Services','next-service-switch',toggleServices);
const serviceHeading=document.querySelector('.app-header>.page-heading');if(serviceHeading)get('services-dialog').append(serviceHeading);const newService=get('quick-new-service'),createService=newService.onclick;newService.onclick=()=>{if(!project||project.services.length>=100){createService?.();return;}createService?.();get('services-dialog').showModal();selectEditable(get('view-title'));};get('view-title').addEventListener('keydown',e=>{if(e.key==='Enter')setTimeout(()=>get('services-dialog').close(),0);});
const current=make('div','next-current'),running=make('nav','next-running');running.setAttribute('aria-label','Running order');current.append(running);sidebar.insertBefore(current,sidebar.querySelector('#team-view'));
const resources=make('nav','next-resources');
const railButtons=[
  [switcher,'folder','Services'],
  [button('Add','next-add',()=>toggleSidebar('add')),'plus','Add'],
  [button('Songs','next-songs',()=>toggleSidebar('songs')),'song','Songs'],
  [button('Bible','next-bible',()=>toggleSidebar('bible')),'book','Bible'],
  [button('Assets','next-assets',()=>toggleSidebar('assets')),'image','Assets'],
  [button('Messages','next-open-messages',()=>toggleSidebar('messages')),'message','Messages']
];
const team=get('team-view');
function openMessages(){openSidebar('messages');}
const purpose=make('div','next-purpose');purpose.id='next-purpose';document.querySelector('.deck-toolbar').after(purpose);
const work=make('div','next-edit-canvas');work.id='next-edit-canvas';canvas.before(work);work.append(preview);
const sequence=make('div','next-sequence next-page-actions'),selection=make('span','next-selection-count');selection.id='next-selection-count';selection.setAttribute('aria-live','polite');const select=button('Select pages','next-select',()=>{if(prefs.mode!=='prepare')return;const active=currentRef(refs());selecting=!selecting&&!picked;picked=selecting?new Set(active?[active.key]:[]):null;anchor=selecting?(active?.key||null):null;decorateSelection();conceptSync();}),movePages=button('Move to…','next-move-pages',()=>openPageMove()),del=button('Delete','next-delete',()=>removeSelected()),undo=button('Undo','next-undo',()=>historyStep(false)),thumb=make('input');thumb.id='next-slides-per-row';thumb.type='range';thumb.min=1;thumb.max=5;thumb.step=1;thumb.value=prefs.gridColumns||4;thumb.ariaLabel='Slides per row';
const thumbLabel=make('label','next-grid-density','Slides per row'),gridDensityValue=make('output');gridDensityValue.setAttribute('for',thumb.id);thumbLabel.append(thumb,gridDensityValue);
thumb.oninput=()=>{prefs.gridColumns=Number(thumb.value);const layout=get('presentation-layout');if(layout.value!=='thumbnails'){layout.value='thumbnails';layout.dispatchEvent(new Event('change',{bubbles:true}));}paintGridDensity();persist();};
let fitGridFrame=0;
function refitGrid(){
 cancelAnimationFrame(fitGridFrame);fitGridFrame=requestAnimationFrame(()=>{
  for(const stage of canvas.querySelectorAll('.stage'))window.AxiomFitDeskText?.(stage);
 });
}
function paintGridDensity(){
  const active=document.body.dataset.nextView==='grid';thumbLabel.hidden=!active;if(!active)return;
  const sideClosed=Number(!!prefs.rightCollapsed)+Number(document.body.classList.contains('next-sidebar-collapsed'));
  const available=canvas.clientWidth?Math.floor((canvas.clientWidth-18)/87):5+sideClosed;
  const max=Math.max(1,Math.min(5+sideClosed,available)),count=Math.max(1,Math.min(max,Number(prefs.gridColumns)||4));
  thumb.max=max;thumb.value=count;gridDensityValue.textContent=String(count);canvas.style.setProperty('--next-grid-columns',String(count));refitGrid();
}
if(window.ResizeObserver)new ResizeObserver(paintGridDensity).observe(canvas);
const sectionActions=make('details','next-section-actions'),sectionLabel=make('summary','','Section'),sectionMenu=make('div','next-section-menu');sectionActions.append(sectionLabel,sectionMenu);for(const id of ['duplicate-item','move-item','remove-item'])sectionMenu.append(get(id));sectionMenu.addEventListener('click',e=>{if(e.target.closest('button'))sectionActions.open=false;});sequence.id='next-page-actions';sequence.hidden=true;sequence.setAttribute('role','group');sequence.setAttribute('aria-label','Slide actions');
const formatSelection=button('Slide properties','next-format-selection',()=>{closePageActions();editCurrentSlide();});
sequence.append(selection,formatSelection,select,movePages,del,undo,sectionActions);document.body.append(sequence);
const programTitle=program.querySelector('h2');programTitle.lastChild.textContent='Live output';programTitle.hidden=false;const origin=make('p','next-live-origin');origin.id='next-live-origin';program.querySelector('.program-frame').after(origin);
const route=make('div','next-route'),previewRoute=button('Preview first','next-preview-route',()=>{prefs.direct=false;apply();}),directRoute=button('Direct Live','next-direct-route',()=>{prefs.direct=true;apply();});route.setAttribute('role','group');route.setAttribute('aria-label','Output mode');route.append(previewRoute,directRoute);
const timerPanel=document.querySelector('.desk-countdown');
const operator=make('div','next-operator'),monitors=make('div','next-operator-monitors'),rightPanels=make('div','next-right-panels'),rightRail=make('nav','next-right-rail');
rightRail.setAttribute('aria-label','Operator tools');monitors.id='next-live-panel';monitors.setAttribute('aria-label','Live output');operator.append(monitors,rightPanels);dock.prepend(operator,rightRail);
// Keep the original View/Timer controls and event paths available to accessibility and settings.
const advanced=make('details','next-monitor-options');advanced.append(make('summary','','Monitor options'),slot);monitors.append(advanced,program);slot.append(preview);advanced.open=false;
const originalView=setView;setView=function(next){if(next==='team'){openMessages();return;}if(next==='library'){openSidebar('assets');return;}if(next==='bible'){openSidebar('bible');return;}return originalView(next);};
function refs(){if(!project)return [];return AxiomPresentations.entries(service()).flatMap(e=>{const content=project.library.find(i=>i.id===e.itemId);return (content?.slides||[]).map((slide,index)=>({key:e.id+'|'+slide.id,entryId:e.id,slideId:slide.id,index,slide}));});}
function target(el,byKey){const b=el.closest('.slide-card,.desk-group-slides>button'),group=b?.closest('.desk-group');if(!b||!group)return null;const key=group.dataset.entryId+'|'+b.dataset.slideId;return byKey?byKey.get(key):refs().find(x=>x.key===key);}
function currentRef(list){return list.find(r=>r.entryId===selectedEntry&&r.index===page);}
function selectionRefs(list){return picked?list.filter(r=>picked.has(r.key)):[currentRef(list)].filter(Boolean);}
function chosenSlides(){return selectionRefs(refs());}
function changeSlides(update,accept=()=>true,{announce=true}={}){
  if(prefs.mode!=='prepare')return false;
  const chosen=chosenSlides(),eligible=chosen.filter(r=>accept(r.slide));
  if(!eligible.length){notice(chosen.length?'No compatible slides selected.':'Select a slide first.');return false;}
  const serviceNow=service(),entries=new Map(serviceNow.entries.map(e=>[e.id,e]));
  const sources=new Map(project.library.map(i=>[i.id,i])),uses=new Map();
  for(const plan of project.services)for(const entry of plan.entries)uses.set(entry.itemId,(uses.get(entry.itemId)||0)+1);
  for(const list of project.playlists||[])for(const id of list.itemIds)uses.set(id,(uses.get(id)||0)+1);
  const grouped=new Map();
  for(const r of eligible){if(!grouped.has(r.entryId))grouped.set(r.entryId,[]);grouped.get(r.entryId).push(r);}
  const work=[...grouped].map(([entryId,slides])=>{
    const entry=entries.get(entryId),source=sources.get(entry.itemId);
    return {entry,source,shared:uses.get(entry.itemId)>1,slides};
  });
  if(work.reduce((n,g)=>n+Number(g.shared),project.library.length)>3000){notice('The content library is full.');return false;}
  mutate(()=>{for(const g of work){
    const item=g.shared?{...clone(g.source),id:State.uid()}:g.source;
    if(g.shared){project.library.push(item);g.entry.itemId=item.id;}
    for(const r of g.slides)update(item.slides[r.index]);
  }});
  if(announce)notice('Updated '+eligible.length+' '+(eligible.length===1?'slide':'slides')+(chosen.length>eligible.length?' · '+(chosen.length-eligible.length)+' incompatible skipped':'')+' · Undo available');
  return true;
}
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
  formatSelection.disabled=!editing||!n;select.disabled=!editing||!list.length;movePages.disabled=del.disabled=!editing||!n;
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
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='a'){e.preventDefault();e.stopImmediatePropagation();picked=new Set(refs().map(x=>x.key));decorateSelection();conceptSync();}
  if(e.key==='Escape'&&(selecting||picked))cancelPageSelection(e);
},true);
function cancelPageSelection(event){
  event.preventDefault();event.stopImmediatePropagation();
  selecting=false;picked=null;anchor=null;decorateSelection();conceptSync();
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
  if(!r&&!group&&!history.length)return;
  event.preventDefault();event.stopImmediatePropagation();
  if(r&&!selectionRefs(refs()).some(item=>item.key===r.key)){
    const wasSelecting=selecting;selecting=false;selectRef(r,{});selecting=wasSelecting;
  }
  if(group&&!r&&selectedEntry!==group.dataset.entryId){
    picked=null;selecting=false;anchor=null;selectedEntry=group.dataset.entryId;page=0;draw();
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
sequence.addEventListener('click',e=>{if(e.target.closest('button')&&e.target!==formatSelection)closePageActions(!document.querySelector('dialog[open]'));});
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
 const inCanvas=prefs.mode==='prepare'&&prefs.view!=='grid';syncExternalDisplay();advanced.open=!inCanvas;if(inCanvas)work.append(preview);else slot.append(preview);preview.hidden=false;program.hidden=false;if(program.parentElement!==monitors)monitors.append(program);purpose.replaceChildren(make('strong','',prefs.mode==='prepare'?'Prepare privately':'Present the room'),make('span','',prefs.mode==='prepare'?'Changes stay private until Go live.':prefs.direct?'Click a slide to send it straight to Live. Modifier-clicks select privately.':'Choose a cue, check Preview, then Go live.'));decorateSelection();if(parityInspector)conceptSync();persist();requestAnimationFrame(()=>{window.AxiomFitDeskText(get('preview'));window.AxiomFitDeskText(get('live-preview'));});}
let draggingRun=null,lastRunningSelection=null;
const collapsedRunning=new Set();
function findRun(id){return [...running.querySelectorAll('.next-running-item')].find(n=>n.dataset.entryId===id);}
function moveRun(source,target){
  if(!source||!target||source===target)return;
  mutate(()=>AxiomPresentations.moveRunning(service(),project.library,source,target));
  findRun(source)?.focus({preventScroll:true});
}
function renameRun(entry,content,label){
  if(prefs.mode!=='prepare')return;
  const row=label.parentElement,form=make('form','next-running-rename'),input=make('input'),saveName=button('Save','',()=>{});
  saveName.removeAttribute('id');saveName.type='submit';input.value=content.title;input.maxLength=100;input.required=true;input.ariaLabel=content.sectionLevel===2?'Sub-header name':'Header name';
  form.append(input,saveName);row.append(form);for(const child of row.children)if(child!==form)child.hidden=true;
  input.focus();input.select();
  form.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();paintRunning();findRun(entry.id)?.focus({preventScroll:true});}};
  form.onsubmit=e=>{
    e.preventDefault();const name=input.value.trim();if(!name){input.focus();return;}
    const shared=project.services.some(s=>s.entries.some(other=>other.id!==entry.id&&other.itemId===content.id));
    if(shared&&project.library.length>=3000)return notice('The content library is full.');
    if(name!==content.title)mutate(()=>{
      if(shared){const fork={...clone(content),id:State.uid(),title:name};project.library.push(fork);entry.itemId=fork.id;}
      else content.title=name;
    });
    else paintRunning();
    findRun(entry.id)?.focus({preventScroll:true});
  };
}
function paintRunning(){
  const focused=running.contains(document.activeElement)?document.activeElement.dataset.entryId:null;
  running.replaceChildren();
  const entries=AxiomPresentations.entries(service()),groups=AxiomPresentations.runningGroups(service(),project.library);
  const headerRows=groups.flatMap(group=>group.header?[group.header]:[]);
  const items=new Map(project.library.map(content=>[content.id,content]));
  const subRows=entries.filter(entry=>items.get(entry.itemId)?.sectionHeader&&items.get(entry.itemId)?.sectionLevel===2);
  get('desk-subheaders').disabled=!headerRows.length;
  get('desk-subheaders').title=headerRows.length?'Add sub-header':'Add a header first';
  if(lastRunningSelection!==selectedEntry){
    const selected=groups.find(group=>group.children.some(entry=>entry.id===selectedEntry));
    if(selected?.header)collapsedRunning.delete(selected.header.id);
    lastRunningSelection=selectedEntry;
  }
  for(const [groupIndex,group] of groups.entries()){
    if(!group.header&&!group.children.length)continue;
    const host=make('div','next-running-group'+(group.header?' is-sectioned':''));host.setAttribute('role','group');
    if(group.header)host.setAttribute('aria-label',items.get(group.header.itemId)?.title||'Header');
    const body=make('div','next-running-children');
    body.id='next-running-group-'+groupIndex;
    running.append(host);
    let subsection=null;
    for(const entry of group.header?[group.header,...group.children]:group.children){
      const content=items.get(entry.itemId),header=entry===group.header,subheader=content?.sectionHeader===true&&content.sectionLevel===2,index=entries.indexOf(entry);
      const b=button('','',()=>{
        picked=null;anchor=null;selecting=false;selectedEntry=entry.id;page=0;selectedSlides.clear();draw();
        const section=canvas.querySelector('.desk-group[data-entry-id="'+CSS.escape(entry.id)+'"]');
        if(section){
          if(document.body.dataset.nextView==='grid'){const top=section.getBoundingClientRect().top-canvas.getBoundingClientRect().top+canvas.scrollTop;canvas.scrollTo({top:Math.max(0,top),behavior:'instant'});}
          else section.querySelector('.slide-card,.desk-group-slides>button')?.scrollIntoView({block:'nearest',inline:'nearest'});
        }
      });
      b.removeAttribute('id');b.className='next-running-item';b.dataset.entryId=entry.id;
      b.draggable=prefs.mode==='prepare';b.setAttribute('aria-keyshortcuts','Alt+ArrowUp Alt+ArrowDown');
      b.ariaLabel=content?.title||(subheader?'Sub-header':header?'Header':'Cue');b.title=b.ariaLabel+' · Drag to reorder';
      const grip=make('i','next-running-grip','⠿');grip.setAttribute('aria-hidden','true');
      b.append(grip,make('span','',b.ariaLabel));
      if(!header&&!subheader)b.append(make('small','',String(content?.slides.length||0)));
      const row=make('div','next-running-row'+(header?' next-running-header':group.header?' next-running-child':'')+(subheader?' next-running-subheader':subsection?' next-running-subcue':''));
      if(header){
        const disclosure=button('','next-running-disclosure-'+groupIndex,()=>{
          if(collapsedRunning.has(entry.id))collapsedRunning.delete(entry.id);else collapsedRunning.add(entry.id);
          paintRunning();get(disclosure.id)?.focus({preventScroll:true});
        });
        disclosure.className='next-running-disclosure';disclosure.append(icon('chevron'));
        const expanded=!collapsedRunning.has(entry.id);
        disclosure.setAttribute('aria-expanded',String(expanded));disclosure.setAttribute('aria-controls',body.id);
        disclosure.title=disclosure.ariaLabel=(expanded?'Collapse ':'Expand ')+b.ariaLabel;
        row.append(disclosure);body.hidden=!expanded;host.append(row);
      }else if(subheader){
        subsection=make('div','next-running-subsection');
        subsection.setAttribute('role','group');subsection.setAttribute('aria-label',b.ariaLabel);
        subsection.append(row);body.append(subsection);
      }else (subsection||body).append(row);
      row.append(b);
      if((header||subheader)&&content&&prefs.mode==='prepare'){
        const rename=button('','',()=>renameRun(entry,content,b));rename.removeAttribute('id');
        rename.className='next-running-rename-trigger';rename.append(icon('edit'));rename.ariaLabel=rename.title='Rename '+b.ariaLabel;
        row.append(rename);
      }
      b.setAttribute('aria-current',entry.id===selectedEntry?'true':'false');
      b.ondragstart=e=>{if(prefs.mode!=='prepare')return e.preventDefault();draggingRun=entry.id;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('application/x-axiom-running-order',entry.id);};
      b.ondragover=e=>{if(draggingRun&&draggingRun!==entry.id){e.preventDefault();e.dataTransfer.dropEffect='move';b.classList.add('sidebar-drop-target');}};
      b.ondragleave=()=>b.classList.remove('sidebar-drop-target');
      b.ondrop=e=>{if(!draggingRun)return;e.preventDefault();const source=e.dataTransfer.getData('application/x-axiom-running-order');if(source===draggingRun){const headingTarget=header&&!headerRows.some(row=>row.id===source);if(headingTarget){collapsedRunning.delete(entry.id);mutate(()=>AxiomPresentations.moveRunning(service(),project.library,source,entry.id,false));findRun(source)?.focus({preventScroll:true});}else moveRun(source,entry.id);}draggingRun=null;b.classList.remove('sidebar-drop-target');};
      b.ondragend=()=>{draggingRun=null;for(const row of running.querySelectorAll('.sidebar-drop-target'))row.classList.remove('sidebar-drop-target');};
      b.onkeydown=e=>{
        if(prefs.mode!=='prepare')return;
        if((header||subheader)&&content&&e.key==='F2'){e.preventDefault();e.stopPropagation();renameRun(entry,content,b);return;}
        if(!e.altKey||!['ArrowUp','ArrowDown'].includes(e.key))return;
        e.preventDefault();e.stopPropagation();
        const offset=e.key==='ArrowUp'?-1:1,rows=header?headerRows:subheader?subRows:entries,at=header||subheader?rows.indexOf(entry):index;
        moveRun(entry.id,rows[at+offset]?.id);
      };
    }
    host.append(body);
  }
  if(!entries.length)running.append(make('p','sidebar-empty','Nothing in this presentation yet.'));
  if(focused)findRun(focused)?.focus({preventScroll:true});
}
function sync(){if(!project)return;get('browse-services').parentElement.hidden=project.services.filter(s=>!window.AxiomProMode||AxiomProMode.visible(s)).length<=5;const next=service().id+'|'+service().activeDeckId;if(next!==scope){scope=next;picked=null;anchor=null;selecting=false;}paintRunning();sidebarTools.paintSongs();decorateSelection();apply();}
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
function showVerse(s,translation,goLive){if(goLive){live={serviceId:service().id,slide:clone(s),black:false,clearText:false,revision:State.uid()};liveCursor=null;send();}else{const record=project.library.find(i=>i.contentType==='scripture-quick'&&i.slides[0]?.text===s.text&&i.slides[0]?.footer===s.footer&&i.slides[0]?.scriptureTheme===s.scriptureTheme);mutate(()=>{let content=record;if(!content){content={id:State.uid(),title:s.title,contentType:'scripture-quick',slides:[{...clone(s),id:State.uid()}]};project.library.push(content);}let entry=AxiomPresentations.entries(service()).find(e=>e.itemId===content.id);if(!entry)entry=AxiomPresentations.attach(service(),content.id,State.uid,service().activeDeckId,{entryId:editorInsertTarget().entryId});selectedEntry=entry.id;page=0;});}quick.close();}
function paintResults(){resultHost.replaceChildren();answer?.verses.slice(0,12).forEach((v,i)=>{const b=button('','',()=>showVerse(State.scriptureSlide(v,answer.translation),answer.translation,prefs.direct));b.removeAttribute('id');b.className='next-quick-verse';b.setAttribute('aria-pressed',String(i===highlight));b.disabled=answer.canPresent===false;b.append(make('strong','',v.reference+' · '+answer.translation),make('span','',v.text));resultHost.append(b);});}
async function search(){const q=query.value.trim(),v=edition.value,id=++revision;answer=null;highlight=0;resultHost.replaceChildren();if(q.length<3)return null;status.textContent='Finding '+v+'…';try{const response=await lookup(v,q);if(id!==revision||q!==query.value.trim()||v!==edition.value||!quick.open)return null;answer=response;answerQuery=q;paintResults();status.textContent=answer.verses.length?answer.canPresent===false?'This connection supports search preview only. Import an authorised edition for presentation.':'Enter '+(prefs.direct?'goes Live':'previews')+' · Space twice goes Live.':'No matches. Try a reference or a shorter phrase.';return answer;}catch(e){if(id===revision)status.textContent=e.message;return null;}}
async function sendQuick(force){clearTimeout(timer);const q=query.value.trim(),v=edition.value,result=answer||await search();if(!result||result.canPresent===false||!result.verses.length||q!==query.value.trim()||v!==edition.value||!quick.open)return;showVerse(State.scriptureSlide(result.verses[highlight]||result.verses[0],v),v,force||(prefs.direct&&prefs.mode==='present'));}
query.oninput=()=>{revision++;clearTimeout(timer);if(answer&&answerQuery===query.value.trim())return;answer=null;timer=setTimeout(search,160);};edition.onchange=()=>{answer=null;revision++;search();};query.onkeydown=e=>{if(e.isComposing||e.ctrlKey||e.metaKey||e.altKey)return;if(e.key===' '){const now=performance.now();if(querySpace!==null&&now-querySpace<350){e.preventDefault();query.value=query.value.trimEnd();querySpace=null;sendQuick(true);return;}querySpace=now;return;}querySpace=null;if(e.key==='Enter'){e.preventDefault();sendQuick(false);}if(['ArrowDown','ArrowUp'].includes(e.key)&&answer?.verses.length){e.preventDefault();const length=Math.min(12,answer.verses.length);highlight=(highlight+(e.key==='ArrowDown'?1:-1)+length)%length;paintResults();}};
quick.addEventListener('close',()=>{revision++;answer=null;clearTimeout(timer);});document.addEventListener('keydown',e=>{if(e.defaultPrevented||e.repeat||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||document.querySelector('dialog[open]')||e.target.closest('input,textarea,select,[contenteditable=true],button:not(.slide-card):not(.desk-group-slides>button),a')){space=null;return;}if(e.key!==' '){space=null;return;}e.preventDefault();const now=performance.now();if(space!==null&&now-space<350)openQuick();else space=now;},true);
function motionBackgrounds(){if(!get('backgrounds-dialog').open)return;const grid=get('background-grid');if(grid.querySelector('[data-next-motion]'))return;for(const preset of AxiomMotion.styles){const card=button('','',()=>{const selectedOnly=get('background-scope').value==='page';const pages=selectedOnly?chosenSlides().map(r=>r.slide).filter(isText):service().entries.flatMap(e=>project.library.find(i=>i.id===e.itemId)?.slides||[]).filter(isText);if(!pages.length){get('background-status').textContent='Select a text slide first.';return;}const change=s=>setSlideBackground(s,{motion:preset.id,bg:preset.bg});if(selectedOnly){if(!changeSlides(change,isText,{announce:false}))return;}else mutate(()=>pages.forEach(change));get('backgrounds-dialog').close();});card.removeAttribute('id');card.className='background-card';card.dataset.nextMotion=preset.id;card.ariaLabel='Apply '+preset.name+' motion background';const stage=make('span','background-sample stage');stage.dataset.motion=preset.id;stage.textContent='Aa';card.append(stage,make('strong','',preset.name),make('small','','Free · Motion'));grid.append(card);}}
window.addEventListener('axiom-asset-open',e=>{if(e.detail==='backgrounds')motionBackgrounds();});window.addEventListener('axiom-project-change',motionBackgrounds);
// The approved concept's chrome, bound to the production studio model.
const glyphs={message:'M21 4H3v13h4v4l5-4h9z M7 9h10 M7 13h7',gear:'M12 3l2 2 3-.2 1.2 2.7L21 9v3l-2 2-.2 3-2.7 1.2L15 21h-3l-2-2-3 .2-1.2-2.7L3 15v-3l2-2 .2-3L8 5.8 9 3z M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6',folder:'M3 7h7l2-3h9v16H3z',grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',canvas:'M3 5h18v14H3z M6 8h12v8H6z',collapse:'M3 4h18v16H3z M15 4v16',chevron:'m8 10 4 4 4-4',text:'M4 5h16 M12 5v15 M8 20h8',song:'M9 18V5l11-2v12 M9 7l11-2 M9 18a3 3 0 1 1-3-3 M20 15a3 3 0 1 1-3-3',book:'M12 5C8 2 4 3 2 4v15c4-2 7-1 10 1 3-2 6-3 10-1V4c-4-2-7-1-10 1z M12 5v15',image:'M3 4h18v16H3z m0 12 5-5 4 4 3-3 6 7 M16 8h.01',video:'M3 6h12v12H3z m12 4 6-3v10l-6-3',display:'M3 4h18v12H3z M12 16v4 M8 20h8',stream:'M4 5a10 10 0 0 0 0 14 M8 8a6 6 0 0 0 0 8 M16 8a6 6 0 0 1 0 8 M20 5a10 10 0 0 1 0 14 M12 11v2',record:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6',edit:'m4 16 12-12 4 4L8 20H4z M14 6l4 4',trash:'M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13 M10 11v5 M14 11v5',copy:'M8 8h12v13H8z M16 8V3H3v13h5',plus:'M12 5v14 M5 12h14',focus:'M4 9V4h5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5',sun:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M12 2v2 M12 20v2 M2 12h2 M20 12h2 M5 5l1 1 M18 18l1 1 M5 19l1-1 M18 6l1-1',arrow:'m9 5 7 7-7 7',play:'m8 5 11 7-11 7z',notes:'M5 3h14v18H5z M8 7h8 M8 11h8 M8 15h5',timer:'M9 2h6 M12 2v3 M19 6l2-2 M12 9v4l2 2 M20 13a8 8 0 1 1-16 0 8 8 0 1 1 16 0',blackout:'M3 5h18v14H3z M3 19 21 5',production:'M5 4v16 M12 4v16 M19 4v16 M2 8h6 M9 15h6 M16 10h6'};
function icon(name){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',glyphs[name]||glyphs.grid);svg.append(path);return svg;}
function labelIcon(node,name,label){node.replaceChildren(icon(name),make('span','',label));}
const workspaceSettings=get('desk-settings'),workspaceActions=make('div','next-settings-actions');
const focusButton=button('Focus mode','next-focus',()=>{prefs.focused=!prefs.focused;if(prefs.focused){prefs.focusOrigin={mode:prefs.mode,view:prefs.view};prefs.mode='prepare';prefs.view='canvas';}else if(prefs.focusOrigin){prefs.mode=prefs.focusOrigin.mode;prefs.view=prefs.focusOrigin.view;}apply();workspaceSettings.close();});
workspaceActions.append(focusButton);
const resetSizes=get('desk-reset'),workspaceHeading=resetSizes.previousElementSibling;
workspaceActions.prepend(resetSizes);workspaceHeading.after(workspaceActions);
// The Appearance selector in Settings is the one visible theme control.
const themeShortcut=document.querySelector('.desk-theme-toggle');workspaceSettings.append(themeShortcut);themeShortcut.hidden=true;
const bibleSettings=document.querySelector('.desk-ai-settings'),bibleControls=document.querySelector('.desk-tabs'),bibleSwitch=bibleControls.querySelector('.desk-ai');

bibleSettings.querySelector('summary').textContent='Live Bible Find';
bibleSettings.hidden=true;document.body.append(bibleSettings);
bibleSettings.insertBefore(bibleControls,bibleSettings.children[1]||null);
bibleControls.setAttribute('aria-label','Live Bible Find controls');
const bibleStatus=make('span','next-listening-status'),bibleStatusText=make('span','','Live Bible Find listening');
bibleStatus.id='next-listening-status';bibleStatus.hidden=true;
const stopListening=button('Stop','next-stop-listening',()=>{if(get('sermon-start').getAttribute('aria-pressed')==='true')get('sermon-start').click();});
stopListening.setAttribute('aria-label','Stop Live Bible Find listening');
bibleStatus.append(bibleStatusText,stopListening);document.querySelector('.studio-statusbar .status-product').before(bibleStatus);
function syncBibleLabel(){
  const active=get('sermon-start').getAttribute('aria-pressed')==='true',label=active?'Stop listening':'Start listening';
  bibleSwitch.querySelector('.desk-ai-label').textContent=label;
  bibleSwitch.setAttribute('aria-label',label);bibleSwitch.title=label;
  bibleSwitch.disabled=get('sermon-start').disabled;bibleStatus.hidden=!active;
}
new MutationObserver(syncBibleLabel).observe(get('sermon-start'),{attributes:true,attributeFilter:['aria-pressed']});syncBibleLabel();
const oldPreferences=prefs.design!=='concept04';if(oldPreferences){prefs.design='concept04';prefs.thumb=200;prefs.view='canvas';get('desk-reset').click();}prefs.view=prefs.view==='grid'?'grid':'canvas';
const modeControl=document.querySelector('.pro-mode-control');if(modeControl)get('desk-account').prepend(modeControl);
const gear=document.querySelector('.desk-gear');gear.id='desk-gear';
gear.onclick=()=>toggleSidebar('settings');railButtons.push([gear,'gear','Settings']);
const runningButton=button('Running Order','next-running-order',()=>toggleSidebar('running'));
railButtons.splice(1,0,[runningButton,'grid','Running Order']);
sidebar.prepend(resources);resources.setAttribute('aria-label','Workspace tools');
for(const [node,glyph,label] of railButtons){node.ariaLabel=label;node.title=label;labelIcon(node,glyph,label);node.removeAttribute('aria-haspopup');resources.append(node);}
const sidebarRail=make('div','next-sidebar-rail'),sidebarPanel=make('div','next-sidebar-panel');sidebarPanel.id='next-sidebar-panel';
sidebarRail.append(resources);sidebar.prepend(sidebarRail,sidebarPanel);
function panelHead(title,closeId){
  const head=make('div','sidebar-panel-heading'),close=button('×',closeId||'',()=>closeSidebar(true));
  if(!closeId)close.removeAttribute('id');close.ariaLabel=close.title='Close '+title;
  head.append(make('h2','',title),close);return head;
}
current.id='next-running-panel';current.classList.add('sidebar-tool');
current.prepend(panelHead('Running Order'));
const servicePicker=document.querySelector('.service-navigator');servicePicker.id='next-service-picker';servicePicker.classList.add('next-service-picker');
servicePicker.setAttribute('role','region');servicePicker.setAttribute('aria-label','Service categories');
const mediaButton=get('next-assets'),mediaHeading=library.querySelector('.desk-library-heading'),mediaTitle=mediaHeading.querySelector('h2');
mediaTitle.id='next-media-title';mediaTitle.textContent='Assets';library.setAttribute('aria-labelledby',mediaTitle.id);
const mediaClose=button('×','next-media-close',()=>closeSidebar(true));mediaClose.title=mediaClose.ariaLabel='Close Assets';mediaHeading.classList.add('sidebar-panel-heading');mediaHeading.append(mediaClose);
mediaHeading.after(get('library-search'));
const serviceTitle=servicePicker.querySelector('h2');serviceTitle.textContent='Services';
const exitServices=button('×','next-services-back',()=>closeSidebar(true));exitServices.ariaLabel=exitServices.title='Close Services';servicePicker.querySelector('.navigator-heading').classList.add('sidebar-panel-heading');servicePicker.querySelector('.navigator-heading').append(exitServices);
const sidebarTools=window.AxiomSidebarPanels.create({open:openSidebar,close:closeSidebar,head:panelHead,team,settings:workspaceSettings,quick:openQuick});
const listening=make('div','sidebar-bible-listening'),audioLabel=make('span','sidebar-listening-label','Audio listening'),listenerStatus=make('p','sidebar-listening-status');
listenerStatus.id='next-bible-listener-feedback';listenerStatus.setAttribute('role','status');
bibleSwitch.setAttribute('aria-describedby',listenerStatus.id);
listening.append(audioLabel,bibleSwitch,listenerStatus);
sidebarTools.bible.querySelector('.sidebar-bible-toolbar').before(listening);
const listenState=get('sermon-status'),sessionTime=get('sermon-session');
function paintListenFeedback(){const text=listenState.textContent.trim(),countdown=sessionTime.textContent.trim();listenerStatus.textContent=[text,countdown].filter(Boolean).join(' · ');listenerStatus.hidden=!text||text==='Ready when you are.'||text==='Listening stopped.';}
const listenFeedbackObserver=new MutationObserver(paintListenFeedback);
for(const node of [listenState,sessionTime])listenFeedbackObserver.observe(node,{childList:true,characterData:true,subtree:true});
paintListenFeedback();
const sidePanels={running:current,services:servicePicker,assets:library,...Object.fromEntries(['songs','bible','messages','settings','add'].map(key=>[key,sidebarTools[key]]))};
const sideButtons={running:runningButton,services:switcher,songs:get('next-songs'),bible:get('next-bible'),messages:get('next-open-messages'),assets:mediaButton,settings:gear,add:get('next-add')};
sidebarPanel.append(...Object.values(sidePanels));
for(const [key,control] of Object.entries(sideButtons)){const panel=sidePanels[key];control.setAttribute('aria-controls',panel.id);panel.setAttribute('role','region');if(!panel.hasAttribute('aria-label')&&!panel.hasAttribute('aria-labelledby'))panel.setAttribute('aria-label',control.ariaLabel);}
let sidebarView='',pickerPinned=false,pickerTimer;
function syncSidebar(){
  if(prefs.focused&&['assets','add'].includes(sidebarView))sidebarView='';
  const key=sidebarView||(!prefs.collapsed?'running':''),collapsed=!key;
  for(const [id,panel] of Object.entries(sidePanels)){
    panel.hidden=id!==key;
    sideButtons[id].setAttribute('aria-expanded',String(id===key));
  }
  sidebarTools.syncMessages();
  document.body.classList.toggle('next-sidebar-collapsed',collapsed);
  sidebarPanel.hidden=collapsed;paintGridDensity();
}
function openSidebar(key,focus=true){clearTimeout(pickerTimer);if(key!=='messages')sidebarTools.closeMessagesConnect();if(key==='add'&&sidebarView!=='add')sidebarTools.resetAdd();sidebarView=key;if(key==='songs')sidebarTools.paintSongs();syncSidebar();if(key==='bible'&&focus)get('bible-query').focus({preventScroll:true});}
function closeSidebar(restoreFocus=false){const previous=sidebarView||(!prefs.collapsed?'running':'');clearTimeout(pickerTimer);sidebarTools.closeMessagesConnect();pickerPinned=false;sidebarView='';prefs.collapsed=true;persist();syncSidebar();if(restoreFocus)sideButtons[previous]?.focus({preventScroll:true});}
function toggleSidebar(key){if(sidebarView===key||(key==='running'&&!sidebarView&&!prefs.collapsed)){closeSidebar(true);return;}openSidebar(key);}
function closeServices(restoreFocus=false){if(sidebarView==='services')closeSidebar(restoreFocus);}
function toggleServices(){if(sidebarView==='services'&&pickerPinned){closeSidebar(true);return;}pickerPinned=true;openSidebar('services');}
function queueClose(){clearTimeout(pickerTimer);if(!pickerPinned&&sidebarView==='services')pickerTimer=setTimeout(()=>{if(!servicePicker.contains(document.activeElement))closeServices();},210);}
switcher.addEventListener('pointerenter',e=>{if(e.pointerType!=='mouse'||sidebarView||document.querySelector('dialog[open]'))return;clearTimeout(pickerTimer);pickerTimer=setTimeout(()=>openSidebar('services',false),180);});
switcher.addEventListener('pointerleave',queueClose);servicePicker.addEventListener('pointerenter',()=>clearTimeout(pickerTimer));servicePicker.addEventListener('pointerleave',queueClose);
servicePicker.addEventListener('click',e=>{if(e.target.closest('.studio-deck')){sidebarView='running';pickerPinned=false;syncSidebar();}else if(e.target.closest('.tree-add-presentation,#quick-new-service,#create-meeting'))closeServices();},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&(sidebarView||!prefs.collapsed)&&!e.target.closest?.('.next-running-rename')&&!document.querySelector('dialog[open]:not(.sidebar-inline-account)')&&(sidebarPanel.contains(e.target)||sidebarRail.contains(e.target))){e.preventDefault();e.stopImmediatePropagation();closeSidebar(true);}},true);
get('browse-services').textContent='Search all services';get('browse-services').onclick=()=>get('services-dialog').showModal();get('services-dialog').addEventListener('close',()=>{if(!document.querySelector('dialog[open]')&&document.activeElement===document.body)switcher.focus({preventScroll:true});});
const originalAsset=openAsset;
openAsset=function(name){if(name==='bible'){openSidebar('bible');window.dispatchEvent(new CustomEvent('axiom-asset-open',{detail:name}));return;}return originalAsset(name);};
window.addEventListener('axiom-pro-mode-change',sidebarTools.syncMessages);
const inlineManager=get('inline-services').firstElementChild,manager=get('services-dialog');for(const child of [...inlineManager.children])manager.insertBefore(child,serviceHeading);
if(get('service-search-label'))get('service-search-label').hidden=false;
get('create-meeting').onclick=newService.onclick;
const heading=document.querySelector('.deck-toolbar'),title=get('premium-presentation-title'),titleWrap=make('div','next-title-wrap');title.before(titleWrap);titleWrap.append(make('span','next-title-eyebrow','PRESENTATION'),title,get('deck-inline-name'));heading.prepend(titleWrap);const headingViews=make('div','next-heading-views'),slideCount=make('span','next-slide-count'),viewButtons=make('div','next-view-buttons'),canvasButton=button('','next-canvas-view',()=>{prefs.view='canvas';apply();}),gridButton=button('','next-grid-view',()=>{prefs.view='grid';apply();});canvasButton.textContent='Canvas';gridButton.textContent='All slides';viewButtons.append(canvasButton,gridButton);const gridLiveNotice=make('span','next-direct-indicator','Direct Live');gridLiveNotice.hidden=true;gridLiveNotice.title='Selected slides are previewed privately';gridLiveNotice.setAttribute('role','status');headingViews.append(slideCount,viewButtons,gridLiveNotice);heading.append(headingViews);
const toolbar=document.querySelector('#service-view>.toolbar');
const editButton=button('','next-edit-slide',()=>editCurrentSlide());editButton.ariaLabel='Edit selected slide';editButton.setAttribute('aria-keyshortcuts','F2');editButton.append(icon('edit'));const duplicateButton=button('','next-duplicate-slide',()=>get('duplicate-slide').click());duplicateButton.ariaLabel='Duplicate selected slide';duplicateButton.append(icon('copy'));editButton.title='Edit selected slide (F2)';duplicateButton.title='Duplicate slide';const editTools=make('div','next-edit-tools');editTools.append(editButton,duplicateButton);toolbar.append(thumbLabel,editTools);
const runningActions=make('div','next-running-actions');
for(const [id,label] of [['desk-headers','Header'],['desk-subheaders','Sub-header']]){
 const action=get(id);labelIcon(action,'plus',label);action.ariaLabel=action.title='Add '+label.toLowerCase();runningActions.append(action);
}
current.querySelector('.sidebar-panel-heading').after(runningActions);
const legacyAssetAdd=get('desk-add-content');if(legacyAssetAdd)legacyAssetAdd.onclick=()=>openSidebar('add');
const artSpace=make('div','next-art-space');get('preview').before(artSpace);artSpace.append(get('preview'));const previewCaption=make('div','next-preview-caption'),steps=make('div','next-preview-steps');for(const [name,offset]of [['Previous slide',-1],['Next slide',1]]){const b=button(offset<0?'‹':'›','',()=>{const pages=refs(),at=pages.findIndex(r=>r.entryId===selectedEntry&&r.index===page),next=pages[Math.max(0,Math.min(pages.length-1,at+offset))];if(!next)return;selectedEntry=next.entryId;page=next.index;picked=null;anchor=null;selectedSlides.clear();draw();if(prefs.mode==='present'&&prefs.direct)go();});b.removeAttribute('id');b.ariaLabel=name;steps.append(b);}get('preview-label').before(previewCaption);previewCaption.append(get('preview-label'),steps);const outputControls=make('div','next-output-controls'),externalDisplay=get('open-output'),goLive=get('go-live');
operator.append(outputControls);outputControls.append(goLive,externalDisplay);
goLive.replaceChildren(icon('play'),make('span','','Go live'),make('kbd','','Enter'));goLive.title='Send the selected slide to the audience · Enter';
labelIcon(externalDisplay,'display','Open external display');
const openExternal=externalDisplay.onclick;let displayWatch=0;
externalDisplay.onclick=()=>{const alreadyOpen=!!window.AxiomHasLiveOutput?.();openExternal?.call(externalDisplay);syncExternalDisplay();if(!alreadyOpen&&!goLive.hidden)goLive.focus({preventScroll:true});};
function syncExternalDisplay(){
  const opened=!!window.AxiomHasLiveOutput?.();
  outputControls.dataset.displayOpen=String(opened);externalDisplay.hidden=opened;displayStatus.hidden=!opened;railExternal.hidden=opened||!prefs.rightCollapsed;
  externalDisplay.ariaLabel=externalDisplay.title='Open external display';
  if(opened&&!displayWatch)displayWatch=setInterval(syncExternalDisplay,500);
  if(!opened&&displayWatch){clearInterval(displayWatch);displayWatch=0;}
}
window.addEventListener('focus',syncExternalDisplay);
window.addEventListener('pagehide',()=>{if(displayWatch){clearInterval(displayWatch);displayWatch=0;}});


const liveBar=make('div','next-live-actions'),clearText=button('Clear text','next-clear-text',()=>program.querySelector('[aria-label="Clear text"]').click());liveBar.append(clearText,get('blackout'));origin.after(liveBar);
const stateNote=make('p','next-route-note');
const streamPanel=get('program-streaming-panel');
const production=make('div','next-production-tools'),recordCard=make('section','next-production-card'),recordHead=make('h3','','Recording'),recordHost=make('div','next-record-host');
const recordButton=button('Set up recording','next-production-record',()=>{if(window.AxiomRecorder)AxiomRecorder.open(recordHost);});
recordCard.append(recordHead,make('p','','Save the service to this computer.'),recordButton,recordHost);
const streamCard=make('section','next-production-card');
if(streamPanel){
  streamPanel.hidden=false;
  const oldRecord=streamPanel.querySelector('#broadcast-record');if(oldRecord)oldRecord.closest('.broadcast-card').hidden=true;
  const streamDestination=make('div','next-stream-destination');streamDestination.id='next-stream-destination';
  streamPanel.querySelector('#broadcast-status')?.closest('.broadcast-card')?.append(streamDestination);
  streamCard.append(streamPanel);
}else streamCard.append(make('h3','','Live stream'),make('p','','Use the desktop app to connect a stream destination.'));
production.append(streamCard);
if(window.AxiomRecorder)production.append(recordCard);
const inspector=make('section','next-slide-inspector'),inspectorHeading=make('h2','next-inspector-heading','Slide'),inspectorBody=make('div','next-inspector-body');
inspector.id='next-slide-inspector';inspectorHeading.id='next-inspector-heading';inspector.setAttribute('aria-labelledby',inspectorHeading.id);
const productionPanel=make('section','next-production-panel'),productionTitle=make('h2','next-inspector-heading','Production');productionPanel.id='next-production-panel';productionTitle.id='next-production-heading';productionPanel.setAttribute('aria-labelledby',productionTitle.id);productionPanel.append(productionTitle,production);
const timerSection=make('section','next-timer-panel');timerSection.id='next-timer-panel';const timerTitle=make('h2','next-inspector-heading','Timer');timerTitle.id='next-timer-title';timerSection.setAttribute('aria-labelledby',timerTitle.id);timerSection.append(timerTitle,timerPanel);
const timerReadout=timerPanel.querySelector('.premium-timer-readout');
timerReadout.append(timerPanel.querySelector('.premium-timer-progress'));
timerPanel.querySelector('.desk-timer-heading h2').classList.add('next-timer-context');

const liveTab=button('Live output','next-live-tab',()=>openOperatorPanel('live')),designTab=button('Slide','next-design-tab',()=>openOperatorPanel('slide')),timerTab=button('Timer','next-timer',()=>openOperatorPanel('timer')),productionTab=button('Production','next-production-tab',()=>openOperatorPanel('production'));
let operatorPanel='live';
const operatorButtons={live:liveTab,slide:designTab,timer:timerTab,production:productionTab};
for(const [key,node,glyph,target] of [['live',liveTab,'display',monitors],['slide',designTab,'canvas',inspector],['timer',timerTab,'timer',timerSection],['production',productionTab,'production',productionPanel]]){
  const name=node.textContent;node.classList.add('next-operator-icon');node.ariaLabel=node.title=name;
  labelIcon(node,glyph,name);node.setAttribute('aria-controls',target.id);rightRail.append(node);
}
timerPanel.querySelector('[data-clock-mode=elapsed]').textContent='Elapsed';
timerPanel.setAttribute('role','region');timerPanel.removeAttribute('aria-labelledby');timerPanel.setAttribute('aria-label','Service timer');
operator.id='next-operator';
function closeOperatorPanel(){
  prefs.rightCollapsed=true;apply();operatorButtons[operatorPanel]?.focus({preventScroll:true});
}
for(const [key,title,heading] of [
  ['live','Live',program.querySelector('.section-heading')||program.querySelector('h2').parentElement],
  ['slide','Slide',inspectorHeading],['timer','Timer',timerTitle],['production','Production',productionTitle]
]){
  const close=button('×','next-close-'+key,closeOperatorPanel);
  close.classList.add('next-close-operator');close.ariaLabel=close.title='Close '+title+' pane';
  if(heading.matches('h2')){
    const row=make('div','next-tool-heading');if(heading.parentElement)heading.before(row);else inspector.append(row);row.append(heading,close);
  }else heading.append(close);
}
const displayStatus=button('','next-external-status',()=>{if(window.AxiomHasLiveOutput?.())openExternal?.call(externalDisplay);syncExternalDisplay();});
displayStatus.classList.add('next-operator-icon');displayStatus.hidden=true;displayStatus.ariaLabel='External display is open. Focus display';displayStatus.title='External display open · click to focus';
labelIcon(displayStatus,'display','Display open');
const railStatus=make('span','next-compact-live'),railBlackout=button('','next-rail-blackout',()=>get('blackout').click());
const railGo=button('','next-rail-go',()=>goLive.click()),railExternal=button('','next-rail-external',()=>externalDisplay.click());
for(const [node,glyph,label] of [[railGo,'play','Go live'],[railExternal,'display','Open external display']]){
  node.classList.add('next-operator-icon');labelIcon(node,glyph,label);node.ariaLabel=node.title=label;node.hidden=true;
}
railStatus.setAttribute('role','status');railBlackout.classList.add('next-operator-icon');labelIcon(railBlackout,'blackout','Blackout');rightRail.append(railGo,railExternal,displayStatus,railStatus,railBlackout);
function openOperatorPanel(name){
  if(prefs.rightCollapsed){prefs.rightCollapsed=false;operatorPanel=name;rightPanels.scrollTop=0;apply();return;}
  operatorPanel=operatorPanel===name?'live':name;rightPanels.scrollTop=0;paintOperator();paintSelectionProperties();if(operatorPanel==='live')requestAnimationFrame(()=>{window.AxiomFitDeskText?.(get('live-preview'));window.AxiomFitDeskText?.(get('preview'));});
}
function paintOperator(){
  const collapsed=!!prefs.rightCollapsed,onAir=!!live.slide&&!live.black;
  programTitle.hidden=false;program.dataset.liveState=onAir?'on-air':'blackout';
  get('blackout').setAttribute('aria-pressed',String(!!live.black));get('blackout').title=live.black?'Restore the previously live slide · B':'Black out audience output · B';
  document.body.classList.toggle('next-right-collapsed',collapsed);operator.hidden=collapsed;
  railStatus.hidden=railBlackout.hidden=railGo.hidden=!collapsed;railExternal.hidden=!collapsed||!!window.AxiomHasLiveOutput?.();railGo.disabled=!slide();goLive.disabled=!slide();
  railStatus.textContent=onAir?'LIVE':'OFF';railStatus.setAttribute('aria-label',onAir?'On air':'Output is black');railStatus.dataset.state=onAir?'live':'off';
  railBlackout.ariaLabel=railBlackout.title=live.black?'Restore live output':'Blackout';railBlackout.setAttribute('aria-pressed',String(!!live.black));
  const presentMode=prefs.mode==='present';designTab.disabled=presentMode;designTab.title=presentMode?'Slide editing is available in Prepare':'Slide';
  if(presentMode&&operatorPanel==='slide')operatorPanel='live';
  for(const [key,node] of Object.entries(operatorButtons))node.setAttribute('aria-expanded',String(!collapsed&&operatorPanel===key));
  monitors.hidden=operatorPanel!=='live';rightPanels.hidden=operatorPanel==='live';
  inspector.hidden=operatorPanel!=='slide';timerSection.hidden=timerPanel.hidden=operatorPanel!=='timer';productionPanel.hidden=operatorPanel!=='production';

}
function editCurrentSlide(ref=null){
  if(!project||prefs.mode!=='prepare')return;
  if(ref&&!refs().some(item=>item.key===ref.key))return;
  if(ref&&currentRef(refs())?.key!==ref.key){
    const savedSelecting=selecting;selecting=false;selectRef(ref,{});selecting=savedSelecting;
  }
  const active=slide();if(!active)return;
  get('editor').open=false;prefs.rightCollapsed=false;operatorPanel='slide';rightPanels.scrollTop=0;apply();
  (chosenSlides().length>1?fontInput:active.kind==='text'?textInput:moreFormatting).focus({preventScroll:true});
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
const formatDialog=get('desk-type-dialog'),moreFormatting=button('More formatting','next-more-formatting',()=>{get('editor').open=!get('editor').open;});
if(formatDialog){formatDialog.classList.add('next-inline-formatting');moreFormatting.setAttribute('aria-controls',formatDialog.id);}
get('editor').addEventListener('toggle',()=>{const open=get('editor').open;moreFormatting.setAttribute('aria-expanded',String(open));if(open){if(operatorPanel!=='slide'||prefs.rightCollapsed){prefs.rightCollapsed=false;operatorPanel='slide';apply();}get('edit-title').focus();}});
moreFormatting.setAttribute('aria-expanded','false');
const isText=s=>s.kind==='text';
const canStyleText=s=>isText(s)||!!(s.text||s.footer);
const canFitMedia=s=>s.kind==='image'||s.kind==='video';
const textLabel=make('label','','Slide text'),textInput=make('textarea');textInput.id='next-slide-text';textInput.rows=3;textInput.ariaLabel='Slide text';textInput.oninput=()=>{if(chosenSlides().length===1)changeSlides(s=>s.text=textInput.value,isText,{announce:false});};textLabel.append(textInput);
const sizeRow=make('label','next-type-options','Size'),sizeOut=make('output'),sizeInput=make('input');sizeInput.id='next-slide-size';sizeInput.type='range';sizeInput.min=10;sizeInput.max=150;sizeInput.ariaLabel='Slide text size';sizeInput.oninput=()=>{sizeOut.textContent=sizeInput.value;};sizeInput.onchange=()=>changeSlides(s=>s.font=Number(sizeInput.value),canStyleText);sizeRow.append(sizeOut,sizeInput);
function propertySelect(label,id,options,apply){
  const row=make('label','next-font-option',label),select=make('select');select.id=id;select.ariaLabel=label;
  select.append(new Option('Mixed',''),...options.map(([value,name])=>new Option(name,value)));
  select.firstElementChild.disabled=true;
  select.onchange=()=>{if(select.value)apply(select.value);};row.append(select);return [row,select];
}
const families=['Sora','Inter','Manrope','DM Sans','Georgia','Segoe UI','Arial'];
const [fontRow,fontInput]=propertySelect('Slide font','next-slide-font',families.map(f=>[f,f]),v=>changeSlides(s=>{s.typographyScale??=s.fontFamily==='Sora'?'concept':'classic';s.fontFamily=v;},canStyleText));
const [alignRow,alignInput]=propertySelect('Text alignment','next-slide-align',[['left','Left'],['center','Centre'],['right','Right']],v=>changeSlides(s=>s.align=v,canStyleText));
const [fitRow,fitInput]=propertySelect('Media fit','next-slide-fit',[['contain','Fit'],['cover','Fill']],v=>changeSlides(s=>s.fit=v,canFitMedia));
const colourRow=make('label','next-font-option','Text colour'),colourInput=make('input'),colourStatus=make('small');colourInput.id='next-slide-color';colourInput.type='color';colourInput.ariaLabel='Text colour';colourInput.onchange=()=>changeSlides(s=>s.fg=colourInput.value,canStyleText);colourRow.append(colourStatus,colourInput);
const swatchLabel=make('span','next-inspector-label','Background'),swatches=make('div','next-background-swatches');
const templates=[
  {id:'dawn',name:'Dawn',bg:'#382749',fg:'#f5eadc',fontFamily:'Sora',font:48},
  {id:'grove',name:'Still waters',bg:'#1b3832',fg:'#f6eede',fontFamily:'Inter',font:38},
  {id:'night',name:'After hours',bg:'#192334',fg:'#e4eaf6',fontFamily:'DM Sans',font:42},
  {id:'paper',name:'Warm paper',bg:'#e9dfce',fg:'#3a302d',fontFamily:'Georgia',font:36},
  {id:'slate',name:'Slate',bg:'#26313d',fg:'#e6edf3',fontFamily:'Manrope',font:44}
];
function setSlideBackground(s,style){
  s.bg=style.bg;
  if(s.design!=='scripture'){if(style.design)s.design=style.design;else delete s.design;}
  delete s.motion;delete s.bgImage;delete s.bgFit;delete s.bgDim;
  if(style.motion)s.motion=style.motion;
  if(style.bgImage)Object.assign(s,{bgImage:style.bgImage,bgFit:style.bgFit||'cover',bgDim:style.bgDim??55});
}
function applyBackground(style){return changeSlides(s=>setSlideBackground(s,style),isText);}
function applyProp(preset){
  return changeSlides(s=>{
    setSlideBackground(s,preset);
    if(s.design!=='scripture'&&preset.id)s.design=preset.id;
    Object.assign(s,{fg:preset.fg,font:preset.font,fontFamily:preset.fontFamily,typographyScale:'concept'});
    if(preset.fontWeight!==undefined)s.fontWeight=preset.fontWeight;
    if(preset.lineHeight!==undefined)s.lineHeight=preset.lineHeight;
    if(preset.align!==undefined)s.align=preset.align;
    if(preset.letterSpacing!==undefined)s.letterSpacing=preset.letterSpacing;
  },isText);
}
for(const preset of templates){const b=button('','',()=>applyBackground(preset));b.removeAttribute('id');b.dataset.style=preset.id;b.ariaLabel=preset.name+' background';b.title=preset.name;swatches.append(b);}
const outputMode=make('div','next-output-mode');outputMode.append(make('span','next-inspector-label','Output mode'),route,stateNote);
inspectorBody.append(outputMode,fontRow,textLabel,sizeRow,alignRow,colourRow,fitRow,swatchLabel,swatches,moreFormatting);if(formatDialog)inspectorBody.append(formatDialog);
inspector.append(slideContext,inspectorBody);
rightPanels.append(inspector,timerSection,productionPanel);parityInspector=inspector;

const libTabs=make('div','next-library-tabs'),backgroundTab=button('Backgrounds','next-library-backgrounds',()=>{prefs.libraryTab='backgrounds';apply();}),contentTab=button('Media','next-library-content',()=>{prefs.libraryTab='content';apply();}),propTab=button('Props','next-library-props',()=>{prefs.libraryTab='props';apply();});
libTabs.append(contentTab,backgroundTab,propTab);
const assetCount=make('p','next-asset-target');assetCount.id='next-asset-target';assetCount.setAttribute('role','status');
const templateLibrary=make('div','next-template-library');templateLibrary.id='next-template-library';
const propsLibrary=make('div','next-template-library');propsLibrary.id='next-prop-library';
function assetCard(name,hint,label,style,action,sampleText=style.fontFamily?'Aa':''){
  const b=button('','',action);b.removeAttribute('id');b.className='next-template-card';b.ariaLabel=label;
  const sample=make('div','stage');
  renderSlide(sample,{kind:'text',text:sampleText,...style});
  b.append(sample,make('span','',name),make('small','',hint));return b;
}
// Extra library styles keep the compact inspector swatches and the existing workspace format.
const libraryPresets=[
  {name:'Wine velvet',bg:'#432435',fg:'#fff1e6',fontFamily:'Georgia',font:46,fontWeight:400,lineHeight:1.27},
  {name:'Deep cobalt',bg:'#123358',fg:'#edf6ff',fontFamily:'Inter',font:49,fontWeight:600,lineHeight:1.18},
  {name:'Soft sage',bg:'#dee9de',fg:'#213831',fontFamily:'Manrope',font:41,fontWeight:600,lineHeight:1.28},
  {name:'Burnished copper',bg:'#442b22',fg:'#fff1dc',fontFamily:'Sora',font:44,fontWeight:500,lineHeight:1.24}
];
for(const preset of [...templates,...libraryPresets]){
  templateLibrary.append(assetCard(preset.name,'Colour','Apply '+preset.name+' background',{bg:preset.bg},()=>applyBackground(preset)));
  propsLibrary.append(assetCard(preset.name,preset.fontFamily+' · '+preset.font,'Apply '+preset.name+' prop',preset,()=>applyProp(preset)));
}
const quietCurrent={name:'Quiet current',bg:'#102c38',fg:'#eff8f5',fontFamily:'DM Sans',font:47,fontWeight:500,lineHeight:1.24,motion:'ocean'};
propsLibrary.append(assetCard(quietCurrent.name,'Soft motion · DM Sans','Apply Quiet current prop',quietCurrent,()=>applyProp(quietCurrent)));
for(const preset of AxiomMotion.styles){
  const style={motion:preset.id,bg:preset.bg};
  templateLibrary.append(assetCard(preset.name,'Motion','Apply '+preset.name+' motion background',style,()=>applyBackground(style)));
}
// Seasonal treatments leave the centre clear for lyrics; title Props add typography as well as artwork.
const christmasBackgrounds=[
  {name:'Evergreen candlelight',design:'christmas-evergreen',bg:'#102b24'},
  {name:'Midnight star',design:'christmas-star',bg:'#101a31'},
  {name:'Cranberry glow',design:'christmas-cranberry',bg:'#351721'}
];
for(const style of christmasBackgrounds){
  templateLibrary.append(assetCard(style.name,'Christmas','Apply '+style.name+' background',style,()=>applyBackground(style)));
}
const titleProps=[
  {name:'Foyer arch',design:'title-foyer',bg:'#192a28',fg:'#fff4dc',fontFamily:'Georgia',font:62,fontWeight:400,lineHeight:1.14,align:'center',letterSpacing:-1},
  {name:'Double frame',design:'title-frame',bg:'#25223a',fg:'#f6edff',fontFamily:'Sora',font:54,fontWeight:600,lineHeight:1.16,align:'center',letterSpacing:-1},
  {name:'Golden divider',design:'title-divider',bg:'#2d211a',fg:'#fff1dc',fontFamily:'Manrope',font:58,fontWeight:600,lineHeight:1.14,align:'center',letterSpacing:1}
];
for(const style of titleProps){
  propsLibrary.append(assetCard(style.name,'Section title · '+style.fontFamily,'Apply '+style.name+' prop',style,()=>applyProp(style),'Worship'));
}
const photosLibrary=make('div','next-asset-photos');templateLibrary.append(photosLibrary);let photoSignature='';
function paintAssetPhotos(){
  const assets=project.backgrounds||[],key=assets.map(a=>a.id+'|'+a.name+'|'+a.src.length).join(';');
  if(key===photoSignature)return;photoSignature=key;photosLibrary.replaceChildren();
  for(const photo of assets){
    const style={bg:'#183c35',bgImage:photo.src,bgFit:'cover',bgDim:55};
    photosLibrary.append(assetCard(photo.name,'Photo','Apply '+photo.name+' photo background',style,()=>applyBackground(style)));
  }
}
document.querySelector('.desk-library-heading').after(libTabs,assetCount,templateLibrary,propsLibrary);
function commonValue(slides,read){return slides.length&&slides.every(s=>read(s)===read(slides[0]))?read(slides[0]):'';}
function paintSelectionProperties(){
  const chosen=chosenSlides(),slides=chosen.map(r=>r.slide),s=slides[0],textSlides=slides.filter(canStyleText),mediaSlides=slides.filter(canFitMedia),backgrounds=slides.filter(isText);
  const n=slides.length;
  slideContext.textContent=n>1?n+' slides selected':n?(s.title||'Slide '+(page+1)):'No slide selected';
  slideContext.title=slideContext.textContent;
  fontRow.hidden=alignRow.hidden=colourRow.hidden=sizeRow.hidden=!textSlides.length;
  fitRow.hidden=!mediaSlides.length;textLabel.hidden=n!==1||!backgrounds.length;
  swatchLabel.hidden=swatches.hidden=!backgrounds.length;
  moreFormatting.hidden=n!==1;editButton.disabled=!n;
  if(n!==1)get('editor').open=false;
  if(document.activeElement!==textInput)textInput.value=n===1?s.text||'':'';
  const size=commonValue(textSlides,s=>s.font||44),colour=commonValue(textSlides,s=>s.fg||'#ffffff');
  sizeInput.value=size||44;sizeOut.textContent=textSlides.length?size||'Mixed':'';
  fontInput.value=commonValue(textSlides,s=>s.fontFamily||'DM Sans');
  alignInput.value=commonValue(textSlides,s=>s.align||'center');
  fitInput.value=commonValue(mediaSlides,s=>s.fit||'contain');
  colourInput.value=colour||'#ffffff';colourStatus.textContent=!colour&&textSlides.length?'Mixed':'';
  for(const b of swatches.children){const style=templates.find(p=>p.id===b.dataset.style);b.setAttribute('aria-pressed',String(!!backgrounds.length&&backgrounds.every(s=>s.bg===style.bg&&!s.motion&&!s.bgImage)));}
  assetCount.textContent='Select a text or lyric slide.';
  const inactive=prefs.mode!=='prepare'||!backgrounds.length;
  assetCount.hidden=!!backgrounds.length||!['backgrounds','props'].includes(prefs.libraryTab);
  paintAssetPhotos();
  for(const host of [templateLibrary,propsLibrary])for(const b of host.querySelectorAll('button'))b.disabled=inactive;
}
function conceptSync(){if(!project)return;const all=refs(),inCanvas=prefs.mode==='prepare'&&prefs.view!=='grid';document.body.dataset.nextView=inCanvas?'canvas':'grid';document.body.classList.toggle('next-focused',!!prefs.focused);focusButton.setAttribute('aria-pressed',String(!!prefs.focused));focusButton.textContent=prefs.focused?'Exit focus mode':'Focus mode';document.body.dataset.nextLibraryTab=prefs.libraryTab||'content';canvasButton.setAttribute('aria-pressed',String(inCanvas));gridButton.setAttribute('aria-pressed',String(!inCanvas));slideCount.textContent=all.length+' slides · 16:9';preview.querySelector('h2').textContent=inCanvas?'Editing slide':'Preview · private';stateNote.textContent=prefs.direct?'In All slides, a click sends the slide Live.':'Select a slide, then press Go Live.';clearText.disabled=!live.slide;clearText.setAttribute('aria-pressed',String(!!live.clearText));backgroundTab.setAttribute('aria-pressed',String(prefs.libraryTab==='backgrounds'));contentTab.setAttribute('aria-pressed',String(!prefs.libraryTab||prefs.libraryTab==='content'));propTab.setAttribute('aria-pressed',String(prefs.libraryTab==='props'));const directGrid=!!prefs.direct&&!inCanvas;document.body.dataset.nextDirectGrid=String(directGrid);gridLiveNotice.hidden=inCanvas;gridLiveNotice.dataset.route=directGrid?'direct':'preview';gridLiveNotice.textContent=directGrid?'Direct live · click sends live':'Preview first';gridLiveNotice.title=directGrid?'Clicking a slide sends it straight to the audience':'Slide clicks stay private until Go live';paintOperator();paintSelectionProperties();paintGridDensity();}
window.addEventListener('axiom-editor-change',()=>{decorateSelection();conceptSync();});window.addEventListener('axiom-output-change',conceptSync);window.addEventListener('axiom-recording-change',()=>{const active=!!window.AxiomRecorder?.active();recordButton.classList.toggle('recording',active);recordButton.textContent=active?'Stop & save':'Set up recording';productionTab.classList.toggle('recording',active);productionTab.ariaLabel=active?'Production, recording':'Production';});

window.addEventListener('resize',apply);
get('background-scope').querySelector('option[value=page]').textContent='Selected slides';
window.AxiomNext={mode,apply,openQuick,lookup,refs,removeSelected,openSidebar,backgroundTargets:()=>chosenSlides().map(r=>r.slide).filter(isText),changeBackgroundSlides:change=>changeSlides(change,isText,{announce:false}),openSidebarAdd:kind=>{openSidebar('add');sidebarTools.showAdd(kind);},get picked(){return picked||new Set();}};sync();
})();
