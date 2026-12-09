'use strict';
const assert=require('node:assert/strict'),deskAction=require('./desk-actions.cjs');
module.exports=async function(p){
 if(await p.locator('#next-assets').getAttribute('aria-expanded')!=='true')await p.locator('#next-assets').click();
 await p.locator('#next-library-content').click();
 const picker=p.locator('#next-service-picker'),switcher=p.locator('#next-service-switch');
 const session=async open=>{
  if(open){await p.locator('dialog[open]').waitFor({state:'hidden'});if(!await picker.isVisible())await switcher.click();await picker.waitFor({state:'visible'});}
  else {if(await picker.isVisible())await p.locator('#next-services-back').click();await picker.waitFor({state:'hidden'});}
 };
 const presentation=async name=>{await session(true);await p.locator('.studio-service.current .tree-add-presentation').click();await p.locator('#deck-inline-name').fill(name);await p.locator('#deck-inline-name').press('Enter');await session(false);};
 const option=async id=>{await session(true);const menu=picker.locator('.next-presentation-actions');assert.equal(await menu.getAttribute('open'),null,'Presentation actions should start closed when reopening Services');await menu.locator('summary').click();await menu.locator('[data-original='+id+']').click();await session(false);};
 const saved=await p.evaluate(()=>structuredClone(project));
 try{
  await p.evaluate(()=>{project=State.create();selectedEntry=null;page=0;normaliseSelection();setView('service');});
  assert.equal(await p.locator('.sidebar #team-view').isVisible(),false);
  await p.locator('#next-open-messages').click();
  assert.ok(await p.locator('#next-messages #next-connect-church').isVisible());await p.locator('#next-close-messages').click();
  assert.ok(await p.locator('#next-songs').isVisible());
  await presentation('Announcements');await p.locator('#next-assets').click();await p.locator('#next-library-content').click();await p.locator('.desk-library-add').first().click();await p.locator('.desk-destination-form').getByRole('button',{name:'Add here',exact:true}).click();
  assert.equal(await p.locator('#active-deck option:checked').textContent(),'Announcements');assert.equal(await p.locator('.playlist-entry').count(),1);
  await p.locator('#next-songs').click();await p.getByText('Manage playlists',{exact:true}).click();await p.locator('.desk-playlists .navigator-heading > button').click();await p.locator('#premium-playlist-content input').fill('Sunday song');await p.locator('#premium-playlist-content textarea').fill('Sunday lyrics');await p.locator('#premium-playlist-content').getByRole('button',{name:'Save lyrics',exact:true}).click();
  assert.equal(await p.evaluate(()=>project.playlists[0].itemIds.length),1);await p.locator('.premium-playlist-item').click({button:'right'});await p.locator('.premium-context').getByRole('menuitem',{name:'Add to slides',exact:true}).click();assert.equal(await p.locator('.playlist-entry').count(),2);await p.locator('#next-songs-close').click();
  await session(true);await p.locator('#quick-new-service').click();await p.locator('#view-title').fill('Evening meeting');await p.locator('#view-title').press('Enter');await session(false);
  assert.equal(await p.locator('.playlist-entry').count(),0);await option('archive-meeting');assert.equal(await p.evaluate(()=>service().archived),true);await option('archive-meeting');assert.equal(await p.evaluate(()=>service().archived),false);
  const target=await p.evaluate(()=>project.services.find(s=>s.id!==service().id).id);await presentation('Instant presentation');await deskAction(p,'text','Text');const add=p.locator('#next-add-panel');await add.getByLabel('Text',{exact:true}).fill('An instant presentation');await add.getByRole('button',{name:'Add to presentation',exact:true}).click();await add.getByRole('button',{name:'Add text',exact:true}).waitFor();await p.keyboard.press('Escape');const id=await p.evaluate(()=>selectedEntry);
  await p.locator('.slide-card').first().click({button:'right'});await p.locator('.next-section-actions summary').click();await p.locator('#move-item').click();await p.locator('#move-service-target').selectOption(target);await p.locator('#move-content-form [type=submit]').click();assert.equal(await p.evaluate(()=>selectedEntry),id);assert.equal(await p.evaluate(()=>service().id),target);
  await option('move-deck');await p.locator('#move-service-target').selectOption(await p.evaluate(()=>project.services.find(s=>s.id!==service().id).id));await p.locator('#move-content-form [type=submit]').click();const count=await p.evaluate(()=>project.library.length);await option('delete-deck');await p.locator('#premium-confirm').getByRole('button',{name:'Confirm',exact:true}).click();assert.equal(await p.evaluate(()=>project.library.length),count);
  await session(true);const actions=p.locator('.studio-service.current .desk-service-actions');await actions.locator('summary').click();await actions.getByRole('button',{name:'Delete',exact:true}).click();await p.locator('#premium-confirm').getByRole('button',{name:'Confirm',exact:true}).click();await session(false);assert.equal(await p.evaluate(()=>project.services.some(s=>s.name==='Evening meeting')),false);await p.evaluate(()=>State.validate(project));
  console.log('PASS native playlist save/reuse, session/presentation creation, archive, moves and deletion through approved chrome');
 }finally{await p.evaluate(saved=>{project=saved;selectedEntry=null;page=0;normaliseSelection();setView('service');},saved);await p.evaluate(()=>AxiomSaveForUpdate());}
};
