/* Shared navigation for every public product, pricing and guide page. */
(()=>{'use strict';
const toggle=document.querySelector('.menu-toggle'),menu=document.querySelector('#mobile-nav');
function close(){menu.hidden=true;toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-label','Open navigation');}
toggle.addEventListener('click',()=>{const open=menu.hidden;menu.hidden=!open;toggle.setAttribute('aria-expanded',String(open));toggle.setAttribute('aria-label',open?'Close navigation':'Open navigation');});
menu.querySelectorAll('a').forEach(a=>a.addEventListener('click',close));
document.addEventListener('keydown',e=>{if(e.key==='Escape'){close();document.querySelector('.resources').open=false;}});
document.addEventListener('click',e=>{if(!e.target.closest('.site-header')){close();document.querySelector('.resources').open=false;}});
matchMedia('(min-width:701px)').addEventListener('change',close);
const frame=document.getElementById('live-demo'),loading=document.getElementById('demo-loading');
if(frame&&loading){let ready=false;window.addEventListener('message',event=>{if(event.origin===location.origin&&event.source===frame.contentWindow&&event.data?.type==='axiom-demo-ready'){ready=true;loading.hidden=true;}});setTimeout(()=>{if(!ready)loading.textContent='Taking longer than expected. Use Open full demo above to try again.';},20000);}

if(document.querySelector('[data-billing-availability]'))fetch('/api/billing?action=config',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(data=>{if(!data||data.mode!=='live')return;if(Number.isInteger(data.amount)&&['gbp','usd'].includes(data.currency)){const value=new Intl.NumberFormat('en-GB',{style:'currency',currency:data.currency.toUpperCase(),currencyDisplay:'narrowSymbol',minimumFractionDigits:data.amount%100?2:0,maximumFractionDigits:2}).format(data.amount/100);document.querySelectorAll('[data-plan-price]').forEach(n=>n.textContent=data.currency==='usd'?'US'+value:value);}if(!data.available)return;document.querySelectorAll('[data-billing-availability]').forEach(n=>n.textContent='Available now · secure Stripe checkout');document.querySelectorAll('[data-subscription-link]').forEach(n=>{n.firstChild.textContent='Get Church Workspace ';});}).catch(()=>{});
})();
