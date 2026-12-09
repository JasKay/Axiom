/* Side panels reuse the same persistent project and audience output as the desk. */
(()=>{'use strict';
const get=id=>document.getElementById(id);
const el=(tag,className,text)=>{const n=document.createElement(tag);if(className)n.className=className;if(text!==undefined)n.textContent=text;return n;};
const button=(text,action,id)=>{const n=el('button','next-button',text);n.type='button';n.onclick=action;if(id)n.id=id;return n;};
const field=(label,input)=>{const node=el('label','sidebar-field',label);node.append(input);return node;};
const target=()=>{const active=service();return {serviceId:active.id,deckId:active.activeDeckId};};
function create({open,close,head,team,settings,quick}){
 const songs=el('section','sidebar-tool');songs.id='next-songs-dialog';
 const songsBody=el('div','sidebar-body sidebar-songs'),search=el('input');search.type='search';search.placeholder='Find a song';search.ariaLabel='Search songs';
 const newSong=button('New song',()=>{open('add');selectForm('song');});newSong.classList.add('primary');
 const songList=el('div','sidebar-song-list'),songEmpty=el('p','sidebar-empty');
 const manage=el('details','sidebar-song-manager'),playlists=el('summary','','Manage playlists');
 manage.append(playlists,document.querySelector('.desk-playlists'));
 songsBody.append(search,newSong,songList,manage);songs.append(head('Songs','next-songs-close'),songsBody);
 function addSong(id){
  const content=project.library.find(i=>i.id===id);if(!content)return notice('This song is no longer available.');
  const targetService=service(),deck=targetService.activeDeckId;
  if(targetService.archived)return notice('Choose an active presentation.');
  if(!content.slides.some(s=>s.text?.trim()))return notice('This song has no lyrics yet.');
  if(project.library.length>=3000||targetService.entries.length>=3000)return notice('The presentation or content library is full.');
  mutate(()=>{const copy={...clone(content),id:State.uid(),contentType:'lyrics',slides:content.slides.map(s=>({...clone(s),id:State.uid()}))};const entry=AxiomPresentations.attach(targetService,copy.id,State.uid,deck);project.library.push(copy);selectedEntry=entry.id;page=0;view='service';});
  window.AxiomPremium?.feedback('Song added','Added to the current presentation');
 }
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
   edit.classList.add('sidebar-saved-song');edit.ariaLabel='Edit lyrics for '+record.title;edit.title=record.title;
   add.classList.add('sidebar-icon');add.title=add.ariaLabel='Add '+record.title+' to the presentation';
   row.append(edit,add);songList.append(row);
  }
 }
 search.oninput=paintSongs;

 const bible=el('section','sidebar-tool'),bibleBody=el('div','sidebar-body sidebar-bible');
 bible.id='next-bible-panel';bible.append(head('Bible'),bibleBody);bibleBody.append(get('bible-view'));
 const bibleSearch=bible.querySelector('#bible-query');bibleSearch.placeholder='John 3:16 or keywords';
 const bibleAdd=bible.querySelector('#add-bible');bibleAdd.textContent='Add to presentation';bibleAdd.onclick=addBiblePassage;
 const extra=bible.querySelector('.asset-advanced');extra.querySelector('summary').textContent='Import translation';
 const quickActions=el('details','sidebar-bible-shortcuts');
 quickActions.append(el('summary','','Shortcuts'),button('Quick Scripture',()=>quick(false),'next-quick-scripture'),button('History',()=>quick(true),'next-scripture-history'));
 bibleBody.append(quickActions);

 const messages=el('section','sidebar-tool');messages.id='next-messages';
 const messageHead=head('Messages','next-close-messages'),messageBody=el('div','sidebar-body sidebar-messages'),connect=button('Connect church',()=>run(()=>window.AxiomProMode?.setMode('connected')),'next-connect-church');
 connect.classList.add('primary');const prompt=el('div','sidebar-empty');prompt.append(connect);
 const unread=get('pro-unread');messageHead.lastElementChild.before(unread);team.querySelector('.navigator-heading').hidden=true;
 messageBody.append(prompt,team);messages.append(messageHead,messageBody);
 function syncMessages(){
  const context=window.AxiomProContext,linked=!!context?.church&&window.AxiomProMode?.mode!=='standalone';
  team.hidden=!linked;prompt.hidden=linked;unread.hidden=!linked;
 }

 const preferences=el('section','sidebar-tool desk-settings'),prefsBody=el('div','sidebar-body sidebar-settings');
 preferences.id='next-settings-panel';preferences.append(head('Settings'),prefsBody);
 prefsBody.append(...[...settings.children].filter(n=>!n.matches('.asset-dialog-header')));
 settings.showModal=()=>open('settings');settings.close=()=>close(true);

 const add=el('section','sidebar-tool');add.id='next-add-panel';
 const addBody=el('div','sidebar-body sidebar-add'),menu=el('div','sidebar-add-menu'),addForm=el('form','sidebar-compose'),buttons=el('div','sidebar-compose-actions');
 const caption=el('p','sidebar-empty'),title=el('input'),content=el('textarea'),error=el('p','sidebar-form-error'),count=el('small','sidebar-empty'),submit=button('Add to presentation',()=>{}),back=button('Back',()=>editorId?open('songs'):selectForm(null));
 title.maxLength=120;content.required=true;content.maxLength=20000;content.rows=7;submit.type='submit';submit.classList.add('primary');error.setAttribute('role','alert');error.hidden=true;
 const titleField=field('Title',title),contentField=field('Text',content);count.setAttribute('role','status');buttons.append(back,submit);addForm.append(caption,titleField,contentField,count,error,buttons);
 const media=el('div','sidebar-add-menu sidebar-media');const status=el('p','sidebar-empty');status.setAttribute('role','status');
 media.append(el('p','sidebar-empty','Add a file from this device.'),button('Images',()=>doImport('image'),'next-add-images'),button('Videos',()=>doImport('video'),'next-add-videos'),button('PDF or PowerPoint',()=>doImport('document'),'next-add-document'),button('Back',()=>selectForm(null)),status);
 if(window.AxiomCamera)media.insertBefore(button('Live camera',()=>window.AxiomCamera.open(),'next-add-camera'),status.previousElementSibling);
 let kind=null,destination=null,importing=false,editorId=null;
 function selectForm(next){
  kind=next;editorId=null;menu.hidden=!!kind;addForm.hidden=kind!=='text'&&kind!=='song';media.hidden=kind!=='media';
  if(kind==='text'||kind==='song'){
   const lyrics=kind==='song';destination=target();const deck=service().decks.find(d=>d.id===destination.deckId);
   caption.textContent=lyrics?'Leave a blank line between verses.':'Blank lines separate paragraphs.';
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
  open('add');selectForm('song');editorId=id;title.value=song.title;
  content.value=song.slides.map(s=>s.text||'').join('\n\n');submit.textContent='Save lyrics';paintCount();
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
    open('songs');window.AxiomPremium?.feedback('Lyrics saved','Your song is ready to reuse');return;
   }
   await addItem(name||'Text slide',slides,{target:dest,lyrics});selectForm(null);get(lyrics?'next-add-song':'desk-add-text').focus();
   window.AxiomPremium?.feedback(lyrics?'Song added':'Text added','Added to the current presentation');
  }catch(e){error.textContent=e.message||'Could not add the slide.';error.hidden=false;}
 };
 return {songs,bible,messages,settings:preferences,add,paintSongs,syncMessages,resetAdd:()=>selectForm(null),showAdd:selectForm};
}
window.AxiomSidebarPanels={create};
})();
