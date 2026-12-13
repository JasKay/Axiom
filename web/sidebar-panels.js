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
 let songStamp='';
 function paintSongs(){
  if(!project)return;
  const saved=new Set((project.playlists||[]).flatMap(p=>p.itemIds)),needle=search.value.trim().toLowerCase(),unique=new Map();
  // Prefer the curated source to the copies created for individual services.
  const library=project.library.filter(i=>i.contentType==='lyrics'||saved.has(i.id)).sort((a,b)=>Number(saved.has(b.id))-Number(saved.has(a.id)));
  for(const item of library){const key=item.title.trim().toLowerCase();const signature=JSON.stringify([key,item.slides.map(s=>s.text)]);if(key.includes(needle)&&!unique.has(signature))unique.set(signature,item);}
  const records=[...unique.values()].sort((a,b)=>a.title.localeCompare(b.title)),stamp=JSON.stringify([needle,records.map(r=>[r.id,r.title,r.slides?.length])]);if(stamp===songStamp)return;songStamp=stamp;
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
 const extra=bible.querySelector('.asset-advanced');extra.querySelector('summary').textContent='Import translation';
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
  }
  const workspaceLabel=nodes[0].querySelector?.('.workspace-picker label');if(workspaceLabel)workspaceLabel.textContent='Church';
  group.append(heading,...nodes);prefsBody.append(group);
 }
 settings.showModal=()=>open('settings');settings.close=()=>close(true);

 const add=el('section','sidebar-tool');add.id='next-add-panel';
 const addBody=el('div','sidebar-body sidebar-add'),menu=el('div','sidebar-add-menu'),addForm=el('form','sidebar-compose'),buttons=el('div','sidebar-compose-actions');
 const caption=el('p','sidebar-empty'),title=el('input'),content=el('textarea'),error=el('p','sidebar-form-error'),count=el('small','sidebar-empty'),submit=button('Add to presentation',()=>{}),back=button('Back',()=>songsOwnComposer?closeSongComposer():selectForm(null));
 title.maxLength=120;content.required=true;content.maxLength=20000;content.rows=7;submit.type='submit';submit.classList.add('primary');error.setAttribute('role','alert');error.hidden=true;
 const titleField=field('Title',title),contentField=field('Text',content);count.setAttribute('role','status');buttons.append(back,submit);addForm.append(titleField,contentField,caption,count,error,buttons);
 const media=el('div','sidebar-add-menu sidebar-media');const status=el('p','sidebar-empty');status.setAttribute('role','status');
 media.append(el('p','sidebar-empty','Add a file from this device.'),button('Images',()=>doImport('image'),'next-add-images'),button('Videos',()=>doImport('video'),'next-add-videos'),button('PDF or PowerPoint',()=>doImport('document'),'next-add-document'),button('Back',()=>selectForm(null)),status);
 if(window.AxiomCamera)media.insertBefore(button('Live camera',()=>window.AxiomCamera.open(),'next-add-camera'),status.previousElementSibling);
 let kind=null,destination=null,importing=false,editorId=null,songsOwnComposer=false;
 function closeSongComposer(focus=true){
  songsOwnComposer=false;songsTitle.textContent='Songs';songToolbar.hidden=songList.hidden=false;
  addBody.insertBefore(addForm,media);selectForm(null);
  if(focus)newSong.focus();
 }
 function showSongComposer(song=null){
  songsOwnComposer=true;songsTitle.textContent=song?'Edit song':'New song';
  songToolbar.hidden=songList.hidden=true;songsBody.append(addForm);
  selectForm('song');
  if(song){editorId=song.id;title.value=song.title;content.value=song.slides.map(s=>s.text||'').join('\n\n');submit.textContent='Save lyrics';paintCount();}
 }
 function selectForm(next){
  kind=next;editorId=null;menu.hidden=!!kind;addForm.hidden=kind!=='text'&&kind!=='song';media.hidden=kind!=='media';
  if(kind==='text'||kind==='song'){
   const lyrics=kind==='song';destination=target();const deck=service().decks.find(d=>d.id===destination.deckId);
   addForm.classList.toggle('sidebar-compose-song',lyrics);
   caption.textContent=lyrics?'Blank line between verses.':'Blank lines separate paragraphs.';
   titleField.firstChild.nodeValue=lyrics?'Song title':'Title (optional)';title.required=lyrics;
   title.placeholder=lyrics?'e.g. Amazing Grace':deck?.name||'Text slide';
   contentField.firstChild.nodeValue=lyrics?'Lyrics':'Text';content.placeholder=lyrics?'Paste or type lyrics…':'Type or paste text…';
   addForm.reset();error.hidden=true;submit.textContent='Add to presentation';paintCount();title.focus();
  }else if(kind==='media'){status.textContent='';get('next-add-images').focus();}
 }
 function paintCount(){
  count.hidden=kind!=='song';if(!count.hidden){const n=Model.lyricSlides(content.value).length;count.textContent=n+(n===1?' slide':' slides');}
 }
 content.addEventListener('input',paintCount);
 function editSong(id){
  const song=project.library.find(i=>i.id===id);if(!song)return;
  showSongComposer(song);
 }
 async function doImport(type){
  if(importing)return;importing=true;const options={target:target(),onProgress:(_,message)=>status.textContent=message};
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
  e.preventDefault();const lyrics=kind==='song',raw=content.value.trim(),name=title.value.trim(),dest=destination;if(!raw||lyrics&&!name)return;
  const lines=lyrics?Model.lyricSlides(raw):[raw];
  if(!lines.length||lines.length>500){error.textContent='Keep the song to 500 slides or fewer.';error.hidden=false;return;}
  try{
   const slides=lines.map((t,i)=>({...((lyrics?State.lyricSlide:State.newTextSlide)||State.newSlide)(t),title:lyrics?'Slide '+(i+1):name||'Text slide'}));
   if(editorId){
    mutate(()=>{
     const song=project.library.find(i=>i.id===editorId);
     if(!song)throw Error('This song is no longer available.');
     const playlist=(project.playlists||[]).find(p=>p.itemIds.includes(song.id));
     const editable=playlist?AxiomCuration.editablePlaylistItem(project,playlist,song.id,State.uid):song;
     editable.title=name;editable.contentType='lyrics';
     editable.slides=slides.map((s,i)=>({...s,...editable.slides[i],id:editable.slides[i]?.id||s.id,text:s.text,title:s.title}));
    });
    closeSongComposer();paintSongs();window.AxiomPremium?.feedback('Lyrics saved','Your song is ready to reuse');return;
   }
   await addItem(name||'Text slide',slides,{target:dest,lyrics});
   if(songsOwnComposer){closeSongComposer();paintSongs();}else{selectForm(null);get(lyrics?'next-add-song':'desk-add-text').focus();}
   window.AxiomPremium?.feedback(lyrics?'Song added':'Text added','Added to the current presentation');
  }catch(e){error.textContent=e.message||'Could not add the slide.';error.hidden=false;}
 };
 return {songs,bible,messages,settings:preferences,add,paintSongs,syncMessages,closeMessagesConnect,resetAdd:()=>songsOwnComposer?closeSongComposer(false):selectForm(null),showAdd:selectForm};
}
window.AxiomSidebarPanels={create};
})();
