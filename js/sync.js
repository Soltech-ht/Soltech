'use strict';
function smartMerge(local,remote){
  const merged={};
  const ARRAYS=['users','clients','products','proformas','invoices','payments','refunds','repairs','requests','expenses'];
  ARRAYS.forEach(key=>{
    const localArr=Array.isArray(local?.[key])?local[key]:[];
    const remoteArr=Array.isArray(remote?.[key])?remote[key]:[];
    const map=new Map();
    remoteArr.forEach(item=>{if(item&&item.id)map.set(item.id,item)});
    localArr.forEach(item=>{
      if(!item||!item.id)return;
      const remoteItem=map.get(item.id);
      if(!remoteItem)map.set(item.id,item);
      else{
        const lt=item._updatedAt?new Date(item._updatedAt).getTime():0;
        const rt=remoteItem._updatedAt?new Date(remoteItem._updatedAt).getTime():0;
        if(lt>rt)map.set(item.id,item);
      }
    });
    merged[key]=Array.from(map.values());
  });
  const lc=Array.isArray(local?.cats)?local.cats:[];
  const rc=Array.isArray(remote?.cats)?remote.cats:[];
  merged.cats=[...new Set([...rc,...lc])];
  merged.rate=remote?.rate??local?.rate??133;
  merged.company=Object.assign(defaultData().company,remote?.company||{},local?.company||{});
  merged._deletedCats=[...new Set([...(remote?._deletedCats||[]),...(local?._deletedCats||[])])];
  const hist=[...(remote?.history||[]),...(local?.history||[])];
  const seen=new Set();
  merged.history=hist.filter(h=>{const k=[h?.t,h?.u,h?.a,h?.d].join('|');if(seen.has(k))return false;seen.add(k);return true}).slice(-500);
  merged._version=11;
  merged._lastUpdate=now();
  return merged;
}
function stampLocalItems(){
  const n=now();
  ['users','clients','products','proformas','invoices','payments','refunds','repairs','requests','history','cats'].forEach(k=>{if(!Array.isArray(D[k]))D[k]=[]});
  if(!D.company||typeof D.company!=='object')D.company=defaultData().company;
  if(!Number.isFinite(Number(D.rate))||Number(D.rate)<=0)D.rate=133;
  ['users','clients','products','proformas','invoices','payments','refunds','repairs','requests'].forEach(k=>{
    if(Array.isArray(D[k]))D[k].forEach(item=>{
      if(item&&!item._updatedAt)item._updatedAt=item.created||n;
    });
  });
}

