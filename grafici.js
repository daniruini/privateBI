const G='#178a55',R='#c8402f',B='#2b50c8',GR=['#0f6b41','#1f9460','#46b67e','#7fd0a5','#b4e6ca','#d8f2e3'],RS=['#8f2318','#bd3b2b','#de6150','#ee8c7d','#f6b7ad','#fbdbd6'];
const MESI='gen feb mar apr mag giu lug ago set ott nov dic'.split(' '),etm=m=>MESI[+m.slice(5)-1]+' '+m.slice(2,4);
let modello='auto';
const mie=()=>{const w=$('#fw').value;return live(db.tx).filter(t=>t.date<=today&&(w==='all'?t.type!=='tr':t.w===w||t.w2===w))};
const somma=(tx,type,a,b)=>tx.reduce((s,t)=>s+(t.type===type&&t.date>=a&&t.date<=b?t.amt:0),0);
const saldoAl=data=>{const w=$('#fw').value;return live(db.w).filter(x=>w==='all'||x.id===w).reduce((s,x)=>s+x.bal+live(db.tx).reduce((z,t)=>z+(t.date<=data&&t.date<=today?delta(t,x.id):0),0),0)};
const box=(t,c)=>`<div class="box"><h2>${t}</h2>${c}</div>`;
const legenda=a=>`<div class="leg">${a.map(([c,l])=>`<span><i style="background:${c}"></i>${l}</span>`).join('')}</div>`;
const k=v=>Math.abs(v)>=1e5?String(+(v/1e5).toFixed(1)).replace('.',',')+'k':Math.round(v/100);
// grafico cartesiano: barre affiancate, linee (null = buco) e fascia facoltativa
function cart(labels,bars=[],lines=[],band){
 const all=[0,...bars.flatMap(s=>s.v),...lines.flatMap(s=>s.v),...(band?[...band.lo,...band.hi]:[])].filter(v=>v!=null);
 const mn=Math.min(...all),mx=Math.max(...all,100),g=(mx-mn)/4,u=10**Math.floor(Math.log10(g)),passoY=u*[1,2,2.5,5,10].find(n=>n*u>=g),lo=Math.floor(mn/passoY)*passoY,hi=Math.ceil(mx/passoY)*passoY,W=420,H=210,x=i=>40+(i+.5)*(W-44)/labels.length,y=v=>8+(hi-v)/(hi-lo)*(H-32),bw=(W-44)/labels.length*.7/(bars.length||1);
 let s=Array.from({length:Math.round((hi-lo)/passoY)+1},(_,i)=>{const v=lo+passoY*i;return `<line x1="40" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="36" y="${y(v)+4}" text-anchor="end">${k(v)}</text>`}).join('');
 if(band){const p=band.hi.map((v,i)=>v==null?null:`${x(i)},${y(v)}`).filter(Boolean),q=band.lo.map((v,i)=>v==null?null:`${x(i)},${y(v)}`).filter(Boolean).reverse();s+=`<polygon points="${[...p,...q].join(' ')}" fill="${B}" opacity=".14"/>`}
 bars.forEach((b,j)=>b.v.forEach((v,i)=>s+=`<rect x="${x(i)-bw*bars.length/2+j*bw}" y="${Math.min(y(v),y(0))}" width="${bw}" height="${Math.abs(y(v)-y(0))}" fill="${b.c}"><title>${labels[i]} ${b.n}: ${eur(v)}</title></rect>`));
 for(const l of lines){const p=l.v.map((v,i)=>v==null?null:`${x(i)},${y(v)}`).filter(Boolean);s+=`<polyline points="${p.join(' ')}" fill="none" stroke="${l.c}" stroke-width="2.5" ${l.d?'stroke-dasharray="5 4"':''}/>`}
 const passo=Math.ceil(labels.length/(innerWidth<761?4:6));s+=labels.map((l,i)=>i%passo?'':`<text x="${x(i)}" y="${H-6}" text-anchor="middle">${l}</text>`).join('');
 return `<svg class="g" viewBox="0 0 ${W} ${H}" role="img">${s}</svg>`+legenda([...bars,...lines].map(a=>[a.c,a.n]))}
