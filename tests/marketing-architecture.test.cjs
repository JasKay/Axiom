'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{JSDOM}=require('jsdom');
const {pages}=require('../scripts/seo-pages.cjs'),config=require('../vercel.json');
const doc=p=>new JSDOM(fs.readFileSync(path.resolve('dist',p?p+'.html':'index.html'),'utf8')).window.document;
const cases={
 'business-presentations':{head:'Run the meeting',must:['The headline','Evidence','Your recommendation','Discussion'],not:'learning management system'},
 'education-presentations':{head:'Teach the lesson',must:['Retrieval question','Guided practice','Recap & reflect'],not:'speaker coordination'},
 'event-presentation-software':{head:'Every cue',must:['Doors & welcome','Host introduction','Keynote','Panel discussion','Closing & thanks'],not:'student records'}
};
test('each audience has a distinct route, metadata, runbook, and product CTA',()=>{
 const titles=new Set();
 for(const [slug,expect] of Object.entries(cases)){
  const page=pages.find(p=>p.path===slug),d=doc(slug);
  assert.ok(page&&page.template===slug,slug);
  assert.match(d.querySelector('h1')?.textContent||'',new RegExp(expect.head));
  assert.ok(d.querySelector('meta[name=description]').content.length>80);
  assert.ok(!titles.has(d.title));titles.add(d.title);
  assert.ok(d.querySelector('.solution-photo img[alt]'));
  assert.ok(d.querySelector('.solution-appshot img[src="/studio-preview.png"]'));
  assert.ok(d.querySelector('a[href="/#download"]'));
  for(const name of expect.must)assert.ok(d.querySelector('.solution-agenda').textContent.includes(name),slug+' missing '+name);
  assert.equal(d.querySelector('main').classList.contains('solution-page'),true);
  assert.ok(config.rewrites.some(x=>x.source==='/'+slug&&x.destination==='/'+slug+'.html'));
  assert.ok(config.redirects.some(x=>x.source==='/'+slug+'.html'&&x.destination==='/'+slug));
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
  assert.equal(nav.querySelectorAll(':scope>a').length,3,page.path);
  assert.ok(nav.querySelector('a[href="/pricing"]'),page.path);
  assert.ok(nav.querySelector('details.resources>summary'),page.path);
  assert.ok(nav.querySelector('#nav-resources a[href="/getting-started"]'),page.path);
  assert.ok(d.querySelector('a[href="/app"]'),page.path);
  assert.ok(d.querySelector('#mobile-nav a[href="/pricing"]'),page.path);
  for(const slug of Object.keys(cases))assert.ok(d.querySelector('.site-footer a[href="/'+slug+'"]'),page.path);
  assert.ok(d.querySelector('link[href="/brand-system.css"]'),page.path);

 }
});
test('Getting started has actionable setup content and lives under Resources',()=>{const d=doc('getting-started');assert.match(d.querySelector('h1').textContent,/first presentation/);assert.ok(d.querySelector('a[href="mailto:iamjasanyakay@gmail.com?subject=Axiom%20setup%20help"]'));assert.ok(doc('').querySelector('#nav-resources a[href="/getting-started"]'));});
test('related navigation is tailored by page and crosslinks among practical solutions',()=>{
 const event=doc('event-presentation-software'),business=doc('business-presentations'),church=doc('church-presentation-software');
 assert.ok(event.querySelector('.related-pages a[href="/business-presentations"]'));
 assert.ok(business.querySelector('.related-pages a[href="/event-presentation-software"]'));
 assert.ok(church.querySelector('.related-pages a[href="/church-service-planning"]'));
});
