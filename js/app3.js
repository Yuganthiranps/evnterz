/* ---------- event page ---------- */
let tick=null,poll=null,curId=null,s3=null;
function openEvent(id){location.hash='event-'+id}
function leaveEvent(){clearInterval(tick);clearInterval(poll);curId=null;stop3d();document.title='Evnterz by Intecalic Groups · Events near you'}
const pad=n=>String(n).padStart(2,'0');
const gcal=d=>d.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
function countdown(d){
  const ms=d-Date.now(),cd=$('cd');
  if(ms<=0){const over=ms<-3*36e5;$('cdHead').textContent=over?'This event has ended':'Happening now';$('liveTxt').textContent=over?'Ended':'Live now';cd.innerHTML='';return}
  const s=Math.floor(ms/1e3),p=[[Math.floor(s/86400),'days'],[Math.floor(s%86400/3600),'hours'],[Math.floor(s%3600/60),'minutes'],[s%60,'seconds']];
  $('cdHead').textContent='Starts in';$('liveTxt').textContent='Live · starts in '+p[0][0]+'d '+p[1][0]+'h';
  cd.innerHTML=p.map(x=>`<div><b>${pad(x[0])}</b><span>${x[1]}</span></div>`).join('');
}
async function attendees(e){
  if(SAMPLE.includes(e))return 0;
  if(live){const {data}=await sb.rpc('event_attendee_count',{eid:e.id});return data||0}
  return demo.regs.filter(r=>r.e===e.id).length;
}
async function refreshSide(){
  const e=current;if(!e)return;
  const sample=SAMPLE.includes(e),n=await attendees(e),on=regs.has(e.id),cap=e.capacity,full=cap&&n>=cap&&!on;
  const going=sample?'Sample event · booking opens for real events':`${n} ${n===1?'person':'people'} going`;
  $('sGoing').textContent=going;$('cGoing').textContent=sample?'Sample event':going;
  $('sBar').style.width=cap?Math.min(100,n/cap*100)+'%':(n?'100%':'0');
  $('sLeft').textContent=cap?(full?'Sold out':`${cap-n} of ${cap} spots left`):'Open capacity';
  const closed=!on&&e.registration_deadline&&new Date(e.registration_deadline)<Date.now(),ended=isPast(e);
  const label=sample?'Sample event':ended?'Event ended':on?"You're going · Cancel":full?'Sold out':closed?'Registration closed':(e.price_inr>0?'Book tickets':'RSVP for free');
  for(const b of [$('regBtn'),$('regBtn2')]){b.textContent=label;b.disabled=!!(sample||ended||(!on&&(full||closed)))}
  $('sDeadline').textContent=e.registration_deadline&&!closed&&!ended?'Register by '+new Date(e.registration_deadline).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}):'';
  if(on)loadPrivate(e);
  $('passBtn').classList.toggle('hide',!on);
}
async function showEvent(id){
  let e=findEvent(id);
  if(!e&&live&&/^[0-9a-f-]{36}$/i.test(id)){const {data}=await sb.from('events').select('*').eq('id',id).maybeSingle();if(data){mineAll.push(data);e=data}}
  if(!e){toast('That event could not be found.');location.hash='discover';return}
  const first=curId!==id;current=e;curId=id;
  const d=new Date(e.starts_at),where=[e.venue,e.city].filter(Boolean).join(', ');
  document.title=e.title+' · Evnterz';
  $('eCat').textContent=e.category;$('eTitle').textContent=e.title;
  $('eWhen').textContent=d.toLocaleString('en-IN',{weekday:'long',day:'numeric',month:'long',year:'numeric',hour:'numeric',minute:'2-digit'});
  const days=Math.round((d-Date.now())/864e5);$('eRel').textContent=days>1?`In ${days} days`:days===1?'Tomorrow':days===0?'Today':'Past event';
  $('eWhere').textContent=where;$('eMap').href='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(where);
  for(const k of ['ePrice','sPrice','cPrice'])$(k).textContent=fmtPrice(e);
  $('eDesc').textContent=e.description||"The host hasn't added a description yet.";
  renderDetails(e);
  $('eCal').href='https://calendar.google.com/calendar/render?action=TEMPLATE&text='+encodeURIComponent(e.title)+'&dates='+gcal(d)+'/'+gcal(new Date(+d+3*36e5))+'&location='+encodeURIComponent(where)+'&details='+encodeURIComponent((e.description||'')+'\n'+location.href);
  $('fbTitle').textContent=e.title;$('fbMeta').textContent=d.toLocaleDateString('en-IN',{day:'numeric',month:'short'})+' · '+e.city;
  let hn='Evnterz community';
  if(live&&e.host_id){const {data}=await sb.from('profiles').select('full_name').eq('id',e.host_id).maybeSingle();hn=data?.full_name||hn}
  else if(e.host_id){hn=Object.values(demo.users).find(u=>u.id===e.host_id)?.user_metadata.full_name||hn}
  if(e.organiser_name)hn=e.organiser_name;
  $('hName').textContent=hn;$('hAv').textContent=hn.trim()[0]?.toUpperCase()||'E';
  $('hAbout').textContent=e.organiser_about||'Event host on Evnterz';
  loadPrivate(e);
  const others=pool().filter(x=>x!==e);
  const sim=[...others.filter(x=>x.category===e.category||x.city===e.city),...others.filter(x=>x.category!==e.category&&x.city!==e.city)].slice(0,10);
  $('eSim').innerHTML=sim.length?sim.map(card).join(''):'<p style="color:var(--mute);margin:0">More events are coming soon. <a href="#discover" style="color:var(--vio)">Browse all events</a></p>';
  if(first){msg('regMsg','');countdown(d);clearInterval(tick);tick=setInterval(()=>countdown(d),1000);clearInterval(poll);poll=setInterval(refreshSide,15000);start3d(e)}
  await refreshSide();
}
async function toggleReg(){
  const e=current;if(!e)return;
  if(!user){try{sessionStorage.setItem('after','event-'+e.id)}catch(x){}location.hash='login';return}
  const on=regs.has(e.id);
  if(live){const r=on?await sb.from('event_registrations').delete().eq('event_id',e.id).eq('user_id',user.id):await sb.from('event_registrations').insert({event_id:e.id,user_id:user.id});if(r.error)return msg('regMsg',r.error.message)}
  else{if(on)demo.regs=demo.regs.filter(r=>!(r.e===e.id&&r.u===user.id));else demo.regs.push({e:e.id,u:user.id,code:uuid(),t:new Date().toISOString(),at:null})}
  await load();await refreshSide();msg('regMsg',on?'Booking cancelled.':"You're in! Your pass with QR code is ready.",true);
  if(!on){if(s3)s3.burst=1;setTimeout(()=>openPass(e.id),900)}
}
$('regBtn').onclick=toggleReg;$('regBtn2').onclick=toggleReg;
$('shareBtn').onclick=async()=>{try{await navigator.clipboard.writeText(location.href);msg('regMsg','Link copied.',true)}catch(x){msg('regMsg','Copy this link: '+location.href,true)}};

