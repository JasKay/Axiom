/* Only the generated sample editor/output loads this script. */
(()=>{
 if(!/\/demo-(studio|output)\.html$/.test(location.pathname))return;
 const session=window.sessionStorage,reviewStorage=window.localStorage,prefix='axiom-review:',projectKey=prefix+'project-concept04',idKey=prefix+'session';
 let resetting=false;let id=session.getItem(idKey);if(!id){id=crypto.randomUUID();session.setItem(idKey,id);}
 const preferences={getItem:key=>reviewStorage.getItem(prefix+'pref:'+key),setItem:(key,value)=>reviewStorage.setItem(prefix+'pref:'+key,String(value)),removeItem:key=>reviewStorage.removeItem(prefix+'pref:'+key),clear(){for(const key of Object.keys(reviewStorage))if(key.startsWith(prefix+'pref:'))reviewStorage.removeItem(key);},key:index=>Object.keys(reviewStorage).filter(k=>k.startsWith(prefix+'pref:'))[index]?.slice((prefix+'pref:').length)||null,get length(){return Object.keys(reviewStorage).filter(k=>k.startsWith(prefix+'pref:')).length;}};
 // Adopt the agreed centre-workspace default once in the isolated Review only.
 if(!preferences.getItem('review-centre-20261225')){
  let layout={};try{layout=JSON.parse(preferences.getItem('axiom-pro-layout-v5')||'{}')||{};}catch{}
  preferences.setItem('axiom-pro-layout-v5',JSON.stringify({...layout,design:'concept04',view:'grid',gridColumns:4}));
  preferences.setItem('review-centre-20261225','1');
 }
 Object.defineProperty(window,'localStorage',{value:preferences,configurable:true});
 const nativeFetch=window.fetch.bind(window);window.fetch=(input,options={})=>{const url=new URL(typeof input==='string'?input:input instanceof URL?input.href:input.url,location.href);if(url.pathname.startsWith('/api/')||url.hostname.endsWith('blob.vercel-storage.com'))return Promise.reject(Error('Church accounts and shared files are available in the full app. This sample stays separate.'));return nativeFetch(input,{...options,credentials:'omit'});};
 async function sample(){
  const p=State.create();
  const art=(text,title,design,bg,fg='#f5eadc')=>({...State.newSlide(text),title,design,bg,fg,font:48,fontFamily:'Sora',fontWeight:500,lineHeight:1.2,letterSpacing:-2,align:'center'});
  // These two WEB verses are copied verbatim from the bundled edition.
  // A fresh review workspace must open without a network-dependent lookup.
  const scripture={verses:[{"book":"John","chapter":3,"verse":16,"text":"For God so loved the world, that he gave his only born Son, that whoever believes in him should not perish, but have eternal life."},{"book":"John","chapter":3,"verse":17,"text":"For God didn’t send his Son into the world to judge the world, but that the world should be saved through him."}]};
  p.library=[{id:State.uid(),title:'Welcome & worship',slides:[art('A place\nfor all of us.','Welcome','dawn','#382749'),art('Take a breath.\nBe here.','Gather','paper','#e9dfce','#3a302d'),art('Together,\nwe lift our eyes.','Worship','grove','#1b3832')]},{id:State.uid(),title:'The message',slides:[art('Room\nfor hope.','Message','grove','#1b3832'),art('What are you\ncarrying today?','Reflection','night','#192334'),art('Carry the\ngood with you.','Closing','dawn','#382749'),...scripture.verses.map(v=>State.scriptureSlide(v,'WEB'))]}];
  p.services[0].name='Sunday gathering';p.services[0].entries=p.library.map(i=>({id:State.uid(),itemId:i.id}));return p;
 }
 window.AxiomDemo={channel:'axiom-demo-output:'+id,store:{async load(){const saved=reviewStorage.getItem(projectKey);return saved?JSON.parse(saved):sample();},async save(value){if(resetting)return;try{reviewStorage.setItem(projectKey,JSON.stringify(value));}catch{throw Error('This review workspace is full. Try a smaller file or reset the sample.');}}},ready(){
  document.body.classList.add('demo-workspace');document.querySelector('.workspace-product').textContent='REVIEW';document.querySelector('.app-header .brand').href='/';document.querySelector('.app-header .brand').target='_top';
  document.title='Axiom Review'; document.querySelector('#next-connect-church')?.setAttribute('disabled','');
  const tools=document.querySelector('.header-tools'),reset=document.createElement('button');reset.textContent='Reset sample';reset.className='quiet';reset.onclick=()=>{if(confirm('Reset this sample service? Your personal workspace is unaffected.')){resetting=true;reviewStorage.removeItem(projectKey);location.reload();}};tools.prepend(reset);
  const mode=document.querySelector('.desk-workspace-mode');if(mode){mode.textContent='Sample workspace';mode.disabled=true;}
  document.querySelector('.desk-ai')?.remove();document.getElementById('bible-version').value='WEB';document.getElementById('bible-version').dispatchEvent(new Event('change'));
  const saved=()=>{document.getElementById('save-status').textContent='Review · sample changes saved in this browser';};
  const ready=()=>{if(typeof project==='undefined'||!project)return;window.parent.postMessage({type:'axiom-demo-ready'},location.origin);};window.addEventListener('axiom-project-change',ready);window.addEventListener('axiom-service-saved',saved);saved();ready();
 }};
})();