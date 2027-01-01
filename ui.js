const TITOLI={home:'Panoramica',mov:'Movimenti',ana:'Analisi',prv:'Previsioni',bil:'Bilancio',set:'Impostazioni'};
function go(p){for(const e of document.querySelectorAll('[data-page]'))e.hidden=e.dataset.page!==p;
 for(const e of document.querySelectorAll('[data-go]'))e.toggleAttribute('aria-current',e.dataset.go===p);
 $('#title').textContent=TITOLI[p];$('#filters').hidden=p==='set';scrollTo(0,0)}
function sub(k){for(const e of document.querySelectorAll('[data-sub]')){const on=e.dataset.sub===k;e.toggleAttribute('aria-current',on);$('#'+e.dataset.sub).hidden=!on}}
const dlg=$('#dlg');
function reset(){stopEdit();$('#f').reset();$('#f').date.value=today;askMap()}
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if(d.go)go(d.go);
 if(d.sub)sub(d.sub);
 if(d.m){const [y,m]=($('#fm').value||today.slice(0,7)).split('-').map(Number);$('#fm').value=ym(y,m+ +d.m);render()}
 if(b.id==='new'){reset();dlg.showModal()}
 if(b.id==='close')dlg.close();
 if(d.edit)dlg.showModal()});
dlg.addEventListener('close',reset);
// onsubmit ha già salvato: se l'importo è stato svuotato, il movimento è registrato
$('#f').addEventListener('submit',()=>{if(!$('#f').amt.value)dlg.close()});
function filtra(){const q=$('#find').value.toLowerCase();for(const r of $('#list').children)r.hidden=!!q&&!r.textContent.toLowerCase().includes(q)}
$('#find').addEventListener('input',filtra);
new MutationObserver(filtra).observe($('#list'),{childList:true});
go('home');sub('ric');render();
