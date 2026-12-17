'use strict';
function renderQrCode(containerId,qrData){
  const box=document.getElementById(containerId);
  if(!box)return;
  box.innerHTML='';
  const qrUrl='https://api.qrserver.com/v1/create-qr-code/?size=200x200&color=0f172a&bgcolor=ffffff&margin=2&data='+encodeURIComponent(qrData);
  const img=document.createElement('img');
  img.src=qrUrl;
  img.alt='QR';
  img.width=90;img.height=90;
  img.style.display='block';
  img.style.margin='0 auto';
  img.crossOrigin='anonymous';
  box.appendChild(img);
}
function printDoc(kind,id,collection){
  const obj=active(D[collection]).find(x=>x.id===id);if(!obj)return;
  window.__shareKind=kind;window.__shareId=id;window.__shareCol=collection;
  const C=D.company;
  if(kind==='REP'){renderRepairDoc(obj);return}
  let items=obj.items||[],extraNote='';
  const itemsHTML=items.map((x,i)=>`<tr><td class="idx" style="text-align:center;color:#64748b;font-weight:600">${i+1}</td><td style="font-family:monospace;font-size:10.5px;color:#64748b">${esc(x.code)}</td><td>${esc(x.name)}${x.cat?`<br><span style="font-size:10px;color:#64748b">${esc(x.cat)}</span>`:''}</td><td style="text-align:center;white-space:nowrap;">${x.qty}</td><td style="text-align:right">${money(x.price)}</td><td style="text-align:right">${money(x.total)}</td></tr>`).join('')+extraNote;
  let title='',subtitle='',warning='',statusLine='';
  if(kind==='FACTURE'){
    title='FACTURE';subtitle='Invoice';
    const sMap={PAID:['PAYÉE','#059669'],PARTIAL:['PARTIELLEMENT PAYÉE','#d97706'],UNPAID:['IMPAYÉE','#dc2626']};
    const [sl,sc]=obj.balanceZeroOverride?['PAYÉE','#059669']:(sMap[obj.status]||['—','#64748b']);
    statusLine=`<tr><td style="color:#64748b;padding-right:10px;width:48%">Statut</td><td style="text-align:right;font-weight:600;color:${sc}">${sl}</td></tr>`;
  } else {
    title='PROFORMAT';subtitle='Devis · Quotation';
    warning='<div style="background:#fffbeb;border:1px solid #fde68a;color:#92400e;padding:8px 12px;border-radius:8px;font-size:10.5px;font-weight:600;margin-bottom:12px;text-align:center">⚠ Ce document est un proformat (devis).</div>';
    const sMap={DRAFT:['Brouillon','#64748b'],SENT:['Envoyé','#2563eb'],ACCEPTED:['Accepté','#059669'],REJECTED:['Refusé','#dc2626'],CONVERTED:['Converti','#7c3aed']};
    const [sl,sc]=sMap[obj.status]||['Brouillon','#64748b'];
    statusLine=`<tr><td style="color:#64748b;padding-right:10px;width:48%">Statut</td><td style="text-align:right;font-weight:600;color:${sc}">${sl}</td></tr>`;
  }
  const dateLines=kind==='PROFORMAT'
    ?`<tr><td style="color:#64748b;padding-right:10px;width:48%">Date</td><td style="text-align:right;font-weight:600">${fmtDate(obj.date)}</td></tr><tr><td style="color:#64748b;padding-right:10px;width:48%">Valable jusqu'au</td><td style="text-align:right;font-weight:600">${fmtDate(obj.validUntil)}</td></tr>`
    :`<tr><td style="color:#64748b;padding-right:10px;width:48%">Émission</td><td style="text-align:right;font-weight:600">${fmtDate(obj.date)}</td></tr><tr><td style="color:#64748b;padding-right:10px;width:48%">Échéance</td><td style="text-align:right;font-weight:600">${fmtDate(obj.dueDate||addDays(obj.date,30))}</td></tr>`;
  
  // BALANCE CALCULATION
  const laborAdv = Number(obj.laborAdvanceAmount) || 0;
  const bal = invoiceBalance(obj);

  const showPaid=(kind==='FACTURE');
  const manualDisplayPaid=invoiceDisplayPaid(obj);
  const lastPay=showPaid?(obj.balanceZeroOverride&&manualDisplayPaid>0?{amount:manualDisplayPaid,date:obj.date}:getLastPayment(obj.no)):null;
  const bankName=(C.bank||'SOLTECH ENERGIE');
  const qrData=buildQrData(obj,kind);

  $('printArea').innerHTML=`<div class="doc">
    <div class="doc-header" style="display:flex;justify-content:space-between;align-items:flex-start;gap:18px;padding-bottom:12px;border-bottom:2px solid #c65b20;margin-bottom:14px">
      <div class="doc-logo" style="max-width:220px;line-height:0;min-height:70px">${LOGO({height:70})}</div>
      <div style="text-align:right;min-width:160px">
        <div class="doc-title" style="font-size:26px;font-weight:900;color:#c65b20;letter-spacing:2px;line-height:1;margin:0">${title}</div>
        <div style="font-size:9.5px;color:#64748b;letter-spacing:.15em;text-transform:uppercase;margin-top:2px">${subtitle}</div>
        <div style="font-family:monospace;font-size:12px;font-weight:700;margin-top:8px;background:#f1f5f9;padding:4px 8px;border-radius:5px;display:inline-block">${esc(obj.no)}</div>
        <div style="margin-top:10px"><div class="inv-qr" id="invQrBox"></div><div class="inv-qr-label">SCANNER POUR VÉRIFIER</div></div>
      </div>
    </div>
    ${warning}
    <div style="display:grid;grid-template-columns:1.2fr 1.2fr 1fr;gap:16px;margin-bottom:14px">
      <div><div style="font-size:9.5px;text-transform:uppercase;letter-spacing:.12em;color:#64748b;margin:0 0 5px;font-weight:700">Émetteur</div>
        <div style="font-size:11px;line-height:1.45"><strong style="font-size:12.5px;display:block;margin-bottom:1px">${esc(C.name)}</strong>${esc(C.tagline)}<br>${esc(C.address)}, ${esc(C.country)}<br>Tél : ${esc(C.phones)}<br>${esc(C.email)}</div>
      </div>
      <div><div style="font-size:9.5px;text-transform:uppercase;letter-spacing:.12em;color:#64748b;margin:0 0 5px;font-weight:700">${kind==='PROFORMAT'?'Destinataire':'Facturé à'}</div>
        <div style="font-size:11px;line-height:1.45"><strong style="font-size:12.5px;display:block;margin-bottom:1px">${esc(obj.client)}</strong>${obj.clientAddress?esc(obj.clientAddress)+'<br>':''}${obj.clientPhone?'Tél : '+esc(obj.clientPhone)+'<br>':''}${obj.clientEmail?esc(obj.clientEmail):''}</div>
      </div>
      <div><div style="font-size:9.5px;text-transform:uppercase;letter-spacing:.12em;color:#64748b;margin:0 0 5px;font-weight:700">Détails</div>
        <table style="width:100%;font-size:11px">${dateLines}<tr><td style="color:#64748b;padding-right:10px;width:48%">Vendeur</td><td style="text-align:right;font-weight:600">${esc(obj.vendor)}</td></tr>${kind==='FACTURE'&&obj.method?`<tr><td style="color:#64748b;padding-right:10px;width:48%">Mode de règlement</td><td style="text-align:right;font-weight:600">${esc(obj.method)}</td></tr>`:''}${kind==='FACTURE'&&obj.paymentReference?`<tr><td style="color:#64748b;padding-right:10px;width:48%">Référence</td><td style="text-align:right;font-weight:600">${esc(obj.paymentReference)}</td></tr>`:''}${statusLine}</table>
      </div>
    </div>
    <table style="width:100%;border-collapse:collapse;margin-bottom:12px">
      <thead><tr style="background:#c65b20;color:#fff">
        <th style="padding:7px 9px;font-size:10px;text-transform:uppercase;text-align:left;width:24px">#</th>
        <th style="padding:7px 9px;font-size:10px;text-transform:uppercase;text-align:left;width:78px">Code</th>
        <th style="padding:7px 9px;font-size:10px;text-transform:uppercase;text-align:left">Description</th>
        <th style="padding:7px 9px;font-size:10px;text-transform:uppercase;text-align:center;width:60px;white-space:nowrap;">Qté</th>
        <th style="padding:7px 9px;font-size:10px;text-transform:uppercase;text-align:right;width:95px">Prix unit.</th>
        <th style="padding:7px 9px;font-size:10px;text-transform:uppercase;text-align:right;width:105px">Montant</th>
      </tr></thead>
      <tbody style="font-size:11.5px">${itemsHTML}</tbody>
    </table>
    <div class="no-break">
      <div style="display:grid;grid-template-columns:1.3fr 1fr;gap:18px;margin-top:12px;padding-top:12px;border-top:1px dashed #e2e8f0">
        <div>
          <div style="font-size:9.5px;text-transform:uppercase;letter-spacing:.12em;color:#64748b;margin:0 0 5px;font-weight:700">Notes &amp; conditions</div>
          <p style="margin:0 0 8px;font-size:11px;color:#334155;line-height:1.45">${esc(obj.notes||'Merci de votre confiance.').replace(/\n/g,'<br>')}</p>
          <div style="font-size:9.5px;text-transform:uppercase;letter-spacing:.12em;color:#64748b;margin:10px 0 5px;font-weight:700">Coordonnées bancaires</div>
          <p style="font-size:10.5px;color:#64748b;margin:0">Paiement à l'ordre de <b>${esc(bankName)}</b><br>Mobile Money : MonCash / NatCash</p>
        </div>
        <div style="font-size:11.5px">
          <div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid #e2e8f0"><span style="color:#64748b">Sous-total</span><span style="font-weight:600">${money(obj.subtotal)}</span></div>
          ${obj.discount>0?`<div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid #e2e8f0"><span style="color:#64748b">Remise</span><span style="font-weight:600;color:#dc2626">− ${money(obj.discount)}</span></div>`:''}
          ${obj.taxRate>0?`<div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid #e2e8f0"><span style="color:#64748b">Taxe (${obj.taxRate}%)</span><span style="font-weight:600">${money(obj.taxAmount)}</span></div>`:''}
          <div style="display:flex;justify-content:space-between;padding:7px 0;border-top:2px solid #0f172a;border-bottom:2px solid #0f172a;margin-top:4px;font-size:13.5px"><span style="font-weight:800;text-transform:uppercase">${kind==='PROFORMAT'?'Total proformat':'Total'}</span><span style="color:#c65b20;font-weight:800;font-size:14.5px">${money(obj.total)}<span style="display:block;font-size:9.5px;color:#64748b;font-weight:400">${htg(obj.total,obj.rate||D.rate)}</span></span></div>
          ${showPaid?`<div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid #e2e8f0"><span style="color:#64748b">Versement</span><span style="font-weight:600;color:#059669">${money(manualDisplayPaid)}</span></div>
          ${lastPay?`<div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid #e2e8f0;background:#f0fdf4"><span style="color:#64748b">Dernier versement (${fmtDate(lastPay.date)})</span><span style="font-weight:600;color:#059669">${money(lastPay.amount)}</span></div>`:''}
          ${obj.firstInstallmentAmount>0 || obj.firstInstallmentDesc || obj.secondInstallmentAmount>0 || obj.secondInstallmentDesc ? `<div style="margin-top:7px;padding-top:5px;border-top:1px dashed #cbd5e1;font-size:9px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#64748b">Détail des versements</div>`:''}
          ${obj.firstInstallmentAmount>0 || obj.firstInstallmentDesc ? `<div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid #e2e8f0"><span style="color:#64748b">${esc(obj.firstInstallmentDesc||'1er versement')}</span><span style="font-weight:600">${money(obj.firstInstallmentAmount||0)}</span></div>`:''}
          ${obj.secondInstallmentAmount>0 || obj.secondInstallmentDesc ? `<div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid #e2e8f0"><span style="color:#64748b">${esc(obj.secondInstallmentDesc||'2ème versement')}</span><span style="font-weight:600">${money(obj.secondInstallmentAmount||0)}</span></div>`:''}
          ${laborAdv > 0 ? `
            <div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid #e2e8f0;background:#fff7ed;color:#c65b20">
              <span style="font-weight:700">Avance MO: ${esc(obj.laborAdvanceDesc || 'Main d\'oeuvre')}</span>
              <span style="font-weight:700">-${money(laborAdv)}</span>
            </div>
          ` : ''}
          <div style="display:flex;justify-content:space-between;padding:6px 0 4px;border-top:1px dashed #e2e8f0;border-bottom:1px solid #e2e8f0;margin-top:4px"><span style="color:#64748b;font-weight:700">Balance</span><span style="font-weight:800;color:${bal>0?'#dc2626':'#059669'}">${money(bal)}<span style="display:block;font-size:9.5px;color:#64748b;font-weight:400">${htg(bal,obj.rate||D.rate)}</span></span></div>`:''}
        </div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:40px;margin-top:22px">
        <div style="border-top:1px solid #0f172a;padding-top:4px;font-size:10px;color:#64748b;text-align:center">${kind==='PROFORMAT'?'Signature du client':'Signature autorisée'}</div>
        <div style="border-top:1px dashed #e2e8f0;padding-top:4px;font-size:10px;color:#64748b;text-align:center">Cachet et date</div>
      </div>
      <div style="margin-top:16px;padding-top:10px;border-top:2px solid #c65b20;text-align:center;font-size:10px;color:#64748b">
        <div style="font-size:12px;color:#c65b20;font-weight:700;margin-bottom:3px">✨ ${esc(C.thankYouMessage||'Merci de votre confiance !')}</div>
        <div style="font-size:10.5px;color:#334155;font-style:italic;margin-bottom:6px">${esc(C.extraMessage||'')}</div>
        <div>${esc(C.name)} — ${esc(C.tagline)} · ${esc(C.address)}, ${esc(C.country)} · ${esc(C.phones)}</div>
        <div style="margin-top:2px">Généré le ${new Date().toLocaleString('fr-FR')} · ${esc(obj.no)}</div>
      </div>
    </div>
  </div>
  <div class="no-print" style="text-align:center;margin-top:24px;display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
    <button class="btn p" onclick="openPrintOptions('${kind}','${obj.id}','${collection}')">🖨️ Enprime</button>
    <button class="btn wa" onclick="shareDoc('${kind}','${obj.id}','${collection}')">📤 Partager PDF</button>
    ${kind==='PROFORMAT'&&obj.status!=='CONVERTED'&&can('create','invoices')?`<button class="btn b" onclick="convertProforma('${obj.id}')">📄 Convertir en facture</button>`:''}
    ${kind==='FACTURE'&&bal>0&&can('create','payments')?`<button class="btn g" onclick="quickPay('${obj.id}')">💰 Encaisser</button>`:''}
    <button class="btn l" onclick="backFromPrint()">← Retour</button>
  </div>`;
  $$('.page').forEach(x=>x.classList.remove('active'));
  $('printArea').classList.add('active');$('printArea').style.display='block';
  setTimeout(()=>renderQrCode('invQrBox',qrData),200);
}
function renderRepairDoc(r){
  const C=D.company;
  const sMap={RECU:['REÇU','#2563eb'],EN_COURS:['EN COURS','#d97706'],TERMINE:['TERMINÉ','#059669'],LIVRE:['LIVRÉ','#059669'],ANNULE:['ANNULÉ','#64748b']};
  const [sl,sc]=sMap[r.status]||['—','#64748b'];
  const parts=(r.parts||[]).map((p,i)=>`<tr><td style="text-align:center;color:#64748b">${i+1}</td><td>${esc(p.name)}</td><td style="text-align:center;white-space:nowrap;">${p.qty}</td><td style="text-align:right">${money(p.price)}</td><td style="text-align:right">${money(p.total)}</td></tr>`).join('');
  const partsTotal=(r.parts||[]).reduce((s,p)=>s+p.total,0);
  const bankName=(C.bank||'SOLTECH ENERGIE');
  const qrData=buildQrData(r,'REP');
  $('printArea').innerHTML=`<div class="doc">
    <div class="doc-header" style="display:flex;justify-content:space-between;align-items:flex-start;gap:18px;padding-bottom:12px;border-bottom:2px solid #c65b20;margin-bottom:14px">
      <div class="doc-logo" style="max-width:220px;line-height:0;min-height:70px">${LOGO({height:70})}</div>
      <div style="text-align:right;min-width:160px">
        <div style="font-size:20px;font-weight:900;color:#c65b20;letter-spacing:2px;line-height:1">FICHE RÉPARATION</div>
        <div style="font-size:9.5px;color:#64748b;letter-spacing:.15em;text-transform:uppercase;margin-top:2px">Work Order</div>
        <div style="font-family:monospace;font-size:12px;font-weight:700;margin-top:8px;background:#f1f5f9;padding:4px 8px;border-radius:5px;display:inline-block">${esc(r.no)}</div>
        <div style="margin-top:10px"><div class="inv-qr" id="invQrBox"></div><div class="inv-qr-label">SCANNER POUR VÉRIFIER</div></div>
      </div>
    </div>
    <div style="text-align:right;margin-bottom:10px"><span style="display:inline-block;padding:4px 12px;border-radius:99px;font-size:11px;font-weight:700;text-transform:uppercase;background:${sc}1a;color:${sc};border:1px solid ${sc}40">${sl}</span></div>
    <div style="display:grid;grid-template-columns:1.2fr 1.2fr 1fr;gap:16px;margin-bottom:14px">
      <div><div style="font-size:9.5px;text-transform:uppercase;letter-spacing:.12em;color:#64748b;margin:0 0 5px;font-weight:700">Atelier</div><div style="font-size:11px;line-height:1.45"><strong style="font-size:12.5px;display:block">${esc(C.name)}</strong>${esc(C.tagline)}<br>${esc(C.address)}<br>Tél : ${esc(C.phones)}<br>${esc(C.email)}</div></div>
      <div><div style="font-size:9.5px;text-transform:uppercase;letter-spacing:.12em;color:#64748b;margin:0 0 5px;font-weight:700">Client</div><div style="font-size:11px;line-height:1.45"><strong style="font-size:12.5px;display:block">${esc(r.client)}</strong>${r.clientPhone?'Tél : '+esc(r.clientPhone):''}</div></div>
      <div><div style="font-size:9.5px;text-transform:uppercase;letter-spacing:.12em;color:#64748b;margin:0 0 5px;font-weight:700">Fiche</div><table style="width:100%;font-size:11px"><tr><td style="color:#64748b">Date</td><td style="text-align:right;font-weight:600">${fmtDate(r.date)}</td></tr><tr><td style="color:#64748b">Technicien</td><td style="text-align:right;font-weight:600">${esc(r.technician||'—')}</td></tr></table></div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:12px">
      <div style="font-size:11.5px"><strong style="display:block;font-size:10px;text-transform:uppercase;color:#64748b;margin-bottom:3px">Type d'appareil</strong>${esc(r.deviceType||'—')}</div>
      <div style="font-size:11.5px"><strong style="display:block;font-size:10px;text-transform:uppercase;color:#64748b;margin-bottom:3px">Marque / Modèle</strong>${esc(r.brand||'—')}${r.model?' '+esc(r.model):''}</div>
      <div style="font-size:11.5px"><strong style="display:block;font-size:10px;text-transform:uppercase;color:#64748b;margin-bottom:3px">N° série</strong>${esc(r.serial||'—')}</div>
      <div style="font-size:11.5px"><strong style="display:block;font-size:10px;text-transform:uppercase;color:#64748b;margin-bottom:3px">Accessoires</strong>${esc(r.accessories||'Aucun')}</div>
    </div>
    <div style="border:1px solid #fed7aa;background:#fff7ed;border-radius:8px;padding:10px 12px;margin-bottom:10px">
      <div style="font-size:9.5px;text-transform:uppercase;color:#c65b20;margin:0 0 6px;font-weight:700">📝 Motif</div>
      <p style="margin:0;font-size:11.5px;white-space:pre-wrap">${esc(r.motif).replace(/\n/g,'<br>')||'—'}</p>
    </div>
    ${r.diagnosis?`<div style="border:1px solid #e2e8f0;border-radius:8px;padding:10px 12px;margin-bottom:10px;background:#fafbfc"><div style="font-size:9.5px;text-transform:uppercase;color:#c65b20;margin:0 0 6px;font-weight:700">🔍 Diagnostic</div><p style="margin:0;font-size:11.5px;white-space:pre-wrap">${esc(r.diagnosis).replace(/\n/g,'<br>')}</p></div>`:''}
    ${r.solution?`<div style="border:1px solid #e2e8f0;border-radius:8px;padding:10px 12px;margin-bottom:10px;background:#fafbfc"><div style="font-size:9.5px;text-transform:uppercase;color:#c65b20;margin:0 0 6px;font-weight:700">🔧 Solution</div><p style="margin:0;font-size:11.5px;white-space:pre-wrap">${esc(r.solution).replace(/\n/g,'<br>')}</p></div>`:''}
    ${(r.parts&&r.parts.length)?`<table style="width:100%;border-collapse:collapse;margin-bottom:12px"><thead><tr style="background:#c65b20;color:#fff"><th style="padding:7px 9px;font-size:10px;text-transform:uppercase;text-align:left;width:28px">#</th><th style="padding:7px 9px;font-size:10px;text-transform:uppercase;text-align:left">Pièce</th><th style="padding:7px 9px;font-size:10px;text-transform:uppercase;text-align:center;width:60px;white-space:nowrap;">Qté</th><th style="padding:7px 9px;font-size:10px;text-transform:uppercase;text-align:right;width:95px">Prix</th><th style="padding:7px 9px;font-size:10px;text-transform:uppercase;text-align:right;width:105px">Total</th></tr></thead><tbody style="font-size:11.5px">${parts}<tr><td colspan="4" style="text-align:right;font-weight:700;padding-top:8px">Sous-total</td><td style="text-align:right;font-weight:700;padding-top:8px">${money(partsTotal)}</td></tr></tbody></table>`:''}
    <div class="no-break">
      <div style="display:grid;grid-template-columns:1.3fr 1fr;gap:18px;margin-top:12px;padding-top:12px;border-top:1px dashed #e2e8f0">
        <div><div style="font-size:9.5px;text-transform:uppercase;color:#64748b;margin:0 0 5px;font-weight:700">Notes</div><p style="margin:0;font-size:11px;color:#334155">${esc(r.notes||'Aucune note.').replace(/\n/g,'<br>')}</p><div style="font-size:9.5px;text-transform:uppercase;color:#64748b;margin:10px 0 5px;font-weight:700">Coordonnées</div><p style="font-size:10.5px;color:#64748b;margin:0">Paiement à l'ordre de <b>${esc(bankName)}</b></p></div>
        <div style="font-size:11.5px">
          <div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid #e2e8f0"><span style="color:#64748b">Pièces</span><span style="font-weight:600">${money(partsTotal)}</span></div>
          <div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid #e2e8f0"><span style="color:#64748b">Main d'œuvre</span><span style="font-weight:600">${money(r.laborCost||0)}</span></div>
          <div style="display:flex;justify-content:space-between;padding:7px 0;border-top:2px solid #0f172a;border-bottom:2px solid #0f172a;margin-top:4px;font-size:13.5px"><span style="font-weight:800;text-transform:uppercase">Total</span><span style="color:#c65b20;font-weight:800;font-size:14.5px">${money(r.total||0)}<span style="display:block;font-size:9.5px;color:#64748b;font-weight:400">${htg(r.total||0,D.rate)}</span></span></div>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:40px;margin-top:22px">
        <div style="border-top:1px solid #0f172a;padding-top:4px;font-size:10px;color:#64748b;text-align:center">Signature du client</div>
        <div style="border-top:1px solid #0f172a;padding-top:4px;font-size:10px;color:#64748b;text-align:center">Signature du technicien</div>
      </div>
      <div style="margin-top:16px;padding-top:10px;border-top:2px solid #c65b20;text-align:center;font-size:10px;color:#64748b">
        <div style="font-size:12px;color:#c65b20;font-weight:700;margin-bottom:3px">✨ ${esc(C.thankYouMessage||'Merci de votre confiance !')}</div>
        <div>${esc(C.name)} — ${esc(C.tagline)} · ${esc(C.address)}, ${esc(C.country)}</div>
        <div style="margin-top:2px">Fiche ${esc(r.no)} · ${new Date().toLocaleString('fr-FR')}</div>
      </div>
    </div>
  </div>
  <div class="no-print" style="text-align:center;margin-top:16px;display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
    <button class="btn p" onclick="openPrintOptions('REP','${r.id}','repairs')">🖨️ Enprime</button>
    <button class="btn wa" onclick="shareDoc('REP','${r.id}','repairs')">📤 Partager PDF</button>
    ${(r.status==='TERMINE'||r.status==='LIVRE')&&r.total>0&&!r.invoiced&&can('create','invoices')?`<button class="btn b" onclick="invoiceFromRepair('${r.id}')">📄 Créer facture</button>`:''}
    <button class="btn l" onclick="backFromPrint()">← Retour</button>
  </div>`;
  $$('.page').forEach(x=>x.classList.remove('active'));
  $('printArea').classList.add('active');$('printArea').style.display='block';
  setTimeout(()=>renderQrCode('invQrBox',qrData),200);
}
function getLastPayment(invoiceNo){
  const payments=active(D.payments).filter(p=>p.invoice===invoiceNo);
  if(!payments.length)return null;
  return payments.slice().sort((a,b)=>(b.date||'').localeCompare(a.date||'')||(b._updatedAt||'').localeCompare(a._updatedAt||''))[0];
}
function backFromPrint(){$('printArea').style.display='none';page('invoices',document.querySelector('.nav button[data-page="invoices"]'))}

/* ═══════════════════════════════════════════════════════════════
   OPSYON ENPRIME — PDF / TIKÈ 58mm / TIKÈ 80mm
   ═══════════════════════════════════════════════════════════════ */
function openPrintOptions(kind, id, col){
  const obj = active(D[col]).find(x => x.id === id);
  if(!obj) return toast('Document introuvable','error');
  const labels = {FACTURE:'Facture', PROFORMAT:'Proformat', REP:'Fiche réparation'};
  modal(`<h2>🖨️ Enprime ${labels[kind]||''} ${esc(obj.no)}</h2>
    <p class="muted" style="margin:10px 0 16px">Choisissez le format :</p>
    <div style="display:grid;gap:10px">
      <button class="share-btn secondary" onclick="doPrint('${kind}','${id}','${col}','pdf')" style="padding:22px;flex-direction:row;justify-content:flex-start;text-align:left">
        <span class="ico" style="font-size:32px">📄</span>
        <span><b style="font-size:14px;display:block">PDF Standard (Lèt)</b><span style="font-size:11.5px;color:var(--muted);font-weight:400">Pou enprime oswa voye pa email</span></span>
      </button>
      <button class="share-btn secondary" onclick="doPrint('${kind}','${id}','${col}','t58')" style="padding:22px;flex-direction:row;justify-content:flex-start;text-align:left">
        <span class="ico" style="font-size:32px">🧾</span>
        <span><b style="font-size:14px;display:block">Ticket thermique 58mm</b><span style="font-size:11.5px;color:var(--muted);font-weight:400">Ti enprimant pòtab (POS)</span></span>
      </button>
      <button class="share-btn secondary" onclick="doPrint('${kind}','${id}','${col}','t80')" style="padding:22px;flex-direction:row;justify-content:flex-start;text-align:left">
        <span class="ico" style="font-size:32px">🖨️</span>
        <span><b style="font-size:14px;display:block">Ticket thermique 80mm</b><span style="font-size:11.5px;color:var(--muted);font-weight:400">Pi gwo tèrmik (kès magazen)</span></span>
      </button>
      <button class="btn l" onclick="closeModal()" style="margin-top:6px">Annuler</button>
    </div>`);
}

function doPrint(kind, id, col, format){
  closeModal();
  if(format === 'pdf'){
    printDoc(kind, id, col);
    setTimeout(()=>window.print(), 400);
  } else if(format === 't58'){
    printThermal(kind, id, col, 58);
  } else if(format === 't80'){
    printThermal(kind, id, col, 80);
  }
}

function setPageSize(size){
  let st = document.getElementById('dynPageSize');
  if(!st){ st = document.createElement('style'); st.id='dynPageSize'; document.head.appendChild(st); }
  st.textContent = '@page { size: ' + size + '; margin: 0; }';
}

function printThermal(kind, id, col, width){
  const obj = active(D[col]).find(x => x.id === id);
  if(!obj) return toast('Document introuvable','error');
  const html = buildThermalHTML(kind, obj, width);
  $('thermalArea').innerHTML = html;
  setPageSize(width + 'mm auto');
  toast('🖨️ Ticket ' + width + 'mm — Choisissez l’imprimante thermique','info');
  setTimeout(() => {
    window.print();
    setTimeout(() => {
      setPageSize('8.5in 11in');
      $('thermalArea').innerHTML = '';
    }, 1500);
  }, 300);
}

function buildThermalHTML(kind, obj, width){
  const C = D.company;
  const cls = width === 58 ? 'w58' : 'w80';
  const line = '<div class="t-line"></div>';
  const solid = '<div class="t-solid"></div>';
  const dbl = '<div class="t-double"></div>';

  if(kind === 'REP'){
    const parts = (obj.parts||[]).map(p =>
      `<tr><td>${esc(p.name)}</td><td class="t-right">${p.qty}×${money(p.price)}</td></tr>`
    ).join('');
    return `<div class="thermal-receipt ${cls}">
      <div class="t-center t-huge">SOLTECH</div>
      <div class="t-center" style="font-size:.85em">Solution Technique en Energie</div>
      <div class="t-center" style="font-size:.75em">${esc(C.phones)}</div>
      ${dbl}
      <div class="t-center t-bold">FICHE RÉPARATION</div>
      <div class="t-center t-mono">${esc(obj.no)}</div>
      ${line}
      <table>
        <tr><td>Dat:</td><td class="t-right">${fmtDate(obj.date)}</td></tr>
        <tr><td>Client :</td><td class="t-right">${esc(obj.client)}</td></tr>
        ${obj.clientPhone?`<tr><td>Tel:</td><td class="t-right">${esc(obj.clientPhone)}</td></tr>`:''}
      </table>
      ${line}
      <table>
        <tr><td>Aparèy:</td><td class="t-right">${esc(obj.deviceType||'—')}</td></tr>
        ${obj.brand?`<tr><td>Mak:</td><td class="t-right">${esc(obj.brand)}</td></tr>`:''}
        ${obj.model?`<tr><td>Modèl:</td><td class="t-right">${esc(obj.model)}</td></tr>`:''}
        ${obj.serial?`<tr><td>Seri:</td><td class="t-right">${esc(obj.serial)}</td></tr>`:''}
      </table>
      ${line}
      <div class="t-bold" style="margin-bottom:1mm">MOTIF:</div>
      <div style="font-size:.9em;margin-bottom:2mm">${esc(obj.motif||'—')}</div>
      ${obj.diagnosis?`<div class="t-bold">DYAGNOSTIK:</div><div style="font-size:.9em;margin-bottom:2mm">${esc(obj.diagnosis)}</div>`:''}
      ${obj.solution?`<div class="t-bold">SOLISYON:</div><div style="font-size:.9em;margin-bottom:2mm">${esc(obj.solution)}</div>`:''}
      ${parts?`${line}<table>${parts}</table>`:''}
      ${solid}
      <table>
        <tr><td>Pyès:</td><td class="t-right">${money(obj.partsCost||0)}</td></tr>
        <tr><td>Men dèv:</td><td class="t-right">${money(obj.laborCost||0)}</td></tr>
        <tr><td class="t-big">TOTAL:</td><td class="t-right t-big">${money(obj.total)}</td></tr>
        <tr><td colspan="2" class="t-right" style="font-size:.75em">${htg(obj.total, D.rate)}</td></tr>
      </table>
      ${line}
      <div class="t-center" style="font-size:.8em">Teknisyen: ${esc(obj.technician||'—')}</div>
      ${line}
      <div class="t-center t-bold">Mèsi konfyans ou!</div>
      <div class="t-center" style="font-size:.75em">${esc(C.email)}</div>
      ${line}
      <div class="t-center" style="font-size:.7em">${new Date().toLocaleString('fr-FR')}</div>
    </div>`;
  }

  const items = obj.items||[];
  const itemRows = items.map(x =>
    `<tr><td colspan="3" style="padding-top:1mm">${esc(x.name)}</td></tr>
     <tr><td style="padding-left:2mm;font-size:.9em">${x.qty} × ${money(x.price)}</td><td colspan="2" class="t-right t-bold">${money(x.total)}</td></tr>`
  ).join('');
  const isFacture = kind === 'FACTURE';
  const title = isFacture ? 'FACTURE' : 'PROFORMAT';
  const laborAdv = Number(obj.laborAdvanceAmount) || 0;
  const bal = invoiceBalance(obj);

  return `<div class="thermal-receipt ${cls}">
    <div class="t-center t-huge">SOLTECH</div>
    <div class="t-center" style="font-size:.85em">Solution Technique en Energie</div>
    <div class="t-center" style="font-size:.75em">${esc(C.address)}, ${esc(C.country)}</div>
    <div class="t-center" style="font-size:.75em">Tel: ${esc(C.phones)}</div>
    ${dbl}
    <div class="t-center t-bold t-big">${title}</div>
    <div class="t-center t-mono">${esc(obj.no)}</div>
    ${line}
    <table>
      <tr><td>Dat:</td><td class="t-right">${fmtDate(obj.date)}</td></tr>
      <tr><td>Client :</td><td class="t-right">${esc(obj.client)}</td></tr>
      ${obj.clientPhone?`<tr><td>Tel:</td><td class="t-right">${esc(obj.clientPhone)}</td></tr>`:''}
      <tr><td>Vandè:</td><td class="t-right">${esc(obj.vendor)}</td></tr>
    </table>
    ${line}
    <table>
      <thead><tr><th>Atik</th><th class="t-right">Total</th></tr></thead>
      <tbody>${itemRows}</tbody>
    </table>
    ${solid}
    <table>
      <tr><td>Sous-total:</td><td class="t-right">${money(obj.subtotal)}</td></tr>
      ${obj.discount>0?`<tr><td>Rabè:</td><td class="t-right">-${money(obj.discount)}</td></tr>`:''}
      ${obj.taxRate>0?`<tr><td>Tax (${obj.taxRate}%):</td><td class="t-right">${money(obj.taxAmount)}</td></tr>`:''}
      <tr><td class="t-big">TOTAL:</td><td class="t-right t-big">${money(obj.total)}</td></tr>
      <tr><td colspan="2" class="t-right" style="font-size:.75em">${htg(obj.total, obj.rate||D.rate)}</td></tr>
    </table>
    ${isFacture ? `
      ${line}
      <table>
        <tr><td>Peye:</td><td class="t-right">${money(invoiceDisplayPaid(obj))}</td></tr>
        ${obj.firstInstallmentAmount>0 || obj.firstInstallmentDesc ? `<tr><td>${esc(obj.firstInstallmentDesc||'1er versement')}</td><td class="t-right">${money(obj.firstInstallmentAmount||0)}</td></tr>`:''}
        ${obj.secondInstallmentAmount>0 || obj.secondInstallmentDesc ? `<tr><td>${esc(obj.secondInstallmentDesc||'2ème versement')}</td><td class="t-right">${money(obj.secondInstallmentAmount||0)}</td></tr>`:''}
        ${laborAdv > 0 ? `
          <tr><td colspan="2" style="padding-top:1mm;font-size:.8em;font-style:italic">Avans MO: ${esc(obj.laborAdvanceDesc || '')}</td></tr>
          <tr><td>Montan:</td><td class="t-right">-${money(laborAdv)}</td></tr>
        ` : ''}
        <tr><td class="t-bold">RÈS:</td><td class="t-right t-bold">${money(bal)}</td></tr>
      </table>
    ` : ''}
    ${line}
    <div class="t-center" style="font-size:.8em">Mèsi konfyans ou!</div>
    <div class="t-center" style="font-size:.75em">${esc(C.email)}</div>
    ${line}
    <div class="t-center" style="font-size:.7em">${new Date().toLocaleString('fr-FR')}</div>
  </div>`;
}

/* ═══════════════════════════════════════════════════════════════
   MÒD POS / CAISSE — Vant Rapid
   ═══════════════════════════════════════════════════════════════ */
let posCart = [];
let posActiveCat = '';
let posClient = null;
let posGlobalDiscount = 0;

