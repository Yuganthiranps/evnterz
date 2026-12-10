/* ---------- QR passes ---------- */
const uuid=()=>crypto.randomUUID?crypto.randomUUID():'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.random()*16|0;return(c==='x'?r:r&3|8).toString(16)});
const passText=code=>'EVNTERZ:'+code;
function qrModules(text){if(!window.qrcode)return null;const q=qrcode(0,'M');q.addData(text);q.make();const n=q.getModuleCount(),m=[];for(let r=0;r<n;r++){m.push([]);for(let c=0;c<n;c++)m[r].push(q.isDark(r,c))}return m}
function qrSvg(text){
  const m=qrModules(text);if(!m)return '<p class="pcode">QR unavailable offline. Show the pass code below.</p>';
  const n=m.length,q=4;let d='';
  m.forEach((row,r)=>row.forEach((on,c)=>{if(on)d+=`M${c+q} ${r+q}h1v1h-1z`}));
  return `<svg viewBox="0 0 ${n+q*2} ${n+q*2}" shape-rendering="crispEdges" role="img" aria-label="QR code for this pass"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#2e1065"/></svg>`;
}
let passEv=null,passReg=null,passIdx=0;
async function openPass(id,idx=0){
  const e=findEvent(id);if(!e)return;
  const list=passes.get(e.id)||(regs.get(e.id)?[regs.get(e.id)]:[]);if(!list.length)return;
  passIdx=(idx+list.length)%list.length;const r=list[passIdx];
  passEv=e;passReg=r;const d=new Date(e.starts_at);
  $('pIdx').textContent=`Pass ${passIdx+1} of ${list.length}`;$('pNav').classList.toggle('hide',list.length<2);
  if(!avail.has(e.id))await ticketsFor(e).catch(()=>{});
  $('pTT').textContent=avail.get(e.id)?.find(t=>t.id===r.ticket_type_id)?.name||'General admission';
  $('pK').textContent=e.category.toUpperCase()+' · EVENT PASS';$('pT').textContent=e.title;
  $('pW').textContent=d.toLocaleString('en-IN',{weekday:'short',day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'});
  $('pV').textContent=[e.venue,e.city].filter(Boolean).join(', ');
  $('qr').innerHTML=qrSvg(passText(r.pass_code));$('pC').textContent=r.pass_code;
  $('pS').textContent=r.checked_in_at?'Checked in '+new Date(r.checked_in_at).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}):'Valid · show this QR at the entry';
  $('pS').classList.toggle('used',!!r.checked_in_at);
  const nm=r.attendee_name||user?.user_metadata?.full_name||user?.email||'Guest';$('pG').textContent=nm.split('@')[0];
  const tp=avail.get(e.id)?.find(t=>t.id===r.ticket_type_id)?.price_inr;$('pP').textContent=tp!=null?(tp>0?'₹'+tp.toLocaleString('en-IN'):'Free'):fmtPrice(e);$('pB').textContent=new Date(r.created_at||Date.now()).toLocaleDateString('en-IN',{day:'numeric',month:'short'});
  $('passModal').classList.remove('hide');
}
function closePass(){$('passModal').classList.add('hide')}
$('pX').onclick=closePass;$('passModal').onclick=e=>{if(e.target.id==='passModal')closePass()};
$('passBtn').onclick=()=>current&&openPass(current.id);
$('pPrev').onclick=()=>passEv&&openPass(passEv.id,passIdx-1);$('pNext').onclick=()=>passEv&&openPass(passEv.id,passIdx+1);
$('pCopy').onclick=async()=>{try{await navigator.clipboard.writeText(passReg.pass_code);toast('Pass code copied')}catch(x){toast('Pass code: '+passReg.pass_code)}};
$('pDl').onclick=()=>{
  const e=passEv,r=passReg,W=720,H=1180,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');
  g.fillStyle='#fff';g.fillRect(0,0,W,H);
  const gr=g.createLinearGradient(0,0,W,380);gr.addColorStop(0,'#8b5cf6');gr.addColorStop(1,'#6d28d9');g.fillStyle=gr;g.fillRect(0,0,W,380);
  g.fillStyle='#fff';g.font='600 24px Poppins,sans-serif';g.fillText('EVNTERZ · EVENT PASS',48,70);
  g.font='700 50px Poppins,sans-serif';let y=150,line='';
  for(const w of e.title.split(' ')){const t=line?line+' '+w:w;if(g.measureText(t).width>620&&line){g.fillText(line,48,y);y+=60;line=w}else line=t}g.fillText(line,48,y);
  g.font='400 26px Poppins,sans-serif';g.fillText($('pW').textContent,48,y+60);g.fillText($('pV').textContent,48,y+100);
  g.setLineDash([12,12]);g.strokeStyle='#ddd6fe';g.lineWidth=3;g.beginPath();g.moveTo(40,410);g.lineTo(W-40,410);g.stroke();g.setLineDash([]);
  const m=qrModules(passText(r.pass_code));
  if(m){const n=m.length,s=Math.floor(440/(n+8)),ox=(W-s*(n+8))/2;g.fillStyle='#2e1065';m.forEach((row,i)=>row.forEach((on,j)=>{if(on)g.fillRect(ox+(j+4)*s,440+(i+4)*s,s,s)}))}
  g.fillStyle='#6b6280';g.textAlign='center';g.font='600 22px ui-monospace,monospace';g.fillText(r.pass_code,W/2,940);
  g.font='500 24px Poppins,sans-serif';g.fillStyle='#1f1633';g.fillText('Guest: '+$('pG').textContent+'   ·   '+fmtPrice(e),W/2,1000);
  g.fillStyle='#6d28d9';g.fillText('Show this QR code at the entry',W/2,1060);
  const a=document.createElement('a');a.href=c.toDataURL('image/png');a.download='evnterz-pass-'+e.title.replace(/[^a-z0-9]+/gi,'-').toLowerCase()+'.png';document.body.appendChild(a);a.click();a.remove();
  toast('Pass downloaded. If nothing saved, take a screenshot of the pass.');
};
