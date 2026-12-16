/* ---------- routing & UI ---------- */
const VIEWS=['discover','login','signup','host','mine','event','admin','privacy','terms','hackathons','culturals'];
/* Public pages live on real paths (/, /e/<id>, /city/<slug>, /privacy, /terms) so search engines can index them;
   private app views (login, host, mine, admin) stay on hash URLs. Old #event-<id> links are upgraded in place. */
const PATH_VIEWS={privacy:'/privacy',terms:'/terms',hackathons:'/hackathons',culturals:'/culturals'};
function go(path){if(location.pathname+location.hash!==path)history.pushState(null,'',path);route()}
function syncCityUrl(){const p=location.pathname;if(location.hash||!(p==='/'||p.startsWith('/city/')))return;const want=city?'/city/'+slug(city):'/';if(p!==want)history.replaceState(null,'',want);route()}
function pathRoute(){
  const h=location.hash.slice(1),p=location.pathname.replace(/\/+$/,'')||'/';let m;
  if(h.startsWith('event-')){const id=h.slice(6);history.replaceState(null,'','/e/'+encodeURIComponent(id));return 'event-'+id}
  if(PATH_VIEWS[h]){history.replaceState(null,'',PATH_VIEWS[h]);return h}
  if(h==='discover'){history.replaceState(null,'','/'+location.search);return 'discover'}
  if(h){if(p!=='/')history.replaceState(null,'','/#'+h);return h}
  if(m=p.match(/^\/e\/([^/]+)$/))return 'event-'+decodeURIComponent(m[1]);
  if(p==='/privacy'||p==='/terms'||p==='/hackathons'||p==='/culturals')return p.slice(1);
  if(m=p.match(/^\/city\/([^/]+)$/)){const n=cityFromSlug(m[1]);if(n&&n!==city){city=n;store.set('eventra_city',n);render()}return 'discover'}
  return 'discover';
}
function route(){
  let v=pathRoute(),evId=null;
  if(v.startsWith('event-')){evId=v.slice(6);v='event'}
  if(!VIEWS.includes(v))v='discover';
  if(v==='host'&&hostingLocked()){showBeta();v='discover';history.replaceState(null,'','/')}
  if((v==='host'||v==='mine'||v==='admin')&&!user){try{sessionStorage.setItem('after',v)}catch(x){}v='login';history.replaceState(null,'','#login')}
  if((v==='login'||v==='signup')&&user)v='mine';
  VIEWS.forEach(x=>$('v-'+x).classList.toggle('hide',x!==v));
  closeDrawer();$('xMenu').classList.add('hide');
  {const hk=document.querySelector('.hk-tab');if(hk)hk.classList.toggle('on',v==='hackathons');document.querySelectorAll('.tab[data-tab]').forEach(x=>x.classList.toggle('on',v!=='hackathons'&&x.dataset.tab===tab))}
  if(v==='admin'&&!(isAdmin||(typeof isOrganiser!=='undefined'&&isOrganiser)||events.some(e=>e.host_id===user?.id)||mineAll.some(e=>e.host_id===user?.id))){if(user)toast('The dashboard is for admins and event hosts.');v='discover';history.replaceState(null,'','/');VIEWS.forEach(x=>$('v-'+x).classList.toggle('hide',x!==v))}
  if(v==='admin')openAdmin();else stopCam();
  if(v==='host')preview();
  if(v==='hackathons'&&typeof drawHackathons==='function')drawHackathons();
  if(v==='culturals'&&typeof drawCulturals==='function')drawCulturals();
  if(typeof hostHackMode==='function'&&v==='host')hostHackMode();
  if(v==='login'||v==='signup')drawProviders();
  if(v==='host'&&typeof hostButtons==='function')hostButtons();
  gate(v);
  if(typeof syncTabbar==='function')syncTabbar(v);
  if(v==='event'){if(curId!==evId)scrollTo(0,0);showEvent(evId)}else{leaveEvent();scrollTo(0,0);pageMeta(v)}
}
function pageMeta(v){
  if(v==='privacy')return setMeta('Privacy policy | Evnterz by Intecalic Groups','How Evnterz by Intecalic Groups collects, uses and protects your personal data when you browse, book and host events.','/privacy');
  if(v==='terms')return setMeta('Terms and conditions | Evnterz by Intecalic Groups','The terms for using Evnterz by Intecalic Groups to discover, book and host events, including tickets, refunds and organiser responsibilities.','/terms');
  if(v==='discover'&&city&&location.pathname.startsWith('/city/'))return setMeta('Events in '+city+' · Concerts, runs, workshops & meetups | Evnterz','Discover upcoming events in '+city+': concerts, runs, comedy, workshops, tech meetups and free RSVP events. Book tickets in a tap on Evnterz.','/city/'+slug(city));
  if(v==='hackathons')return setMeta('College hackathons · Register your team | Evnterz','Find college hackathons across India, register your team in minutes, or post your own hackathon as an approved college organiser on Evnterz.','/hackathons');
  if(v==='culturals')return setMeta('College culturals · Book fest passes with no platform fee | Evnterz','Book passes for college fests, culturals, concerts and dance nights on Evnterz. No platform fee: you pay only the ticket price, and track your booking to the gate.','/culturals');
  setMeta();
}
function openDrawer(){$('drawer').classList.add('open');$('scrim').classList.remove('hide')}
function closeDrawer(){$('drawer').classList.remove('open');$('scrim').classList.add('hide')}
$('menuBtn').onclick=openDrawer;$('scrim').onclick=closeDrawer;
$('xBtn').onclick=e=>{e.stopPropagation();const m=$('xMenu');m.classList.toggle('hide');$('xBtn').setAttribute('aria-expanded',!m.classList.contains('hide'))};
$('newBtn').onclick=()=>toast('New: QR event passes, door check-in, 3D tickets and free RSVP events.');
$('appBtn').onclick=()=>{if(typeof openAppModal==='function')openAppModal()};
function goAll(){if(location.hash||location.pathname.startsWith('/e/')||PATH_VIEWS[location.pathname.slice(1)])go(city?'/city/'+slug(city):'/');setTimeout(()=>$('allSec').scrollIntoView({behavior:RM?'auto':'smooth'}),60)}
document.querySelectorAll('.tab[data-tab]').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;document.querySelectorAll('.tab[data-tab]').forEach(x=>x.classList.toggle('on',x===b));render();goAll()});
$('prevF').onclick=()=>$('feat').scrollBy({left:-480,behavior:'smooth'});$('nextF').onclick=()=>$('feat').scrollBy({left:480,behavior:'smooth'});
$('hForm').onsubmit=e=>{e.preventDefault();$('q').value=$('hq').value;render();goAll()};
$('q').oninput=()=>{render()};$('q').onkeydown=e=>{if(e.key==='Enter')goAll()};
document.addEventListener('click',ev=>{
  if(!ev.target.closest('.explore'))$('xMenu').classList.add('hide');
  const pb=ev.target.closest('[data-pass]');if(pb)return openPass(pb.dataset.pass);
  const ln=ev.target.closest('a[href^="/"]');if(ln&&!ln.target&&!(ev.metaKey||ev.ctrlKey||ev.shiftKey||ev.altKey||ev.button)){ev.preventDefault();return go(ln.getAttribute('href'))}
  const c=ev.target.closest('.card');if(c&&c.dataset.id!=='preview'&&!c.closest('#aPane'))return openEvent(c.dataset.id);
  const k=ev.target.closest('[data-c]');if(k){cat=k.dataset.c===cat&&k.classList.contains('cat')?'All':k.dataset.c;render();goAll()}
  const ci=ev.target.closest('[data-city]');if(ci)pickCity(ci.dataset.city);
  const co=ev.target.closest('[data-country]');if(co){country=co.dataset.country;buildCities()}
  if(ev.target.id==='allCitiesBtn'){city='';store.set('eventra_city','');render();syncCityUrl()}
});
document.addEventListener('keydown',ev=>{
  if(ev.key==='Enter'&&ev.target.classList?.contains('card'))openEvent(ev.target.dataset.id);
  if(ev.key==='Escape'){closePass();closeCity();closeDrawer();if(typeof closeBeta==='function')closeBeta();$('xMenu').classList.add('hide')}
});
addEventListener('scroll',()=>$('toTop').classList.toggle('hide',scrollY<600),{passive:true});
$('toTop').onclick=()=>scrollTo({top:0,behavior:RM?'auto':'smooth'});
if(matchMedia('(hover:hover) and (pointer:fine)').matches&&!RM){
  document.addEventListener('pointermove',ev=>{
    const c=ev.target.closest?.('.card');
    document.querySelectorAll('.card[style*="--rx"]').forEach(x=>{if(x!==c){x.style.removeProperty('--rx');x.style.removeProperty('--ry')}});
    if(c){const b=c.getBoundingClientRect(),px=(ev.clientX-b.left)/b.width-.5,py=(ev.clientY-b.top)/b.height-.5;c.style.setProperty('--ry',(px*12).toFixed(2)+'deg');c.style.setProperty('--rx',(-py*10).toFixed(2)+'deg')}
  });
}
addEventListener('hashchange',route);addEventListener('popstate',route);
init();

