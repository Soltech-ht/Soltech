'use strict';
function openApp(){
  $('loginScreen').classList.add('hidden');
  $('app').classList.remove('hidden');
  $('who').textContent=U.name;
  $('role').textContent=U.role;
  applyPermissions();render();updateRequestsBadge();
  
  // ═══ SISTÈM DEKONEKSYON OTTOMATIK (15 min san aktivite) ═══
  if(window.__idleTimer) clearTimeout(window.__idleTimer);
  function startIdleTimer() {
    clearTimeout(window.__idleTimer);
    window.__idleTimer = setTimeout(() => {
      if (auth && auth.currentUser) {
        toast('Sekirite: Sesyon ekspire apre 15 minit san aktivite.', 'warn');
        setTimeout(() => logout(), 2000);
      }
    }, 15 * 60 * 1000);
  }
  ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'].forEach(evt => {
    document.addEventListener(evt, startIdleTimer, { passive: true });
  });
  startIdleTimer();
}
async function logout(){
  storage.sd('s');U=null;
  if(unsubscribeState){unsubscribeState();unsubscribeState=null;}
  $('app').classList.add('hidden');$('loginScreen').classList.remove('hidden');
  $('lu').value='';$('lp').value='';$('err').textContent='';$('err').style.color='';
  if(auth&&auth.currentUser){try{await auth.signOut()}catch(e){console.warn('Déconnexion Firebase:',e.message)}}
}
function applyPermissions(){
  const perms=PERMISSIONS[U.role];
  $$('.nav-group-items button[data-page]').forEach(b=>{
    const p=b.dataset.page;
    b.style.display=perms.pages.includes(p)?'flex':'none';
  });
}

const pageTitles={dash:'Tableau de bord',pos:'Caisse — Vant rapid',clients:'Clients',products:'Produits & Stock',cats:'Catégories',proformas:'Proformats',invoices:'Factures',payments:'Paiements',refunds:'Remboursements',discounts:'Rabais',repairs:'Réparations',requests:'Demandes',users:'Utilisateurs',reports:'Rapports',history:'Historique',sync:'Cloud'};
const groupOf={pos:'ventes',clients:'gestion',products:'gestion',cats:'gestion',proformas:'ventes',invoices:'ventes',payments:'ventes',refunds:'ventes',discounts:'ventes',repairs:'tech',users:'admin',reports:'admin',history:'admin',requests:'admin',sync:'admin'};
function toggleGroup(b){const g=b.parentElement;const o=g.classList.contains('open');$$('.nav-group.open').forEach(x=>x.classList.remove('open'));if(!o)g.classList.add('open')}
function openGroupFor(p){const g=groupOf[p];$$('.nav-group').forEach(x=>x.classList.remove('open'));if(g){const grp=document.querySelector(`.nav-group[data-group="${g}"]`);if(grp)grp.classList.add('open')}}
function page(id,b){
  if(!can('page',id)){toast('Accès refusé','error');return}
  $$('.page').forEach(x=>x.classList.remove('active'));
  const el=$(id);if(el)el.classList.add('active');
  $$('.nav button').forEach(x=>x.classList.remove('active'));
  if(b)b.classList.add('active');
  else{const bt=document.querySelector(`.nav button[data-page="${id}"]`);if(bt)bt.classList.add('active')}
  openGroupFor(id);
  $('title').textContent=pageTitles[id]||'SOLTECH';
  if(id==='pos')renderPos();
  if(id==='reports'){renderReports();renderAdvancedReports();}
  if(id==='history')renderHistory();
  if(id==='requests')renderRequests();
  if(window.innerWidth<820)$('sidebar').classList.remove('open');
}
function toggleSidebar(){$('sidebar').classList.toggle('open')}

