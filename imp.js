const OK='partitario-rischi';let rows=[],head=0;
const PROMPT='Trasforma l’estratto conto allegato in un CSV con separatore ";" e intestazione Data;Descrizione;Importo. Data in formato GG/MM/AAAA, importo con la virgola decimale e segno meno per le uscite. Una riga per movimento, senza saldi né totali. Non inventare e non omettere righe; se un valore è illeggibile scrivi ILLEGGIBILE.';
function parseCsv(text){const first=text.split('\n').slice(0,15).join('\n');
 const sep=[';','\t',','].map(s=>[s,first.split(s).length]).sort((a,b)=>b[1]-a[1]||0)[0][0];
 const out=[[]];let v='',q=false;
 for(let i=0;i<text.length;i++){const c=text[i];
  if(q){if(c==='"'){if(text[i+1]==='"'){v+='"';i++}else q=false}else v+=c}
  else if(c==='"'&&!v)q=true;else if(c===sep){out.at(-1).push(v);v=''}else if(c==='\n'){out.at(-1).push(v);v='';out.push([])}else if(c!=='\r')v+=c}
 out.at(-1).push(v);return out.filter(r=>r.some(x=>x.trim()))}
function pDate(s){let m=String(s).trim().match(/^(\d{4})-(\d\d)-(\d\d)/),y,mo,d;
 if(m)[,y,mo,d]=m;else{m=String(s).trim().match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4}|\d\d)$/);if(!m)return null;[,d,mo,y]=m;if(y.length===2)y='20'+y}
 const t=new Date(+y,mo-1,+d);return t.getMonth()===mo-1&&t.getDate()===+d?`${y}-${pad(+mo)}-${pad(+d)}`:null}
