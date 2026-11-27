'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{JSDOM}=require('jsdom');
const {pages}=require('../scripts/seo-pages.cjs'),config=require('../vercel.json');
const doc=p=>new JSDOM(fs.readFileSync(path.resolve('dist',p?p+'.html':'index.html'),'utf8')).window.document;
const cases={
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
  const scenes=JSON.parse(d.querySelector('#scene-data').textContent);assert.equal(scenes.length,3);
  assert.ok(d.querySelector('.visual-product img[src="/studio-preview.png"]'));
  assert.ok(d.querySelector('a[href="/demo"]'));assert.ok(d.querySelector('a[href="/#download"]'));
  assert.ok(d.querySelector('main').textContent.trim().split(/\s+/).length<250,slug+' should stay concise');
  assert.equal(d.querySelectorAll('.related-pages,.solution-agenda').length,0);
 }
});
test('home audience cards and footer lead to their own solutions instead of generic demo',()=>{
 const d=doc('');for(const slug of Object.keys(cases)){
  assert.ok(d.querySelector('.audience-tab[data-audience="'+({'business-presentations':'business','education-presentations':'education','event-presentation-software':'events'}[slug])+'"]'),slug);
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
