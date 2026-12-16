/* ---------- Phase 2: tickets, test checkout, waitlist, booking history ---------- */
let passes=new Map(),myOrders=[],myWait=new Map(),avail=new Map();
const PAY_LABEL={free:'Free',upi:'UPI',card:'Card',netbanking:'Net banking',razorpay:'Razorpay'};
const inr=n=>'₹'+Number(n||0).toLocaleString('en-IN');

async function loadMine(){
  passes=new Map();myOrders=[];myWait=new Map();
  if(!user)return;
  if(live){
    const [{data:r},{data:o},{data:w}]=await Promise.all([
      sb.from('event_registrations').select('id,event_id,pass_code,checked_in_at,created_at,attendee_name,ticket_type_id,order_id').eq('user_id',user.id).order('created_at'),
      sb.from('orders').select('*').eq('user_id',user.id).order('created_at',{ascending:false}),
      sb.from('waitlist').select('event_id,notified_at,created_at').eq('user_id',user.id)]);
    const okOrder=new Set((o||[]).filter(x=>x.status==='paid').map(x=>x.id));
    (r||[]).filter(x=>!x.order_id||okOrder.has(x.order_id)).forEach(x=>{if(!passes.has(x.event_id))passes.set(x.event_id,[]);passes.get(x.event_id).push(x)});
    myOrders=(o||[]).filter(x=>x.status!=='pending');(w||[]).forEach(x=>myWait.set(x.event_id,x));
  }else{
    demo.regs.filter(r=>r.u===user.id).forEach(r=>{const x={id:r.code,event_id:r.e,pass_code:r.code,checked_in_at:r.at,created_at:r.t,attendee_name:r.name||null,ticket_type_id:r.tt||null,order_id:r.o||null};if(!passes.has(r.e))passes.set(r.e,[]);passes.get(r.e).push(x)});
    myOrders=(demo.orders||[]).filter(o=>o.user_id===user.id);
  }
}

async function ticketsFor(e){
  if(SAMPLE.includes(e))return [{id:'s',name:'General admission',kind:'general',price_inr:e.price_inr,quantity:e.capacity,sold:0}];
  if(live){const {data}=await sb.rpc('ticket_availability',{eid:e.id});const t=data||[];avail.set(e.id,t);return t}
  let t=(demo.ticketTypes||[]).filter(x=>x.event_id===e.id).map(x=>({...x,sold:demo.regs.filter(r=>r.tt===x.id).length}));
  if(!t.length)t=[{id:'g-'+e.id,name:'General admission',kind:'general',price_inr:e.price_inr,quantity:null,sold:0}];
  avail.set(e.id,t);return t;
}
function typeState(t){
  const now=Date.now();
  if(t.sales_start&&new Date(t.sales_start)>now)return['soon','On sale '+new Date(t.sales_start).toLocaleDateString('en-IN',{day:'numeric',month:'short'})];
  if(t.sales_end&&new Date(t.sales_end)<now)return['ended','Sale ended'];
  if(t.quantity!=null&&t.sold>=t.quantity)return['sold','Sold out'];
  if(t.quantity!=null&&t.quantity-t.sold<=10)return['ok',(t.quantity-t.sold)+' left'];
  return['ok',t.sales_end?'Until '+new Date(t.sales_end).toLocaleDateString('en-IN',{day:'numeric',month:'short'}):'Available'];
}

