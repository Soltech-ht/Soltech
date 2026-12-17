'use strict';
function renderClients(){
  if(!$('ctb'))return;
  const q=($('cq').value||'').toLowerCase();
  const rows=activeClients().filter(c=>(c.name+' '+(c.phone||'')).toLowerCase().includes(q)).map(c=>{
    const invs=active(D.invoices).filter(i=>i.client===c.name);
    const t=invs.reduce((s,i)=>s+i.total,0),d=invs.reduce((s,i)=>s+invoiceBalance(i),0);
    const r=c.discountRate||0;
    const badge=r>=20?`<span class="badge vip">${r}% VIP</span>`:r>=10?`<span class="badge fidele">${r}%</span>`:r>0?`<span class="badge occas">${r}%</span>`:'—';
    const editBtn=can('edit','clients')?`<button onclick="clientForm('${c.id}')">✏️</button>`:`<button class="locked">🔒</button>`;
    const delBtn=can('delete','clients')?`<button class="del" onclick="deleteClient('${c.id}')">🗑️</button>`:`<button class="locked" onclick="requestDelete('clients','${c.id}','${esc(c.name).replace(/'/g,"\\'")}')">🔒</button>`;
    return `<tr><td><b>${esc(c.name)}</b></td><td>${esc(c.phone||'—')}</td><td>${badge}</td><td class="num">${money(t)}</td><td class="num">${d>0?`<b style="color:var(--err)">${money(d)}</b>`:money(0)}</td><td class="row-actions">${editBtn}${delBtn}</td></tr>`;
  });
  $('ctb').innerHTML=rows.join('')||'<tr><td colspan="6" class="muted" style="text-align:center;padding:24px">Aucun client.</td></tr>';
  const addBtn=document.querySelector('#clients .panel-head .btn.p');
  if(addBtn)addBtn.style.display=can('create','clients')?'inline-flex':'none';
}
function clientForm(id){
  if(!can(id?'edit':'create','clients'))return toast('Permission refusée','error');
  const e=id?activeClients().find(c=>c.id===id):null;
  const c=e||{name:'',phone:'',address:'',email:'',discountRate:0,discountNote:''};
  modal(`<h2>${e?'Modifier':'Nouveau'} client</h2>
    <div class="form">
      <div><label>Nom complet *</label><input id="cn" value="${esc(c.name)}"></div>
      <div><label>Téléphone</label><input id="cp" value="${esc(c.phone||'')}"></div>
      <div><label>Adresse</label><input id="ca" value="${esc(c.address||'')}"></div>
      <div><label>Email</label><input id="ce" type="email" value="${esc(c.email||'')}"></div>
    </div>
    <hr style="margin:16px 0">
    <h3 style="font-size:14px;color:var(--o)">🏷️ Rabais de fidélité (optionnel)</h3>
    <div class="form">
      <div><label>Taux de rabais (%)</label><input id="cdr" type="number" min="0" max="50" value="${c.discountRate||0}"></div>
      <div><label>Note interne</label><input id="cdn" value="${esc(c.discountNote||'')}" placeholder="Ex: Client fidèle"></div>
    </div>
    <p class="muted" style="font-size:11.5px;margin-top:4px">💡 Rabais appliqué automatiquement lors d'une facture.</p>
    <div class="actions"><button class="btn p" onclick="saveClient('${id||''}')">${e?'Enregistrer':'Ajouter'}</button><button class="btn l" onclick="closeModal()">Annuler</button></div>`);
}
function saveClient(id){
  if(!can(id?'edit':'create','clients'))return toast('Permission refusée','error');
  const name=$('cn').value.trim();
  if(!name)return toast('Nom obligatoire','error');
  const pl={_updatedAt:now(),name,phone:$('cp').value.trim(),address:$('ca').value.trim(),email:$('ce').value.trim(),discountRate:Math.max(0,Math.min(50,parseInt($('cdr').value)||0)),discountNote:($('cdn').value||'').trim()};
  if(id){
    const c=D.clients.find(x=>x.id===id);if(!c)return;
    const on=c.name;Object.assign(c,pl);
    if(on!==name){
      D.invoices.forEach(i=>{if(i.client===on)i.client=name});
      D.payments.forEach(p=>{if(p.client===on)p.client=name});
      D.proformas.forEach(p=>{if(p.client===on)p.client=name});
      D.repairs.forEach(r=>{if(r.client===on)r.client=name});
      D.refunds.forEach(r=>{if(r.client===on)r.client=name});
    }
    log('Modification client',name);toast('Client modifié','success');
  }else{D.clients.push({id:uid(),...pl});log('Ajout client',name);toast('Client ajouté','success')}
  save();closeModal();
}
function deleteClient(id){
  const c=D.clients.find(x=>x.id===id);if(!c)return;
  if(active(D.invoices).some(i=>i.client===c.name))return toast('Impossible : factures existantes','error');
  guardDelete('clients',id,c.name,()=>{
    c._deleted=true;c._updatedAt=now();
    log('Suppression client',c.name);toast('Supprimé','success');save();
  });
}

