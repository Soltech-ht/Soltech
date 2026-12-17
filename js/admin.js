'use strict';
function renderRepairs(){
  if(!$('rtb2'))return;
  const q=($('rq').value||'').toLowerCase(),st=$('rst').value;
  const list=active(D.repairs).filter(r=>(!st||r.status===st)&&((r.no+' '+r.client+' '+(r.deviceType||'')+' '+(r.brand||'')+' '+(r.motif||'')).toLowerCase().includes(q))).sort((a,b)=>(b.date||'').localeCompare(a.date||''));
  $('rtb2').innerHTML=list.map(r=>`<tr><td><b>${esc(r.no)}</b></td><td>${fmtDate(r.date)}</td><td>${esc(r.client)}</td><td>${esc(r.deviceType||'—')}${r.brand?'<br><span class="muted">'+esc(r.brand)+'</span>':''}</td><td style="max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc((r.motif||'').substring(0,40))}</td><td>${esc(r.technician||'—')}</td><td class="num">${money(r.total||0)}</td><td>${statusBadge(r.status)}</td><td class="row-actions">${(r.status==='TERMINE'||r.status==='LIVRE')&&r.total>0&&!r.invoiced&&can('create','invoices')?`<button class="conv" onclick="invoiceFromRepair('${r.id}')">📄</button>`:''}<button class="share" onclick="shareDoc('REP','${r.id}','repairs')">📤</button><button onclick="openPrintOptions('REP','${r.id}','repairs')">🖨️</button>${can('edit','repairs')?`<button onclick="repairModal('${r.id}')">✏️</button>`:`<button class="locked">🔒</button>`}${can('delete','repairs')?`<button class="del" onclick="deleteRepair('${r.id}')">🗑️</button>`:`<button class="locked" onclick="requestDelete('repairs','${r.id}','${esc(r.no)}')">🔒</button>`}</td></tr>`).join('')||'<tr><td colspan="9" class="muted" style="text-align:center;padding:24px">Aucune réparation.</td></tr>';
  const addBtn=document.querySelector('#repairs .panel-head .btn.p');
  if(addBtn)addBtn.style.display=can('create','repairs')?'inline-flex':'none';
}
function newRepair(){if(!can('create','repairs'))return toast('Permission refusée','error');repairModal(null)}
function repairModal(id){
  if(!can(id?'edit':'create','repairs'))return toast('Permission refusée','error');
  const e=id?active(D.repairs).find(r=>r.id===id):null;
  const r=e||{date:today(),client:'',clientPhone:'',deviceType:'Ordinateur portable',brand:'',model:'',serial:'',accessories:'',motif:'',diagnosis:'',solution:'',parts:[],laborCost:0,status:'RECU',technician:U.name,notes:''};
  const techs=activeUsers().filter(u=>u.role==='TECHNICIEN'||u.role==='ADMIN').map(u=>u.name);
  modal(`<h2>${e?'Modifier':'Nouvelle fiche de réparation'}</h2>
    <h3 style="margin-top:16px">👤 Client</h3>
    <div class="form"><div><label>Nom client *</label><input id="rc" value="${esc(r.client)}" list="clientList"><datalist id="clientList">${activeClients().map(c=>`<option value="${esc(c.name)}">`).join('')}</datalist></div><div><label>Téléphone</label><input id="rcp" value="${esc(r.clientPhone||'')}"></div></div>
    <hr><h3>📱 Appareil</h3>
    <div class="form three">
      <div><label>Type</label><select id="rdt">${DEVICE_TYPES.map(t=>`<option ${t===r.deviceType?'selected':''}>${esc(t)}</option>`).join('')}</select></div>
      <div><label>Marque</label><input id="rbr" value="${esc(r.brand||'')}"></div>
      <div><label>Modèle</label><input id="rmo" value="${esc(r.model||'')}"></div>
      <div><label>N° série</label><input id="rse" value="${esc(r.serial||'')}"></div>
      <div><label>Accessoires</label><input id="rac" value="${esc(r.accessories||'')}"></div>
      <div><label>Technicien</label><select id="rtech"><option value="">— Non assigné —</option>${techs.map(t=>`<option ${t===r.technician?'selected':''}>${esc(t)}</option>`).join('')}</select></div>
    </div>
    <hr><h3>📝 Détails</h3>
    <label>Motif (raison du client) *</label><textarea id="rmot" required>${esc(r.motif||'')}</textarea>
    <label>Diagnostic</label><textarea id="rdiag">${esc(r.diagnosis||'')}</textarea>
    <label>Solution / Travaux</label><textarea id="rsol">${esc(r.solution||'')}</textarea>
    <hr><h3>🧾 Coûts</h3><div id="rParts"></div>
    <button class="btn l" type="button" onclick="addRepairPart()">+ Ajouter une pièce</button>
    <div class="form" style="margin-top:10px">
      <div><label>Main d'œuvre (USD)</label><input id="rlabor" type="number" step="0.01" min="0" value="${r.laborCost||0}"></div>
      <div><label>Statut</label><select id="rstatus"><option value="RECU" ${r.status==='RECU'?'selected':''}>Reçu</option><option value="EN_COURS" ${r.status==='EN_COURS'?'selected':''}>En cours</option><option value="TERMINE" ${r.status==='TERMINE'?'selected':''}>Terminé</option><option value="LIVRE" ${r.status==='LIVRE'?'selected':''}>Livré</option><option value="ANNULE" ${r.status==='ANNULE'?'selected':''}>Annulé</option></select></div>
    </div>
    <label>Notes</label><textarea id="rnotes">${esc(r.notes||'')}</textarea>
    <div class="actions"><button class="btn p" onclick="saveRepair('${id||''}')">${e?'Enregistrer':'Créer'}</button><button class="btn l" onclick="closeModal()">Annuler</button></div>`);
  (r.parts||[]).forEach(p=>addRepairPart(p));
  if(!r.parts||!r.parts.length)addRepairPart();
}
function addRepairPart(data){
  const d=document.createElement('div');d.className='item';
  d.innerHTML=`<div><label>Pièce</label><input class="rpName" value="${data?esc(data.name):''}"></div><div><label>Qté</label><input class="rpQty" type="number" min="1" value="${data?data.qty:1}"></div><div><label>Prix</label><input class="rpPrice" type="number" step="0.01" value="${data?data.price:0}"></div><button class="btn d" type="button" style="padding:9px 12px" onclick="this.parentElement.remove()">×</button>`;
  $('rParts').appendChild(d);
}
function saveRepair(id){
  if(!can(id?'edit':'create','repairs'))return toast('Permission refusée','error');
  const client=$('rc').value.trim(),motif=$('rmot').value.trim();
  if(!client)return toast('Nom client obligatoire','error');
  if(!motif)return toast('Le motif est obligatoire','error');
  const parts=[];let partsCost=0;
  document.querySelectorAll('#rParts .item').forEach(row=>{
    const name=row.querySelector('.rpName').value.trim();
    const qty=Math.max(0,parseInt(row.querySelector('.rpQty').value,10)||0);
    const price=Math.max(0,parseFloat(row.querySelector('.rpPrice').value)||0);
    if(name&&qty>0){parts.push({name,qty,price,total:qty*price});partsCost+=qty*price}
  });
  const labor=Math.max(0,parseFloat($('rlabor').value)||0);
  const total=partsCost+labor;
  const r={id:id||uid(),_updatedAt:now(),no:id?D.repairs.find(x=>x.id===id).no:nextNo('REP',D.repairs),date:id?D.repairs.find(x=>x.id===id).date:today(),client,clientPhone:$('rcp').value.trim(),deviceType:$('rdt').value,brand:$('rbr').value.trim(),model:$('rmo').value.trim(),serial:$('rse').value.trim(),accessories:$('rac').value.trim(),motif,diagnosis:$('rdiag').value.trim(),solution:$('rsol').value.trim(),parts,partsCost,laborCost:labor,total,status:$('rstatus').value,technician:$('rtech').value,user:id?D.repairs.find(x=>x.id===id).user:U.u,notes:$('rnotes').value.trim(),invoiced:id?D.repairs.find(x=>x.id===id).invoiced:false};
  if(!activeClients().find(c=>c.name===client)){D.clients.push({id:uid(),_updatedAt:now(),name:client,phone:r.clientPhone,address:'',email:''})}
  if(id){const i=D.repairs.findIndex(x=>x.id===id);D.repairs[i]=r;log('Modification réparation',r.no,r.technician)}
  else{D.repairs.push(r);log('Création réparation',r.no+' — '+client,r.technician)}
  toast('Fiche '+r.no+' enregistrée','success');save();closeModal();
}
function deleteRepair(id){
  const r=D.repairs.find(x=>x.id===id);if(!r)return;
  guardDelete('repairs',id,r.no,()=>{r._deleted=true;r._updatedAt=now();log('Suppression réparation',r.no);toast('Supprimée','success');save()});
}
function invoiceFromRepair(id){
  if(!can('create','invoices'))return toast('Permission refusée','error');
  const r=D.repairs.find(x=>x.id===id);if(!r)return;
  if(r.invoiced)return toast('Déjà facturée','warn');
  if(!confirm('Créer une facture pour '+r.no+' ('+money(r.total)+') ?'))return;
  const items=[];
  (r.parts||[]).forEach(p=>items.push({code:'PIECE',name:p.name,cat:'Pièces',qty:p.qty,price:p.price,total:p.total}));
  if(r.laborCost>0)items.push({code:'MO',name:'Main d\'œuvre — '+(r.deviceType||'Réparation'),cat:'Service',qty:1,price:r.laborCost,total:r.laborCost});
  if(!items.length)items.push({code:'SVC',name:'Service technique',cat:'Service',qty:1,price:r.total,total:r.total});
  const cData=activeClients().find(c=>c.name===r.client);
  const inv={id:uid(),_updatedAt:now(),no:nextNo('INV',D.invoices),date:today(),dueDate:today(),client:r.client,clientPhone:cData?.phone||'',clientAddress:cData?.address||'',clientEmail:cData?.email||'',vendor:r.technician||'Non renseigné',user:U.u,items,subtotal:r.total,discount:0,taxRate:0,taxAmount:0,total:r.total,paid:0,status:'UNPAID',rate:D.rate,notes:'Facture pour réparation '+r.no};
  D.invoices.push(inv);r.invoiced=true;r._updatedAt=now();
  log('Facturation réparation','Réparation '+r.no+' → Facture '+inv.no,r.technician);
  toast('Facture '+inv.no+' créée','success');save();printDoc('FACTURE',inv.id,'invoices');
}