const gruppi=(tx,type,a,b)=>{const o={};for(const t of tx)if(t.type===type&&t.date>=a&&t.date<=b){const c=t.cat||'Senza categoria';o[c]=(o[c]||0)+t.amt}return Object.entries(o).sort((x,y)=>y[1]-x[1])};
function torta(e,u){const top=a=>a.length>6?[...a.slice(0,5),['Altro',a.slice(5).reduce((s,x)=>s+x[1],0)]]:a;
 const fette=[[top(e),GR,'Entrate'],[top(u),RS,'Uscite']].flatMap(([a,c,n])=>{const tot=a.reduce((s,x)=>s+x[1],0);return a.map(([l,v],i)=>({l,v,c:c[i],p:Math.round(v/tot*100),n}))});
 const T=fette.reduce((s,f)=>s+f.v,0);if(!T)return '<p>Nessun movimento nel mese.</p>';let off=25;
 return `<svg class="g" viewBox="0 0 42 42" style="max-width:250px;margin:auto" role="img">${fette.map(f=>{const q=f.v/T*100,s=`<circle cx="21" cy="21" r="15.915" fill="none" stroke="${f.c}" stroke-width="9" stroke-dasharray="${q} ${100-q}" stroke-dashoffset="${off}"><title>${esc(f.l)}: ${eur(f.v)}</title></circle>`;off-=q;return s}).join('')}</svg>`+['Entrate','Uscite'].map(n=>`<div class="leg"><b>${n}</b>${legenda(fette.filter(f=>f.n===n).map(f=>[f.c,`${esc(f.l)} ${f.p}%`]))}</div>`).join('')}
// modelli sulla serie mensile s (solo mesi completi), h mesi avanti
const media=a=>a.reduce((x,y)=>x+y,0)/(a.length||1);
const MOD={media:['Media mobile 6 mesi',s=>media(s.slice(-6))],
 exp:['Smorzamento esponenziale',s=>s.reduce((l,v)=>l+.3*(v-l),s[0]||0)],
 trend:['Trend lineare',(s,h)=>{const a=s.slice(-18),mx=(a.length-1)/2,my=media(a);let n=0,d=0;a.forEach((v,i)=>{n+=(i-mx)*(v-my);d+=(i-mx)**2});return Math.max(0,my+(d?n/d:0)*(a.length-1+h-mx))}],
 stag:['Stagionale (anno su anno)',(s,h)=>{if(s.length<12)return media(s);const g=s.length>=24?media(s.slice(-12))/(media(s.slice(-24,-12))||1):1;return s[s.length-12+(h-1)%12]*Math.pow(g,Math.ceil(h/12))}]};
