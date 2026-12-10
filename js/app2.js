/* ---------- auth ---------- */
function authUI(){
  const nm=user?(user.user_metadata?.full_name||user.email):'';
  $('loginBtn').textContent=user?nm.split(' ')[0].split('@')[0]:'Login';$('loginBtn').href=user?'#mine':'#login';
  $('dHello').textContent=user?'Hi, '+nm.split(' ')[0].split('@')[0]:'Welcome to Evnterz';
  $('dLogin').classList.toggle('hide',!!user);$('logoutBtn').classList.toggle('hide',!user);$('pwBtn').classList.toggle('hide',!user);
  const dash=user&&(isAdmin||events.some(e=>e.host_id===user.id));
  $('adminBtn').classList.toggle('hide',!dash);$('dAdmin').classList.toggle('hide',!dash);
  $('adminBtn').textContent=$('dAdmin').textContent=isAdmin?'Admin panel':'Host dashboard';
}
let mode='in';
function setMode(m){mode=m;$('tabIn').classList.toggle('on',m==='in');$('tabUp').classList.toggle('on',m==='up');$('nameRow').classList.toggle('hide',m==='in');$('authBtn').textContent=m==='in'?'Log in':'Create account';$('aPass').autocomplete=m==='in'?'current-password':'new-password';msg('authMsg','')}
function msg(id,t,ok){const m=$(id);m.textContent=t;m.className='msg '+(ok?'ok':'err')}
function after(){let a='mine';try{a=sessionStorage.getItem('after')||'mine';sessionStorage.removeItem('after')}catch(e){}location.hash=a}
/* email verification: resend the sign-up link with a 60 s cooldown */
let resendTo='',resendT=0;
function showResend(email){resendTo=email;const b=$('resendBtn');b.classList.remove('hide');cool()}
function cool(){const b=$('resendBtn'),left=Math.ceil((resendT-Date.now())/1000);if(left>0){b.disabled=true;b.textContent='Resend verification email in '+left+'s';setTimeout(cool,1000)}else{b.disabled=false;b.textContent='Resend verification email'}}
$('resendBtn').onclick=async()=>{
  const email=resendTo||$('aEmail').value.trim();if(!email)return msg('authMsg','Enter your email first.');
  resendT=Date.now()+60000;cool();
  if(!live)return msg('authMsg','Demo mode: no email is sent here.',true);
  const {error}=await sb.auth.resend({type:'signup',email,options:{emailRedirectTo:location.origin+'/'}});
  msg('authMsg',error?(/rate|seconds/i.test(error.message)?'Please wait a minute before asking for another email.':error.message):'Sent again. Check '+email+' (and your Spam folder).',!error);
};
$('tabIn').onclick=()=>setMode('in');$('tabUp').onclick=()=>setMode('up');
$('authForm').onsubmit=async ev=>{
  ev.preventDefault();const email=$('aEmail').value.trim(),pw=$('aPass').value,name=$('aName').value.trim();
  if(live){
    const r=mode==='in'?await sb.auth.signInWithPassword({email,password:pw}):await sb.auth.signUp({email,password:pw,options:{data:{full_name:name},emailRedirectTo:location.origin+location.pathname}});
    if(r.error){
      if(/not confirmed/i.test(r.error.message)){msg('authMsg','Please verify your email first. Open the link we sent to '+email+'.');return showResend(email)}
      return msg('authMsg',r.error.message);
    }
    if(mode==='up'&&r.data.user&&Array.isArray(r.data.user.identities)&&!r.data.user.identities.length){setMode('in');return msg('authMsg','An account with this email already exists. Log in instead, or use "Forgot password?".')}
    if(mode==='up'&&!r.data.session){msg('authMsg','Almost there! We sent a verification link to '+email+' from no-reply@intecalic.in. Open it to activate your account, then log in. Check Spam or Promotions if you do not see it.',true);return showResend(email)}
    user=r.data.user;
  }else{
    const u=demo.users[email];
    if(mode==='up'){if(u)return msg('authMsg','An account with this email already exists.');demo.users[email]={id:'u'+Date.now(),email,pw,admin:!Object.keys(demo.users).length,created_at:new Date().toISOString(),user_metadata:{full_name:name||email.split('@')[0]}};if(demo.users[email].admin)toast('Demo: the first account is an admin, so you can try the admin panel.')}
    else if(!u||u.pw!==pw)return msg('authMsg','Wrong email or password. In demo mode, sign up first.');
    user=demo.users[email];
  }
  authUI();await load();after();
};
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
  const box=$('oauthBtns');if(!box)return;
  let list=live?await loadProviders():PROVIDERS.slice(0,2);
  if(window.FIREBASE_CONFIG)list=[['firebase-google','Google','#4f46e5'],...list.filter(p=>p[0]!=='google')];
  box.innerHTML=list.length?list.map(([k,n,c])=>`<button class="btn ghost" type="button" data-oauth="${k}"><span class="dot" style="background:${c}">${n[0]}</span>Continue with ${esc(n)}</button>`).join(''):'<p class="muted">Social sign-in is coming soon. Use email for now.</p>';
}
$('oauthBtns').addEventListener('click',async e=>{
  const b=e.target.closest('[data-oauth]');if(!b)return;
  if(!live)return msg('authMsg','Social sign-in works on the hosted site once the provider is switched on in Supabase.');
  if(b.dataset.oauth==='firebase-google')return firebaseGoogle(b);
  b.disabled=true;
  const {error}=await sb.auth.signInWithOAuth({provider:b.dataset.oauth,options:{redirectTo:location.origin+location.pathname}});
  if(error){b.disabled=false;msg('authMsg',/not enabled/i.test(error.message)?'That sign-in option isn\'t available yet. Please use email.':error.message)}
});
$('magicBtn').onclick=async()=>{
  const email=$('aEmail').value.trim();if(!email)return msg('authMsg','Enter your email first.');
  if(!live)return msg('authMsg','Magic links work on the hosted site.');
  const {error}=await sb.auth.signInWithOtp({email,options:{emailRedirectTo:location.origin+location.pathname}});
  error?msg('authMsg',error.message):msg('authMsg','Magic link sent. Check your inbox.',true);
};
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
$('hostForm').onsubmit=async ev=>{
  ev.preventDefault();if(!user){location.hash='login';return}
  const row=hostRow(),bad=validateRow(row);if(bad)return msg('hostMsg',bad);
  const tickets=row.tickets;delete row.tickets;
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
    }else{id='d'+Date.now();demo.events.push({...row,id,host_id:user.id});demo.ticketTypes=[...(demo.ticketTypes||[]),...tickets.map((t,i)=>({...t,id:id+'-t'+i,event_id:id}))]}
  }catch(e){btn.disabled=false;return msg('hostMsg',e.message||String(e))}
  btn.disabled=false;ev.target.reset();document.querySelectorAll('.rep .rows').forEach(r=>r.innerHTML='');$('hOnlineRow').classList.add('hide');preview();msg('hostMsg','Published! Opening your event page…',true);await load();setTimeout(()=>openEvent(id),700);
};