function renderRequests(){
  if(!$('reqList'))return;
  if(!can('approve')){$('reqList').innerHTML='<p class="muted">Accès refusé.</p>';return}
  const list=active(D.requests).slice().sort((a,b)=>(b.requestedAt||'').localeCompare(a.requestedAt||''));
  if(!list.length){$('reqList').innerHTML='<div style="text-align:center;padding:40px 20px;color:var(--muted)"><div style="font-size:48px;margin-bottom:10px">📭</div><p>Aucune demande.</p></div>';return}
  $('reqList').innerHTML=list.map(r=>{
    const cls=r.status==='PENDING'?'pending':r.status==='APPROVED'?'approved':'denied';
    const actions=r.status==='PENDING'?`<div class="req-actions"><button class="btn g s" onclick="approveRequest('${r.id}')">✓ Approuver</button><button class="btn d s" onclick="denyRequest('${r.id}')">✗ Refuser</button></div>`:'';
    return `<div class="req-card ${cls}"><div class="req-head"><div><div class="req-title">Suppression ${esc(r.resource)} : ${esc(r.label)}</div><div class="req-meta">Par <b>${esc(r.requestedByName||r.requestedBy)}</b> le ${new Date(r.requestedAt).toLocaleString('fr-FR')}</div></div>${statusBadge(r.status)}</div><div class="req-meta" style="margin-top:6px"><b>Raison :</b> ${esc(r.reason)}</div>${actions}</div>`;
  }).join('');
}

