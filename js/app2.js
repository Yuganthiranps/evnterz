/* ---------- auth ---------- */
function authUI(){
  const nm=user?(user.user_metadata?.full_name||user.email||user.phone||'You'):'';
  $('loginBtn').textContent=user?nm.split(' ')[0].split('@')[0]:'Login';$('loginBtn').href=user?'#mine':'#login';
  $('dHello').textContent=user?'Hi, '+nm.split(' ')[0].split('@')[0]:'Welcome to Evnterz';
  $('dLogin').classList.toggle('hide',!!user);$('dSignup').classList.toggle('hide',!!user);$('logoutBtn').classList.toggle('hide',!user);$('pwBtn').classList.toggle('hide',!user);
  const dash=user&&(isAdmin||events.some(e=>e.host_id===user.id));
  $('adminBtn').classList.toggle('hide',!dash);$('dAdmin').classList.toggle('hide',!dash);
  $('adminBtn').textContent=$('dAdmin').textContent=isAdmin?'Admin panel':'Host dashboard';
}
function msg(id,t,ok){const m=$(id);if(!m)return;m.textContent=t;m.className='msg '+(ok?'ok':'err')}
function after(){let a='mine';try{a=sessionStorage.getItem('after')||'mine';sessionStorage.removeItem('after')}catch(e){}location.hash=a}
/* social sign-in: shows only the providers switched on in Supabase */
const PROVIDERS=[['google','Google','#4f46e5'],['github','GitHub','#24292f'],['azure','Microsoft','#2563eb'],['discord','Discord','#5865f2'],['apple','Apple','#111'],['linkedin_oidc','LinkedIn','#0a66c2']];
let enabledProviders=null;
async function loadProviders(){
  if(enabledProviders)return enabledProviders;
  try{const r=await fetch(SUPABASE_URL+'/auth/v1/settings',{headers:{apikey:SUPABASE_KEY}});const j=await r.json();enabledProviders=PROVIDERS.filter(([k])=>j.external?.[k])}
  catch(e){enabledProviders=[]}
  return enabledProviders;
}
async function drawProviders(){
  const boxes=['oauthBtns','oauthBtns2'].map(id=>$(id)).filter(Boolean);if(!boxes.length)return;
  let list=live?await loadProviders():PROVIDERS.slice(0,2);
  if(window.FIREBASE_CONFIG)list=[['firebase-google','Google','#4f46e5'],...list.filter(p=>p[0]!=='google')];
  const GLOGO='<svg class="glogo" viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
  const h=list.length?list.map(([k,n,c])=>/google/.test(k)?`<button class="btn gbtn" type="button" data-oauth="${k}">${GLOGO}<span>Continue with Google</span></button>`:`<button class="btn ghost" type="button" data-oauth="${k}"><span class="dot" style="background:${c}">${n[0]}</span>Continue with ${esc(n)}</button>`).join(''):'<p class="muted">Social sign-in is coming soon. Use email for now.</p>';
  boxes.forEach(b=>{b.innerHTML=h;b.closest('.box').querySelectorAll('.or').forEach(o=>o.classList.toggle('hide',!list.length));b.classList.toggle('hide',!list.length)});
}
const oauthClick=async e=>{
  const b=e.target.closest('[data-oauth]');if(!b)return;
  if(!live)return msg('authMsg','Social sign-in works on the hosted site once the provider is switched on in Supabase.');
  if(b.dataset.oauth==='firebase-google'||(b.dataset.oauth==='google'&&window.FIREBASE_CONFIG))return firebaseGoogle(b);
  b.disabled=true;
  const {error}=await sb.auth.signInWithOAuth({provider:b.dataset.oauth,options:{redirectTo:location.origin+location.pathname}});
  if(error){b.disabled=false;msg('authMsg',/not enabled/i.test(error.message)?'That sign-in option isn\'t available yet. Please use email.':error.message)}
};
$('oauthBtns').addEventListener('click',oauthClick);$('oauthBtns2').addEventListener('click',oauthClick);
$('logoutBtn').onclick=async()=>{if(live)await sb.auth.signOut();user=null;authUI();closeDrawer();await load();location.hash='discover'};

/* ---------- host ---------- */
const REP={tickets:[['name','Name e.g. Early bird'],['price','Price ₹','number'],['qty','Quantity (blank = no limit)','number'],['sales_end','Sale ends (optional)','datetime-local']],
  agenda:[['time','Time e.g. 10:00'],['title','Session title'],['speaker','Speaker (optional)']],
  speakers:[['name','Name'],['role','Role e.g. Founder'],['org','Organisation']],
  sponsors:[['name','Sponsor name'],['tier','Tier e.g. Gold'],['url','Website https://…']],
  faqs:[['q','Question'],['a','Answer']]};
