const SUPABASE_URL='https://kmxzzfgtukywvtrnjrei.supabase.co';
const SUPABASE_KEY='sb_publishable_nSbZU33I7kUTXwYxiNN4Rw_VjNBoWsN';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const store={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
const IC={
 pin:'<svg class="ic" viewBox="0 0 24 24"><path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/></svg>',
 cal:'<svg class="ic" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
 ver:'<svg class="vb" viewBox="0 0 24 24"><path fill="#7c3aed" d="m12 2 2.4 1.8 3-.2.9 2.9 2.5 1.7-1 2.8 1 2.8-2.5 1.7-.9 2.9-3-.2L12 22l-2.4-1.8-3 .2-.9-2.9-2.5-1.7 1-2.8-1-2.8 2.5-1.7.9-2.9 3 .2z"/><path d="m8 12 3 3 5-6" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/></svg>'};
const CAT_IC={Music:'<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',Comedy:'<circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01"/>',Sports:'<circle cx="12" cy="12" r="9"/><path d="M12 3a15 15 0 0 1 0 18M3 12h18"/>',Workshops:'<path d="M3 21h18M6 21V10l6-6 6 6v11"/><path d="M10 21v-5h4v5"/>',Tech:'<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',Startups:'<path d="M5 19c0-4 2-9 7-14 5 5 7 10 7 14"/><circle cx="12" cy="11" r="2"/><path d="M8 19l-3 2M16 19l3 2"/>',Networking:'<circle cx="7" cy="8" r="3"/><circle cx="17" cy="8" r="3"/><path d="M2 20c0-3 2-5 5-5s5 2 5 5M12 20c0-3 2-5 5-5s5 2 5 5"/>','Food & Drink':'<path d="M4 3v8a3 3 0 0 0 6 0V3M7 3v18M17 3c-2 0-3 3-3 7h3v11"/>',Arts:'<path d="M12 3a9 9 0 1 0 0 18c1.5 0 2-1 2-2s-1-2 0-3h3a4 4 0 0 0 4-4c0-5-4-9-9-9z"/><circle cx="7.5" cy="11" r="1"/><circle cx="12" cy="7" r="1"/><circle cx="16.5" cy="10" r="1"/>',Hackathon:'<path d="m8 8-4 4 4 4M16 8l4 4-4 4M14 4l-4 16"/>','College Culturals':'<path d="M3 10 12 5l9 5"/><path d="M5 10v8M9 10v8M15 10v8M19 10v8M3 20h18"/>'};
const CATS=Object.keys(CAT_IC);
const TABS={events:null,activities:['Workshops','Sports','Food & Drink','Arts'],rsvp:'free'};
/* city icons: original line drawings */
const CITY_SVG=[
 '<path d="M6 46h52M10 46V30h44v16M14 30v-6h36v6M24 24c0-6 4-10 8-12 4 2 8 6 8 12M32 12V7M16 46v-9M24 46v-9M32 46v-9M40 46v-9M48 46v-9M8 30l4-3M56 30l-4-3"/>',
 '<path d="M8 46h48M14 46V22h36v24M26 22V10h12v12M28 10l4-5 4 5M32 14v3M20 28h4v6h-4zM40 28h4v6h-4zM28 46v-8a4 4 0 0 1 8 0v8M14 22l18-6 18 6"/>',
 '<path d="M22 48V18a10 10 0 0 1 20 0v30M18 48h28M26 18h12M32 8V4"/><circle cx="32" cy="28" r="6"/><path d="M32 25v3l2 2M26 40h12"/>',
 '<path d="M8 46h48M12 46V20M52 46V20M10 20l2-6 2 6M50 20l2-6 2 6M12 26h40M18 46V32a14 14 0 0 1 28 0v14M26 26c0-4 3-7 6-8 3 1 6 4 6 8"/>',
 '<path d="M30 6v34M30 8 16 36h14M32 12l12 22H32M10 42h44l-6 6H16zM6 50c4 0 4-2 8-2s4 2 8 2 4-2 8-2 4 2 8 2 4-2 8-2 4 2 8 2"/>',
 '<path d="M6 46h52M10 46V28h44v18M20 28V18h24v10M28 18V10h8v8M32 10V5M14 28l2-5 2 5M46 28l2-5 2 5M16 46V36M24 46V36M40 46V36M48 46V36M28 46v-8h8v8"/>',
 '<path d="M10 48h44M16 48V16h32v32M12 16h40M14 12h36v4M26 48V30a6 6 0 0 1 12 0v18M20 22h24"/>',
 '<path d="M8 46h48M12 46V22l6-4 6 4v24M24 46V14l8-6 8 6v32M40 46V22l6-4 6 4v24M30 20h4M30 28h4M30 36h4M16 28h4M44 28h4"/>'];
const FLAGS={
 India:'<rect width="20" height="14" fill="#fff"/><rect width="20" height="4.7" fill="#ff9933"/><rect y="9.3" width="20" height="4.7" fill="#138808"/><circle cx="10" cy="7" r="1.6" fill="none" stroke="#000080" stroke-width=".6"/>',
 'United States':'<rect width="20" height="14" fill="#fff"/>'+[0,2,4,6,8,10,12].map(y=>`<rect y="${y}" width="20" height="1.08" fill="#b22234"/>`).join('')+'<rect width="9" height="7.5" fill="#3c3b6e"/>',
 UAE:'<rect width="20" height="14" fill="#fff"/><rect width="20" height="4.7" fill="#00732f"/><rect y="9.3" width="20" height="4.7" fill="#000"/><rect width="5.5" height="14" fill="#ff0000"/>',
 Singapore:'<rect width="20" height="14" fill="#fff"/><rect width="20" height="7" fill="#ef3340"/><circle cx="5" cy="3.5" r="2" fill="#fff"/><circle cx="5.8" cy="3.5" r="1.8" fill="#ef3340"/>',
 Malaysia:'<rect width="20" height="14" fill="#fff"/>'+[0,2,4,6,8,10,12].map(y=>`<rect y="${y}" width="20" height="1" fill="#cc0001"/>`).join('')+'<rect width="10" height="8" fill="#010066"/><circle cx="4.5" cy="4" r="2.2" fill="#fc0"/><circle cx="5.3" cy="4" r="1.9" fill="#010066"/>',
 Thailand:'<rect width="20" height="14" fill="#a51931"/><rect y="2.3" width="20" height="9.4" fill="#f4f5f8"/><rect y="4.7" width="20" height="4.6" fill="#2d2a4a"/>',
 Europe:'<rect width="20" height="14" fill="#039"/>'+Array.from({length:12},(_,i)=>`<circle cx="${(10+4*Math.cos(i*Math.PI/6)).toFixed(2)}" cy="${(7+4*Math.sin(i*Math.PI/6)).toFixed(2)}" r=".55" fill="#fc0"/>`).join(''),
 Australia:'<rect width="20" height="14" fill="#012169"/><path d="M0 0l9 6M9 0 0 6" stroke="#fff" stroke-width="1.2"/><path d="M4.5 0v6M0 3h9" stroke="#fff" stroke-width="1.6"/><path d="M4.5 0v6M0 3h9" stroke="#c8102e" stroke-width=".8"/><circle cx="5" cy="10.5" r="1" fill="#fff"/><circle cx="15" cy="4" r=".7" fill="#fff"/><circle cx="16.5" cy="9" r=".7" fill="#fff"/><circle cx="13.5" cy="11" r=".7" fill="#fff"/>'};
const COUNTRIES={
 India:{pop:['Bengaluru','Chennai','Coimbatore','Hyderabad','Kochi','Kolkata','New Delhi','Mumbai'],other:['Ahmedabad','Goa','Jaipur','Lucknow','Madurai','Mysuru','Pondicherry','Pune','Tiruchirappalli','Visakhapatnam']},
 'United States':{pop:['New York','San Francisco','Los Angeles','Chicago','Seattle','Austin','Boston','Dallas'],other:['Atlanta','Houston','Miami','San Jose']},
 UAE:{pop:['Dubai','Abu Dhabi','Sharjah','Ajman'],other:['Ras Al Khaimah','Fujairah']},
 Singapore:{pop:['Singapore'],other:[]},
 Malaysia:{pop:['Kuala Lumpur','Penang','Johor Bahru'],other:['Ipoh','Malacca']},
 Thailand:{pop:['Bangkok','Phuket','Chiang Mai','Pattaya'],other:['Krabi']},
 Europe:{pop:['London','Paris','Berlin','Amsterdam','Barcelona','Dublin'],other:['Lisbon','Milan','Munich','Prague']},
 Australia:{pop:['Sydney','Melbourne','Brisbane','Perth'],other:['Adelaide','Canberra']}};
const GEO={Bengaluru:[12.97,77.59],Chennai:[13.08,80.27],Coimbatore:[11.02,76.96],Hyderabad:[17.39,78.49],Kochi:[9.93,76.27],Kolkata:[22.57,88.36],'New Delhi':[28.61,77.21],Mumbai:[19.08,72.88],Pune:[18.52,73.86],Pondicherry:[11.94,79.81],Dubai:[25.2,55.27],Singapore:[1.35,103.82],'Kuala Lumpur':[3.14,101.69],Bangkok:[13.76,100.5],London:[51.51,-.13],'New York':[40.71,-74.01],Sydney:[-33.87,151.21]};
const PAL=[['#7c3aed','#a78bfa',0],['#4c1d95','#8b5cf6',0],['#6d28d9','#f0abfc',0],['#1e1b4b','#7c3aed',0],['#ede9fe','#c4b5fd',1],['#5b21b6','#c084fc',0],['#f5f3ff','#ddd6fe',1]];
const day=(n,h=19)=>{const d=new Date();d.setDate(d.getDate()+n);d.setHours(h,0,0,0);return d.toISOString()};
const SAMPLE=[
 {id:'s1',title:'Margazhi Music Evening',category:'Music',city:'Chennai',venue:'Mylapore Fine Arts Hall',starts_at:day(3,18),price_inr:500,capacity:300,verified:true,featured:true,description:'An evening of Carnatic vocals and violin to welcome the season.'},
 {id:'s2',title:'Sunrise 5K Beach Run',category:'Sports',city:'Pondicherry',venue:'Beach Road, near Gandhi Statue',starts_at:day(25,6),price_inr:0,capacity:800,verified:true,featured:true,description:'A free community 5K along the promenade. Medals for every finisher.'},
 {id:'s3',title:'Campus Run 2026',category:'Sports',city:'Chennai',venue:'Anna Nagar Tower Park',starts_at:day(11,6),price_inr:450,capacity:1500,verified:true,featured:true,description:'3K, 5K and 10K categories with timing chips and a finisher kit.'},
 {id:'s4',title:'Indie Night Live',category:'Music',city:'Chennai',venue:'T. Nagar studio stage',starts_at:day(18),price_inr:799,capacity:250,verified:true,featured:true,description:'Three indie acts, one night, an intimate studio stage.'},
 {id:'s5',title:'Strings & Fusion Concert',category:'Music',city:'Chennai',venue:'Kamarajar Convention Centre',starts_at:day(18,18),price_inr:600,capacity:900,verified:true,featured:true,description:'Mandolin, guitar and percussion in a classical-film fusion set.'},
 {id:'s6',title:"Women's Day Run 2027",category:'Sports',city:'Chennai',venue:'Velachery MRTS grounds',starts_at:day(95,6),price_inr:350,capacity:2000,verified:true,featured:true,description:'Run with strength: categories for women, men and children.'},
 {id:'s7',title:'AI Builders Meetup',category:'Tech',city:'Bengaluru',venue:'Koramangala tech hub',starts_at:day(6),price_inr:0,capacity:150,description:'Lightning talks and demos from people shipping AI products.'},
 {id:'s8',title:"Founders' Dinner",category:'Startups',city:'Bengaluru',venue:'Indiranagar private dining room',starts_at:day(4),price_inr:1500,capacity:24,description:'An intimate dinner for early-stage founders and angel investors.'},
 {id:'s9',title:'Rooftop Jazz Night',category:'Music',city:'Mumbai',venue:'Bandra rooftop',starts_at:day(5,20),price_inr:800,capacity:120,description:'Live quartet, city lights and signature mocktails.'},
 {id:'s10',title:'Pottery for Beginners',category:'Workshops',city:'Kochi',venue:'Fort Kochi studio',starts_at:day(7,11),price_inr:1200,capacity:16,description:'Learn to centre, pull and shape your first bowl. All materials included.'},
 {id:'s11',title:'Old Delhi Food Walk',category:'Food & Drink',city:'New Delhi',venue:'Chandni Chowk',starts_at:day(9,17),price_inr:650,capacity:20,description:'A guided walk through six legendary food stalls.'},
 {id:'s12',title:'Stand-up Saturday',category:'Comedy',city:'Hyderabad',venue:'Jubilee Hills lounge',starts_at:day(10,20),price_inr:399,capacity:180,description:'Four comics, ninety minutes, zero chill.'},
 {id:'s13',title:'Investor Mixer',category:'Networking',city:'Dubai',venue:'DIFC lounge',starts_at:day(12),price_inr:2500,capacity:60,description:'Meet VCs, family offices and founders over drinks.'},
 {id:'s14',title:'Watercolour Sunday',category:'Arts',city:'Chennai',venue:'Besant Nagar art cafe',starts_at:day(8,10),price_inr:0,capacity:30,description:'Free open studio. Bring a friend, we bring the paints.'}];

let sb=null,live=false,user=null,isAdmin=false,events=[],mineAll=[],regs=new Map(),cat='All',city=store.get('eventra_city')||'',tab='events',current=null;
let country='India';
const demo={users:{},events:[],regs:[]};
const fmtPrice=e=>e.price_inr>0?'₹'+Number(e.price_inr).toLocaleString('en-IN'):'Free';
const hsh=s=>[...String(s)].reduce((a,c)=>a*31+c.charCodeAt(0)>>>0,7);
function toast(t){const el=$('toast');el.textContent=t;el.classList.remove('hide');clearTimeout(toast.t);toast.t=setTimeout(()=>el.classList.add('hide'),3200)}

/* ---------- data ---------- */
const JUST_VERIFIED=/type=(signup|email_change)/.test(location.hash);
async function init(){
  try{
    sb=supabase.createClient(SUPABASE_URL,SUPABASE_KEY);
    const r=await Promise.race([sb.from('events').select('id').limit(1),new Promise((_,j)=>setTimeout(()=>j(new Error('timeout')),4000))]);
    if(r.error)throw r.error;live=true;
    const {data}=await sb.auth.getSession();user=data.session?.user||null;
    sb.auth.onAuthStateChange((ev,s)=>{user=s?.user||null;authUI();load();if(ev==='PASSWORD_RECOVERY')setTimeout(()=>openPw(true),300)});
    sb.channel('events-live').on('postgres_changes',{event:'*',schema:'public',table:'events'},async()=>{await load();if(curId)showEvent(curId)}).subscribe();
  }catch(e){live=false;$('demoBanner').classList.remove('hide')}
  authUI();buildStatic();await load();route();
  if(JUST_VERIFIED&&user)setTimeout(()=>toast('Your email is verified. Welcome to Evnterz!'),400);
  const q=new URLSearchParams(location.search).get('q');
  if(q){city='';$('q').value=q;if($('hq'))$('hq').value=q;render();goAll()}
  else if(!document.documentElement.classList.contains('prelaunch')&&!city&&location.pathname==='/'&&['','discover'].includes(location.hash.slice(1)))openCity();
}
async function load(){try{return await load_()}finally{if(typeof gate==='function')gate()}}
async function load_(){
  if(live){
    const {data}=await sb.from('events').select('*').eq('status','approved').gte('starts_at',new Date(Date.now()-864e5).toISOString()).order('starts_at');
    events=data||[];regs=new Map();isAdmin=false;
    if(user){const {data:r}=await sb.from('event_registrations').select('event_id,pass_code,checked_in_at,created_at').eq('user_id',user.id);(r||[]).forEach(x=>regs.set(x.event_id,x));
      const {data:a}=await sb.rpc('is_admin');isAdmin=!!a;
      const ids=[...regs.keys()];
      const [{data:h},{data:b}]=await Promise.all([sb.from('events').select('*').eq('host_id',user.id).order('starts_at',{ascending:false}),ids.length?sb.from('events').select('*').in('id',ids):Promise.resolve({data:[]})]);
      mineAll=[...(h||[]),...(b||[])]}
    else mineAll=[];
  }else{
    events=demo.events.filter(e=>(e.status||'approved')==='approved').sort((a,b)=>a.starts_at.localeCompare(b.starts_at));
    regs=new Map(demo.regs.filter(r=>user&&r.u===user.id).map(r=>[r.e,{event_id:r.e,pass_code:r.code,checked_in_at:r.at,created_at:r.t}]));
    isAdmin=!!user?.admin;
    mineAll=demo.events.filter(e=>user&&(e.host_id===user.id||regs.has(e.id)));
  }
  await loadMine();
  render();authUI();
}
const pool=()=>events.length?events:SAMPLE;
const findEvent=id=>[...events,...mineAll,...SAMPLE].find(x=>String(x.id)===String(id));
const isPast=e=>new Date(e.starts_at)<Date.now()-3*36e5;

/* ---------- posters & cards ---------- */
function poster(e,cls=''){
  const h=hsh(e.id||e.title),p=PAL[h%PAL.length],d=new Date(e.starts_at);
  const img=e.cover_url&&/^https:\/\//.test(e.cover_url)?`<img src="${esc(e.cover_url)}" alt="" loading="lazy" onerror="this.remove()">`:'';
  const bl=[0,1,2].map(i=>{const s=50+(h>>>(i*3))%110;return `<span class="bl" style="width:${s}px;height:${s}px;left:${(h>>>(i*5))%80}%;top:${(h>>>(i*4+2))%70}%"></span>`}).join('');
  return `<div class="poster ${p[2]?'lt':''} ${cls}" style="--p:linear-gradient(${150+h%60}deg,${p[0]},${p[1]})">${bl}<span class="k">${esc(e.category.toUpperCase())}</span><span class="pt">${esc(e.title)}</span><span class="pd">${esc(d.toLocaleDateString('en-IN',{day:'numeric',month:'short'}))} · ${esc(e.city)}</span>${img}</div>`;
}
const SITE='https://evnterz.intecalic.in',HOME_T='Evnterz · Discover & book events near you | Concerts, runs, workshops',HOME_D='Find concerts, runs, comedy, workshops, tech meetups and free RSVP events in Chennai, Bengaluru, Mumbai, Hyderabad and more. Book tickets in a tap or host your own event on Evnterz by Intecalic Groups.';
function setMeta(t,d,path){t=t||HOME_T;d=(d||HOME_D).replace(/\s+/g,' ').slice(0,300);path=path||'/';document.title=t;
  const set=(q,v)=>{const el=document.querySelector(q);if(el)el.setAttribute(el.tagName==='LINK'?'href':'content',v)};
  set('meta[name="description"]',d);set('link[rel="canonical"]',SITE+path);set('meta[property="og:url"]',SITE+path);
  set('meta[property="og:title"]',t);set('meta[property="og:description"]',d);set('meta[name="twitter:title"]',t);set('meta[name="twitter:description"]',d)}
const slug=n=>String(n||'').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
function cityFromSlug(sl){const all=[...Object.values(COUNTRIES).flatMap(c=>[...c.pop,...(c.other||[])]),...events.map(e=>e.city)];return all.find(n=>slug(n)===sl)||''}
function card(e){
  const d=new Date(e.starts_at),free=!(e.price_inr>0);
  return `<article class="card" data-id="${esc(e.id)}">${poster(e)}${isPast(e)?'<span class="pastb">Past event</span>':''}${e.status==='pending'?'<span class="stb wait">In review</span>':e.status==='rejected'?'<span class="stb no">Changes needed</span>':''}<div class="cb"><h3><a class="t" href="/e/${encodeURIComponent(e.id)}">${esc(e.title)}</a>${e.verified?IC.ver:''}</h3><div class="row">${IC.pin}${esc(e.city)}</div><div class="row">${IC.cal}${esc(d.toLocaleDateString('en-US',{month:'short',day:'2-digit',year:'numeric'}))}<span class="fp ${free?'free':''}">${free?'Free':'Paid'}</span></div></div></article>`;
}
function matches(e,q){
  const t=TABS[tab];
  if(t==='free'&&e.price_inr>0)return false;
  if(Array.isArray(t)&&!t.includes(e.category))return false;
  if(cat!=='All'&&e.category!==cat)return false;
  return !q||[e.title,e.venue,e.city,e.category,e.description].join(' ').toLowerCase().includes(q);
}
function render(){
  const real=events.length>0,list=pool(),q=$('q').value.trim().toLowerCase();
  $('sampleNote').classList.toggle('hide',real);
  $('cityLbl').textContent=city||'Select city';$('heroCity').textContent=city||'your city';
  const f=list.filter(e=>matches(e,q));
  const inCity=city?f.filter(e=>e.city===city):f;
  let feat=f.filter(e=>e.featured);if(!feat.length)feat=f.slice();
  feat.sort((a,b)=>(b.city===city)-(a.city===city));
  $('featH').textContent=list.some(e=>e.featured)?'Featured events':'Upcoming events';
  $('feat').innerHTML=feat.slice(0,12).map(card).join('')||'<div class="empty">Nothing featured yet.</div>';
  $('allH').textContent=city?`Events in ${city}`:'All events';
  $('allP').textContent=[tab!=='events'?{activities:'Activities',rsvp:'Free RSVP events'}[tab]:'',cat!=='All'?cat:''].filter(Boolean).join(' · ')||'Everything happening soon';
  $('grid').innerHTML=inCity.length?inCity.map(card).join(''):`<div class="empty">No matching events in ${esc(city||'this view')} yet.<br><br><button class="btn ghost" id="allCitiesBtn">Show all cities</button> <a class="btn" href="#host" style="text-decoration:none;display:inline-block">Create one</a></div>`;
  $('cats').querySelectorAll('.cat').forEach(b=>{b.classList.toggle('on',b.dataset.c===cat);const n=list.filter(e=>e.category===b.dataset.c).length;b.querySelector('small').textContent=n?n+(n===1?' event':' events'):'Be the first to host'});
  if(typeof heroTickets==='function')heroTickets(list);else if(!$('fan').childElementCount)$('fan').innerHTML=list.slice(0,3).map(e=>poster(e)).join('');
  if(user){
    const uniq=a=>[...new Map(a.map(e=>[e.id,e])).values()];
    const mine=uniq(mineAll.filter(e=>e.host_id===user.id)),rg=uniq(mineAll.filter(e=>regs.has(e.id))).sort((a,b)=>isPast(a)-isPast(b)||a.starts_at.localeCompare(b.starts_at));
    $('gHost').innerHTML=mine.length?mine.map(card).join(''):`<div class="empty">You haven't created an event yet. <a href="#host">Create one</a>.</div>`;
    renderOrders();
    $('gReg').innerHTML=rg.length?rg.map(e=>`<div style="display:grid;gap:8px">${card(e)}<button class="btn ghost sm" data-pass="${esc(e.id)}">${(passes.get(e.id)||[]).length>1?'View '+(passes.get(e.id)||[]).length+' passes':regs.get(e.id)?.checked_in_at?'Pass used · view':'View pass'}</button></div>`).join(''):`<div class="empty">No tickets yet. <a href="#discover">Discover events</a>.</div>`;
  }
}
function buildStatic(){
  $('xMenu').innerHTML=['All',...CATS].map(c=>`<button data-c="${esc(c)}">${c==='All'?'All events':esc(c)}</button>`).join('');
  $('cats').innerHTML=CATS.map(c=>`<button class="cat" data-c="${esc(c)}"><svg class="ic" viewBox="0 0 24 24">${CAT_IC[c]}</svg>${esc(c)}<small data-n="${esc(c)}">Explore</small></button>`).join('');
  $('quick').innerHTML=[['Music','🎵'],['Comedy','😂'],['Sports','🏃'],['Workshops','🛠️'],['Tech','💻']].map(([c,i])=>`<button class="qp" data-c="${c}"><span aria-hidden="true">${i}</span>${c}</button>`).join('')+'<a class="qp" href="/hackathons"><span aria-hidden="true">🧑‍💻</span>Hackathons</a>';
  $('hCat').innerHTML=CATS.map(c=>`<option>${esc(c)}</option>`).join('');
  const all=[...new Set(Object.values(COUNTRIES).flatMap(c=>[...c.pop,...c.other]))].sort();
  $('allCities').innerHTML=all.map(c=>`<option value="${esc(c)}">`).join('');
  $('countries').innerHTML=Object.keys(COUNTRIES).map(c=>`<button class="cc" data-country="${esc(c)}"><svg viewBox="0 0 20 14">${FLAGS[c]}</svg>${esc(c)}</button>`).join('');
  buildCities();
}
function buildCities(){
  $('countries').querySelectorAll('.cc').forEach(b=>b.classList.toggle('on',b.dataset.country===country));
  const c=COUNTRIES[country];
  $('pop').innerHTML=c.pop.map((n,i)=>`<button class="ct ${n===city?'on':''}" data-city="${esc(n)}"><svg viewBox="0 0 64 52">${CITY_SVG[(i+hsh(country))%CITY_SVG.length]}</svg>${esc(n)}</button>`).join('');
  $('otherSel').innerHTML=`<option value="">Events in other cities</option>`+[...c.other,...Object.entries(COUNTRIES).filter(([k])=>k!==country).flatMap(([,v])=>v.pop)].map(n=>`<option>${esc(n)}</option>`).join('');
}

/* ---------- city modal ---------- */
function openCity(){buildCities();$('cityModal').classList.remove('hide');setTimeout(()=>$('locQ').focus(),50)}
function closeCity(){$('cityModal').classList.add('hide')}
function pickCity(n){city=n;store.set('eventra_city',n);closeCity();render();syncCityUrl();toast('Showing events in '+n)}
$('cityBtn').onclick=openCity;$('cmX').onclick=closeCity;$('dCity').onclick=()=>{closeDrawer();openCity()};
$('cityModal').onclick=e=>{if(e.target.id==='cityModal')closeCity()};
$('otherSel').onchange=e=>{if(e.target.value)pickCity(e.target.value)};
$('locQ').onkeydown=e=>{if(e.key==='Enter'&&e.target.value.trim()){const v=e.target.value.trim();const m=[...$('allCities').options].map(o=>o.value).find(c=>c.toLowerCase()===v.toLowerCase());pickCity(m||v)}};
$('locQ').onchange=e=>{const v=e.target.value.trim();if([...$('allCities').options].some(o=>o.value===v))pickCity(v)};
$('locBtn').onclick=()=>{
  const m=$('locMsg');m.textContent='Finding your location…';
  if(!navigator.geolocation){m.textContent="Location isn't available here. Pick a city below.";return}
  navigator.geolocation.getCurrentPosition(p=>{
    const {latitude:a,longitude:b}=p.coords;let best=null,bd=1e9;
    for(const [n,[x,y]] of Object.entries(GEO)){const d=(x-a)**2+(y-b)**2;if(d<bd){bd=d;best=n}}
    m.textContent='';best&&pickCity(best);
  },()=>{m.textContent="Couldn't get your location. Pick a city below."},{timeout:8000});
};
