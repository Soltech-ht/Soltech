'use strict';
function renderPos(){
  if(!$('posGrid')) return;
  const cats = [...new Set(activeProducts().map(p => p.cat))];
  $('posCats').innerHTML = `<button class="pos-cat ${!posActiveCat?'active':''}" onclick="setPosCat('')">Tout</button>` +
    cats.map(c => `<button class="pos-cat ${posActiveCat===c?'active':''}" onclick="setPosCat('${esc(c).replace(/'/g,"\\'")}')">${esc(c)}</button>`).join('');
  renderPosGrid();
  renderPosCart();
}
function setPosCat(c){ posActiveCat = c; renderPos(); }
function renderPosGrid(){
  if(!$('posGrid')) return;
  const q = ($('posSearch')?.value||'').toLowerCase().trim();
  const list = activeProducts().filter(p =>
    (!posActiveCat || p.cat === posActiveCat) &&
    (!q || (p.name+' '+p.code).toLowerCase().includes(q))
  );
  $('posGrid').innerHTML = list.map(p => {
    const out = (+p.stock||0) <= 0;
    return `<button class="pos-card ${out?'out':''}" onclick="addToPos('${p.id}')" ${out?'disabled':''}>
      <div class="pc-name">${esc(p.name)}</div>
      <div class="pc-code">${esc(p.code)}</div>
      <div class="pc-price">${money(p.price)}</div>
      <div class="pc-stock">Stock: ${p.stock}${(+p.stock||0)<=5?' · bas':''}</div>
    </button>`;
  }).join('') || '<div class="pos-empty">Aucun produit</div>';
}
function addToPos(id){
  const p = activeProducts().find(x => x.id === id); if(!p) return;
  const existing = posCart.find(x => x.id === id);
  if(existing){
    if(existing.qty >= (+p.stock||0)) return toast('Stock insuffisant','warn');
    existing.qty++;
  } else {
    posCart.push({ id, code: p.code, name: p.name, price: p.price, qty: 1, stock: p.stock });
  }
  renderPosCart();
}
function updatePosQty(id, val){
  const it = posCart.find(x => x.id === id); if(!it) return;
  const n = parseInt(val) || 0;
  if(n <= 0){ posCart = posCart.filter(x => x.id !== id); }
  else { it.qty = Math.min(n, it.stock); }
  renderPosCart();
}
function removePos(id){ posCart = posCart.filter(x => x.id !== id); renderPosCart(); }
function clearPosCart(){ if(!posCart.length) return; if(!confirm('Vider le panier ?')) return; posCart = []; posGlobalDiscount = 0; posClient = null; renderPosCart(); }
function renderPosCart(){
  if(!$('posCartBody')) return;
  if(!posCart.length){
    $('posCartBody').innerHTML = '<div class="pos-empty"><div class="ico">🛒</div><div>Panier vide</div><div style="font-size:11px;margin-top:4px">Cliquez sur un produit pour l’ajouter</div></div>';
  } else {
    $('posCartBody').innerHTML = posCart.map(it => `
      <div class="pos-item">
        <div>
          <div class="pi-name">${esc(it.name)}</div>
          <div class="pi-price">${money(it.price)} × </div>
        </div>
        <input type="number" min="1" value="${it.qty}" onchange="updatePosQty('${it.id}', this.value)">
        <div class="pi-total">${money(it.price * it.qty)}</div>
        <button class="pi-del" onclick="removePos('${it.id}')">✕</button>
      </div>
    `).join('');
  }
  const sub = posCart.reduce((s, it) => s + it.price * it.qty, 0);
  const disc = posGlobalDiscount || 0;
  const total = Math.max(0, sub - disc);
  if($('posSubtotal'))$('posSubtotal').textContent = money(sub);
  if($('posDiscount'))$('posDiscount').textContent = '-' + money(disc);
  if($('posTotal'))$('posTotal').textContent = money(total);
}
function openPosOptions(){
  modal(`<h2>⚙️ Opsyon panye</h2>
    <label>Client (facultatif)</label>
    <select id="posClientSel">
      <option value="">— Pa gen kliyan —</option>
      ${activeClients().slice().sort((a,b)=>a.name.localeCompare(b.name)).map(c => `<option value="${c.id}">${esc(c.name)}${(c.discountRate||0)>0?' — '+c.discountRate+'%':''}</option>`).join('')}
    </select>
    <label>Rabè global (USD)</label>
    <input id="posDiscInput" type="number" step="0.01" min="0" value="${posGlobalDiscount}">
    <div class="actions">
      <button class="btn p" onclick="savePosOptions()">✓ Aplike</button>
      <button class="btn l" onclick="closeModal()">Annuler</button>
    </div>`);
}
function savePosOptions(){
  const cid = $('posClientSel').value;
  posClient = cid ? activeClients().find(c => c.id === cid) : null;
  posGlobalDiscount = Math.max(0, parseFloat($('posDiscInput').value) || 0);
  if(posClient && (posClient.discountRate||0) > 0 && posGlobalDiscount === 0){
    const sub = posCart.reduce((s,it)=>s+it.price*it.qty,0);
    posGlobalDiscount = Math.round(sub * (posClient.discountRate/100) * 100) / 100;
  }
  renderPosCart(); closeModal();
  toast('OPSYON APLIKE', 'success');
}
function openPosPayment(){
  if(!posCart.length) return toast('Panier vide','warn');
  const sub = posCart.reduce((s,it)=>s+it.price*it.qty,0);
  const total = Math.max(0, sub - posGlobalDiscount);
  modal(`<h2>💵 Paiement</h2>
    <div style="background:#f8fafc;border:1px solid var(--line);border-radius:10px;padding:14px;margin-bottom:16px">
      <div style="display:flex;justify-content:space-between;margin-bottom:6px"><span class="muted">Atik</span><b>${posCart.length}</b></div>
      <div style="display:flex;justify-content:space-between;padding-top:8px;border-top:2px solid var(--ink)"><span class="muted" style="font-weight:700">TOTAL</span><b style="color:var(--o);font-size:20px">${money(total)}</b></div>
    </div>
    <label>Montan resevwa (USD)</label>
    <input id="posPaid" type="number" step="0.01" min="0" value="${total.toFixed(2)}" oninput="calcPosChange()">
    <div style="background:#ecfdf5;padding:12px;border-radius:8px;margin-top:10px;text-align:center">
      <div style="font-size:11px;color:var(--muted);text-transform:uppercase">Chanj</div>
      <div id="posChangeAmt" style="font-size:22px;font-weight:800;color:var(--ok)">$0.00</div>
    </div>
    <label>Metòd</label>
    <select id="posMethod"><option>Cash</option><option>MonCash</option><option>NatCash</option><option>Carte</option><option>Virement</option></select>
    <div class="actions">
      <button class="btn p" style="flex:1;justify-content:center" onclick="completePosSale(false)">💵 Fini & Enprime</button>
      <button class="btn g" style="flex:1;justify-content:center" onclick="completePosSale(true)">✓ Fini san enprime</button>
    </div>`);
  calcPosChange();
  setTimeout(()=>{const el=$('posPaid'); if(el){el.focus(); el.select();}}, 150);
}
function calcPosChange(){
  const sub = posCart.reduce((s,it)=>s+it.price*it.qty,0);
  const total = Math.max(0, sub - posGlobalDiscount);
  const paid = parseFloat($('posPaid').value) || 0;
  const change = Math.max(0, paid - total);
  const el = $('posChangeAmt'); if(el) el.textContent = money(change);
}
function completePosSale(skipPrint){
  const sub = posCart.reduce((s,it)=>s+it.price*it.qty,0);
  const total = Math.max(0, sub - posGlobalDiscount);
  const paid = parseFloat($('posPaid').value) || 0;
  if(paid < total - 0.005) return toast('Montan peye a pa ase','error');

  for(const it of posCart){
    const p = D.products.find(x => x.id === it.id);
    if(!p || it.qty > (+p.stock||0)) return toast('Stock insuffisant pour '+it.name,'error');
  }

  let clientName = posClient ? posClient.name : 'Client de passage';
  let cData = posClient;
  if(!cData){
    let pv = D.clients.find(c => ['Kliyan pasaje','Client de passage'].includes(c.name) && !c._deleted);
    if(!pv){
      pv = { id: uid(), _updatedAt: now(), name: 'Client de passage', phone:'', address:'', email:'', discountRate:0 };
      D.clients.push(pv);
    }
    cData = pv;
  }

  const items = posCart.map(it => ({ code: it.code, name: it.name, cat: '', qty: it.qty, price: it.price, total: it.price * it.qty }));
  const inv = {
    id: uid(), _updatedAt: now(),
    no: nextNo('INV', D.invoices),
    date: today(), dueDate: today(),
    client: cData.name, clientPhone: cData.phone||'', clientAddress: cData.address||'', clientEmail: cData.email||'',
    vendor: U.name, user: U.u,
    items, subtotal: sub,
    discount: posGlobalDiscount, taxRate: 0, taxAmount: 0,
    total, paid: total, status: 'PAID',
    rate: D.rate, notes: 'Vant kès rapid'
  };
  D.invoices.push(inv);

  posCart.forEach(it => {
    const p = D.products.find(x => x.id === it.id);
    if(p){ p.stock = Math.max(0, (+p.stock||0) - it.qty); p._updatedAt = now(); }
  });

  D.payments.push({
    id: uid(), _updatedAt: now(),
    date: today(), invoice: inv.no, client: cData.name,
    amount: total, method: $('posMethod').value, user: U.u
  });

  log('Vant POS', inv.no + ' — ' + money(total));
  save();
  closeModal();

  if(!skipPrint){
    setTimeout(() => { openPrintOptions('FACTURE', inv.id, 'invoices'); }, 300);
  } else {
    toast('✓ Vant anrejistre: ' + inv.no, 'success');
  }

  posCart = []; posGlobalDiscount = 0; posClient = null;
  renderPosCart();
}

