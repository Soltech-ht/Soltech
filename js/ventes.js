'use strict';
function renderProformas(){
  if(!$('prtb'))return;
  const q=($('prq').value||'').toLowerCase(),st=$('prst').value;
  const list=active(D.proformas).filter(p=>(!st||p.status===st)&&((p.no+' '+p.client+' '+p.vendor).toLowerCase().includes(q))).sort((a,b)=>(b.date||'').localeCompare(a.date||''));
  $('prtb').innerHTML=list.map(p=>`<tr>
    <td><b>${esc(p.no)}</b></td><td>${fmtDate(p.date)}</td><td>${fmtDate(p.validUntil)}</td><td>${esc(p.client)}</td><td>${esc(p.vendor)}</td>
    <td class="num">${money(p.total)}</td><td>${statusBadge(p.status)}</td>
    <td class="row-actions">
      ${p.status!=='CONVERTED'&&can('create','invoices')?`<button class="conv" onclick="convertProforma('${p.id}')">📄</button>`:''}
      <button class="share" onclick="shareDoc('PROFORMAT','${p.id}','proformas')">📤</button>
      <button onclick="openPrintOptions('PROFORMAT','${p.id}','proformas')">🖨️</button>
      ${can('edit','proformas')?`<button class="edit" onclick="editProforma('${p.id}')">✏️</button>`:`<button class="locked">🔒</button>`}
      ${can('delete','proformas')?`<button class="del" onclick="deleteProforma('${p.id}')">🗑️</button>`:`<button class="locked" onclick="requestDelete('proformas','${p.id}','${esc(p.no)}')">🔒</button>`}
    </td></tr>`).join('')||'<tr><td colspan="8" class="muted" style="text-align:center;padding:24px">Aucun proformat.</td></tr>';
  const addBtn=document.querySelector('#proformas .panel-head .btn.p');
  if(addBtn)addBtn.style.display=can('create','proformas')?'inline-flex':'none';
}
function newProforma(){if(!can('create','proformas'))return toast('Permission refusée','error');proformaModal(null)}
function editProforma(id){if(!can('edit','proformas'))return toast('Permission refusée','error');proformaModal(id)}
function proformaModal(id){
  if(!activeClients().length)return toast('Ajoutez un client d\'abord','warn');
  if(!activeProducts().length)return toast('Ajoutez un produit d\'abord','warn');
  const e=id?active(D.proformas).find(p=>p.id===id):null;
  const p=e||{date:today(),validUntil:addDays(today(),30),client:activeClients()[0].name,vendor:U.name,items:[],discount:0,taxRate:0,notes:'',status:'DRAFT'};
  const t=today();
  modal(`<h2>${e?'Modifier':'Nouveau'} proformat</h2>
    <div class="form">
      <div><label>Client</label><select id="pfc">${activeClients().map(c=>`<option ${c.name===p.client?'selected':''}>${esc(c.name)}</option>`).join('')}</select></div>
      <div><label>Date</label><input id="pfdate" type="date" value="${p.date||t}"></div>
      <div><label>Valable jusqu'au</label><input id="pfvalid" type="date" value="${p.validUntil||addDays(t,30)}"></div>
      <div><label>Vendeur</label><input id="pfv" value="${esc(p.vendor||'')}"></div>
      <div><label>Statut</label><select id="pfstatus"><option value="DRAFT" ${p.status==='DRAFT'?'selected':''}>Brouillon</option><option value="SENT" ${p.status==='SENT'?'selected':''}>Envoyé</option><option value="ACCEPTED" ${p.status==='ACCEPTED'?'selected':''}>Accepté</option><option value="REJECTED" ${p.status==='REJECTED'?'selected':''}>Refusé</option></select></div>
    </div>
    <hr><h3>Articles</h3><div id="pfItems"></div>
    <button class="btn l" type="button" onclick="addPfItem()">+ Ajouter</button>
    <hr>
    <div class="form">
      <div><label>Remise (USD)</label><input id="pfdisc" type="number" step="0.01" min="0" value="${p.discount||0}"></div>
      <div><label>Taxe (%)</label><input id="pftax" type="number" step="0.01" min="0" value="${p.taxRate||0}"></div>
    </div>
    <label>Notes</label><textarea id="pfnotes">${esc(p.notes||'')}</textarea>
    <div class="actions"><button class="btn p" onclick="saveProforma('${id||''}')">${e?'Enregistrer':'Créer'}</button><button class="btn l" onclick="closeModal()">Annuler</button></div>`);
  const items=p.items&&p.items.length?p.items:[];
  if(items.length)items.forEach(it=>addPfItem(it));
  else addPfItem();
}
function addPfItem(data){
  const div=document.createElement('div');div.className='item';
  div.innerHTML=`<div><label>Produit</label><select class="pfProd">${activeProducts().map(p=>`<option value="${p.code}" data-price="${p.price}" ${data&&data.code===p.code?'selected':''}>${esc(p.name)} — ${money(p.price)}</option>`).join('')}</select></div><div><label>Qté</label><input class="pfQty" type="number" min="1" value="${data?data.qty:1}"></div><div><label>Prix</label><input class="pfPrice" type="number" step="0.01" value="${data?data.price:activeProducts()[0].price}"></div><button class="btn d" type="button" style="padding:9px 12px" onclick="this.parentElement.remove()">×</button>`;
  $('pfItems').appendChild(div);
  const s=div.querySelector('.pfProd'),pr=div.querySelector('.pfPrice');
  s.addEventListener('change',()=>{const o=s.options[s.selectedIndex];pr.value=o.dataset.price||0});
}
function saveProforma(id){
  const rows=[...document.querySelectorAll('#pfItems .item')];
  const items=[];let sub=0;
  for(const r of rows){
    const code=r.querySelector('.pfProd').value;
    const prod=activeProducts().find(p=>p.code===code);if(!prod)continue;
    const qty=Math.max(0,parseInt(r.querySelector('.pfQty').value,10)||0);
    const price=Math.max(0,parseFloat(r.querySelector('.pfPrice').value)||0);
    if(qty<=0)continue;
    items.push({code:prod.code,name:prod.name,cat:prod.cat,qty,price,total:qty*price});
    sub+=qty*price;
  }
  if(!items.length)return toast('Ajoutez un article','error');
  const disc=Math.max(0,parseFloat($('pfdisc').value)||0);
  const tax=Math.max(0,parseFloat($('pftax').value)||0);
  const ad=Math.max(0,sub-disc),ta=ad*(tax/100),total=ad+ta;
  const cl=$('pfc').value,cData=activeClients().find(c=>c.name===cl);
  const p={id:id||uid(),_updatedAt:now(),no:id?D.proformas.find(x=>x.id===id).no:nextNo('PRO',D.proformas),date:$('pfdate').value||today(),validUntil:$('pfvalid').value||addDays(today(),30),client:cl,clientPhone:cData?.phone||'',clientAddress:cData?.address||'',clientEmail:cData?.email||'',vendor:$('pfv').value.trim()||U.name,user:U.u,items,subtotal:sub,discount:disc,taxRate:tax,taxAmount:ta,total,status:$('pfstatus').value,rate:D.rate,notes:$('pfnotes').value.trim()};
  if(id){const i=D.proformas.findIndex(x=>x.id===id);D.proformas[i]=p;log('Modification proformat',p.no)}
  else{D.proformas.push(p);log('Création proformat',p.no+' — '+money(total),p.vendor)}
  toast('Proformat '+p.no+' enregistré','success');save();closeModal();
}
function deleteProforma(id){
  const p=D.proformas.find(x=>x.id===id);if(!p)return;
  guardDelete('proformas',id,p.no,()=>{p._deleted=true;p._updatedAt=now();log('Suppression proformat',p.no);toast('Supprimé','success');save()});
}
function convertProforma(id){
  if(!can('create','invoices'))return toast('Permission refusée','error');
  const p=D.proformas.find(x=>x.id===id);if(!p)return;
  if(p.status==='CONVERTED')return toast('Déjà converti','warn');
  if(!confirm('Convertir '+p.no+' en facture ?'))return;
  const inv={id:uid(),_updatedAt:now(),no:nextNo('INV',D.invoices),date:today(),dueDate:addDays(today(),30),client:p.client,clientPhone:p.clientPhone,clientAddress:p.clientAddress,clientEmail:p.clientEmail,vendor:p.vendor,user:U.u,items:p.items.map(it=>({...it})),subtotal:p.subtotal,discount:p.discount,taxRate:p.taxRate,taxAmount:p.taxAmount,total:p.total,paid:0,status:'UNPAID',rate:D.rate,notes:p.notes};
  D.invoices.push(inv);
  p.status='CONVERTED';p.convertedTo=inv.no;p._updatedAt=now();
  log('Conversion proformat','Proformat '+p.no+' → Facture '+inv.no,p.vendor);
  toast('Facture '+inv.no+' créée','success');save();
  printDoc('FACTURE',inv.id,'invoices');
}