/* ---------- live 3D ticket ---------- */
function ticketCanvas(e,back){
  const c=document.createElement('canvas');c.width=1024;c.height=512;const g=c.getContext('2d');
  const gr=g.createLinearGradient(0,0,1024,512);gr.addColorStop(0,back?'#4c1d95':'#8b5cf6');gr.addColorStop(1,back?'#7c3aed':'#5b21b6');
  g.fillStyle=gr;g.fillRect(0,0,1024,512);
  g.fillStyle='rgba(255,255,255,.12)';let h=hsh(e.id);
  for(let i=0;i<12;i++){h=h*1103515245+12345>>>0;g.beginPath();g.arc(h%1024,(h>>>10)%512,20+(h>>>4)%90,0,7);g.fill()}
  g.setLineDash([10,12]);g.strokeStyle='rgba(255,255,255,.6)';g.lineWidth=4;g.beginPath();g.moveTo(760,30);g.lineTo(760,482);g.stroke();g.setLineDash([]);
  g.fillStyle='#fff';const d=new Date(e.starts_at);
  if(!back){
    g.font='600 30px Poppins,sans-serif';g.fillText(e.category.toUpperCase()+'  ·  ADMIT ONE',56,80);
    g.font='800 60px Poppins,sans-serif';let line='',y=176,n=0;
    for(const w of e.title.split(' ')){const t=line?line+' '+w:w;if(g.measureText(t).width>660&&line){if(n<2)g.fillText(line,56,y);y+=70;n++;line=w}else line=t}
    if(n<3)g.fillText(line,56,y);
    g.font='500 32px Poppins,sans-serif';g.fillText(d.toLocaleString('en-IN',{weekday:'short',day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}),56,410);g.fillText(e.city,56,456);
    g.textAlign='center';g.font='800 96px Poppins,sans-serif';g.fillText(String(d.getDate()),892,250);
    g.font='600 34px Poppins,sans-serif';g.fillText(d.toLocaleString('en-IN',{month:'short'}).toUpperCase(),892,300);
    g.font='700 34px Poppins,sans-serif';g.fillText(fmtPrice(e),892,420);
  }else{
    g.font='700 80px Poppins,sans-serif';g.fillText('evnterz',56,150);g.font='500 32px Poppins,sans-serif';g.fillText('Show this ticket at the entry',56,210);
    let k=hsh(e.id);for(let x=0;x<11;x++)for(let y=0;y<11;y++){k=k*1103515245+12345>>>0;if(k%3)g.fillRect(800+x*16,150+y*16,14,14)}
  }
  return c;
}
function stop3d(){if(!s3)return;cancelAnimationFrame(s3.raf);s3.ro.disconnect();s3.cleanup();s3.r.dispose();s3.r.domElement.remove();s3=null}
async function start3d(e){
  stop3d();const host=$('stage');host.classList.remove('nogl');
  if(!window.THREE){host.classList.add('nogl');return}
  try{await Promise.race([document.fonts.ready,new Promise(r=>setTimeout(r,1500))])}catch(x){}
  if(curId!==String(e.id))return;
  let r;try{r=new THREE.WebGLRenderer({antialias:true,alpha:true})}catch(x){host.classList.add('nogl');return}
  r.setPixelRatio(Math.min(devicePixelRatio,2));r.outputEncoding=THREE.sRGBEncoding;host.prepend(r.domElement);
  const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(35,1,.1,100);
  const tex=a=>{const t=new THREE.CanvasTexture(ticketCanvas(e,a));t.anisotropy=8;t.encoding=THREE.sRGBEncoding;return t};
  const edge=new THREE.MeshStandardMaterial({color:0xddd6fe,metalness:.6,roughness:.3});
  const front=new THREE.MeshStandardMaterial({map:tex(false),metalness:.15,roughness:.4});
  const backM=new THREE.MeshStandardMaterial({map:tex(true),metalness:.15,roughness:.4});
  const ticket=new THREE.Mesh(new THREE.BoxGeometry(5,2.5,.07),[edge,edge,edge,edge,front,backM]);
  const group=new THREE.Group();group.add(ticket);scene.add(group);
  const shadow=new THREE.Mesh(new THREE.CircleGeometry(2.6,48),new THREE.MeshBasicMaterial({color:0x7c3aed,transparent:true,opacity:.12}));
  shadow.rotation.x=-Math.PI/2;shadow.position.y=-2.1;shadow.scale.set(1,.35,1);scene.add(shadow);
  const rings=[];[[3.4,0x8b5cf6],[4.2,0xc4b5fd],[5.1,0xa78bfa]].forEach(([rad,c],i)=>{
    const m=new THREE.Mesh(new THREE.TorusGeometry(rad,.016+i*.006,12,160),new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.7}));
    m.rotation.x=1.42+i*.05;m.rotation.y=(i-1)*.12;m.position.y=-1.75-i*.15;scene.add(m);rings.push(m)});
  const N=600,pos=new Float32Array(N*3),vel=new Float32Array(N);
  for(let i=0;i<N;i++){pos[i*3]=(Math.random()-.5)*22;pos[i*3+1]=(Math.random()-.5)*12;pos[i*3+2]=(Math.random()-.5)*12-3;vel[i]=.004+Math.random()*.01}
  const pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.BufferAttribute(pos,3));
  scene.add(new THREE.Points(pg,new THREE.PointsMaterial({color:0x8b5cf6,size:.05,transparent:true,opacity:.55,depthWrite:false})));
  scene.add(new THREE.AmbientLight(0xffffff,.85));
  const l1=new THREE.PointLight(0xc4b5fd,.9,30),l2=new THREE.PointLight(0xffffff,.7,30),key=new THREE.DirectionalLight(0xffffff,.5);
  key.position.set(0,3,8);scene.add(l1,l2,key);
  let rx=.15,ry=-.5,vx=0,vy=0,drag=false,lx=0,ly=0,idle=0,mx=0,my=0;
  const el=r.domElement;
  const down=ev=>{drag=true;lx=ev.clientX;ly=ev.clientY;idle=0;el.setPointerCapture?.(ev.pointerId)};
  const move=ev=>{const b=el.getBoundingClientRect();mx=(ev.clientX-b.left)/b.width-.5;my=(ev.clientY-b.top)/b.height-.5;if(!drag)return;vy=(ev.clientX-lx)*.008;vx=(ev.clientY-ly)*.005;lx=ev.clientX;ly=ev.clientY};
  const up=()=>{drag=false};
  el.addEventListener('pointerdown',down);el.addEventListener('pointermove',move);addEventListener('pointerup',up);
  const ro=new ResizeObserver(()=>{const w=host.clientWidth,h=host.clientHeight;r.setSize(w,h,false);cam.aspect=w/h;cam.position.z=Math.max(9.5,3.6/(.315*(w/h)));cam.updateProjectionMatrix()});ro.observe(host);
  s3={r,ro,raf:0,burst:0,cleanup:()=>{removeEventListener('pointerup',up);[front,backM].forEach(m=>{m.map.dispose();m.dispose()});pg.dispose()}};
  const t0=performance.now();
  const frame=now=>{
    const t=(now-t0)/1000;
    if(drag){ry+=vy;rx+=vx;vx=vy=0}else{ry+=vy;rx+=vx;vy*=.94;vx*=.9;idle+=1/60;if(!RM&&idle>1.2)ry+=.004;rx+=(.12-rx)*.02}
    rx=Math.max(-.9,Math.min(.9,rx));
    group.rotation.set(rx,ry,RM?0:Math.sin(t*.7)*.04);group.position.y=RM?0:Math.sin(t*1.1)*.14;
    shadow.scale.x=1-group.position.y*.3;
    if(s3.burst>0){s3.burst-=.02;group.scale.setScalar(1+Math.sin(s3.burst*Math.PI)*.12);ry+=.06*s3.burst}else group.scale.setScalar(1);
    rings.forEach((m,i)=>{m.rotation.z+=RM?0:.002*(i%2?-1:1)*(1+i*.4)});
    if(!RM){for(let i=0;i<N;i++){pos[i*3+1]+=vel[i];if(pos[i*3+1]>6)pos[i*3+1]=-6}pg.attributes.position.needsUpdate=true}
    l1.position.set(Math.cos(t*.6)*6,2+Math.sin(t*.9),4);l2.position.set(Math.cos(t*.6+Math.PI)*6,-1+Math.sin(t*.7)*1.5,4);
    cam.position.x+=(mx*1.4-cam.position.x)*.05;cam.position.y+=(-my*.9-cam.position.y)*.05;cam.lookAt(0,0,0);
    r.render(scene,cam);s3.raf=requestAnimationFrame(frame);
  };
  s3.raf=requestAnimationFrame(frame);
}

