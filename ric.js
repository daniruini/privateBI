const VOCI={priv:{in:{ENT:'Entrate'},out:{NEC:'Spese necessarie',DIS:'Spese discrezionali',DEB:'Debiti e rate',RIS:'Risparmio e investimenti'}},
piva:{in:{RIC:'Ricavi',ALT:'Altri proventi',EXT:'Entrate personali'},out:{COP:'Costi operativi',PER:'Personale',FIN:'Oneri finanziari',IMP:'Imposte e contributi',PRE:'Prelievi e spese personali'}}};
// [codice, segno] = voce; [null, etichetta] = subtotale progressivo
const SCH={priv:[['ENT',1],['NEC',-1],[null,'Margine dopo le spese necessarie'],['DIS',-1],['DEB',-1],[null,'Disponibile per il risparmio'],['RIS',-1]],
piva:[['RIC',1],['ALT',1],['COP',-1],['PER',-1],[null,'Margine operativo'],['FIN',-1],['IMP',-1],[null,'Risultato netto dell’attività'],['EXT',1],['PRE',-1]]};
const prof=()=>db.profile??={kind:'priv',regime:'forf'};
const ck=(type,name)=>type+':'+name.trim();
const mapOf=(type,name)=>(db.cats??={})[ck(type,name)]?.[prof().kind];
const setMap=(type,name,code)=>{((db.cats??={})[ck(type,name)]??={})[prof().kind]=code};
const options=(type,v)=>'<option value="">Scegli la voce…</option>'+Object.entries(VOCI[prof().kind][type]).map(([k,l])=>`<option value="${k}" ${k===v?'selected':''}>${l}</option>`).join('');
function askMap(){const f=$('#f'),m=f.map,type=f.type.value,name=f.cat.value.trim();
 const need=type!=='tr'&&!!name&&!mapOf(type,name);
 m.hidden=m.disabled=!need;m.required=need;
 const sig=prof().kind+type;if(m.dataset.sig!==sig){m.innerHTML=options(type);m.dataset.sig=sig}}
function ric(){
 const p=prof(),k=p.kind;
 $('#prof').innerHTML=`<select data-p="kind" aria-label="Profilo"><option value="priv">Privato</option><option value="piva">Partita IVA</option></select>${k==='piva'?'<select data-p="regime" aria-label="Regime fiscale"><option value="forf">Regime forfettario</option><option value="ord">Regime ordinario</option></select>':''}`;
 for(const e of document.querySelectorAll('[data-p]'))e.value=p[e.dataset.p];
 const month=$('#fm').value||today.slice(0,7),y=+month.slice(0,4),mm=month.slice(5),w=$('#fw').value;
 const periods=[['Mese',month,month],[`Gen–${mm}/${y}`,y+'-01',month],[`Gen–${mm}/${y-1}`,(y-1)+'-01',(y-1)+'-'+mm]];
 const sums=periods.map(([,a,b])=>{const o={};for(const t of live(db.tx)){const tm=t.date.slice(0,7);
  if(t.type==='tr'||t.date>today||tm<a||tm>b||w!=='all'&&t.w!==w)continue;
  const c=(t.cat&&mapOf(t.type,t.cat))||'?'+t.type;o[c]=(o[c]||0)+t.amt}return o});
 const run=[0,0,0];
 const line=(l,vals,bold)=>`<tr style="border-top:${bold?'3px double':'1px solid'} var(--line);font-weight:${bold?600:400}"><td align="left">${l}</td>${vals.map(v=>`<td class="${v<0?'neg':''}">${eur(v)}</td>`).join('')}</tr>`;
 let h=SCH[k].map(([c,x])=>{if(!c)return line(x,run,true);const dir=x>0?'in':'out';const v=sums.map((o,i)=>{const n=x*(o[c]||0)||0;run[i]+=n;return n});return line(VOCI[k][dir][c],v)}).join('');
 for(const [type,x] of [['in',1],['out',-1]]){const v=sums.map((o,i)=>{const n=x*(o['?'+type]||0)||0;run[i]+=n;return n});if(v.some(Boolean))h+=line(`⚠ Da mappare (${type==='in'?'entrate':'uscite'})`,v)}
 h+=line(k==='piva'?'Residuo finale':'Avanzo',run,true);
 $('#ric').innerHTML=`<div style="overflow-x:auto"><table style="width:100%;text-align:right;border-collapse:collapse"><tr><th></th>${periods.map(x=>`<th>${x[0]}</th>`).join('')}</tr>${h}</table></div><p><small>Calcolato per cassa, sulle date dei movimenti. Giroconti esclusi.</small></p>`;
 const keys=new Set(Object.keys(db.cats??={}));
 for(const t of [...live(db.tx),...live(db.rec)])if(t.type!=='tr'&&t.cat)keys.add(ck(t.type,t.cat));
 $('#map').innerHTML=[...keys].sort().map(key=>{const type=key.split(':')[0],name=key.slice(type.length+1),m=mapOf(type,name);
  return `<div class="row"><span>${m?'':'⚠ '}${esc(name)} <small>(${type==='in'?'entrata':'uscita'})</small></span><select data-key="${esc(key)}" aria-label="Voce per ${esc(name)}">${options(type,m)}</select></div>`}).join('')||'<p>Nessuna categoria: creane una qui sotto.</p>';
 const fc=$('#fc');fc.m.innerHTML=options(fc.type.value);
 $('#cats').innerHTML=[...new Set([...keys].map(x=>x.slice(x.indexOf(':')+1)))].map(x=>`<option value="${esc(x)}">`).join('');
 askMap();
}
document.addEventListener('change',e=>{const s=e.target.dataset;
 if(s.p){prof()[s.p]=e.target.value;save();render()}
 if(s.key){const i=s.key.indexOf(':');setMap(s.key.slice(0,i),s.key.slice(i+1),e.target.value);save();ric()}});
$('#f').addEventListener('input',askMap);$('#f').addEventListener('change',askMap);
document.addEventListener('click',e=>{if(e.target.closest('[data-edit]'))askMap()});
document.addEventListener('submit',e=>{const f=e.target;if(f.id==='f'&&!f.map.disabled)setMap(f.type.value,f.cat.value,f.map.value)},true);
$('#fc').type.onchange=e=>{$('#fc').m.innerHTML=options(e.target.value)};
$('#fc').onsubmit=e=>{e.preventDefault();const f=e.target;setMap(f.type.value,f.n.value,f.m.value);save();f.reset();render()};
render();