function renderUsers(){
  if(!$('utb'))return;
  $('utb').innerHTML=activeUsers().map(u=>`<tr><td><b>${esc(u.u)}</b><div class="muted" style="font-size:11px">${esc(u.email||'E-mail non lié')}</div></td><td>${esc(u.name)}</td><td>${esc(u.role)}</td><td>${u.created?fmtDate(String(u.created).slice(0,10)):'—'}</td><td class="row-actions">${can('edit','users')?`<button onclick="userForm('${u.id}')">✏️</button>`:`<button class="locked">🔒</button>`}${u.u!==U.u&&can('delete','users')?`<button class="del" onclick="deleteUser('${u.id}')">🗑️</button>`:''}</td></tr>`).join('')||'<tr><td colspan="5" class="muted" style="text-align:center;padding:24px">Aucun utilisateur.</td></tr>';
  const addBtn=document.querySelector('#users .panel-head .btn.p');if(addBtn)addBtn.style.display=can('create','users')?'inline-flex':'none';
}
function userForm(id){
  if(!can(id?'edit':'create','users'))return toast('Permission refusée','error');
  const e=id?activeUsers().find(x=>x.id===id):null;
  const u=e||{u:'',name:'',email:'',role:'VENDEUR'};
  const roles=['ADMIN','VENDEUR','CAISSIER','TECHNICIEN'];
  modal(`<h2>${e?'Modifier':'Créer'} un utilisateur Firebase</h2>
    ${!e?'<p class="muted">Un compte Firebase Authentication sera créé. Le mot de passe ne sera pas stocké dans les données SOLTECH.</p>':''}
    <div class="form">
      <div><label>Username *</label><input id="uu" value="${esc(u.u)}" ${e?'readonly':''} autocomplete="off" autocapitalize="none"></div>
      <div><label>Nom affiché *</label><input id="un" value="${esc(u.name)}"></div>
      <div><label>Adresse e-mail ${e?'':'*'}</label><input id="uemail" type="email" value="${esc(u.email||'')}" ${e?'readonly':''} autocomplete="email"></div>
      ${!e?`<div><label>Mot de passe initial * (12 caractères minimum)</label><div class="pass-wrap"><input id="up" type="password" autocomplete="new-password"><button type="button" class="pass-toggle" onclick="togglePass('up',this)"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/><path d="M3 3l18 18"/></svg></button></div></div><div><label>Confirmer le mot de passe *</label><div class="pass-wrap"><input id="up2" type="password" autocomplete="new-password"><button type="button" class="pass-toggle" onclick="togglePass('up2',this)"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/><path d="M3 3l18 18"/></svg></button></div></div>`:''}
      <div><label>Rôle</label><select id="ur">${roles.map(r=>`<option ${r===u.role?'selected':''}>${r}</option>`).join('')}</select></div>
    </div>
    <div class="actions"><button class="btn p" onclick="saveUser('${id||''}')">${e?'Enregistrer':'Créer le compte'}</button><button class="btn l" onclick="closeModal()">Annuler</button></div>`);
}
async function saveUser(id){
  if(!can(id?'edit':'create','users'))return toast('Permission refusée','error');
  if(!auth||!auth.currentUser||U?.role!=='ADMIN')return toast('Une session administrateur Firebase est obligatoire.','error');
  const un=$('uu').value.trim(),name=$('un').value.trim()||un,email=($('uemail')?.value||'').trim().toLowerCase(),role=$('ur').value;
  if(!un)return toast('Username obligatoire','error');
  if(!id){
    const pass=$('up').value,pass2=$('up2').value;
    if(!email||!/^\S+@\S+\.\S+$/.test(email))return toast('Adresse e-mail valide obligatoire.','error');
    if(!pass||pass.length<12)return toast('Le mot de passe doit contenir au moins 12 caractères.','error');
    if(pass!==pass2)return toast('Les mots de passe ne correspondent pas.','error');
    const legacyRecord=activeUsers().find(x=>String(x.u).toLowerCase()===un.toLowerCase()&&!x.firebaseUid&&!x.email);
    if(activeUsers().some(x=>String(x.u).toLowerCase()===un.toLowerCase()&&(!legacyRecord||x.id!==legacyRecord.id)))return toast('Username déjà utilisé.','error');
    if(activeUsers().some(x=>String(x.email||'').toLowerCase()===email))return toast('E-mail déjà lié à un utilisateur SOLTECH.','error');
    let secondaryApp=null,createdAuthUser=null;
    try{
      const appName='SOLTECH_USER_CREATOR_'+Date.now();
      secondaryApp=firebase.initializeApp(FIREBASE_CONFIG,appName);
      const secondaryAuth=secondaryApp.auth();
      const credential=await secondaryAuth.createUserWithEmailAndPassword(email,pass);
      createdAuthUser=credential.user;
      const profile={email,username:un,name,role,active:true,createdAt:now(),createdBy:auth.currentUser.uid};
      await db.collection('userProfiles').doc(createdAuthUser.uid).set(profile);
      const rec=legacyRecord||{id:uid(),created:now()};
      Object.assign(rec,{_updatedAt:now(),u:un,name,email,firebaseUid:createdAuthUser.uid,authLinked:true,role});
      delete rec.pass;if(!D.users.some(x=>x.id===rec.id))D.users.push(rec);
      log('Création compte Firebase',un+' ('+email+')');save();closeModal();
      toast('Compte créé. L’utilisateur peut se connecter avec son e-mail.','success');
      try{await secondaryAuth.signOut();await secondaryApp.delete()}catch(e){}
    }catch(err){
      console.error('Création utilisateur Firebase:',err);
      toast('Création impossible : '+authErrorMessage(err),'error');
      if(secondaryApp){try{await secondaryApp.delete()}catch(e){}}
    }
  }else{
    const u=D.users.find(x=>x.id===id);if(!u)return;
    if(!u.firebaseUid)return toast('Cet ancien utilisateur n’est pas lié à Firebase Authentication. Créez un compte Firebase en réutilisant son username pour le migrer.','error');
    if(u.firebaseUid===auth.currentUser.uid&&role!=='ADMIN')return toast('Vous ne pouvez pas retirer votre propre rôle ADMIN.','error');
    try{
      const profileRef=db.collection('userProfiles').doc(u.firebaseUid);
      await profileRef.update({name,role,updatedAt:now()});
      u.name=name;u.role=role;u._updatedAt=now();delete u.pass;
      log('Modification profil Firebase',un+' — '+role);save();closeModal();toast('Profil mis à jour.','success');
      if(u.firebaseUid===auth.currentUser.uid){U=u; $('who').textContent=U.name;$('role').textContent=U.role;applyPermissions();render();}
    }catch(err){toast('Modification impossible : '+authErrorMessage(err),'error');}
  }
}
async function deleteUser(id){
  if(!can('delete','users')||U?.role!=='ADMIN')return toast('Permission refusée','error');
  const u=D.users.find(x=>x.id===id);if(!u)return;
  if(u.firebaseUid===auth?.currentUser?.uid||u.u===U.u)return toast('Impossible de désactiver votre propre compte.','error');
  if(activeUsers().length<=1)return toast('Au moins un utilisateur requis.','error');
  if(!confirm('Désactiver le compte « '+u.u+' » ? Il ne pourra plus accéder aux données protégées.'))return;
  try{
    if(u.firebaseUid)await db.collection('userProfiles').doc(u.firebaseUid).update({active:false,disabledAt:now(),disabledBy:auth.currentUser.uid});
    u._deleted=true;u._updatedAt=now();delete u.pass;
    log('Désactivation utilisateur',u.u);save();toast('Compte désactivé. Pour le supprimer complètement, utilisez Firebase Authentication dans la console.','success');
  }catch(err){toast('Désactivation impossible : '+authErrorMessage(err),'error');}
}
async function changeMyPassword(){
  const oldP=$('oldPass').value,np=$('newPass').value;
  if(!auth?.currentUser||!U)return toast('Connectez-vous avec Firebase Authentication.','error');
  if(!oldP||!np)return toast('Remplissez les deux champs.','error');
  if(np.length<12)return toast('Utilisez au moins 12 caractères pour le nouveau mot de passe.','error');
  try{
    const credential=firebase.auth.EmailAuthProvider.credential(auth.currentUser.email,oldP);
    await auth.currentUser.reauthenticateWithCredential(credential);
    await auth.currentUser.updatePassword(np);
    $('oldPass').value='';$('newPass').value='';
    log('Changement mot de passe Firebase','');save();toast('Mot de passe Firebase changé.','success');
  }catch(err){toast('Changement impossible : '+authErrorMessage(err),'error');}
}