function addRow(kind,val={}){
  const box=document.querySelector(`.rep[data-kind="${kind}"] .rows`),f=REP[kind],r=document.createElement('div');
  r.className='r';r.style.setProperty('--c',f.length);
  r.innerHTML=f.map(([k,ph,ty])=>`<input data-k="${k}" ${ty?`type="${ty}" ${ty==='number'?'min="0"':''} title="${esc(ph)}" aria-label="${esc(ph)}"`:''} placeholder="${esc(ph)}" maxlength="${k==='a'?600:160}">`).join('')+'<button type="button" class="x" aria-label="Remove">×</button>';
  f.forEach(([k])=>{r.querySelector(`[data-k="${k}"]`).value=val[k]||''});box.appendChild(r);
}
function readRows(kind){return [...document.querySelectorAll(`.rep[data-kind="${kind}"] .r`)].map(r=>Object.fromEntries([...r.querySelectorAll('[data-k]')].map(i=>[i.dataset.k,i.value.trim()]))).filter(o=>Object.values(o).some(Boolean))}
document.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>addRow(b.dataset.add));
$('hostForm').addEventListener('click',e=>{if(e.target.classList.contains('x'))e.target.closest('.r').remove()});
$('hMode').onchange=()=>$('hOnlineRow').classList.toggle('hide',$('hMode').value==='offline');
const toIso=v=>v?new Date(v).toISOString():null;
function localNow(){const d=new Date(Date.now()+5*6e4);d.setMinutes(d.getMinutes()-d.getTimezoneOffset());return d.toISOString().slice(0,16)}
function hostRow(){return{title:$('hTitle').value.trim(),category:$('hCat').value,city:$('hCity').value.trim(),venue:$('hVenue').value.trim()||null,
  starts_at:toIso($('hDate').value)||new Date().toISOString(),ends_at:toIso($('hEnd').value),timezone:$('hTz').value,mode:$('hMode').value,
  registration_deadline:toIso($('hDeadline').value),price_inr:Math.max(0,parseInt($('hPrice').value||'0',10)),
  capacity:$('hCap').value?parseInt($('hCap').value,10):null,cover_url:$('hCover').value.trim()||null,description:$('hDesc').value.trim()||null,
  tags:[...new Set($('hTags').value.split(',').map(t=>t.trim().replace(/^#/,'').toLowerCase()).filter(Boolean))].slice(0,8),
  eligibility:$('hElig').value.trim()||null,organiser_name:$('hOrg').value.trim()||null,organiser_about:$('hOrgAbout').value.trim()||null,
  tickets:readRows('tickets').filter(t=>t.name).map((t,i)=>({name:t.name.slice(0,60),price_inr:Math.max(0,parseInt(t.price||'0',10)||0),quantity:t.qty?Math.max(1,parseInt(t.qty,10)):null,sales_end:t.sales_end?new Date(t.sales_end).toISOString():null,sort:i,
    kind:/vip/i.test(t.name)?'vip':/early/i.test(t.name)?'early_bird':/group|team/i.test(t.name)?'group':/student/i.test(t.name)?'student':'general'})),
  agenda:readRows('agenda'),speakers:readRows('speakers'),sponsors:readRows('sponsors'),faqs:readRows('faqs')}}
function validateRow(r){
  if(new Date(r.starts_at)<Date.now())return 'The start date is in the past. Pick a future date and time.';
  if(r.ends_at&&new Date(r.ends_at)<=new Date(r.starts_at))return 'The end time must be after the start time.';
  if(r.registration_deadline&&new Date(r.registration_deadline)>new Date(r.starts_at))return 'Registration must close before the event starts.';
  if(r.mode!=='offline'&&$('hOnline').value&&!/^https:\/\//.test($('hOnline').value.trim()))return 'The online meeting link must start with https://';
  if(r.sponsors.some(s=>s.url&&!/^https:\/\//.test(s.url)))return 'Sponsor websites must start with https://';
  if(r.tickets.some(t=>t.sales_end&&new Date(t.sales_end)>new Date(r.starts_at)))return 'Ticket sales must end before the event starts.';
  return null;
}
function preview(){$('hDate').min=$('hDeadline').min=localNow();const r=hostRow();$('prev').innerHTML=card({...r,id:'preview',title:r.title||'Your event title',city:r.city||city||'Your city'})}
$('hostForm').oninput=preview;
let editingId=null;
const toLocalInput=iso=>{if(!iso)return '';const d=new Date(iso);d.setMinutes(d.getMinutes()-d.getTimezoneOffset());return d.toISOString().slice(0,16)};
function hostButtons(){$('hSubmit').textContent=editingId?'Save changes':isAdmin?'Publish event':'Submit for review';$('hHead').textContent=editingId?'Edit event':'Create an event';$('hEditNote').classList.toggle('hide',!editingId);$('hCancelEdit').classList.toggle('hide',!editingId)}
function stopEditing(){editingId=null;$('hostForm').reset();document.querySelectorAll('.rep .rows').forEach(r=>r.innerHTML='');$('hOnlineRow').classList.add('hide');hostButtons();preview()}
$('hCancelEdit').onclick=()=>{stopEditing();location.hash='mine'};
async function editEvent(id){
  const e=findEvent(id)||(live?(await sb.from('events').select('*').eq('id',id).maybeSingle()).data:null);
  if(!e)return toast('That event could not be found.');
  stopEditing();editingId=e.id;
  const set=(k,v)=>{$(k).value=v??''};
  set('hTitle',e.title);set('hCat',e.category);set('hCity',e.city);set('hVenue',e.venue);set('hDate',toLocalInput(e.starts_at));set('hEnd',toLocalInput(e.ends_at));
  if(e.timezone)set('hTz',e.timezone);set('hMode',e.mode||'offline');set('hDeadline',toLocalInput(e.registration_deadline));set('hPrice',e.price_inr||0);set('hCap',e.capacity);
  set('hCover',e.cover_url);set('hDesc',e.description);set('hTags',(e.tags||[]).join(', '));set('hElig',e.eligibility);set('hOrg',e.organiser_name);set('hOrgAbout',e.organiser_about);
  for(const k of ['agenda','speakers','sponsors','faqs'])(Array.isArray(e[k])?e[k]:[]).forEach(v=>addRow(k,v));
  $('hOnlineRow').classList.toggle('hide',(e.mode||'offline')==='offline');
  if(live&&e.mode!=='offline'){const {data}=await sb.from('event_private').select('online_url').eq('event_id',e.id).maybeSingle();set('hOnline',data?.online_url)}
  hostButtons();preview();location.hash='host';
}
$('hostForm').onsubmit=async ev=>{
  ev.preventDefault();if(!user){location.hash='login';return}
  const row=hostRow(),bad=validateRow(row);if(bad)return msg('hostMsg',bad);
  const tickets=row.tickets;delete row.tickets;
  if(editingId){
    const btn=$('hSubmit');btn.disabled=true;msg('hostMsg','Saving…',true);
    const was=findEvent(editingId);
    try{
      if(live){
        const {data,error}=await sb.from('events').update(row).eq('id',editingId).select('status').single();if(error)throw error;
        const url=$('hOnline').value.trim();
        if(row.mode!=='offline'&&url){const {error:pe}=await sb.from('event_private').upsert({event_id:editingId,online_url:url});if(pe)throw new Error('Saved, but the online link could not be saved: '+pe.message)}
        if(was)was.status=data.status;
      }else{const d=demo.events.find(x=>x.id===editingId);Object.assign(d,row);if(d.status==='rejected'&&!isAdmin)d.status='pending'}
    }catch(e){btn.disabled=false;return msg('hostMsg',e.message||String(e))}
    btn.disabled=false;const id=editingId;const st=(findEvent(id)||{}).status;
    msg('hostMsg',st==='pending'&&was?.status==='rejected'?'Saved and sent back for review.':'Changes saved.',true);
    stopEditing();await load();setTimeout(()=>openEvent(id),600);return;
  }
  if(tickets.length)row.price_inr=Math.min(...tickets.map(t=>t.price_inr));
  const btn=ev.target.querySelector('button.btn:not(.sm)');btn.disabled=true;msg('hostMsg','Publishing…',true);
  let id;
  try{
    if(live){
      const {data,error}=await sb.from('events').insert({...row,host_id:user.id}).select('id').single();if(error)throw error;id=data.id;
      if(tickets.length){
        const {data:def}=await sb.from('ticket_types').select('id').eq('event_id',id).limit(1).maybeSingle();
        const [first,...rest]=tickets;
        const u=def?await sb.from('ticket_types').update(first).eq('id',def.id):await sb.from('ticket_types').insert({...first,event_id:id});
        if(u.error)throw new Error('Event saved, but ticket types could not be saved: '+u.error.message);
        if(rest.length){const {error:te}=await sb.from('ticket_types').insert(rest.map(t=>({...t,event_id:id})));if(te)throw new Error('Event saved, but some ticket types could not be saved: '+te.message)}
      }
      const url=$('hOnline').value.trim();
      if(url&&row.mode!=='offline'){const {error:pe}=await sb.from('event_private').insert({event_id:id,online_url:url});if(pe)throw new Error('Event saved, but the online link could not be saved: '+pe.message)}
    }else{id='d'+Date.now();demo.events.push({...row,id,host_id:user.id,status:isAdmin?'approved':'pending',created_at:new Date().toISOString()});demo.ticketTypes=[...(demo.ticketTypes||[]),...tickets.map((t,i)=>({...t,id:id+'-t'+i,event_id:id}))]}
  }catch(e){btn.disabled=false;return msg('hostMsg',e.message||String(e))}
  btn.disabled=false;ev.target.reset();document.querySelectorAll('.rep .rows').forEach(r=>r.innerHTML='');$('hOnlineRow').classList.add('hide');preview();msg('hostMsg',isAdmin?'Published! Opening your event page…':'Submitted for review! Our team checks every event before it goes live, usually within 24 hours. We\'ll email you when it\'s approved.',true);if(!isAdmin)toast('Thanks! Your event is in review.');await load();setTimeout(()=>openEvent(id),700);
};

/* Google sign-in through Firebase, handed to Supabase so bookings, passes and admin keep working */
const FB_VER='10.12.2';
function loadScript(src){return new Promise((ok,no)=>{if(document.querySelector(`script[src="${src}"]`))return ok();const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>no(new Error('Could not load '+src));document.head.appendChild(s)})}
async function firebaseGoogle(btn){
  const box=btn.closest('#oauthBtns2')?'suMsg':'authMsg';
  btn.disabled=true;msg(box,'Opening Google…',true);
  try{
    await loadScript(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-app-compat.js`);
    await loadScript(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-auth-compat.js`);
    if(!firebase.apps.length)firebase.initializeApp(window.FIREBASE_CONFIG);
    const provider=new firebase.auth.GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});
    const res=await firebase.auth().signInWithPopup(provider);
    const idToken=res.credential&&res.credential.idToken;
    if(!idToken)throw new Error('Google did not return a sign-in token. Please try again.');
    const ct=await captchaToken();
    const {data,error}=await sb.auth.signInWithIdToken({provider:'google',token:idToken,options:ct?{captchaToken:ct}:undefined});
    if(error){
      if(/provider.*(not enabled|disabled)|unacceptable audience|audience/i.test(error.message))throw new Error('Google sign-in is set up in Firebase but not yet allowed in Supabase. The site owner needs to add the Firebase web client ID in Supabase.');
      if(/nonce/i.test(error.message))throw new Error('Supabase rejected the Google token (nonce check). The site owner should turn on "Skip nonce checks" for Google in Supabase.');
      throw error;
    }
    user=data.user;await firebase.auth().signOut().catch(()=>{});
    const fresh=user&&Date.now()-new Date(user.created_at).getTime()<120000;
    authUI();await load();
    if(fresh&&typeof showWelcome==='function')showWelcome(user.user_metadata?.full_name||user.user_metadata?.name);else after();
  }catch(e){
    const m=e.code==='auth/popup-closed-by-user'?'Google sign-in was closed before finishing.':e.code==='auth/unauthorized-domain'?'This site isn\'t on the Firebase authorized domains list yet.':e.code==='auth/popup-blocked'?'Your browser blocked the Google pop-up. Allow pop-ups for this site and try again.':(e.message||String(e));
    msg(box,m);
  }finally{btn.disabled=false}
}

/* ---------- password reset and change ---------- */
function openPw(recovery){$('pwTitle').textContent=recovery?'Choose a new password':'Change password';$('pwForm').reset();msg('pwMsg','');$('pwModal').classList.remove('hide');setTimeout(()=>$('pw1').focus(),50)}
function closePw(){$('pwModal').classList.add('hide')}
$('pwX').onclick=closePw;$('pwModal').onclick=e=>{if(e.target.id==='pwModal')closePw()};
$('pwBtn').onclick=()=>{closeDrawer();openPw(false)};
$('forgotBtn').onclick=async()=>{
  const email=$('aEmail').value.trim();
  if(!email)return msg('authMsg','Type your email above, then click "Forgot password?" again.');
  if(!live)return msg('authMsg','Password reset works on the hosted site.');
  const ct=await captchaToken();
  const {error}=await sb.auth.resetPasswordForEmail(email,{redirectTo:location.origin+location.pathname,captchaToken:ct});
  error?msg('authMsg',error.message):msg('authMsg','If an account exists for that email, a reset link is on its way. Open it on this device.',true);
};
$('pwForm').onsubmit=async ev=>{
  ev.preventDefault();const a=$('pw1').value,b=$('pw2').value;
  if(a.length<8||!/[a-z]/i.test(a)||!/\d/.test(a))return msg('pwMsg','Use at least 8 characters with a letter and a number.');
  if(a!==b)return msg('pwMsg','The two passwords do not match.');
  if(!live||!user)return msg('pwMsg','Log in on the hosted site first.');
  const btn=ev.target.querySelector('button');btn.disabled=true;
  const {error}=await sb.auth.updateUser({password:a});btn.disabled=false;
  if(error)return msg('pwMsg',error.message);
  ev.target.reset();msg('pwMsg','Password saved. Use it next time you log in.',true);setTimeout(closePw,1500);
};