/* Google sign-in through Firebase, handed to Supabase so bookings, passes and admin keep working */
const FB_VER='10.12.2';
function loadScript(src){return new Promise((ok,no)=>{if(document.querySelector(`script[src="${src}"]`))return ok();const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>no(new Error('Could not load '+src));document.head.appendChild(s)})}
async function firebaseGoogle(btn){
  btn.disabled=true;msg('authMsg','Opening Google…',true);
  try{
    await loadScript(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-app-compat.js`);
    await loadScript(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-auth-compat.js`);
    if(!firebase.apps.length)firebase.initializeApp(window.FIREBASE_CONFIG);
    const provider=new firebase.auth.GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});
    const res=await firebase.auth().signInWithPopup(provider);
    const idToken=res.credential&&res.credential.idToken;
    if(!idToken)throw new Error('Google did not return a sign-in token. Please try again.');
    const {data,error}=await sb.auth.signInWithIdToken({provider:'google',token:idToken});
    if(error){
      if(/provider.*(not enabled|disabled)|unacceptable audience|audience/i.test(error.message))throw new Error('Google sign-in is set up in Firebase but not yet allowed in Supabase. The site owner needs to add the Firebase web client ID in Supabase.');
      if(/nonce/i.test(error.message))throw new Error('Supabase rejected the Google token (nonce check). The site owner should turn on "Skip nonce checks" for Google in Supabase.');
      throw error;
    }
    user=data.user;await firebase.auth().signOut().catch(()=>{});
    authUI();await load();after();
  }catch(e){
    const m=e.code==='auth/popup-closed-by-user'?'Google sign-in was closed before finishing.':e.code==='auth/unauthorized-domain'?'This site isn\'t on the Firebase authorized domains list yet.':e.code==='auth/popup-blocked'?'Your browser blocked the Google pop-up. Allow pop-ups for this site and try again.':(e.message||String(e));
    msg('authMsg',m);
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
  const {error}=await sb.auth.resetPasswordForEmail(email,{redirectTo:location.origin+location.pathname});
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
