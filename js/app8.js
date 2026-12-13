/* ---------- pre-launch countdown gate ---------- */
let clockSkew=0,lastView='discover',cdTimer=null,launched=false;
const nowTs=()=>Date.now()+clockSkew;
function isPre(){return !launched&&nowTs()<LAUNCH_AT}
function gate(v){
  if(v)lastView=v;
  const open=['login','signup','privacy','terms'].includes(lastView);
  const lock=isPre()&&!window.PREVIEW&&!isAdmin&&!open;
  document.documentElement.classList.toggle('prelaunch',lock);
  if(isPre())startCountdown();
  if(lock&&user&&!isAdmin){const n=$('lNote');if(n&&!n.dataset.signed){n.dataset.signed=1;n.className='lnote ok';n.textContent="You're signed in. Your account will be ready when Evnterz opens."}}
  if(lock)drawLaunchStats();
}
function startCountdown(){
  if(cdTimer)return;
  const pad=n=>String(n).padStart(2,'0');
  const tick=()=>{
    const ms=LAUNCH_AT-nowTs();
    if(ms<=0){clearInterval(cdTimer);cdTimer=null;launched=true;const was=document.documentElement.classList.contains('prelaunch');document.documentElement.classList.remove('prelaunch');if(was){scrollTo(0,0);toast('Evnterz is live! Welcome 🎉');render()}return}
    const s=Math.floor(ms/1000);
    $('cdD').textContent=pad(Math.floor(s/86400));$('cdH').textContent=pad(Math.floor(s%86400/3600));$('cdM').textContent=pad(Math.floor(s%3600/60));$('cdS').textContent=pad(s%60);
  };
  tick();cdTimer=setInterval(tick,1000);
}
function drawLaunchStats(){
  const up=pool().filter(e=>!isPast(e)),seen=new Set(),uniq=up.filter(e=>{const k=e.title+'|'+e.starts_at;if(seen.has(k))return false;seen.add(k);return true});
  const cities=new Set(uniq.map(e=>e.city).filter(Boolean)),cats=new Set(uniq.map(e=>e.category).filter(Boolean));
  if(!uniq.length){$('lStats').innerHTML='';return}
  $('lStats').innerHTML=`<div><b>${uniq.length}</b>events lined up</div><div><b>${cities.size}</b>cities</div><div><b>${cats.size}</b>categories</div>`;
}
/* correct a wrong device clock using the server's Date header */
fetch('/robots.txt',{method:'HEAD',cache:'no-store'}).then(r=>{const d=Date.parse(r.headers.get('date'));if(d&&Math.abs(d-Date.now())>5000){clockSkew=d-Date.now();gate()}}).catch(()=>{});
$('lForm').onsubmit=async ev=>{
  ev.preventDefault();
  const email=$('lEmail').value.trim(),note=$('lNote'),btn=$('lBtn');
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(email)){note.className='lnote err';note.textContent='Please enter a valid email address.';$('lEmail').focus();return}
  btn.disabled=true;btn.textContent='Saving…';
  try{
    if(live){const {error}=await sb.rpc('join_launch_list',{p_email:email,p_city:city||null,p_source:(new URLSearchParams(location.search).get('ref')||document.referrer.replace(/^https?:\/\/([^/]+).*/,'$1')||'direct').slice(0,60)});if(error)throw error}
    else{const k='evnterz_launch_demo',a=JSON.parse(localStorage.getItem(k)||'[]');if(!a.some(r=>r.email===email.toLowerCase()))a.unshift({email:email.toLowerCase(),city,created_at:new Date().toISOString()});localStorage.setItem(k,JSON.stringify(a))}
    note.className='lnote ok';note.textContent="You're on the list! We'll let you know the moment Evnterz goes live.";$('lForm').reset();
    btn.textContent="You're in ✓";
  }catch(x){note.className='lnote err';note.textContent=x.message||'Something went wrong. Please try again.';btn.disabled=false;btn.textContent='Notify me at launch'}
};
$('lShare').onclick=async()=>{
  const data={title:'Evnterz launches Sat 12 Dec, 6 PM',text:'Evnterz goes live on Saturday 12 Dec at 6 PM IST: discover and book events near you.',url:'https://evnterz.intecalic.in/?ref=share'};
  try{if(navigator.share)return await navigator.share(data);await navigator.clipboard.writeText(data.text+' '+data.url);toast('Link copied. Share it anywhere!')}catch(x){}
};
if(isPre())startCountdown();