function initFirebase(){
  try{
    if(typeof firebase==='undefined')throw new Error('SDK Firebase non chargé');
    if(!firebase.apps.length)firebase.initializeApp(FIREBASE_CONFIG);
    auth=firebase.auth();
    window.db=firebase.firestore();
    db.enablePersistence({synchronizeTabs:true}).catch(e=>console.log('Persistance Firestore:',e.message));
    auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).catch(e=>console.warn('Persistance Auth:',e.message));
    fbReady=true;authReady=true;
    $('cloudInit').textContent='🔐 Authentification Firebase prête — connexion requise';
    $('cloudInit').style.color='#059669';
    auth.onAuthStateChanged(user=>{
      if(user){loadAuthenticatedSession(user).catch(err=>{
        console.error('Session Firebase:',err);
        const e=$('err');if(e)e.textContent=authErrorMessage(err);
        $('err').style.color='#dc2626';
        if(!U)auth.signOut().catch(()=>{});
      });}
      else{
        if(unsubscribeState){unsubscribeState();unsubscribeState=null;}
        U=null;authSessionTask=null;cloudSynced=false;
        $('app').classList.add('hidden');$('loginScreen').classList.remove('hidden');
        updateCloudStatus('offline','Connexion requise');
      }
    });
  }catch(e){
    fbError=e.message;fbReady=false;authReady=false;
    $('cloudInit').textContent='⚠️ '+e.message+' — mode sécurisé indisponible';
    $('cloudInit').style.color='#dc2626';
    updateCloudStatus('offline','Firebase indisponible');
    firstLoad=false;cloudSynced=false;
  }
}
function authErrorMessage(err){
  const c=err&&err.code||'';
  const map={
    'auth/invalid-email':'Adresse e-mail invalide.',
    'auth/user-disabled':'Ce compte a été désactivé.',
    'auth/user-not-found':'Compte introuvable. Vérifiez l’adresse e-mail.',
    'auth/wrong-password':'Mot de passe incorrect.',
    'auth/invalid-credential':'Identifiants incorrects.',
    'auth/too-many-requests':'Trop de tentatives. Réessayez plus tard.',
    'auth/network-request-failed':'Connexion réseau impossible. Vérifiez Internet.',
    'auth/email-already-in-use':'Cette adresse e-mail est déjà utilisée.',
    'auth/weak-password':'Le mot de passe doit contenir au moins 12 caractères.',
    'permission-denied':'Accès Firestore refusé. Vérifiez les règles de sécurité.',
    'auth/requires-recent-login':'Reconnectez-vous avant de réaliser cette opération.'
  };
  return map[c]||((err&&err.message)||'Une erreur de sécurité est survenue.');
}
async function loadAuthenticatedSession(user){
  if(!user||!db||!auth)return;
  let legacyPasswordFields=false;
  if(authSessionTask)return authSessionTask;
  authSessionTask=(async()=>{
    $('err').textContent='Vérification du compte et des autorisations…';
    $('err').style.color='#2563eb';
    const profileSnap=await db.collection('userProfiles').doc(user.uid).get();
    if(!profileSnap.exists)throw new Error('Profil SOLTECH absent. Un administrateur doit créer userProfiles/'+user.uid+' dans Firestore.');
    const profile=profileSnap.data()||{};
    if(profile.active!==true)throw new Error('Ce compte SOLTECH est désactivé. Contactez l’administrateur.');
    const role=String(profile.role||'').toUpperCase();
    if(!PERMISSIONS[role])throw new Error('Rôle SOLTECH invalide dans userProfiles.');
    const stateSnap=await db.collection('state').doc('current').get();
    if(stateSnap.exists&&stateSnap.data()&&stateSnap.data().data){
      D=smartMerge(D,stateSnap.data().data);
      stampLocalItems();legacyPasswordFields=(D.users||[]).some(x=>x&&Object.prototype.hasOwnProperty.call(x,'pass'));sanitizeUserRecords();storage.set(K,JSON.stringify(D));
    }else{
      const local=storage.get(K);
      if(local){try{D=Object.assign(defaultData(),JSON.parse(local));stampLocalItems()}catch(e){}}
    }
    const email=String(user.email||profile.email||'').toLowerCase();
    const username=String(profile.username||email.split('@')[0]||'utilisateur');
    let record=(D.users||[]).find(x=>!x._deleted&&(x.firebaseUid===user.uid||(x.email&&String(x.email).toLowerCase()===email)));
    if(!record)record=(D.users||[]).find(x=>!x._deleted&&!x.firebaseUid&&!x.email&&String(x.u||'').toLowerCase()===username.toLowerCase());
    if(!record){
      record={id:uid(),u:username,name:profile.name||username,role,created:profile.createdAt||now(),email,firebaseUid:user.uid,authLinked:true};
      D.users.push(record);
    }
    record.email=email;record.firebaseUid=user.uid;record.u=profile.username||record.u||username;
    record.name=profile.name||record.name||username;record.role=role;record.authLinked=true;
    delete record.pass;record._updatedAt=now();
    U=record;sanitizeUserRecords();storage.ss('s',user.uid);storage.set(K,JSON.stringify(D));
    if(unsubscribeState){unsubscribeState();unsubscribeState=null;}
    listenRealtime();
    $('err').textContent='';$('err').style.color='';
    openApp();
    setTimeout(()=>saveCloud(true),500);
  })();
  try{return await authSessionTask;}finally{authSessionTask=null;}
}
function listenRealtime(){
  if(!fbReady||!auth||!auth.currentUser)return;
  updateCloudStatus('syncing','Connexion sécurisée…');
  if(unsubscribeState){unsubscribeState();unsubscribeState=null;}
  unsubscribeState=db.collection('state').doc('current').onSnapshot(doc=>{
    if(doc.exists){
      const remote=doc.data();
      if(remote&&remote.data){
        const localBackup=JSON.parse(JSON.stringify(D));
        const merged=smartMerge(D,remote.data);
        const ARRAYS=['users','clients','products','proformas','invoices','payments','refunds','repairs','requests'];
        let preservedCount=0;
        ARRAYS.forEach(key=>{const remoteIds=new Set((remote.data[key]||[]).map(x=>x.id));preservedCount+=(localBackup[key]||[]).filter(x=>x.id&&!remoteIds.has(x.id)).length;});
        D=merged;sanitizeUserRecords();
        ARRAYS.forEach(k=>{if(Array.isArray(D[k]))D[k].forEach(o=>{if(!o.id)o.id=uid()})});
        if(U&&auth.currentUser){
          const profileRecord=D.users.find(x=>x.firebaseUid===auth.currentUser.uid||String(x.email||'').toLowerCase()===String(auth.currentUser.email||'').toLowerCase());
          if(profileRecord){profileRecord.role=U.role;profileRecord.firebaseUid=auth.currentUser.uid;profileRecord.email=auth.currentUser.email;delete profileRecord.pass;U=profileRecord;}
        }
        storage.set(K,JSON.stringify(D));syncState.lastSync=new Date();syncState.status='online';cloudSynced=true;
        updateCloudStatus('online','Synchronisé');if(firstLoad)firstLoad=false;if(U)render();
        if(preservedCount>0&&!firstLoad)setTimeout(()=>saveCloud(true),800);
      }else{cloudSynced=true;updateCloudStatus('online','Cloud prêt');}
    }else{cloudSynced=true;updateCloudStatus('online','Cloud prêt');}
  },err=>{
    console.error('Snapshot Firestore:',err);cloudSynced=true;
    updateCloudStatus('offline','Accès refusé / erreur Firestore');
    if(err&&err.code==='permission-denied')toast('Accès Firestore refusé. Vérifiez les règles de sécurité.','error');
  });
}
function updateCloudStatus(type,text){
  const el=$('cloudStatus'),tx=$('cloudText'),bd=$('syncBadge2');
  if(el)el.className='cloud-status '+type;
  if(tx)tx.textContent=text;
  if(bd){bd.className='cloud-status '+type;bd.textContent=text}
  if($('syncStatus'))$('syncStatus').textContent=text;
  if($('syncLast'))$('syncLast').textContent=syncState.lastSync?syncState.lastSync.toLocaleString('fr-FR'):'—';
}
function save(){
  const ts=now();
  D._lastUpdate=ts;
  ['users','clients','products','proformas','invoices','payments','refunds','repairs','requests'].forEach(k=>{
    if(Array.isArray(D[k]))D[k].forEach(item=>{
      if(item&&!item._updatedAt)item._updatedAt=item.created||ts;
    });
  });
  storage.set(K,JSON.stringify(D));
  render();
  if(fbReady)saveCloud(true);
}
let cloudWriteQueue=Promise.resolve();
let forceOverwrite=false;
async function saveCloud(silent){
  if(!fbReady||!auth||!auth.currentUser){if(!silent)toast('Connexion Firebase requise pour enregistrer dans le cloud.','error');return false;}
  const snapshot=JSON.parse(JSON.stringify(D));
  (snapshot.users||[]).forEach(u=>{if(u)delete u.pass;});
  const overwrite=forceOverwrite;forceOverwrite=false;
  const write=async()=>{try{
    updateCloudStatus('syncing','Envoi…');
    if(snapshot.history&&snapshot.history.length>500)snapshot.history=snapshot.history.slice(-500);
    const ref=db.collection('state').doc('current');
    let sizeKB=0;
    await db.runTransaction(async tx=>{
      const doc=await tx.get(ref);
      const data=Object.assign({},snapshot);
      const remote=doc.exists&&doc.data().data;
      if(remote&&!overwrite){
        const merged=smartMerge(snapshot,remote);
        ['users','clients','products','proformas','invoices','payments','refunds','repairs','requests','expenses'].forEach(k=>{data[k]=merged[k]});
        (data.users||[]).forEach(u=>{if(u)delete u.pass;});
      }
      const meta={updatedAt:now(),updatedBy:U?(U.email||U.u):auth.currentUser.email,version:11};
      sizeKB=new Blob([JSON.stringify({data,meta})]).size/1024;
      if(sizeKB>950)throw new Error('Données trop volumineuses : faites une sauvegarde');
      tx.set(ref,{data,meta});
    });
    if(sizeKB>750)toast('Base de données presque pleine ('+Math.round(sizeKB)+' Ko sur 950)','warn');
    sizeKB=sizeKB.toFixed(1);
    syncState.lastSync=new Date();syncState.status='online';
    updateCloudStatus('online','Synchronisé');
    if(!silent)toast('☁️ Enregistré ('+sizeKB+' Ko)','success');
    return true;
  }catch(e){
    updateCloudStatus('offline','Erreur: '+e.message);
    if(overwrite)forceOverwrite=true;
    toast('Non synchronisé : '+e.message,'error');
    return false;
  }};
  const result=cloudWriteQueue.then(write,write);
  cloudWriteQueue=result.then(()=>undefined,()=>undefined);
  return result;
}
function forceSync(){saveCloud(false)}
window.addEventListener('online',()=>{if(U)saveCloud(true)});