function renderReports(){
  if(!$('rv'))return;
  const ov=$('rv').value;
  const vs=[...new Set(active(D.invoices).map(i=>i.vendor))].filter(Boolean);
  $('rv').innerHTML='<option value="">Tous les vendeurs</option>'+vs.map(v=>`<option>${esc(v)}</option>`).join('');
  $('rv').value=vs.includes(ov)?ov:'';
  const fr=$('rf').value,to=$('rt').value,vd=$('rv').value;
  const list=active(D.invoices).filter(i=>(!fr||i.date>=fr)&&(!to||i.date<=to)&&(!vd||i.vendor===vd));
  const refundList=active(D.refunds).filter(r=>(!fr||r.date>=fr)&&(!to||r.date<=to));
  const gross=list.reduce((s,i)=>s+i.total,0);
  const totalRefunds=refundList.reduce((s,r)=>s+r.amount,0);
  const totalDiscounts=list.reduce((s,i)=>s+(i.discount||0),0);
  $('rn').textContent=list.length;
  $('rs').textContent=money(gross);
  $('rp').textContent=money(list.reduce((s,i)=>s+i.paid,0));
  $('rd').textContent=money(list.reduce((s,i)=>s+(invoiceBalance(i)),0));
  if($('rr'))$('rr').textContent=money(totalRefunds);
  if($('rnet'))$('rnet').textContent=money(gross-totalRefunds);
  if($('rdisc'))$('rdisc').textContent=money(totalDiscounts);
  const vs2=[...new Set(list.map(i=>i.vendor))];
  $('rtb').innerHTML=vs2.map(v=>{
    const z=list.filter(i=>i.vendor===v);
    return `<tr><td><b>${esc(v)}</b></td><td class="num">${z.length}</td><td class="num">${money(z.reduce((s,i)=>s+i.total,0))}</td><td class="num">${money(z.reduce((s,i)=>s+i.paid,0))}</td><td class="num">${money(z.reduce((s,i)=>s+(invoiceBalance(i)),0))}</td></tr>`;
  }).join('')||'<tr><td colspan="5" class="muted" style="text-align:center;padding:24px">Aucune donnée.</td></tr>';
}
function clearReportFilters(){if($('rf'))$('rf').value='';if($('rt'))$('rt').value='';if($('rv'))$('rv').value='';renderReports();renderAdvancedReports()}
function renderHistory(){
  if(!$('htb'))return;
  const list=(D.history||[]).slice().reverse().slice(0,500);
  $('htb').innerHTML=list.map(h=>`<tr><td>${new Date(h.t).toLocaleString('fr-FR')}</td><td>${esc(h.u)}</td><td>${esc(h.v||'—')}</td><td>${esc(h.a)}</td><td class="muted">${esc(h.d)}</td></tr>`).join('')||'<tr><td colspan="5" class="muted" style="text-align:center;padding:24px">Aucun historique.</td></tr>';
}
function clearHistory(){
  if(!can('approve'))return toast('Accès refusé','error');
  if(!confirm('Vider tout l\'historique ?'))return;
  D.history=[];log('Vidage historique','');save();
}

