'use strict';
// Native rehearsal using two unpacked Axiom executables and a disposable shared profile.
// This tests data migration/reopen, not installer replacement or a physical screen.
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {_electron}=require('playwright-core'),deskAction=require('./desk-actions.cjs');

const baselineVersion='0.4.44', song='QA Sunday song', serviceName='QA Sunday gathering';
const lyrics=['Come and sing together\nCarry the good with you','This is the second verse'];
const savedEdit='Edit saved before quitting';
const profilePrefix='axiom-upgrade-rehearsal-';
const settingsOn=async page=>{
  const panel=page.locator('#next-settings-panel');
  if(!await panel.isVisible())await page.locator('.desk-gear').click();
  await panel.waitFor();
};
const snapshot=page=>page.evaluate(()=>({
  services:project.services.map(s=>({id:s.id,name:s.name,decks:s.decks,entries:s.entries})),
  activeService:project.activeServiceId,
  lyrics:project.library.filter(i=>i.contentType==='lyrics').map(i=>({
    id:i.id,title:i.title,slides:i.slides.map(s=>({id:s.id,text:s.text,bgImage:s.bgImage,bgDim:s.bgDim,bgFit:s.bgFit}))
  })),
  backgrounds:project.backgrounds||[],
  theme:localStorage.getItem('axiom-desk-theme')
}));

