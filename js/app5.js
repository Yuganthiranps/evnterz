/* ---------- admin / host dashboard ---------- */
let aTab='overview',aData={events:[],guests:[],users:[]},aQ='',aEv='';
const api={
  async events(){if(live){let q=sb.from('events').select('*').order('starts_at',{ascending:false});if(!isAdmin)q=q.eq('host_id',user.id);const {data,error}=await q;if(error)throw error;return data}
    return demo.events.filter(e=>isAdmin||e.host_id===user.id).slice().sort((a,b)=>b.starts_at.localeCompare(a.starts_at))},
  async guests(){if(live){const {data,error}=await sb.rpc('guest_list',{eid:null});if(error)throw error;return data}
    return demo.regs.map(r=>{const e=demo.events.find(x=>x.id===r.e),u=Object.values(demo.users).find(x=>x.id===r.u);return e&&(isAdmin||e.host_id===user.id)?{event_id:r.e,event_title:e.title,user_id:r.u,guest:u?.user_metadata.full_name||'Guest',email:u?.email,booked_at:r.t,pass_code:r.code,checked_in_at:r.at}:null}).filter(Boolean)},
  async users(){if(!isAdmin)return[];if(live){const {data,error}=await sb.rpc('admin_users');if(error)throw error;return data}
    return Object.values(demo.users).map(u=>({id:u.id,full_name:u.user_metadata.full_name,email:u.email,created_at:u.created_at,is_admin:!!u.admin}))},
  async setFlag(id,k,v){if(live){const {error}=await sb.from('events').update({[k]:v}).eq('id',id);if(error)throw error}else demo.events.find(e=>e.id===id)[k]=v},
  async del(id){if(live){const {error}=await sb.from('events').delete().eq('id',id);if(error)throw error}else{demo.events=demo.events.filter(e=>e.id!==id);demo.regs=demo.regs.filter(r=>r.e!==id)}},
  async setAdmin(id,v){if(live){const {error}=await sb.rpc('set_admin',{uid:id,make:v});if(error)throw error}else{if(id===user.id&&!v)throw new Error('You cannot remove your own admin access.');Object.values(demo.users).find(u=>u.id===id).admin=v}},
  async checkIn(code){
    if(live){const {data,error}=await sb.rpc('check_in',{code});if(error)return{ok:false,msg:/uuid/i.test(error.message)?'That is not a valid pass code.':error.message};return data}
    const r=demo.regs.find(x=>x.code===code);if(!r)return{ok:false,msg:'No pass found for this code.'};
    const e=demo.events.find(x=>x.id===r.e),u=Object.values(demo.users).find(x=>x.id===r.u);
    if(!(isAdmin||e.host_id===user.id))return{ok:false,msg:'Only the host or an admin can check in this pass.'};
    if(r.at)return{ok:false,msg:'Already checked in',guest:u?.user_metadata.full_name,event:e.title,at:r.at};
    r.at=new Date().toISOString();return{ok:true,msg:'Checked in',guest:u?.user_metadata.full_name,event:e.title,at:r.at}},
  async importSamples(){
    const rows=SAMPLE.map(({id,...e})=>({...e,host_id:user.id,verified:!!e.verified,featured:!!e.featured}));
    if(live){const {error}=await sb.from('events').insert(rows);if(error)throw error}else rows.forEach((r,i)=>demo.events.push({...r,id:'d'+Date.now()+i}))}
};
async function openAdmin(){
  $('aTitle').textContent=isAdmin?'Admin panel':'Host dashboard';
  $('aSub').textContent=isAdmin?'Manage every event, guest, user and check-in on Evnterz':'Manage your events, guests and door check-in';
  $('usersTab').classList.toggle('hide',!isAdmin);$('launchTab').classList.toggle('hide',!isAdmin);$('importBtn').classList.toggle('hide',!isAdmin);
  ['overviewTab','approvalsTab'].forEach(id=>$(id).classList.toggle('hide',!isAdmin));
  if(!isAdmin&&['users','launch','overview','approvals'].includes(aTab))aTab='events';
  $('aPane').innerHTML='<p style="padding:20px;color:var(--mute)">Loading…</p>';
  try{const [ev,gu,us]=await Promise.all([api.events(),api.guests(),api.users()]);aData={events:ev||[],guests:gu||[],users:us||[]}}
  catch(err){$('aPane').innerHTML=`<p style="padding:20px" class="msg err">${esc(err.message)}</p>`;return}
  drawAdmin();
}
function drawAdmin(){
  const {events:ev,guests:gu,users:us}=aData,now=Date.now();
  const stats=[[ev.length,'Events'],[ev.filter(e=>new Date(e.starts_at)>now).length,'Upcoming'],[gu.length,'Passes issued'],[gu.filter(g=>g.checked_in_at).length,'Checked in'],[gu.reduce((a,g)=>a+(ev.find(e=>e.id===g.event_id)?.price_inr||0),0),'Ticket value (₹)']];
  if(isAdmin)stats.push([us.length,'Users']);
  $('aStats').innerHTML=stats.map(([n,l])=>`<div class="stat"><b>${Number(n).toLocaleString('en-IN')}</b><span>${l}</span></div>`).join('');
  document.querySelectorAll('[data-at]').forEach(b=>b.classList.toggle('on',b.dataset.at===aTab));
  const fmt=d=>d?new Date(d).toLocaleString('en-IN',{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'}):'';
  const q=aQ.toLowerCase(),filterBar=(ph,extra='')=>`<div class="afilter"><input id="aQ" placeholder="${ph}" value="${esc(aQ)}" aria-label="${ph}">${extra}</div>`;
  $('aStats').classList.toggle('hide',aTab==='overview');
  if(aTab==='overview'){$('aPane').innerHTML='<div id="ovBody"><p class="muted" style="padding:20px">Loading the dashboard…</p></div>';loadOverview();return}
  if(aTab==='approvals'){drawApprovals();return}
  if(aTab==='events'){
    const rows=ev.filter(e=>!q||[e.title,e.city,e.category].join(' ').toLowerCase().includes(q));
    $('aPane').innerHTML=filterBar('Search events')+(rows.length?`<div class="scroll"><table class="stack"><thead><tr><th>Event</th><th>Date</th><th>City</th><th>Price</th><th>Passes</th><th>Status</th>${isAdmin?'<th>Verified</th><th>Featured</th>':''}<th>Actions</th></tr></thead><tbody>${rows.map(e=>{const n=gu.filter(g=>g.event_id===e.id).length;return `<tr><td><b>${esc(e.title)}</b><div class="no" style="font-size:13px">${esc(e.category)}</div></td><td>${esc(fmt(e.starts_at))}</td><td>${esc(e.city)}</td><td style="white-space:nowrap">${esc(fmtPrice(e))}</td><td>${n}${e.capacity?' / '+e.capacity:''}</td><td>${statusPill(e)}${isAdmin&&stOf(e)==='pending'?`<div style="margin-top:6px;white-space:nowrap"><button class="btn sm" data-approve="${esc(e.id)}">Approve</button> <button class="btn ghost sm" data-reject="${esc(e.id)}">Reject</button></div>`:''}</td>${isAdmin?`<td><button class="tg ${e.verified?'on':''}" data-flag="verified" data-id="${esc(e.id)}" aria-label="Verified" aria-pressed="${!!e.verified}"></button></td><td><button class="tg ${e.featured?'on':''}" data-flag="featured" data-id="${esc(e.id)}" aria-label="Featured" aria-pressed="${!!e.featured}"></button></td>`:''}<td style="white-space:nowrap"><a class="btn ghost sm" href="#event-${esc(e.id)}" style="text-decoration:none">View</a> <button class="btn ghost sm" data-edit="${esc(e.id)}">Edit</button> <button class="btn ghost sm" data-guests="${esc(e.id)}">Guests</button> <button class="btn ghost sm danger" data-del="${esc(e.id)}">Delete</button></td></tr>`}).join('')}</tbody></table></div>`:'<div class="empty" style="margin:8px">No events yet. Use Add event'+(isAdmin?' or Import sample events':'')+'.</div>');
  }else if(aTab==='guests'){
    const opts=`<select id="aEv" aria-label="Filter by event"><option value="">All events</option>${ev.map(e=>`<option value="${esc(e.id)}" ${String(e.id)===aEv?'selected':''}>${esc(e.title)}</option>`).join('')}</select>`;
    const rows=gu.filter(g=>(!aEv||String(g.event_id)===aEv)&&(!q||[g.guest,g.email,g.event_title,g.pass_code].join(' ').toLowerCase().includes(q)));
    $('aPane').innerHTML=filterBar('Search guest, email or pass code',opts)+(rows.length?`<div class="scroll"><table class="stack"><thead><tr><th>Guest</th><th>Event</th><th>Ticket</th><th>Booked</th><th>Pass code</th><th>Status</th><th></th></tr></thead><tbody>${rows.map(g=>`<tr><td><b>${esc(g.guest)}</b><div class="no" style="font-size:13px">${esc(g.email||'')}</div></td><td>${esc(g.event_title)}</td><td>${esc(g.ticket_type||'General admission')}</td><td>${esc(fmt(g.booked_at))}</td><td><code>${esc(String(g.pass_code).slice(0,8))}…</code></td><td>${g.checked_in_at?`<span class="ok">Checked in ${esc(fmt(g.checked_in_at))}</span>`:'<span class="no">Not yet</span>'}</td><td>${g.checked_in_at?'':`<button class="btn sm" data-ci="${esc(g.pass_code)}">Check in</button>`}</td></tr>`).join('')}</tbody></table></div>`:'<div class="empty" style="margin:8px">No passes yet. They appear here as guests book.</div>');
  }else if(aTab==='users'){
    const rows=us.filter(u=>!q||[u.full_name,u.email,u.phone,u.city,u.college].join(' ').toLowerCase().includes(q));
    $('aPane').innerHTML=filterBar('Search users')+`<div class="scroll"><table class="stack"><thead><tr><th>Name</th><th>Email</th><th>Mobile</th><th>City / college</th><th>Joined</th><th>Events hosted</th><th>Passes</th><th>Admin</th></tr></thead><tbody>${rows.map(u=>`<tr><td><b>${esc(u.full_name||'—')}</b></td><td>${esc(u.email)}</td><td>${u.phone?`<a href="tel:${esc(u.phone)}">${esc(u.phone)}</a>`:'<span class="muted">Not added</span>'}</td><td>${esc([u.city,u.college].filter(Boolean).join(' · ')||'—')}</td><td>${esc(fmt(u.created_at))}</td><td>${ev.filter(e=>e.host_id===u.id).length}</td><td>${gu.filter(g=>g.user_id===u.id).length}</td><td><button class="tg ${u.is_admin?'on':''}" data-admin="${esc(u.id)}" aria-label="Admin access" aria-pressed="${!!u.is_admin}" ${u.id===user.id?'disabled title="You can\'t remove your own access"':''}></button></td></tr>`).join('')}</tbody></table></div>`;
  }else if(aTab==='analytics'){
    $('aPane').innerHTML=`<div class="afilter"><select id="anEv" aria-label="Event"><option value="">All ${isAdmin?'events':'my events'}</option>${ev.map(e=>`<option value="${esc(e.id)}" ${String(e.id)===anEv?'selected':''}>${esc(e.title)}</option>`).join('')}</select><select id="anDays" aria-label="Period">${[7,30,90].map(d=>`<option value="${d}" ${d===anDays?'selected':''}>Last ${d} days</option>`).join('')}</select></div><div id="anBody" style="padding:4px 8px 12px"><p class="no">Loading sales…</p></div>`;
    $('anEv').onchange=e=>{anEv=e.target.value;loadAnalytics()};$('anDays').onchange=e=>{anDays=+e.target.value;loadAnalytics()};
    loadAnalytics();
  }else if(aTab==='launch'){
    $('aPane').innerHTML='<div id="lList"><p class="msg">Loading the launch list…</p></div>';loadLaunchList();
  }else{
    $('aPane').innerHTML=`<div class="ci"><div><h3 style="font-size:18px;margin-bottom:8px">Scan or enter a pass</h3><p class="no" style="margin:0 0 14px;font-size:14px">Scan the guest's QR code with your camera, or type the pass code printed under it.</p>
      <form id="ciForm" style="display:flex;gap:8px"><input id="ciCode" placeholder="Pass code" aria-label="Pass code" autocomplete="off"><button class="btn" style="white-space:nowrap;flex:none">Check in</button></form>
      <button class="btn ghost" id="camBtn" type="button" style="margin-top:10px;width:100%">Scan with camera</button>
      <video id="cam" class="hide" playsinline muted></video></div>
      <div class="res" id="ciRes"><b>Ready</b><span>Results show here.</span></div></div>`;
  }
  const qi=$('aQ');if(qi){qi.oninput=()=>{aQ=qi.value;const pos=qi.selectionStart;drawAdmin();const n=$('aQ');n.focus();n.setSelectionRange(pos,pos)}}
  const se=$('aEv');if(se)se.onchange=()=>{aEv=se.value;drawAdmin()};
  const cf=$('ciForm');if(cf){cf.onsubmit=e=>{e.preventDefault();doCheckIn($('ciCode').value)};$('camBtn').onclick=startCam}
}
function parseCode(t){const m=String(t).match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);return m?m[0].toLowerCase():null}
async function doCheckIn(raw){
  const code=parseCode(raw),box=$('ciRes');
  if(!code){if(box){box.className='res bad';box.innerHTML='<b>Invalid code</b><span>Pass codes look like 8-4-4-4-12 letters and numbers.</span>'}else msg('aMsg','Invalid pass code');return}
  const r=await api.checkIn(code);
  const gx=aData.guests.find(g=>g.pass_code===code);if(gx&&r.ok)gx.checked_in_at=r.at;
  if(box){box.className='res '+(r.ok?'good':'bad');box.innerHTML=`<b>${esc(r.ok?'✓ Checked in':r.msg)}</b>${r.guest?`<span>${esc(r.guest)} · ${esc(r.event)}</span>`:''}${r.at&&!r.ok?`<span>At ${esc(new Date(r.at).toLocaleString('en-IN',{hour:'numeric',minute:'2-digit',day:'numeric',month:'short'}))}</span>`:''}${r.ok||r.guest?'':`<span>${esc(r.msg)}</span>`}`;$('ciCode').value=''}
  else{msg('aMsg',r.ok?`${r.guest} checked in`:r.msg,r.ok);drawAdmin()}
  if(r.ok)drawStatsOnly();
}
function drawStatsOnly(){const t=aTab;if(t==='checkin'){const keep=$('ciRes').outerHTML;drawAdmin();$('ciRes').outerHTML=keep}else drawAdmin()}
let camStream=null,camTimer=null;
async function startCam(){
  const v=$('cam'),box=$('ciRes');
  if(!('BarcodeDetector' in window)||!navigator.mediaDevices?.getUserMedia){box.className='res bad';box.innerHTML="<b>Camera scanning isn't available here</b><span>Use Chrome on Android, or type the pass code.</span>";return}
  try{camStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}})}catch(e){box.className='res bad';box.innerHTML='<b>Camera blocked</b><span>Allow camera access, or type the pass code.</span>';return}
  v.srcObject=camStream;v.classList.remove('hide');await v.play();
  const det=new BarcodeDetector({formats:['qr_code']});let busy=false,last='';
  camTimer=setInterval(async()=>{if(busy)return;busy=true;try{const c=await det.detect(v);const t=c[0]?.rawValue;if(t&&t!==last){last=t;await doCheckIn(t);setTimeout(()=>last='',4000)}}catch(e){}busy=false},350);
}
function stopCam(){clearInterval(camTimer);camStream?.getTracks().forEach(t=>t.stop());camStream=null}
$('aTabs').onclick=e=>{const b=e.target.closest('[data-at]');if(!b)return;stopCam();aTab=b.dataset.at;aQ='';drawAdmin()};
$('importBtn').onclick=async()=>{try{await api.importSamples();toast(SAMPLE.length+' events added to the site');await load();openAdmin()}catch(e){msg('aMsg',e.message)}};
$('aPane').addEventListener('click',async e=>{
  const t=e.target.closest('button');if(!t)return;
  try{
    if(t.dataset.flag){const ev=aData.events.find(x=>String(x.id)===t.dataset.id),v=!ev[t.dataset.flag];await api.setFlag(ev.id,t.dataset.flag,v);ev[t.dataset.flag]=v;drawAdmin();load()}
    else if(t.dataset.del){if(t.dataset.sure){await api.del(isNaN(t.dataset.del)?t.dataset.del:t.dataset.del);toast('Event deleted');await load();openAdmin()}else{t.dataset.sure=1;t.textContent='Confirm delete';t.style.background='#be123c';t.style.color='#fff';setTimeout(()=>{if(t.isConnected){delete t.dataset.sure;t.textContent='Delete';t.style.background='';t.style.color=''}},4000)}}
    else if(t.dataset.approve){await reviewEvent(t.dataset.approve,'approved')}
    else if(t.dataset.reject){openReject(t)}
    else if(t.dataset.rejectgo){const note=document.getElementById('rj-'+t.dataset.rejectgo)?.value.trim();if(!note)return msg('aMsg','Please write a reason so the host knows what to change.');await reviewEvent(t.dataset.rejectgo,'rejected',note)}
    else if(t.dataset.edit){editEvent(t.dataset.edit)}
    else if(t.dataset.goto){aTab=t.dataset.goto;aQ='';drawAdmin()}
    else if(t.id==='flushMail'){await flushMail(t)}
    else if(t.dataset.guests){aTab='guests';aEv=t.dataset.guests;aQ='';drawAdmin()}
    else if(t.dataset.ci){await doCheckIn(t.dataset.ci)}
    else if(t.dataset.admin){const u=aData.users.find(x=>x.id===t.dataset.admin);await api.setAdmin(u.id,!u.is_admin);u.is_admin=!u.is_admin;drawAdmin()}
  }catch(err){msg('aMsg',err.message)}
});