/* Beta: event posting opens 1 Jan 2027 (admins and edits of existing events still allowed) */
const HOST_OPEN=Date.parse('2027-01-01T00:00:00+05:30');
function hostingLocked(){return Date.now()<HOST_OPEN&&!isAdmin&&!(typeof isOrganiser!=='undefined'&&isOrganiser)&&!(typeof editingId!=='undefined'&&editingId)}
function showBeta(){
  const d=Math.ceil((HOST_OPEN-Date.now())/864e5);
  $('bpCount').textContent=d>1?d+' days to go':d===1?'Opens tomorrow':'Opening now';
  $('bpMsg').textContent='';$('betaModal').classList.remove('hide');
  try{localStorage.setItem('evz_beta_seen',String(Date.now()))}catch(e){}
}
function closeBeta(){$('betaModal').classList.add('hide')}
$('bpX').onclick=closeBeta;$('bpHack').onclick=()=>{closeBeta();go('/hackathons');setTimeout(()=>$('hkOrg').scrollIntoView({behavior:'smooth'}),200)};$('bpExplore').onclick=()=>{closeBeta();go('/')};
$('betaModal').onclick=e=>{if(e.target.id==='betaModal')closeBeta()};
$('bpForm').onsubmit=async ev=>{
  ev.preventDefault();const email=$('bpEmail').value.trim().toLowerCase();
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)){$('bpMsg').textContent='Please enter a valid email.';return}
  const b=ev.target.querySelector('button');b.disabled=true;
  try{if(live){const {error}=await sb.rpc('join_launch_list',{p_email:email,p_city:city||null,p_source:'host-2027'});if(error)throw error}
    $('bpMsg').textContent="You're on the list! Check your inbox for a confirmation. We'll email you again on 1 Jan 2027. 💜";$('bpEmail').value=''}
  catch(e){$('bpMsg').textContent='Could not save that just now. Please try again.'}
  finally{b.disabled=false}
};
/* show once to each visitor (after the launch gate) until posting opens */
(function betaAuto(tries){setTimeout(()=>{try{
  if(Date.now()>=HOST_OPEN||document.documentElement.classList.contains('prelaunch'))return;
  if(localStorage.getItem('evz_beta_seen')||!$('betaModal').classList.contains('hide'))return;
  const busy=['cityModal','welcomeModal','pwModal'].some(id=>$(id)&&!$(id).classList.contains('hide'));
  if(busy){if(tries<90)betaAuto(tries+1);return}
  showBeta();
}catch(e){}},tries?1500:1800)})(0);