async function open(executable,profile){
  const env={...process.env,AXIOM_SMOKE_USER_DATA:profile};
  delete env.ELECTRON_RUN_AS_NODE;
  const app=await _electron.launch({executablePath:executable,env,timeout:60000});
  try{
    assert.equal(await fs.realpath(await app.evaluate(({app})=>app.getPath('userData'))),await fs.realpath(profile));
    const page=await app.firstWindow();page.setDefaultTimeout(15000);
    // Block renderer HTTP requests, while allowing Axiom's local presenter:// protocol.
    // A real network disconnection and real monitor are separate manual gates.
    await page.context().route(/^https?:\/\//,route=>route.abort('internetdisconnected'));
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.waitForFunction(()=>window.AxiomNext&&typeof project!=='undefined'&&!!project);
    return {app,page,errors};
  }catch(error){await app.close().catch(()=>{});throw error;}
}
async function seed(page){
  await page.locator('#next-service-switch').click();
  await page.locator('#quick-new-service').click();
  await page.locator('#view-title').fill(serviceName);
  await page.locator('#view-title').press('Enter');
  await page.waitForFunction(name=>service().name===name,serviceName);
  await deskAction(page,'song','Song');
  const composer=page.locator('#next-add-panel');
  await composer.getByLabel('Song title').fill(song);
  await composer.getByLabel('Lyrics',{exact:true}).fill(lyrics.join('\n\n'));
  await composer.getByRole('button',{name:'Add to presentation',exact:true}).click();
  await page.waitForFunction(name=>item()?.title===name&&item().slides.length===2,song);

  // Use a generated image, not a real church asset or account.
  const bytes=await page.evaluate(()=>{
    const canvas=document.createElement('canvas');canvas.width=320;canvas.height=180;
    const ctx=canvas.getContext('2d');ctx.fillStyle='#433457';ctx.fillRect(0,0,320,180);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  await page.locator('#editor').evaluate(e=>e.open=true);
  await page.locator('#desk-backgrounds').click();
  await page.locator('#background-upload').setInputFiles({name:'QA purple.png',mimeType:'image/png',buffer:Buffer.from(bytes,'base64')});
  await page.getByRole('button',{name:'Preview QA purple background',exact:true}).click();
  await page.locator('#background-fit').selectOption('contain');
  await page.locator('#background-dim').press('End');
  await page.getByRole('button',{name:'Apply background',exact:true}).click();
  await page.locator('#close-slide-editor').click();

  await settingsOn(page);
  const theme=page.locator('#desk-theme');
  const old=await theme.inputValue();
  const next=await theme.locator('option').evaluateAll((options,current)=>options.find(option=>option.value!==current)?.value,old);
  assert.ok(next,'Expected another theme option');
  await theme.selectOption(next);
  await page.waitForFunction(theme=>localStorage.getItem('axiom-desk-theme')===theme,next);
  await page.waitForFunction(()=>document.getElementById('save-status').textContent==='Saved on this device');

  const expected=await snapshot(page);
  assert.ok(expected.services.some(s=>s.name===serviceName));
  assert.deepEqual(expected.lyrics.find(i=>i.title===song)?.slides.map(s=>s.text),lyrics);
  const background=expected.backgrounds.find(b=>b.name==='QA purple');
  assert.ok(background?.src.startsWith('data:image/jpeg'));
  assert.equal(expected.lyrics.find(i=>i.title===song)?.slides[0].bgImage,background.src);
  assert.equal(expected.lyrics.find(i=>i.title===song)?.slides[0].bgFit,'contain');
  assert.equal(expected.theme,next);
  return expected;
}
async function outputCheck(app,page){
  // Cue a saved lyric, open the independent Program window and verify it
  // doesn't show the private selection until the operator presses Go Live.
  const title=await page.evaluate(()=>item()?.title);
  assert.equal(title,song,'The saved service should reopen on its first song');
  const first=lyrics[0].split('\n')[0];
  const liveButton=page.locator('#go-live'), before=await page.evaluate(()=>JSON.stringify(live));
  const popup=app.waitForEvent('window',{timeout:15000});
  await page.locator('#open-output').click();
  const output=await popup;
  output.setDefaultTimeout(15000);
  try{
    await output.locator('#screen').waitFor({state:'attached'});
    assert.equal(await page.evaluate(()=>JSON.stringify(live)),before);
    assert.ok(!(await output.locator('#screen').textContent()).includes(first),'Preview leaked to Program');
    await liveButton.click();
    await output.waitForFunction(text=>document.getElementById('screen')?.textContent.includes(text),first);
    // The currently implemented compact controls are keyboard-safe. Exercise the
    // actual rail when present, and retain the operator's B shortcut as a fallback.
    const rightClose=page.locator('#next-close-live, #next-close-slide, #next-close-timer, #next-close-production, #next-right-toggle').filter({visible:true}).first();
    if(await rightClose.isVisible())await rightClose.click();
    if(await page.locator('#next-rail-blackout').isVisible())await page.locator('#next-rail-blackout').click();
    else await page.keyboard.press('b');
    await output.waitForFunction(text=>!document.getElementById('screen')?.textContent.includes(text),first);
    if(await page.locator('#next-rail-blackout').isVisible())await page.locator('#next-rail-blackout').click();
    else await page.keyboard.press('b');
    await output.waitForFunction(text=>document.getElementById('screen')?.textContent.includes(text),first);
    if(await page.locator('#next-live-tab').isVisible())await page.locator('#next-live-tab').click();
  }finally{await output.close();}
}
async function main(){
  const [baseline,candidate]=process.argv.slice(2);
  assert.ok(baseline&&candidate,'Usage: node desktop/rehearse-upgrade.cjs <0.4.44 executable> <candidate executable>');
  const oldPath=await fs.realpath(baseline),newPath=await fs.realpath(candidate);
  assert.notEqual(oldPath,newPath,'Supply separately packaged baseline and candidate executables');
  const profile=await fs.mkdtemp(path.join(os.tmpdir(),profilePrefix));let app;
  try{
    let run=await open(oldPath,profile);app=run.app;
    const old=await run.page.evaluate(()=>desktopShell.getAppInfo());
    assert.equal(old.version,baselineVersion);
    const expected=await seed(run.page);
    assert.deepEqual(run.errors,[]);await app.close();app=null;
    console.log('PASS 0.4.44 saved a sample service, song, image background and theme in the test profile.');

    run=await open(newPath,profile);app=run.app;
    const current=await run.page.evaluate(()=>desktopShell.getAppInfo());
    if(process.env.AXIOM_EXPECTED_CANDIDATE_COMMIT)assert.equal(current.commit,process.env.AXIOM_EXPECTED_CANDIDATE_COMMIT);
    // A private rehearsal can compare two packages before the version bump.
    assert.notDeepEqual([current.version,current.commit],[old.version,old.commit],'Candidate is the same build as the baseline');
    assert.deepEqual(await snapshot(run.page),expected,'Saved data changed after opening candidate');
    await outputCheck(app,run.page);
    const editor=await run.page.locator('#next-slide-text').isVisible();
    if(!editor)await run.page.locator('#next-design-tab').click();
    await run.page.locator('#next-slide-text').fill(savedEdit);
    await run.page.locator('#save-status').getByText('Saved on this device',{exact:true}).waitFor();
    assert.deepEqual(run.errors,[]);await app.close();app=null;

    run=await open(newPath,profile);app=run.app;
    const reopened=await snapshot(run.page);
    const expectedAfterEdit=structuredClone(expected);
    expectedAfterEdit.lyrics.find(i=>i.title===song).slides[0].text=savedEdit;
    assert.deepEqual(reopened,expectedAfterEdit,'New edit or preserved data did not survive quit/relaunch');
    assert.deepEqual(run.errors,[]);
    console.log('PASS candidate ('+current.version+', '+current.commit+') opened the 0.4.44 profile, kept Program private until Go Live, blacked out/restored Program, and saved through quit/relaunch.');
    console.log('Not tested by this script: installer replacement, OS network disconnect, real display hot-plug, projector/PA playback.');
  }finally{
    if(app)await app.close().catch(()=>{});
    await fs.rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:200});
  }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
