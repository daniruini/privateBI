const FILE='partitario.json',SCOPE='https://www.googleapis.com/auth/drive.appdata',API='https://www.googleapis.com/drive/v3/files';
const ls={get:k=>{try{return localStorage.getItem(k)||''}catch(e){return ''}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}}};
// Incolla qui il client ID Google (fra gli apici): gli utenti vedranno solo il pulsante di accesso.
const CLIENT_ID='733823509592-cf5dbfpfo3lglm3eccmpgn7gr54u4eba.apps.googleusercontent.com';
let gid=CLIENT_ID||ls.get('partitario-gid'),token='',until=0,tc=null,busy=false,changes=0,timer,msg='';
const cfg=()=>JSON.stringify([db.profile,db.tax,db.views,db.cats]);
let lastCfg=cfg(),lastAll=JSON.stringify(db);
const connected=()=>token&&Date.now()<until;
window.onSave=()=>{if(JSON.stringify(db)===lastAll)return;
 if(cfg()!==lastCfg){db.cfgUp=Date.now();lastCfg=cfg()}
 lastAll=JSON.stringify(db);changes++;ls.set('partitario-dirty','1');
 clearTimeout(timer);timer=setTimeout(auto,3000)};
function merge(L,R){
 const [neu,old]=(R.cfgUp||0)>=(L.cfgUp||0)?[R,L]:[L,R];
 const list=k=>{const m=new Map();for(const x of [...L[k],...R[k]]){const y=m.get(x.id);if(!y||(x.up||0)>(y.up||0)||(x.up||0)===(y.up||0)&&x.del)m.set(x.id,x)}return [...m.values()]};
 const cats={...old.cats};for(const k in neu.cats)cats[k]={...cats[k],...neu.cats[k]};
 return {...old,...neu,w:list('w'),tx:list('tx'),rec:list('rec'),cats,cfgUp:neu.cfgUp||0}}
async function api(url,opt={}){const r=await fetch(url,{...opt,headers:{Authorization:'Bearer '+token,...opt.headers}});
 if(r.status===401){token='';throw Error('Sessione scaduta: tocca di nuovo Sincronizza.')}
 if(!r.ok)throw Error('Errore di Google Drive ('+r.status+').');return r}
async function doSync(){
 if(busy||!connected())return;busy=true;msg='Sincronizzazione…';cloudUI();
 try{
  const q=new URLSearchParams({spaces:'appDataFolder',q:`name='${FILE}'`,orderBy:'createdTime',fields:'files(id)'});
  const files=(await (await api(API+'?'+q)).json()).files;
  for(const f of files){const text=await (await api(`${API}/${f.id}?alt=media`)).text();if(!text)continue;
   const R=JSON.parse(text);if(![R.w,R.tx,R.rec].every(Array.isArray))throw Error('Il file su Drive non è valido.');
   db=merge(db,R)}
  lastCfg=cfg();lastAll=JSON.stringify(db);ls.set(KEY,lastAll);
  const sent=changes,body=lastAll;
  const id=files[0]?.id||(await (await api(API,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:FILE,parents:['appDataFolder']})})).json()).id;
  await api(`https://www.googleapis.com/upload/drive/v3/files/${id}?uploadType=media`,{method:'PATCH',headers:{'Content-Type':'application/json'},body});
  if(sent===changes)ls.set('partitario-dirty','');
  ls.set('partitario-last',new Date().toLocaleString('it-IT'));msg='';runRec();render();
 }catch(e){msg=e instanceof TypeError?'Connessione assente o bloccata.':e.message}
 busy=false;cloudUI()}
function auto(){if(navigator.onLine&&connected()&&ls.get('partitario-dirty'))doSync();else cloudUI()}
function loadGis(){if(!gid||!navigator.onLine||tc||$('#gis'))return;
 const s=document.createElement('script');s.id='gis';s.src='https://accounts.google.com/gsi/client';
 s.onload=()=>{tc=google.accounts.oauth2.initTokenClient({client_id:gid,scope:SCOPE,callback:r=>{if(r.error){msg='Accesso non concesso.';return cloudUI()}token=r.access_token;until=Date.now()+(r.expires_in-60)*1000;doSync()}});cloudUI()};
 s.onerror=()=>{s.remove();msg='Impossibile caricare l’accesso Google.';cloudUI()};
 document.head.append(s)}
function cloudUI(){
 const dirty=ls.get('partitario-dirty'),last=ls.get('partitario-last');
 $('#cloud').innerHTML=`<div class="bar">${CLIENT_ID?'':`<input id="gid" placeholder="Client ID Google" aria-label="Client ID Google" value="${esc(gid)}">`}<button id="go" ${!gid||busy?'disabled':''}>${connected()?'Sincronizza':'Accedi con Google'}</button></div>
 <p><small>${esc(msg)} ${!navigator.onLine?'Sei offline.':''} ${dirty?'<b>Modifiche da sincronizzare.</b>':''} ${last?'Ultima: '+esc(last):'Mai sincronizzato.'}</small></p>`}
$('#cloud').addEventListener('change',e=>{if(e.target.id==='gid'){ls.set('partitario-gid',e.target.value.trim());location.reload()}});
$('#cloud').addEventListener('click',e=>{if(e.target.id!=='go')return;
 if(connected())doSync();else if(tc)tc.requestAccessToken();else{msg=navigator.onLine?'Attendi un attimo e riprova.':'';loadGis();cloudUI()}});
addEventListener('online',()=>{loadGis();auto()});addEventListener('offline',cloudUI);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&connected())doSync()});
cloudUI();loadGis();
