/* ---------- auth ---------- */
function authUI(){
  const nm=user?(user.user_metadata?.full_name||user.email):'';
  $('loginBtn').textContent=user?nm.split(' ')[0].split('@')[0]:'Login';$('loginBtn').href=user?'#mine':'#login';
  $('dHello').textContent=user?'Hi, '+nm.split(' ')[0].split('@')[0]:'Welcome to Evnterz';
  $('dLogin').classList.toggle('hide',!!user);$('logoutBtn').classList.toggle('hide',!user);
  const dash=user&&(isAdmin||events.some(e=>e.host_id===user.id));
  $('adminBtn').classList.toggle('hide',!dash);$('dAdmin').classList.toggle('hide',!dash);
  $('adminBtn').textContent=$('dAdmin').textContent=isAdmin?'Admin panel':'Host dashboard';
}
let mode='in';
function setMode(m){mode=m;$('tabIn').classList.toggle('on',m==='in');$('tabUp').classList.toggle('on',m==='up');$('nameRow').classList.toggle('hide',m==='in');$('authBtn').textContent=m==='in'?'Log in':'Create account';$('aPass').autocomplete=m==='in'?'current-password':'new-password';msg('authMsg','')}
function msg(id,t,ok){const m=$(id);m.textContent=t;m.className='msg '+(ok?'ok':'err')}
function after(){let a='mine';try{a=sessionStorage.getItem('after')||'mine';sessionStorage.removeItem('after')}catch(e){}location.hash=a}
$('tabIn').onclick=()=>setMode('in');$('tabUp').onclick=()=>setMode('up');
$('authForm').onsubmit=async ev=>{
  ev.preventDefault();const email=$('aEmail').value.trim(),pw=$('aPass').value,name=$('aName').value.trim();
  if(live){
    const r=mode==='in'?await sb.auth.signInWithPassword({email,password:pw}):await sb.auth.signUp({email,password:pw,options:{data:{full_name:name},emailRedirectTo:location.origin+location.pathname}});
    if(r.error)return msg('authMsg',r.error.message);
    if(mode==='up'&&!r.data.session)return msg('authMsg','Check your inbox to confirm your email, then log in.',true);
    user=r.data.user;
  }else{
    const u=demo.users[email];
    if(mode==='up'){if(u)return msg('authMsg','An account with this email already exists.');demo.users[email]={id:'u'+Date.now(),email,pw,admin:!Object.keys(demo.users).length,created_at:new Date().toISOString(),user_metadata:{full_name:name||email.split('@')[0]}};if(demo.users[email].admin)toast('Demo: the first account is an admin, so you can try the admin panel.')}
    else if(!u||u.pw!==pw)return msg('authMsg','Wrong email or password. In demo mode, sign up first.');
    user=demo.users[email];
  }
  authUI();await load();after();
};
$('googleBtn').onclick=async()=>{
  if(!live)return msg('authMsg','Google sign-in works on the hosted site once Google is enabled in Supabase.');
  const {error}=await sb.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+location.pathname}});if(error)msg('authMsg',error.message);
};
$('magicBtn').onclick=async()=>{
  const email=$('aEmail').value.trim();if(!email)return msg('authMsg','Enter your email first.');
  if(!live)return msg('authMsg','Magic links work on the hosted site.');
  const {error}=await sb.auth.signInWithOtp({email,options:{emailRedirectTo:location.origin+location.pathname}});
  error?msg('authMsg',error.message):msg('authMsg','Magic link sent. Check your inbox.',true);
};
$('logoutBtn').onclick=async()=>{if(live)await sb.auth.signOut();user=null;authUI();closeDrawer();await load();location.hash='discover'};

/* ---------- host ---------- */
function hostRow(){return{title:$('hTitle').value.trim(),category:$('hCat').value,city:$('hCity').value.trim(),venue:$('hVenue').value.trim()||null,
  starts_at:$('hDate').value?new Date($('hDate').value).toISOString():new Date().toISOString(),price_inr:Math.max(0,parseInt($('hPrice').value||'0',10)),
  capacity:$('hCap').value?parseInt($('hCap').value,10):null,cover_url:$('hCover').value.trim()||null,description:$('hDesc').value.trim()||null}}
function preview(){const r=hostRow();$('prev').innerHTML=card({...r,id:'preview',title:r.title||'Your event title',city:r.city||city||'Your city'})}
$('hostForm').oninput=preview;
$('hostForm').onsubmit=async ev=>{
  ev.preventDefault();if(!user){location.hash='login';return}
  const row=hostRow();let id;
  if(live){const {data,error}=await sb.from('events').insert({...row,host_id:user.id}).select('id').single();if(error)return msg('hostMsg',error.message);id=data.id}
  else{id='d'+Date.now();demo.events.push({...row,id,host_id:user.id})}
  ev.target.reset();preview();msg('hostMsg','Published! Opening your event page…',true);await load();setTimeout(()=>openEvent(id),700);
};
