'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {JSDOM}=require('jsdom');
const read=name=>fs.readFileSync(path.join(__dirname,'../web',name),'utf8');
test('scripture themes persist as an operator default and are baked into new slides',()=>{
 const w=new JSDOM('<div id="preview" class="stage"></div><div id="live-preview" class="stage"></div><div id="screen" class="stage"></div>',{url:'https://axiom.test/',runScripts:'outside-only',pretendToBeVisual:true}).window;
 try{
  w.eval(read('state.js'));w.eval(read('render.js'));
  const {State}=w,verse={reference:'John 3:16',text:'Example passage'};
  assert.deepEqual([...State.scriptureThemes].map(t=>t.label),['Midnight','Parchment','Evergreen','Open Book']);
  const original=State.scriptureSlide(verse,'WEB');
  for(const theme of State.scriptureThemes){
   assert.equal(State.setScriptureTheme(theme.id),true);
   const slide=State.scriptureSlide(verse,'WEB');
   assert.equal(slide.scriptureTheme,theme.id);
   assert.equal(slide.text,verse.text);
   assert.equal(slide.footer,'John 3:16 · WEB');
   assert.equal(slide.bg,theme.bg);assert.equal(slide.fg,theme.fg);
   for(const frame of w.document.querySelectorAll('.stage')){
    w.renderSlide(frame,slide,false,frame.id==='screen');
    assert.equal(frame.dataset.scriptureTheme,theme.id);
    assert.equal(frame.querySelector('.scripture-reference').textContent,'John 3:16');
    assert.equal(frame.querySelector('.scripture-translation').textContent,'WEB');
    assert.equal(!!frame.querySelector('.scripture-book-mark'),theme.id==='open-book');
    w.renderSlide(frame,slide,false,false,true);
    assert.equal(frame.hasAttribute('data-scripture-theme'),false);
    assert.equal(frame.children.length,0);
   }
  }
  assert.equal(original.scriptureTheme,'midnight');assert.equal(original.bg,'#17181e');
  assert.equal(State.setScriptureTheme('unsupported'),false);
  assert.equal(State.scriptureTheme().id,'open-book');
  w.eval(read('state.js'));
  assert.equal(w.State.scriptureTheme().id,'open-book');
 }finally{w.close();}
});
