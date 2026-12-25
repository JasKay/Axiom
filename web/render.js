// Size text to the current slide frame, not the application window. Refit
// when docking panes or reshaping the audience display; never edit authored size.
const slideTextObserver=typeof ResizeObserver==='function'?new ResizeObserver(entries=>{
 for(const {target} of entries){if(target.isConnected)window.AxiomFitDeskText(target);else slideTextObserver.unobserve(target);}
}):null;
window.AxiomFitDeskText=container=>{
 if(!container)return;
 const el=container.querySelector('.slide-text');
 const width=container.clientWidth,height=container.clientHeight;
 if(!el||!width||!height)return;
 el.style.removeProperty('--desk-fit-font');
 delete el.dataset.lyricWrap;
 const size=parseFloat(getComputedStyle(el).fontSize);
 if(!Number.isFinite(size)||size<=0)return;
 const positioned=el.style.position==='absolute';
 const x=positioned?parseFloat(el.style.left)/100:.5,y=positioned?parseFloat(el.style.top)/100:.5;
 const availableHeight=height*Math.min(.9,2*Math.min(y,1-y));
 const availableWidth=width*Math.min(.98,2*Math.min(x,1-x));
 if(availableWidth<=0||availableHeight<=0)return;
 const fits=()=>{
  if(el.scrollHeight>availableHeight+1||el.scrollWidth>Math.min(availableWidth,el.clientWidth)+1)return false;
  // A centred unwrapped line can overflow to the left without increasing
  // scrollWidth. Measure the painted text bounds as well as the scroll box.
  const box=el.getBoundingClientRect(),frame=container.getBoundingClientRect();
  if(!box.width||!frame.width)return true;
  const left=Math.max(box.left,frame.left),right=Math.min(box.right,frame.right);
  const top=frame.top+height*.05,bottom=frame.bottom-height*.05;
  if(box.top<top-1||box.bottom>bottom+1)return false;
  if(typeof document.createRange==='function'){
   const range=document.createRange();
   range.selectNodeContents(el);
   if(typeof range.getClientRects==='function')for(const r of range.getClientRects()){
    if(r.width&&r.height&&(r.left<left-1||r.right>right+1||r.top<top-1||r.bottom>bottom+1))return false;
   }
  }
  return true;
 };
 // Prefer the lines the author sang/wrote, instead of wrapping their endings
 // differently on a narrow thumbnail and on the audience screen.
 if(fits())return;
 if(el.dataset.textLayout==='lyrics'){
  el.style.setProperty('--desk-fit-font',Math.max(.5,size*.54)+'px');
  if(!fits())el.dataset.lyricWrap='balanced';
 }
 let low=.5,high=size;
 for(let step=0;step<12&&high-low>.25;step++){
  const middle=(low+high)/2;
  el.style.setProperty('--desk-fit-font',middle+'px');
  if(fits())low=middle;else high=middle;
 }
 el.style.setProperty('--desk-fit-font',low+'px');
};
function luminance(color,fallback){
 const digits=/^#([0-9a-f]{6})$/i.exec(color||'')?.[1];
 if(!digits)return fallback;
 return [.2126,.7152,.0722].reduce((sum,weight,i)=>{
  const c=parseInt(digits.slice(i*2,i*2+2),16)/255;
  return sum+weight*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
 },0);
}
function lyricsContrast(container,slide,layers){
 const foreground=luminance(slide.fg,1),background=luminance(slide.bg,.03);
 const light=(foreground+.05)/.05 >= 1.05/(foreground+.05);
 container.dataset.lyricInk=light?'light':'dark';
 const rich=!layers.clearImage&&(slide.bgImage||slide.motion||slide.design==='dawn');
 const ratio=(Math.max(foreground,background)+.05)/(Math.min(foreground,background)+.05);
 if(!rich&&ratio>=4.5)return;
 const scrim=document.createElement('div');scrim.className='lyric-contrast';scrim.setAttribute('aria-hidden','true');
 scrim.dataset.strength=rich&&ratio>=4.5?'artwork':'full';
 container.append(scrim);
}
function textBackdrop(slide){
 const hex=/^#([0-9a-f]{6})$/i.exec(slide.fg||'');
 const light=!hex||[.2126,.7152,.0722].reduce((sum,weight,i)=>sum+weight*parseInt(hex[1].slice(i*2,i*2+2),16),0)>=128;
 const opacity=Number.isFinite(slide.bgDim)?Math.min(.85,Math.max(0,slide.bgDim/100)):0;
 const tint=light?'0 0 0':'255 255 255';
 const image='url("'+slide.bgImage+'")';
 return opacity?'linear-gradient(rgb('+tint+' / '+opacity+'),rgb('+tint+' / '+opacity+')), '+image:image;
}
function scriptureBookMark(){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('class','scripture-book-mark');svg.setAttribute('aria-hidden','true');
 const pages=document.createElementNS(svg.namespaceURI,'path');pages.setAttribute('d','M12 6.5C9.4 4.7 6.4 4.4 3 5.4v13c3.4-1 6.4-.7 9 1.1 2.6-1.8 5.6-2.1 9-1.1v-13c-3.4-1-6.4-.7-9 1.1Zm0 0v13m-6-10c1.1 0 2.2.2 3.2.6m5.6 0c1-.4 2.1-.6 3.2-.6');svg.append(pages);
 return svg;
}
window.renderSlide=function(container,slide,black=false,output=false,clearText=false,preserveVideo=false,layers={}){container.style.setProperty('--desk-stage-font',slide?.font||44);const conceptScale=slide?.typographyScale?slide.typographyScale==='concept':slide?.fontFamily==='Sora';container.dataset.typography=conceptScale?'concept':'classic';container.style.setProperty('--desk-stage-scale',conceptScale?.2:100/1100);container.style.setProperty('--desk-stage-spacing',slide?.letterSpacing||0);slideTextObserver?.unobserve(container);const retained=preserveVideo&&!black&&!layers.clearAll&&!layers.clearVideo&&slide?.kind==='video'?[...container.querySelectorAll('video[data-slide-video]')].find(v=>v.getAttribute('src')===slide.src):null;container.querySelectorAll('video').forEach(v=>{if(v!==retained)v.pause();});if(retained){[...container.childNodes].forEach(n=>{if(n!==retained)n.remove();});}else container.replaceChildren();container.removeAttribute('data-design');container.removeAttribute('data-motion');if(slide?.kind==='text'&&!black&&!layers.clearAll&&!layers.clearImage&&window.AxiomMotion?.valid(slide.motion))container.dataset.motion=slide.motion;container.removeAttribute('data-slide-layout');container.removeAttribute('data-scripture-theme');container.removeAttribute('data-lyric-ink');if(slide?.design==='scripture'&&!black&&!layers.clearAll&&!clearText){container.dataset.slideLayout='scripture';if(['midnight','parchment','evergreen','open-book'].includes(slide.scriptureTheme))container.dataset.scriptureTheme=slide.scriptureTheme;}if(slide?.kind==='text'&&!slide.bgImage&&!black&&!layers.clearAll&&['editorial','forest','ink','dawn','grove','night','paper','slate','christmas-evergreen','christmas-star','christmas-cranberry','title-foyer','title-frame','title-divider'].includes(slide?.design))container.dataset.design=slide.design;container.style.background=black||layers.clearAll||slide?.kind==='image'||slide?.kind==='video'?'#000':slide?.bg||'#122039';if(black||layers.clearAll||!slide)return;if(slide.kind==='text'&&!layers.clearImage&&typeof slide.bgImage==='string'&&/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(slide.bgImage)){container.style.backgroundImage=textBackdrop(slide);container.style.backgroundSize=slide.bgFit==='contain'?'contain':'cover';container.style.backgroundRepeat='no-repeat';container.style.backgroundPosition='center';}
 if((slide.kind==='image'&&!layers.clearImage)||(slide.kind==='video'&&!layers.clearVideo)){const media=retained||document.createElement(slide.kind==='video'?'video':'img');if(!retained)media.src=slide.src;media.alt=slide.title||'';media.style.objectFit=slide.fit==='cover'?'cover':'contain';if(slide.kind==='video'){media.dataset.slideVideo='';if(!retained)media.muted=!output;media.controls=container.id==='preview';media.playsInline=true;media.preload='metadata';if(!['preview','live-preview','screen','library-preview-stage'].includes(container.id)&&!retained)media.addEventListener('loadedmetadata',()=>{if(Number.isFinite(media.duration)&&media.duration>0)media.currentTime=Math.min(.1,media.duration/2);},{once:true});}if(!retained)media.addEventListener('error',()=>{const msg=document.createElement('div');msg.className='slide-text';msg.textContent='Media unavailable or unsupported';container.replaceChildren(msg);});if(!retained)container.append(media);}
 if(slide.kind==='camera'&&!layers.clearVideo)window.AxiomCamera?.render(container,slide,output);
 if(clearText)return;
 if(!slide.text&&!slide.footer)return;
 const el=document.createElement('div');el.className='slide-text'+(slide.kind!=='text'?' media-caption':'');if(slide.kind==='text'&&['paragraph','lyrics'].includes(slide.textLayout))el.dataset.textLayout=slide.textLayout;el.style.fontFamily=['Sora','Inter','Manrope','DM Sans','Georgia','Segoe UI','Arial'].includes(slide.fontFamily)?slide.fontFamily:'DM Sans, Segoe UI, sans-serif';el.style.fontWeight=[400,500,600,700].includes(slide.fontWeight)?slide.fontWeight:400;el.style.fontStyle=slide.fontStyle==='italic'?'italic':'normal';el.style.lineHeight=Number.isFinite(slide.lineHeight)?Math.max(1,Math.min(2.5,slide.lineHeight)):1.4;el.style.letterSpacing=((Number.isFinite(slide.letterSpacing)?Math.max(-2,Math.min(10,slide.letterSpacing)):0)/(slide.font||44))+'em';el.style.color=slide.fg||'#fff';el.style.textAlign=['left','right'].includes(slide.align)?slide.align:'center';el.style.fontSize=output?'var(--desk-fit-font,calc(var(--desk-stage-font) * var(--desk-stage-scale) * 1cqw))':`var(--desk-fit-font,${(slide.font||44)/2}px)`;if(slide.textBox){const b=slide.textBox,x=Math.max(5,Math.min(95,b.x)),y=Math.max(5,Math.min(95,b.y));el.style.position='absolute';el.style.left=x+'%';el.style.top=y+'%';el.style.width=Math.min(b.width,2*Math.min(x,100-x))+'%';el.style.transform='translate(-50%,-50%)';el.style.margin='0';el.style.padding='0';}if(slide.design==='scripture'){
 el.classList.add('scripture-layout');const parts=(slide.footer||slide.title||'').split(' · '),translation=parts.length>1?parts.pop():'';
 const reference=document.createElement('div');reference.className='scripture-reference';reference.textContent=parts.join(' · ');if(slide.scriptureTheme==='open-book')reference.prepend(scriptureBookMark());const passage=document.createElement('div');passage.className='scripture-passage';passage.textContent=slide.text||'';el.append(reference,passage);
 if(translation){const label=document.createElement('div');label.className='slide-footer scripture-translation';label.textContent=translation;el.append(label);}
 }else if(el.dataset.textLayout==='lyrics'){
  container.dataset.slideLayout='lyrics';
  lyricsContrast(container,slide,layers);
  const lines=(slide.text||'').replace(/\r\n?/g,'\n').split('\n');
  for(const [index,line] of lines.entries()){
   if(index)el.append(document.createTextNode('\n'));
   const visualLine=document.createElement('span');visualLine.className='lyric-line';
   visualLine.textContent=line;el.append(visualLine);
  }
 }else el.textContent=slide.text||'';if(slide.footer&&slide.design!=='scripture'){const footer=document.createElement('div');footer.className='slide-footer';footer.textContent=slide.footer;el.append(footer);}container.append(el);
 if(container.id==='preview'||container.id==='live-preview'||container.id==='screen'){
  // Primary monitors must never paint an oversized new paragraph during redraw.
  // Observe and refit as the frame or loaded fonts change, too.
  if(el.dataset.textLayout||slide.design==='scripture')window.AxiomFitDeskText(container);
  slideTextObserver?.observe(container);
 }
 const refit=()=>{if(el.isConnected){window.AxiomFitDeskText(container);
  // Thumbnail frames are built detached and inserted into the canvas later.
  // Observe only after insertion so a density change always refits them.
  if(container.closest('.desk-canvas'))slideTextObserver?.observe(container);
 }};
 requestAnimationFrame(refit);
 if(document.fonts?.status==='loading'&&(el.dataset.textLayout==='lyrics'||slide.design==='scripture'))document.fonts.ready.then(refit);
};
