/* ---------- routing & UI ---------- */
const VIEWS=['discover','login','host','mine','event','admin','privacy','terms'];
function route(){
  let v=location.hash.slice(1)||'discover',evId=null;
  if(v.startsWith('event-')){evId=v.slice(6);v='event'}
  if(!VIEWS.includes(v))v='discover';
  if((v==='host'||v==='mine'||v==='admin')&&!user){try{sessionStorage.setItem('after',v)}catch(x){}v='login';history.replaceState(null,'','#login')}
  if(v==='login'&&user)v='mine';
  VIEWS.forEach(x=>$('v-'+x).classList.toggle('hide',x!==v));
  closeDrawer();$('xMenu').classList.add('hide');
  if(v==='admin'&&!(isAdmin||events.some(e=>e.host_id===user?.id))){if(user)toast('The dashboard is for admins and event hosts.');v='discover';history.replaceState(null,'','#discover');VIEWS.forEach(x=>$('v-'+x).classList.toggle('hide',x!==v))}
  if(v==='admin')openAdmin();else stopCam();
  if(v==='host')preview();
  if(v==='login')drawProviders();
  if(v==='event'){if(curId!==evId)scrollTo(0,0);showEvent(evId)}else{leaveEvent();scrollTo(0,0)}
}
function openDrawer(){$('drawer').classList.add('open');$('scrim').classList.remove('hide')}
function closeDrawer(){$('drawer').classList.remove('open');$('scrim').classList.add('hide')}
$('menuBtn').onclick=openDrawer;$('scrim').onclick=closeDrawer;
$('xBtn').onclick=e=>{e.stopPropagation();const m=$('xMenu');m.classList.toggle('hide');$('xBtn').setAttribute('aria-expanded',!m.classList.contains('hide'))};
$('newBtn').onclick=()=>toast('New: QR event passes, door check-in, 3D tickets and free RSVP events.');
$('appBtn').onclick=()=>toast('The Evnterz app is coming soon. Add this site to your home screen meanwhile.');
function goAll(){if(location.hash.slice(1).match(/^(event-|login|host|mine)/))location.hash='discover';setTimeout(()=>$('allSec').scrollIntoView({behavior:RM?'auto':'smooth'}),60)}
document.querySelectorAll('.tab').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('on',x===b));render();goAll()});
$('prevF').onclick=()=>$('feat').scrollBy({left:-480,behavior:'smooth'});$('nextF').onclick=()=>$('feat').scrollBy({left:480,behavior:'smooth'});
$('hForm').onsubmit=e=>{e.preventDefault();$('q').value=$('hq').value;render();goAll()};
$('q').oninput=()=>{render()};$('q').onkeydown=e=>{if(e.key==='Enter')goAll()};
document.addEventListener('click',ev=>{
  if(!ev.target.closest('.explore'))$('xMenu').classList.add('hide');
  const pb=ev.target.closest('[data-pass]');if(pb)return openPass(pb.dataset.pass);
  const c=ev.target.closest('.card');if(c&&c.dataset.id!=='preview'&&!c.closest('#aPane'))return openEvent(c.dataset.id);
  const k=ev.target.closest('[data-c]');if(k){cat=k.dataset.c===cat&&k.classList.contains('cat')?'All':k.dataset.c;render();goAll()}
  const ci=ev.target.closest('[data-city]');if(ci)pickCity(ci.dataset.city);
  const co=ev.target.closest('[data-country]');if(co){country=co.dataset.country;buildCities()}
  if(ev.target.id==='allCitiesBtn'){city='';store.set('eventra_city','');render()}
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
addEventListener('hashchange',route);
init();
