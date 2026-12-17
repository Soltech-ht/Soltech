'use strict';
const ICONS={'📊':'layout-dashboard','👥':'users','👤':'user','💰':'wallet','🛒':'shopping-cart','🔧':'wrench','⚙':'settings','📧':'mail','☁':'cloud','↩':'undo-2','🏷':'tag','📄':'file-text','📋':'clipboard-list','🧾':'receipt','💾':'save','📥':'download','📤':'upload','🔍':'search','🔄':'refresh-cw','🖨':'printer','✏':'pencil','🗑':'trash-2','🔒':'lock','🔐':'lock','🔗':'share-2','📦':'package','🏆':'trophy','📈':'trending-up','🔑':'key','⚠':'triangle-alert','🧹':'brush','💵':'banknote','💳':'credit-card','✓':'check','✅':'check','✕':'x','❌':'x','➕':'plus','📷':'camera','📱':'smartphone','🕘':'history','📜':'history','🚪':'log-out','🏠':'house'};
const ICON_RE=new RegExp('('+Object.keys(ICONS).join('|')+')\uFE0F?','g');
function iconize(){
  if(!window.lucide)return;
  const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT),list=[];
  while(w.nextNode()){const n=w.currentNode;ICON_RE.lastIndex=0;if(ICON_RE.test(n.nodeValue)&&!n.parentElement.closest('script,style,textarea,svg'))list.push(n)}
  list.forEach(n=>{
    if(n.parentElement.tagName==='OPTION'){n.nodeValue=n.nodeValue.replace(ICON_RE,'').trim();return}
    const f=document.createDocumentFragment();
    n.nodeValue.split(ICON_RE).forEach((t,i)=>{
      if(i%2){const e=document.createElement('i');e.setAttribute('data-lucide',ICONS[t]);f.appendChild(e)}else if(t)f.appendChild(document.createTextNode(t));
    });
    n.replaceWith(f);
  });
  if(list.length)lucide.createIcons();
}
new MutationObserver(()=>iconize()).observe(document.body,{childList:true,subtree:true,characterData:true});
iconize();

const rows=(list,fmt)=>{const max=Math.max(1,...list.map(x=>x[1]));return list.map(([n,v])=>`<div class="bar-row"><span>${esc(n)}</span><div><i style="width:${Math.max(0,v)/max*100}%"></i></div><b>${fmt(v)}</b></div>`).join('')||'<p class="muted">Aucune donnée</p>'};
const top5=o=>Object.entries(o).sort((a,b)=>b[1]-a[1]).slice(0,5);
function dashExtras(){
  const host=$('dash');if(!host)return;
  let box=$('dashExtra');if(!box){box=document.createElement('div');box.id='dashExtra';host.appendChild(box)}
  const invs=active(D.invoices),days=[];
  for(let k=13;k>=0;k--){const d=new Date();d.setDate(d.getDate()-k);const key=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');days.push([key.slice(8)+'/'+key.slice(5,7),invs.filter(i=>(i.date||'').startsWith(key)).reduce((a,i)=>a+(+i.total||0),0)])}
  const prod={},debt={};
  invs.forEach(i=>{
    (i.items||[]).forEach(it=>prod[it.name]=(prod[it.name]||0)+(+it.qty||0));
    if(i.status==='PAID')return;
    const paid=active(D.payments).filter(p=>p.invoice===i.no).reduce((a,p)=>a+(+p.amount||0),0),rest=(+i.total||0)-paid;
    if(rest>0.005)debt[i.client]=(debt[i.client]||0)+rest;
  });
  const low=activeProducts().filter(p=>(+p.stock||0)<=5).sort((a,b)=>a.stock-b.stock);
  const panel=(t,h)=>`<div class="panel"><div class="panel-head"><h3>${t}</h3></div>${h}</div>`;
  box.innerHTML=panel('📈 Ventes des 14 derniers jours',rows(days,money))+panel('🏆 Produits les plus vendus',rows(top5(prod),v=>v))+panel('💰 Dettes clients',rows(top5(debt),money))+panel(`⚠️ Stock bas (${low.length})`,low.slice(0,15).map(p=>`<div class="bar-row"><span>${esc(p.name)}</span><div></div><b>${+p.stock||0}</b></div>`).join('')||'<p class="muted">Aucune alerte</p>');
}
const baseDash=renderDash;
renderDash=function(){baseDash();dashExtras()};

function addByCode(code){
  const c=String(code).trim().toLowerCase();
  const p=activeProducts().find(x=>String(x.code).toLowerCase()===c);
  if(!p)return false;
  if((+p.stock||0)<=0){toast('Stock épuisé : '+p.name,'warn');return true}
  addToPos(p.id);$('posSearch').value='';renderPosGrid();return true;
}
function scanCode(){
  if(!window.Html5Qrcode)return toast('Scanner indisponible','error');
  const o=document.createElement('div');o.className='scan';o.innerHTML='<div id="reader"></div><button class="btn l">Fermer</button>';document.body.appendChild(o);
  const r=new Html5Qrcode('reader');let done=false;
  const close=()=>{done=true;Promise.resolve().then(()=>r.stop()).catch(()=>{}).then(()=>o.remove())};
  const started=r.start({facingMode:'environment'},{fps:10,qrbox:{width:260,height:160}},code=>{if(done)return;close();if(!addByCode(code))toast('Code inconnu : '+code,'warn')});
  o.querySelector('button').onclick=()=>started.then(close,close);
  started.catch(()=>{toast('Caméra inaccessible','error');o.remove()});
}
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
render();
