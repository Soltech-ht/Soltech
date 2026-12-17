'use strict';
(async function(){
  const ok=await window.__firebaseReady;
  if(!ok){
    fbError='Impossible de charger Firebase.';
    fbReady=false;
    const el=$('cloudInit');
    if(el){el.textContent='⚠️ '+fbError;el.style.color='#dc2626';el.style.fontSize='11px'}
    updateCloudStatus('offline','Mode local');
    const local=storage.get(K);
    if(local){try{D=JSON.parse(local);sanitizeUserRecords();storage.set(K,JSON.stringify(D));}catch(e){}}
    else{storage.set(K,JSON.stringify(D))}
    firstLoad=false;cloudSynced=true;
    return;
  }
  initFirebase();
})();

storage.sd('s');

