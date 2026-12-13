(()=>{'use strict';
const $=id=>document.getElementById(id), shell=window.desktopShell, params=new URLSearchParams(location.search), role=params.get('view'), output=role==='audience'||role==='speaker', token=output?params.get('session'):crypto.randomUUID(), time=n=>{const t=Math.floor(Math.max(0,Number(n)||0));return String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0')}, uid=()=>crypto.randomUUID();
const el=(tag,text,cls)=>{const x=document.createElement(tag);if(text!=null)x.textContent=text;if(cls)x.className=cls;return x};
const localMedia=/^presenter:\/\/app\/local-media\/[0-9a-f-]{36}\.(jpg|jpeg|png|webp|gif|bmp|avif|mp4|m4v|webm|ogv|mov)$/;
const bus=new BroadcastChannel('axiom-events:'+token);
function paint(node,cue,{black=false,stamp='',videoAt=0,videoStarted=0,audio=false}={}){
 const key=black||!cue?'black':JSON.stringify([cue.id,cue.title,cue.caption,cue.media?.src,stamp]);
 if(node.dataset.key===key)return node.querySelector('video');
 node.dataset.key=key;node.classList.toggle('blacked',key==='black');node.replaceChildren();
 if(key==='black')return null;
 const m=cue.media;
 if(m&&localMedia.test(m.src)){
  if(m.type.startsWith('video/')){
   const v=el('video');v.preload='auto';v.playsInline=true;v.muted=!audio;v.src=m.src;
   if(videoStarted)v.addEventListener('loadedmetadata',()=>{if(!v.isConnected)return;const t=videoAt+Math.max(0,(Date.now()-videoStarted)/1000);if(t>=v.duration){v.currentTime=Math.max(0,v.duration-.03);return}v.currentTime=t;v.play().catch(()=>{});},{once:true});
   v.addEventListener('error',()=>{if(v.isConnected){v.remove();node.append(el('strong',cue.title));}},{once:true});node.append(v);return v;
  }
  const img=el('img');img.alt=cue.title;img.src=m.src;img.addEventListener('error',()=>{if(img.isConnected){img.remove();node.append(el('strong',cue.title));}},{once:true});node.append(img);return null;
 }
 const content=el('div');content.append(el('strong',cue.title));if(cue.caption)content.append(el('span',cue.caption));node.append(content);return null;
}
if(output){
 if(!token||!/^[0-9a-f-]{36}$/.test(token))return;
 $('output').hidden=false;const view=el('div',null,role==='audience'?'screen program':'speaker');$('output').append(view);let last=Date.now();
 const title=el('h1','Waiting for cue'),clock=el('div','00:00','clock'),up=el('p'),noteOut=el('p',null,'note');
 if(role==='speaker')view.append(title,clock,up,noteOut);else paint(view,null);
 bus.onmessage=({data:d})=>{
  if(d.type!=='state')return;last=Date.now();
  if(role==='audience'){paint(view,d.live,{black:d.black,videoAt:d.videoAt,videoStarted:d.videoStarted,stamp:d.stamp,audio:true});return}
  title.textContent=d.live?.title||'Waiting for cue';clock.textContent=(d.remaining<0?'+':'')+time(Math.abs(d.remaining));clock.classList.toggle('over',d.remaining<0);up.textContent=d.next?'Next: '+d.next.title:'No upcoming cue';noteOut.textContent=d.note;
 };
 const pulse=()=>{bus.postMessage({type:'ready',role});if(Date.now()-last>4500){if(role==='audience')paint(view,null);else{title.textContent='Operator disconnected';clock.textContent='00:00';up.textContent='';noteOut.textContent='';}}};pulse();setInterval(pulse,1000);return;
}
$('operator').hidden=false;
const KEY='axiom-events-v1';let data={projects:[],active:null}, loadOk=true;
try{const raw=localStorage.getItem(KEY);if(raw){const parsed=JSON.parse(raw);if(!Array.isArray(parsed.projects)||parsed.projects.some(p=>!Array.isArray(p.cues)))throw Error();data=parsed}}catch{loadOk=false;$('save-status').textContent='Could not load saved events. Existing data will not be overwritten.'}
const save=()=>{if(!loadOk)return false;try{localStorage.setItem(KEY,JSON.stringify(data));$('save-status').textContent='Saved on this computer.';return true}catch{$('save-status').textContent='Not saved. Check available storage before closing Axiom.';return false;}};
const event=()=>data.projects.find(x=>x.id===data.active), rows=()=>event()?.cues??[];
let pageIndex=0,selected=rows()[0]?.id, live=null, black=true, note='', runStart=0, elapsed=0, videoAt=0, videoStarted=0, stamp=0, dragId='', pendingMedia=null,pendingPages=[], importing=false, checking=0, checked=null;
const previewCue=()=>{const c=current();return c?.pages?.length?{...c,media:c.pages[pageIndex],pages:undefined}:c};
const current=()=>rows().find(c=>c.id===selected), next=()=>{const i=live?rows().findIndex(c=>c.id===live.id):-1;return rows()[i+1]}, now=()=>Date.now(), remaining=()=>live?live.min*60-Math.floor(elapsed+(runStart?(now()-runStart)/1000:0)):0;
const seen={audience:0,speaker:0}, online=role=>now()-seen[role]<3500;
const status=t=>$('cue-status').textContent=t;
function tell(){const d={type:'state',live,black,note,remaining:remaining(),next:next(),videoAt,videoStarted,stamp};bus.postMessage(d);return d}
bus.onmessage=({data:d})=>{if(d.type==='ready'&&Object.hasOwn(seen,d.role)){seen[d.role]=now();tell();}};
function renderProjects(){
 $('project').replaceChildren(...(event()?[]:[new Option('Choose an event','')]),...data.projects.map(x=>new Option(x.name,x.id,x.id===data.active,x.id===data.active)));
 $('add').disabled=!event();$('sample').hidden=data.projects.some(p=>p.sample);
}
function move(id,to){const list=rows(),from=list.findIndex(x=>x.id===id);if(from<0||to<0||to>=list.length||from===to)return;list.splice(to,0,list.splice(from,1)[0]);save();renderCues();tick()}
function renderCues(){
 const active=document.activeElement?.dataset.cue,list=rows(),i=list.findIndex(c=>c.id===selected);$('cues').replaceChildren(...list.map(c=>{
  const b=el('button',null,'cue'),r=el('span',null,'row');b.dataset.cue=c.id;b.setAttribute('aria-pressed',String(c.id===selected));r.append(el('strong',c.title));if(live?.id===c.id)r.append(el('small','ON AIR','is-live'));b.append(r,el('small',[(c.owner||null),c.min+' min',c.media?.name||(c.pages?.length?c.pages.length+' slides':null)].filter(Boolean).join(' · ')));
  b.draggable=true;b.ondragstart=e=>{dragId=c.id;e.dataTransfer.setData('text/plain',c.id);e.dataTransfer.effectAllowed='move'};b.ondragend=()=>dragId='';b.ondragover=e=>{if(dragId&&dragId!==c.id)e.preventDefault()};b.ondrop=e=>{if(!dragId)return;e.preventDefault();move(dragId,list.indexOf(c));dragId=''};
  b.onclick=()=>choose(c.id);return b;
 }));if(!list.length)$('cues').append(el('p',event()?'Add cues for the moments you’ll send live.':'Start with a new event or try the sample.','empty'));
 if(active)$('cues').querySelector('[data-cue="'+selected+'"]')?.focus();$('up').disabled=i<1;$('down').disabled=i<0||i>=list.length-1;
}
function renderForm(){const c=current();$('edit').hidden=!c;if(!c)return;
 $('cue-title').value=c.title;$('caption').value=c.caption;$('owner').value=c.owner;$('duration').value=c.min;$('media').value='';pendingMedia=c.media??null;pendingPages=c.pages??[];
 $('media-status').textContent=pendingMedia?.name||(pendingPages.length?pendingPages.length+' slides attached.':'Media is copied into Axiom.');$('clear-media').disabled=!pendingMedia&&!pendingPages.length;$('delete').disabled=live?.id===c.id;
}
function showPreview(){
 const deck=current()?.pages??[];pageIndex=Math.min(pageIndex,Math.max(0,deck.length-1));$('deck-nav').hidden=!deck.length;$('page-number').textContent='Slide '+(pageIndex+1)+' of '+deck.length;$('prev-slide').disabled=pageIndex===0;$('next-slide').disabled=pageIndex>=deck.length-1;
 const c=previewCue(),v=paint($('preview'),c);$('transport').hidden=!c?.media?.type.startsWith('video/');if(v){for(const ev of ['loadedmetadata','timeupdate','play','pause','ended','error'])v.addEventListener(ev,()=>{if(v.isConnected)transport(v)});}
 transport(v);
}
function transport(v=$('preview').querySelector('video')){
 const usable=!!v&&Number.isFinite(v.duration)&&v.duration>0&&!v.error,pos=usable?v.currentTime:0;$('seek').disabled=!usable;$('play').disabled=!usable;$('seek').max=usable?String(v.duration):0;
 if(document.activeElement!==$('seek'))$('seek').value=pos;
 $('elapsed').textContent=time(pos)+' elapsed';$('left').textContent=usable?time(v.duration-pos)+' left':previewCue()?.media?.type.startsWith('video/')?($('preview').querySelector('video')?'Loading video…':'Video unavailable'):'';
 $('play').textContent=v&&!v.paused?'Pause':'Play';$('go').disabled=!current()||(previewCue().media?.type.startsWith('video/')&&!usable);
}
function choose(id){if(selected===id)return;selected=id;pageIndex=0;renderCues();renderForm();showPreview();status('Preview ready. Audience output is unchanged.')}
function tick(){
 const d=tell(), x=d.remaining;
 paint($('program'),d.live,{black:d.black,videoAt:d.videoAt,videoStarted:d.videoStarted,stamp:d.stamp});
 $('live-name').textContent=d.black?'Blackout':d.live?.title||'Blackout';
 $('time').textContent=(x<0?'+':'')+time(Math.abs(x));$('time').classList.toggle('over',x<0);
 $('running').textContent=live?(x<0?'Over time · ':runStart?'Counting down · ':'Paused · ')+live.title:'No cue on air';
 $('next').textContent=d.next?'Up next: '+d.next.title:'No upcoming cue';
 const rest=rows().slice(live?rows().findIndex(c=>c.id===live.id)+1:0);
 const mins=rest.reduce((n,c)=>n+c.min,0);
 $('finish').textContent=(live||mins)?'Projected finish: '+new Intl.DateTimeFormat(undefined,{hour:'numeric',minute:'2-digit'}).format(now()+(Math.max(0,x)+mins*60)*1000):'';
 $('toggle').disabled=!live;$('toggle').textContent=runStart?'Pause timer':'Resume timer';
 $('blank').disabled=!live;$('blank').textContent=black&&live?'Restore output':'Blackout';
 if($('checks').open)showChecks();
}
function setEvent(id){
 if(live&&!black&&!confirm('Switch events and black out audience output?')){$('project').value=data.active;return false;}
 data.active=id;pageIndex=0;selected=rows()[0]?.id;live=null;black=true;note='';$('note').value='';$('sent').textContent='';runStart=elapsed=videoAt=videoStarted=0;stamp++;checked=null;
 save();renderProjects();renderCues();renderForm();showPreview();tick();status('Audience output is black until you go live.');return true;
}
function create(name,sample=false){
 if(data.projects.length>=100){status('This computer has 100 saved events.');return false}
 const cues=sample?[['Welcome','Northline Summit','House',5],['Keynote','Building what’s next','Amara Lee',20],['Panel','From idea to impact','Host and guests',25],['Closing','Thank you for joining us','Host',5]].map(([title,caption,owner,min])=>({id:uid(),title,caption,owner,min,media:null})):[];
 const p={id:uid(),name,sample,cues};data.projects.push(p);if(!setEvent(p.id)){data.projects.pop();return false}return true;
}
$('create-form').onsubmit=e=>{e.preventDefault();const name=$('event-name').value.trim();if(name&&create(name))$('create').close();};$('new-event').onclick=()=>{$('event-name').value='';$('create').showModal()};$('cancel').onclick=()=>$('create').close();$('project').onchange=e=>setEvent(e.target.value);$('sample').onclick=()=>create('Northline Summit',true);
$('add').onclick=()=>{if(!event()||rows().length>=500)return;const cue={id:uid(),title:'New cue',caption:'',owner:'',min:5,media:null};rows().push(cue);save();choose(cue.id);$('edit').open=true;$('cue-title').select()};
$('up').onclick=()=>move(selected,rows().findIndex(c=>c.id===selected)-1);$('down').onclick=()=>move(selected,rows().findIndex(c=>c.id===selected)+1);
$('delete').onclick=()=>{const c=current();if(!c||live?.id===c.id||!confirm('Delete this cue from the run of show?'))return;const i=rows().indexOf(c);rows().splice(i,1);selected=rows()[Math.min(i,rows().length-1)]?.id;pageIndex=0;save();renderCues();renderForm();showPreview();tick()};
$('save-cue').onclick=()=>{const c=current(),title=$('cue-title').value.trim(),min=$('duration').valueAsNumber;if(!c||importing)return;if(!title||!Number.isInteger(min)||min<1||min>240){$('media-status').textContent='Enter a title and a duration from 1 to 240 minutes.';return}Object.assign(c,{title,min,caption:$('caption').value.trim(),owner:$('owner').value.trim(),media:pendingMedia,pages:pendingPages});checked=null;const saved=save();renderCues();showPreview();tick();$('media-status').textContent=saved?'Cue saved. Current audience output is unchanged.':'Cue changed, but not saved to disk.';};
$('clear-media').onclick=()=>{pendingMedia=null;pendingPages=[];$('media').value='';$('clear-media').disabled=true;$('media-status').textContent='Save cue to remove the media.'};
$('media').onchange=async e=>{const f=e.target.files[0],id=selected;if(!f||importing)return;if(!shell?.importMedia){$('media-status').textContent='Import media in the Axiom desktop app.';return}
 importing=true;$('save-cue').disabled=true;$('media-status').textContent='Copying '+f.name+'…';try{if(/\.(pdf|pptx)$/i.test(f.name)){
  if(f.size>40*1024*1024)throw Error('Choose a presentation smaller than 40 MB.');
  const {importDocument}=await import('./documents.js'), slides=await importDocument(f,(_pct,msg)=>{if(selected===id)$('media-status').textContent=msg});
  if(selected!==id)return;
  const pages=[];
  for(const [index,slide] of slides.entries()){
   if(selected!==id)return;
   const data=slide.src.split(',')[1],m=await shell.saveEventSlide(data);
   pages.push({...m,name:f.name+' · slide '+(index+1)});$('media-status').textContent='Saving slide '+(index+1)+' of '+slides.length+'…';
  }
  pendingPages=pages;pendingMedia=null;$('clear-media').disabled=false;$('media-status').textContent=pages.length+' slides ready. Save cue to attach them.';return;
 }
 const m=await shell.importMedia(f);if(!m||!localMedia.test(m.src))throw Error('Choose a supported image or video.');if(selected!==id)return;pendingMedia={...m,name:f.name};pendingPages=[];$('clear-media').disabled=false;$('media-status').textContent=f.name+' copied. Save cue to attach it.';}catch(err){if(selected===id)$('media-status').textContent=err.message?.split('Error: ').at(-1)||'Unable to import media.';}finally{importing=false;$('save-cue').disabled=false;}};
$('prev-slide').onclick=()=>{pageIndex--;showPreview()};$('next-slide').onclick=()=>{pageIndex++;showPreview()};
$('seek').oninput=e=>{const v=$('preview').querySelector('video');if(v){v.currentTime=Number(e.target.value);transport(v)}};
$('play').onclick=()=>{const v=$('preview').querySelector('video');if(v){if(v.paused)v.play().catch(()=>status('This video could not play. Try MP4 or WebM.'));else v.pause();}};
$('go').onclick=()=>{const c=previewCue();if(!c||$('go').disabled)return;const v=$('preview').querySelector('video');if(v?.ended){status('Preview is at the end. Scrub to the point you want first.');return;}const sameCue=live?.id===c.id;live=structuredClone(c);videoAt=v?.currentTime||0;v?.pause();videoStarted=v?now():0;if(!sameCue){elapsed=0;runStart=now();}black=false;stamp++;$('delete').disabled=true;renderCues();tick();status(live.title+' is on air.');};
$('blank').onclick=()=>{black=!black;stamp++;tick();status(black?'Audience output is blacked out.':'Audience output restored.');};
$('toggle').onclick=()=>{if(!live)return;if(runStart){elapsed+=(now()-runStart)/1000;runStart=0}else runStart=now();tick()};
$('send').onclick=()=>{note=$('note').value.trim();$('sent').textContent=note?(online('speaker')?'Note sent to speaker.':'Note ready for the speaker screen.'):'Speaker note cleared.';tell()};
function showChecks(){
 const risks=checked?.missing??[],bad=checked?.unplayable??[];
 const items=[['Run of show',rows().length?rows().length+' cues':'No cues yet'],['Local media',checked?.error?'Could not check media':checked?(risks.length||bad.length?'Check '+[...risks,...bad].join(', '):'Ready · '+checked.total+' files'):'Checking…'],['Audience screen',online('audience')?'Responding':'Not open'],['Speaker screen',online('speaker')?'Responding':'Optional · not open']];
 const key=JSON.stringify(items);if($('results').dataset.key===key)return;$('results').dataset.key=key;$('results').replaceChildren(...items.map(([a,b])=>{const r=el('div',null,'row');r.append(el('strong',a),el('small',b));return r}));
}
function playable(m){return new Promise(resolve=>{const n=el(m.type.startsWith('video/')?'video':'img');let settled=false;const end=x=>{if(settled)return;settled=true;clearTimeout(deadline);n.removeAttribute('src');if(n instanceof HTMLMediaElement)n.load();resolve(x)};const deadline=setTimeout(()=>end(false),3500);n.addEventListener(m.type.startsWith('video/')?'loadedmetadata':'load',()=>end(true),{once:true});n.addEventListener('error',()=>end(false),{once:true});if(n instanceof HTMLMediaElement)n.preload='metadata';n.src=m.src;});}
$('preflight').onclick=async()=>{const mark=++checking,media=rows().flatMap(c=>c.pages?.length?c.pages:c.media?[c.media]:[]);checked=null;showChecks();$('checks').showModal();try{const result=media.length?(await Promise.all(Array.from({length:Math.ceil(media.length/200)},(_,i)=>shell.checkEventMedia(media.slice(i*200,(i+1)*200).map(m=>m.src))))).flat():[];if(!Array.isArray(result)||result.length!==media.length)throw Error();const bad=[];for(let i=0;i<media.length&&checking===mark;i+=5){const batch=media.slice(i,i+5);const flags=await Promise.all(batch.map((m,j)=>result[i+j]?playable(m):Promise.resolve(true)));flags.forEach((ok,j)=>{if(!ok)bad.push(batch[j].name)});}if(checking===mark)checked={total:media.length,missing:media.filter((_,i)=>!result[i]).map(m=>m.name),unplayable:bad};}catch{if(checking===mark)checked={error:true};}if($('checks').open)showChecks();};
$('close').onclick=()=>$('checks').close();$('checks').onclose=()=>{checking++};
async function displays(){
 try{const known=await shell.eventDisplays();for(const r of ['audience','speaker']){const s=$(r+'-display'),prev=s.value||'windowed';s.replaceChildren(new Option('Windowed','windowed'),...known.map(d=>new Option(d.label+(d.primary?' · primary':''),String(d.id))));s.value=[...s.options].some(o=>o.value===prev)?prev:'windowed';}$('display-status').textContent=known.length===1?'One display detected. Connect more screens to choose where output goes.':known.length+' displays detected.';}catch{$('display-status').textContent='Display selection is available in the desktop app.';}
}
$('refresh-displays').onclick=displays;
for(const r of ['audience','speaker'])$(r).onclick=async()=>{try{if(!shell?.openEventOutput)throw Error('Open Axiom Events in the desktop app.');await shell.openEventOutput(r,token,$(r+'-display').value||'windowed');status((r==='speaker'?'Speaker':'Audience')+' screen opened.');}catch(err){status(err.message?.split('Error: ').at(-1)||'Could not open display.');}};
renderProjects();renderCues();renderForm();showPreview();tick();displays();setInterval(tick,250);
})();