function clearProductSearch(){const inp=$('pq');if(inp){inp.value='';inp.focus()}renderProducts()}
function renderProducts(){
  if(!$('ptb'))return;
  const ov=$('pcat').value;
  $('pcat').innerHTML='<option value="">Toutes catégories</option>'+activeCats().map(c=>`<option>${esc(c)}</option>`).join('');
  $('pcat').value=activeCats().includes(ov)?ov:'';
  const q=($('pq').value||'').toLowerCase().trim(),cat=$('pcat').value;
  const box=$('pqBox');if(box)box.classList.toggle('has-text',!!q);
  const all=activeProducts();
  const filtered=all.filter(p=>(!cat||p.cat===cat)&&((p.name+' '+p.code+' '+p.cat).toLowerCase().includes(q)));
  const info=$('pqInfo');
  if(info){if(!q&&!cat)info.textContent=all.length+' produit(s)';else info.textContent=filtered.length+' / '+all.length}
  const hl=(txt)=>{if(!q)return esc(txt);const t=esc(txt);const r=new RegExp('('+q.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+')','gi');return t.replace(r,'<mark style="background:#fef08a;color:inherit;padding:0 2px;border-radius:3px">$1</mark>')};
  const rows=filtered.map(p=>{
    const s=+p.stock||0,sc=s<=3?'low':'ok';
    const editBtn=can('edit','products')?`<button onclick="productForm('${p.id}')">✏️</button>`:`<button class="locked">🔒</button>`;
    const delBtn=can('delete','products')?`<button class="del" onclick="deleteProduct('${p.id}')">🗑️</button>`:`<button class="locked" onclick="requestDelete('products','${p.id}','${esc(p.name).replace(/'/g,"\\'")}')">🔒</button>`;
    return `<tr><td><code style="font-family:monospace;font-size:12px;color:var(--muted)">${hl(p.code)}</code></td><td><b>${hl(p.name)}</b></td><td>${esc(p.cat)}</td><td class="num"><span class="badge ${sc}">${s}</span></td><td class="num">${money(p.price)}</td><td class="row-actions">${editBtn}${delBtn}</td></tr>`;
  });
  $('ptb').innerHTML=rows.join('')||`<tr><td colspan="6" class="muted" style="text-align:center;padding:24px">${q||cat?'Aucun résultat.':'Aucun produit. Ajoutez-en un!'}</td></tr>`;
  const addBtn=document.querySelector('#products .panel-head .btn.p');
  if(addBtn)addBtn.style.display=can('create','products')?'inline-flex':'none';
}
function productForm(id){
  if(!can(id?'edit':'create','products'))return toast('Permission refusée','error');
  if(!activeCats().length)return toast('Ajoutez une catégorie d\'abord','warn');
  const e=id?activeProducts().find(p=>p.id===id):null;
  const p=e||{code:'',name:'',cat:activeCats()[0],stock:0,price:0};
  const autoCode = e ? p.code : generateProductCode(p.cat);
  modal(`<h2>${e?'Modifier':'Nouveau'} produit</h2>
    <div class="form">
      <div>
        <label>Code ${e?'':'<span style="color:var(--o);text-transform:none;font-weight:400;letter-spacing:0">(auto, modifiable)</span>'}</label>
        <div style="display:flex;gap:6px">
          <input id="pncode" value="${esc(autoCode)}" style="flex:1">
          ${e?'':`<button type="button" class="btn l s" onclick="autoFillCode(true)" title="Régénérer">🔄</button>`}
        </div>
      </div>
      <div><label>Nom *</label><input id="pn" value="${esc(p.name)}"></div>
      <div><label>Catégorie</label><select id="pcn" onchange="autoFillCode(true)">${activeCats().map(c=>`<option ${c===p.cat?'selected':''}>${esc(c)}</option>`).join('')}</select></div>
      <div><label>Stock</label><input id="ps" type="number" min="0" value="${p.stock}"></div>
      <div><label>Prix USD</label><input id="pp" type="number" step="0.01" min="0" value="${p.price}"></div>
    </div>
    <p class="muted" style="font-size:11px;margin-top:6px">💡 Le code est généré automatiquement à partir de la catégorie.</p>
    <div class="actions"><button class="btn p" onclick="saveProduct('${id||''}')">${e?'Enregistrer':'Ajouter'}</button><button class="btn l" onclick="closeModal()">Annuler</button></div>`);
}
function autoFillCode(force){
  const codeEl=$('pncode');if(!codeEl)return;
  if(force===true||!codeEl.value.trim())codeEl.value=generateProductCode($('pcn').value);
}
function saveProduct(id){
  if(!can(id?'edit':'create','products'))return toast('Permission refusée','error');
  let code=$('pncode').value.trim();
  const name=$('pn').value.trim();
  if(!code)code=generateProductCode($('pcn').value);
  if(!name)return toast('Le nom est obligatoire','error');
  if(activeProducts().some(p=>p.code===code&&p.id!==id))return toast('Code déjà utilisé','error');
  const pl={_updatedAt:now(),code,name,cat:$('pcn').value,stock:Math.max(0,+$('ps').value||0),price:Math.max(0,+$('pp').value||0)};
  if(id){const p=D.products.find(x=>x.id===id);if(!p)return;Object.assign(p,pl);log('Modification produit',code);toast('Modifié','success')}
  else{D.products.push({id:uid(),...pl});log('Ajout produit',code);toast('Ajouté','success')}
  save();closeModal();
}
function deleteProduct(id){
  const p=D.products.find(x=>x.id===id);if(!p)return;
  guardDelete('products',id,p.name,()=>{
    p._deleted=true;p._updatedAt=now();
    log('Suppression produit',p.code);toast('Supprimé','success');save();
  });
}