const errore=(s,f)=>{const e=[];for(let i=Math.max(3,s.length-6);i<s.length;i++)e.push(Math.abs(f(s.slice(0,i),1)-s[i]));return e.length?media(e):null};
function grafici(){
 const tx=mie(),m=$('#fm').value||today.slice(0,7),[y,mm]=m.split('-').map(Number),cur=today.slice(0,7);
 const gg=m===cur?+today.slice(8):new Date(y,mm,0).getDate(),al=(mese,g=31)=>mese+'-'+pad(g);
 const P=ym(y,mm-1),A=ym(y-1,mm);
 const val={'Entrate':(a,b)=>somma(tx,'in',a,b),'Uscite':(a,b)=>somma(tx,'out',a,b),'Risultato':(a,b)=>somma(tx,'in',a,b)-somma(tx,'out',a,b)};
 $('#kpi').innerHTML=Object.entries(val).map(([nome,f])=>{const now=f(al(m,1),al(m,gg)),ytd=f(y+'-01-01',al(m,gg));
  const riga=(l,v,base)=>{const d=base?(v-base)/Math.abs(base)*100:null,bene=nome==='Uscite'?d<=0:d>=0;return `<p><span>${l}<br>${eur(base)}</span><b class="${d==null?'':bene?'su':'giu'}">${d==null?'n.d.':(d>=0?'▲ ':'▼ ')+Math.abs(d).toFixed(0)+'%'}</b></p>`};
  return `<div>${nome} di ${etm(m)}<b class="v">${eur(now)}</b>${riga('Mese precedente',now,f(al(P,1),al(P)))}${riga('Stesso mese '+(y-1),now,f(al(A,1),al(A)))}${riga(`${etm(A)} fino al giorno ${gg}`,now,f(al(A,1),al(A,gg)))}${riga(`Da inizio anno (${eur(ytd)}) contro ${y-1}`,ytd,f((y-1)+'-01-01',al(A,gg)))}</div>`}).join('');
 const M=Array.from({length:12},(_,i)=>ym(y,mm-11+i)),L=M.map(etm),serie=(t,a=M)=>a.map(x=>somma(tx,t,x+'-01',x+'-31'));
 const E=serie('in'),U=serie('out');
 const cum=anno=>MESI.map((_,i)=>{const x=anno+'-'+pad(i+1);return x>cur?null:somma(tx,'in',anno+'-01-01',x+'-31')-somma(tx,'out',anno+'-01-01',x+'-31')});
 $('#dash').innerHTML=box(`Composizione di ${etm(m)}`,torta(gruppi(tx,'in',m+'-01',m+'-31'),gruppi(tx,'out',m+'-01',m+'-31')))
  +box('Ultimi 12 mesi',cart(L,[{n:'Entrate',c:G,v:E},{n:'Uscite',c:R,v:U}],[{n:'Risultato',c:B,v:E.map((v,i)=>v-U[i])}]))
  +box('Risultato cumulato',cart(MESI,[],[{n:String(y),c:B,v:cum(y)},{n:String(y-1),c:'#9aa3b8',d:1,v:cum(y-1)}]))
  +box('Saldo a fine mese',cart(L,[],[{n:'Saldo',c:B,v:M.map(x=>saldoAl(x+'-31'))}]));
 // cascata dell'anno e mappa di calore
 const a=y+'-01-01',b=al(m),voci=[['Entrate',somma(tx,'in',a,b)],...gruppi(tx,'out',a,b).slice(0,8).map(([n,v])=>[n,-v])];
 const tot=somma(tx,'in',a,b)-somma(tx,'out',a,b),resto=tot-voci.reduce((s,x)=>s+x[1],0);if(resto)voci.push(['Altre uscite',resto]);
 const max=Math.max(voci[0][1],1);let run=0;
 const casc=[...voci,['Risultato',tot]].map(([n,v],i)=>{const fine=i===voci.length,da=fine?0:run,a2=fine?v:run+v;run=a2;const x=Math.max(0,Math.min(da,a2))/max*100;
  return `<div style="display:grid;grid-template-columns:34% 1fr 28%;gap:8px;margin:4px 0;font-size:.85rem"><span>${esc(n)}</span><span style="position:relative"><i style="position:absolute;top:3px;bottom:3px;left:${x}%;width:${Math.abs(a2-da)/max*100}%;background:${fine?B:v<0?R:G}"></i></span><span style="text-align:right">${eur(v)}</span></div>`}).join('');
 const cat=gruppi(tx,'out',M[0]+'-01',b).slice(0,8).map(([n])=>[n,M.map(x=>somma(tx.filter(t=>(t.cat||'Senza categoria')===n),'out',x+'-01',x+'-31'))]);
 $('#extra').innerHTML=box(`Cascata ${y}: dalle entrate al risultato`,casc)+box('Mappa di calore delle uscite',`<div style="overflow-x:auto"><table style="font-size:.8rem"><tr><th>Categoria</th>${L.map(l=>`<th>${l}</th>`).join('')}</tr>${cat.map(([n,v])=>{const h=Math.max(...v,1);return `<tr><td>${esc(n)}</td>${v.map(c=>`<td style="background:rgba(200,64,47,${(c/h*.6).toFixed(2)})">${k(c)}</td>`).join('')}</tr>`}).join('')}</table></div><p><small>Importi in euro; il colore è relativo a ogni categoria.</small></p>`);
 previsioni(tx)}