/* ---------- Sales analyser ---------- */
let anEv='',anDays=30;
async function loadAnalytics(){
  const box=$('anBody');if(!box)return;
  if(!live){box.innerHTML='<div class="empty">The sales analyser reads live data, so it works on the hosted site.</div>';return}
  const {data:a,error}=await sb.rpc('sales_analytics',{eid:anEv||null,days:anDays});
  if(!$('anBody'))return;
  if(error){box.innerHTML=`<p class="msg err">${esc(error.message)}</p>`;return}
  const pct=(x,y)=>y?Math.round(x/y*100)+'%':'–',days=a.by_day||[],maxT=Math.max(1,...days.map(d=>d.tickets));
  const tiles=[[inr(a.revenue),'Revenue (test)',`${a.orders_paid} paid orders`],[a.tickets_sold,'Tickets sold',a.capacity?`${pct(a.tickets_sold,a.capacity)} of capacity`:'No capacity limit'],
    [pct(a.checked_in,a.tickets_sold),'Check-in rate',`${a.checked_in} of ${a.tickets_sold} checked in`],[a.orders_paid?inr(Math.round(a.revenue/a.orders_paid)):'–','Average order',`${a.orders_cancelled} cancelled`],
    [inr(a.refunded),'Refunded (test)',`${a.orders_cancelled} refunds`],[a.waitlist,'On waitlists',`${a.upcoming} upcoming of ${a.events} events`]];
  const bars=(list,label,val,fmtv)=>{const mx=Math.max(1,...list.map(val));return list.length?list.map(x=>`<div class="hb"><span>${esc(label(x))}</span><i style="width:${Math.max(2,val(x)/mx*100)}%"></i><b>${esc(fmtv(x))}</b></div>`).join(''):'<p class="no" style="margin:0">No sales yet.</p>'};
  box.innerHTML=`<div class="testbar" style="margin:4px 0 14px">Test-mode figures: bookings are real, payments are simulated and no money was charged.</div>
    <div class="stats">${tiles.map(([v,l,s])=>`<div class="stat"><b>${esc(String(v))}</b><span>${esc(l)}</span><small>${esc(s)}</small></div>`).join('')}</div>
    <div class="anp"><h3>Tickets sold per day</h3><div class="vbars" role="img" aria-label="Tickets sold per day over the last ${anDays} days">${days.map(d=>`<div title="${esc(new Date(d.day).toLocaleDateString('en-IN',{day:'numeric',month:'short'}))}: ${d.tickets} tickets, ${inr(d.revenue)}"><i style="height:${d.tickets?Math.max(4,d.tickets/maxT*100):0}%"></i></div>`).join('')}</div>
      <div class="vbx"><span>${days[0]?esc(new Date(days[0].day).toLocaleDateString('en-IN',{day:'numeric',month:'short'})):''}</span><span>Peak ${maxT===1&&!days.some(d=>d.tickets)?0:maxT} tickets/day</span><span>Today</span></div></div>
    <div class="an2"><div class="anp"><h3>By ticket type</h3>${bars(a.by_type||[],x=>x.name,x=>x.sold,x=>x.sold+' · '+inr(x.revenue))}</div>
      <div class="anp"><h3>By payment method</h3>${bars(a.by_method||[],x=>PAY_LABEL[x.method]||x.method,x=>x.orders,x=>x.orders+' orders · '+inr(x.revenue))}</div></div>
    <div class="anp"><h3>Top events</h3>${(a.top_events||[]).length?`<div class="scroll"><table class="stack"><thead><tr><th>Event</th><th>Date</th><th>Sold</th><th>Sell-through</th><th>Checked in</th><th>Revenue</th></tr></thead><tbody>${a.top_events.map(t=>`<tr><td><a href="#event-${esc(t.id)}" style="color:var(--vio);font-weight:600">${esc(t.title)}</a></td><td>${esc(new Date(t.starts_at).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'}))}</td><td>${t.sold}</td><td>${t.capacity?pct(t.sold,t.capacity):'–'}</td><td>${t.checked_in}</td><td style="white-space:nowrap">${inr(t.revenue)}</td></tr>`).join('')}</tbody></table></div>`:'<p class="no" style="margin:0">No events yet.</p>'}</div>
    <button class="btn ghost sm" id="anCsv" style="margin-top:6px">Copy report as CSV</button>`;
  $('anCsv').onclick=async()=>{const rows=[['Event','Date','Sold','Capacity','Checked in','Revenue (test INR)'],...(a.top_events||[]).map(t=>[t.title,t.starts_at.slice(0,10),t.sold,t.capacity??'',t.checked_in,t.revenue])];
    const csv=rows.map(r=>r.map(v=>`"${String(v).replace(/"/g,'""')}"`).join(',')).join('\n');try{await navigator.clipboard.writeText(csv);toast('Report copied. Paste it into a spreadsheet.')}catch(x){toast('Copy failed. Your browser blocked the clipboard.')}};
}

