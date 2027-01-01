const scen={in:0,out:0};
const ym=(y,m)=>{const t=new Date(y,m-1,1);return t.getFullYear()+'-'+pad(t.getMonth()+1)};
// previsione di un mese = ripetizioni note + movimenti già datati + media dei variabili (ultimi 6 mesi completi)
function forecast(month,dir,ok){
 const cur=today.slice(0,7),[y,m]=month.split('-').map(Number),[cy,cm]=cur.split('-').map(Number);
 const all=live(db.tx).filter(t=>t.type!=='tr'),first=all.map(t=>t.date.slice(0,7)).sort()[0]||cur;
 const [fy,fm]=first.split('-').map(Number),n=Math.max(0,Math.min(6,(cy-fy)*12+cm-fm));
 const hit=t=>t.type===dir&&ok(t);
 const avg=n?all.filter(t=>hit(t)&&!t.rid&&t.date.slice(0,7)>=ym(cy,cm-n)&&t.date.slice(0,7)<cur).reduce((s,t)=>s+t.amt,0)/n:0;
 let v=all.filter(t=>hit(t)&&t.date>today&&t.date.startsWith(month)).reduce((s,t)=>s+t.amt,0);
 for(const r of live(db.rec).filter(hit)){const [ry,rm,rd]=r.date.split('-').map(Number),diff=(y-ry)*12+m-rm;
  const date=month+'-'+pad(Math.min(rd,new Date(y,m,0).getDate()));
  if(diff>=0&&diff%r.every===0&&date>today&&!db.tx.some(t=>t.id===r.id+'-'+date))v+=r.amt}
 const days=new Date(cy,cm,0).getDate(),part=month===cur?(days-+today.slice(8))/days:1;
 return {v:Math.round((v+avg*part)*(1+scen[dir]/100)),n}}
const progr=(x,s)=>s.reduce((a,[lo,hi,p])=>a+Math.max(0,Math.min(x,hi)-lo)*p,0);
function contributi(red,p){ // euro; valori 2026
 if(p.cassa==='sep')return Math.max(0,red)*.2607;
 if(p.cassa==='altro')return Math.max(0,red)*p.pct/100;
 const [fisso,a]=p.cassa==='art'?[4521.36,.24]:[4611.64,.2448];
 return fisso+progr(red,[[18808,56224,a],[56224,Infinity,a+.01]])}