function renderInvoices(){
  if(!$('itb'))return;
  const q=($('iq').value||'').toLowerCase(),st=$('ist').value;
  const list=active(D.invoices).filter(i=>(!st||i.status===st)&&((i.no+' '+i.client+' '+i.vendor).toLowerCase().includes(q))).sort((a,b)=>(b.date||'').localeCompare(a.date||''));
  $('itb').innerHTML=list.map(i=>{
    const bal=invoiceBalance(i);
    const payBtn=bal>0&&can('create','payments')?`<button class="pay" onclick="quickPay('${i.id}')" title="Encaisser">💰</button>`:'';
    const refundBtn=can('create','refunds')?`<button class="refund" onclick="newRefund('${i.id}')" title="Remboursement">↩️</button>`:'';
    const editBtn=can('edit','invoices')?`<button class="edit" onclick="editInvoice('${i.id}')" title="Modifier">✏️</button>`:'';
    const delBtn=can('delete','invoices')?`<button class="del" onclick="deleteInvoice('${i.id}')">🗑️</button>`:`<button class="locked" onclick="requestDelete('invoices','${i.id}','${esc(i.no)}')">🔒</button>`;
    return `<tr><td><b>${esc(i.no)}</b></td><td>${fmtDate(i.date)}</td><td>${esc(i.client)}</td><td>${esc(i.vendor)}</td><td class="num">${money(i.total)}</td><td class="num"><b style="color:var(--ok)">${money(invoiceDisplayPaid(i))}</b></td><td class="num">${bal>0?`<b style="color:var(--err)">${money(bal)}</b>`:money(0)}</td><td>${i.balanceZeroOverride?'<span class="badge paid">PAYÉ</span>':statusBadge(i.status)}</td><td class="row-actions">${editBtn}${payBtn}${refundBtn}<button class="share" onclick="shareDoc('FACTURE','${i.id}','invoices')">📤</button><button onclick="openPrintOptions('FACTURE','${i.id}','invoices')">🖨️</button>${delBtn}</td></tr>`;
  }).join('')||'<tr><td colspan="9" class="muted" style="text-align:center;padding:24px">Aucune facture.</td></tr>';
  const addBtn=document.querySelector('#invoices .panel-head .btn.p');
  if(addBtn)addBtn.style.display=can('create','invoices')?'inline-flex':'none';
}
function newInvoice(){invoiceModal(null)}
function editInvoice(id){if(!can('edit','invoices'))return toast('Permission refusée','error');invoiceModal(id)}
function invoiceModal(id){
  if(!activeClients().length)return toast('Ajoutez un client d\'abord','warn');
  if(!activeProducts().length)return toast('Ajoutez un produit d\'abord','warn');
  const e=id?active(D.invoices).find(i=>i.id===id):null;
  const t=today();
  const clientName=e?e.client:activeClients()[0].name;
  const discVal=e?e.discount:0;
  const taxVal=e?e.taxRate:0;
  const paidVal=e?e.paid:0;
  const notesVal=e?e.notes:'';
  
  // NOUVO: Avance Main d'oeuvre
  const laborAdvDescVal = e ? (e.laborAdvanceDesc || '') : '';
  const laborAdvAmountVal = e ? (e.laborAdvanceAmount || '') : '';
  const firstInstallmentDesc = e ? (e.firstInstallmentDesc || '') : '';
  const firstInstallmentAmount = e ? (e.firstInstallmentAmount ?? '') : '';
  const secondInstallmentDesc = e ? (e.secondInstallmentDesc || '') : '';
  const secondInstallmentAmount = e ? (e.secondInstallmentAmount ?? '') : '';
  const balanceZeroOverride = !!(e && e.balanceZeroOverride);
  const paymentReference = e ? (e.paymentReference || '') : '';

  modal(`<h2>${e?'✏️ Modifier facture '+e.no:'Nouvelle facture'}</h2>
    <div class="form">
      <div><label>Client</label><select id="ic" onchange="applyClientDiscount()">${activeClients().map(c=>`<option value="${c.id}" ${c.name===clientName?'selected':''}>${esc(c.name)}${(c.discountRate||0)>0?' — rabais '+c.discountRate+'%':''}</option>`).join('')}</select></div>
      <div><label>Date</label><input id="idate" type="date" value="${e && /^\d{4}-\d{2}-\d{2}$/.test(e.date||'')?e.date:t}" required></div>
      <div><label>Échéance</label><input id="idue" type="date" value="${e && /^\d{4}-\d{2}-\d{2}$/.test(e.dueDate||'')?e.dueDate:addDays(t,30)}"></div>
      <div><label>Vendeur</label><input id="iv" value="${esc(e?e.vendor:U.name)}"></div>
    </div>
    <hr><h3>Articles</h3>
    <div id="items"></div>
    <button class="btn l" type="button" onclick="addItem()">+ Ajouter un article</button>
    <hr>
    <div class="form">
      <div><label>Remise (USD)</label><input id="discount" type="number" step="0.01" min="0" value="${discVal}"></div>
      <div><label>Taxe (%)</label><input id="taxRate" type="number" step="0.01" min="0" value="${taxVal}"></div>
      <div><label>Payé (USD)</label><input id="paid" type="number" step="0.01" min="0" value="${paidVal}"></div>
      <div><label>Méthode de paiement</label><select id="method"><option ${(!e||e.method==='Cash')?'selected':''}>Cash</option><option ${e&&e.method==='Chèque'?'selected':''}>Chèque</option><option ${e&&e.method==='Virement'?'selected':''}>Virement</option><option ${e&&e.method==='Carte'?'selected':''}>Carte</option><option ${e&&e.method==='MonCash'?'selected':''}>MonCash</option><option ${e&&e.method==='NatCash'?'selected':''}>NatCash</option></select></div>
      <div><label>Référence du paiement (facultatif)</label><input id="paymentReference" value="${esc(paymentReference)}" placeholder="N° chèque / transaction"></div>
    </div>
    
    <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:10px;padding:14px;margin-top:16px">
      <h3 style="color:#1d4ed8;margin-bottom:8px;font-size:14px">🧾 Versements à mentionner sur la facture</h3>
      <p class="muted" style="margin:0 0 8px">Les montants saisis apparaissent sur la facture sans modifier le calcul du solde.</p>
      <div class="form">
        <div><label>1er versement — description</label><input id="firstInstallmentDesc" value="${esc(firstInstallmentDesc)}" placeholder="Ex. 1er versement par chèque"></div>
        <div><label>Montant (USD)</label><input id="firstInstallmentAmount" type="number" step="0.01" min="0" value="${firstInstallmentAmount}"></div>
        <div><label>2ème versement — description</label><input id="secondInstallmentDesc" value="${esc(secondInstallmentDesc)}" placeholder="Ex. 2ème versement"></div>
        <div><label>Montant (USD)</label><input id="secondInstallmentAmount" type="number" step="0.01" min="0" value="${secondInstallmentAmount}"></div>
      </div>
      <label style="display:flex;align-items:center;gap:9px;text-transform:none;letter-spacing:0;font-size:13px;margin-top:14px">
        <input id="balanceZeroOverride" type="checkbox" style="width:18px;height:18px;margin:0" ${balanceZeroOverride?'checked':''} ${U?.role==='ADMIN'?'':'disabled'}>
        Afficher le solde à 0,00 $ pour cette facture (ajustement manuel)
      </label>
      <p class="muted" style="margin:5px 0 0">À cocher uniquement si vous souhaitez afficher un solde nul pour ce client. Aucun paiement fictif ne sera créé.</p>
    </div>

    <!-- NOUVO SEKSYON POU AVANS MAIN D'ŒUVRE -->
    <div style="background:#fff7ed;border:1px dashed #fed7aa;border-radius:10px;padding:14px;margin-top:16px">
      <h3 style="color:#c65b20;margin-bottom:10px;font-size:14px">🔧 Avance Main d'œuvre (Hors Facture)</h3>
      <div class="form">
        <div><label>Description (ex: Main d'œuvre App 1)</label><input id="laborAdvDesc" value="${esc(laborAdvDescVal)}" placeholder="Main d'œuvre app 1"></div>
        <div><label>Montant (USD)</label><input id="laborAdvAmount" type="number" step="0.01" min="0" value="${laborAdvAmountVal}"></div>
      </div>
      <p class="muted" style="font-size:11px;margin-top:6px">💡 Ce montant s'affiche comme note sur la facture mais n'est pas compté dans le total (il est déduit du solde).</p>
    </div>

    <label>Notes générales</label><textarea id="invNotes" placeholder="Merci de votre confiance.">${esc(notesVal)}</textarea>
    <div class="actions"><button class="btn p" onclick="saveInvoice('${id||''}')">${e?'💾 Enregistrer':'Créer la facture'}</button><button class="btn l" onclick="closeModal()">Annuler</button></div>`);
  if(e&&e.items&&e.items.length)e.items.forEach(it=>addItem(it));
  else addItem();
  if(!$('idate').value)$('idate').value=t;
  if(!$('idue').value)$('idue').value=addDays($('idate').value||t,30);
  setTimeout(()=>applyClientDiscount(true),200);
}
function addItem(data){
  const d=document.createElement('div');d.className='item';
  const prods=activeProducts();
  const first=prods[0];
  const prodId=data?prods.find(p=>p.code===data.code)?.id:first?.id;
  const prodName=data?data.name:(first?.name||'');
  const price=data?data.price:(first?.price||0);
  const qty=data?data.qty:1;
  d.innerHTML=`
    <div>
      <label>Produit</label>
      <button type="button" class="prod-pick-btn" onclick="openProductPicker(this)">
        <span class="prod-name">${esc(prodName)||'<span class="placeholder">Choisir un produit…</span>'}</span>
        <span class="chev">▼</span>
      </button>
      <input type="hidden" class="prod-id" value="${prodId||''}">
      <input type="hidden" class="prod-code" value="${data?data.code:(first?.code||'')}">
      <input type="hidden" class="prod-name-hidden" value="${esc(prodName)}">
    </div>
    <div><label>Qté</label><input class="qty" type="number" min="1" value="${qty}"></div>
    <div><label>Prix</label><input class="price" type="number" step="0.01" value="${price}"></div>
    <button class="btn d" type="button" style="padding:9px 12px" onclick="this.parentElement.remove()">×</button>`;
  $('items').appendChild(d);
}
function openProductPicker(btn){
  const row=btn.closest('.item');
  const prods=activeProducts();
  const cats=[...new Set(prods.map(p=>p.cat))];
  window.__pickerTarget=row;
  $('pickerMb').innerHTML=`<h2>🔍 Choisir un produit</h2>
    <div class="picker-search">
      <span class="search-icon">🔍</span>
      <input id="pickerSearch" placeholder="Rechercher par nom, code ou catégorie…" oninput="filterPicker()" autocomplete="off">
    </div>
    <div class="toolbar" style="margin-bottom:10px">
      <select id="pickerCat" onchange="filterPicker()">
        <option value="">Toutes catégories</option>
        ${cats.map(c=>`<option>${esc(c)}</option>`).join('')}
      </select>
      <span id="pickerInfo" class="search-info"></span>
    </div>
    <div id="pickerList" class="picker-list"></div>
    <div class="actions"><button class="btn l" onclick="closePickerModal()">Annuler</button></div>`;
  $('pickerModal').classList.add('open');
  filterPicker();
  setTimeout(()=>$('pickerSearch')?.focus(),100);
}
function filterPicker(){
  const q=($('pickerSearch')?.value||'').toLowerCase().trim();
  const cat=$('pickerCat')?.value||'';
  const prods=activeProducts().filter(p=>(!cat||p.cat===cat)&&((p.name+' '+p.code+' '+p.cat).toLowerCase().includes(q)));
  if($('pickerInfo'))$('pickerInfo').textContent=prods.length+' produit(s)';
  if(!prods.length){$('pickerList').innerHTML='<div style="padding:30px;text-align:center;color:var(--muted)">Aucun produit trouvé</div>';return}
  const hl=(txt)=>{if(!q)return esc(txt);const t=esc(txt);const r=new RegExp('('+q.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+')','gi');return t.replace(r,'<mark style="background:#fef08a;color:inherit;padding:0 2px;border-radius:3px">$1</mark>')};
  $('pickerList').innerHTML=prods.map(p=>`<div class="picker-item" onclick="pickProduct('${p.id}')">
    <div><div class="pi-name">${hl(p.name)}</div><div class="pi-meta">${hl(p.code)} • ${esc(p.cat)} • Stock: ${p.stock}${(+p.stock||0)<=5?' · bas':''}</div></div>
    <div class="pi-price">${money(p.price)}</div>
  </div>`).join('');
}
function pickProduct(prodId){
  const p=activeProducts().find(x=>x.id===prodId);if(!p)return;
  const row=window.__pickerTarget;if(!row)return;
  row.querySelector('.prod-id').value=p.id;
  row.querySelector('.prod-code').value=p.code;
  row.querySelector('.prod-name-hidden').value=p.name;
  row.querySelector('.prod-name').textContent=p.name;
  row.querySelector('.price').value=p.price;
  closePickerModal();
}
function applyClientDiscount(silent){
  const cId=$('ic')?.value;if(!cId)return;
  const c=activeClients().find(x=>x.id===cId);
  if(!c||!c.discountRate){if($('discount')&&!silent){$('discount').value='0'}return}
  const rows=document.querySelectorAll('#items .item');
  let subtotal=0;
  rows.forEach(r=>{
    const q=parseInt(r.querySelector('.qty')?.value)||0;
    const p=parseFloat(r.querySelector('.price')?.value)||0;
    subtotal+=q*p;
  });
  const da=Math.round(subtotal*(c.discountRate/100)*100)/100;
  const df=$('discount');
  if(df){
    df.value=da.toFixed(2);
    df.style.background='#fef3c7';
    df.style.transition='background .3s';
    setTimeout(()=>df.style.background='',1500);
  }
  if(!silent)toast('🏷️ Rabais '+c.discountRate+'% appliqué : '+money(da),'info');
}
function saveInvoice(id){
  if(!can(id?'edit':'create','invoices'))return toast('Permission refusée','error');
  const cId=$('ic').value;
  const c=activeClients().find(x=>x.id===cId);if(!c)return toast('Client introuvable','error');
  const rows=[...document.querySelectorAll('#items .item')];
  if(!rows.length)return toast('Ajoutez un article','error');
  const items=[];let sub=0;const used={};
  for(const r of rows){
    const prodId=r.querySelector('.prod-id').value;
    const p=activeProducts().find(x=>x.id===prodId);
    if(!p)continue;
    const q=Number(r.querySelector('.qty').value);
    const pr=Number(r.querySelector('.price').value);
    if(!Number.isFinite(q)||!Number.isInteger(q)||q<0)return toast('La quantité doit être un entier positif ou nul.','error');
    if(!Number.isFinite(pr)||pr<0)return toast('Le prix doit être un nombre positif ou nul.','error');
    if(q<=0)continue;
    items.push({code:p.code,name:p.name,cat:p.cat,qty:q,price:pr,total:q*pr});
    sub+=q*pr;used[p.id]=(used[p.id]||0)+q;
  }
  if(!items.length)return toast('Articles invalides','error');
  for(const pid in used){const p=D.products.find(x=>x.id===pid);if(p){const available=(Number(p.stock)||0)+(id?((D.invoices.find(x=>x.id===id)?.items||[]).filter(it=>it.code===p.code).reduce((n,it)=>n+(Number(it.qty)||0),0)):0);if(used[pid]>available)return toast('Stock insuffisant pour « '+p.name+' ». Disponible : '+available+'.','error')}}
  const disc=Math.max(0,parseFloat($('discount').value)||0),tax=Math.max(0,parseFloat($('taxRate').value)||0);
  const ad=Math.max(0,sub-disc),ta=ad*(tax/100),total=ad+ta;
  const rawPaid=Number($('paid').value);
  if(!Number.isFinite(rawPaid)||rawPaid<0)return toast('Le montant payé est invalide.','error');
  const invBefore=id?D.invoices.find(x=>x.id===id):null;
  if(id&&!invBefore)return toast('Facture introuvable.','error');
  const ledgerPaid=invBefore?active(D.payments).filter(p=>p.invoice===invBefore.no).reduce((sum,p)=>sum+(Number(p.amount)||0),0):0;
  const pay=id?Math.max(ledgerPaid,Number(invBefore.paid)||0):rawPaid;
  if(pay>total)return toast('Le montant déjà encaissé dépasse le nouveau total. Corrigez les paiements avant de modifier cette facture.','error');
  const status=pay>=total-0.005?'PAID':pay>0?'PARTIAL':'UNPAID';
  
  // NOUVO: Rekipere valè Avans Main d'oeuvre
  const laborAdvDesc = $('laborAdvDesc').value.trim();
  const laborAdvAmount = Math.max(0, parseFloat($('laborAdvAmount').value) || 0);
  const firstInstallmentDesc=$('firstInstallmentDesc').value.trim();
  const firstInstallmentAmount=Math.max(0,parseFloat($('firstInstallmentAmount').value)||0);
  const secondInstallmentDesc=$('secondInstallmentDesc').value.trim();
  const secondInstallmentAmount=Math.max(0,parseFloat($('secondInstallmentAmount').value)||0);
  const wasOverride=!!invBefore?.balanceZeroOverride;
  const balanceZeroOverride=U?.role==='ADMIN'?$('balanceZeroOverride').checked:wasOverride;
  if(balanceZeroOverride&&!wasOverride){
    const reason=(prompt('Raison pour marquer cette facture PAYÉE sans encaissement :')||'').trim();
    if(!reason)return toast('Une raison est obligatoire.','error');
    log('Solde forcé à zéro',(invBefore?.no||'Nouvelle facture')+' — '+reason,U.name);
  }

  if(id){
    const inv=invBefore;
    (inv.items||[]).forEach(it=>{const p=D.products.find(x=>x.code===it.code);if(p){p.stock=(+p.stock||0)+(+it.qty||0);p._updatedAt=now()}});
    for(const pid in used){const p=D.products.find(x=>x.id===pid);if(p){p.stock=Math.max(0,p.stock-used[pid]);p._updatedAt=now()}}
    Object.assign(inv,{date:$('idate').value||today(),dueDate:$('idue').value||addDays(today(),30),client:c.name,clientPhone:c.phone||'',clientAddress:c.address||'',clientEmail:c.email||'',vendor:$('iv').value.trim()||U.name,items,subtotal:sub,discount:disc,taxRate:tax,taxAmount:ta,total,paid:pay,status:(balanceZeroOverride?'PAID':status),notes:$('invNotes').value.trim(),method:$('method').value,paymentReference:$('paymentReference').value.trim(),laborAdvanceDesc:laborAdvDesc,laborAdvanceAmount:laborAdvAmount,firstInstallmentDesc,firstInstallmentAmount,secondInstallmentDesc,secondInstallmentAmount,balanceZeroOverride,_updatedAt:now()});
    log('Modification facture',inv.no+' — '+money(total),inv.vendor);
    toast('Facture '+inv.no+' modifiée','success');save();closeModal();
    printDoc('FACTURE',inv.id,'invoices');
  } else {
    const inv={id:uid(),_updatedAt:now(),no:nextNo('INV',D.invoices),date:$('idate').value||today(),dueDate:$('idue').value||addDays(today(),30),client:c.name,clientPhone:c.phone||'',clientAddress:c.address||'',clientEmail:c.email||'',vendor:$('iv').value.trim()||U.name,user:U.u,items,subtotal:sub,discount:disc,taxRate:tax,taxAmount:ta,total,paid:pay,status:(balanceZeroOverride?'PAID':status),rate:D.rate,notes:$('invNotes').value.trim(),method:$('method').value,paymentReference:$('paymentReference').value.trim(),laborAdvanceDesc:laborAdvDesc,laborAdvanceAmount:laborAdvAmount,firstInstallmentDesc,firstInstallmentAmount,secondInstallmentDesc,secondInstallmentAmount,balanceZeroOverride};
    D.invoices.push(inv);
    for(const pid in used){const p=D.products.find(x=>x.id===pid);if(p){p.stock=Math.max(0,p.stock-used[pid]);p._updatedAt=now()}}
    if(pay>0)D.payments.push({id:uid(),_updatedAt:now(),date:inv.date,invoice:inv.no,client:c.name,amount:pay,method:$('method').value,user:U.u});
    log('Création facture',inv.no+' — '+money(total),inv.vendor);toast('Facture '+inv.no+' créée','success');
    save();closeModal();printDoc('FACTURE',inv.id,'invoices');
  }
}
function deleteInvoice(id){
  const inv=D.invoices.find(x=>x.id===id);if(!inv)return;
  guardDelete('invoices',id,inv.no,()=>{
    (inv.items||[]).forEach(it=>{const p=D.products.find(x=>x.code===it.code);if(p){p.stock=(+p.stock||0)+(+it.qty||0);p._updatedAt=now()}});
    D.payments.forEach(p=>{if(p.invoice===inv.no){p._deleted=true;p._updatedAt=now()}});
    inv._deleted=true;inv._updatedAt=now();
    log('Suppression facture',inv.no,inv.vendor);toast('Supprimée','success');save();
  });
}