async function diagnoseCloud(){
  const lines=['🔍 DIAGNOSTIC\n'];
  lines.push('📱 '+(/Mobi|Android|iPhone/i.test(navigator.userAgent)?'Mobile':'Desktop'));
  lines.push('🌐 Online: '+(navigator.onLine?'✅':'❌'));
  lines.push('🔥 Firestore: '+(fbReady?'✅':'❌ '+(fbError||'')));
  lines.push('🕐 Sync: '+(syncState.lastSync?syncState.lastSync.toLocaleString('fr-FR'):'Jamais'));
  lines.push('\n👥 Users ('+D.users.length+'):');
  D.users.forEach(u=>lines.push('  • '+u.u+' ['+u.role+']'));
  const report=lines.join('\n');
  console.log(report);
  modal(`<h2>🔍 Diagnostic</h2><div style="background:#f8fafc;border:1px solid var(--line);border-radius:8px;padding:14px;font-family:monospace;font-size:11.5px;white-space:pre-wrap;max-height:500px;overflow:auto">${esc(report)}</div><div class="actions"><button class="btn p" onclick="copyDiag()">📋 Copier</button><button class="btn l" onclick="closeModal()">Fermer</button></div>`);
  window.__diagReport=report;
}
function copyDiag(){if(window.__diagReport)navigator.clipboard.writeText(window.__diagReport).then(()=>toast('✓ Copié','success'))}
async function forceCloudRefresh(){
  if(!fbReady||!auth||!auth.currentUser)return toast('Connectez-vous à Firebase avant de charger les données.','error');
  const e=$('err');e.textContent='⏳ Chargement…';e.style.color='#2563eb';
  try{
    const doc=await db.collection('state').doc('current').get();
    if(!doc.exists){e.textContent='⚠ Aucune donnée';e.style.color='#d97706';return}
    const remote=doc.data();
    if(!remote||!remote.data){e.textContent='⚠ Cloud vide';e.style.color='#d97706';return}
    D=smartMerge(D,remote.data);sanitizeUserRecords();
    storage.set(K,JSON.stringify(D));
    cloudSynced=true;
    e.textContent='✓ '+D.users.length+' utilisateur(s)';
    e.style.color='#059669';
    setTimeout(()=>{e.textContent='';e.style.color=''},4000);
  }catch(err){e.textContent='❌ '+err.message;e.style.color='#dc2626'}
}