/* admin: people who asked to be notified at launch */
async function loadLaunchList(){
  const box=$('lList');if(!box)return;
  let rows=[];
  if(live){const {data,error}=await sb.rpc('launch_list');if(error){box.innerHTML=`<p class="msg err">${esc(error.message)}</p>`;return}rows=data||[]}
  else{try{rows=JSON.parse(localStorage.getItem('evnterz_launch_demo')||'[]')}catch(x){}}
  if(!$('lList'))return;
  const when=new Date(LAUNCH_AT).toLocaleString('en-IN',{weekday:'short',day:'numeric',month:'short',hour:'numeric',minute:'2-digit',timeZone:'Asia/Kolkata'});
  box.innerHTML=`<div class="arrows" style="justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px"><p style="margin:0"><b style="font-size:22px">${rows.length}</b> ${rows.length===1?'person is':'people are'} waiting for launch · ${esc(when)} IST</p>${rows.length?'<button class="btn ghost sm" id="llCsv">Copy emails as CSV</button>':''}</div>`+
    (rows.length?`<div class="scroll"><table class="stack"><thead><tr><th>Email</th><th>City</th><th>Joined</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r.email)}</td><td>${esc(r.city||'—')}</td><td>${esc(new Date(r.created_at).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}))}</td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">No sign-ups yet. Share the countdown page to start the list.</div>');
  const b=$('llCsv');if(b)b.onclick=async()=>{const csv='email,city,joined\n'+rows.map(r=>[r.email,r.city||'',r.created_at].map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(',')).join('\n');try{await navigator.clipboard.writeText(csv);toast('Copied '+rows.length+' emails.')}catch(x){toast('Could not copy here.')}};
}

/* ---------- event approval ---------- */
const stOf=e=>e.status||'approved';
function statusPill(e){const st=stOf(e);return st==='approved'?'<span class="stp ok">Live</span>':st==='pending'?'<span class="stp wait">In review</span>':'<span class="stp no">Changes needed</span>'}
async function reviewEvent(id,decision,note){
  if(live){const {error}=await sb.rpc('review_event',{eid:id,decision,note:note||null});if(error)throw error}
  else{const e=demo.events.find(x=>String(x.id)===String(id));e.status=decision;e.review_note=note||null}
  const e=aData.events.find(x=>String(x.id)===String(id));if(e){e.status=decision;e.review_note=note||null}
  toast(decision==='approved'?'Approved: the event is now live and the host has been notified.':'Sent back to the host with your note.');
  msg('aMsg','');await load();aTab==='overview'?loadOverview():drawAdmin();
}
function openReject(btn){
  const id=btn.dataset.reject,box=btn.closest('td,.apcard');if(!box||document.getElementById('rj-'+id))return;
  const d=document.createElement('div');d.className='rjbox';
  d.innerHTML=`<label for="rj-${esc(id)}" style="font-size:13px">Reason for the host</label><textarea id="rj-${esc(id)}" rows="2" maxlength="500" placeholder="e.g. Please add the venue address and a clear poster."></textarea><button class="btn sm danger" data-rejectgo="${esc(id)}">Send back to host</button>`;
  box.appendChild(d);d.querySelector('textarea').focus();
}
function apCard(e){
  const fmt=d=>new Date(d).toLocaleString('en-IN',{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'});
  return `<div class="apcard"><div class="aph"><div><b>${esc(e.title)}</b><div class="muted" style="font-size:13px">${esc([e.category,e.city,fmt(e.starts_at)].filter(Boolean).join(' · '))} · ${e.price_inr>0?'₹'+Number(e.price_inr).toLocaleString('en-IN'):'Free'}</div><div class="muted" style="font-size:13px">By ${esc(e.host||'a host')}${e.host_email?' · '+esc(e.host_email):''}${e.created_at?' · submitted '+esc(fmt(e.created_at)):''}</div></div>
  <div class="apact"><a class="btn ghost sm" href="/e/${encodeURIComponent(e.id)}" style="text-decoration:none">Preview</a><button class="btn sm" data-approve="${esc(e.id)}">Approve</button><button class="btn ghost sm" data-reject="${esc(e.id)}">Reject</button></div></div></div>`;
}
function drawApprovals(){
  const list=aData.events.filter(e=>stOf(e)==='pending').sort((a,b)=>String(a.created_at||'').localeCompare(String(b.created_at||'')));
  const rej=aData.events.filter(e=>stOf(e)==='rejected');
  $('aPane').innerHTML=`<div class="ovsec"><h3>Waiting for approval <span class="cnt">${list.length}</span></h3><p class="muted" style="margin:-4px 0 14px">New events from hosts stay hidden until you approve them. The host gets an email either way.</p>${list.length?list.map(apCard).join(''):'<div class="empty">All caught up. No events are waiting. 🎉</div>'}</div>`+
    (rej.length?`<div class="ovsec"><h3>Sent back to hosts <span class="cnt">${rej.length}</span></h3>${rej.map(e=>`<div class="apcard"><div class="aph"><div><b>${esc(e.title)}</b><div class="muted" style="font-size:13px">Reason: ${esc(e.review_note||'–')}</div></div><div class="apact"><button class="btn ghost sm" data-approve="${esc(e.id)}">Approve anyway</button></div></div></div>`).join('')}</div>`:'');
  updateApprovalBadge();
}
function updateApprovalBadge(n){
  if(n==null)n=aData.events.filter(e=>stOf(e)==='pending').length;
  const t=$('approvalsTab');if(t)t.innerHTML='Approvals'+(n?` <span class="cnt">${n}</span>`:'');
}

/* ---------- admin overview ---------- */
async function loadOverview(){
  const box=$('ovBody');if(!box)return;
  let o;
  if(live){const {data,error}=await sb.rpc('admin_overview');if(error){box.innerHTML=`<p class="msg err">${esc(error.message)}</p>`;return}o=data}
  else{
    const us=Object.values(demo.users),ev=demo.events,rg=demo.regs,day=i=>{const d=new Date(Date.now()-(13-i)*864e5);return d.toISOString().slice(0,10)};
    o={users:us.length,users_7d:us.length,users_verified:us.length,events_approved:ev.filter(e=>stOf(e)==='approved').length,events_upcoming:ev.filter(e=>stOf(e)==='approved'&&!isPast(e)).length,events_pending:ev.filter(e=>stOf(e)==='pending').length,events_rejected:ev.filter(e=>stOf(e)==='rejected').length,tickets:rg.length,checkins:rg.filter(r=>r.at).length,orders:0,revenue:0,launch_list:0,emails:{},
      signups_14d:[...Array(14)].map((_,i)=>({d:day(i),n:us.filter(u=>String(u.created_at).slice(0,10)===day(i)).length})),tickets_14d:[...Array(14)].map((_,i)=>({d:day(i),n:rg.filter(r=>String(r.t).slice(0,10)===day(i)).length})),
      pending:ev.filter(e=>stOf(e)==='pending').map(e=>({...e,host:'Demo host'})),recent_users:us.slice(-8).reverse().map(u=>({name:u.user_metadata?.full_name,contact:u.email||u.phone,created_at:u.created_at,verified:true,via:u.phone?'phone':'email'}))};
  }
  if(!$('ovBody'))return;
  updateApprovalBadge(o.events_pending);
  const n=x=>Number(x||0).toLocaleString('en-IN');
  const tiles=[
    [n(o.users),'Users',`+${n(o.users_7d)} this week`,'u'],
    [n(o.users_verified),'Verified users',o.users?Math.round(o.users_verified/o.users*100)+'% of all users':'','v'],
    [n(o.events_upcoming),'Live upcoming events',`${n(o.events_approved)} approved in total`,'e'],
    [n(o.events_pending),'Awaiting approval',o.events_pending?'Needs your review':'All caught up',o.events_pending?'w':'e'],
    [n(o.tickets),'Tickets issued',`${n(o.orders)} paid orders`,'t'],
    [n(o.checkins),'Checked in',o.tickets?Math.round(o.checkins/o.tickets*100)+'% of tickets':'','c'],
    ['₹'+n(o.revenue),'Revenue (test)','Test payments only','r'],
    [n(o.launch_list),'Launch list','Asked to be notified','l']];
  const bars=(arr,label)=>{const m=Math.max(1,...arr.map(d=>d.n));const tot=arr.reduce((a,d)=>a+d.n,0);
    return `<div class="ovchart"><div class="och"><b>${label}</b><span class="muted">${tot} in 14 days</span></div><div class="ovbars">${arr.map(d=>`<div title="${esc(new Date(d.d).toLocaleDateString('en-IN',{day:'numeric',month:'short'}))}: ${d.n}"><i style="height:${Math.max(d.n?6:2,d.n/m*100)}%"></i></div>`).join('')}</div><div class="ovax"><span>${esc(new Date(arr[0].d).toLocaleDateString('en-IN',{day:'numeric',month:'short'}))}</span><span>Today</span></div></div>`};
  const em=o.emails||{},pend=(em.pending||0),sentN=(em.sent||0),failN=(em.failed||0);
  $('ovBody').innerHTML=`
  <div class="ovtiles">${tiles.map(([v,l,s,k])=>`<div class="ovt ${k==='w'?'warn':''}"><span>${l}</span><b>${v}</b><small>${esc(s)}</small></div>`).join('')}</div>
  <div class="ovgrid">${bars(o.signups_14d||[],'New sign-ups')}${bars(o.tickets_14d||[],'Tickets booked')}</div>
  <div class="ovgrid">
    <div class="ovsec"><h3>Waiting for approval <span class="cnt">${o.events_pending}</span></h3>${(o.pending||[]).slice(0,4).map(apCard).join('')||'<div class="empty">All caught up. 🎉</div>'}${o.events_pending>4?`<button class="btn ghost sm" data-goto="approvals">See all ${o.events_pending}</button>`:''}</div>
    <div class="ovsec"><h3>Newest members</h3>${(o.recent_users||[]).length?`<div class="scroll"><table class="stack"><thead><tr><th>Name</th><th>Email or mobile</th><th>Joined</th><th></th></tr></thead><tbody>${o.recent_users.map(u=>`<tr><td><b>${esc(u.name||'–')}</b></td><td>${esc(u.contact||'–')}</td><td>${esc(new Date(u.created_at).toLocaleDateString('en-IN',{day:'numeric',month:'short'}))}</td><td>${u.verified?'<span class="stp ok">Verified</span>':'<span class="stp wait">Unverified</span>'}</td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">No members yet.</div>'}
      <button class="btn ghost sm" data-goto="users" style="margin-top:10px">All users</button></div>
  </div>
  <div class="ovsec"><h3>Automatic emails</h3><p class="muted" style="margin:-4px 0 12px">Welcome emails go out when someone verifies their account. Hosts are emailed when their event is received, approved or sent back.</p>
    <div class="ovmail"><div><b>${n(sentN)}</b><span>Sent</span></div><div><b>${n(pend)}</b><span>Queued</span></div><div><b>${n(failN)}</b><span>Failed</span></div>
    <button class="btn sm" id="flushMail" type="button">Send queued emails</button></div><p class="msg" id="mailMsg"></p></div>`;
}
async function flushMail(btn){
  if(!live)return msg('mailMsg','Emails send from the hosted site.');
  btn.disabled=true;btn.textContent='Sending…';
  try{
    await sb.rpc('admin_flush_emails');
    const {data,error}=await sb.functions.invoke('send-email',{body:{}});
    if(error)throw error;
    if(data&&data.configured===false)msg('mailMsg',`Emails are queued but can't be sent yet: the email service key (RESEND_API_KEY) isn't set in Supabase. ${data.pending} waiting.`);
    else msg('mailMsg',`Sent ${data.sent} email${data.sent===1?'':'s'}${data.failed?`, ${data.failed} failed (will retry)`:''}.`,!data.failed);
    setTimeout(loadOverview,1200);
  }catch(e){msg('mailMsg',e.message)}finally{btn.disabled=false;btn.textContent='Send queued emails'}
}
