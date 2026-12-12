/* Backgrounds are embedded with each slide for offline presentation. */
(()=>{
 const designs=[{name:'Scripture · reading',id:'scripture',bg:'#17181e',fg:'#f4f1eb',fontFamily:'Manrope',align:'left'},{name:'Welcome · editorial',id:'editorial',bg:'#e6e4dc',fg:'#252e27',fontFamily:'Georgia',align:'left'},{name:'Forest contours',id:'forest',bg:'linear-gradient(155deg,#253d31,#142e26 60%,#29382b)',fg:'#f5f1dc',fontFamily:'DM Sans',align:'center'},{name:'Evening blue',id:'ink',bg:'linear-gradient(145deg,#292b37,#202733)',fg:'#f6f3e9',fontFamily:'DM Sans',align:'center'}];
 const presets=[['Forest','linear-gradient(135deg,#102e29,#315c46)'],['Midnight','linear-gradient(135deg,#101b30,#324d6a)'],['Warm earth','linear-gradient(135deg,#382a23,#79583c)'],['Olive','linear-gradient(135deg,#273321,#657147)'],['Still water','linear-gradient(135deg,#16373c,#40787a)'],['Charcoal','#202624']],grid=$('background-grid'),status=$('background-status');
 const toolbar=document.querySelector('.background-toolbar');
 const photoOptions=document.createElement('fieldset');
 photoOptions.className='background-photo-options';
 photoOptions.hidden=true;
 photoOptions.innerHTML='<legend class="secondary">Photo background</legend><label>Framing<select id="background-fit"><option value="cover">Fill slide</option><option value="contain">Fit whole image</option></select></label><label>Text contrast <output id="background-dim-value" for="background-dim">55%</output><input id="background-dim" type="range" min="0" max="85" value="55"></label><button id="background-apply-photo" type="button" class="primary">Apply background</button>';
 toolbar.append(photoOptions);
 const sampleStage=document.createElement('div');
 sampleStage.className='stage background-photo-preview';sampleStage.hidden=true;
 sampleStage.setAttribute('aria-label','Private background preview');
 grid.before(sampleStage);
 let photoDraft=null;
 function targets(){if($('background-scope').value==='page')return window.AxiomNext?.backgroundTargets?.()??(slide()?.kind==='text'?[slide()]:[]);const ids=new Set(service().entries.map(e=>e.itemId));return project.library.filter(i=>ids.has(i.id)).flatMap(i=>i.slides).filter(s=>s.kind==='text');}
 function changeTargets(pages,change){
   if($('background-scope').value==='page'&&window.AxiomNext?.changeBackgroundSlides)return AxiomNext.changeBackgroundSlides(change);
   mutate(()=>pages.forEach(change));return true;
 }
 function previewPhoto(){
   if(!photoDraft)return;
   const page=targets()[0];
   $('background-dim-value').value=$('background-dim').value+'%';
   renderSlide(sampleStage,{...(page||{text:'Your lyrics go here',fg:'#ffffff',font:54}),kind:'text',design:undefined,motion:undefined,bg:photoDraft.bg,bgImage:photoDraft.src,bgFit:$('background-fit').value,bgDim:Number($('background-dim').value)});
 }
 function selectPhoto(src,bg='#183c35'){
   const current=slide();
   photoDraft={src,bg};
   $('background-fit').value=current?.bgImage===src?current.bgFit||'cover':'cover';
   $('background-dim').value=current?.bgImage===src?current.bgDim??0:55;
   photoOptions.hidden=false;sampleStage.hidden=false;
   for(const button of grid.querySelectorAll('[data-background-photo]'))button.setAttribute('aria-pressed',String(button.dataset.backgroundPhoto===src));
   previewPhoto();
 }
 function clearPhoto(){
   photoDraft=null;photoOptions.hidden=true;sampleStage.hidden=true;sampleStage.replaceChildren();
 }
 function apply(bg,src){
   const pages=targets();
   if(!pages.length){status.textContent='Select a text page, or choose all text pages in this service.';return;}
   if(!changeTargets(pages,s=>{
     s.bg=bg;if(s.design!=='scripture')delete s.design;delete s.motion;
     if(src){s.bgImage=src;s.bgFit=$('background-fit').value;s.bgDim=Number($('background-dim').value);}
     else{delete s.bgImage;delete s.bgFit;delete s.bgDim;}
   }))return;
   status.textContent='';$('backgrounds-dialog').close();clearPhoto();notice('Background applied.');
 }
 $('background-fit').onchange=previewPhoto;
 $('background-dim').oninput=previewPhoto;
 $('background-scope').onchange=previewPhoto;
 $('background-apply-photo').onclick=()=>{if(photoDraft)apply(photoDraft.bg,photoDraft.src);};
 function render(){if(!project)return;grid.replaceChildren();for(const design of designs){const b=document.createElement('button');b.className='background-card';b.setAttribute('aria-label','Apply '+design.name+' background');const sample=document.createElement('span');sample.className='background-sample stage';sample.dataset.design=design.id;sample.style.background=design.bg;sample.style.color=design.fg;sample.style.fontFamily=design.fontFamily;sample.textContent='Aa';const label=document.createElement('strong');label.textContent=design.name;b.append(sample,label);b.onclick=()=>{const pages=targets();if(!pages.length){status.textContent='Select a text page first.';return;}if(!changeTargets(pages,s=>{Object.assign(s,{design:design.id,bg:design.bg,fg:design.fg,fontFamily:design.fontFamily,fontWeight:400,align:design.align});delete s.bgImage;delete s.bgFit;delete s.bgDim;delete s.motion;}))return;$('backgrounds-dialog').close();notice('Slide appearance applied.');};grid.append(b);}for(const [name,bg]of presets){const b=document.createElement('button');b.className='background-card';b.setAttribute('aria-label','Apply '+name+' background');const sample=document.createElement('span');sample.className='background-sample';sample.style.background=bg;sample.textContent='Aa';const label=document.createElement('strong');label.textContent=name;b.append(sample,label);b.onclick=()=>apply(bg);grid.append(b);}for(const asset of project.backgrounds||[]){const card=document.createElement('div');card.className='background-upload-card';const b=document.createElement('button');b.className='background-card';b.setAttribute('aria-label','Preview '+asset.name+' background');b.setAttribute('aria-pressed',String(photoDraft?.src===asset.src));b.dataset.backgroundPhoto=asset.src;const sample=document.createElement('img');sample.src=asset.src;sample.alt='';const label=document.createElement('strong');label.textContent=asset.name;b.append(sample,label);b.onclick=()=>selectPhoto(asset.src);const remove=document.createElement('button');remove.textContent='Remove';remove.className='compact quiet';remove.setAttribute('aria-label','Remove '+asset.name+' from backgrounds');remove.onclick=()=>{mutate(()=>project.backgrounds=project.backgrounds.filter(b=>b.id!==asset.id));render();};card.append(b,remove);grid.append(card);}}
 $('background-clear').onclick=()=>apply('#122039');
 $('background-upload').onchange=e=>run(async()=>{const file=e.target.files[0];if(!file)return;try{if(!['image/png','image/jpeg','image/webp'].includes(MediaFiles.type(file))||file.size>10e6)throw Error('Choose a PNG, JPEG or WebP image under 10 MB.');if((project.backgrounds||[]).length>=20)throw Error('Remove a background before uploading another (20 maximum).');status.textContent='Preparing image…';const url=URL.createObjectURL(file.slice(0,file.size,MediaFiles.type(file)));try{const image=new Image();image.src=url;await image.decode();const ratio=Math.min(1,1920/image.width,1080/image.height),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.width*ratio));canvas.height=Math.max(1,Math.round(image.height*ratio));const ctx=canvas.getContext('2d');ctx.fillStyle='#183c35';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);const src=canvas.toDataURL('image/jpeg',.85);mutate(()=>{project.backgrounds||=[];project.backgrounds.push({id:State.uid(),name:file.name.replace(/\.[^.]+$/,'').slice(0,80),src});});render();selectPhoto(src);status.textContent='Image added.';}finally{URL.revokeObjectURL(url);}}finally{e.target.value='';}});
 window.addEventListener('axiom-project-change',()=>{if($('backgrounds-dialog').open)render();});window.addEventListener('axiom-asset-open',event=>{if(event.detail==='backgrounds'){status.textContent='';clearPhoto();render();const current=slide();if(current?.kind==='text'&&current.bgImage)selectPhoto(current.bgImage,current.bg);}});$('backgrounds-dialog').addEventListener('close',clearPhoto);const ready=setInterval(()=>{if(project){clearInterval(ready);render();}},50);window.addEventListener('pagehide',()=>clearInterval(ready));
})();