function can(action,resource){
  const p=PERMISSIONS[U?.role];if(!p)return false;
  if(action==='create')return p.canCreate.includes(resource);
  if(action==='edit')return p.canEdit.includes(resource);
  if(action==='delete')return p.canDelete.includes(resource);
  if(action==='approve')return p.canApprove;
  if(action==='page')return p.pages.includes(resource);
  return false;
}
function guardDelete(resource,itemId,label,onApprove){
  if(can('delete',resource)){if(confirm('Supprimer définitivement "'+label+'" ?'))onApprove();return}
  requestDelete(resource,itemId,label);
}
function requestDelete(resource,itemId,label){
  modal(`<h2>📨 Demande de suppression</h2>
    <p style="margin:10px 0">Envoyez une demande à l'administrateur :</p>
    <div style="background:#fffbeb;border:1px solid #fde68a;border-radius:8px;padding:14px;margin:14px 0">
      <div style="font-size:12px;color:#92400e;font-weight:600;text-transform:uppercase;margin-bottom:4px">Élément</div>
      <div style="font-weight:700">${esc(label)}</div>
    </div>
    <label>Raison (obligatoire)</label>
    <textarea id="reqReason" placeholder="Raison..."></textarea>
    <div class="actions"><button class="btn p" onclick="submitDeleteRequest('${esc(resource)}','${esc(itemId)}','${esc(label).replace(/'/g,"\\'")}')">📨 Envoyer</button><button class="btn l" onclick="closeModal()">Annuler</button></div>`);
}
function submitDeleteRequest(resource,itemId,label){
  const reason=$('reqReason').value.trim();
  if(!reason)return toast('Raison obligatoire','error');
  const req={id:uid(),_updatedAt:now(),type:'DELETE',resource,itemId,label,reason,requestedBy:U.u,requestedByName:U.name,requestedAt:now(),status:'PENDING'};
  if(!D.requests)D.requests=[];
  D.requests.push(req);log('Demande suppression',resource+' : '+label);
  save();closeModal();toast('📨 Envoyée','success');
}
function approveRequest(id){
  if(!can('approve'))return toast('Accès refusé','error');
  const req=D.requests.find(r=>r.id===id);if(!req)return;
  if(!confirm('Approuver ?'))return;
  const collections=['clients','products','proformas','invoices','payments','refunds','repairs','users'];
  if(collections.includes(req.resource)){
    const item=(D[req.resource]||[]).find(x=>x.id===req.itemId);
    if(item){item._deleted=true;item._updatedAt=now()}
  } else if(req.resource==='cats'){
    if(!D._deletedCats)D._deletedCats=[];
    if(!D._deletedCats.includes(req.label))D._deletedCats.push(req.label);
    D._updatedAt=now();
  }
  req.status='APPROVED';req.approvedBy=U.u;req.approvedAt=now();req._updatedAt=now();
  log('Suppression approuvée',req.resource+' : '+req.label);
  save();toast('✓ Approuvée','success');
}
function denyRequest(id){
  if(!can('approve'))return toast('Accès refusé','error');
  const req=D.requests.find(r=>r.id===id);if(!req)return;
  const reason=prompt('Raison du refus :');if(reason===null)return;
  req.status='DENIED';req.deniedBy=U.u;req.deniedAt=now();req.denyReason=reason||'Non spécifiée';req._updatedAt=now();
  log('Demande refusée',req.resource+' : '+req.label);
  save();toast('Refusée','warn');
}
function updateRequestsBadge(){
  const pending=(D.requests||[]).filter(r=>r.status==='PENDING').length;
  const badge=$('reqBadge');
  if(badge){badge.textContent=pending;badge.classList.toggle('hidden',pending===0)}
  if(U&&U.role==='ADMIN'&&pending>lastPendingCount&&!firstLoad)notif('📨 Nouvelle demande',(pending-lastPendingCount)+' nouvelle(s)','warn');
  lastPendingCount=pending;
}