function renderPayments(){
  if(!$('paytb'))return;
  const list=active(D.payments).slice().reverse();
  $('paytb').innerHTML=list.map(p=>`<tr><td>${fmtDate(p.date)}</td><td><b>${esc(p.invoice)}</b></td><td>${esc(p.client)}</td><td class="num"><b style="color:var(--ok)">${money(p.amount)}</b></td><td>${esc(p.method)}</td><td>${esc(p.user)}</td><td class="row-actions">${can('delete','payments')?`<button class="del" onclick="deletePayment('${p.id}')">🗑️</button>`:`<button class="locked" onclick="requestDelete('payments','${p.id}','Paiement')">🔒</button>`}</td></tr>`).join('')||'<tr><td colspan="7" class="muted" style="text-align:center;padding:24px">Aucun paiement.</td></tr>';
  const addBtn=document.querySelector('#payments .panel-head .btn.p');
  if(addBtn)addBtn.style.display=can('create','payments')?'inline-flex':'none';
}
function payForm(){
  if(!can('create','payments'))return toast('Permission refusée','error');
  const open=active(D.invoices).filter(i=>(invoiceBalance(i))>0);
  if(!open.length)return toast('Aucune facture avec solde','warn');
  modal(`<h2>Nouveau paiement</h2><label>Facture</label>
    <select id="pi" onchange="syncPayAmount()">${open.map(i=>`<option value="${i.id}">${esc(i.no)} — ${esc(i.client)} — solde ${money(invoiceBalance(i))}</option>`).join('')}</select>
    <label>Montant USD</label><input id="pa" type="number" step="0.01" min="0" value="${(open[0].total-open[0].paid-(Number(open[0].laborAdvanceAmount)||0)).toFixed(2)}">
    <label>Méthode</label><select id="pm"><option>Cash</option><option>Virement</option><option>Carte</option><option>MonCash</option><option>NatCash</option></select>
    <div class="actions"><button class="btn p" onclick="addPay()">Enregistrer</button><button class="btn l" onclick="closeModal()">Annuler</button></div>`);
}
function syncPayAmount(){
  const i=D.invoices.find(x=>x.id===$('pi').value);
  if(i)$('pa').value=(invoiceBalance(i)).toFixed(2);
}
function addPay(){
  if(!can('create','payments'))return toast('Permission refusée','error');
  const inv=D.invoices.find(x=>x.id===$('pi').value);if(!inv)return;
  const due=invoiceBalance(inv),amt=Number($('pa').value);
  if(!Number.isFinite(amt)||amt<=0)return toast('Le montant doit être supérieur à zéro.','error');
  if(amt>due+0.005)return toast('Le montant dépasse le solde de la facture ('+money(due)+').','error');
  applyPayment(inv,amt,$('pm').value);closeModal();
}
function quickPay(id){
  if(!can('create','payments'))return toast('Permission refusée','error');
  const inv=active(D.invoices).find(x=>x.id===id);if(!inv)return;
  const bal=invoiceBalance(inv);if(bal<=0)return toast('Déjà payée','warn');
  modal(`<h2>💰 Encaissement rapide</h2>
    <div style="background:#f8fafc;border:1px solid var(--line);border-radius:10px;padding:14px;margin-bottom:16px">
      <div style="display:flex;justify-content:space-between;margin-bottom:6px"><span class="muted">Facture</span><b>${esc(inv.no)}</b></div>
      <div style="display:flex;justify-content:space-between;margin-bottom:6px"><span class="muted">Client</span><b>${esc(inv.client)}</b></div>
      <div style="display:flex;justify-content:space-between;padding-top:8px;border-top:2px solid var(--ink)"><span class="muted" style="font-weight:700">Solde</span><b style="color:var(--err);font-size:16px">${money(bal)}</b></div>
    </div>
    <label>Montant reçu (USD)</label><input id="qpa" type="number" step="0.01" min="0" value="${bal.toFixed(2)}">
    <label>Méthode</label><select id="qpm"><option>Cash</option><option>Virement</option><option>Carte</option><option>MonCash</option><option>NatCash</option></select>
    <div class="actions"><button class="btn p" style="flex:1;justify-content:center" onclick="confirmQuickPay('${id}')">✓ Encaisser</button><button class="btn l" onclick="closeModal()">Annuler</button></div>`);
  setTimeout(()=>{const el=$('qpa');if(el){el.focus();el.select()}},120);
}
function confirmQuickPay(id){
  const inv=D.invoices.find(x=>x.id===id);if(!inv)return;
  const due=invoiceBalance(inv),amt=Number($('qpa').value);
  if(!Number.isFinite(amt)||amt<=0)return toast('Le montant doit être supérieur à zéro.','error');
  if(amt>due+0.005)return toast('Le montant dépasse le solde de la facture ('+money(due)+').','error');
  applyPayment(inv,amt,$('qpm').value);closeModal();
}
function applyPayment(inv,amount,method){
  inv.paid=Math.round((inv.paid+amount)*100)/100;
  inv.status=inv.paid>=inv.total-0.005?'PAID':inv.paid>0?'PARTIAL':'UNPAID';
  inv._updatedAt=now();
  D.payments.push({id:uid(),_updatedAt:now(),date:today(),invoice:inv.no,client:inv.client,amount,method,user:U.u});
  log('Paiement',inv.no+' — '+money(amount),inv.vendor);save();
  toast(inv.status==='PAID'?'✓ '+inv.no+' payée':'💰 '+money(amount)+' reçu','success');
}
function deletePayment(id){
  const p=D.payments.find(x=>x.id===id);if(!p)return;
  guardDelete('payments',id,'Paiement '+p.invoice,()=>{
    const inv=D.invoices.find(i=>i.no===p.invoice);
    if(inv){inv.paid=Math.max(0,Math.round((inv.paid-p.amount)*100)/100);inv.status=inv.paid>=inv.total-0.005?'PAID':inv.paid>0?'PARTIAL':'UNPAID';inv._updatedAt=now()}
    p._deleted=true;p._updatedAt=now();
    log('Suppression paiement',p.invoice);toast('Supprimé','success');save();
  });
}