/* ═══════════════════════════════════════════════════════════════
   NETWAYAJ DOUBLON ADMIN
   ═══════════════════════════════════════════════════════════════ */
function cleanupDuplicateUsers(){
  if(U?.role !== 'ADMIN') return toast('Réservé à l’ADMIN','error');
  const grouped = new Map();
  const toDelete = [];
  D.users.forEach(u => {
    if(!u || u._deleted) return;
    const key = (u.u||'').toLowerCase() + '|' + (u.name||'').toLowerCase() + '|' + (u.role||'');
    if(grouped.has(key)){
      if(u.firebaseUid === auth?.currentUser?.uid) return;
      toDelete.push(u);
    } else {
      grouped.set(key, u);
    }
  });
  if(!toDelete.length) return toast('Pa gen doublon ✓','success');
  if(!confirm('Supprimer ' + toDelete.length + ' doublon(s) ? Cette action est irréversible.')) return;
  toDelete.forEach(u => { u._deleted = true; u._updatedAt = now(); });
  log('Nettoyage des doublons', toDelete.length + ' users');
  save();
  toast('✓ ' + toDelete.length + ' doublon(s) supprimé(s)','success');
}

/* ═══════════════════════════════════════════════════════════════
   RAPÒ AVANSE
   ═══════════════════════════════════════════════════════════════ */
