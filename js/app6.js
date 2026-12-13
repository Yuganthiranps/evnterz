/* ---------- routing & UI ---------- */
const VIEWS=['discover','login','signup','host','mine','event','admin','privacy','terms'];
/* Public pages live on real paths (/, /e/<id>, /city/<slug>, /privacy, /terms) so search engines can index them;
   private app views (login, host, mine, admin) stay on hash URLs. Old #event-<id> links are upgraded in place. */
const PATH_VIEWS={privacy:'/privacy',terms:'/terms'};
function go(path){if(location.pathname+location.hash!==path)history.pushState(null,'',path);route()}
function syncCityUrl(){const p=location.pathname;if(location.hash||!(p==='/'||p.startsWith('/city/')))return;const want=city?'/city/'+slug(city):'/';if(p!==want)history.replaceState(null,'',want);route()}
function pathRoute(){
  const h=location.hash.slice(1),p=location.pathname.replace(/\/+$/,'')||'/';let m;
  if(h.startsWith('event-')){const id=h.slice(6);history.replaceState(null,'','/e/'+encodeURIComponent(id));return 'event-'+id}
  if(PATH_VIEWS[h]){history.replaceState(null,'',PATH_VIEWS[h]);return h}
  if(h==='discover'){history.replaceState(null,'','/'+location.search);return 'discover'}
  if(h){if(p!=='/')history.replaceState(null,'','/#'+h);return h}
  if(m=p.match(/^\/e\/([^/]+)$/))return 'event-'+decodeURIComponent(m[1]);
  if(p==='/privacy'||p==='/terms')return p.slice(1);
  if(m=p.match(/^\/city\/([^/]+)$/)){const n=cityFromSlug(m[1]);if(n&&n!==city){city=n;store.set('eventra_city',n);render()}return 'discover'}
  return 'discover';
}
function route(){
  let v=pathRoute(),evId=null;
  if(v.startsWith('event-')){evId=v.slice(6);v='event'}
  if(!VIEWS.includes(v))v='discover';
  if((v==='host'||v==='mine'||v==='admin')&&!user){try{sessionStorage.setItem('after',v)}catch(x){}v='login';history.replaceState(null,'','#login')}
  if((v==='login'||v==='signup')&&user)v='mine';
  VIEWS.forEach(x=>$('v-'+x).classList.toggle('hide',x!==v));
  closeDrawer();$('xMenu').classList.add('hide');
  if(v==='admin'&&!(isAdmin||events.some(e=>e.host_id===user?.id))){if(user)toast('The dashboard is for admins and event hosts.');v='discover';history.replaceState(null,'','/');VIEWS.forEach(x=>$('v-'+x).classList.toggle('hide',x!==v))}
  if(v==='admin')openAdmin();else stopCam();
  if(v==='host')preview();
  if(v==='login'||v==='signup')drawProviders();
  if(v==='host'&&typeof hostButtons==='function')hostButtons();
  gate(v);
  if(v==='event'){if(curId!==evId)scrollTo(0,0);showEvent(evId)}else{leaveEvent();scrollTo(0,0);pageMeta(v)}
}
function pageMeta(v){
  if(v==='privacy')return setMeta('Privacy policy | Evnterz by Intecalic Groups','How Evnterz by Intecalic Groups collects, uses and protects your personal data when you browse, book and host events.','/privacy');
  if(v==='terms')return setMeta('Terms and conditions | Evnterz by Intecalic Groups','The terms for using Evnterz by Intecalic Groups to discover, book and host events, including tickets, refunds and organiser responsibilities.','/terms');
  if(v==='discover'&&city&&location.pathname.startsWith('/city/'))return setMeta('Events in '+city+' · Concerts, runs, workshops & meetups | Evnterz','Discover upcoming events in '+city+': concerts, runs, comedy, workshops, tech meetups and free RSVP events. Book tickets in a tap on Evnterz.','/city/'+slug(city));
  setMeta();
}
function openDrawer(){$('drawer').classList.add('open');$('scrim').classList.remove('hide')}
function closeDrawer(){$('drawer').classList.remove('open');$('scrim').classList.add('hide')}
$('menuBtn').onclick=openDrawer;$('scrim').onclick=closeDrawer;
$('xBtn').onclick=e=>{e.stopPropagation();const m=$('xMenu');m.classList.toggle('hide');$('xBtn').setAttribute('aria-expanded',!m.classList.contains('hide'))};
$('newBtn').onclick=()=>toast('New: QR event passes, door check-in, 3D tickets and free RSVP events.');
$('appBtn').onclick=()=>toast('The Evnterz app is coming soon. Add this site to your home screen meanwhile.');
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
  if(ev.key==='Escape'){closePass();closeCity();closeDrawer();$('xMenu').classList.add('hide')}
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
