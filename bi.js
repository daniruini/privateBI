let editId=null;
const MIS={out:'Uscite',in:'Entrate',res:'Risultato',n:'Numero movimenti'};
const DIM={cat:'Categoria',w:'Conto',m:'Mese',q:'Trimestre',y:'Anno',mm:'Mese dell’anno',type:'Tipo'};
const PER={year:'Anno in corso',l12:'Ultimi 12 mesi',all:'Tutto'};
const PRE={'Spese per categoria':{mis:'out',row:'cat',col:'',per:'year'},'Andamento mensile':{mis:'res',row:'m',col:'',per:'l12'},'Entrate e uscite':{mis:'n',row:'m',col:'type',per:'l12',sum:1},'Anno su anno':{mis:'out',row:'mm',col:'y',per:'all'},'Conti a confronto':{mis:'res',row:'w',col:'',per:'year'}};
PRE['Entrate e uscite'].mis='amt';MIS.amt='Importo';
let q={...PRE['Spese per categoria']};
const key=(t,d)=>({cat:t.cat||'Senza categoria',w:db.w.find(w=>w.id===t.w)?.name||'?',m:t.date.slice(0,7),q:t.date.slice(0,4)+' T'+Math.ceil(+t.date.slice(5,7)/3),y:t.date.slice(0,4),mm:t.date.slice(5,7),type:t.type==='in'?'Entrate':'Uscite'}[d]);
const val=t=>q.mis==='n'?1:q.mis==='amt'?t.amt:q.mis==='res'?(t.type==='in'?t.amt:-t.amt):t.type===q.mis?t.amt:0;
function bi(){
 const views=db.views||[],sel=$('#fw').value;
 const d=new Date(),from=q.per==='year'?today.slice(0,4):q.per==='l12'?`${new Date(d.getFullYear(),d.getMonth()-11,1).getFullYear()}-${pad(new Date(d.getFullYear(),d.getMonth()-11,1).getMonth()+1)}`:'';
 const tx=live(db.tx).filter(t=>t.type!=='tr'&&(sel==='all'||t.w===sel)&&t.date>=from&&t.date<=today&&(!['in','out'].includes(q.mis)||t.type===q.mis));
 const data={},cs=new Set();
 for(const t of tx){const r=key(t,q.row),c=q.col?key(t,q.col):'Totale';cs.add(c);(data[r]??={})[c]=(data[r]?.[c]||0)+val(t)}
 const cols=[...cs].sort(),sum=r=>Object.values(data[r]).reduce((a,b)=>a+b,0);
 const time=['m','q','y','mm'].includes(q.row);
 const rows=Object.keys(data).sort((a,b)=>time?a.localeCompare(b):sum(b)-sum(a));
 const fmt=v=>q.mis==='n'?v:eur(v);
 const max=Math.max(1,...rows.flatMap(r=>cols.map(c=>Math.abs(data[r][c]||0))));
 const color=i=>`hsl(${155+i*67} 50% 45%)`;
 const yy=q.col==='y'&&cols.length>1;
 const change=r=>{const a=data[r][cols.at(-2)],b=data[r][cols.at(-1)]||0;return a?((b-a)/Math.abs(a)*100).toFixed(0)+'%':'n.d.'};
 const tot=c=>rows.reduce((s,r)=>s+(data[r][c]||0),0);
 const mix=q.col==='type'&&q.mis==='amt';
 const opt=(o,v)=>Object.entries(o).map(([k,l])=>`<option value="${k}" ${k===v?'selected':''}>${l}</option>`).join('');
 const lab=(n,t,o)=>`<label>${t}<br><select data-q="${n}" style="width:100%">${opt(o,q[n])}</select></label>`;
 $('#bi').innerHTML=`<div class="bar">${Object.keys(PRE).map((n,i)=>`<button data-pre="${i}">${n}</button>`).join('')}${views.map((v,i)=>`<span><button data-view="${i}">${esc(v.name)}</button><button data-rm="${i}" aria-label="Elimina analisi">✕</button></span>`).join('')}</div>
 <div class="bar" style="margin:12px 0">${lab('mis','Misura',MIS)}${lab('row','Raggruppa per',DIM)}${lab('col','Confronta per',{'':'Nessun confronto',...DIM})}${lab('per','Periodo',PER)}</div>
 ${rows.length?`<div>${cols.map((c,i)=>`<span style="margin-right:12px;color:${color(i)}">■ ${esc(c)}</span>`).join('')}</div>
 ${rows.map(r=>`<div style="margin:8px 0"><small>${esc(r)}</small>${cols.map((c,i)=>`<div title="${esc(c)}: ${fmt(data[r][c]||0)}" style="height:10px;margin:2px 0;width:${Math.abs(data[r][c]||0)/max*100}%;background:${(data[r][c]||0)<0?'var(--neg)':color(i)}"></div>`).join('')}</div>`).join('')}
 <div style="overflow-x:auto"><table style="width:100%;text-align:right;border-collapse:collapse"><tr><th align="left">${DIM[q.row]}</th>${cols.map(c=>`<th>${esc(c)}</th>`).join('')}${yy?'<th>Var.</th>':''}</tr>
 ${rows.map(r=>`<tr style="border-top:1px solid var(--line)"><td align="left">${esc(r)}</td>${cols.map(c=>`<td>${fmt(data[r][c]||0)}</td>`).join('')}${yy?`<td>${change(r)}</td>`:''}</tr>`).join('')}
 <tr style="border-top:3px double var(--line)"><th align="left">Totale</th>${cols.map(c=>`<th>${fmt(tot(c))}</th>`).join('')}${yy?'<th></th>':''}</tr></table></div>${mix?'<p><small>Entrate e uscite sono mostrate entrambe con segno positivo.</small></p>':''}`:'<p>Nessun dato per questa analisi: cambia periodo o aggiungi movimenti.</p>'}
 <button id="sv">Salva questa analisi</button>`;
}
function stopEdit(){editId=null;$('#nm').textContent='Nuovo movimento';$('#f').rec.disabled=false}
$('#bi').onchange=e=>{const n=e.target.dataset.q;if(n){q[n]=e.target.value;bi()}};
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const s=b.dataset;
 if(s.pre!==undefined){q={...Object.values(PRE)[s.pre]};bi()}
 if(s.view!==undefined){q={...db.views[s.view].q};bi()}
 if(s.rm!==undefined&&confirm('Eliminare questa analisi?')){db.views.splice(s.rm,1);save();bi()}
 if(b.id==='sv'){const name=prompt('Nome dell’analisi');if(name?.trim()){(db.views??=[]).push({name:name.trim(),q:{...q}});save();bi()}}
 if(s.edit){const t=db.tx.find(t=>t.id===s.edit),f=$('#f');editId=t.id;for(const k of ['type','date','cat','w','note'])f[k].value=t[k]??'';f.w2.value=t.w2||t.w;f.amt.value=(t.amt/100).toFixed(2);f.rec.value='0';f.rec.disabled=true;$('#nm').textContent='Modifica movimento';$('#nm').scrollIntoView()}
 if(s.ew){const w=db.w.find(w=>w.id===s.ew),n=prompt('Nome del conto',w.name);if(n===null)return;const v=prompt('Saldo iniziale €',(w.bal/100).toFixed(2));if(v===null)return;const c=Number(v.replace(',','.'));if(!Number.isFinite(c))return alert('Saldo non valido.');w.name=n.trim()||w.name;w.bal=Math.round(c*100);w.up=Date.now();save();render()}
});
render();
