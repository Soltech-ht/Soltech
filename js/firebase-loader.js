
window.__firebaseReady = (async function(){
  const V='10.12.2';
  const CDNs=['https://www.gstatic.com/firebasejs/'+V+'/','https://cdn.jsdelivr.net/npm/firebase@'+V+'/','https://unpkg.com/firebase@'+V+'/'];
  function loadScript(src){return new Promise((res,rej)=>{const s=document.createElement('script');s.src=src;s.onload=()=>res();s.onerror=()=>rej(new Error('Échec: '+src));document.head.appendChild(s)})}
  for(const base of CDNs){
    try{
      if(typeof firebase==='undefined')await loadScript(base+'firebase-app-compat.js');
      if(typeof firebase!=='undefined'&&!firebase.auth)await loadScript(base+'firebase-auth-compat.js');
      if(typeof firebase!=='undefined'&&!firebase.firestore)await loadScript(base+'firebase-firestore-compat.js');
      if(typeof firebase!=='undefined'&&typeof firebase.firestore==='function'&&typeof firebase.auth==='function'){console.log('✅ Firebase Auth + Firestore: '+base);return true}
    }catch(e){console.warn('⚠️',e.message)}
  }
  return false;
})();
