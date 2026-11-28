'use strict';
const slides = [
  {name:'Welcome', title:'A new day.<br>A new beginning.', theme:'forest', overline:'SUNDAY GATHERING', footer:'YOU BELONG HERE.'},
  {name:'Worship', title:'Together.<br>In this moment.', theme:'slide-worship', overline:'A TIME TO GATHER', footer:'ONE ROOM. MANY VOICES.'},
  {name:'Message', title:'Room<br>for hope.', theme:'slide-message', overline:'TODAY’S MESSAGE', footer:'A NEW PERSPECTIVE.'},
  {name:'Closing', title:'Carry the<br>good with you.', theme:'slide-closing', overline:'UNTIL WE MEET AGAIN', footer:'GO IN PEACE.'}
];
let selectedSlide = 0;
const preview = document.querySelector('#preview-slide');
const nextSlide = document.querySelector('#next-slide');
const program = document.querySelector('#program-slide');
const announcement = document.querySelector('#demo-announcement');
function selectSlide(index){
  selectedSlide = index;
  const slide=slides[index];
  preview.className='slide-canvas '+slide.theme;
  preview.querySelector('.slide-title').innerHTML=slide.title;
  preview.querySelector('.slide-overline').textContent=slide.overline;
  preview.querySelector('.slide-footer').textContent=slide.footer;
  nextSlide.className='mini-slide '+slide.theme;
  nextSlide.querySelector('span').innerHTML=slide.title;
  document.querySelector('.editor-toolbar>span').textContent=slide.name;
  document.querySelector('#slide-meta').textContent=slide.name+' · '+(index+1)+' of 4';
  document.querySelectorAll('[data-slide]').forEach(button=>{
    const active=Number(button.dataset.slide)===index;
    button.setAttribute('aria-pressed',String(active));
    button.classList.toggle('active',active);
  });
  document.querySelector('#go-live').innerHTML='<svg class="icon play-icon"><use href="#i-play"/></svg> Go live';
  announcement.textContent=slide.name+' selected in Preview. Choose Go live to update the sample audience output.';
}
document.querySelectorAll('[data-slide]').forEach(button=>button.addEventListener('click',()=>selectSlide(Number(button.dataset.slide))));
document.querySelector('#go-live').addEventListener('click',()=>{
  const slide=slides[selectedSlide];
  program.className='mini-slide '+slide.theme;
  program.querySelector('span').innerHTML=slide.title;
  void program.offsetWidth;
  program.classList.add('demo-flash');
  document.querySelector('#go-live').innerHTML='<svg class="icon"><use href="#i-check"/></svg> Live on screen';
  announcement.textContent=slide.name+' is now live in the sample audience output.';
});
const workflowCaptions={create:'A blank canvas. A world of possibilities.',organise:'Every part of your presentation, in its place.',present:'Preview with care. Present with confidence.'};
const workflowTabs=[...document.querySelectorAll('[data-workflow]')];
function selectWorkflow(button){
  workflowTabs.forEach(tab=>{const active=tab===button;tab.classList.toggle('active',active);tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;});
  document.querySelector('#workflow-panel').setAttribute('aria-labelledby',button.id);
  document.querySelector('.screenshot-frame').dataset.focus=button.dataset.workflow;
  document.querySelector('#workflow-caption').textContent=workflowCaptions[button.dataset.workflow];
  document.querySelector('.workflow-mobile-copy p').textContent=button.querySelector('.workflow-description').textContent;
  document.querySelector('.workflow-mobile-copy span').textContent=button.querySelector('.workflow-tags').textContent;
}
workflowTabs.forEach(button=>button.addEventListener('click',()=>selectWorkflow(button)));
const audiences={
  church:{image:'gathering.jpg',alt:'A church congregation with hands raised during a live worship service',label:'FOR THE GATHERING',description:'Lyrics, Scripture, and every part of the service. Keep your message together and your focus on the people in the room.',link:'church-presentation-software',cta:'Explore Axiom for churches'},
  events:{image:'conference.jpg',alt:'A speaker presenting to a full conference audience with a large stage screen',label:'FOR THE BIG MOMENT',description:'The opening keynote. The final applause. Arrange the run of show and move through every presentation with confidence.',link:'event-presentation-software',cta:'Explore Axiom for events'},
  education:{image:'education.jpg',alt:'A teacher leading an engaged classroom of students',label:'FOR THE NEXT DISCOVERY',description:'Give every idea room to land. Bring lessons, media, and training materials together in a clear, flexible presentation.',link:'education-presentations',cta:'Explore Axiom for education'},
  business:{image:'business.jpg',alt:'A team following a presentation in a bright professional meeting room',label:'FOR THE SHARED AMBITION',description:'Turn your next meeting into a shared point of view. Present pitches, updates, and big ideas with a workflow that feels natural.',link:'business-presentations',cta:'Explore Axiom for business'}
};
const audienceTabs=[...document.querySelectorAll('[data-audience]')];
function selectAudience(button){
  audienceTabs.forEach(tab=>{const active=tab===button;tab.classList.toggle('active',active);tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;});
  const audience=audiences[button.dataset.audience];
  const img=document.querySelector('#audience-image');
  img.src='/room-assets/'+audience.image;img.alt=audience.alt;
  document.querySelector('#audience-label').textContent=audience.label;
  document.querySelector('#audience-description').textContent=audience.description;
  const link=document.querySelector('#audience-link');
  link.href='/'+audience.link;link.textContent=audience.cta;
  document.querySelector('#audience-detail').setAttribute('aria-labelledby',button.id);
}
audienceTabs.forEach(button=>button.addEventListener('click',()=>selectAudience(button)));
function enableTabKeyboard(tabs,select){
  tabs.forEach((tab,index)=>tab.addEventListener('keydown',event=>{
    let next=index;
    if(event.key==='ArrowDown'||event.key==='ArrowRight')next=(index+1)%tabs.length;
    else if(event.key==='ArrowUp'||event.key==='ArrowLeft')next=(index-1+tabs.length)%tabs.length;
    else if(event.key==='Home')next=0;
    else if(event.key==='End')next=tabs.length-1;
    else return;
    event.preventDefault();select(tabs[next]);tabs[next].focus();
  }));
}
enableTabKeyboard(workflowTabs,selectWorkflow);enableTabKeyboard(audienceTabs,selectAudience);
const menuButton=document.querySelector('.menu-toggle');
const mobileNav=document.querySelector('#mobile-nav');
function closeMenu(){mobileNav.hidden=true;menuButton.setAttribute('aria-expanded','false');menuButton.setAttribute('aria-label','Open navigation');}
menuButton.addEventListener('click',()=>{const opening=mobileNav.hidden;mobileNav.hidden=!opening;menuButton.setAttribute('aria-expanded',String(opening));menuButton.setAttribute('aria-label',opening?'Close navigation':'Open navigation');});
mobileNav.querySelectorAll('a').forEach(link=>link.addEventListener('click',closeMenu));
document.addEventListener('keydown',event=>{if(event.key==='Escape'){closeMenu();document.querySelector('.resources').open=false;}});
document.addEventListener('click',event=>{const resources=document.querySelector('.resources');if(!resources.contains(event.target))resources.open=false;if(!event.target.closest('.site-header'))closeMenu();});
const interfaceDialog=document.querySelector('.interface-dialog');
document.querySelector('#view-interface').addEventListener('click',()=>interfaceDialog.showModal());
document.querySelector('#close-interface').addEventListener('click',()=>interfaceDialog.close());
interfaceDialog.addEventListener('click',event=>{if(event.target===interfaceDialog){const r=interfaceDialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)interfaceDialog.close();}});

// Keep navigation state consistent when rotating a device.
if (typeof window.matchMedia === 'function') {
  const mobileLayout=window.matchMedia('(max-width: 700px)');
  mobileLayout.addEventListener('change',()=>{closeMenu();document.querySelector('.workflow-tabs').setAttribute('aria-orientation',mobileLayout.matches?'horizontal':'vertical');});
  document.querySelector('.workflow-tabs').setAttribute('aria-orientation',mobileLayout.matches?'horizontal':'vertical');
}

fetch('/downloads.json',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('Downloads unavailable');return r.json();}).then(release=>{document.querySelectorAll('.version-badge').forEach(n=>n.textContent='v'+release.version);document.querySelectorAll('.download-option').forEach((a,i)=>{if(release.files[i])a.href=release.files[i].url;});}).catch(()=>{});

const marquee=document.querySelector('.customer-strip');
marquee?.querySelector('.marquee-toggle')?.addEventListener('click',event=>{const paused=marquee.classList.toggle('is-paused');event.currentTarget.setAttribute('aria-pressed',String(paused));event.currentTarget.setAttribute('aria-label',paused?'Resume logo animation':'Pause logo animation');});