function fore(){
 const w=$('#fw').value,ok=t=>w==='all'||t.w===w,cur=today.slice(0,7),[cy,cm]=cur.split('-').map(Number);
 const flow=t=>live(db.tx).reduce((s,x)=>s+(x.date<=today?delta(x,t):0),0);
 let bal=live(db.w).filter(x=>w==='all'||x.id===w).reduce((s,x)=>s+x.bal+flow(x.id),0),n=0;
 const rows=[];
 for(let i=0;i<=12;i++){const m=ym(cy,cm+i),a=forecast(m,'in',ok),b=forecast(m,'out',ok);n=a.n;
  // giroconti futuri contano solo sul singolo conto
  const tr=live(db.tx).filter(t=>t.type==='tr'&&t.date>today&&t.date.startsWith(m)).reduce((s,t)=>s+delta(t,w),0);
  bal+=a.v-b.v+tr;rows.push([i?m:m+' (resto)',a.v,b.v,bal])}
 const table=(head,body)=>`<div style="overflow-x:auto"><table style="width:100%;text-align:right"><tr>${head.map(h=>`<th>${h}</th>`).join('')}</tr>${body.map(r=>`<tr>${r.map((c,i)=>`<td>${i?eur(c):c}</td>`).join('')}</tr>`).join('')}</table></div>`;
 $('#prev').innerHTML=`<div class="bar">${['in','out'].map(k=>`<label>Scenario ${k==='in'?'entrate':'uscite'} %<br><input type="number" data-sc="${k}" value="${scen[k]}" style="width:100%"></label>`).join('')}</div>
 ${n<3?`<p>⚠ Storico di ${n} mesi completi: previsione poco affidabile.</p>`:''}${rows.some(r=>r[3]<0)?'<p class="neg">⚠ Il saldo previsto va sotto zero.</p>':''}
 ${table(['Mese','Entrate','Uscite','Saldo'],rows)}<p><small>Ripetizioni e movimenti futuri, più la media mensile degli altri movimenti degli ultimi 6 mesi completi. Non considera la stagionalità.</small></p>`;
 if(prof().kind!=='piva'){$('#fisco').innerHTML='';return}
 const p=db.tax??={coef:78,rate:15,cassa:'sep',pct:15},forf=prof().regime==='forf';
 const year=($('#fm').value||cur).slice(0,4);
 const is=codes=>t=>!!t.cat&&codes.includes(db.cats?.[ck(t.type,t.cat)]?.piva);
 const past=(mo,dir,f)=>live(db.tx).filter(t=>t.type===dir&&f(t)&&t.date<=today&&t.date.startsWith(mo)).reduce((s,t)=>s+t.amt,0);
 const tot=(dir,f)=>{let done=0,est=0;for(let m=1;m<=12;m++){const mo=ym(+year,m);done+=past(mo,dir,f);if(mo>=cur)est+=forecast(mo,dir,f).v}return {done,all:done+est}};
 const ric=tot('in',is(['RIC'])),costi=tot('out',is(['COP','PER','FIN']));
 const R=ric.all/100,red=forf?R*p.coef/100:R-costi.all/100,con=contributi(red,p),imp=Math.max(0,red-con);
 const second=+year===2027?55000:50000;
 const tax=forf?imp*p.rate/100:progr(imp,[[0,28000,.23],[28000,second,.33],[second,Infinity,.43]]);
 const due=Math.round((tax+con)*100),quota=ric.all?due/ric.all:0;
 const inp=(k,l)=>`<label>${l}<br><input type="number" data-k="${k}" value="${p[k]}" style="width:100%"></label>`;
 $('#fisco').innerHTML=`<h2>Fatturato e imposte ${year}</h2>
 <div class="bar">${forf?inp('coef','Coefficiente di redditività %')+inp('rate','Imposta sostitutiva % (15 o 5)'):''}<label>Previdenza<br><select data-k="cassa" style="width:100%">${Object.entries({sep:'Gestione separata',art:'INPS artigiani',com:'INPS commercianti',altro:'Cassa professionale'}).map(([k,l])=>`<option value="${k}" ${p.cassa===k?'selected':''}>${l}</option>`).join('')}</select></label>${p.cassa==='altro'?inp('pct','Aliquota cassa %'):''}</div>
 ${table(['Voce','Importo'],[['Incassato',ric.done],['Incassi previsti a fine anno',ric.all],['Reddito stimato',Math.round(red*100)],['Contributi stimati',Math.round(con*100)],[forf?'Imposta sostitutiva':'IRPEF (senza addizionali)',Math.round(tax*100)],['Da accantonare per l’anno',due],['Da aver già messo da parte',Math.round(ric.done*Math.min(1,quota))]])}
 <p>Accantona circa il <b>${(quota*100).toFixed(1)}%</b> di ogni incasso.</p>
 ${forf&&R>85000?'<p class="neg">⚠ Oltre 85.000 € di incassi: verifica soglie del forfettario e IVA con il commercialista.</p>':''}
 ${table(['Mese',year,String(year-1)],Array.from({length:12},(_,i)=>[pad(i+1),past(ym(+year,i+1),'in',is(['RIC'])),past(ym(year-1,i+1),'in',is(['RIC']))]))}
 <p><small>Stima su tutti i conti, per cassa. Usa le categorie mappate come Ricavi. ${forf?'':'Inserisci importi senza IVA; costi considerati interamente deducibili. '}Contributi con valori 2026${year==='2027'?'; scaglione IRPEF fino a 55.000 € come da manovra 2027, non ancora definitiva':''}. Esclusi acconti, saldi, detrazioni, riduzioni contributive e massimali.</small></p>`;
}
document.addEventListener('change',e=>{const s=e.target.dataset,v=e.target.value;
 if(s.sc){scen[s.sc]=+v||0;fore()}
 if(s.k){db.tax[s.k]=s.k==='cassa'?v:Math.max(0,+v||0);save();fore()}});
render();