/* side panel on the event page */
async function refreshSide(){
  const e=current;if(!e)return;
  const sample=SAMPLE.includes(e),n=await attendees(e),mine=passes.get(e.id)||[],on=mine.length>0,cap=e.capacity;
  const tix=await ticketsFor(e);if(current!==e)return;
  const capFull=cap&&n>=cap,typesOpen=tix.filter(t=>typeState(t)[0]==='ok'),soldOut=!on&&(capFull||(tix.length&&!typesOpen.length&&tix.some(t=>typeState(t)[0]==='sold')));
  const closed=!on&&e.registration_deadline&&new Date(e.registration_deadline)<Date.now(),ended=isPast(e),started=new Date(e.starts_at)<Date.now();
  const going=sample?'Sample event · booking opens for real events':`${n} ${n===1?'person':'people'} going`;
  $('sGoing').textContent=going;$('cGoing').textContent=sample?'Sample event':going;
  $('sBar').style.width=cap?Math.min(100,n/cap*100)+'%':(n?'100%':'0');
  $('sLeft').textContent=cap?(capFull?'Sold out':`${cap-n} of ${cap} spots left`):'Open capacity';
  const low=tix.length?Math.min(...tix.map(t=>t.price_inr)):e.price_inr,high=tix.length?Math.max(...tix.map(t=>t.price_inr)):e.price_inr;
  const priceTxt=high<=0?'Free':low===high?inr(low):(low<=0?'Free':inr(low))+' onwards';
  for(const k of ['sPrice','cPrice'])$(k).textContent=priceTxt;
  $('tTypes').innerHTML=tix.length>1||(tix[0]&&tix[0].name!=='General admission')?tix.map(t=>{const[s,l]=typeState(t);return `<div class="tt ${s}"><div><b>${esc(t.name)}</b><small>${esc(l)}</small></div><span>${t.price_inr>0?inr(t.price_inr):'Free'}</span></div>`}).join(''):'';
  const w=myWait.get(e.id);
  let label,act,dis=false;
  if(sample){label='Sample event';dis=true}
  else if((e.status||'approved')!=='approved'){label=e.status==='rejected'?'Not published':'Waiting for approval';dis=true}
  else if(on){label=mine.length>1?`View my ${mine.length} passes`:'View my pass';act='pass'}
  else if(ended){label='Event ended';dis=true}
  else if(closed){label='Registration closed';dis=true}
  else if(soldOut){label=w?(w.notified_at?'A spot opened · Book now':'On the waitlist · Leave'):'Join the waitlist';act=w?(w.notified_at?'book':'leave'):'wait';if(w?.notified_at&&capFull){label='On the waitlist · Leave';act='leave'}}
  else if(e.external_url){label='Book on '+(e.external_source||'partner site')+' ↗';act='ext'}
  else{label=high>0?'Book tickets':'RSVP for free';act='book'}
  for(const b of [$('regBtn'),$('regBtn2')]){b.textContent=label;b.disabled=dis;b.dataset.act=act||''}
  const order=myOrders.find(o=>o.event_id===e.id&&o.status==='paid');
  $('cancelBtn').classList.toggle('hide',!(order&&!started));$('cancelBtn').dataset.oid=order?.id||'';resetCancel();
  $('passBtn').classList.add('hide');
  $('sDeadline').textContent=w&&!on?(w.notified_at?'A seat opened up for you. Book soon, it is first come first served.':'You will see "A spot opened" here if someone cancels.'):e.registration_deadline&&!closed&&!ended?'Register by '+new Date(e.registration_deadline).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}):'';
  if(e.external_url&&!ended&&!on)$('sDeadline').textContent='Tickets for this event are sold on '+(e.external_source||'a partner site')+'. You book and pay there, and '+(e.external_source||'they')+' handles your ticket and any refund.';
  if(on)loadPrivate(e);
}
function resetCancel(){const b=$('cancelBtn');delete b.dataset.sure;b.textContent='Cancel booking';b.classList.remove('danger-on')}
async function toggleReg(){
  const e=current;if(!e)return;
  const act=this?.dataset?.act||$('regBtn').dataset.act;
  if(act==='ext'){if(/^https:\/\//.test(e.external_url||''))window.open(e.external_url,'_blank','noopener');return}
  if(!user&&act!=='pass'){try{sessionStorage.setItem('after','event-'+e.id)}catch(x){}location.hash='login';return}
  if(act==='pass')return openPass(e.id,0);
  if(act==='book')return openCheckout(e);
  if(act==='wait'||act==='leave'){
    if(!live)return msg('regMsg','The waitlist works on the live site.');
    const r=act==='wait'?await sb.from('waitlist').insert({event_id:e.id,user_id:user.id}):await sb.from('waitlist').delete().eq('event_id',e.id).eq('user_id',user.id);
    if(r.error)return msg('regMsg',r.error.message);
    await loadMine();await refreshSide();
    if(act==='wait'){const {data:pos}=await sb.rpc('waitlist_position',{eid:e.id});msg('regMsg',`You're number ${pos||1} on the waitlist.`,true)}else msg('regMsg','You left the waitlist.',true);
  }
}
$('regBtn').onclick=toggleReg;$('regBtn2').onclick=toggleReg;
$('cancelBtn').onclick=async function(){
  const b=this;
  if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Tap again to cancel and refund';b.classList.add('danger-on');setTimeout(()=>{if(b.dataset.sure)resetCancel()},5000);return}
  b.disabled=true;
  try{
    if(!live)throw new Error('Cancelling works on the live site.');
    const ord=myOrders.find(o=>o.id===b.dataset.oid);let data;
    if(ord&&ord.gateway==='razorpay'){data=await payApi('cancel',{order_id:b.dataset.oid})}
    else{const r=await sb.rpc('cancel_booking',{oid:b.dataset.oid});if(r.error)throw r.error;data=r.data}
    await load();await refreshSide();
    msg('regMsg',!data.refund_inr?'Booking cancelled.':data.gateway==='razorpay'?(data.refund==='failed'?`Booking cancelled. The refund of ${inr(data.refund_inr)} couldn't be started automatically; our team will process it.`:`Booking cancelled. Your refund of ${inr(data.refund_inr)} is on its way to your original payment method (usually 5–7 working days).`):`Booking cancelled. Test refund of ${inr(data.refund_inr)} recorded.`,true);
  }catch(err){msg('regMsg',err.message||String(err))}finally{b.disabled=false;resetCancel()}
};

/* checkout */
let co=null,payCfg=null,rzpP=null;
async function payConfig(){
  if(payCfg)return payCfg;
  if(!live)return payCfg={enabled:false,mode:'off'};
  try{const r=await fetch(SUPABASE_URL+'/functions/v1/razorpay?action=config',{method:'POST',headers:{apikey:SUPABASE_KEY,'Content-Type':'application/json'},body:'{}'});payCfg=await r.json()}catch(e){payCfg={enabled:false,mode:'off'}}
  return payCfg;
}
async function payApi(action,body){
  const {data:{session}}=await sb.auth.getSession();
  const r=await fetch(SUPABASE_URL+'/functions/v1/razorpay?action='+action,{method:'POST',headers:{apikey:SUPABASE_KEY,Authorization:'Bearer '+(session?.access_token||''),'Content-Type':'application/json'},body:JSON.stringify(body||{})});
  const j=await r.json().catch(()=>({error:'Network error. Please try again.'}));
  if(!r.ok||j.error)throw new Error(j.error||'Something went wrong.');
  return j;
}
function loadRazorpay(){return rzpP||(rzpP=new Promise((ok,no)=>{if(window.Razorpay)return ok();const s=document.createElement('script');s.src='https://checkout.razorpay.com/v1/checkout.js';s.onload=ok;s.onerror=()=>{rzpP=null;no(new Error('Could not load Razorpay. Check your connection and try again.'))};document.head.appendChild(s)}))}
function payWithRazorpay(o,e){
  return new Promise((resolve,reject)=>{
    let settled=false;
    const rz=new Razorpay({key:o.key_id,order_id:o.rzp_order_id,amount:o.amount,currency:'INR',name:'Evnterz',description:`${o.seats} ${o.seats===1?'ticket':'tickets'} · ${e.title}`.slice(0,250),
      image:location.origin+'/icon-512.png',prefill:{name:o.name,email:o.email,contact:o.contact},notes:{evnterz_order:o.order_id},theme:{color:'#7c3aed'},
      handler:async resp=>{settled=true;try{resolve(await payApi('verify',{order_id:o.order_id,...resp}))}catch(err){reject(err)}},
      modal:{ondismiss:()=>{if(settled)return;payApi('release',{order_id:o.order_id}).catch(()=>{});reject(new Error('Payment cancelled. Your seats have been released.'))},confirm_close:true}});
    rz.on('payment.failed',r=>{/* Razorpay lets the guest retry inside the window */console.warn(r.error&&r.error.description)});
    rz.open();
  });
}
async function openCheckout(e){
  const tix=(await ticketsFor(e)).filter(t=>typeState(t)[0]==='ok');
  if(!tix.length)return msg('regMsg','No tickets are on sale right now.');
  co={e,tix,qty:Object.fromEntries(tix.map((t,i)=>[t.id,tix.length===1||i===0?1:0])),method:'upi',names:[],busy:false,pay:await payConfig()};
  co.names[0]=user?.user_metadata?.full_name||'';
  drawCheckout();$('coModal').classList.remove('hide');
}
function coTotals(){let seats=0,total=0;for(const t of co.tix){const q=co.qty[t.id]||0;seats+=q;total+=q*t.price_inr}return{seats,total}}
function drawCheckout(){
  const {e,tix}=co,{seats,total}=coTotals(),left=e.capacity?null:null;
  const names=Array.from({length:seats},(_,i)=>co.names[i]||'');
  $('coBody').innerHTML=`
    <div class="cohead"><small>${esc(new Date(e.starts_at).toLocaleString('en-IN',{weekday:'short',day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}))} · ${esc(e.city)}</small><h3>${esc(e.title)}</h3></div>
    ${co.pay.enabled?(co.pay.mode==='test'?'<div class="testbar">Razorpay test mode: use Razorpay test cards or UPI. No real money moves.</div>':''):'<div class="testbar">Test mode: no real money is charged. Payments are simulated until a payment provider is connected.</div>'}
    <h4>Tickets</h4>
    ${tix.map(t=>{const max=Math.min(10,t.quantity!=null?t.quantity-t.sold:10);return `<div class="corow"><div><b>${esc(t.name)}</b><small>${t.price_inr>0?inr(t.price_inr)+' each':'Free'}${t.quantity!=null?' · '+(t.quantity-t.sold)+' left':''}</small></div>
      <div class="step"><button type="button" data-q="${esc(t.id)}" data-d="-1" aria-label="Fewer ${esc(t.name)}" ${co.qty[t.id]<=0?'disabled':''}>−</button><output>${co.qty[t.id]||0}</output><button type="button" data-q="${esc(t.id)}" data-d="1" aria-label="More ${esc(t.name)}" ${(co.qty[t.id]||0)>=max||seats>=10?'disabled':''}>+</button></div></div>`}).join('')}
    ${seats?`<h4>Attendee names <small>(one per pass)</small></h4><div class="names">${names.map((n,i)=>`<input data-name="${i}" value="${esc(n)}" placeholder="Attendee ${i+1} full name" maxlength="120" autocomplete="${i?'off':'name'}">`).join('')}</div>`:''}
    ${total>0&&co.pay.enabled?`<div class="rzbox"><b>Secure payment by Razorpay</b><span>UPI · Cards · Net banking · Wallets</span><small>Your seats are held for 15 minutes while you pay.</small></div>`:''}
    ${total>0&&!co.pay.enabled?`<h4>Payment method</h4><div class="pm">${['upi','card','netbanking'].map(m=>`<label class="${co.method===m?'on':''}"><input type="radio" name="pm" value="${m}" ${co.method===m?'checked':''}>${PAY_LABEL[m]}</label>`).join('')}</div>
      <p class="coNote">${co.method==='upi'?'Test UPI: no app will open and nothing is charged.':co.method==='card'?'Test card: no card details are collected.':'Test net banking: no bank page will open.'}</p>`:''}
    ${seats&&e.category==='College Culturals'?`<div class="cofee"><span>Platform fee</span><b>₹0 · no fee on college culturals</b></div>`:''}
    <div class="cosum"><span>${seats} ${seats===1?'ticket':'tickets'}</span><b>${total>0?inr(total):'Free'}</b></div>
    <button class="btn" id="coPay" style="width:100%" ${!seats||co.busy?'disabled':''}>${co.busy?'Processing…':total>0?(co.pay.enabled?`Pay ${inr(total)} securely`:`Pay ${inr(total)} (test)`):`Confirm ${seats>1?seats+' free passes':'free pass'}`}</button>
    <div class="msg" id="coMsg"></div>`;
}
$('coBody').addEventListener('click',e=>{
  const b=e.target.closest('[data-q]');if(!b)return;
  co.names=[...document.querySelectorAll('[data-name]')].map(i=>i.value);
  co.qty[b.dataset.q]=Math.max(0,(co.qty[b.dataset.q]||0)+Number(b.dataset.d));drawCheckout();
});
$('coBody').addEventListener('change',e=>{if(e.target.name==='pm'){co.names=[...document.querySelectorAll('[data-name]')].map(i=>i.value);co.method=e.target.value;drawCheckout()}});
$('coBody').addEventListener('input',e=>{if(e.target.dataset.name!=null)co.names[+e.target.dataset.name]=e.target.value});
$('coBody').addEventListener('click',async e=>{
  if(e.target.id!=='coPay')return;
  const {seats,total}=coTotals();
  const names=[...document.querySelectorAll('[data-name]')].map(i=>i.value.trim());
  if(names.some(n=>!n))return msg('coMsg','Please enter a name for every attendee.');
  co.busy=true;co.names=names;drawCheckout();
  try{
    if(!live)throw new Error('Booking works on the live site.');
    const items=co.tix.filter(t=>co.qty[t.id]>0).map(t=>({ticket_type_id:t.id,qty:co.qty[t.id]}));
    const ordered=co.tix.flatMap(t=>Array(co.qty[t.id]||0).fill(t.id));
    let data;
    if(total>0&&co.pay.enabled){
      const o=await payApi('create',{event_id:co.e.id,items,attendees:names.map(n=>({name:n}))});
      await loadRazorpay();
      const v=await payWithRazorpay(o,co.e);
      data={seats:v.seats,total:v.total,payment_ref:v.payment_id,real:true};
    }else{
      const r=await sb.rpc('checkout',{eid:co.e.id,items,attendees:names.map(n=>({name:n})),method:total>0?co.method:'free'});
      if(r.error)throw r.error;data=r.data;
    }
    const e=co.e;await load();
    $('coBody').innerHTML=`<div class="done"><div class="tick">✓</div><h3>You're going!</h3>
      <p>${data.seats} ${data.seats===1?'pass':'passes'} for <b>${esc(e.title)}</b>${data.total>0?`<br>${data.real?'Paid':'Test payment'} ${inr(data.total)} · ref <code>${esc(data.payment_ref)}</code>`:''}</p>
      <button class="btn" id="coPasses" style="width:100%">View my ${data.seats>1?'passes':'pass'}</button></div>`;
    $('coPasses').onclick=()=>{closeCheckout();openPass(e.id,0)};
    refreshSide();if(s3)s3.burst=1;
  }catch(err){co.busy=false;drawCheckout();msg('coMsg',err.message||String(err))}
});
function closeCheckout(){$('coModal').classList.add('hide');co=null}
$('coX').onclick=closeCheckout;$('coModal').onclick=e=>{if(e.target.id==='coModal')closeCheckout()};

/* booking history */
function renderOrders(){
  const box=$('gOrders');if(!box)return;
  if(!user||!myOrders.length){box.innerHTML='<div class="empty">No bookings yet.</div>';return}
  box.innerHTML=`<div class="scroll"><table class="stack"><thead><tr><th>Event</th><th>Booked</th><th>Tickets</th><th>Amount</th><th>Payment</th><th>Status</th></tr></thead><tbody>${myOrders.map(o=>{
    const e=findEvent(o.event_id);
    return `<tr><td>${e?`<a href="#event-${esc(o.event_id)}" style="color:var(--vio);font-weight:600">${esc(e.title)}</a>`:'Event'}</td><td>${esc(new Date(o.created_at).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}))}</td><td>${o.seats}</td><td style="white-space:nowrap">${o.total_inr>0?inr(o.total_inr):'Free'}</td><td>${esc(PAY_LABEL[o.payment_method]||o.payment_method)}${o.payment_ref?`<div class="no" style="font-size:12px">${esc(o.payment_ref)}${o.is_test?' · test':''}</div>`:''}</td><td>${o.status==='paid'?'<span class="ok">Confirmed</span>':`<span class="no">Cancelled${o.refund_status==='refunded'?' · refunded '+inr(o.refund_inr)+(o.is_test?' (test)':''):o.refund_status==='pending'?' · refund of '+inr(o.refund_inr)+' in progress':o.refund_status==='failed'?' · refund pending with our team':''}</span>`}</td></tr>`}).join('')}</tbody></table></div>`;
}

