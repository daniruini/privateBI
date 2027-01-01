let fbR=[];const fbM={},fbVoci={};
const FBC={val:['Importo',/^(value|valore|importo|amount)/i],cat:['Categoria',/^(categor)/i],acc:['Conto',/^(account|conto)/i],date:['Data',/^(date|data)/i],who:['Da / A',/(from|^to$|da ?\/ ?a|beneficiario|pagante)/i],note:['Note',/^(note|notes|descri)/i]};
const GIRO=/transfer|trasferiment|giroconto/i;
function fbData(s,usa){let x=String(s||'').trim().split(/[ T]/)[0];if(usa)x=x.replace(/^(\d+)([\/.-])(\d+)/,'$3$2$1');return pDate(x.replace(/^(\d{4})\/(\d\d)\/(\d\d)$/,'$1-$2-$3'))}
function fbRead(){
 const righe=fbR.slice(1),cel=(r,k)=>fbM[k]===''?'':String(r[fbM[k]]??'').trim();
 const usa=righe.some(r=>+(cel(r,'date').match(/^\d{1,2}[\/.-](\d{1,2})/)?.[1])>12);
 const res={add:[],conti:[],bad:0,dup:0,spaiati:0},nomi=new Map(live(db.w).map(w=>[w.name.toLowerCase(),w.id])),seen={};
 const conto=n=>{n=n||'Fast Budget';const k=n.toLowerCase();if(!nomi.has(k)){const id='fb-w-'+hash(k);nomi.set(k,id);res.conti.push({id,name:n,bal:0,up:Date.now()})}return nomi.get(k)};
 const mano=live(db.tx).filter(t=>!/^(fb|csv)-/.test(t.id)).map(t=>[t.w,t.date,t.type,t.amt].join('|'));
 const push=(t,firma)=>{seen[firma]=(seen[firma]||0)+1;t.id='fb-'+hash(firma)+'-'+seen[firma];t.up=Date.now();
  if(db.tx.some(x=>x.id===t.id)){res.dup++;return}
  const i=mano.indexOf([t.w,t.date,t.type,t.amt].join('|'));if(i>=0){mano.splice(i,1);res.dup++;return}
  res.add.push(t)};
 const giri=[];
 for(const r of righe){const a=pAmt(cel(r,'val')),date=fbData(cel(r,'date'),usa);if(!a||!date){res.bad++;continue}
  const x={a,date,acc:cel(r,'acc'),cat:cel(r,'cat'),note:[cel(r,'who'),cel(r,'note')].filter(Boolean).join(' · ')};
  if(GIRO.test(x.cat))giri.push(x);else push({type:a>0?'in':'out',amt:Math.abs(a),date,cat:x.cat,w:conto(x.acc),note:x.note},[x.acc,date,a,x.cat,x.note].join('|'))}
 // ogni trasferimento ha due righe: uscita da un conto, entrata nell'altro
 const entrate=giri.filter(x=>x.a>0);
 for(const u of giri.filter(x=>x.a<0)){const i=entrate.findIndex(e=>e.date===u.date&&e.a===-u.a&&e.acc!==u.acc);
  if(i<0){entrate.push(u);continue}
  const e=entrate.splice(i,1)[0];push({type:'tr',amt:e.a,date:u.date,cat:'',w:conto(u.acc),w2:conto(e.acc),note:u.note},['tr',u.acc,e.acc,u.date,e.a,u.note].join('|'))}
 for(const x of entrate){res.spaiati++;push({type:x.a>0?'in':'out',amt:Math.abs(x.a),date:x.date,cat:'Trasferimento da verificare',w:conto(x.acc),note:x.note},[x.acc,x.date,x.a,'?',x.note].join('|'))}
 for(const t of res.add)t.w2??=t.w;
 return res}
function fbUI(){
 const h=fbR[0];
 let out='<p>Esporta i movimenti da Fast Budget in formato CSV e scegli il file. Viene letto solo su questo dispositivo.</p><input type="file" id="fbfile" accept=".csv,.txt" aria-label="File CSV di Fast Budget">';
 if(h){out+=`<div class="bar">${Object.entries(FBC).map(([k,[l]])=>`<label>${l}<br><select data-fbc="${k}" style="width:100%"><option value="">—</option>${h.map((n,i)=>`<option value="${i}" ${String(fbM[k])===String(i)?'selected':''}>${esc(n)}</option>`).join('')}</select></label>`).join('')}</div>`;
  if(fbM.val===''||fbM.date==='')out+='<p>Indica almeno le colonne di importo e data.</p>';else{
   const r=fbRead(),nuove=[...new Set(r.add.filter(t=>t.type!=='tr'&&t.cat&&!mapOf(t.type,t.cat)).map(t=>ck(t.type,t.cat)))];
   out+=`<p><b>${r.add.length}</b> movimenti da importare (${r.add.filter(t=>t.type==='tr').length} giroconti), ${r.dup} già presenti, ${r.bad} righe non leggibili, ${r.spaiati} trasferimenti senza controparte.</p>${r.conti.length?`<p>Conti che verranno creati: ${r.conti.map(c=>esc(c.name)).join(', ')}.</p>`:''}
   ${nuove.length?'<h2>Categorie nuove: scegli la voce di bilancio</h2>':''}${nuove.map(key=>{const type=key.split(':')[0];return `<div class="row"><span>${esc(key.slice(type.length+1))} <small>(${type==='in'?'entrata':'uscita'})</small></span><select data-fbm="${esc(key)}">${options(type,fbVoci[key])}</select></div>`}).join('')}
   ${r.add.slice(0,5).map(t=>`<div class="row"><span>${t.date} · ${esc(t.cat||'Giroconto')}</span><span>${t.type==='out'?'−':t.type==='in'?'+':'⇄ '}${eur(t.amt)}</span></div>`).join('')}
   ${r.add.length?'<p><button id="fbdo">Importa</button></p>':''}`}}
 $('#fastb').innerHTML=out}
$('#fastb').addEventListener('change',async e=>{const t=e.target,s=t.dataset;
 if(t.id==='fbfile'){const b=await t.files[0].arrayBuffer();let x=new TextDecoder().decode(b);if(x.includes('\ufffd'))x=new TextDecoder('windows-1252').decode(b);
  fbR=parseCsv(x.replace(/^\ufeff/,''));for(const [k,[,re]] of Object.entries(FBC)){const i=(fbR[0]||[]).findIndex(n=>re.test(n.trim()));fbM[k]=i<0?'':i}fbUI()}
 if(s.fbc){fbM[s.fbc]=t.value===''?'':+t.value;fbUI()}
 if(s.fbm)fbVoci[s.fbm]=t.value});
$('#fastb').addEventListener('click',e=>{if(e.target.id!=='fbdo')return;const r=fbRead();
 db.w.push(...r.conti);db.tx.push(...r.add);
 for(const [key,v] of Object.entries(fbVoci))if(v){const i=key.indexOf(':');setMap(key.slice(0,i),key.slice(i+1),v)}
 save();fbR=[];fbUI();render();alert(`Importati ${r.add.length} movimenti. Controlla il saldo dei conti.`)});
fbUI();