function renderRefunds(){
  if(!$('rftb'))return;
  const q=($('rfq').value||'').toLowerCase();
  const list=active(D.refunds).filter(r=>(!q||((r.no+' '+r.client+' '+r.reason+' '+(r.productName||'')).toLowerCase().includes(q)))).sort((a,b)=>(b.date||'').localeCompare(a.date||''));
  $('rftb').innerHTML=list.map(r=>`<tr><td><b>${esc(r.no)}</b></td><td>${fmtDate(r.date)}</td><td>${esc(r.client)}</td><td>${esc(r.productName||'—')}${r.qty>1?` ×${r.qty}`:''}</td><td style="max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc((r.reason||'').substring(0,30))}</td><td class="num"><b style="color:#92400e">${money(r.amount)}</b></td><td>${esc(r.method)}</td><td>${esc(r.user)}</td><td class="row-actions">${can('delete','refunds')?`<button class="del" onclick="deleteRefund('${r.id}')">🗑️</button>`:`<button class="locked" onclick="requestDelete('refunds','${r.id}','${esc(r.no)}')">🔒</button>`}</td></tr>`).join('')||'<tr><td colspan="9" class="muted" style="text-align:center;padding:24px">Aucun remboursement.</td></tr>';
  const addBtn=document.querySelector('#refunds .panel-head .btn.p');
  if(addBtn)addBtn.style.display=can('create','refunds')?'inline-flex':'none';
}
function newRefund(invoiceId){
  if(!can('create','refunds'))return toast('Permission refusée','error');
  const inv=invoiceId?active(D.invoices).find(x=>x.id===invoiceId):null;
  modal(`<h2>↩️ Nouveau remboursement</h2>
    <div class="form">
      <div><label>Client *</label><select id="rfc">${activeClients().map(c=>`<option ${inv&&inv.client===c.name?'selected':''}>${esc(c.name)}</option>`).join('')}</select></div>
      <div><label>Date</label><input id="rfdate" type="date" value="${today()}"></div>
    </div>
    <label>Facture associée (optionnel)</label>
    <select id="rfinv" onchange="onRefundInvoiceChange()"><option value="">— Aucune —</option>${active(D.invoices).slice().reverse().map(i=>`<option value="${i.id}" ${inv&&inv.id===i.id?'selected':''}>${esc(i.no)} — ${esc(i.client)} — ${money(i.total)}</option>`).join('')}</select>
    <label>Produit retourné</label>
    <select id="rfprod" onchange="onRefundProductChange()"><option value="">— Autre —</option>${activeProducts().map(p=>`<option value="${p.id}" data-price="${p.price}">${esc(p.name)} — ${money(p.price)}</option>`).join('')}</select>
    <div class="form" style="margin-top:10px">
      <div><label>Quantité</label><input id="rfqty" type="number" min="1" value="1" oninput="onRefundProductChange()"></div>
      <div><label>Montant remboursé (USD) *</label><input id="rfamt" type="number" step="0.01" min="0" value="0"></div>
    </div>
    <label>Raison *</label><textarea id="rfreason" placeholder="Ex: Batterie défectueuse..."></textarea>
    <div class="form">
      <div><label>Méthode</label><select id="rfmethod"><option>Cash</option><option>Virement</option><option>Crédit client</option><option>MonCash</option><option>NatCash</option></select></div>
      <div><label>Réintégrer stock ?</label><select id="rfrestock"><option value="1">Oui</option><option value="0">Non</option></select></div>
    </div>
    <div class="actions"><button class="btn p" onclick="saveRefund()">↩️ Enregistrer</button><button class="btn l" onclick="closeModal()">Annuler</button></div>`);
  if(inv)setTimeout(()=>onRefundInvoiceChange(),100);
}
function onRefundInvoiceChange(){
  const invId=$('rfinv').value;if(!invId)return;
  const inv=D.invoices.find(x=>x.id===invId);if(!inv)return;
  if(!$('rfamt').value||+$('rfamt').value===0)$('rfamt').value=inv.total.toFixed(2);
}
function onRefundProductChange(){
  const sel=$('rfprod');if(!sel.value)return;
  const opt=sel.options[sel.selectedIndex];
  const price=parseFloat(opt.dataset.price||0);
  const qty=Math.max(1,parseInt($('rfqty').value,10)||1);
  $('rfamt').value=(price*qty).toFixed(2);
}
function saveRefund(){
  if(!can('create','refunds'))return toast('Permission refusée','error');
  const client=$('rfc').value,reason=$('rfreason').value.trim();
  const amount=Math.max(0,parseFloat($('rfamt').value)||0);
  if(!client)return toast('Client obligatoire','error');
  if(!reason)return toast('Raison obligatoire','error');
  if(amount<=0)return toast('Montant invalide','error');
  const productId=$('rfprod').value;
  const product=productId?activeProducts().find(p=>p.id===productId):null;
  const qty=Math.max(1,parseInt($('rfqty').value,10)||1);
  const invId=$('rfinv').value;
  const inv=invId?active(D.invoices).find(x=>x.id===invId):null;
  if(invId&&!inv)return toast('Facture associée introuvable.','error');
  if(inv&&inv.client!==client)return toast('Le client choisi ne correspond pas à la facture.','error');
  if(!Number.isInteger(qty)||qty<1)return toast('La quantité retournée doit être un entier supérieur à zéro.','error');
  const amountCents=Math.round(amount*100)/100;
  if(inv){const already=active(D.refunds).filter(r=>r.invoiceNo===inv.no).reduce((sum,r)=>sum+(Number(r.amount)||0),0);const remaining=Math.max(0,(Number(inv.total)||0)-already);if(amountCents>remaining+0.005)return toast('Le remboursement dépasse le montant encore remboursable ('+money(remaining)+').','error')}
  const restock=$('rfrestock').value==='1';
  const refund={id:uid(),_updatedAt:now(),no:nextNo('REF',D.refunds),date:$('rfdate').value||today(),client,invoiceNo:inv?inv.no:'',productCode:product?product.code:'',productName:product?product.name:'Produit retourné',qty,price:product?product.price:amountCents,total:amountCents,amount:amountCents,reason,method:$('rfmethod').value,restock,user:U.u};
  D.refunds.push(refund);
  if(restock&&product){product.stock=(+product.stock||0)+qty;product._updatedAt=now()}
  if(inv){inv.refunded=(inv.refunded||0)+amount;inv._updatedAt=now()}
  log('Remboursement',refund.no+' — '+client+' — '+money(amount),inv?inv.vendor:'');
  toast('↩️ '+refund.no+' — '+money(amount),'success');
  save();closeModal();
}
function deleteRefund(id){
  const r=D.refunds.find(x=>x.id===id);if(!r)return;
  guardDelete('refunds',id,r.no,()=>{
    if(r.restock&&r.productCode){const p=D.products.find(x=>x.code===r.productCode);if(p){p.stock=Math.max(0,(+p.stock||0)-r.qty);p._updatedAt=now()}}
    if(r.invoiceNo){const inv=D.invoices.find(i=>i.no===r.invoiceNo);if(inv){inv.refunded=Math.max(0,(inv.refunded||0)-r.amount);inv._updatedAt=now()}}
    r._deleted=true;r._updatedAt=now();
    log('Suppression remboursement',r.no);toast('Supprimé','success');save();
  });
}

const DEVICE_TYPES=['Ordinateur portable','Ordinateur de bureau','Téléphone','Tablette','Onduleur','Batterie','Panneau solaire','Contrôleur','Autre'];