/* PDF ticket */
async function passPdf(){
  const e=passEv,r=passReg;if(!e||!r)return;
  try{
    if(!window.jspdf)await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
    const {jsPDF}=window.jspdf,doc=new jsPDF({unit:'mm',format:'a5'}),W=148;
    doc.setFillColor(109,40,217);doc.rect(0,0,W,46,'F');
    doc.setTextColor(255,255,255);doc.setFont('helvetica','bold');doc.setFontSize(9);doc.text('EVNTERZ · EVENT PASS',12,12);
    doc.setFontSize(18);doc.text(doc.splitTextToSize(e.title,124).slice(0,2),12,24);
    doc.setFont('helvetica','normal');doc.setFontSize(10);doc.text($('pW').textContent,12,40);
    doc.setTextColor(31,22,51);doc.setFontSize(10);doc.text($('pV').textContent||'',12,56);
    const m=qrModules(passText(r.pass_code));
    if(m){const n=m.length,size=70,s=size/n,ox=(W-size)/2,oy=64;doc.setFillColor(46,16,101);m.forEach((row,i)=>row.forEach((on,j)=>{if(on)doc.rect(ox+j*s,oy+i*s,s+.05,s+.05,'F')}))}
    doc.setFont('courier','normal');doc.setFontSize(9);doc.setTextColor(107,98,128);doc.text(r.pass_code,W/2,142,{align:'center'});
    doc.setFont('helvetica','bold');doc.setFontSize(12);doc.setTextColor(31,22,51);
    doc.text('Guest: '+$('pG').textContent,W/2,154,{align:'center'});
    doc.setFont('helvetica','normal');doc.setFontSize(10);doc.text(($('pTT').textContent||'')+'  ·  '+$('pP').textContent,W/2,161,{align:'center'});
    doc.setTextColor(109,40,217);doc.text('Show this QR code at the entry. Each pass admits one person once.',W/2,172,{align:'center'});
    doc.setTextColor(150,150,150);doc.setFontSize(8);doc.text('evnterz by Intecalic Groups · evnterz.vercel.app',W/2,200,{align:'center'});
    doc.save('evnterz-pass-'+e.title.replace(/[^a-z0-9]+/gi,'-').toLowerCase()+'.pdf');
  }catch(err){toast('Could not create the PDF. Take a screenshot of the pass instead.')}
}

$('pDl').onclick=passPdf;