/* ---------- Phase 1: rich event details ---------- */
const MODE_LABEL={offline:'In person',online:'Online',hybrid:'Hybrid'};
const arr=v=>Array.isArray(v)?v:[];
const fmtWhen=(iso,tz)=>{try{return new Date(iso).toLocaleString('en-IN',{weekday:'long',day:'numeric',month:'long',year:'numeric',hour:'numeric',minute:'2-digit',timeZone:tz||undefined,timeZoneName:'short'})}catch(x){return new Date(iso).toLocaleString('en-IN')}};
function renderDetails(e){
  const tz=e.timezone||'Asia/Kolkata',mode=e.mode||'offline';
  $('eWhen').textContent=fmtWhen(e.starts_at,tz)+(e.ends_at?' – '+new Date(e.ends_at).toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit',timeZone:tz}):'');
  const m=$('eMode');m.textContent=MODE_LABEL[mode]||'In person';m.className='pill mode '+mode;
  $('eTags').innerHTML=arr(e.tags).map(t=>`<span class="tg2">#${esc(t)}</span>`).join('');
  if(mode==='online'){$('eWhere').textContent='Online event';$('eMap').classList.add('hide')}else $('eMap').classList.remove('hide');
  const cv=$('eCover');if(e.cover_url&&/^https:\/\//.test(e.cover_url)){cv.src=e.cover_url;cv.alt='Cover image for '+e.title;cv.classList.remove('hide');cv.onerror=()=>cv.classList.add('hide')}else cv.classList.add('hide');
  const dl=e.registration_deadline;
  $('fDeadline').classList.toggle('hide',!dl);if(dl)$('eDeadline').textContent=fmtWhen(dl,tz);
  const show=(id,on)=>$(id).classList.toggle('hide',!on);
  const ag=arr(e.agenda);show('pAgenda',ag.length);
  $('eAgenda').innerHTML=ag.map(a=>`<li><time>${esc(a.time||'')}</time><div><b>${esc(a.title||'')}</b>${a.speaker?`<small>${esc(a.speaker)}</small>`:''}${a.detail?`<small>${esc(a.detail)}</small>`:''}</div></li>`).join('');
  const sp=arr(e.speakers);show('pSpk',sp.length);
  $('eSpk').innerHTML=sp.map(p=>`<div><div class="av">${esc((p.name||'?').trim()[0]||'?').toUpperCase()}</div><div><b>${esc(p.name||'')}</b><small>${esc([p.role,p.org].filter(Boolean).join(' · '))}</small></div></div>`).join('');
  show('pElig',!!e.eligibility);$('eElig').textContent=e.eligibility||'';
  const so=arr(e.sponsors);show('pSpon',so.length);
  $('eSpon').innerHTML=so.map(x=>{const inner=`${esc(x.name||'')}${x.tier?`<em>${esc(x.tier)}</em>`:''}`;return /^https:\/\//.test(x.url||'')?`<a href="${esc(x.url)}" target="_blank" rel="noopener">${inner}</a>`:`<span>${inner}</span>`}).join('');
  const fq=arr(e.faqs);show('pFaq',fq.length);
  $('eFaq').innerHTML=fq.map(f=>`<details><summary>${esc(f.q||'')}</summary><p>${esc(f.a||'')}</p></details>`).join('');
  const md=document.querySelector('meta[name=description]')||Object.assign(document.head.appendChild(document.createElement('meta')),{name:'description'});
  md.content=(e.description||e.title).slice(0,155);
}
async function loadPrivate(e){
  const b=$('joinBtn');b.classList.add('hide');
  if(!live||!user||SAMPLE.includes(e)||(e.mode||'offline')==='offline')return;
  const {data}=await sb.from('event_private').select('online_url').eq('event_id',e.id).maybeSingle();
  if(data?.online_url&&current===e){b.href=data.online_url;b.classList.remove('hide')}
}