async function doLogin(){
  const email=$('lu').value.trim().toLowerCase(),password=$('lp').value,e=$('err');
  e.textContent='';e.style.color='';
  if(!email||!/^\S+@\S+\.\S+$/.test(email)){e.textContent='Entrez une adresse e-mail valide.';$('lu').focus();return;}
  if(!password){e.textContent='Entrez votre mot de passe.';$('lp').focus();return;}
  if(!authReady||!auth){e.textContent='Firebase Authentication n’est pas prêt. Vérifiez votre connexion et la configuration Firebase.';e.style.color='#dc2626';return;}
  const btn=document.querySelector('#loginScreen .btn.p');if(btn){btn.disabled=true;btn.textContent='Connexion…';}
  try{await auth.signInWithEmailAndPassword(email,password);}
  catch(err){e.textContent=authErrorMessage(err);e.style.color='#dc2626';}
  finally{if(btn){btn.disabled=false;btn.textContent='Se connecter';}}
}
async function resetFirebasePassword(){
  const email=$('lu').value.trim().toLowerCase(),e=$('err');
  if(!email||!/^\S+@\S+\.\S+$/.test(email)){e.textContent='Entrez votre adresse e-mail dans le champ ci-dessus.';e.style.color='#dc2626';$('lu').focus();return;}
  if(!authReady||!auth){e.textContent='Firebase Authentication n’est pas prêt.';e.style.color='#dc2626';return;}
  try{await auth.sendPasswordResetEmail(email);e.textContent='Si le compte existe, un e-mail de réinitialisation a été envoyé.';e.style.color='#059669';}
  catch(err){e.textContent=authErrorMessage(err);e.style.color='#dc2626';}
}