function shareDoc(kind,id,collection){
  const obj=active(D[collection]).find(x=>x.id===id);
  if(!obj)return toast('Document introuvable','error');
  const title=(kind==='FACTURE'?'Facture':kind==='PROFORMAT'?'Proformat':'Fiche')+' '+obj.no;
  window.__shareTitle=title;
  window.__shareSubject=title+' — '+D.company.name;
  window.__shareClientPhone=(obj.clientPhone||'').replace(/[^0-9+]/g,'');
  window.__shareKind=kind;
  window.__shareId=id;
  window.__shareCol=collection;
  const canShareFiles=navigator.canShare&&(function(){try{const f=new File([''],'test.pdf',{type:'application/pdf'});return navigator.canShare({files:[f]})}catch(e){return false}})();
  modal(`<h2>📤 Partager ${esc(title)}</h2>
    <p class="muted" style="margin-bottom:14px">PDF généré automatiquement.</p>
    <div class="share-grid">
      ${canShareFiles?`<button class="share-btn primary" onclick="shareAsPDF('native')" style="grid-column:span 2"><span class="ico">📄</span>Partager le PDF</button>`:''}
      <button class="share-btn secondary" onclick="shareAsPDF('download')"><span class="ico">💾</span>Télécharger PDF</button>
      <button class="share-btn secondary" onclick="shareAsPDF('whatsapp')"><span class="ico">💬</span>WhatsApp</button>
      <button class="share-btn secondary" onclick="shareAsPDF('email')"><span class="ico">📧</span>Email</button>
      <button class="share-btn secondary" onclick="shareAsPDF('print')"><span class="ico">🖨️</span>Aperçu/Imprimer</button>
      <button class="share-btn secondary" onclick="closeModal()" style="grid-column:span 2"><span class="ico">✖️</span>Fermer</button>
    </div>`);
}
function waitForImages(el){
  const imgs=[...el.querySelectorAll('img')];
  return Promise.all(imgs.map(img=>{
    if(img.complete&&img.naturalWidth>0)return Promise.resolve();
    return new Promise(resolve=>{img.addEventListener('load',resolve,{once:true});img.addEventListener('error',resolve,{once:true});setTimeout(resolve,3000)});
  }));
}
async function shareAsPDF(mode){
  const kind=window.__shareKind,id=window.__shareId,col=window.__shareCol;
  const obj=active(D[col]).find(x=>x.id===id);
  if(!obj)return toast('Document introuvable','error');
  closeModal();
  toast('⏳ Génération du PDF…','info');
  try{
    printDoc(kind,id,col);
    await new Promise(r=>setTimeout(r,800));
    const element=$('printArea').querySelector('.doc');
    if(!element)throw new Error('Document introuvable');
    await waitForImages(element);
    await new Promise(r=>setTimeout(r,400));
    const opt={margin:[0,0,0,0],filename:obj.no+'.pdf',image:{type:'jpeg',quality:0.98},html2canvas:{scale:2,useCORS:true,letterRendering:true,logging:false,backgroundColor:'#fff',allowTaint:true,scrollY:0,scrollX:0},jsPDF:{unit:'in',format:'letter',orientation:'portrait'},pagebreak:{mode:['css'],avoid:['tr','.no-break']}};
    const blob=await html2pdf().set(opt).from(element).outputPdf('blob');
    const fileName=obj.no+'.pdf';
    if(mode==='native'){
      const file=new File([blob],fileName,{type:'application/pdf'});
      if(navigator.canShare&&navigator.canShare({files:[file]})){
        await navigator.share({files:[file],title:obj.no,text:window.__shareTitle});
        toast('✓ PDF partagé','success');return;
      } else mode='download';
    }
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a');a.href=url;a.download=fileName;document.body.appendChild(a);a.click();
    setTimeout(()=>{URL.revokeObjectURL(url);a.remove()},2000);
    if(mode==='download')toast('✓ PDF téléchargé','success');
    else if(mode==='whatsapp'){toast('✓ Téléchargé — WhatsApp...','success');const phone=window.__shareClientPhone;const text=encodeURIComponent('Voici votre document '+obj.no+'.');setTimeout(()=>window.open(phone?('https://wa.me/'+phone+'?text='+text):('https://wa.me/?text='+text),'_blank'),900)}
    else if(mode==='email'){toast('✓ Téléchargé — Email...','success');const subj=encodeURIComponent(window.__shareSubject);const body=encodeURIComponent('Bonjour,\n\nDocument '+obj.no+' ci-joint.\n\nCordialement,\n'+D.company.name);setTimeout(()=>{window.location.href='mailto:?subject='+subj+'&body='+body},900)}
    else if(mode==='print'){toast('✓ PDF généré','success');setTimeout(()=>window.print(),300)}
  }catch(e){console.error(e);toast('Erreur PDF: '+(e.message||'inconnu'),'error')}
}

function buildQrData(obj,kind){
  const C=D.company;
  const lines=[];
  lines.push('SOLTECH');
  lines.push((kind==='FACTURE'?'FACTURE':kind==='PROFORMAT'?'PROFORMAT':'RÉPARATION')+': '+obj.no);
  lines.push('Date: '+fmtDate(obj.date));
  if(obj.client)lines.push('Client: '+obj.client);
  if(obj.clientPhone)lines.push('Tél: '+obj.clientPhone);
  if(kind!=='REP'){
    lines.push('Total: '+money(obj.total));
    if(kind==='FACTURE'){
      lines.push('Payé: '+money(invoiceDisplayPaid(obj)));
      lines.push('Solde: '+money(invoiceBalance(obj)));
    }
    if(obj.discount>0)lines.push('Rabais: '+money(obj.discount));
  } else {
    lines.push('Appareil: '+(obj.deviceType||''));
    lines.push('Motif: '+(obj.motif||'').substring(0,80));
    lines.push('Total: '+money(obj.total));
    lines.push('Statut: '+obj.status);
  }
  lines.push('');
  lines.push('Tél: '+C.phones);
  lines.push(C.email);
  return lines.join('\n');
}
