/* Design draft: small anchored menus, quieter chrome and direct content placement. */
(()=>{'use strict';
const $=id=>document.getElementById(id),make=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;},icon=path=>'<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="'+path+'"/></svg>';
const action=(label,fn)=>{const b=make('button','',label);b.type='button';b.onclick=fn;return b;},toolbar=document.querySelector('#service-view>.toolbar'),library=$('library-view'),canvas=document.querySelector('.desk-canvas');let open=null,origin=null;
function close(restore=false){if(!open)return;open.hidden=true;origin?.setAttribute('aria-expanded','false');if(restore)origin?.focus();open=null;}
function show(anchor,title,build){if(open&&origin===anchor){close();return;}close();let panel=$('desk-action-popover');if(!panel){panel=make('section','desk-action-popover');panel.id='desk-action-popover';panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','false');document.body.append(panel);}panel.replaceChildren();panel.hidden=false;panel.setAttribute('aria-label',title);panel.append(make('h3','',title));build(panel);open=panel;origin=anchor;anchor.setAttribute('aria-expanded','true');const r=anchor.getBoundingClientRect();panel.style.left=Math.max(8,Math.min(r.left,innerWidth-300))+'px';panel.style.top=Math.max(44,Math.min(r.bottom+6,innerHeight-panel.offsetHeight-12))+'px';panel.querySelector('button,input,select')?.focus();}
document.addEventListener('click',e=>{if(open&&!open.contains(e.target)&&!origin?.contains(e.target))close();});document.addEventListener('keydown',e=>{if(open&&e.key==='Escape'){e.preventDefault();close(true);}});
const originalActions=make('div','desk-original-actions');originalActions.hidden=true;const oldHeading=Array.from(toolbar.querySelectorAll('button')).find(b=>b.textContent.includes('Heading'));for(const b of [...toolbar.children])originalActions.append(b);document.body.append(originalActions);
const choose=(panel,label,id,target='service')=>panel.append(action(label,()=>{close();view=target;$(id).click();}));
const text=action('Add Text',()=>show(text,'Add text',p=>{choose(p,'Text','new-page');choose(p,'Lyrics','new-lyrics');}));text.id='desk-add-text';
const media=action('Add Media',()=>show(media,'Add media',p=>{choose(p,'Images','import-images');choose(p,'Videos','import-videos');choose(p,'Presentation (PDF / PowerPoint)','import-documents');}));media.id='desk-add-media';
const bible=action('Add Bible',()=>{close();openAsset('bible');$('bible-query').focus();});bible.id='desk-add-bible';toolbar.append(text,media,bible);
function runningHeading(button,level){
 const label=level===2?'Sub-header':'Header',target=editorInsertTarget();
 const groups=AxiomPresentations.runningGroups(service(),project.library).filter(group=>group.header);
 if(level===2&&!groups.length)return notice('Add a header before adding a sub-header.');
 show(button,'Add '+label.toLowerCase(),p=>{
  const form=make('form','desk-heading-form'),input=make('input');
  input.placeholder='New '+label.toLowerCase()+' name';input.setAttribute('aria-label',input.placeholder);input.maxLength=100;input.required=true;
  let parent;
  if(level===2){
   const field=make('label','','Under header');parent=make('select');
   for(const {header} of groups){const name=project.library.find(item=>item.id===header.itemId)?.title;parent.append(new Option(name||'Header',header.id));}
   const current=groups.find(group=>group.header.id===target.entryId||group.children.some(row=>row.id===target.entryId));
   if(current)parent.value=current.header.id;
   field.append(parent);form.append(field);form.classList.add('desk-subheading-form');
  }
  const add=action('Add',()=>{});add.type='submit';form.append(input,add);
  form.onsubmit=e=>{e.preventDefault();const name=input.value.trim();if(!name)return;run(()=>{addNamedSection(name,{...target,parentId:parent?.value},level);close(true);});};
  p.append(form);queueMicrotask(()=>input.focus());
 });
}
const heading=action('Header',()=>runningHeading(heading,1)),subheading=action('Sub-header',()=>runningHeading(subheading,2));
heading.id='desk-headers';subheading.id='desk-subheaders';toolbar.append(heading,subheading);
function timerLabels(){for(const b of document.querySelectorAll('[data-clock-mode]'))b.textContent=b.dataset.clockMode==='before'?'Before':'Elapsed';for(const b of document.querySelectorAll('.tree-add-presentation'))b.textContent='New presentation';}const backgrounds=action('Backgrounds',()=>{$('background-shortcut').click();});backgrounds.id='desk-backgrounds';$('edit-bg').closest('.editor-row').before(backgrounds);const settings=document.querySelector('.desk-gear');document.querySelector('.desk-tabs').append(settings);timerLabels();settings.innerHTML=icon('M9 3h6l1 3 3 1 2 5-2 3-3 1-1 3H9l-1-3-3-1-2-5 2-3 3-1z M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8');
const libHead=document.querySelector('.desk-library-heading'),addContent=Array.from(libHead.querySelectorAll('button')).find(b=>b.textContent.includes('Add content'));addContent.textContent='Add content';addContent.id='desk-add-content';addContent.onclick=()=>show(addContent,'Add to Content Library',p=>{for(const [label,id]of [['Text','new-page'],['Lyrics','new-lyrics'],['Images','import-images'],['Videos','import-videos'],['Presentation (PDF / PowerPoint)','import-documents']])choose(p,label,id,'library');});
function place(content,serviceId,deckId,targetEntryId,drop){let result;mutate(()=>{result=AxiomDeskContent.insert(project,serviceId,deckId,content.id,targetEntryId,State.uid,drop);project.activeServiceId=serviceId;service().activeDeckId=deckId;selectedEntry=result.entryId;page=item().slides.findIndex(s=>s.id===result.slideId);view='service';});notice('Added to '+item().title);}
function destination(anchor,content){show(anchor,'Add '+content.title,p=>{const form=make('form','desk-destination-form'),serviceSelect=make('select'),deckSelect=make('select'),entrySelect=make('select');const field=(text,select)=>{const l=make('label','',text);select.setAttribute('aria-label',text);l.append(select);form.append(l);};field('Service',serviceSelect);field('Presentation',deckSelect);field('Section',entrySelect);for(const s of project.services)serviceSelect.append(new Option(s.name,s.id));serviceSelect.value=service().id;function entries(){const s=project.services.find(s=>s.id===serviceSelect.value);entrySelect.replaceChildren(new Option('New section',''));for(const e of AxiomPresentations.entries(s,deckSelect.value)){const i=project.library.find(i=>i.id===e.itemId);entrySelect.append(new Option(i?.title||'Untitled',e.id));}}function decks(){const s=AxiomPresentations.ensure(project.services.find(s=>s.id===serviceSelect.value));deckSelect.replaceChildren(...s.decks.map(d=>new Option(d.name,d.id)));deckSelect.value=s.activeDeckId;entries();}serviceSelect.onchange=decks;deckSelect.onchange=entries;decks();const submit=action('Add here',()=>{});submit.type='submit';form.append(submit);form.onsubmit=e=>{e.preventDefault();const sid=serviceSelect.value,did=deckSelect.value,eid=entrySelect.value;close();run(()=>place(content,sid,did,eid));};p.append(form);});}
function decorateLibrary(){for(const card of document.querySelectorAll('#library-grid .library-card')){if(card.dataset.designReady)return;card.dataset.designReady='true';const content=project?.library.find(i=>i.id===card.dataset.itemId);if(!content)continue;const add=card.querySelector('.primary');add.innerHTML=icon('M4 4h16v16H4z M12 8v8 M8 12h8');add.classList.add('desk-library-add');add.setAttribute('aria-label','Add '+content.title+' to a presentation section');add.title='Choose where to add';add.onclick=()=>destination(add,content);card.querySelector('.library-add-elsewhere')?.remove();card.draggable=true;card.ondragstart=e=>{e.dataTransfer.effectAllowed='copy';e.dataTransfer.setData('application/x-axiom-library',content.id);};}}
new MutationObserver(decorateLibrary).observe($('library-grid'),{childList:true});
const widen=action('',()=>{const wide=library.classList.toggle('desk-library-wide');widen.setAttribute('aria-pressed',String(wide));widen.title=wide?'Dock library':'Widen library';});widen.className='desk-library-widen';widen.title='Widen library';widen.setAttribute('aria-label','Widen Content Library');widen.innerHTML=icon('M3 8V3h5 M16 3h5v5 M21 16v5h-5 M8 21H3v-5');libHead.append(widen);const widthHandle=make('div','desk-library-width-handle');widthHandle.tabIndex=0;widthHandle.setAttribute('role','separator');widthHandle.setAttribute('aria-label','Resize Content Library width');widthHandle.setAttribute('aria-orientation','vertical');library.append(widthHandle);function setWidth(value){const left=library.getBoundingClientRect().left;library.style.setProperty('--desk-library-width',Math.max(420,Math.min(innerWidth-left-8,value))+'px');}widthHandle.onpointerdown=e=>{e.preventDefault();widthHandle.setPointerCapture(e.pointerId);widthHandle.onpointermove=ev=>setWidth(ev.clientX-library.getBoundingClientRect().left);widthHandle.onpointerup=()=>widthHandle.onpointermove=null;};widthHandle.onkeydown=e=>{if(!['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();setWidth(library.getBoundingClientRect().width+(e.key==='ArrowRight'?24:-24));};
const timer=document.querySelector('.desk-countdown'),line=make('div','desk-timer-line'),options=make('details','desk-timer-options');options.append(make('summary','','Options'));const controls=timer.querySelector('.desk-timer-controls');line.append($('desk-clock-value'),$('desk-clock-toggle'));options.append(controls);timer.querySelector('.desk-timer-heading').append(timer.querySelector('.desk-timer-modes'));timer.append(line,options);document.querySelector('.output-monitor h2').lastChild.textContent='Program';
function suitePrompt(){if(window.AxiomProContext?.church)return;const empty=$('pro-messages').querySelector('.chat-empty');if(!empty||empty.classList.contains('desk-suite-prompt'))return;empty.classList.add('desk-suite-prompt');empty.replaceChildren();const mark=make('span','desk-suite-icon');mark.setAttribute('aria-hidden','true');mark.innerHTML=icon('M4 20v-2a5 5 0 0 1 10 0v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M17 8h6 M20 5v6');const heading=make('h3','desk-suite-title','Bring your church together.');const description=make('p','desk-suite-description','Connect AxiomLead to share plans, files and messages.');const connectButton=action('Connect your church',()=>{const connect=$('pro-account').querySelector('button');if(connect)connect.click();else settings.click();});connectButton.classList.add('desk-suite-connect');empty.append(mark,heading,description,connectButton);}
if(!window.AxiomProContext?.church){document.body.dataset.inboxMode='standalone';new MutationObserver(suitePrompt).observe($('pro-messages'),{childList:true});suitePrompt();}
function decorateCanvas(){timerLabels();for(const group of canvas.querySelectorAll('.desk-group')){const head=group.querySelector('.desk-group-heading');head.draggable=true;head.title='Drag to reorder this section';const entry=service().entries.find(e=>e.id===group.dataset.entryId),content=project.library.find(i=>i.id===entry?.itemId);for(const [i,b]of group.querySelectorAll('.desk-group-slides>button').entries()){b.dataset.slideId=content?.slides[i]?.id||'';b.draggable=true;}}decorateLibrary();}
canvas.addEventListener('dragstart',e=>{const group=e.target.closest('.desk-group');if(!group)return;const slide=e.target.closest('[data-slide-id]');if(slide){e.dataTransfer.setData('application/x-axiom-desk-slide',JSON.stringify({entryId:group.dataset.entryId,slideId:slide.dataset.slideId}));e.dataTransfer.effectAllowed='move';}else if(e.target.closest('.desk-group-heading')){e.dataTransfer.setData('application/x-axiom-entry',group.dataset.entryId);e.dataTransfer.effectAllowed='move';}},true);
const TYPES={slide:'application/x-axiom-desk-slide',content:'application/x-axiom-library',song:'application/x-axiom-song',entry:'application/x-axiom-entry'};
const accepts=e=>Array.from(e.dataTransfer?.types||[]).some(t=>Object.values(TYPES).includes(t));
const markerClasses=['desk-drop-before','desk-drop-after','desk-drop-left','desk-drop-right','desk-drop-target'];
let marked=null;
function clearMarker(){if(marked){marked.classList.remove(...markerClasses);marked=null;}}
function dropSlot(e){
 const group=e.target.closest('.desk-group'),card=e.target.closest('[data-slide-id]');
 if(!group)return {mark:canvas,edge:'desk-drop-target'};
 const entryId=group.dataset.entryId,heading=group.querySelector('.desk-group-heading'),types=Array.from(e.dataTransfer.types);
 if(card?.dataset.slideId&&!types.includes(TYPES.entry)){
  const horizontal=$('presentation-layout').value!=='list',rect=card.getBoundingClientRect();
  const before=horizontal?e.clientX<rect.left+rect.width/2:e.clientY<rect.top+rect.height/2;
  return {entryId,slideId:card.dataset.slideId,before,mark:card,edge:horizontal?(before?'desk-drop-left':'desk-drop-right'):(before?'desk-drop-before':'desk-drop-after')};
 }
 const rect=heading.getBoundingClientRect(),offset=(e.clientY-rect.top)/Math.max(1,rect.height);
 const sectionEdge=types.includes(TYPES.entry)||(heading.contains(e.target)&&!(offset>=.30&&offset<=.70)&&!types.includes(TYPES.slide));
 if(sectionEdge){const before=offset<.5;return {entryId,before,sectionEdge,mark:heading,edge:before?'desk-drop-before':'desk-drop-after'};}
 return {entryId,mark:group,edge:'desk-drop-target'};
}
canvas.addEventListener('dragover',e=>{
 if(!accepts(e))return;e.preventDefault();e.stopPropagation();
 const slot=dropSlot(e);clearMarker();marked=slot.mark;marked.classList.add(slot.edge);
},true);
canvas.addEventListener('dragleave',e=>{if(!canvas.contains(e.relatedTarget))clearMarker();});
document.addEventListener('dragend',clearMarker,true);
canvas.addEventListener('drop',e=>{
 if(!accepts(e))return;e.preventDefault();e.stopImmediatePropagation();clearMarker();
 const {entryId:targetId,slideId,before,sectionEdge}=dropSlot(e);
 try{
  const libraryId=e.dataTransfer.getData(TYPES.content)||e.dataTransfer.getData(TYPES.song),entryId=e.dataTransfer.getData(TYPES.entry),payload=e.dataTransfer.getData(TYPES.slide);
  if(libraryId){
   const content=project.library.find(i=>i.id===libraryId);
   if(content)place(content,service().id,service().activeDeckId,sectionEdge?null:targetId,
     {independent:true,beforeId:before?slideId:null,afterId:before?null:slideId,slot:sectionEdge?{entryId:targetId,before}:null});
   return;
  }
  if(entryId&&targetId&&entryId!==targetId){mutate(()=>AxiomPresentations.moveRunning(service(),project.library,entryId,targetId,before));return;}
  if(payload&&targetId){
   const source=JSON.parse(payload),content=project.library.find(i=>i.id===service().entries.find(en=>en.id===targetId)?.itemId);
   const after=slideId&&content?.slides.findIndex(s=>s.id===slideId);
   const beforeId=before?slideId:Number.isInteger(after)&&after>=0?content.slides[after+1]?.id:null;
   mutate(()=>{const result=AxiomDeskContent.moveSlide(project,service().id,source.entryId,source.slideId,targetId,beforeId,State.uid);
    if(liveCursor?.entryId===source.entryId&&liveCursor.slideId===source.slideId){liveCursor.entryId=result.entryId;liveCursor.slideId=result.slideId;}
    selectedEntry=result.entryId;page=item().slides.findIndex(s=>s.id===result.slideId);
   });
  }
 }catch(error){notice(error.message||'Could not move this content.');}
},true);
window.addEventListener('axiom-project-change',decorateCanvas);window.addEventListener('axiom-output-change',decorateCanvas);decorateCanvas();
})();
