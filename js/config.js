
'use strict';

const FIREBASE_CONFIG = {
  apiKey: "AIzaSyAio894VmFVWGMYx5ZHC1Z2Sdf3m439J9Y",
  authDomain: "soltech-7fba5.firebaseapp.com",
  projectId: "soltech-7fba5",
  storageBucket: "soltech-7fba5.firebasestorage.app",
  messagingSenderId: "686448827548",
  appId: "1:686448827548:web:c6136aef1741ab6ca76159",
  measurementId: "G-TK62201CNS"
};

const PERMISSIONS={
  ADMIN:{pages:['dash','pos','clients','products','cats','proformas','invoices','payments','refunds','discounts','repairs','requests','users','reports','history','sync'],canCreate:['clients','products','cats','proformas','invoices','payments','refunds','discounts','repairs','users'],canEdit:['clients','products','cats','proformas','invoices','payments','refunds','discounts','repairs','users'],canDelete:['clients','products','cats','proformas','invoices','payments','refunds','repairs','users'],canApprove:true},
  VENDEUR:{pages:['dash','pos','clients','products','cats','proformas','invoices','refunds','discounts','repairs'],canCreate:['clients','proformas','invoices','refunds','discounts'],canEdit:['clients','proformas','invoices'],canDelete:[],canApprove:false},
  CAISSIER:{pages:['dash','pos','invoices','payments','refunds'],canCreate:['payments','refunds','invoices'],canEdit:['payments'],canDelete:[],canApprove:false},
  TECHNICIEN:{pages:['dash','clients','products','repairs'],canCreate:['repairs'],canEdit:['repairs'],canDelete:[],canApprove:false}
};

