'use strict';
const {randomBytes}=require('node:crypto'),{db,transaction}=require('./db.cjs'),S=require('./stripe.cjs'),{fail}=require('./security.cjs');
const objectId=S.id,terminal=new Set(['canceled','incomplete_expired']);
function priceValid(price,{amount=999,currency='usd',livemode}={}){return !!(objectId(price?.product)==='axiom_church_workspace'&&price?.active&&(livemode===undefined||price.livemode===livemode)&&price.currency===currency&&price.unit_amount===amount&&price.type==='recurring'&&price.recurring?.interval==='month'&&price.recurring.interval_count===1);}
function subscriptionPrice(sub,cfg){const item=sub.items?.data?.[0],priceId=objectId(item?.price);return sub.livemode===cfg.livemode&&sub.items?.data?.length===1&&item?.quantity===1&&priceId&&(priceId===cfg.price||priceId===cfg.legacyPrice)?priceId:null;}
function subscriptionValid(sub,cfg){return !!subscriptionPrice(sub,cfg);}
function invoiceSubscription(invoice){return invoice?.parent?.type==='subscription_details'?objectId(invoice.parent.subscription_details.subscription):null;}
function paidEnd(invoice,sub,cfg){
 if(!invoice||invoice.status!=='paid'||objectId(invoice.customer)!==objectId(sub.customer)||invoiceSubscription(invoice)!==sub.id)return null;
 const priceId=subscriptionPrice(sub,cfg);if(!priceId)return null;
 const ends=(invoice.lines?.data||[]).filter(line=>objectId(line.pricing?.price_details?.price||line.price)===priceId).map(line=>line.period?.end).filter(Number.isFinite);
 return ends.length?new Date(Math.max(...ends)*1000):null;
}
function view(row,cfg,canManage){const legacy=!!cfg.legacyPrice&&row?.price_id===cfg.legacyPrice&&!terminal.has(row.status);return {enabled:cfg.enabled,mode:cfg.livemode?'live':'test',enforced:cfg.enforce,canManage,amount:legacy?999:cfg.amount,currency:legacy?'usd':cfg.currency,interval:'month',status:row?.status||'none',access:S.entitlement(row),paidUntil:row?.paid_until||null,cancelAtPeriodEnd:!!row?.cancel_at_period_end,needsReview:!!row?.risk_state,canOpenPortal:!!row?.customer_id};}
async function lock(client,church,mode){if(!(await client.query('SELECT id FROM axiom.churches WHERE id=$1 FOR KEY SHARE',[church])).rows.length)fail(404,'Church not found');await client.query('INSERT INTO axiom.billing_accounts(church_id,livemode) VALUES($1,$2) ON CONFLICT DO NOTHING',[church,mode]);return (await client.query('SELECT * FROM axiom.billing_accounts WHERE church_id=$1 AND livemode=$2 FOR UPDATE',[church,mode])).rows[0];}
async function sync(client,row,subscriptionId,cfg,api,invoiceId){
 const sub=await api.subscriptions.retrieve(subscriptionId,{expand:['latest_invoice']});
 const priceId=subscriptionPrice(sub,cfg);if(!priceId||objectId(sub.customer)!==row.customer_id)return false;
 if(row.subscription_id&&row.subscription_id!==sub.id){const current=await api.subscriptions.retrieve(row.subscription_id);if(!terminal.has(current.status))return false;}
 const invoice=invoiceId?await api.invoices.retrieve(invoiceId):typeof sub.latest_invoice==='object'?sub.latest_invoice:null,end=paidEnd(invoice,sub,cfg),same=row.subscription_id===sub.id;
 await client.query(`UPDATE axiom.billing_accounts SET subscription_id=$3,status=$4,price_id=$5,cancel_at_period_end=$6,paid_until=CASE WHEN $7::timestamptz IS NOT NULL THEN CASE WHEN $8::boolean THEN GREATEST(paid_until,$7::timestamptz) ELSE $7::timestamptz END WHEN $8::boolean THEN paid_until ELSE NULL END,paid_at=CASE WHEN $7::timestamptz IS NOT NULL THEN now() WHEN $8::boolean THEN paid_at ELSE NULL END,risk_state=CASE WHEN $8::boolean THEN risk_state ELSE NULL END,updated_at=now() WHERE church_id=$1 AND livemode=$2`,[row.church_id,cfg.livemode,sub.id,sub.status,priceId,!!sub.cancel_at_period_end,end,same]);return true;
}
function rolloutRequired(createdAt,cfg){return cfg.enforce&&(!cfg.enforceSince||new Date(createdAt)>=new Date(cfg.enforceSince));}
async function required(church,cfg){if(!cfg.enforce)return false;if(!cfg.enforceSince)return true;const row=(await db().query('SELECT created_at FROM axiom.churches WHERE id=$1',[church])).rows[0];if(!row)fail(404,'Church not found');return rolloutRequired(row.created_at,cfg);}
async function status(church,canManage){const cfg=S.settings(),enforced=await required(church,cfg);if(!cfg.enabled)return view(null,{...cfg,enforce:enforced},canManage);const row=(await db().query('SELECT * FROM axiom.billing_accounts WHERE church_id=$1 AND livemode=$2',[church,cfg.livemode])).rows[0];return view(row,{...cfg,enforce:enforced},canManage);}
async function checkout(church){const cfg=S.settings();if(!cfg.enabled)fail(503,'Subscriptions are not available yet. No payment has been taken.');const api=S.stripe();
 return transaction(async client=>{const row=await lock(client,church,cfg.livemode);const price=await api.prices.retrieve(cfg.price);if(!priceValid(price,cfg))fail(503,'The subscription price needs configuration. No payment has been taken.');
  if(!row.customer_id){const info=(await client.query('SELECT name FROM axiom.churches WHERE id=$1',[church])).rows[0];const customer=await api.customers.create({name:info.name,metadata:{axiom_church_id:church}},{idempotencyKey:'axiom-customer-'+cfg.livemode+'-'+church});row.customer_id=customer.id;await client.query('UPDATE axiom.billing_accounts SET customer_id=$3 WHERE church_id=$1 AND livemode=$2',[church,cfg.livemode,customer.id]);}
  for await(const sub of api.subscriptions.list({customer:row.customer_id,status:'all',limit:100})){if(subscriptionValid(sub,cfg)&&!terminal.has(sub.status))fail(409,'This church already has a subscription or a pending payment. Use Manage subscription.');}
  if(row.checkout_session_id){
   const existing=await api.checkout.sessions.retrieve(row.checkout_session_id,{expand:['line_items']});
   if(objectId(existing.customer)!==row.customer_id||existing.client_reference_id!==church)fail(409,'Existing checkout needs administrator review.');
   if(existing.status==='complete'&&objectId(existing.subscription)){const completed=await api.subscriptions.retrieve(objectId(existing.subscription));if(!terminal.has(completed.status))fail(409,'This church already has a subscription or a pending payment. Use Manage subscription.');}
   if(existing.status==='open'&&existing.expires_at*1000>Date.now()){
    const items=existing.line_items?.data||[],existingPrice=objectId(items[0]?.price);
    if(items.length!==1||items[0].quantity!==1)fail(409,'Existing checkout needs administrator review.');
    if(existingPrice===cfg.price&&existing.url)return {url:existing.url};
    if(!cfg.legacyPrice||existingPrice!==cfg.legacyPrice)fail(409,'Existing checkout needs administrator review.');
    await api.checkout.sessions.expire(existing.id);
   }
  }
  const suffix=[...randomBytes(8)].map(n=>String.fromCharCode(97+n%26)).join('');
  const session=await api.checkout.sessions.create({mode:'subscription',branding_settings:{display_name:'Axiom',button_color:'#7048c7'},adaptive_pricing:{enabled:false},customer:row.customer_id,client_reference_id:church,line_items:[{price:cfg.price,quantity:1}],integration_identifier:'axiom-church-'+suffix,success_url:cfg.origin+'/workspace.html?church='+church+'&billing=success',cancel_url:cfg.origin+'/workspace.html?church='+church+'&billing=cancelled',customer_update:{address:'auto',name:'auto'}},{idempotencyKey:'axiom-checkout-'+church+'-'+suffix});
  await client.query('UPDATE axiom.billing_accounts SET checkout_session_id=$3,updated_at=now() WHERE church_id=$1 AND livemode=$2',[church,cfg.livemode,session.id]);return {url:session.url};
 });
}
async function portal(church){const cfg=S.settings();if(!cfg.enabled)fail(503,'Billing is not available yet');const row=(await db().query('SELECT * FROM axiom.billing_accounts WHERE church_id=$1 AND livemode=$2',[church,cfg.livemode])).rows[0];if(!row?.customer_id)fail(409,'This church has not started a subscription');const session=await S.stripe().billingPortal.sessions.create({customer:row.customer_id,configuration:cfg.portal,return_url:cfg.origin+'/workspace.html?church='+church+'&billing=return'});return {url:session.url};}
async function refresh(church){const cfg=S.settings();if(!cfg.enabled)return;const api=S.stripe();await transaction(async client=>{const row=await lock(client,church,cfg.livemode);let sub=row.subscription_id;if(row.checkout_session_id){const session=await api.checkout.sessions.retrieve(row.checkout_session_id);if(objectId(session.customer)===row.customer_id&&session.status==='complete')sub=objectId(session.subscription)||sub;}if(sub)await sync(client,row,sub,cfg,api);});}
async function requirePaid(church){const cfg=S.settings();if(!await required(church,cfg))return;if(!cfg.enabled||!cfg.livemode)fail(503,'Church billing is temporarily unavailable. Your saved work is retained.');const row=(await db().query('SELECT * FROM axiom.billing_accounts WHERE church_id=$1 AND livemode=true',[church])).rows[0];if(!S.entitlement(row))fail(402,'Your church needs an active subscription for shared changes. Ask a church administrator to open Account settings → Subscription. Saved services and Standalone presentation remain available.');}
async function resolveEvent(event,api){const obj=event.data.object;
 if(event.type.startsWith('customer.subscription.'))return {customer:objectId(obj.customer),sub:obj.id};
 if(event.type.startsWith('checkout.session.'))return {customer:objectId(obj.customer),sub:objectId(obj.subscription),checkout:obj.id,expired:event.type==='checkout.session.expired'};
 if(event.type.startsWith('invoice.'))return {customer:objectId(obj.customer),sub:invoiceSubscription(obj),invoice:event.type==='invoice.paid'?obj.id:null};
 let charge=event.type==='charge.refunded'?obj:await api.charges.retrieve(objectId(obj.charge));const pi=objectId(obj.payment_intent)||objectId(charge.payment_intent);if(!pi)return null;
 const subscriptions=[];for await(const payment of api.invoicePayments.list({payment:{type:'payment_intent',payment_intent:pi},status:'paid',limit:100})){const invoice=await api.invoices.retrieve(objectId(payment.invoice)),sub=invoiceSubscription(invoice);if(sub&&objectId(invoice.customer)===objectId(charge.customer))subscriptions.push(sub);}
 return {customer:objectId(charge.customer),subscriptions,risk:event.type==='charge.refunded'?(charge.refunded?'refunded':'partial_refund'):event.type==='charge.dispute.created'?'disputed':'fraud_warning'};
}
async function processEvent(event){const cfg=S.settings();if(event.livemode!==cfg.livemode)fail(400,'Webhook environment mismatch');if(!S.events.includes(event.type))return;const api=S.stripe(),target=await resolveEvent(event,api);if(!target?.customer)return;
 await transaction(async client=>{const candidate=(await client.query('SELECT church_id FROM axiom.billing_accounts WHERE customer_id=$1 AND livemode=$2',[target.customer,cfg.livemode])).rows[0];if(!candidate)return;if(!(await client.query('SELECT id FROM axiom.churches WHERE id=$1 FOR KEY SHARE',[candidate.church_id])).rows.length)return;const row=(await client.query('SELECT * FROM axiom.billing_accounts WHERE customer_id=$1 AND livemode=$2 FOR UPDATE',[target.customer,cfg.livemode])).rows[0];if(!row)return;if((await client.query('SELECT 1 FROM axiom.billing_events WHERE event_id=$1',[event.id])).rows.length)return;
  if(target.expired&&target.checkout===row.checkout_session_id)await client.query('UPDATE axiom.billing_accounts SET checkout_session_id=NULL WHERE church_id=$1 AND livemode=$2',[row.church_id,cfg.livemode]);
  if(target.risk){if(row.subscription_id&&target.subscriptions.includes(row.subscription_id)){const priority={partial_refund:1,refunded:2,fraud_warning:3,disputed:4};if((priority[target.risk]||0)>=(priority[row.risk_state]||0))await client.query('UPDATE axiom.billing_accounts SET risk_state=$3,updated_at=now() WHERE church_id=$1 AND livemode=$2',[row.church_id,cfg.livemode,target.risk]);}}
  else if(target.sub)await sync(client,row,target.sub,cfg,api,target.invoice);
  await client.query('INSERT INTO axiom.billing_events(event_id,livemode,church_id,event_type) VALUES($1,$2,$3,$4)',[event.id,cfg.livemode,row.church_id,event.type]);
  await client.query('INSERT INTO axiom.audit(church_id,user_id,action) VALUES($1,$2,$3)',[row.church_id,'stripe','billing.'+event.type]);
 });
}
module.exports={status,checkout,portal,refresh,requirePaid,processEvent,priceValid,subscriptionValid,paidEnd,view,rolloutRequired};