function renderCats(){
  if(!$('catsGrid'))return;
  const cats=activeCats();
  $('catsGrid').innerHTML=cats.map((c)=>{
    const n=activeProducts().filter(p=>p.cat===c).length;
    const idx=D.cats.indexOf(c);
    const del=can('delete','cats')?`<button class="del" onclick="deleteCategory(${idx})">×</button>`:`<button class="del" onclick="requestDelete('cats','${idx}','${esc(c).replace(/'/g,"\\'")}')">🔒</button>`;
    return `<div class="cat">${del}<b>${esc(c)}</b><br><span class="muted">${n} produit${n>1?'s':''}</span></div>`;
  }).join('')||'<span class="muted">Aucune catégorie.</span>';
  const addBtn=document.querySelector('#cats .panel-head .btn.p');
  if(addBtn)addBtn.style.display=can('create','cats')?'inline-flex':'none';
}
function catForm(){
  if(!can('create','cats'))return toast('Permission refusée','error');
  modal(`<h2>Nouvelle catégorie</h2><label>Nom</label><input id="catn"><div class="actions"><button class="btn p" onclick="addCat()">Créer</button><button class="btn l" onclick="closeModal()">Annuler</button></div>`);
}
function addCat(){
  const n=$('catn').value.trim();
  if(!n)return toast('Nom obligatoire','error');
  if(activeCats().includes(n))return toast('Déjà existante','error');
  D.cats.push(n);log('Ajout catégorie',n);toast('Créée','success');save();closeModal();
}
function deleteCategory(i){
  const n=D.cats[i];if(!n)return;
  if(activeProducts().filter(p=>p.cat===n).length>0)return toast('Produits dans cette catégorie','error');
  guardDelete('cats',i,n,()=>{
    D.cats.splice(i,1);
    if(!D._deletedCats)D._deletedCats=[];
    if(!D._deletedCats.includes(n))D._deletedCats.push(n);
    D._updatedAt=now();
    log('Suppression catégorie',n);toast('Supprimée','success');save();
  });
}