function pAmt(s){let x=String(s??'').replace(/[^\d.,()-]/g,'');const neg=/[-(]/.test(x);x=x.replace(/[()-]/g,'');if(!/\d/.test(x))return null;
 const c=x.lastIndexOf(','),p=x.lastIndexOf('.');
 if(c>p)x=x.replace(/\./g,'').replace(',','.');else if(c>=0)x=x.replace(/,/g,'');else if(/^\d{1,3}(\.\d{3})+$/.test(x))x=x.replace(/\./g,'');
 const n=Math.round(Number(x)*100);return Number.isFinite(n)?(neg?-n:n):null}
const hash=s=>{let h=5381;for(const c of s)h=(h*33^c.charCodeAt(0))>>>0;return h.toString(36)};
function read(map,wallet){const seen={},known=new Set(live(db.tx).map(t=>t.id)),manual=live(db.tx).filter(t=>t.w===wallet&&!t.id.startsWith('csv-')).map(t=>t.date+t.type+t.amt);
 const res={add:[],bad:0,dup:0,maybe:0};
 for(const r of rows.slice(head+1)){const date=pDate(r[map.date]??''),note=(r[map.note]??'').trim();
  let a=map.amt!==''?pAmt(r[map.amt]):null;
  if(map.amt===''){const i=pAmt(r[map.in]),o=pAmt(r[map.out]);a=i?Math.abs(i):o?-Math.abs(o):null}
  if(!date||!a){res.bad++;continue}
  const type=a>0?'in':'out',amt=Math.abs(a),base=[wallet,date,a,note].join('|');seen[base]=(seen[base]||0)+1;
  const id='csv-'+hash(base)+'-'+seen[base];
  if(known.has(id)||db.tx.some(t=>t.id===id)){res.dup++;continue}
  const k=manual.indexOf(date+type+amt);if(k>=0){manual.splice(k,1);res.maybe++;if(map.skip)continue}
  const prev=[...live(db.tx)].reverse().find(t=>t.type===type&&t.cat&&note&&t.note===note);
  res.add.push({id,type,amt,date,note,cat:prev?.cat||'',w:wallet,up:Date.now()})}
 return res}
function impUI(){
 if(!ls.get(OK)){$('#import').innerHTML=`<p><b>Prima di continuare, leggi i rischi.</b></p><ul>
 <li>Un estratto conto contiene IBAN, nomi, abitudini di spesa e a volte dati sulla salute.</li>
 <li>Il CSV viene letto sul tuo dispositivo. Se poi attivi la sincronizzazione, i movimenti vanno sul tuo Google Drive. Nel browser non sono cifrati.</li>
 <li>Per i PDF serve un LLM esterno: il file esce dal tuo controllo e il fornitore può conservarlo o usarlo secondo le sue condizioni. Oscura nome, IBAN e numeri di carta, controlla le impostazioni privacy e verifica ogni importo, perché può sbagliare.</li>
 <li>Il collegamento diretto ai conti non è incluso: richiede un intermediario autorizzato che accede ai tuoi movimenti. Non inserire mai in questa app le credenziali della banca.</li></ul>
 <label><input type="checkbox" id="acc"> Ho letto e accetto i rischi</label>`;return}
 const h=rows[head]||[];
 const col=(k,l,re)=>`<label>${l}<br><select data-c="${k}" style="width:100%"><option value="">—</option>${h.map((n,i)=>`<option value="${i}" ${re.test(n)?'data-hit':''}>${esc(n)}</option>`).join('')}</select></label>`;
 $('#import').innerHTML=`<input type="file" id="file" accept=".csv,.txt" aria-label="File CSV">
 <details><summary>Ho solo un PDF</summary><p>Dai al tuo LLM questo testo insieme al PDF oscurato, salva la risposta come file .csv e caricala qui.</p><textarea readonly rows="5" style="width:100%">${PROMPT}</textarea></details>
 ${rows.length?`<div class="bar">${col('date','Colonna data',/data/i)}${col('note','Descrizione',/descr|causale/i)}${col('amt','Importo con segno',/importo|amount/i)}${col('in','oppure Entrate',/entrat|accredit|avere/i)}${col('out','e Uscite',/uscit|addebit|dare/i)}<label>Conto<br><select data-c="w" style="width:100%">${live(db.w).map(w=>`<option value="${esc(w.id)}">${esc(w.name)}</option>`).join('')}</select></label></div>
 <label><input type="checkbox" data-c="skip" checked> Salta i possibili doppioni di movimenti inseriti a mano</label><div id="pv"></div>`:''}`;
 for(const s of document.querySelectorAll('select[data-c]')){const o=s.querySelector('[data-hit]');if(o)o.selected=true}
 preview()}
const mapping=()=>Object.fromEntries([...document.querySelectorAll('[data-c]')].map(e=>[e.dataset.c,e.type==='checkbox'?e.checked:e.value]));
function preview(){if(!$('#pv'))return;const m=mapping();
 if(m.date===''||m.amt===''&&m.in===''&&m.out===''){$('#pv').innerHTML='<p>Indica la colonna della data e quelle degli importi.</p>';return}
 const r=read(m,m.w);
 $('#pv').innerHTML=`<p>${r.add.length} da importare, ${r.dup} già importati, ${r.maybe} possibili doppioni, ${r.bad} righe non leggibili.</p>${r.add.slice(0,5).map(t=>`<div class="row"><span>${t.date} · ${esc(t.note)}</span><span>${t.type==='out'?'−':'+'}${eur(t.amt)}</span></div>`).join('')}${r.add.length?'<button id="do">Importa</button>':''}`}
$('#import').addEventListener('change',async e=>{const t=e.target;
 if(t.id==='acc'){ls.set(OK,'1');return impUI()}
 if(t.id==='file'){const b=await t.files[0].arrayBuffer();let s=new TextDecoder().decode(b);if(s.includes('\ufffd'))s=new TextDecoder('windows-1252').decode(b);
  rows=parseCsv(s.replace(/^\ufeff/,''));head=Math.max(0,rows.findIndex(r=>r.some(x=>/data|date/i.test(x))&&r.length>1));return impUI()}
 if(t.dataset.c)preview()});
$('#import').addEventListener('click',e=>{if(e.target.id!=='do')return;const m=mapping(),r=read(m,m.w);
 db.tx.push(...r.add);save();rows=[];impUI();render();
 alert(`Importati ${r.add.length} movimenti. Assegna le categorie con ✎ per inserirli nel riclassificato.`)});
impUI();
