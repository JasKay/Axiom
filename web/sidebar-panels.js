/* Side panels reuse the same persistent project and audience output as the desk. */
(()=>{'use strict';
const get=id=>document.getElementById(id);
const el=(tag,className,text)=>{const n=document.createElement(tag);if(className)n.className=className;if(text!==undefined)n.textContent=text;return n;};
const button=(text,action,id)=>{const n=el('button','next-button',text);n.type='button';n.onclick=action;if(id)n.id=id;return n;};
const field=(label,input)=>{const node=el('label','sidebar-field',label);node.append(input);return node;};
const target=editorInsertTarget;
function create({open,close,head,team,settings}){
 const songs=el('section','sidebar-tool');songs.id='next-songs-dialog';
 const songsBody=el('div','sidebar-body sidebar-songs'),search=el('input');search.type='search';search.placeholder='Find a song';search.ariaLabel='Search songs';
 const songToolbar=el('div','sidebar-song-toolbar'),newSong=button('+',()=>showSongComposer(),'next-new-song');
 newSong.classList.add('sidebar-icon');newSong.title=newSong.ariaLabel='Add new song';
 const songList=el('div','sidebar-song-list'),songEmpty=el('p','sidebar-empty');
 const oldPlaylists=document.querySelector('.desk-playlists');if(oldPlaylists)oldPlaylists.hidden=true;
 const songsHead=head('Songs','next-songs-close'),songsTitle=songsHead.querySelector('h2');
 songToolbar.append(search,newSong);songsBody.append(songToolbar,songList);songs.append(songsHead,songsBody);
 function addSong(id){return run(async()=>{
  const content=project.library.find(i=>i.id===id);if(!content)return notice('This song is no longer available.');
  if(!content.slides.some(s=>s.text?.trim()))return notice('This song has no lyrics yet.');
  await addItem(content.title,content.slides.map(s=>({...clone(s),id:State.uid()})),{target:target(),lyrics:true,keepSongSource:true});
  window.AxiomPremium?.feedback('Song added','Added to the current presentation');
 });}
 // Titles identify the reusable song, not different arrangements saved in services.
 const songKey=name=>name.normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
 function catalogSongs(){
  const saved=new Set((project.playlists||[]).flatMap(p=>p.itemIds)),unique=new Map();
  const library=project.library.filter(i=>!i.songSnapshot&&(i.contentType==='lyrics'||(saved.has(i.id)&&!i.contentType&&i.slides.length&&i.slides.every(s=>s.kind==='text'&&!s.footer))));
  const rank=i=>i.songSource?2:saved.has(i.id)?1:0;
  for(const item of library){
   const key=songKey(item.title),current=unique.get(key);
   if(key&&(!current||rank(item)>rank(current)))unique.set(key,item);
  }
  return unique;
 }
 let songStamp='';
 function paintSongs(){
  if(!project)return;
  const needle=songKey(search.value);
  const records=[...catalogSongs()].filter(([key])=>key.includes(needle)).map(([,item])=>item).sort((a,b)=>a.title.localeCompare(b.title));
  const stamp=JSON.stringify([needle,records.map(r=>[r.id,r.title,r.slides?.length])]);if(stamp===songStamp)return;songStamp=stamp;
  songList.replaceChildren();
  if(!records.length){songEmpty.textContent=needle?'No matching songs.':'No saved songs yet.';songList.append(songEmpty);return;}
  for(const record of records){
   const row=el('div','sidebar-song-row'),edit=button(record.title,()=>editSong(record.id)),add=button('+',()=>addSong(record.id));
   edit.classList.add('sidebar-saved-song');edit.draggable=true;edit.ondragstart=e=>{e.dataTransfer.effectAllowed='copy';e.dataTransfer.setData('application/x-axiom-song',record.id);};edit.ariaLabel='Edit lyrics for '+record.title;edit.title=record.title;
   add.classList.add('sidebar-icon');add.title=add.ariaLabel='Add '+record.title+' to the presentation';
   row.append(edit,add);songList.append(row);
  }
 }
 search.oninput=paintSongs;

 const bible=el('section','sidebar-tool'),bibleBody=el('div','sidebar-body sidebar-bible');
 bible.id='next-bible-panel';bible.append(head('Bible'),bibleBody);bibleBody.append(get('bible-view'));
 const bibleSearch=bible.querySelector('#bible-query'),version=bible.querySelector('#bible-version'),bibleFind=bible.querySelector('#search-bible');
 bibleSearch.placeholder='Search Scripture';bibleSearch.title='Search by reference or keyword';
 const bibleToolbar=el('div','sidebar-bible-toolbar'),searchGroup=el('div','sidebar-bible-search');
 const glass=document.createElementNS('http://www.w3.org/2000/svg','svg'),path=document.createElementNS(glass.namespaceURI,'path');
 glass.setAttribute('viewBox','0 0 24 24');glass.setAttribute('aria-hidden','true');path.setAttribute('d','M16 16l4 4m-2.5-9a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0');glass.append(path);
 bibleFind.classList.remove('primary');bibleFind.setAttribute('aria-label','Search');bibleFind.title='Search';
 const legacySearch=bibleSearch.parentElement,legacyTranslation=version.closest('.translation-strip');
 legacySearch.before(bibleToolbar);searchGroup.append(bibleSearch,bibleFind,glass);bibleToolbar.append(searchGroup,version);
 version.setAttribute('aria-label','Translation');legacySearch.remove();legacyTranslation.hidden=true;
 const hideBibleAdd=()=>{bibleAdd.hidden=bibleAdd.disabled;};
 const bibleAdd=bible.querySelector('#add-bible');bibleAdd.textContent='Add to presentation';bibleAdd.onclick=addBiblePassage;
 const extra=bible.querySelector('.asset-advanced'),importBible=extra.querySelector('#import-bible'),importRow=el('div','sidebar-bible-add-row');
 importBible.textContent='+ Add Bible';importBible.setAttribute('aria-label','Add Bible');
 importBible.title='Import a Bible translation you have permission to use';
 importRow.append(importBible);bibleToolbar.after(importRow);extra.remove();
 bibleAdd.after(bible.querySelector('#bible-attribution'));
 hideBibleAdd();new MutationObserver(hideBibleAdd).observe(bibleAdd,{attributes:true,attributeFilter:['disabled']});

 const messages=el('section','sidebar-tool');messages.id='next-messages';
 const messageHead=head('Messages','next-close-messages'),messageBody=el('div','sidebar-body sidebar-messages');
 const prompt=el('div','sidebar-message-empty'),authHost=el('div','sidebar-message-auth'),connectStatus=el('p','sidebar-form-error');
 const connect=button('Connect church',async()=>{
  connectStatus.textContent='';connect.disabled=true;
  try{await window.AxiomProMode.setMode('connected',{signInHost:authHost});}
  catch(error){connectStatus.textContent=error.message;}
  finally{connect.disabled=false;}
 },'next-connect-church');
 connect.classList.add('primary');
 connectStatus.setAttribute('role','status');authHost.hidden=true;prompt.append(connect,connectStatus);
 const unread=get('pro-unread');messageHead.lastElementChild.before(unread);team.querySelector('.navigator-heading').hidden=true;
 messageBody.append(prompt,authHost,team);messages.append(messageHead,messageBody);
 authHost.addEventListener('axiom-inline-account-change',syncMessages);
 function closeMessagesConnect(){window.AxiomCloud?.closeInlineSignIn(authHost);connectStatus.textContent='';}
 function syncMessages(){
  const context=window.AxiomProContext,linked=!!context?.church&&window.AxiomProMode?.mode!=='standalone';
  team.hidden=!linked;prompt.hidden=linked||!authHost.hidden;unread.hidden=!linked;
 }

 const preferences=el('section','sidebar-tool desk-settings'),prefsBody=el('div','sidebar-body sidebar-settings');
 preferences.id='next-settings-panel';preferences.append(head('Settings'),prefsBody);
 for(const [title,nodes] of [
  ['Appearance',[settings.querySelector('#desk-theme').closest('label')]],
  ['Workspace',[settings.querySelector('.next-settings-actions')]],
  ['Church & account',[get('desk-account')]],
  ['Updates',[get('desk-updates')]]
 ]){
  const group=el('section','sidebar-settings-group'),heading=el('h3','',title);
  if(title==='Appearance'){
   nodes[0].firstChild.nodeValue='Theme';
   const select=nodes[0].querySelector('select');select.options[0].text='Dark';select.options[1].text='Light';
   nodes[0].classList.add('sidebar-settings-theme');
   const scriptureSelect=el('select');scriptureSelect.id='next-scripture-theme';scriptureSelect.setAttribute('aria-label','Bible theme');
   const swatch=el('span','sidebar-scripture-theme-swatch');swatch.setAttribute('aria-hidden','true');swatch.textContent='Aa';
   for(const theme of State.scriptureThemes)scriptureSelect.append(new Option(theme.label,theme.id));
   const refreshSwatch=()=>{const theme=State.scriptureTheme();scriptureSelect.value=theme.id;swatch.style.backgroundColor=theme.bg;swatch.style.color=theme.fg;};
   refreshSwatch();
   scriptureSelect.onchange=()=>{if(!State.setScriptureTheme(scriptureSelect.value))notice('Could not save the Scripture theme.');refreshSwatch();};
   const scriptureField=field('Bible theme',scriptureSelect);
   const scriptureRow=el('div','sidebar-scripture-theme');scriptureRow.append(scriptureField,swatch);
   const help=el('p','sidebar-empty','For new Bible slides. Existing slides stay as they are.');help.id='next-scripture-theme-help';
   scriptureSelect.setAttribute('aria-describedby',help.id);
   nodes.push(scriptureRow,help);
  }
  const workspaceLabel=nodes[0].querySelector?.('.workspace-picker label');if(workspaceLabel)workspaceLabel.textContent='Church';
  group.append(heading,...nodes);prefsBody.append(group);
 }
 settings.showModal=()=>open('settings');settings.close=()=>close(true);

 const add=el('section','sidebar-tool');add.id='next-add-panel';
 const addBody=el('div','sidebar-body sidebar-add'),menu=el('div','sidebar-add-menu'),addForm=el('form','sidebar-compose'),buttons=el('div','sidebar-compose-actions');
 const caption=el('p','sidebar-empty'),title=el('input'),content=el('textarea'),error=el('p','sidebar-form-error'),count=el('small','sidebar-empty'),editExisting=button('Edit existing song',()=>{}),submit=button('Add to presentation',()=>{}),back=button('Back',()=>songsOwnComposer?closeSongComposer():selectForm(null));
 title.maxLength=120;content.required=true;content.maxLength=20000;content.rows=7;submit.type='submit';submit.classList.add('primary');error.setAttribute('role','alert');error.hidden=true;
 const titleField=field('Title',title),contentField=field('Text',content);count.setAttribute('role','status');editExisting.hidden=true;buttons.append(back,submit);addForm.append(titleField,contentField,caption,count,error,editExisting,buttons);
 const media=el('div','sidebar-add-menu sidebar-media'),mediaHeading=el('h3','','Add media'),mediaOptions=el('div','sidebar-media-options'),status=el('p','sidebar-empty');
 status.setAttribute('role','status');
 function mediaOption(label,description,id,ink,action){
  const control=button('',action,id),svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),path=document.createElementNS(svg.namespaceURI,'path');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');path.setAttribute('d',ink);svg.append(path);
  const copy=el('span','sidebar-media-label');copy.append(el('strong','',label),el('small','',description));
  control.classList.add('sidebar-media-option');control.ariaLabel=label;control.append(svg,copy);return control;
 }
 mediaOptions.append(
  mediaOption('Images','Photos and artwork','next-add-images','M3 4h18v16H3z M3 16l5-5 4 4 3-3 6 6 M16 8h.01',()=>doImport('image')),
  mediaOption('Videos','Video clips and loops','next-add-videos','M4 5h16v14H4z m6 4 5 3-5 3z',()=>doImport('video')),
  mediaOption('PDF or PowerPoint','Import pages as slides','next-add-document','M6 3h8l4 4v14H6z M14 3v5h4 M9 12h6m-6 4h6',()=>doImport('document'))
 );
 if(window.AxiomCamera)mediaOptions.append(mediaOption('Live camera','Connect a video source','next-add-camera','M3 7h12v10H3z m12 3 6-3v10l-6-3',()=>window.AxiomCamera.open()));
 const mediaBack=button('Back',()=>{selectForm(null);get('desk-add-media').focus();});mediaBack.classList.add('sidebar-media-back');
 media.append(mediaHeading,mediaOptions,status,mediaBack);
 let kind=null,destination=null,importing=false,editorId=null,songsOwnComposer=false,saving=false;
 function closeSongComposer(focus=true){
  songsOwnComposer=false;songsTitle.textContent='Songs';songToolbar.hidden=songList.hidden=false;
  addBody.insertBefore(addForm,media);selectForm(null);
  if(focus)newSong.focus();
 }
 function showSongComposer(song=null){
  songsOwnComposer=true;songsTitle.textContent=song?'Edit song':'New song';
  songToolbar.hidden=songList.hidden=true;songsBody.append(addForm);
  selectForm('song');
  if(song){editorId=song.id;title.value=song.title;content.value=song.slides.map(s=>s.text||'').join('\n\n');caption.textContent='Blank line between verses. Changes apply to future uses of this song.';submit.textContent='Save lyrics';paintCount();}
 }
 function selectForm(next){
  kind=next;editorId=null;menu.hidden=!!kind;addForm.hidden=kind!=='text'&&kind!=='song';media.hidden=kind!=='media';
  if(kind==='text'||kind==='song'){
   const lyrics=kind==='song';destination=target();const deck=service().decks.find(d=>d.id===destination.deckId);
   addForm.classList.toggle('sidebar-compose-song',lyrics);
   caption.textContent=lyrics?'Blank line between verses.':'Leave a blank line to start a new slide.';
   titleField.firstChild.nodeValue=lyrics?'Song title':'Title (optional)';title.required=lyrics;
   title.placeholder=lyrics?'e.g. Amazing Grace':deck?.name||'Text slide';
   contentField.firstChild.nodeValue=lyrics?'Lyrics':'Text';content.placeholder=lyrics?'Paste or type lyrics…':'Type or paste text…';
   addForm.reset();error.hidden=editExisting.hidden=true;submit.textContent='Add to presentation';paintCount();title.focus();
  }else if(kind==='media'){destination=target();status.textContent='';get('next-add-images').focus();}
 }
 function paintCount(){
  count.hidden=kind!=='song'&&kind!=='text';if(!count.hidden){const n=(kind==='song'?Model.lyricSlides:Model.textSlides)(content.value).length;count.textContent=n+(n===1?' slide':' slides');}
 }
 title.addEventListener('input',()=>{if(!editExisting.hidden){error.hidden=editExisting.hidden=true;}});
 content.addEventListener('input',paintCount);
 function editSong(id){
  const song=project.library.find(i=>i.id===id);if(!song)return;
  showSongComposer(song);
 }
 async function doImport(type){
  if(importing)return;importing=true;const options={target:destination||target(),onProgress:(_,message)=>status.textContent=message};
  const controls=[...media.querySelectorAll('button')];for(const b of controls)b.disabled=true;
  status.textContent='Choose your file…';
  try{const result=type==='document'?await importSlideDocument(options):await importMedia(type,false,options);status.textContent=result?'Added to the current presentation.':'';}
  catch(e){status.textContent=e.message||'Could not import this file.';}
  finally{importing=false;for(const b of controls)b.disabled=false;}
 }
 for(const [id,label,action] of [
  ['desk-add-text','Text',()=>selectForm('text')],['next-add-song','Song',()=>selectForm('song')],['desk-add-media','Media',()=>selectForm('media')],['desk-add-bible','Scripture',()=>open('bible')]
 ]){
  const b=get(id)||button(label,action,id);b.textContent=label;b.ariaLabel='Add '+label.toLowerCase();b.onclick=action;b.removeAttribute('aria-haspopup');b.removeAttribute('aria-controls');menu.append(b);
 }
 add.append(head('Add'),addBody);addBody.append(menu,addForm,media);selectForm(null);
 addForm.onsubmit=async e=>{
  e.preventDefault();if(saving)return;
  const lyrics=kind==='song',raw=content.value.trim(),name=lyrics?title.value.trim().replace(/\s+/g,' '):title.value.trim(),dest=destination;
  if(!raw||lyrics&&!name)return;
  const lines=(lyrics?Model.lyricSlides:Model.textSlides)(raw);
  if(!lines.length||lines.length>500){error.textContent='Keep this to 500 slides or fewer.';error.hidden=false;return;}
  const duplicate=lyrics&&catalogSongs().get(songKey(name));
  if(duplicate&&duplicate.id!==editorId){
   error.textContent='A song named “'+duplicate.title+'” already exists.';error.hidden=false;
   editExisting.onclick=()=>showSongComposer(duplicate);editExisting.hidden=false;return;
  }
  saving=true;submit.disabled=true;
  try{
   const slides=lines.map((text,i)=>({...((lyrics?State.lyricSlide:State.newTextSlide)||State.newSlide)(text),title:lyrics||lines.length>1?'Slide '+(i+1):name||'Text slide'}));
   if(editorId){
    const song=project.library.find(i=>i.id===editorId);
    if(!song)throw Error('This song is no longer available.');
    const uses=project.services.flatMap(service=>service.entries.filter(entry=>entry.itemId===song.id));
    if(uses.length&&project.library.length>=3000)throw Error('The content library is full.');
    mutate(()=>{
     // The library entry stays canonical. Existing service cues retain the lyrics and
     // slide IDs they were prepared with, even if one is on-air at the moment.
     if(uses.length){
      const snapshot={...clone(song),id:State.uid(),songSnapshot:true};delete snapshot.songSource;
      project.library.push(snapshot);uses.forEach(entry=>{entry.itemId=snapshot.id;});
     }
     // Hide older same-title variants in the song picker, without deleting their content.
     const oldKey=songKey(song.title);
     for(const item of project.library)if(item!==song&&item.contentType==='lyrics'&&songKey(item.title)===oldKey){item.songSnapshot=true;delete item.songSource;}
     song.title=name;song.contentType='lyrics';song.songSource=true;
     song.slides=slides.map((s,i)=>({...s,...song.slides[i],id:song.slides[i]?.id||s.id,text:s.text,title:s.title}));
    });
    closeSongComposer();paintSongs();window.AxiomPremium?.feedback('Lyrics saved','Your song is ready to reuse');return;
   }
   const added=await addItem(name||'Text slide',slides,{target:dest,lyrics});
   if(!added)return;
   if(songsOwnComposer){closeSongComposer();paintSongs();}else{selectForm(null);get(lyrics?'next-add-song':'desk-add-text').focus();}
   window.AxiomPremium?.feedback(lyrics?'Song added':'Text added','Added to the current presentation');
  }catch(e){error.textContent=e.message||'Could not add the slide.';error.hidden=false;}
  finally{saving=false;submit.disabled=false;}
 };
 return {songs,bible,messages,settings:preferences,add,paintSongs,syncMessages,closeMessagesConnect,resetAdd:()=>songsOwnComposer?closeSongComposer(false):selectForm(null),showAdd:selectForm};
}
window.AxiomSidebarPanels={create};
})();