function previsioni(tx){
 const cur=today.slice(0,7),[y,m]=cur.split('-').map(Number),first=tx.map(t=>t.date.slice(0,7)).sort()[0]||cur,storia=[];
 for(let x=first;x<cur;x=ym(+x.slice(0,4),+x.slice(5)+1))storia.push(x);
 if(storia.length<4){$('#modelli').innerHTML='<p>Servono almeno 4 mesi completi di movimenti per confrontare i modelli.</p>';return}
 const S=['in','out'].map(t=>storia.map(x=>somma(tx,t,x+'-01',x+'-31')));
 const err=Object.fromEntries(Object.entries(MOD).map(([id,[,f]])=>[id,S.map(s=>errore(s,f))]));
 const best=i=>modello==='auto'?Object.keys(MOD).sort((a,b)=>err[a][i]-err[b][i])[0]:modello,ids=[best(0),best(1)];
 const F=S.map((s,i)=>Array.from({length:12},(_,h)=>Math.round(MOD[ids[i]][1](s,h+1)*(1+scen[i?'out':'in']/100))));
 const w=$('#fw').value,ult=storia.slice(-6),giro=w==='all'?0:media(ult.map(x=>live(db.tx).reduce((s,t)=>s+(t.type==='tr'&&t.date.startsWith(x)&&t.date<=today?delta(t,w):0),0)));
 const fut=Array.from({length:12},(_,i)=>ym(y,m+i)),past=storia.slice(-12),L=[...past,...fut].map(etm),pad0=past.map(()=>null);
 let s=saldoAl(storia.at(-1)+'-31');const reale=past.map(x=>saldoAl(x+'-31')),prev=fut.map((_,i)=>s+=Math.round(F[0][i]-F[1][i]+giro));
 const sig=errore(S[0].map((v,i)=>v-S[1][i]),x=>media(x.slice(-6)))||0,lo=prev.map((v,i)=>v-sig*Math.sqrt(i+1)),hi=prev.map((v,i)=>v+sig*Math.sqrt(i+1));
 const linea=i=>[{n:i?'Uscite':'Entrate',c:i?R:G,v:[...S[i].slice(-12),...fut.map(()=>null)]},{n:'Previsione',c:i?R:G,d:1,v:[...pad0,...F[i]]}];
 const pct=(e,i)=>(e/(media(S[i].slice(-6))||1)*100).toFixed(0)+'%';
 $('#modelli').innerHTML=`<label>Modello<br><select data-mod><option value="auto">Automatico: il più preciso</option>${Object.entries(MOD).map(([id,[n]])=>`<option value="${id}" ${id===modello?'selected':''}>${n}</option>`).join('')}</select></label>
 <div class="kpi" style="margin:0">${[3,6,12].map(n=>`<div>Saldo previsto tra ${n} mesi (${etm(fut[n-1])})<b class="v ${prev[n-1]<0?'neg':''}">${eur(prev[n-1])}</b><p><span>fascia indicativa</span><span>${eur(lo[n-1])} / ${eur(hi[n-1])}</span></p></div>`).join('')}</div>
 ${box('Saldo: storico e previsione',cart(L,[],[{n:'Storico',c:B,v:[...reale,...fut.map(()=>null)]},{n:'Previsione',c:B,d:1,v:[...pad0,...prev]}],{lo:[...pad0,...lo],hi:[...pad0,...hi]}))}
 <div class="due" style="margin:0">${box('Entrate',cart(L,[],linea(0)))}${box('Uscite',cart(L,[],linea(1)))}</div>
 ${box('Quanto sbagliano i modelli',`<table><tr><th>Modello</th><th>Entrate</th><th>Uscite</th></tr>${Object.entries(MOD).map(([id,[n]])=>`<tr><td>${n}</td>${[0,1].map(i=>`<td style="text-align:right">${ids[i]===id?'✓ ':''}${pct(err[id][i],i)}</td>`).join('')}</tr>`).join('')}</table><p><small>Errore medio sugli ultimi mesi (fino a 6), prevedendo ogni mese con i soli dati precedenti. ✓ indica il modello in uso. Il mese in corso è previsto per intero.</small></p>`)}`}
document.addEventListener('change',e=>{if(e.target.hasAttribute('data-mod')){modello=e.target.value;grafici()}else if(e.target.dataset.sc)grafici()});
render();