const K='SOLTECH_V9_LOCAL';
const $=id=>document.getElementById(id);
const $$=s=>document.querySelectorAll(s);
const storage={
  get(k){try{return localStorage.getItem(k)}catch(e){return null}},
  set(k,v){try{localStorage.setItem(k,v);return true}catch(e){return false}},
  sg(k){try{return sessionStorage.getItem(k)}catch(e){return null}},
  ss(k,v){try{sessionStorage.setItem(k,v)}catch(e){}},
  sd(k){try{sessionStorage.removeItem(k)}catch(e){}}
};
const esc=x=>String(x??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[m]));
const money=x=>'$'+Number(x||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const htg=(x,r)=>'HTG '+Number((x||0)*(r||1)).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const localISODate=(date=new Date())=>{const y=date.getFullYear(),m=String(date.getMonth()+1).padStart(2,'0'),d=String(date.getDate()).padStart(2,'0');return `${y}-${m}-${d}`};
const today=()=>{try{const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Port-au-Prince',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const v={};parts.forEach(x=>v[x.type]=x.value);return `${v.year}-${v.month}-${v.day}`}catch(e){return localISODate()}};
const addDays=(d,n)=>{const x=new Date((/^\d{4}-\d{2}-\d{2}$/.test(String(d))?d+'T12:00:00':d));if(Number.isNaN(x.getTime()))return today();x.setDate(x.getDate()+Number(n||0));return localISODate(x)};
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const fmtDate=d=>{if(!d)return '';const m=String(d).match(/^(\d{4})-(\d{2})-(\d{2})$/);const dt=m?new Date(Number(m[1]),Number(m[2])-1,Number(m[3]),12):new Date(d);if(isNaN(dt))return d;return dt.toLocaleDateString('fr-FR',{day:'2-digit',month:'short',year:'numeric',timeZone:'America/Port-au-Prince'})};
const invoiceBalance=i=>Math.max(0,Number(i?.balanceZeroOverride)?0:(Number(i?.total)||0)-(Number(i?.paid)||0)-(Number(i?.laborAdvanceAmount)||0));
// Montan manyèl ki dwe parèt sou fakti a lè itilizatè a ajiste balans lan a zewo.
const invoiceDisplayPaid=i=>{const manual=(Number(i?.firstInstallmentAmount)||0)+(Number(i?.secondInstallmentAmount)||0);return i?.balanceZeroOverride&&manual>0?manual:(Number(i?.paid)||0)};
const now=()=>new Date().toISOString();
function togglePass(id,btn){
  const el=$(id);if(!el)return;
  if(el.type==='password'){el.type='text';if(btn){btn.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg>';btn.setAttribute('aria-label','Masquer le mot de passe')}}
  else{el.type='password';if(btn){btn.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/><path d="M3 3l18 18"/></svg>';btn.setAttribute('aria-label','Afficher le mot de passe')}}
}
function toast(m,t='info'){const x=document.createElement('div');x.className='toast toast-'+t;x.textContent=m;document.body.appendChild(x);requestAnimationFrame(()=>x.classList.add('show'));setTimeout(()=>{x.classList.remove('show');setTimeout(()=>x.remove(),300)},3800)}
function notif(title,body,type='info'){
  const n=document.createElement('div');n.className='notif '+type;
  n.innerHTML=`<div class="notif-title">${esc(title)}</div><div class="notif-body">${esc(body)}</div>`;
  document.body.appendChild(n);setTimeout(()=>{n.style.transition='all .3s ease';n.style.transform='translateX(400px)';n.style.opacity='0';setTimeout(()=>n.remove(),300)},5000);
}

/* ═══ LOGO ═══ */
const __logoCache={};
function buildLogoSvg(opts){
  const tag=opts.tagline!==false;
  const isDark=opts.dark===true;
  const tc=isDark?'#ffffff':'#0a0a0a';
  const techColor=isDark?'#ffffff':'#0a0a0a';
  const solColor='#0a0a0a';
  const borderColor=isDark?'#ffffff':'#0a0a0a';
  const orange='#c65b20';
  const viewW=tag?380:360;
  const viewH=tag?118:96;
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+viewW+' '+viewH+'" width="'+viewW+'" height="'+viewH+'">'+
    '<rect x="2" y="2" width="132" height="88" fill="'+orange+'" stroke="'+borderColor+'" stroke-width="4"/>'+
    '<text x="68" y="76" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-size="62" font-weight="900" fill="'+solColor+'" letter-spacing="-1">SOL</text>'+
    '<text x="146" y="76" font-family="Arial Black, Arial, sans-serif" font-size="70" font-weight="900" fill="'+techColor+'" letter-spacing="-2">Tech</text>'+
    '<line x1="146" y1="86" x2="378" y2="86" stroke="'+orange+'" stroke-width="6"/>'+
    (tag?'<text x="2" y="112" font-family="Arial, sans-serif" font-size="16" font-weight="500" fill="'+tc+'">Solution Technique en Energie</text>':'')+
  '</svg>';
}
function getLogoDataUrl(opts){
  const key='logo_'+((opts.dark)?'d':'l')+'_'+(opts.tagline!==false?'t':'n');
  if(__logoCache[key])return __logoCache[key];
  const svg=buildLogoSvg(opts);
  let dataUrl;
  try{dataUrl='data:image/svg+xml;base64,'+btoa(unescape(encodeURIComponent(svg)))}
  catch(e){dataUrl='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)}
  __logoCache[key]=dataUrl;
  return dataUrl;
}
const LOGO=(opts={})=>{
  const h=opts.height||60;
  const dataUrl=getLogoDataUrl(opts);
  return '<img src="'+dataUrl+'" height="'+h+'" style="display:block;height:'+h+'px;width:auto;max-width:100%" alt="SOLTECH"/>';
};
(function preloadLogos(){
  [true,false].forEach(dark=>[true,false].forEach(tag=>{
    const dataUrl=getLogoDataUrl({dark,tagline:tag});
    const img=new Image();img.src=dataUrl;
  }));
})();

function defaultData(){
  return {
    _lastUpdate:now(),_version:11,rate:133,
    company:{
      name:'SOLTECH',tagline:'Solution Technique en Energie',
      address:'Delmas 101, Pétion-Ville',country:'Haïti',
      phones:'(509) 3717-1332 / 4056-6565 / 4741-7070',
      email:'ecsoltech@gmail.com',bank:'SOLTECH ENERGIE',
      thankYouMessage:'Merci de votre confiance !',
      extraMessage:'Votre satisfaction est notre priorité. Pour toute question, contactez-nous.'
    },
    cats:['Panneaux solaires','Batteries','Onduleurs / Inverters','Contrôleurs / Régulateurs','Câbles & accessoires','Matériel électrique','Éclairage LED','Pompes solaires','Supports & fixation','Installation & services','Autre'],
    users:[],
    clients:[],products:[],proformas:[],invoices:[],payments:[],refunds:[],repairs:[],requests:[],history:[]
  };
}

let D=defaultData(),U=null,fbReady=false,fbError=null,auth=null,authReady=false,authSessionTask=null,unsubscribeState=null;
let syncState={status:'connecting',lastSync:null};
let firstLoad=true,lastPendingCount=0,cloudSynced=false;

function sanitizeUserRecords(){
  if(!Array.isArray(D.users))D.users=[];
  D.users.forEach(u=>{if(u&&typeof u==='object')delete u.pass;});
}
function active(list){return (list||[]).filter(x=>x&&!x._deleted)}
function activeProducts(){return active(D.products)}
function activeClients(){return active(D.clients)}
function activeUsers(){return active(D.users)}
function activeCats(){return (D.cats||[]).filter(c=>!D._deletedCats?.includes(c))}

function generateProductCode(catName){
  const prefix = (catName||'GEN')
    .normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .replace(/[^A-Za-z]/g,'')
    .substring(0,3)
    .toUpperCase() || 'GEN';
  const existing = activeProducts()
    .map(p => p.code)
    .filter(c => c && c.startsWith(prefix + '-'))
    .map(c => parseInt(c.slice(prefix.length + 1), 10))
    .filter(n => !isNaN(n));
  const nextNum = existing.length ? Math.max(...existing) + 1 : 1;
  return prefix + '-' + String(nextNum).padStart(3, '0');
}

