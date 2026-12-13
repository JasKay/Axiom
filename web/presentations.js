/* Presentation folders extend existing service entries without changing saved slide IDs. */
(function(root){'use strict';
function ensure(service){if(!Array.isArray(service.decks)||!service.decks.length)service.decks=[{id:service.id+':main',name:'Main presentation'}];if(!service.decks.some(d=>d.id===service.activeDeckId))service.activeDeckId=service.decks[0].id;for(const e of service.entries)if(!service.decks.some(d=>d.id===e.deckId))e.deckId=service.decks[0].id;return service;}
function entries(service,id){ensure(service);return service.entries.filter(e=>e.deckId===(id||service.activeDeckId));}
function create(service,name,uid){ensure(service);const title=String(name||'').trim();if(!title||title.length>100)throw Error('Enter a presentation name under 100 characters');if(service.decks.length>=50)throw Error('Keep up to 50 presentations per service');const deck={id:uid(),name:title};service.decks.push(deck);service.activeDeckId=deck.id;return deck;}
function attach(service,itemId,uid,deckId,slot){ensure(service);if(service.entries.length>=3000)throw Error('This service is full');const id=deckId||service.activeDeckId;if(!service.decks.some(d=>d.id===id))throw Error('Presentation not found');const entry={id:uid(),itemId,deckId:id};const anchor=slot?.entryId?service.entries.findIndex(e=>e.id===slot.entryId&&e.deckId===id):-1;if(slot?.entryId&&anchor<0)throw Error('The insertion point moved. Choose a new position.');if(anchor<0)service.entries.push(entry);else service.entries.splice(anchor+(slot.before?0:1),0,entry);return entry;}
function move(service,id,target){const from=service.entries.findIndex(e=>e.id===id),to=service.entries.findIndex(e=>e.id===target);if(from<0||to<0||service.entries[from].deckId!==service.entries[to].deckId)return false;service.entries.splice(to,0,service.entries.splice(from,1)[0]);return true;}
function moveAt(service,id,target,before){
 if(id===target)return false;
 const source=service.entries.find(e=>e.id===id),anchor=service.entries.find(e=>e.id===target);
 if(!source||!anchor||source.deckId!==anchor.deckId)return false;
 service.entries.splice(service.entries.indexOf(source),1);
 service.entries.splice(service.entries.indexOf(anchor)+(before?0:1),0,source);
 return true;
}
// Explicit headers divide the presentation into contiguous groups. Existing cue IDs are unchanged.
function runningGroups(service,library){
 const items=new Map(library.map(item=>[item.id,item]));
 const groups=[{header:null,children:[]}];
 for(const row of entries(service)){
  const item=items.get(row.itemId);
  if(item?.sectionHeader===true&&item.sectionLevel!==2)groups.push({header:row,children:[]});
  else groups.at(-1).children.push(row);
 }
 return groups;
}
function runningSectionEnd(service,library,id){
 const group=runningGroups(service,library).find(({header,children})=>header?.id===id||children.some(row=>row.id===id));
 return group?.header?(group.children.at(-1)||group.header).id:id;
}
function moveRunning(service,library,id,target,before){
 if(!id||!target||id===target)return false;
 const groups=runningGroups(service,library);
 const source=groups.findIndex(({header,children})=>header?.id===id||children.some(row=>row.id===id));
 const dest=groups.findIndex(({header,children})=>header?.id===target||children.some(row=>row.id===target));
 if(source<0||dest<0)return false;
 if(groups[source].header?.id!==id){
  const items=new Map(library.map(item=>[item.id,item]));
  const isSub=row=>items.get(row.itemId)?.sectionHeader===true&&items.get(row.itemId)?.sectionLevel===2;
  const children=groups[source].children;
  const from=children.findIndex(row=>row.id===id);
  if(!isSub(children[from]))return typeof before==='boolean'?moveAt(service,id,target,before):move(service,id,target);
  if(!groups[dest].header)return false;
  const next=children.findIndex((row,i)=>i>from&&isSub(row));
  const block=children.slice(from,next<0?children.length:next);
  const blockIds=new Set(block.map(row=>row.id));
  if(blockIds.has(target))return false;
  const active=entries(service),movingDown=active.findIndex(row=>row.id===id)<active.findIndex(row=>row.id===target);
  const destination=groups[dest],at=destination.children.findIndex(row=>row.id===target);
  let reference=destination.header,insertBefore=false;
  if(at>=0){
   const prior=destination.children.slice(0,at+1).findLastIndex(isSub);
   const following=prior<0?-1:destination.children.findIndex((row,i)=>i>prior&&isSub(row));
   insertBefore=typeof before==='boolean'?before:!movingDown;
   reference=prior<0?destination.children[at]:insertBefore?destination.children[prior]:destination.children[(following<0?destination.children.length:following)-1];
  }
  if(blockIds.has(reference.id))return false;
  const rest=active.filter(row=>!blockIds.has(row.id)),position=rest.indexOf(reference)+(insertBefore?0:1);
  rest.splice(position,0,...block);
  let cursor=0;service.entries=service.entries.map(row=>row.deckId===service.activeDeckId?rest[cursor++]:row);
  return true;
 }
 if(source===dest)return false;
 // The first group contains any unsectioned material; a header must never absorb it.
 if(dest===0)return false;
 const reordered=[...groups],moved=reordered.splice(source,1)[0];
 const at=typeof before==='boolean'?reordered.indexOf(groups[dest])+(before?0:1):dest;
 if(at===source)return false;
 reordered.splice(at,0,moved);
 const rows=reordered.flatMap(({header,children})=>header?[header,...children]:children);
 let cursor=0;service.entries=service.entries.map(row=>row.deckId===service.activeDeckId?rows[cursor++]:row);
 return true;
}
function moveEntry(project,sourceId,entryId,targetId,deckId){const source=project.services.find(s=>s.id===sourceId),target=project.services.find(s=>s.id===targetId);if(!source||!target)throw Error('Choose an available service');ensure(source);ensure(target);const entry=source.entries.find(e=>e.id===entryId);if(!entry||!target.decks.some(d=>d.id===deckId))throw Error('Choose an available presentation');if(source===target&&entry.deckId===deckId)return entry;if(source!==target&&target.entries.length>=3000)throw Error('This service is full');source.entries=source.entries.filter(e=>e.id!==entryId);entry.deckId=deckId;target.entries.push(entry);return entry;}
function moveDeck(project,sourceId,deckId,targetId,uid){const source=project.services.find(s=>s.id===sourceId),target=project.services.find(s=>s.id===targetId);if(!source||!target)throw Error('Choose an available service');ensure(source);ensure(target);const deck=source.decks.find(d=>d.id===deckId);if(!deck)throw Error('Presentation not found');if(source===target)return deck;const content=source.entries.filter(e=>e.deckId===deckId);if(target.decks.length>=50||target.entries.length+content.length>3000)throw Error('The destination service is full');if(target.decks.some(d=>d.id===deckId))throw Error('This presentation already exists in that service');source.decks=source.decks.filter(d=>d.id!==deckId);source.entries=source.entries.filter(e=>e.deckId!==deckId);if(!source.decks.length)source.decks.push({id:uid(),name:'Main presentation'});if(source.activeDeckId===deckId)source.activeDeckId=source.decks[0].id;target.decks.push(deck);target.entries.push(...content);target.activeDeckId=deck.id;return deck;}
function duplicateDeck(project,serviceId,deckId,uid){const service=project.services.find(s=>s.id===serviceId);if(!service)throw Error('Service not found');ensure(service);const original=service.decks.find(d=>d.id===deckId);if(!original)throw Error('Presentation not found');const source=entries(service,deckId),itemIds=[...new Set(source.map(e=>e.itemId))];if(service.decks.length>=50||service.entries.length+source.length>3000||project.library.length+itemIds.length>3000)throw Error('There is not enough space to duplicate this presentation');const items=itemIds.map(id=>{const item=project.library.find(i=>i.id===id);if(!item)throw Error('Presentation content is missing');return item;});const names=new Set(service.decks.map(d=>d.name));let number=1,name;do{const suffix=number===1?' (copy)':' (copy '+number+')';name=original.name.slice(0,100-suffix.length)+suffix;number++;}while(names.has(name));const deck={id:uid(),name},copies=new Map(items.map(item=>{const copy=JSON.parse(JSON.stringify(item));copy.id=uid();copy.slides.forEach(slide=>slide.id=uid());return [item.id,copy];})),newEntries=source.map(entry=>({...entry,id:uid(),deckId:deck.id,itemId:copies.get(entry.itemId).id}));project.library.push(...copies.values());service.decks.push(deck);service.entries.push(...newEntries);service.activeDeckId=deck.id;return deck;}
// A move appends sections in running order; shared library items are never split in place.
function canMovePagesTo(source,target,deckId,fromDeckId){
  return !!source&&!!target&&!target.archived&&(source===target||(!source.cloud&&!target.cloud))
    &&(source!==target||deckId!==fromDeckId)&&target.decks?.some(d=>d.id===deckId)
    &&(!source.cloud||(source.decks?.[0]?.id!==fromDeckId&&target.decks?.[0]?.id!==deckId));
}
function movePages(project,sourceId,fromDeckId,targetId,deckId,refs,uid){
  const source=project.services.find(s=>s.id===sourceId),target=project.services.find(s=>s.id===targetId);
  if(!source?.decks?.some(d=>d.id===fromDeckId)||!canMovePagesTo(source,target,deckId,fromDeckId))throw Error('Choose a different available presentation.');
  if(!Array.isArray(refs)||!refs.length)throw Error('Select at least one page.');
  const selected=new Map();
  for(const {entryId,slideId} of refs){if(!selected.has(entryId))selected.set(entryId,new Set());selected.get(entryId).add(slideId);}
  const byItem=new Map(project.library.map(i=>[i.id,i])),usage=new Map();
  for(const service of project.services)for(const entry of service.entries)usage.set(entry.itemId,(usage.get(entry.itemId)||0)+1);
  const playlistItems=new Set((project.playlists||[]).flatMap(p=>p.itemIds));
  const plans=source.entries.filter(e=>selected.has(e.id)).map(entry=>{
    const content=byItem.get(entry.itemId),ids=selected.get(entry.id),pages=content?.slides.filter(s=>ids.has(s.id))||[];
    if(entry.deckId!==fromDeckId||pages.length!==ids.size)throw Error('Some selected pages are no longer available.');
    return {entry,content,pages,remaining:content.slides.filter(s=>!ids.has(s.id)),shared:usage.get(content.id)>1||playlistItems.has(content.id)};
  });
  if(plans.length!==selected.size)throw Error('Some selected pages are no longer available.');
  const newEntries=plans.filter(p=>p.remaining.length).length, extraItems=plans.reduce((n,p)=>n+(p.remaining.length?(p.shared?2:1):0),0);
  if(target.entries.length+(source===target?newEntries:plans.length)>3000||project.library.length+extraItems>3000)throw Error('The destination presentation or content library is full.');
  const copy=value=>JSON.parse(JSON.stringify(value)),remove=new Set(),added=[],library=[],splits=[];
  for(const {entry,content,pages,remaining,shared} of plans){
    if(!remaining.length){remove.add(entry.id);added.push({...entry,deckId});continue;}
    const moved={...copy(content),id:uid(),slides:pages.map(s=>({...copy(s),id:uid()}))};
    library.push(moved);added.push({...entry,id:uid(),itemId:moved.id,deckId});
    if(shared){const rest={...copy(content),id:uid(),slides:remaining.map(copy)};library.push(rest);splits.push(()=>{entry.itemId=rest.id;});}
    else splits.push(()=>{content.slides=remaining;});
  }
  for(const split of splits)split();
  project.library.push(...library);
  source.entries=source.entries.filter(e=>!remove.has(e.id));
  target.entries.push(...added);
  return added;
}
const api={ensure,entries,create,attach,move,moveAt,runningGroups,runningSectionEnd,moveRunning,moveEntry,moveDeck,duplicateDeck,canMovePagesTo,movePages};if(typeof module==='object'&&module.exports)module.exports=api;else root.AxiomPresentations=api;
})(typeof window==='undefined'?globalThis:window);