function renderAdvancedReports(){
  const el = $('advReports'); if(!el) return;
  const invs = active(D.invoices);
  const prodSales = {};
  invs.forEach(i => (i.items||[]).forEach(it => {
    const k = it.code || it.name;
    if(!prodSales[k]) prodSales[k] = { name: it.name, qty: 0, total: 0 };
    prodSales[k].qty += Number(it.qty)||0;
    prodSales[k].total += Number(it.total)||0;
  }));
  const top10 = Object.values(prodSales).sort((a,b) => b.total - a.total).slice(0,10);

  const now_ = new Date();
  const months = [];
  for(let i = 5; i >= 0; i--){
    const d = new Date(now_.getFullYear(), now_.getMonth() - i, 1);
    months.push({ y: d.getFullYear(), m: d.getMonth(), label: d.toLocaleDateString('fr-FR',{month:'short',year:'2-digit'}), total: 0, count: 0 });
  }
  invs.forEach(i => {
    if(!i.date) return;
    const [y,m] = i.date.split('-').map(Number);
    const mo = months.find(x => x.y===y && x.m===(m-1));
    if(mo){ mo.total += i.total; mo.count++; }
  });
  const maxM = Math.max(...months.map(m => m.total), 1);

  el.innerHTML = `
    <div class="grid">
      <div class="panel">
        <div class="panel-head"><h3>🏆 Top 10 des produits</h3></div>
        <div class="table-wrap"><table>
          <thead><tr><th>#</th><th>Produit</th><th class="num">Qté</th><th class="num">Total</th></tr></thead>
          <tbody>${top10.map((p,i) => `<tr><td><b>${i+1}</b></td><td>${esc(p.name)}</td><td class="num">${p.qty}</td><td class="num"><b style="color:var(--o)">${money(p.total)}</b></td></tr>`).join('') || '<tr><td colspan="4" class="muted" style="text-align:center;padding:20px">Pa gen done</td></tr>'}</tbody>
        </table></div>
      </div>
      <div class="panel">
        <div class="panel-head"><h3>📈 Ventes des 6 derniers mois</h3></div>
        <div style="padding:10px 0">
          ${months.map(m => `
            <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px">
              <div style="width:60px;font-size:11px;color:var(--muted);font-weight:600">${m.label}</div>
              <div style="flex:1;background:#f1f5f9;border-radius:6px;overflow:hidden;height:22px">
                <div style="height:100%;background:linear-gradient(90deg,var(--o),var(--o-l));width:${(m.total/maxM*100).toFixed(1)}%;border-radius:6px;transition:width .5s"></div>
              </div>
              <div style="width:100px;text-align:right;font-size:11.5px;font-weight:700">${money(m.total)}</div>
            </div>
          `).join('')}
        </div>
      </div>
    </div>`;
}

