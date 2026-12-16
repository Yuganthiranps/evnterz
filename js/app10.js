/* ---------- profile details (phone etc.), hackathons, organisers, team registrations ---------- */
let isOrganiser=false,orgApp=null,myDetails=null,pdRequired=false,detailsFor=null,hackReg=null,hkEv='',hkQ='',hkEditing=false;
const CC_LIST=['+971','+91','+65','+60','+66','+44','+61','+49','+33','+1'];
function splitPhone(ph){ph=String(ph||'');for(const c of CC_LIST)if(ph.startsWith(c))return[c,ph.slice(c.length)];return['+91',ph.replace(/^\+?91(?=\d{10}$)/,'')]}
const digits=v=>String(v||'').replace(/[^\d]/g,'');
const fullPhone=v=>{v=String(v||'').trim();if(v.startsWith('+'))return '+'+digits(v);const d=digits(v);return d.length===10?'+91'+d:d?'+'+d:''};
const validPhone=p=>/^\+[1-9]\d{7,14}$/.test(p)&&(!p.startsWith('+91')||/^\+91[6-9]\d{9}$/.test(p));
const hkWhen=d=>d?new Date(d).toLocaleString('en-IN',{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit',timeZone:'Asia/Kolkata'}):'';
const STATUS_TXT={registered:'Registered',shortlisted:'Shortlisted 🎉',waitlisted:'Waitlisted',rejected:'Not selected',cancelled:'Withdrawn',pending:'In review',approved:'Approved'};

/* after every data load: organiser status + profile completeness */
const _load_=load_;
load_=async function(){
  await _load_();
  if(live&&user){
    try{const [{data:o},{data:st}]=await Promise.all([sb.rpc('is_hackathon_organiser'),sb.rpc('my_organiser_status')]);isOrganiser=!!o;orgApp=st||null}catch(e){}
    if(detailsFor!==user.id){detailsFor=user.id;checkDetails()}
    if(isAdmin)sb.rpc('admin_organisers').then(({data})=>{const n=(data||[]).filter(o=>o.status==='pending').length,b=$('hackBadge');if(b){b.textContent=n;b.classList.toggle('hide',!n)}});
  }else{isOrganiser=false;orgApp=null;detailsFor=null;myDetails=null}
  $('dProfile').classList.toggle('hide',!user);
  if(!$('v-hackathons').classList.contains('hide'))drawHackathons();
};

/* ---------- profile details ---------- */
async function checkDetails(force){
  if(!live||!user)return;
  const {data}=await sb.from('user_details').select('*').eq('user_id',user.id).maybeSingle();
  myDetails=data||null;
  if(force||!myDetails?.phone)openDetails(!myDetails?.phone);
}
function openDetails(required){
  pdRequired=required;const m=user.user_metadata||{},d=myDetails||{};
  $('pdName').value=d.full_name||m.full_name||m.name||'';
  const [cc,num]=splitPhone(d.phone||(user.phone?'+'+String(user.phone).replace(/^\+/,''):''));
  $('pdCc').value=CC_LIST.includes(cc)?cc:'+91';$('pdPhone').value=num;
  $('pdCity').value=d.city||city||'';$('pdDob').value=d.dob||'';$('pdGender').value=d.gender||'';$('pdOcc').value=d.occupation||'';$('pdCollege').value=d.college||'';
  const max=new Date();max.setFullYear(max.getFullYear()-13);$('pdDob').max=max.toISOString().slice(0,10);
  document.querySelector('.pd-step').textContent=required?'One last step · Your details':'Your details';
  $('pdTitle').textContent=required?'Complete your profile':'My profile';
  $('pdSave').textContent=required?'Save and continue':'Save changes';
  $('pdX').classList.toggle('hide',required);$('pdOut').classList.toggle('hide',!required);
  $('pdMsg').textContent='';$('pdMsg').className='msg';$('pdModal').classList.remove('hide');
  setTimeout(()=>$(required&&$('pdName').value?'pdPhone':'pdName').focus(),60);
}
function closeDetails(){$('pdModal').classList.add('hide')}
$('pdForm').onsubmit=async e=>{
  e.preventDefault();
  const phone=$('pdCc').value+digits($('pdPhone').value).replace(/^0+/,'');
  if(!validPhone(phone))return msg('pdMsg',$('pdCc').value==='+91'?'Please enter a valid 10-digit Indian mobile number.':'Please enter a valid mobile number.');
  const b=$('pdSave');b.disabled=true;msg('pdMsg','Saving…',true);
  const {error}=await sb.rpc('save_my_details',{p_name:$('pdName').value.trim(),p_phone:phone,p_city:$('pdCity').value.trim()||null,p_dob:$('pdDob').value||null,
    p_gender:$('pdGender').value||null,p_occupation:$('pdOcc').value||null,p_college:$('pdCollege').value.trim()||null});
  b.disabled=false;
  if(error)return msg('pdMsg',error.message);
  myDetails={...(myDetails||{}),full_name:$('pdName').value.trim(),phone,city:$('pdCity').value.trim(),college:$('pdCollege').value.trim()};
  closeDetails();toast(pdRequired?'Profile saved.':'Profile updated.');
};
$('pdX').onclick=()=>{if(!pdRequired)closeDetails()};
$('pdModal').onclick=e=>{if(e.target.id==='pdModal'&&!pdRequired)closeDetails()};
$('pdOut').onclick=async()=>{closeDetails();detailsFor=null;try{await sb.auth.signOut()}catch(e){}go('/')};
$('editProfileBtn').onclick=()=>{if(!user){location.hash='login';return}checkDetails(true)};
$('dProfile').onclick=()=>{closeDrawer();checkDetails(true)};

/* ---------- hackathons page ---------- */
const hackEvents=()=>events.filter(e=>e.category==='Hackathon'&&!isPast(e));
function drawHackathons(){
  const list=hackEvents();$('hkCount').textContent=list.length;
  $('hkGrid').innerHTML=list.length?list.map(card).join(''):'<div class="hk-empty"><b style="color:var(--ink)">No hackathons listed yet.</b><br>College organisers are setting theirs up right now. Check back soon, or organise one yourself below.</div>';
  drawOrg();
}
$('hkBrowse').onclick=()=>$('hkList').scrollIntoView({behavior:RM?'auto':'smooth'});
$('hkOrgBtn').onclick=()=>$('hkOrg').scrollIntoView({behavior:RM?'auto':'smooth'});
function postHackathon(){try{sessionStorage.setItem('hostCat','Hackathon')}catch(e){}location.hash='host'}
function openHackAdmin(){try{sessionStorage.setItem('aTab','hackathons')}catch(e){}if(typeof aTab!=='undefined')aTab='hackathons';location.hash='admin'}
function drawOrg(){
  const box=$('hkOrg'),intro=`<h2>Organising a college hackathon?</h2><p>Apply once to become a verified hackathon organiser. Once we approve you, you can post hackathons on Evnterz (even before public posting opens on 1 January 2027), and see and shortlist every team that registers.</p>`;
  if(!user){
    box.innerHTML=intro+`<div class="hk-how" style="margin:0 0 18px"><div><i>✓</i><b>Free for colleges</b><span>No listing fees for college hackathons.</span></div><div><i>✓</i><b>Team registrations</b><span>Students sign up as teams with their idea and track.</span></div><div><i>✓</i><b>One dashboard</b><span>Shortlist, waitlist and export teams as CSV.</span></div></div>
      <button class="btn" type="button" id="hoLogin">Log in to apply</button>`;
    $('hoLogin').onclick=()=>{try{sessionStorage.setItem('after','hackathons')}catch(e){}location.hash='login'};return;
  }
  const st=orgApp?.status;
  if(isAdmin||isOrganiser){
    box.innerHTML=`<div class="hk-st ok"><span style="flex:none;width:10px;height:10px;border-radius:50%;background:#16a34a;margin-top:6px"></span><div><b>${isAdmin&&!isOrganiser?'You are an admin.':'You are a verified hackathon organiser'+(orgApp?.college?' for '+esc(orgApp.college):'')+'.'}</b><div style="font-size:14px;color:var(--mute)">Post a hackathon, then manage team registrations from your dashboard. New hackathons go live after a quick review.</div></div></div>
      <div class="arrows" style="flex-wrap:wrap;gap:8px"><button class="btn" id="hoPost" type="button">Post a hackathon</button><button class="btn ghost" id="hoTeams" type="button">${isAdmin?'Applications and teams':'Team registrations'}</button></div>`;
    $('hoPost').onclick=postHackathon;$('hoTeams').onclick=openHackAdmin;return;
  }
  if(st==='pending'&&!hkEditing){
    box.innerHTML=intro+`<div class="hk-st"><span style="flex:none;width:10px;height:10px;border-radius:50%;background:#d97706;margin-top:6px"></span><div><b>Your application is under review.</b><div style="font-size:14px;color:var(--mute)">Submitted ${esc(hkWhen(orgApp.created_at))} for ${esc(orgApp.college)}. We usually review within 48 hours and will email you the result.</div></div></div><button class="btn ghost" id="hoEdit" type="button">Edit my application</button>`;
    $('hoEdit').onclick=()=>{hkEditing=true;drawOrg()};return;
  }
  const a=orgApp||{},d=myDetails||{},m=user.user_metadata||{};
  box.innerHTML=intro+(st==='rejected'?`<div class="hk-st no"><span style="flex:none;width:10px;height:10px;border-radius:50%;background:#dc2626;margin-top:6px"></span><div><b>We couldn't approve your last application.</b>${a.review_note?`<div style="font-size:14px">Reason: ${esc(a.review_note)}</div>`:''}<div style="font-size:14px;color:var(--mute)">Update your details below and apply again.</div></div></div>`:'')+
  `<form id="hoForm" class="pd" style="max-width:720px">
    <div class="two"><label>Your full name<input id="hoName" required maxlength="80" value="${esc(a.full_name||d.full_name||m.full_name||m.name||'')}"></label>
      <label>Your role<select id="hoRole"><option>Faculty coordinator</option><option>Student coordinator</option><option>Club or chapter lead</option><option>Head of department</option><option>Placement or innovation cell</option><option>Other</option></select></label></div>
    <div class="two"><label>College or institution<input id="hoCollege" required maxlength="160" placeholder="Anna University, Chennai" value="${esc(a.college||d.college||'')}"></label>
      <label>Club or department <small>(optional)</small><input id="hoClub" maxlength="120" placeholder="IEEE Student Branch, CSE dept." value="${esc(a.club||'')}"></label></div>
    <div class="two"><label>Official college email <small>(recommended)</small><input id="hoEmail" type="email" maxlength="160" placeholder="you@college.edu.in" value="${esc(a.official_email||'')}"></label>
      <label>Mobile number<input id="hoPhone" required inputmode="tel" placeholder="+91 98765 43210" value="${esc(a.phone||d.phone||'')}"></label></div>
    <div class="two"><label>City<input id="hoCity" list="allCities" maxlength="60" value="${esc(a.city||d.city||city||'')}"></label>
      <label>College or club website <small>(optional)</small><input id="hoWeb" type="url" placeholder="https://…" value="${esc(a.website||'')}"></label></div>
    <label>Tell us about the hackathon you're planning<textarea id="hoAbout" rows="3" maxlength="1000" placeholder="Name, expected dates, number of teams, themes">${esc(a.about||'')}</textarea></label>
    <label style="display:flex;gap:10px;align-items:flex-start;font-weight:400"><input type="checkbox" id="hoOk" required style="width:auto;margin-top:4px"> I confirm I'm authorised by my institution to organise this event, and the details above are correct.</label>
    <button class="btn" id="hoSave">${st?'Resubmit application':'Apply as hackathon organiser'}</button>
    <div class="msg" id="hoMsg"></div>
  </form>`;
  if(a.designation)$('hoRole').value=a.designation;
  $('hoForm').onsubmit=async e=>{
    e.preventDefault();const phone=fullPhone($('hoPhone').value);
    if(!validPhone(phone))return msg('hoMsg','Please enter a valid mobile number with country code, like +91 98765 43210.');
    const web=$('hoWeb').value.trim();if(web&&!/^https:\/\//.test(web))return msg('hoMsg','The website must start with https://');
    const b=$('hoSave');b.disabled=true;msg('hoMsg','Sending…',true);
    const {data,error}=await sb.rpc('apply_hackathon_organiser',{p:{full_name:$('hoName').value.trim(),designation:$('hoRole').value,college:$('hoCollege').value.trim(),club:$('hoClub').value.trim(),
      official_email:$('hoEmail').value.trim(),phone,city:$('hoCity').value.trim(),website:web,about:$('hoAbout').value.trim()}});
    b.disabled=false;if(error)return msg('hoMsg',error.message);
    hkEditing=false;const {data:st2}=await sb.rpc('my_organiser_status');orgApp=st2||null;isOrganiser=data?.status==='approved';
    toast('Application sent. We will email you once it is reviewed.');drawOrg();$('hkOrg').scrollIntoView({behavior:RM?'auto':'smooth'});
  };
}

/* ---------- host form: hackathon fields ---------- */
function syncHackBox(){
  const on=$('hCat').value==='Hackathon';$('hHackBox').classList.toggle('hide',!on);
  $('hPrice').closest('label').classList.toggle('hide',on);
  const t=document.querySelector('.rep[data-kind="tickets"]');if(t)t.classList.toggle('hide',on);
  $('hCap').placeholder=on?'Max teams, e.g. 100':'200';
}
function hostHackMode(){
  const sel=$('hCat');let want=null;try{want=sessionStorage.getItem('hostCat');sessionStorage.removeItem('hostCat')}catch(e){}
  const only=!isAdmin&&Date.now()<HOST_OPEN&&isOrganiser&&!editingId,may=isAdmin||isOrganiser;
  [...sel.options].forEach(o=>{if(o.value==='Hackathon'){o.hidden=!may;o.disabled=!may}else o.disabled=only});
  if(want&&may||only)sel.value='Hackathon';
  if(sel.value==='Hackathon'&&!may)sel.value=CATS[0];
  syncHackBox();preview();
}
$('hCat').addEventListener('change',()=>{syncHackBox()});
const _hostRow=hostRow;
hostRow=function(){
  const r=_hostRow();
  if(r.category==='Hackathon'){
    const n=v=>{const x=parseInt(v,10);return Number.isFinite(x)?Math.min(10,Math.max(1,x)):null};
    r.price_inr=0;r.tickets=[];
    r.hackathon={college:$('hkCollege').value.trim()||null,team_min:n($('hkMin').value)||1,team_max:n($('hkMax').value)||4,prize:$('hkPrize').value.trim()||null,
      submission_deadline:$('hkSubmit').value?new Date($('hkSubmit').value).toISOString():null,
      tracks:[...new Set($('hkTracks').value.split(',').map(t=>t.trim()).filter(Boolean))].slice(0,12),perks:$('hkPerks').value.trim()||null,judging:$('hkJudge').value.trim()||null};
  }else r.hackathon=null;
  return r;
};
const _validateRow=validateRow;
validateRow=function(r){
  const bad=_validateRow(r);if(bad)return bad;
  if(r.category==='Hackathon'){
    if(!isAdmin&&!isOrganiser)return 'Only verified hackathon organisers can post hackathons. Apply on the Hackathons page.';
    if(r.hackathon.team_min>r.hackathon.team_max)return 'The minimum team size cannot be more than the maximum.';
  }else if(!isAdmin&&!editingId&&Date.now()<HOST_OPEN)return 'Event posting opens on 1 January 2027. Right now only hackathons can be posted, by verified organisers.';
  return null;
};
const _editEvent=editEvent;
editEvent=async function(id){
  const r=await _editEvent(id);const e=findEvent(id)||mineAll.find(x=>x.id===id),h=e?.hackathon||{};
  const set=(k,v)=>{const el=$(k);if(el)el.value=v??''};
  set('hkCollege',h.college);set('hkMin',h.team_min||2);set('hkMax',h.team_max||4);set('hkPrize',h.prize);set('hkSubmit',h.submission_deadline?toLocalInput(h.submission_deadline):'');
  set('hkTracks',(h.tracks||[]).join(', '));set('hkPerks',h.perks);set('hkJudge',h.judging);
  syncHackBox();return r;
};
const _stopEditing=stopEditing;
stopEditing=function(){_stopEditing();syncHackBox()};

/* ---------- event page ---------- */
const _renderDetails=renderDetails;
renderDetails=function(e){_renderDetails(e);drawHackPanel(e)};
function drawHackPanel(e){
  const box=$('pHack');if(e.category!=='Hackathon'){box.classList.add('hide');box.innerHTML='';return}
  const h=e.hackathon||{},min=h.team_min||1,max=h.team_max||4;
  const cells=[['Team size',min===max?`${min} members`:`${min}–${max} members`],['Prize pool',h.prize],['Teams registered','<span id="hkTeams">…</span>'],['Host college',h.college],['Submissions close',h.submission_deadline?hkWhen(h.submission_deadline)+' IST':null],['Perks',h.perks]].filter(c=>c[1]);
  box.innerHTML=`<h3>Hackathon details</h3><div class="hk-grid">${cells.map(([k,v])=>`<div><span>${k}</span><b>${k==='Teams registered'?v:esc(v)}</b></div>`).join('')}</div>`+
    (h.tracks?.length?`<div class="hk-chips">${h.tracks.map(t=>`<span>${esc(t)}</span>`).join('')}</div>`:'')+
    (h.judging?`<p style="margin:12px 0 0;white-space:pre-line"><b>Judging:</b> ${esc(h.judging)}</p>`:'');
  box.classList.remove('hide');
  if(live&&!SAMPLE.includes(e))sb.rpc('hackathon_team_count',{eid:e.id}).then(({data})=>{const t=$('hkTeams');if(t&&current===e)t.textContent=data??0});
}
const _refreshSide=refreshSide;
refreshSide=async function(){
  await _refreshSide();
  const e=current;if(!e||e.category!=='Hackathon'||SAMPLE.includes(e))return;
  let reg=null,n=0;
  if(live){const calls=[sb.rpc('hackathon_team_count',{eid:e.id})];if(user)calls.push(sb.rpc('my_hackathon_registration',{eid:e.id}));
    const [c,r]=await Promise.all(calls);n=c?.data||0;reg=r?.data||null}
  if(current!==e)return;hackReg=reg;
  const cap=e.capacity,full=cap&&n>=cap,ended=isPast(e),closed=e.registration_deadline&&new Date(e.registration_deadline)<Date.now();
  const going=`${n} ${n===1?'team':'teams'} registered`;$('sGoing').textContent=going;$('cGoing').textContent=going;
  $('sBar').style.width=cap?Math.min(100,n/cap*100)+'%':(n?'100%':'0');$('sLeft').textContent=cap?(full?'All team slots taken':`${cap-n} of ${cap} team slots left`):'Open registration';
  for(const k of ['sPrice','cPrice'])$(k).textContent='Free registration';
  $('tTypes').innerHTML='';$('cancelBtn').classList.add('hide');
  if((e.status||'approved')!=='approved'||ended)return;
  const active=reg&&reg.status!=='cancelled';let label,act='',dis=false;
  if(active){label=`Team ${reg.team_name} · ${STATUS_TXT[reg.status]||reg.status}`;act=closed?'':'hackedit';dis=closed}
  else if(closed){label='Registration closed';dis=true}
  else if(full){label='All team slots taken';dis=true}
  else{label='Register your team';act='hack'}
  for(const b of [$('regBtn'),$('regBtn2')]){b.textContent=label;b.disabled=dis;b.dataset.act=act}
  if(active&&!closed)$('sDeadline').textContent='Tap your team to edit members or withdraw.';
};
function hackClick(){
  const a=this.dataset.act;
  if(a==='hack'||a==='hackedit'){if(!user){try{sessionStorage.setItem('after','event-'+current.id)}catch(x){}location.hash='login';return}return openTeamForm(current)}
  return toggleReg.call(this);
}
$('regBtn').onclick=hackClick;$('regBtn2').onclick=hackClick;

function memberRow(m={}){return `<div class="m"><input placeholder="Teammate name" maxlength="80" data-k="name" value="${esc(m.name||'')}" aria-label="Teammate name"><input type="email" placeholder="Teammate email" maxlength="120" data-k="email" value="${esc(m.email||'')}" aria-label="Teammate email"><button type="button" class="rm" aria-label="Remove teammate">×</button></div>`}
function syncMemberBtn(){const e=current,max=(e?.hackathon?.team_max)||4;$('hrAdd').classList.toggle('hide',$('hrMembers').children.length>=max-1)}
function openTeamForm(e){
  const h=e.hackathon||{},min=h.team_min||1,max=h.team_max||4,r=hackReg&&hackReg.status!=='cancelled'?hackReg:null,d=myDetails||{},m=user.user_metadata||{};
  $('hrEv').textContent=e.title;$('hrTitle').textContent=r?'Your team':'Register your team';
  $('hrSize').textContent=min===max?`(teams of ${min} including you)`:`(teams of ${min}–${max} including you)`;
  const tracks=h.tracks||[];$('hrTrack').innerHTML='<option value="">'+(tracks.length?'Choose a track':'Open track')+'</option>'+tracks.map(t=>`<option>${esc(t)}</option>`).join('');
  $('hrTrack').closest('label').classList.toggle('hide',!tracks.length);
  $('hrTeam').value=r?.team_name||'';$('hrTrack').value=r?.track||'';$('hrLead').value=r?.leader_name||d.full_name||m.full_name||m.name||'';
  $('hrPhone').value=r?.leader_phone||d.phone||'';$('hrCollege').value=r?.college||d.college||h.college||'';$('hrYear').value=r?.year_of_study||'';
  $('hrIdea').value=r?.idea||'';$('hrGit').value=r?.github||'';
  const mem=r?.members?.length?r.members:Array.from({length:Math.max(0,min-1)},()=>({}));
  $('hrMembers').innerHTML=mem.map(memberRow).join('');syncMemberBtn();
  $('hrSave').textContent=r?'Save changes':'Register team';$('hrCancel').classList.toggle('hide',!r);delete $('hrCancel').dataset.sure;$('hrCancel').textContent='Withdraw my team';
  $('hrMsg').textContent='';$('hrMsg').className='msg';$('hrModal').classList.remove('hide');setTimeout(()=>$(r?'hrLead':'hrTeam').focus(),60);
}
function closeTeamForm(){$('hrModal').classList.add('hide')}
$('hrX').onclick=closeTeamForm;$('hrModal').onclick=e=>{if(e.target.id==='hrModal')closeTeamForm()};
$('hrAdd').onclick=()=>{$('hrMembers').insertAdjacentHTML('beforeend',memberRow());syncMemberBtn();$('hrMembers').lastElementChild.querySelector('input').focus()};
$('hrMembers').onclick=e=>{if(e.target.classList.contains('rm')){e.target.closest('.m').remove();syncMemberBtn()}};
$('hrForm').onsubmit=async ev=>{
  ev.preventDefault();const e=current;if(!e)return;const h=e.hackathon||{},min=h.team_min||1,max=h.team_max||4;
  const members=[...$('hrMembers').children].map(r=>({name:r.querySelector('[data-k=name]').value.trim(),email:r.querySelector('[data-k=email]').value.trim().toLowerCase()})).filter(x=>x.name||x.email);
  if(members.some(x=>!x.name))return msg('hrMsg','Add a name for every teammate, or remove the empty row.');
  if(members.some(x=>x.email&&!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(x.email)))return msg('hrMsg','One of the teammate emails does not look right.');
  const size=members.length+1;if(size<min||size>max)return msg('hrMsg',`Teams need ${min===max?min:min+' to '+max} members including you. You have ${size}.`);
  const phone=fullPhone($('hrPhone').value);if(!validPhone(phone))return msg('hrMsg','Please enter a valid mobile number, like +91 98765 43210.');
  const git=$('hrGit').value.trim();if(git&&!/^https:\/\//.test(git))return msg('hrMsg','The GitHub or portfolio link must start with https://');
  const b=$('hrSave');b.disabled=true;msg('hrMsg','Saving…',true);
  const wasNew=!(hackReg&&hackReg.status!=='cancelled');
  const {error}=await sb.rpc('register_hackathon',{eid:e.id,p:{team_name:$('hrTeam').value.trim(),leader_name:$('hrLead').value.trim(),leader_phone:phone,college:$('hrCollege').value.trim(),
    year_of_study:$('hrYear').value,members,idea:$('hrIdea').value.trim(),track:$('hrTrack').value,github:git}});
  b.disabled=false;if(error)return msg('hrMsg',error.message);
  closeTeamForm();toast(wasNew?'Your team is registered. A confirmation email is on its way.':'Team details saved.');
  await refreshSide();drawHackPanel(e);
};
$('hrCancel').onclick=async()=>{
  const b=$('hrCancel');if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Tap again to withdraw your team';return}
  const {error}=await sb.rpc('cancel_hackathon_registration',{eid:current.id});if(error)return msg('hrMsg',error.message);
  closeTeamForm();toast('Your team has been withdrawn.');await refreshSide();drawHackPanel(current);
};
document.addEventListener('keydown',ev=>{if(ev.key==='Escape'){closeTeamForm();if(!pdRequired)closeDetails()}});

/* ---------- admin: organiser applications + team registrations ---------- */
function syncHackTab(){const t=$('hackTab');if(t)t.classList.toggle('hide',!(isAdmin||isOrganiser||(aData?.events||[]).some(e=>e.category==='Hackathon')))}
const _drawAdmin=drawAdmin;
drawAdmin=function(){
  try{const t=sessionStorage.getItem('aTab');if(t){sessionStorage.removeItem('aTab');aTab=t}}catch(e){}
  syncHackTab();
  if(aTab!=='hackathons')return _drawAdmin();
  document.querySelectorAll('[data-at]').forEach(b=>b.classList.toggle('on',b.dataset.at==='hackathons'));
  $('aStats').classList.add('hide');$('aPane').innerHTML='<div id="hkAdm"><p class="msg">Loading hackathon data…</p></div>';loadHackAdmin();
};
async function loadHackAdmin(){
  const box=$('hkAdm');if(!box)return;
  if(!live){box.innerHTML='<div class="empty">Hackathon applications and teams show here on the live site.</div>';return}
  const [o,r]=await Promise.all([isAdmin?sb.rpc('admin_organisers'):Promise.resolve({data:[]}),sb.rpc('hackathon_registrations_list',{eid:null})]);
  if(o.error||r.error){box.innerHTML=`<p class="msg err">${esc((o.error||r.error).message)}</p>`;return}
  const orgs=o.data||[],teams=r.data||[];if(!$('hkAdm'))return;
  const pend=orgs.filter(x=>x.status==='pending').length,bd=$('hackBadge');if(bd){bd.textContent=pend;bd.classList.toggle('hide',!pend)}
  const evs=[...new Map(teams.map(t=>[t.event_id,t.event_title])).entries()];
  const q=hkQ.toLowerCase(),rows=teams.filter(t=>(!hkEv||t.event_id===hkEv)&&(!q||[t.team_name,t.leader_name,t.leader_email,t.leader_phone,t.college,t.track,(t.members||[]).map(m=>m.name+' '+m.email).join(' ')].join(' ').toLowerCase().includes(q)));
  const cnt=s=>rows.filter(t=>t.status===s).length,people=rows.filter(t=>t.status!=='cancelled').reduce((a,t)=>a+1+(t.members||[]).length,0);
  const orgHtml=isAdmin?`<div class="sh" style="margin-top:6px"><div><h2 style="font-size:20px">Organiser applications ${pend?`<span class="cnt">${pend}</span>`:''}</h2><p>College event organisers who want to post hackathons</p></div><a class="btn ghost sm" href="/hackathons" style="text-decoration:none">Open Hackathons page</a></div>`+
    (orgs.length?orgs.map(x=>`<div class="orgc"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><b style="font-size:16px">${esc(x.full_name)} <span style="font-weight:400;color:var(--mute)">· ${esc(x.designation||'')}</span></b><span class="hstat ${esc(x.status)}">${esc(STATUS_TXT[x.status]||x.status)}</span></div>
      <div><b>${esc(x.college)}</b>${x.club?' · '+esc(x.club):''}${x.city?' · '+esc(x.city):''}</div>
      <div class="meta">${esc(x.email)}${x.official_email&&x.official_email!==x.email?` · official: ${esc(x.official_email)}`:''} · <a href="tel:${esc(x.phone)}">${esc(x.phone)}</a>${x.website?` · <a href="${esc(x.website)}" target="_blank" rel="noopener">website</a>`:''} · applied ${esc(hkWhen(x.created_at))}${x.hackathons?` · ${x.hackathons} hackathon${x.hackathons>1?'s':''} posted`:''}</div>
      ${x.about?`<div style="font-size:14px;white-space:pre-line">${esc(x.about)}</div>`:''}${x.review_note?`<div class="meta">Note: ${esc(x.review_note)}</div>`:''}
      <div class="arrows" style="gap:8px;flex-wrap:wrap;margin-top:4px">${x.status!=='approved'?`<button class="btn sm" data-org="${esc(x.user_id)}" data-d="approved">Approve</button>`:''}${x.status!=='rejected'?`<button class="btn ghost sm" data-org="${esc(x.user_id)}" data-d="rejected">${x.status==='approved'?'Revoke':'Reject'}</button>`:''}</div></div>`).join(''):'<div class="empty">No organiser applications yet.</div>'):'';
  box.innerHTML=orgHtml+`<div class="sh" style="margin-top:22px"><div><h2 style="font-size:20px">Team registrations</h2><p>${rows.length} ${rows.length===1?'team':'teams'} · ${people} participants · ${cnt('shortlisted')} shortlisted · ${cnt('waitlisted')} waitlisted</p></div>${rows.length?'<button class="btn ghost sm" id="hkCsv">Copy as CSV</button>':''}</div>
    <div class="afilter"><input id="hkQ" placeholder="Search team, leader, college or phone" value="${esc(hkQ)}" aria-label="Search teams"><select id="hkEvSel" aria-label="Filter by hackathon"><option value="">All hackathons</option>${evs.map(([id,t])=>`<option value="${esc(id)}" ${id===hkEv?'selected':''}>${esc(t)}</option>`).join('')}</select></div>`+
    (rows.length?`<div class="scroll"><table class="stack"><thead><tr><th>Team</th><th>Leader</th><th>College</th><th>Members</th><th>Track and idea</th><th>Registered</th><th>Status</th></tr></thead><tbody>${rows.map(t=>`<tr>
      <td><b>${esc(t.team_name)}</b><div class="meta" style="font-size:12px;color:var(--mute)">${esc(t.event_title)}</div></td>
      <td>${esc(t.leader_name)}<div style="font-size:12px"><a href="tel:${esc(t.leader_phone)}">${esc(t.leader_phone)}</a><br>${esc(t.leader_email||'')}</div></td>
      <td>${esc(t.college||'—')}${t.year_of_study?`<div style="font-size:12px;color:var(--mute)">${esc(t.year_of_study)}</div>`:''}</td>
      <td>${1+(t.members||[]).length}<div style="font-size:12px;color:var(--mute)">${(t.members||[]).map(m=>esc(m.name)+(m.email?` &lt;${esc(m.email)}&gt;`:'')).join('<br>')}</div></td>
      <td>${t.track?`<b>${esc(t.track)}</b><br>`:''}<span style="font-size:13px">${esc((t.idea||'').slice(0,160))}${(t.idea||'').length>160?'…':''}</span>${t.github?`<br><a href="${esc(t.github)}" target="_blank" rel="noopener" style="font-size:12px">GitHub / portfolio</a>`:''}</td>
      <td style="white-space:nowrap">${esc(hkWhen(t.created_at))}</td>
      <td>${t.status==='cancelled'?'<span class="hstat cancelled">Withdrawn</span>':`<select data-reg="${esc(t.id)}" aria-label="Team status">${['registered','shortlisted','waitlisted','rejected'].map(s=>`<option value="${s}" ${t.status===s?'selected':''}>${STATUS_TXT[s].replace(' 🎉','')}</option>`).join('')}</select>`}</td></tr>`).join('')}</tbody></table></div>`
     :`<div class="empty">${teams.length?'No teams match your search.':'No team registrations yet. They appear here as soon as students register.'}</div>`);
  const qi=$('hkQ');qi.oninput=()=>{hkQ=qi.value;const p=qi.selectionStart;loadHackAdmin().then(()=>{const n=$('hkQ');if(n){n.focus();n.setSelectionRange(p,p)}})};
  $('hkEvSel').onchange=e=>{hkEv=e.target.value;loadHackAdmin()};
  const c=$('hkCsv');if(c)c.onclick=async()=>{
    const head=['hackathon','team','status','leader','leader_phone','leader_email','college','year','members','track','idea','github','registered'];
    const csv=head.join(',')+'\n'+rows.map(t=>[t.event_title,t.team_name,t.status,t.leader_name,t.leader_phone,t.leader_email,t.college,t.year_of_study,(t.members||[]).map(m=>m.name+(m.email?' <'+m.email+'>':'')).join('; '),t.track,t.idea,t.github,t.created_at].map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(',')).join('\n');
    try{await navigator.clipboard.writeText(csv);toast('Copied '+rows.length+' teams as CSV.')}catch(x){toast('Could not copy here.')}};
  box.onchange=async e=>{const s=e.target.closest('[data-reg]');if(!s)return;const {error}=await sb.rpc('set_registration_status',{rid:s.dataset.reg,new_status:s.value});toast(error?error.message:'Team marked as '+STATUS_TXT[s.value].replace(' 🎉','').toLowerCase()+'.')};
  box.onclick=async e=>{
    const b=e.target.closest('[data-org]');if(!b)return;const d=b.dataset.d;let note=null;
    if(d==='rejected'){note=prompt('Reason (optional, shared with the applicant by email):','');if(note===null)return}
    b.disabled=true;const {error}=await sb.rpc('review_organiser',{uid:b.dataset.org,decision:d,note});
    if(error){b.disabled=false;return toast(error.message)}
    toast(d==='approved'?'Approved. They have been emailed and can post hackathons now.':'Updated. The applicant has been emailed.');loadHackAdmin();
  };
}

/* ---------- homepage slider ---------- */
(function(){
  const track=$('slTrack');if(!track)return;
  let n=track.children.length;const dots=[...$('slDots').children];let i=0,timer=null,x0=null;
  function show(k){i=(k+n)%n;track.style.transform=`translateX(${-100*i}%)`;
    dots.forEach((d,j)=>d.setAttribute('aria-selected',j===i));
    [...track.children].forEach((s,j)=>{s.setAttribute('aria-hidden',j!==i);s.querySelectorAll('a,button,input').forEach(el=>el.tabIndex=j===i?0:-1)})}
  function play(){stop();if(!RM)timer=setInterval(()=>show(i+1),6000)}
  function stop(){clearInterval(timer);timer=null}
  $('slPrev').onclick=()=>{show(i-1);play()};$('slNext').onclick=()=>{show(i+1);play()};
  dots.forEach((d,j)=>d.onclick=()=>{show(j);play()});
  const sl=$('sl');sl.addEventListener('mouseenter',stop);sl.addEventListener('mouseleave',play);sl.addEventListener('focusin',stop);sl.addEventListener('focusout',play);
  sl.addEventListener('touchstart',e=>{x0=e.touches[0].clientX;stop()},{passive:true});
  sl.addEventListener('touchend',e=>{if(x0!==null){const dx=e.changedTouches[0].clientX-x0;if(Math.abs(dx)>40)show(i+(dx<0?1:-1));x0=null}play()});
  document.addEventListener('visibilitychange',()=>document.hidden?stop():play());
  track.querySelector('[data-sl=org]').addEventListener('click',()=>setTimeout(()=>{const o=$('hkOrg');if(o)o.scrollIntoView({behavior:RM?'auto':'smooth'})},250));
  const d=Math.ceil((Date.parse('2027-01-01T00:00:00+05:30')-Date.now())/864e5);
  if(d<=0){const k=[...track.children].findIndex(x=>x.classList.contains('s3'));if(k>-1){track.children[k].remove();dots[k].remove();dots.splice(k,1);n--}}else $('slDays').textContent=d===1?'Opens tomorrow!':d+' days to go.';
  $('slRemind').onclick=()=>{if(typeof showBeta==='function')showBeta()};
  track.querySelectorAll('[data-slc]').forEach(b=>b.onclick=()=>{cat=b.dataset.slc;render();goAll()});
  const t2=$('slTrack2');if(t2)t2.onclick=()=>$('baTrack').click();
  $('jobForm').onsubmit=async e=>{
    e.preventDefault();const email=$('jobEmail').value.trim().toLowerCase(),m=$('jobMsg');
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)){m.textContent='Please enter a valid email.';return}
    const b=e.target.querySelector('button');b.disabled=true;
    try{if(live){const {error}=await sb.rpc('join_job_alerts',{p_email:email,p_city:city||null});if(error)throw error}
      m.textContent="Thanks. We'll email you when job openings go live.";$('jobEmail').value=''}
    catch(x){m.textContent='Could not save that just now. Please try again.'}
    b.disabled=false;
  };
  show(0);play();
})();

/* admin launch tab: job alert sign-ups */
const _loadLaunchList=loadLaunchList;
loadLaunchList=async function(){
  await _loadLaunchList();const box=$('lList');if(!box||!live||!isAdmin)return;
  const {data,error}=await sb.rpc('job_alert_list');if(error||!$('lList'))return;const rows=data||[];
  box.insertAdjacentHTML('beforeend',`<div class="sh" style="margin-top:26px"><div><h2 style="font-size:20px">Job openings alerts</h2><p>${rows.length} ${rows.length===1?'person wants':'people want'} an email when jobs go live</p></div>${rows.length?'<button class="btn ghost sm" id="jaCsv">Copy emails</button>':''}</div>`+
    (rows.length?`<div class="scroll"><table class="stack"><thead><tr><th>Email</th><th>City</th><th>Joined</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r.email)}</td><td>${esc(r.city||'—')}</td><td>${esc(hkWhen(r.created_at))}</td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">No sign-ups yet.</div>'));
  const b=$('jaCsv');if(b)b.onclick=async()=>{try{await navigator.clipboard.writeText('email,city,joined\n'+rows.map(r=>[r.email,r.city||'',r.created_at].join(',')).join('\n'));toast('Copied '+rows.length+' emails.')}catch(x){toast('Could not copy here.')}};
};

/* ---------- hero: ticket stack ---------- */
let heroKey='';
function tkQr(seed){let h=hsh(String(seed)),cells='';const n=9;
  for(let r=0;r<n;r++)for(let c=0;c<n;c++){const finder=(r<3&&c<3)||(r<3&&c>5)||(r>5&&c<3);
    h=(h*1103515245+12345)>>>0;if(finder?!(r%2===1&&c%2===1&&(r===1||r===7)&&(c===1||c===7)):(h>>>16)%2)cells+=`<rect x="${c}" y="${r}" width="1" height="1"/>`}
  return `<svg class="tk-qr" viewBox="-0.5 -0.5 10 10" fill="#1f1633" shape-rendering="crispEdges">${cells}</svg>`}
function tkHtml(e,i){
  const h=hsh(e.id||e.title),p=PAL[h%PAL.length],d=new Date(e.starts_at);
  const img=e.cover_url&&/^https:\/\//.test(e.cover_url)?`<img src="${esc(e.cover_url)}" alt="" loading="lazy" onerror="this.remove()">`:'';
  const bl=[0,1,2].map(k=>{const s=60+(h>>>(k*3))%120;return `<span class="bl" style="width:${s}px;height:${s}px;left:${(h>>>(k*5))%80}%;top:${(h>>>(k*4+2))%70}%"></span>`}).join('');
  const price=e.price_inr>0?'₹'+Number(e.price_inr).toLocaleString('en-IN'):'Free';
  const where=(e.mode==='online')?'Online':e.city||'—';
  return `<div class="tk t${i+1}"><div class="tk-art ${p[2]?'lt':''}" style="--p:linear-gradient(${150+h%60}deg,${p[0]},${p[1]})">${bl}<span class="k">${esc((e.category||'Event').toUpperCase())}</span><span class="pt">${esc(e.title)}</span>${img}</div>
    <div class="tk-tear"></div><div class="tk-stub"><div><small>Date</small><b>${esc(d.toLocaleDateString('en-IN',{day:'numeric',month:'short'}))}</b></div><div><small>Price</small><b>${esc(price)}</b></div>${tkQr(e.id||e.title)}<div class="tk-admit">ADMIT ONE · ${esc(where)}</div></div></div>`;
}
function heroTickets(list){
  const real=(list||[]).filter(e=>!isPast(e)&&!SAMPLE.includes(e)),pick=[...real.filter(e=>e.featured),...real.filter(e=>!e.featured)];
  const wk=d=>new Date(Date.now()+d*864e5).toISOString(),ph=[{id:'ph-music',title:'Your next big night out',category:'Music',starts_at:wk(9),price_inr:0,city:city||'Your city'},{id:'ph-hack',title:'Build it in 24 hours',category:'Hackathon',starts_at:wk(16),price_inr:0,city:city||'Your city'},{id:'ph-run',title:'Sunrise run with your crew',category:'Sports',starts_at:wk(5),price_inr:0,city:city||'Your city'}];
  const src=[...pick,...ph].slice(0,3);
  const cities=new Set(events.filter(e=>!isPast(e)&&e.mode!=='online').map(e=>e.city).filter(Boolean));
  $('hsEv').textContent=events.filter(e=>!isPast(e)).length;$('hsCity').textContent=Math.max(cities.size,1);
  const n=events.filter(e=>!isPast(e)).length;$('hLive').innerHTML=n?`Live now · <b>${n}</b> ${n===1?'event':'events'} to book`:'Live now · fresh events to book';
  const key=src.map(e=>e.id).join();if(key===heroKey)return;heroKey=key;
  const order=[src[1],src[2],src[0]].filter(Boolean);
  $('fan').innerHTML=order.map(e=>tkHtml(e,src.indexOf(e))).join('')+
    `<div class="hbg hbg1"><em>✅</em><div>Booked! 2 passes<small>QR pass sent to your phone</small></div></div>
     <div class="hbg hbg2"><em>⚡</em><div>Instant entry<small>Scan at the door</small></div></div>
     <div class="hbg hbg3"><em>🔥</em><div>Selling fast<small>Grab your seat</small></div></div>`;
}

/* ---------- book / apply section ---------- */
const BOOK_EMOJI={Music:'🎵',Comedy:'😂',Sports:'🏃',Workshops:'🛠️',Tech:'💻',Startups:'🚀',Networking:'🤝','Food & Drink':'🍽️',Arts:'🎨'};
function drawBookTiles(){
  const box=$('bookTiles');if(!box)return;const list=events.filter(e=>!isPast(e));
  const cats=['College Culturals',...CATS.filter(c=>c!=='Hackathon'&&c!=='College Culturals')],cnt=n=>n?n+(n===1?' event':' events'):'No events yet';
  const ic=p=>`<span class="bt-ic"><svg viewBox="0 0 24 24">${p}</svg></span>`;
  box.innerHTML=`<button class="bt all ${cat==='All'?'on':''}" data-c="All">${ic('<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>')}<div>All events<small>${cnt(list.length)}</small></div></button>`+
    cats.map(c=>`<button class="bt ${cat===c?'on':''}" data-c="${esc(c)}">${ic(CAT_IC[c]||'')}<div>${esc(c)}<small>${cnt(list.filter(e=>e.category===c).length)}</small></div></button>`).join('');
}
const _render=render;
render=function(){_render.apply(this,arguments);drawBookTiles()};
if($('baJobs'))$('baJobs').onclick=()=>{const t=$('slTrack');if(t){const d=$('slDots').children[2];if(d)d.click();$('sl').scrollIntoView({behavior:RM?'auto':'smooth'});setTimeout(()=>$('jobEmail').focus(),500)}};
if($('baOrg'))$('baOrg').addEventListener('click',()=>setTimeout(()=>{const o=$('hkOrg');if(o)o.scrollIntoView({behavior:RM?'auto':'smooth'})},250));

if($('baAll'))$('baAll').onclick=()=>{cat='All';render();goAll()};

/* ---------- college cultural bookings: tracking ---------- */
if($('baTrack'))$('baTrack').onclick=()=>{if(!user){try{sessionStorage.setItem('after','mine')}catch(e){}location.hash='login';return}location.hash='mine'};
const BOOK_EMOJI2=null;
function trackerHtml(e){
  const r=regs.get(e.id);if(!r)return '';
  const order=(typeof myOrders!=='undefined'?myOrders:[]).find(o=>o.event_id===e.id&&o.status!=='pending');
  const d=x=>x?new Date(x).toLocaleDateString('en-IN',{day:'numeric',month:'short'}):'';
  const cancelled=order&&/cancel|refund/.test(order.status);
  const past=new Date(e.starts_at)<Date.now(),inn=!!r.checked_in_at;
  const steps=[['Booked',d(r.created_at),true],['Pass ready',order&&order.status==='paid'?'Paid':'Free entry',!cancelled],['Event day',d(e.starts_at),past||inn],['Checked in',inn?d(r.checked_in_at):'At the door',inn]];
  const status=cancelled?'Cancelled':inn?'Attended':past?'Event over':'Upcoming';
  return `<div class="trk"><div class="trk-h"><span>Booking status</span><b>${status}</b></div><ol>${steps.map(([t,sub,ok])=>`<li class="${ok?'done':''}">${t}<small>${esc(sub)}</small></li>`).join('')}</ol></div>`;
}
const _render2=render;
render=function(){
  _render2.apply(this,arguments);
  const g=$('gReg');if(!g||!user)return;
  [...g.children].forEach(w=>{const c=w.querySelector('.card');if(!c||w.querySelector('.trk'))return;const e=findEvent(c.dataset.id)||mineAll.find(x=>String(x.id)===c.dataset.id);if(e)c.insertAdjacentHTML('afterend',trackerHtml(e))});
};

/* ---------- offline door check-in ---------- */
const OFF_G='evz_offline_guests',OFF_Q='evz_checkin_queue';
const offGet=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}};
const offSet=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
function saveOfflineGuests(){
  if(!aData?.guests?.length)return;
  offSet(OFF_G,{at:Date.now(),list:aData.guests.map(g=>({pass_code:g.pass_code,guest:g.guest,email:g.email,event_id:g.event_id,event_title:g.event_title,checked_in_at:g.checked_in_at}))});
}
function offlineStatusHtml(){
  const q=offGet(OFF_Q,[]),c=offGet(OFF_G,null),on=navigator.onLine;
  const when=c?new Date(c.at).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}):'';
  return `<div class="offbar ${on?'on':'off'}"><span class="dot"></span><div><b>${on?'Online':'Offline mode'}</b><span>${on?(q.length?`${q.length} offline ${q.length===1?'scan is':'scans are'} syncing now…`:'Scans save straight to the server.'):'No connection. Keep scanning: every check-in is saved on this device and syncs automatically when you are back online.'}</span><small>${c?`Guest list saved for offline use: ${c.list.length} passes · ${esc(when)}`:'Guest list not saved yet.'}${q.length?` · ${q.length} waiting to sync`:''}</small></div>${on?'<button class="btn ghost sm" type="button" id="offSave">Save guest list</button>':''}</div>`;
}
function drawOfflineBar(){
  const pane=$('aPane');if(!pane||aTab!=='checkin')return;
  pane.querySelector('.offbar')?.remove();pane.insertAdjacentHTML('afterbegin',offlineStatusHtml());
  const b=$('offSave');if(b)b.onclick=async()=>{b.disabled=true;try{aData.guests=await api.guests()||aData.guests;saveOfflineGuests();toast('Guest list saved on this device.')}catch(e){toast('Could not refresh the guest list.')}drawOfflineBar()};
}
const _drawAdmin2=drawAdmin;
drawAdmin=function(){_drawAdmin2.apply(this,arguments);if(aTab==='checkin'){saveOfflineGuests();drawOfflineBar()}};
function offlineCheckIn(code){
  const c=offGet(OFF_G,null),q=offGet(OFF_Q,[]);
  const g=c?.list.find(x=>x.pass_code===code);
  if(!g)return{ok:false,msg:c?'Pass not found in the saved guest list':'Offline and no guest list saved on this device'};
  const queued=q.find(x=>x.code===code);
  if(g.checked_in_at||queued)return{ok:false,msg:'Already checked in',guest:g.guest,event:g.event_title,at:g.checked_in_at||queued.at};
  const at=new Date().toISOString();q.push({code,at});offSet(OFF_Q,q);g.checked_in_at=at;offSet(OFF_G,c);
  return{ok:true,offline:true,guest:g.guest,event:g.event_title,at};
}
const _apiCheckIn=api.checkIn.bind(api);
api.checkIn=async function(code){
  if(!navigator.onLine)return offlineCheckIn(code);
  const r=await _apiCheckIn(code);
  if(!r.ok&&/fetch|network|load failed|timeout/i.test(r.msg||''))return offlineCheckIn(code);
  if(r.ok){const c=offGet(OFF_G,null);const g=c?.list.find(x=>x.pass_code===code);if(g){g.checked_in_at=r.at||new Date().toISOString();offSet(OFF_G,c)}}
  return r;
};
const _doCheckIn=doCheckIn;
doCheckIn=async function(raw){
  await _doCheckIn(raw);
  const box=$('ciRes');if(box&&box.classList.contains('good')&&!navigator.onLine)box.insertAdjacentHTML('beforeend','<span>Saved on this device · will sync when online</span>');
  drawOfflineBar();
};
let syncing=false;
async function syncCheckins(){
  if(syncing||!navigator.onLine||!live||!user)return;
  let q=offGet(OFF_Q,[]);if(!q.length)return;
  syncing=true;let done=0;
  for(const item of [...q]){
    const r=await _apiCheckIn(item.code);
    if(r.ok||/already/i.test(r.msg||'')){q=q.filter(x=>x.code!==item.code);offSet(OFF_Q,q);done++}
    else if(/fetch|network|load failed|timeout/i.test(r.msg||''))break;
    else{q=q.filter(x=>x.code!==item.code);offSet(OFF_Q,q)}
  }
  syncing=false;
  if(done){toast(`${done} offline ${done===1?'check-in':'check-ins'} synced.`);if(aTab==='checkin'&&!$('v-admin').classList.contains('hide')){try{aData.guests=await api.guests();saveOfflineGuests()}catch(e){}}}
  drawOfflineBar();
}
window.addEventListener('online',()=>{drawOfflineBar();syncCheckins()});
window.addEventListener('offline',drawOfflineBar);
setInterval(syncCheckins,30000);setTimeout(syncCheckins,4000);
/* admin opened with no connection: use the saved guest list */
const _openAdmin=openAdmin;
openAdmin=async function(){
  if(!navigator.onLine){
    const c=offGet(OFF_G,null);
    $('aTitle').textContent='Door check-in (offline)';$('aSub').textContent='No connection. Using the guest list saved on this device.';
    aData={events:[],guests:c?.list||[],users:[]};aTab='checkin';_drawAdmin2();drawOfflineBar();return;
  }
  return _openAdmin.apply(this,arguments);
};
if('serviceWorker' in navigator&&location.protocol==='https:')window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));

/* ---------- install as an app ---------- */
let installEvt=null;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvt=e});
window.addEventListener('appinstalled',()=>{installEvt=null;$('appModal').classList.add('hide');toast('Evnterz is installed. Find it on your home screen.')});
const isStandalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const APK_BTN='<a class="btn ap-dl" href="/downloads/Evnterz.apk" download>Download for Android (APK)</a><p class="ap-note">After downloading, open the file and allow "Install unknown apps" for your browser if Android asks.</p>';
function openAppModal(){
  const ua=navigator.userAgent,ios=/iphone|ipad|ipod/i.test(ua)||(/macintosh/i.test(ua)&&navigator.maxTouchPoints>1),android=/android/i.test(ua);
  let html;
  if(isStandalone())html='<p style="margin:0">You are already using the Evnterz app.</p>';
  else if(installEvt)html='<button class="btn" type="button" id="apInstall" style="width:100%">Install Evnterz</button><p class="ap-note">Free. Takes a second, and uses almost no storage.</p>'+(android?APK_BTN:'');
  else if(ios)html='<ol class="ap-steps"><li>Open this page in <b>Safari</b>.</li><li>Tap the <b>Share</b> button at the bottom of the screen.</li><li>Choose <b>Add to Home Screen</b>, then tap <b>Add</b>.</li></ol><p class="ap-note">Evnterz then opens from your home screen like any other app.</p>';
  else if(android)html=APK_BTN+'<p class="ap-note" style="margin:12px 0 8px">Or add it from Chrome instead:</p><ol class="ap-steps"><li>Open this page in <b>Chrome</b>.</li><li>Tap the <b>⋮</b> menu at the top right.</li><li>Choose <b>Install app</b> (or <b>Add to Home screen</b>).</li></ol>';
  else html='<ol class="ap-steps"><li>In Chrome or Edge, click the <b>install</b> icon at the right end of the address bar.</li><li>Or open the browser menu and choose <b>Install Evnterz</b>.</li></ol><p class="ap-note">On your phone, open evnterz.intecalic.in and tap Get app.</p>';
  $('apBody').innerHTML=html;$('appModal').classList.remove('hide');
  const b=$('apInstall');if(b)b.onclick=async()=>{installEvt.prompt();const r=await installEvt.userChoice;installEvt=null;if(r.outcome==='accepted')$('appModal').classList.add('hide');else openAppModal()};
}
$('appBtn').onclick=openAppModal;
$('apX').onclick=()=>$('appModal').classList.add('hide');
$('appModal').onclick=e=>{if(e.target.id==='appModal')$('appModal').classList.add('hide')};
if(isStandalone())document.documentElement.classList.add('in-app');

/* ---------- mobile app tab bar ---------- */
function syncTabbar(v){
  const key=v==='event'||v==='discover'?'discover':v==='login'||v==='signup'||v==='admin'?'account':v;
  document.querySelectorAll('#tabbar [data-tb]').forEach(a=>a.classList.toggle('on',a.dataset.tb===key));
}
$('tbAcc').onclick=()=>{if(user)openDrawer();else location.hash='login'};
function tabFromUrl(){const h=location.hash.slice(1),p=location.pathname;if(h==='mine')return'mine';if(h==='host')return'host';if(['login','signup','admin'].includes(h))return'login';if(p.startsWith('/hackathons'))return'hackathons';return'discover'}
['hashchange','popstate'].forEach(ev=>window.addEventListener(ev,()=>setTimeout(()=>syncTabbar(tabFromUrl()),0)));
setTimeout(()=>syncTabbar(tabFromUrl()),300);
document.addEventListener('click',e=>{if(e.target.closest('a[href^="/"]'))setTimeout(()=>syncTabbar(tabFromUrl()),50)});

if(/EvnterzApp\//.test(navigator.userAgent))document.documentElement.classList.add('in-app','in-apk');

/* auth screens: view marker for mobile layout, step state */
(function(){
  const _st=syncTabbar;
  syncTabbar=function(v){const m=document.querySelector('main[id^="v-"]:not(.hide)');document.body.dataset.view=m?m.id.slice(2):'';return _st(v)};
  function watch(stepId,boxSel,steps){
    const st=document.getElementById(stepId);if(!st)return;
    const box=st.closest('.box');
    const upd=()=>{const on=!st.classList.contains('hide');box.classList.toggle('s2',on);
      if(steps){const li=box.querySelectorAll('.asteps li');li.forEach((x,i)=>x.classList.toggle('on',i<=(on?1:0)))}};
    new MutationObserver(upd).observe(st,{attributes:true,attributeFilter:['class']});upd();
  }
  watch('liStep2');watch('suStep2',null,true);
})();

/* ---------- college culturals page: no platform fee ---------- */
function cultEvents(){
  const q=(($('cuQ')||{}).value||'').trim().toLowerCase();
  let list=events.filter(e=>e.category==='College Culturals'&&!isPast(e)&&e.status!=='rejected');
  if(q)list=list.filter(e=>[e.title,e.venue,e.city,e.host_name,e.description].join(' ').toLowerCase().includes(q));
  return list.sort((a,b)=>((city&&b.city===city)-(city&&a.city===city))||new Date(a.starts_at)-new Date(b.starts_at));
}
function drawCulturals(){
  if(!$('cuGrid'))return;
  const all=events.filter(e=>e.category==='College Culturals'&&!isPast(e)&&e.status!=='rejected');
  $('cuCount').textContent=all.length;
  const list=cultEvents(),q=$('cuQ').value.trim();
  $('cuGrid').innerHTML=list.length?list.map(card).join(''):`<div class="hk-empty"><b style="color:var(--ink)">${q?'No culturals match “'+esc(q)+'”.':'No college culturals listed yet.'}</b><br>${q?'Try a college name, fest name or city.':'College fests are being added. Check back soon, or browse all events.'}</div>`;
  $('cuGrid').querySelectorAll('.card .cb h3').forEach(h=>{if(!h.querySelector('.nofee'))h.insertAdjacentHTML('beforeend','<span class="nofee">No platform fee</span>')});
}
if($('cuQ'))$('cuQ').oninput=drawCulturals;
if($('cuBrowse'))$('cuBrowse').onclick=()=>$('cuList').scrollIntoView({behavior:RM?'auto':'smooth'});
if($('cuTrack'))$('cuTrack').onclick=()=>$('baTrack')?$('baTrack').click():(location.hash='mine');
document.addEventListener('click',ev=>{
  const t=ev.target.closest('[data-c="College Culturals"],a[href="/culturals"]');
  if(!t||ev.metaKey||ev.ctrlKey)return;ev.preventDefault();ev.stopPropagation();go('/culturals');
},true);
{const _r2=render;render=function(){_r2.apply(this,arguments);if(document.body.dataset.view==='culturals')drawCulturals()}}

/* ---------- app welcome screen (first launch in the app) ---------- */
(function(){
  const ob=$('onboard');if(!ob)return;
  const KEY='evz_welcomed',isApp=document.documentElement.classList.contains('in-apk')||matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
  const force=/[?&]welcome=1\b/.test(location.search);
  let seen=false;try{seen=localStorage.getItem(KEY)==='1'}catch(e){}
  if(!(force||(isApp&&!seen)))return;
  const track=$('obTrack'),dots=[...$('obDots').children],n=dots.length;let idx=0;
  const set=i=>{idx=i;dots.forEach((d,k)=>d.classList.toggle('on',k===i));$('obGo').textContent=i===n-1?'Get started':'Next'};
  track.addEventListener('scroll',()=>{const i=Math.round(track.scrollLeft/track.clientWidth);if(i!==idx)set(Math.max(0,Math.min(n-1,i)))},{passive:true});
  const close=to=>{try{localStorage.setItem(KEY,'1')}catch(e){}ob.classList.add('hide');document.documentElement.style.overflow='';if(to)location.hash=to};
  $('obGo').onclick=()=>{if(idx<n-1){track.scrollTo({left:(idx+1)*track.clientWidth,behavior:RM?'auto':'smooth'});set(idx+1)}else close(user?null:'signup')};
  $('obLogin').onclick=()=>close(user?null:'login');
  $('obGuest').onclick=$('obSkip').onclick=()=>close(null);
  if(user)$('obLogin').classList.add('hide');
  ob.classList.remove('hide');document.documentElement.style.overflow='hidden';
  setTimeout(()=>$('obGo').focus(),50);
})();

/* ---------- partner listings: events booked on BookMyShow / Ticket9 ---------- */
const PARTNER_RE=/^https:\/\/([a-z0-9-]+\.)*(bookmyshow\.com|theticket9\.com|ticket9\.com)(\/\S*)?$/i;
function partnerName(u){return /bookmyshow\.com/i.test(u)?'BookMyShow':'Ticket9'}
{const _card=card;card=function(e){const h=_card(e);if(!e.external_url)return h;return h.replace(/(<article class="card"[^>]*>)/,`$1<span class="extb">on ${esc(e.external_source||partnerName(e.external_url))}</span>`)}}
function syncPartnerTab(){const t=$('partnerTab');if(t)t.classList.toggle('hide',!isAdmin)}
{const _da=drawAdmin;drawAdmin=function(){syncPartnerTab();if(aTab!=='partners'||!isAdmin)return _da();
  document.querySelectorAll('[data-at]').forEach(b=>b.classList.toggle('on',b.dataset.at==='partners'));
  $('aStats').classList.add('hide');drawPartners()}}
function drawPartners(){
  const list=(aData?.events||events).filter(e=>e.external_url).sort((a,b)=>new Date(a.starts_at)-new Date(b.starts_at));
  const cats=CATS.filter(c=>c!=='Hackathon').map(c=>`<option>${esc(c)}</option>`).join('');
  $('aPane').innerHTML=`<div class="sh"><div><h2 style="font-size:20px">Partner listings</h2><p>Show events that sell tickets on BookMyShow or Ticket9. Visitors see the event on Evnterz and tap through to book on that site.</p></div></div>
  <form class="pl-form" id="plForm" novalidate>
    <label class="full">Booking link on BookMyShow or Ticket9<input id="plUrl" type="url" placeholder="https://in.bookmyshow.com/events/..." required></label>
    <label class="full">Event name<input id="plTitle" maxlength="120" required></label>
    <label>Category<select id="plCat">${cats}</select></label>
    <label>City<input id="plCity" maxlength="60" value="${esc(city||'')}" required></label>
    <label>Venue<input id="plVenue" maxlength="120"></label>
    <label>Starts<input id="plStart" type="datetime-local" required></label>
    <label>Price from (₹)<input id="plPrice" type="number" min="0" step="1" value="0"></label>
    <label>Poster image link (optional)<input id="plImg" type="url" placeholder="https://… an image you have the right to use"></label>
    <label class="full">Short description (in your own words)<textarea id="plDesc" rows="3" maxlength="1200"></textarea></label>
    <div class="full"><button class="btn" id="plSave" type="submit">Add listing</button> <span class="msg" id="plMsg" role="status"></span></div>
  </form>
  <h3 style="margin:0 0 10px">Current partner listings (${list.length})</h3>
  ${list.length?list.map(e=>`<div class="pl-row"><div><b>${esc(e.title)}</b><br><small>${esc(e.external_source||partnerName(e.external_url))} · ${esc(e.city)} · ${new Date(e.starts_at).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'})}</small></div><div style="display:flex;gap:8px"><a class="btn ghost sm" href="${esc(e.external_url)}" target="_blank" rel="noopener" style="text-decoration:none">Open link</a><a class="btn ghost sm" href="/e/${esc(e.id)}" style="text-decoration:none">View</a><button class="btn ghost sm" type="button" data-pldel="${esc(e.id)}">Remove</button></div></div>`).join(''):'<div class="empty">No partner listings yet.</div>'}`;
  $('plUrl').oninput=()=>{const u=$('plUrl').value.trim();$('plMsg').textContent=u&&!PARTNER_RE.test(u)?'Use an https link on bookmyshow.com or theticket9.com.':'';$('plMsg').className='msg'+(u&&!PARTNER_RE.test(u)?' err':'')};
  $('plForm').onsubmit=async ev=>{ev.preventDefault();
    const v=id=>$(id).value.trim(),u=v('plUrl'),img=v('plImg');
    const bad=!PARTNER_RE.test(u)?'Use an https link on bookmyshow.com or theticket9.com.':!v('plTitle')?'Add the event name.':!v('plCity')?'Add the city.':!v('plStart')?'Add the start date and time.':img&&!/^https:\/\//i.test(img)?'The poster link must start with https://':'';
    if(bad)return msg('plMsg',bad);
    if(!live)return msg('plMsg','Partner listings work on the live site.');
    $('plSave').disabled=true;msg('plMsg','Saving…',true);
    const row={title:v('plTitle'),category:$('plCat').value,city:v('plCity'),venue:v('plVenue')||null,starts_at:new Date(v('plStart')).toISOString(),price_inr:Math.max(0,parseInt($('plPrice').value,10)||0),cover_url:img||null,description:v('plDesc')||null,external_url:u,status:'approved',organiser_name:partnerName(u)};
    const {error}=await sb.from('events').insert(row);$('plSave').disabled=false;
    if(error)return msg('plMsg',error.message);
    toast('Listing added. Visitors book it on '+partnerName(u)+'.');await load_();if(typeof aData!=='undefined'&&aData)try{aData.events=await api.events()}catch(e){}drawPartners();
  };
  $('aPane').querySelectorAll('[data-pldel]').forEach(b=>b.onclick=async()=>{
    if(b.dataset.sure!=='1'){b.dataset.sure='1';b.textContent='Tap again to remove';return}
    const {error}=await sb.from('events').delete().eq('id',b.dataset.pldel);if(error)return toast(error.message);
    toast('Listing removed.');await load_();try{aData.events=await api.events()}catch(e){}drawPartners();
  });
}
