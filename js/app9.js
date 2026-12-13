/* ---------- login and sign-up with one-time codes (email or mobile) ---------- */
let authSettings=null;
async function getAuthSettings(){
  if(authSettings)return authSettings;
  if(!live)return authSettings={phone:true,demo:true};
  try{const r=await fetch(SUPABASE_URL+'/auth/v1/settings',{headers:{apikey:SUPABASE_KEY}});const j=await r.json();authSettings={phone:!!j.external?.phone,email:j.external?.email!==false}}
  catch(e){authSettings={phone:false,email:true}}
  return authSettings;
}
const OTP={li:{via:'email',to:'',t:0},su:{via:'email',to:'',t:0,name:''}};
const MSG={li:'authMsg',su:'suMsg'};
function otpVia(px,via){
  OTP[px].via=via;
  $(px+'TabE').classList.toggle('on',via==='email');$(px+'TabP').classList.toggle('on',via==='phone');
  $(px+'EmailRow').classList.toggle('hide',via!=='email');$(px+'PhoneRow').classList.toggle('hide',via!=='phone');
  if(px==='li'){$('liPwToggle').classList.toggle('hide',via!=='email');if(via!=='email')$('liPwBox').classList.add('hide')}
  msg(MSG[px],'');
  if(via==='phone')getAuthSettings().then(s=>{if(!s.phone)msg(MSG[px],'Mobile number login is coming soon. Please use your email for now.')});
}
function normPhone(px){
  const cc=$(px+'Cc').value,raw=$(px+'Phone').value.replace(/[^\d]/g,'').replace(/^0+/,'');
  if(cc==='+91'&&!/^[6-9]\d{9}$/.test(raw))return null;
  if(raw.length<6||raw.length>13)return null;
  return cc+raw;
}
const validEmail=e=>/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(e);
function otpCooldown(px){
  const b=$(px+'Resend'),left=Math.ceil((OTP[px].t-Date.now())/1000);
  if(left>0){b.disabled=true;b.textContent='Resend in '+left+'s';setTimeout(()=>otpCooldown(px),1000)}else{b.disabled=false;b.textContent='Resend code'}
}
function showCode(px){
  const o=OTP[px];
  $(px+'Step1').classList.add('hide');$(px+'Step2').classList.remove('hide');
  $(px+'To').innerHTML=o.via==='email'
    ?`We sent a 6-digit code to <b>${esc(o.to)}</b>. It may take a minute. Check Spam or Promotions too.${live?'':' <br><b>Demo mode:</b> use code 123456.'}`
    :`We sent a 6-digit code by SMS to <b>${esc(o.to)}</b>.${live?'':' <br><b>Demo mode:</b> use code 123456.'}`;
  $(px+'Code').value='';setTimeout(()=>$(px+'Code').focus(),50);
  o.t=Date.now()+60000;otpCooldown(px);
}
function backToStep1(px){$(px+'Step2').classList.add('hide');$(px+'Step1').classList.remove('hide');msg(MSG[px],'')}
function friendly(err,px){
  const m=err.message||String(err);
  if(/signups not allowed|user not found|otp.*disabled for this user/i.test(m))return px==='li'?'We couldn\'t find an account with that. Create one on the sign-up page.':m;
  if(/captcha/i.test(m))return 'The security check didn\'t go through. Please refresh the page and try again.';
  if(/email rate limit|over_email_send_rate_limit/i.test(m))return 'Lots of people are signing up right now, so codes are paused for a moment. Please try again in a few minutes, or continue with Google.';
  if(/rate|seconds|too many/i.test(m))return 'Please wait a minute before asking for another code.';
  if(/expired|invalid.*(otp|token)|token has expired/i.test(m))return 'That code is wrong or has expired. Check it, or ask for a new one.';
  if(/phone.*(provider|disabled|not enabled)|unsupported phone provider|sms/i.test(m))return 'Mobile number login is coming soon. Please use your email for now.';
  if(/error sending|smtp|email.*(send|deliver)/i.test(m))return 'We couldn\'t send the email just now. Please try again in a few minutes.';
  return m;
}
/* email codes are sent and checked by Evnterz's own auth-code function (Resend, no-reply@intecalic.in) */
async function codeApi(action,body){
  const r=await fetch(SUPABASE_URL+'/functions/v1/auth-code?action='+action,{method:'POST',headers:{apikey:SUPABASE_KEY,'Content-Type':'application/json'},body:JSON.stringify(body)});
  let j={};try{j=await r.json()}catch(e){}
  if(!r.ok||j.error)throw new Error(j.error||'Something went wrong. Please try again.');
  return j;
}
async function sendCode(px){
  const o=OTP[px],btn=$(px+(px==='li'?'Send':'Send'));
  let to;
  if(o.via==='email'){to=$(px==='li'?'aEmail':'suEmail').value.trim().toLowerCase();if(!validEmail(to))return msg(MSG[px],'Please enter a valid email address.')}
  else{to=normPhone(px);if(!to)return msg(MSG[px],'Please enter a valid mobile number.');const s=await getAuthSettings();if(!s.phone)return msg(MSG[px],'Mobile number login is coming soon. Please use your email for now.')}
  if(px==='su'){
    o.name=$('suName').value.trim();
    if(o.name.length<2)return msg('suMsg','Please tell us your name.');
    if(!$('suTerms').checked)return msg('suMsg','Please agree to the Terms and Privacy policy to continue.');
  }
  o.to=to;btn.disabled=true;const label=btn.textContent;btn.textContent='Sending…';
  try{
    if(live){
      const ct=await captchaToken();
      if(o.via==='email'){
        const j=await codeApi('send',{email:to,purpose:px==='su'?'signup':'login',name:px==='su'?o.name:undefined,captcha:ct});
        if(px==='su'&&j.existing)toast('You already have an account with this email. The code will log you in.');
      }else{
        const opts={shouldCreateUser:px==='su'};
        if(px==='su')opts.data={full_name:o.name};
        if(ct)opts.captchaToken=ct;
        const {error}=await sb.auth.signInWithOtp({phone:to,options:opts});
        if(error)throw error;
      }
    }else if(px==='li'&&o.via==='email'&&!demo.users[to])throw new Error('Signups not allowed for otp');
    msg(MSG[px],'');showCode(px);
  }catch(e){msg(MSG[px],friendly(e,px))}
  finally{btn.disabled=false;btn.textContent=label}
}
async function verifyCode(px){
  const o=OTP[px],code=$(px+'Code').value.replace(/\D/g,'');
  if(code.length!==6)return msg(MSG[px],'Enter the 6-digit code.');
  const btn=$(px+'Verify');btn.disabled=true;btn.textContent='Verifying…';
  try{
    if(live){
      let data,error;
      if(o.via==='email'){
        const j=await codeApi('verify',{email:o.to,code,name:px==='su'?o.name:undefined});
        o.isNew=!!j.new_user;
        ({data,error}=await sb.auth.verifyOtp({token_hash:j.token_hash,type:'email'}));
      }else({data,error}=await sb.auth.verifyOtp({phone:o.to,token:code,type:'sms'}));
      if(error)throw error;
      user=data.user||data.session?.user||user;
      if(px==='su'&&o.name&&!user?.user_metadata?.full_name){await sb.auth.updateUser({data:{full_name:o.name}}).catch(()=>{})}
    }else{
      if(code!=='123456')throw new Error('invalid otp');
      const key=o.to;
      if(!demo.users[key])demo.users[key]={id:'u'+Date.now(),email:o.via==='email'?key:null,phone:o.via==='phone'?key:null,admin:!Object.keys(demo.users).length,created_at:new Date().toISOString(),user_metadata:{full_name:o.name||''}};
      user=demo.users[key];
    }
    const fresh=live?o.isNew:px==='su';
    msg(MSG[px],fresh?'You\'re verified. Welcome to Evnterz!':'You\'re in!',true);
    authUI();await load();backToStep1(px);
    if(fresh)showWelcome(o.name||user?.user_metadata?.full_name);else after();
  }catch(e){msg(MSG[px],friendly(e,px))}
  finally{btn.disabled=false;btn.textContent='Verify and continue'}
}
for(const px of ['li','su']){
  $(px+'TabE').onclick=()=>otpVia(px,'email');$(px+'TabP').onclick=()=>otpVia(px,'phone');
  $(px+'Form').onsubmit=ev=>{ev.preventDefault();$(px+'Step2').classList.contains('hide')?sendCode(px):verifyCode(px)};
  $(px+'Verify').onclick=()=>verifyCode(px);
  $(px+'Back').onclick=()=>backToStep1(px);
  $(px+'Resend').onclick=()=>{backToStep1(px);sendCode(px)};
  $(px+'Code').addEventListener('input',e=>{e.target.value=e.target.value.replace(/\D/g,'').slice(0,6);if(e.target.value.length===6)verifyCode(px)});
}
$('liPwToggle').onclick=()=>{const b=$('liPwBox'),open=b.classList.toggle('hide');$('liPwToggle').textContent=open?'Use password instead':'Use a login code instead';if(!open)$('aPass').focus()};
$('liPwBtn').onclick=async()=>{
  const email=$('aEmail').value.trim().toLowerCase(),pw=$('aPass').value;
  if(!validEmail(email)||!pw)return msg('authMsg','Enter your email and password.');
  const btn=$('liPwBtn');btn.disabled=true;
  try{
    if(live){const ct=await captchaToken();const {data,error}=await sb.auth.signInWithPassword({email,password:pw,options:ct?{captchaToken:ct}:undefined});if(error)throw error;user=data.user}
    else{const u=demo.users[email];if(!u||u.pw!==pw)throw new Error('Wrong email or password.');user=u}
    authUI();await load();after();
  }catch(e){msg('authMsg',/invalid login/i.test(e.message)?'Wrong email or password. Or log in with a code instead.':/not confirmed/i.test(e.message)?'Please verify your email first: use "Send login code".':e.message)}
  finally{btn.disabled=false}
};

/* welcome page for brand-new accounts (email code or Google) */
function showWelcome(name){
  const first=String(name||user?.user_metadata?.full_name||user?.email||'friend').split(' ')[0].split('@')[0];
  $('wcName').textContent=first;
  $('welcomeModal').classList.remove('hide');
}
function closeWelcome(to){$('welcomeModal').classList.add('hide');if(to)location.hash=to;else after()}
$('wcExplore').onclick=()=>{$('welcomeModal').classList.add('hide');try{sessionStorage.removeItem('after')}catch(e){};typeof go==='function'?go('/'):location.hash='discover'};
$('wcHost').onclick=()=>closeWelcome('host');
$('wcX').onclick=()=>closeWelcome();
