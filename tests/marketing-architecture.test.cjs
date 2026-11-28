'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{JSDOM}=require('jsdom');
const {pages}=require('../scripts/seo-pages.cjs'),config=require('../vercel.json');
const doc=p=>new JSDOM(fs.readFileSync(path.resolve('dist',p?p+'.html':'index.html'),'utf8')).window.document;
const cases={
 'church-presentation-software':{head:'For the message',kind:'church'},
 'business-presentations':{head:'Make your point',kind:'business'},
 'education-presentations':{head:'Teach the lesson',kind:'education'},
 'event-presentation-software':{head:'Every cue',kind:'events'}
};
test('audience pages use compact interactive visuals and real product routes',()=>{
 for(const [slug,expect] of Object.entries(cases)){
  const d=doc(slug);assert.match(d.querySelector('h1').textContent,new RegExp(expect.head));
  assert.ok(d.querySelector('main.visual-audience.visual-'+expect.kind));
  assert.equal(d.querySelectorAll('[data-scene]').length,3);
  assert.equal(d.querySelectorAll('[data-scene][aria-selected="true"]').length,1);
  assert.equal(d.querySelectorAll('.case-panel').length,3);assert.equal(d.querySelectorAll('.case-panel:not([hidden])').length,1);
  assert.ok(d.querySelector('[data-audience-graphic="'+expect.kind+'"]'));
  assert.equal(d.querySelectorAll('.case-panel .venue-screen').length,3);
  assert.ok(d.querySelector('.case-explanation').textContent.length>20);
  assert.ok(d.querySelector('.visual-product img[src="/studio-preview.png"]'));
  assert.ok(d.querySelector('a[href="/demo"]'));assert.ok(d.querySelector('a[href="/#download"]'));
  assert.ok([...d.querySelectorAll('main>section:not(.visual-stage)')].map(x=>x.textContent).join(' ').trim().split(/\s+/).length<250,slug+' should stay concise');
  assert.equal(d.querySelectorAll('.related-pages,.solution-agenda').length,0);
 }
});
test('home audience cards and footer lead to their own solutions instead of generic demo',()=>{
 const d=doc('');for(const slug of Object.keys(cases)){
  assert.ok(d.querySelector('.audience-tab[data-audience="'+({'church-presentation-software':'church','business-presentations':'business','education-presentations':'education','event-presentation-software':'events'}[slug])+'"]'),slug);
  assert.ok(d.querySelector('.site-footer a[href="/'+slug+'"]'),slug);
 }
 assert.ok(d.querySelector('.audience-tab[data-audience="church"]'));assert.ok(d.querySelector('#audience-link[href="/church-presentation-software"]'));
});
test('public navigation retains accessible resources and real audience routes',()=>{
 for(const page of pages){
  const d=doc(page.path),nav=d.querySelector('#main-nav');
  assert.ok(nav,page.path);
  assert.equal(nav.querySelectorAll(':scope>a').length,1,page.path);
  assert.deepEqual([...nav.querySelectorAll(':scope>details>summary')].map(x=>x.textContent.trim()),['Product','Audience','Resources']);
  assert.ok(nav.querySelector('a[href="/pricing"]'),page.path);
  assert.ok(nav.querySelector('#nav-resources a[href="/getting-started"]'),page.path);
  assert.equal(nav.querySelectorAll('#nav-resources a[href^="https://github.com"]').length,0);
  assert.equal(d.querySelectorAll('a[target="_blank"]').length,0);
  assert.ok(d.querySelector('a[href="/app"]'),page.path);
  assert.ok(d.querySelector('#mobile-nav a[href="/pricing"]'),page.path);
  for(const slug of Object.keys(cases))assert.ok(nav.querySelector('a[href="/'+slug+'"]'),page.path);
  assert.ok(d.querySelector('link[href="/brand-system.css"]'),page.path);

 }
});
test('Getting started has actionable setup content and lives under Resources',()=>{const d=doc('getting-started');assert.match(d.querySelector('h1').textContent,/first presentation/);assert.ok(d.querySelector('a[href="mailto:iamjasanyakay@gmail.com?subject=Axiom%20setup%20help"]'));assert.ok(doc('').querySelector('#nav-resources a[href="/getting-started"]'));});
test('compact audience pages retain useful feature, demo and pricing exits',()=>{
 for(const page of ['business-presentations','education-presentations','event-presentation-software','church-presentation-software']){
 const d=doc(page);for(const route of ['/features','/demo','/pricing'])assert.ok(d.querySelector('main a[href="'+route+'"]'),page+' missing '+route);
 }
});

test('audience moment tabs update the desk and room together with keyboard support',()=>{
 for(const slug of Object.keys(cases)){
  const dom=new JSDOM(fs.readFileSync(path.resolve('dist',slug+'.html'),'utf8'),{url:'https://example.test/'+slug,runScripts:'outside-only'}),w=dom.window,d=w.document;
  w.matchMedia=()=>({matches:true});w.eval(fs.readFileSync('web/site-experience.js','utf8'));
  const tabs=[...d.querySelectorAll('[data-scene]')];tabs[1].click();
  assert.equal(d.querySelectorAll('.case-panel:not([hidden])').length,1);
  const panel=d.querySelector('.case-panel:not([hidden])');assert.equal(panel.id,tabs[1].getAttribute('aria-controls'));
  assert.equal(panel.querySelector('.case-preparation .case-slide').textContent,panel.querySelector('.venue-screen .case-slide').textContent);
  tabs[1].dispatchEvent(new w.KeyboardEvent('keydown',{key:'End',bubbles:true}));
  assert.equal(tabs[2].getAttribute('aria-selected'),'true');assert.equal(d.activeElement,tabs[2]);
  tabs[2].dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));assert.equal(tabs[0].getAttribute('aria-selected'),'true');
  w.close();
 }
});