function backup(){
  try{
    const b=new Blob([JSON.stringify({app:'SOLTECH',schemaVersion:11,exportedAt:now(),data:D},null,2)],{type:'application/json'});
    const a=document.createElement('a');a.href=URL.createObjectURL(b);
    a.download='SOLTECH_backup_'+today()+'.json';
    document.body.appendChild(a);a.click();
    setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000);
    toast('Sauvegarde exportée','success');
  }catch(e){toast('Erreur export','error')}
}

function restoreBackup(){
  if(U?.role !== 'ADMIN') return toast('Seul un ADMIN peut restaurer','error');
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json';
  input.onchange = e => {
    const file = e.target.files[0];
    if(!file) return;
    const reader = new FileReader();
    reader.onload = evt => {
      try {
        const parsed = JSON.parse(evt.target.result);
        if(!parsed.data) throw new Error('Ce fichier ne contient pas de données SOLTECH.');
        
        if(!confirm('⚠️ Toutes les données actuelles seront remplacées par celles du fichier. Confirmer ?')) return;
        
        D = parsed.data;
        stampLocalItems();
        sanitizeUserRecords();
        
        storage.set(K, JSON.stringify(D));
        forceOverwrite=true;
        save(); // Sovgade nan Firebase
        
        toast('✓ Données restaurées', 'success');
        setTimeout(() => location.reload(), 2000);
      } catch(err) {
        toast('Erè: ' + err.message, 'error');
      }
    };
    reader.readAsText(file);
  };
  input.click();
}

$('loginLogo').innerHTML=LOGO({height:70});
$('sideLogo').innerHTML=LOGO({height:52,dark:true});
['lu','lp'].forEach(id=>{$(id).addEventListener('keydown',e=>{if(e.key==='Enter')doLogin()})});

(function preload(){
  const local=storage.get(K);
  if(local){try{D=JSON.parse(local);stampLocalItems();sanitizeUserRecords();storage.set(K,JSON.stringify(D));}catch(e){}}
})();

