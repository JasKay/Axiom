'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),{JSDOM}=require('jsdom');
const State=require('../web/state');
test('Axiom Review starts without network access and preserves existing sample data',async()=>{
 const {window:w}=new JSDOM('',{url:'https://example.test/demo-studio.html',runScripts:'outside-only'});
 try{
  w.State=State;w.fetch=async()=>{throw Error('Offline')};
  const storage=w.localStorage;storage.setItem('axiom-review:pref:axiom-pro-layout-v5',JSON.stringify({gridColumns:2,direct:false}));
  w.eval(fs.readFileSync(require.resolve('../web/demo-bootstrap.js'),'utf8'));
  const first=await w.AxiomDemo.store.load();
  assert.ok(first.library.some(i=>i.slides.some(s=>s.footer?.includes('WEB'))));
  const prefs=JSON.parse(w.localStorage.getItem('axiom-pro-layout-v5'));assert.equal(prefs.gridColumns,4);assert.equal(prefs.view,'grid');
  first.services[0].name='Edited sample';await w.AxiomDemo.store.save(first);
  const loaded=await w.AxiomDemo.store.load();assert.equal(loaded.services[0].name,'Edited sample');assert.equal(storage.getItem('project-concept04'),null);
 }finally{w.close();}
});