function nextNo(prefix,arr){
  const y=new Date().getFullYear(),p=prefix+'-'+y+'-';
  const nums=active(arr).map(x=>x.no).filter(n=>typeof n==='string'&&n.startsWith(p)).map(n=>parseInt(n.slice(p.length),10)).filter(n=>!isNaN(n));
  const m=nums.length?Math.max(...nums):0;
  return p+String(m+1).padStart(5,'0');
}

function getClientCategory(rate){
  if(rate>=20)return {label:'VIP',cls:'vip'};
  if(rate>=10)return {label:'Fidélité',cls:'fidele'};
  if(rate>0)return {label:'Occasionnel',cls:'occas'};
  return {label:'Sans rabais',cls:'draft'};
}
function getClientInvoiceStats(clientName){
  const invs=active(D.invoices).filter(i=>i.client===clientName);
  return {count:invs.length,total:invs.reduce((s,i)=>s+i.total,0),discountTotal:invs.reduce((s,i)=>s+(i.discount||0),0)};
}
function renderDiscounts(){
  if(!$('dtb'))return;
  const q=($('dq')?.value||'').toLowerCase();
  const st=$('dst')?.value||'';
  const invs=active(D.invoices);
  const clientsWithDiscount=activeClients().filter(c=>(c.discountRate||0)>0);
  const totalDiscountGiven=invs.reduce((s,i)=>s+(i.discount||0),0);
  const invoicesWithDiscount=invs.filter(i=>(i.discount||0)>0).length;
  if($('dCount'))$('dCount').textContent=clientsWithDiscount.length;
  if($('dTotal'))$('dTotal').textContent=money(totalDiscountGiven);
  if($('dInvoices'))$('dInvoices').textContent=invoicesWithDiscount;
  if($('dSavings'))$('dSavings').textContent=money(totalDiscountGiven);
  let filtered=activeClients().filter(c=>(c.name+' '+(c.phone||'')).toLowerCase().includes(q));
  if(st==='VIP')filtered=filtered.filter(c=>(c.discountRate||0)>=20);
  else if(st==='FIDELITE')filtered=filtered.filter(c=>(c.discountRate||0)>=10&&(c.discountRate||0)<20);
  else if(st==='OCCASIONNEL')filtered=filtered.filter(c=>(c.discountRate||0)>0&&(c.discountRate||0)<10);
  else if(st==='NONE')filtered=filtered.filter(c=>!(c.discountRate||0));
  filtered.sort((a,b)=>(b.discountRate||0)-(a.discountRate||0));
  $('dtb').innerHTML=filtered.map(c=>{
    const rate=c.discountRate||0;
    const cat=getClientCategory(rate);
    const stats=getClientInvoiceStats(c.name);
    return `<tr><td><b>${esc(c.name)}</b><br><span class="muted">${esc(c.phone||'—')}</span></td><td><span class="badge ${cat.cls}">${cat.label}</span></td><td class="num"><b>${rate>0?rate+'%':'—'}</b></td><td class="num">${stats.count}</td><td class="num">${money(stats.total)}</td><td class="num"><b style="color:var(--purple)">${money(stats.discountTotal)}</b></td><td>${rate>0?'<span class="badge ok">Actif</span>':'<span class="badge draft">Inactif</span>'}</td><td class="row-actions">${can('edit','clients')?`<button onclick="discountForm('${c.id}')">🏷️</button>`:''}</td></tr>`;
  }).join('')||'<tr><td colspan="8" class="muted" style="text-align:center;padding:24px">Aucun client.</td></tr>';
}
function discountForm(clientId){
  if(!can('edit','clients'))return toast('Permission refusée','error');
  let client;
  if(clientId){
    client=activeClients().find(x=>x.id===clientId);
    if(!client)return toast('Client introuvable','error');
  } else {
    if(!activeClients().length)return toast('Ajoutez un client d\'abord','warn');
    modal(`<h2>🏷️ Attribuer un rabais</h2><p class="muted" style="margin-bottom:14px">Choisissez le client.</p>
      <label>Client</label>
      <select id="dfPickClient"><option value="">— Choisir —</option>${activeClients().slice().sort((a,b)=>a.name.localeCompare(b.name)).map(c=>`<option value="${c.id}">${esc(c.name)}${(c.discountRate||0)>0?' — '+c.discountRate+'%':''}</option>`).join('')}</select>
      <div class="actions"><button class="btn p" onclick="openDiscountForSelected()">Continuer →</button><button class="btn l" onclick="closeModal()">Annuler</button></div>`);
    return;
  }
  const rate=client.discountRate||0;
  const stats=getClientInvoiceStats(client.name);
  const cat=getClientCategory(rate);
  modal(`<h2>🏷️ Rabais — ${esc(client.name)}</h2>
    <div style="background:#f8fafc;border:1px solid var(--line);border-radius:10px;padding:14px;margin-bottom:16px">
      <div style="display:flex;justify-content:space-between;margin-bottom:6px"><span class="muted">Catégorie</span><span class="badge ${cat.cls}">${cat.label}</span></div>
      <div style="display:flex;justify-content:space-between;margin-bottom:6px"><span class="muted">Factures</span><b>${stats.count}</b></div>
      <div style="display:flex;justify-content:space-between;padding-top:8px;border-top:2px solid var(--ink)"><span class="muted" style="font-weight:700">Rabais donné</span><b style="color:var(--purple);font-size:16px">${money(stats.discountTotal)}</b></div>
    </div>
    <label>Taux de rabais (%)</label>
    <input id="dfRate" type="number" step="1" min="0" max="50" value="${rate}">
    <div style="display:flex;gap:6px;margin-top:10px;flex-wrap:wrap">
      <button class="btn l s" onclick="quickSetDiscount(5)">5%</button>
      <button class="btn l s" onclick="quickSetDiscount(10)">10%</button>
      <button class="btn l s" onclick="quickSetDiscount(20)">20%</button>
      <button class="btn l s" onclick="quickSetDiscount(30)">30%</button>
      <button class="btn l s" onclick="quickSetDiscount(0)">Retirer</button>
    </div>
    <label style="margin-top:14px">Note interne</label>
    <input id="dfNote" value="${esc(client.discountNote||'')}" placeholder="Ex: Client fidèle">
    <div class="actions"><button class="btn p" onclick="saveDiscount('${clientId}')">💾 Enregistrer</button><button class="btn l" onclick="closeModal()">Annuler</button></div>`);
}
function openDiscountForSelected(){
  const cid=$('dfPickClient')?.value;
  if(!cid)return toast('Choisissez un client','error');
  closeModal();setTimeout(()=>discountForm(cid),100);
}
function quickSetDiscount(v){const el=$('dfRate');if(el){el.value=v;el.focus()}}
function saveDiscount(clientId){
  if(!can('edit','clients'))return toast('Permission refusée','error');
  const c=D.clients.find(x=>x.id===clientId);if(!c)return;
  const rate=Math.max(0,Math.min(50,parseInt($('dfRate').value)||0));
  const note=$('dfNote').value.trim();
  const oldRate=c.discountRate||0;
  c.discountRate=rate;c.discountNote=note;c._updatedAt=now();
  log('Rabais modifié',c.name+' : '+oldRate+'% → '+rate+'%');
  toast(rate>0?'✓ Rabais '+rate+'% pour '+c.name:'✓ Rabais retiré','success');
  save();closeModal();
}