function modal(h){$('mb').innerHTML=h;$('modal').classList.add('open');const f=$('mb').querySelector('input:not([readonly]),select,textarea');if(f)setTimeout(()=>f.focus(),80)}
function closeModal(){$('modal').classList.remove('open');$('mb').innerHTML=''}
function closePickerModal(){$('pickerModal').classList.remove('open');$('pickerMb').innerHTML=''}
$('modal').addEventListener('click',e=>{if(e.target.id==='modal')closeModal()});
$('pickerModal').addEventListener('click',e=>{if(e.target.id==='pickerModal')closePickerModal()});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){
    if($('pickerModal').classList.contains('open'))closePickerModal();
    else if($('modal').classList.contains('open'))closeModal();
  }
});
function log(a,d,v=''){
  if(!D.history)D.history=[];
  D.history.push({t:now(),u:U?U.u:'',v,a,d});
  if(D.history.length>500)D.history=D.history.slice(-300);
}
function render(){
  try{
    renderDash();renderClients();renderProducts();renderCats();
    renderProformas();renderInvoices();renderPayments();renderRefunds();renderDiscounts();renderRepairs();
    renderUsers();renderReports();renderAdvancedReports();renderHistory();renderRequests();
    updateRequestsBadge();
    if($('pos')?.classList.contains('active'))renderPos();
  }catch(e){console.error('Render:',e)}
}
function statusBadge(s){
  const map={PAID:['paid','Payée'],PARTIAL:['part','Partielle'],UNPAID:['unpaid','Impayée'],DRAFT:['draft','Brouillon'],SENT:['sent','Envoyé'],ACCEPTED:['accepted','Accepté'],REJECTED:['rejected','Refusé'],CONVERTED:['converted','Converti'],RECU:['received','Reçu'],EN_COURS:['progress','En cours'],TERMINE:['done','Terminé'],LIVRE:['delivered','Livré'],ANNULE:['cancelled','Annulé'],PENDING:['pending','En attente'],APPROVED:['approved','Approuvée'],DENIED:['denied','Refusée'],REFUND:['refund','Remboursement']};
  const [c,l]=map[s]||['draft',s];return `<span class="badge ${c}">${l}</span>`;
}
function renderDash(){
  if(!$('sales'))return;
  const invs=active(D.invoices);
  const gross=invs.reduce((a,i)=>a+i.total,0);
  const refs=active(D.refunds).reduce((a,r)=>a+r.amount,0);
  const nrep=active(D.repairs).filter(r=>r.status==='RECU'||r.status==='EN_COURS').length;
  $('sales').textContent=money(gross);
  $('due').textContent=money(gross-refs);
  $('nrepairs').textContent=nrep;
  $('nrefunds').textContent=money(refs);
  const rec=invs.slice().sort((a,b)=>(b.date||'').localeCompare(a.date||'')).slice(0,5);
  $('recent').innerHTML=rec.length?rec.map(i=>`<div style="display:flex;justify-content:space-between;padding:9px 0;border-bottom:1px solid var(--line)"><div><b>${esc(i.no)}</b><br><span class="muted">${esc(i.client)} • ${esc(i.vendor)}</span></div><div style="text-align:right"><b>${money(i.total)}</b><br>${statusBadge(i.status)}</div></div>`).join(''):'<p class="muted">Aucune facture.</p>';
  const rr=active(D.repairs).filter(r=>r.status==='RECU'||r.status==='EN_COURS').slice(0,5);
  $('recentRepairs').innerHTML=rr.length?rr.map(r=>`<div style="display:flex;justify-content:space-between;padding:9px 0;border-bottom:1px solid var(--line)"><div><b>${esc(r.no)}</b><br><span class="muted">${esc(r.client)} • ${esc(r.deviceType||'')}</span></div><div style="text-align:right">${statusBadge(r.status)}</div></div>`).join(''):'<p class="muted">Aucune réparation.</p>';
  const pfs=active(D.proformas).filter(p=>p.status!=='CONVERTED'&&p.status!=='REJECTED').slice().sort((a,b)=>(b.date||'').localeCompare(a.date||'')).slice(0,5);
  $('recentProformas').innerHTML=pfs.length?pfs.map(p=>`<div style="display:flex;justify-content:space-between;padding:9px 0;border-bottom:1px solid var(--line)"><div><b>${esc(p.no)}</b><br><span class="muted">${esc(p.client)}</span></div><div style="text-align:right"><b>${money(p.total)}</b><br>${statusBadge(p.status)}</div></div>`).join(''):'<p class="muted">Aucun proformat.</p>';
}

