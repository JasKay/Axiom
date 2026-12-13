/* Moving presentation content keeps shared sources and on-air snapshots intact. */
(function(root){'use strict';const copy=x=>JSON.parse(JSON.stringify(x));
function entry(project,serviceId,entryId){const service=project.services.find(s=>s.id===serviceId),entry=service?.entries.find(e=>e.id===entryId),item=project.library.find(i=>i.id===entry?.itemId);if(!entry||!item)throw Error('This section is no longer available');return {service,entry,item};}
function editable(project,context,uid){const uses=project.services.reduce((n,s)=>n+s.entries.filter(e=>e.itemId===context.item.id).length,0);if(uses>1||project.playlists?.some(list=>list.itemIds.includes(context.item.id))){if(project.library.length>=3000)throw Error('The content library is full');const item=copy(context.item);item.id=uid();context.entry.itemId=item.id;project.library.push(item);context.item=item;}return context.item;}
function moveSlide(project,serviceId,fromId,slideId,toId,beforeId,uid){const source=entry(project,serviceId,fromId),target=entry(project,serviceId,toId),index=source.item.slides.findIndex(s=>s.id===slideId);if(index<0)throw Error('This slide is no longer available');if(source.entry.deckId!==target.entry.deckId)throw Error('Choose a section in this presentation');if(fromId===toId){const to=beforeId?source.item.slides.findIndex(s=>s.id===beforeId):source.item.slides.length;if(to<0||index===to||beforeId===slideId)return {entryId:toId,slideId};const item=editable(project,source,uid),moved=item.slides.splice(index,1)[0];item.slides.splice(index<to?to-1:to,0,moved);return {entryId:toId,slideId};}if(target.item.slides.length>=500)throw Error('This section is full');const needed=project.services.reduce((n,s)=>n+s.entries.filter(e=>e.itemId===source.item.id||e.itemId===target.item.id).length,0);if(project.library.length+needed>3000)throw Error('The content library is full');const moved=copy(source.item.slides[index]),destination=editable(project,target,uid);if(destination.slides.some(s=>s.id===moved.id))moved.id=uid();const targetIndex=beforeId?destination.slides.findIndex(s=>s.id===beforeId):-1;destination.slides.splice(targetIndex<0?destination.slides.length:targetIndex,0,moved);if(source.item.slides.length===1&&!source.item.sectionHeader)source.service.entries=source.service.entries.filter(e=>e.id!==fromId);else editable(project,source,uid).slides.splice(index,1);return {entryId:toId,slideId:moved.id};}
function insertSlides(project,serviceId,deckId,targetEntryId,slides,uid,beforeId,afterId){
 const target=entry(project,serviceId,targetEntryId);
 if(target.entry.deckId!==deckId)throw Error('Choose a section in this presentation');
 if(target.item.slides.length+slides.length>500)throw Error('This section is full');
 const anchor=beforeId||afterId;
 const at=anchor?target.item.slides.findIndex(s=>s.id===anchor):target.item.slides.length;
 if(at<0)throw Error('The insertion point moved. Choose a new position.');
 const pages=copy(slides).map(s=>({...s,id:uid()}));
 if(!pages.length)throw Error('No slides to add');
 editable(project,target,uid).slides.splice(at+(afterId?1:0),0,...pages);
 return {entryId:targetEntryId,slideId:pages[0].id};
}
function insert(project,serviceId,deckId,itemId,targetEntryId,uid,{beforeId,afterId,slot,independent}={}){
 const service=project.services.find(s=>s.id===serviceId),source=project.library.find(i=>i.id===itemId);
 if(!service||!source?.slides.length||!service.decks?.some(d=>d.id===deckId))throw Error('Choose an available presentation');
 if(targetEntryId){
  const target=entry(project,serviceId,targetEntryId);
  if(target.entry.deckId!==deckId)throw Error('Choose a section in this presentation');
  if(!target.item.sectionHeader||beforeId||afterId)return insertSlides(project,serviceId,deckId,targetEntryId,source.slides,uid,beforeId,afterId);
  // A drop on the section itself creates a named cue, not unnamed slides in the heading.
  slot={entryId:targetEntryId};
 }
 const Presentations=typeof module==='object'&&module.exports?require('./presentations.js'):root.AxiomPresentations;
 if(!slot&&!independent){
  const reused=Presentations.attach(service,itemId,uid,deckId);
  return {entryId:reused.id,slideId:source.slides[0].id};
 }
 if(project.library.length>=3000)throw Error('The content library is full');
 const content={...copy(source),id:uid(),slides:source.slides.map(s=>({...copy(s),id:uid()}))};
 const attached=Presentations.attach(service,content.id,uid,deckId,slot);
 project.library.push(content);
 return {entryId:attached.id,slideId:content.slides[0].id};
}
const api={moveSlide,insert,insertSlides};if(typeof module==='object'&&module.exports)module.exports=api;else root.AxiomDeskContent=api;})(typeof window!=='undefined'?window:globalThis);
