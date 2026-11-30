/* Interfaz: ayudantes, modales, navegación, Panel, Ventas (punto de venta) y Caja. */
'use strict';
const UI={vista:'panel',ventasTab:'vender',invTab:null,compTab:'lista',provTab:'prov',
  f:{prod:{q:'',cat:'',prov:'',ver:'',est:'activos'},hist:{q:'',desde:'',hasta:'',pag:1},mov:{q:'',tipo:'',desde:''},comp:{q:'',desde:''},cli:{q:'',ver:'activos'},gas:{q:'',desde:''},pos:{q:'',cat:''},pre:{q:'',ver:''},ccv:{q:'',ver:'saldo'}},
  caja:{fecha:null},rep:{per:'mes',desde:'',hasta:''},cc:{id:null,per:'0'},cart:{items:[],clienteId:'',medio:'Efectivo',recibido:'',descPct:''}};
const ACT={},FILL={},LIVE={},CHG={},VIEWS={},AFTER={}; let _raf=0;
const gp=p=>p.split('.').reduce((o,k)=>o[k],UI);
const sp=(p,v)=>{const a=p.split('.'),k=a.pop();a.reduce((o,x)=>o[x],UI)[k]=v;};
const pill=(k,t)=>`<span class="pill ${k}">${esc(t)}</span>`;
const sel=(v,x)=>String(v)===String(x)?'selected':'';
const opts=(arr,cur)=>arr.map(o=>{const v=typeof o==='object'?o.v:o,t=typeof o==='object'?o.t:o;return `<option value="${esc(v)}" ${sel(cur,v)}>${esc(t)}</option>`}).join('');
const vacioHtml=t=>`<div class="empty">${esc(t)}</div>`;
const cats=()=>[...new Set(S.productos.map(p=>p.categoria).filter(Boolean))].sort();

/* ---------- avisos y diálogos ---------- */
let _toast=null;
function toast(msg,bad){ const o=$('#toast'); if(o) o.remove(); const t=document.createElement('div'); t.id='toast'; t.className='toast'+(bad?' bad':''); t.setAttribute('role','status'); t.textContent=msg; document.body.appendChild(t); clearTimeout(_toast); _toast=setTimeout(()=>t.remove(),bad?5000:2600); }
// aviso fijo, en cualquier pantalla, si el navegador deja de guardar los datos
function avisoGuardado(ok){ let b=$('#guarderr'); if(ok){ if(b){ b.remove(); toast('Los datos se volvieron a guardar'); } return; } if(b) return;
  b=document.createElement('div'); b.id='guarderr'; b.className='guarderr'; b.setAttribute('role','alert');
  b.innerHTML='<div><b>No se están guardando los cambios.</b> El navegador no tiene lugar o no permite guardar. Descargá un respaldo ahora para no perder lo último.</div><button class="btn sm" data-act="resp-exp">Descargar respaldo</button>';
  document.body.appendChild(b); }
// Otra pestaña con la app abierta guardó cambios: se toman acá para que una no pise a la otra.
let _syncPend=false;
function tomarDeOtraPestana(raw){ let o; try{ o=JSON.parse(raw); }catch(e){ return; } if(!o||o.v!==1) return;
  S=prepararEstado(o); indexar(); pintarMarco(); UI.cart.items=UI.cart.items.filter(i=>prod(i.productoId));
  const a=document.activeElement; if(a&&$('#view').contains(a)&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)){ _syncPend=true; return; } // no se borra lo que se está escribiendo
  refrescar(); if(typeof renderCart==='function') renderCart(); }
addEventListener('storage',e=>{ if(e.key===LS_KEY&&e.newValue&&S&&!BLOQUEO) tomarDeOtraPestana(e.newValue); });
document.addEventListener('focusout',()=>{ if(_syncPend) setTimeout(()=>{ const a=document.activeElement; if(_syncPend&&!(a&&$('#view').contains(a)&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))){ _syncPend=false; refrescar(); } },0); });
function abrir(titulo,html,o={}){ cerrar(); const ov=document.createElement('div'); ov.className='ov'; ov.id='ov';
  ov.innerHTML=`<div class="md ${o.wide?'wide':''}" role="dialog" aria-modal="true" aria-label="${esc(titulo)}"><h2>${esc(titulo)}</h2><div id="mdb">${html}</div>${o.foot?`<div class="foot">${o.foot}</div>`:''}</div>`;
  ov.addEventListener('mousedown',e=>{ if(e.target===ov) cerrar(); }); document.body.appendChild(ov);
  const f=ov.querySelector('input:not([readonly]):not([type=checkbox]),select,textarea'); if(f&&!o.noFocus) f.focus(); }
function cerrar(){ const o=$('#ov'); if(!o) return; o.removeAttribute('id'); o.classList.add('out'); setTimeout(()=>o.remove(),130); }
ACT.cerrar=()=>cerrar();
function confirmar(msg,onYes,txt='Confirmar',bad=true){ abrir('Confirmar',`<p style="margin:0">${msg}</p>`,{foot:`<button class="btn" data-act="cerrar">Cancelar</button><button class="btn ${bad?'bad':'pri'}" id="yes">${esc(txt)}</button>`}); $('#yes').onclick=()=>{cerrar();onYes();}; }
async function copiar(txt,ok='Copiado'){ try{ await navigator.clipboard.writeText(txt); toast(ok); }catch(e){ const t=document.createElement('textarea'); t.value=txt; document.body.appendChild(t); t.select(); let done=false; try{done=document.execCommand('copy');}catch(_){} t.remove(); toast(done?ok:'No se pudo copiar. Seleccioná el texto y copialo a mano.',!done); } }
async function descargar(nombre,texto){
  let dl=null; try{ dl=(typeof claude!=='undefined'&&claude.use)?await claude.use('downloads'):null; }catch(e){}
  const ext=nombre.split('.').pop(); const mime=ext==='csv'?'text/csv':'application/json';
  const manual=()=>{ try{ const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([texto],{type:mime})); a.download=nombre; document.body.appendChild(a); a.click(); a.remove(); }catch(e){} };
  if(dl){ try{ await dl.save({filename:nombre,data:texto}); toast('Archivo guardado'); return; }catch(e){ if(e&&e.code==='declined') return; } }
  abrir('Guardar '+nombre,`<p class="sm muted mt0">Si la descarga directa no funciona en este navegador, copiá el contenido y pegalo en un archivo de texto con ese nombre.</p><textarea readonly style="min-height:140px;font-family:ui-monospace,monospace;font-size:12px">${esc(texto.slice(0,200000))}</textarea>`,{foot:`<button class="btn" data-act="cerrar">Cerrar</button><button class="btn" id="dlc">Copiar contenido</button><button class="btn pri" id="dla">Descargar archivo</button>`});
  $('#dlc').onclick=()=>copiar(texto,'Contenido copiado'); $('#dla').onclick=manual; }

/* formularios en modal */
const fnum=v=>String(v).replace('.',',');
function campoHtml(c,v){ const id='f_'+c.n; const val=v==null?'':v; let inner;
  if(c.t==='check') return `<label class="field inline ${c.full?'full':''}"><input type="checkbox" name="${c.n}" id="${id}" ${val?'checked':''}> ${esc(c.l)}</label>`;
  if(c.t==='select') inner=`<select name="${c.n}" id="${id}" ${c.live?`data-live="${c.live}"`:''}>${opts(c.o||[],val)}</select>`;
  else if(c.t==='area') inner=`<textarea name="${c.n}" id="${id}">${esc(val)}</textarea>`;
  else inner=`<input type="${c.t==='date'?'date':c.t==='color'?'color':'text'}" name="${c.n}" id="${id}" value="${esc(c.t==='num'&&val!==''?fnum(val):val)}" ${c.t==='color'?'style="padding:2px;height:40px"':''} ${c.t==='num'?'inputmode="decimal"':''} ${c.list?`list="dl_${c.n}"`:''} ${c.ph?`placeholder="${esc(c.ph)}"`:''} ${c.ro?'readonly':''} ${c.live?`data-live="${c.live}"`:''}>`+(c.list?`<datalist id="dl_${c.n}">${c.list.map(x=>`<option value="${esc(x)}">`).join('')}</datalist>`:'');
  return `<label class="field ${c.full?'full':''}">${esc(c.l)}${c.req?' *':''}${inner}${c.hint!=null?`<span class="muted hint" id="h_${c.n}">${c.hint}</span>`:''}</label>`; }
function leerForm(campos,form){ const d={};
  const mal=(c,m)=>Object.assign(new Error(m),{campo:c.n}); // el modal marca el campo con problema
  for(const c of campos){ const el=form.elements[c.n]; if(!el) continue;
    if(c.t==='check'){ d[c.n]=el.checked; continue; }
    const raw=el.value.trim();
    if(c.t==='num'){ if(raw===''){ if(c.req) throw mal(c,'Completá «'+c.l+'».'); d[c.n]=c.def!=null?c.def:0; continue; }
      const v=num(raw); if(v==null) throw mal(c,'«'+c.l+'» tiene que ser un número (por ejemplo 1250,50).'); if(c.min!=null&&v<c.min) throw mal(c,'«'+c.l+'» no puede ser menor a '+c.min+'.'); d[c.n]=v; }
    else { if(c.req&&raw==='') throw mal(c,'Completá «'+c.l+'».'); d[c.n]=raw; } }
  return d; }
function formModal(titulo,campos,vals,onSave,o={}){
  abrir(titulo,`<form id="frm" class="frm" autocomplete="off">${campos.filter(c=>!c.mas).map(c=>campoHtml(c,vals[c.n])).join('')}${campos.some(c=>c.mas)?`<details class="mas full" ${campos.some(c=>c.mas&&!c.ro&&vals[c.n]!=null&&vals[c.n]!==''&&vals[c.n]!==false)?'open':''}><summary>Más opciones</summary><div class="frm">${campos.filter(c=>c.mas).map(c=>campoHtml(c,vals[c.n])).join('')}</div></details>`:''}<button type="submit" hidden></button></form>${o.extra||''}<div id="err" class="sm dn mt8" role="alert"></div>`,
    {wide:o.wide,foot:(o.foot||'')+`<button class="btn" data-act="cerrar" type="button">Cancelar</button><button class="btn pri" id="okb" type="button">${o.okText||'Guardar'}</button>`});
  const frm=$('#frm');
  const limpia=el=>{ el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby'); const s=$('#e_'+el.name); if(s) s.remove(); };
  frm.addEventListener('input',e=>{ if(e.target.getAttribute('aria-invalid')) limpia(e.target); });
  const go=()=>{ $('#err').textContent=''; frm.querySelectorAll('[aria-invalid]').forEach(limpia);
    try{ onSave(leerForm(campos,frm)); }catch(err){ const el=err.campo&&frm.elements[err.campo];
      if(el){ const dt=el.closest('details'); if(dt) dt.open=true; el.setAttribute('aria-invalid','true'); el.setAttribute('aria-describedby','e_'+err.campo); el.insertAdjacentHTML('afterend',`<span class="ferr" id="e_${err.campo}">${esc(err.message)}</span>`); el.focus(); }
      else $('#err').textContent=err.message; } };
  $('#okb').onclick=go; frm.addEventListener('submit',e=>{e.preventDefault();go();}); }

/* ---------- eventos globales ---------- */
document.addEventListener('click',e=>{ const el=e.target.closest('[data-act]'); if(!el) return; const a=ACT[el.dataset.act]; if(!a) return;
  try{ a(el,e); }catch(err){ toast(err.message||'Ocurrió un problema',true); console.error(err); } });
document.addEventListener('input',e=>{ const el=e.target;
  if(el.dataset&&el.dataset.bind){ sp(el.dataset.bind,el.type==='checkbox'?el.checked:el.value); if(FILL[UI.vista]){ cancelAnimationFrame(_raf); _raf=requestAnimationFrame(()=>FILL[UI.vista]()); } }
  if(el.dataset&&el.dataset.live&&LIVE[el.dataset.live]) LIVE[el.dataset.live](el,e); });
document.addEventListener('change',e=>{ const el=e.target; if(el.dataset&&el.dataset.chg&&CHG[el.dataset.chg]){ try{ CHG[el.dataset.chg](el,e); }catch(err){ toast(err.message,true); } } });
document.addEventListener('keydown',e=>{ if(e.key==='Escape') cerrar();
  if(e.key==='Enter'&&e.target.dataset&&e.target.dataset.key&&ACT[e.target.dataset.key]){ e.preventDefault(); try{ ACT[e.target.dataset.key](e.target,e); }catch(err){ toast(err.message,true); } }
  else if((e.key==='Enter'||e.key===' ')&&e.target.dataset&&e.target.dataset.act&&!e.target.matches(NATIVO)){ e.preventDefault(); e.target.click(); } });
/* filas y elementos con data-act que no son botones: que se puedan enfocar con Tab y abrir con Enter o Espacio */
const NATIVO='button,a,input,select,textarea,summary,label,option';
new MutationObserver(()=>{ document.querySelectorAll('[data-act]:not([tabindex])').forEach(el=>{ if(!el.matches(NATIVO)) el.tabIndex=0; }); ordenables(); }).observe(document.body,{childList:true,subtree:true});

/* tablas ordenables: clic (o Enter) en el encabezado ordena las filas; el orden elegido se recuerda mientras dure la sesión */
const ORDEN={};
const claveTabla=t=>(location.hash||'#panel')+'|'+[...t.tHead.rows[0].cells].map(c=>c.textContent).join('|');
function valorCelda(td){ const t=(td&&td.textContent||'').trim(); let m=t.match(/^(\d{2})\/(\d{2})(?:\/(\d{4}))?/); if(m) return +((m[3]||'0000')+m[2]+m[1]);
  m=t.replace(/\s/g,'').match(/-?[\d.]*\d(,\d+)?/); return m&&/^[-$\d]/.test(t.replace(/\s/g,''))?parseFloat(m[0].replace(/\./g,'').replace(',','.')):t.toLowerCase(); }
function ordenarTabla(t,i,dir){ const tb=t.tBodies[0], filas=[...tb.rows].filter(r=>!r.classList.contains('tot')), tot=[...tb.rows].filter(r=>r.classList.contains('tot'));
  filas.sort((a,b)=>{ const x=valorCelda(a.cells[i]), y=valorCelda(b.cells[i]); const r=typeof x==='number'&&typeof y==='number'?x-y:String(x).localeCompare(String(y),'es'); return dir==='ascending'?r:-r; });
  tb.append(...filas,...tot); [...t.tHead.rows[0].cells].forEach((c,j)=>c.getAttribute('aria-sort')&&c.setAttribute('aria-sort',j===i?dir:'none')); }
function ordenables(){ document.querySelectorAll('.tw table:not([data-ord])').forEach(t=>{ t.dataset.ord='1'; if(!t.tHead||!t.tBodies[0]||t.tBodies[0].rows.length<3) return;
  [...t.tHead.rows[0].cells].forEach(c=>{ if(c.textContent.trim()){ c.setAttribute('aria-sort','none'); c.tabIndex=0; } });
  const o=ORDEN[claveTabla(t)]; if(o) ordenarTabla(t,o.i,o.dir); }); }
const clicOrden=th=>{ const t=th.closest('table'), i=th.cellIndex, dir=th.getAttribute('aria-sort')==='descending'?'ascending':'descending'; ordenarTabla(t,i,dir); ORDEN[claveTabla(t)]={i,dir}; };
document.addEventListener('click',e=>{ const th=e.target.closest('th[aria-sort]'); if(th) clicOrden(th); });
document.addEventListener('keydown',e=>{ if((e.key==='Enter'||e.key===' ')&&e.target.matches&&e.target.matches('th[aria-sort]')){ e.preventDefault(); clicOrden(e.target); } });
ACT.go=el=>{ ir(el.dataset.v,el.dataset); };

/* ---------- navegación ---------- */
const NAV=[['#','Inicio'],['panel','Panel','<rect x="3" y="3" width="7" height="9"/><rect x="14" y="3" width="7" height="5"/><rect x="14" y="12" width="7" height="9"/><rect x="3" y="16" width="7" height="5"/>'],
 ['#','Vender'],['ventas','Ventas','<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.7 12.4a1 1 0 0 0 1 .8h8.8a1 1 0 0 0 1-.8L20 8H6"/>'],
 ['caja','Caja','<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>'],
 ['#','Stock'],['productos','Productos','<path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>'],
 ['costeo','Costos y precios','<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 16h.01M12 16h.01M15.5 16h.01"/>'],
 ['inventario','Inventario','<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>'],
 ['compras','Compras','<path d="M3 6h11v10H3zM14 9h4l3 3v4h-7"/><circle cx="7" cy="18" r="1.6"/><circle cx="17" cy="18" r="1.6"/>'],
 ['proveedores','Proveedores','<path d="M4 9l1-5h14l1 5M4 9a2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0 5 0M5 12v8h14v-8"/>'],
 ['#','Gestión'],['clientes','Clientes','<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5M16 5a3 3 0 0 1 0 6M18 14.5c1.8.7 3 2.3 3 5.5"/>'],
 ['gastos','Gastos','<path d="M12 3v18M17 7.5c-.6-1.5-2.4-2.5-5-2.5-3 0-4.5 1.3-4.5 3s1.5 2.5 4.5 3 4.5 1.3 4.5 3-1.6 3-4.5 3c-2.6 0-4.4-1-5-2.5"/>'],
 ['reportes','Reportes','<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'],
 ['#','Sistema'],['ajustes','Ajustes','<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>']];
function conteos(){ const lv=S.config.venc?S.lotes.filter(l=>l.cant>0&&l.vence&&difDias(l.vence,hoy())<=S.config.diasVence).length:0;
  const sb=S.productos.filter(p=>p.activo&&stockDe(p.id)<=p.minimo).length; return {inventario:lv,productos:sb}; }
function navHtml(){ const c=conteos(); let fuera=false; return NAV.map(([k,t,ic])=>{ if(k==='#'){ fuera=typeof movilOculta==='function'&&movilOculta(t); return fuera?'':`<div class="grp">${t}</div>`; } if(fuera) return ''; return `<a href="#${k}" class="${UI.vista===k?'on':''}" ${UI.vista===k?'aria-current="page"':''}><svg viewBox="0 0 24 24" aria-hidden="true">${ic}</svg>${t}${c[k]?`<span class="cnt">${c[k]}</span>`:''}</a>`; }).join(''); }
function iniciales(n){ return String(n||'?').trim().split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase(); }
function pintarMarco(){ const c=S.config;
  $('#side').innerHTML=`<div class="biz">${c.logo?`<img src="${esc(c.logo)}" alt="">`:`<span class="ini">${esc(iniciales(c.nombre))}</span>`}<div><b>${esc(c.nombre||'Mi negocio')}</b><small>${esc(c.sub||c.rubro||'')}</small></div></div><nav class="nav" id="nav" aria-label="Secciones">${navHtml()}</nav><div class="sidefoot" id="sf"></div>`;
  document.title=(c.nombre?c.nombre+' · ':'')+'Gestia'; }
function ir(v,extra){ UI.vista=v; if(extra&&extra.tab){ if(v==='ventas') UI.ventasTab=extra.tab; if(v==='inventario') UI.invTab=extra.tab; if(v==='compras') UI.compTab=extra.tab; if(v==='proveedores') UI.provTab=extra.tab; }
  if(extra&&extra.ver&&v==='productos') UI.f.prod.ver=extra.ver; if(location.hash!=='#'+v) location.hash=v; else render(); }
function render(){ if(!S) return; if(typeof movilGuardia==='function') movilGuardia(); const nav=$('#nav'); if(nav) nav.innerHTML=navHtml();
  const sf=$('#sf'); if(sf){ const ur=S.config.ultimoRespaldo; sf.innerHTML=S.config.demo?'<span class="dot w"></span>Datos de ejemplo':(ur&&difDias(hoy(),ur)<=7?'<span class="dot"></span>Respaldo: '+fechaTxt(ur):'<span class="dot w"></span>'+(ur?'Respaldo: '+fechaTxt(ur):'Sin respaldo')); }
  const v=$('#view'); v.dataset.v=UI.vista; v.innerHTML=(VIEWS[UI.vista]||VIEWS.panel)(); if(AFTER[UI.vista]) AFTER[UI.vista](); window.scrollTo(0,0); animarVista(v); }
// entrada suave del contenido solo al cambiar de página o de pestaña (no al actualizar datos)
let _vistaAnim='';
function animarVista(v){ const tab=v.querySelector('.tabs .on'); const k=UI.vista+'|'+(tab?tab.dataset.t||tab.textContent:''); if(k===_vistaAnim) return; _vistaAnim=k; clearTimeout(animarVista.t); v.classList.remove('vin'); void v.offsetWidth; v.classList.add('vin'); animarVista.t=setTimeout(()=>v.classList.remove('vin'),400); }
function refrescar(){ indexar(); const y=window.scrollY; const nav=$('#nav'); if(nav) nav.innerHTML=navHtml(); if(FILL[UI.vista]&&!['panel','caja','ajustes','reportes'].includes(UI.vista)) FILL[UI.vista](); else { const v=$('#view'); v.innerHTML=VIEWS[UI.vista](); if(AFTER[UI.vista]) AFTER[UI.vista](); } window.scrollTo(0,y); }
const encab=(t,sub,acc)=>`<div class="head"><div><h1>${esc(t)}</h1>${sub?`<div class="sub">${sub}</div>`:''}</div><div class="bar">${acc||''}</div></div>`;
const tabs=(lista,cur,fn)=>`<div class="tabs" role="tablist">${lista.map(([k,t])=>`<button role="tab" aria-selected="${cur===k}" class="${cur===k?'on':''}" data-act="${fn}" data-t="${k}">${t}</button>`).join('')}</div>`;
const wa=(tel,txt)=>{ const n=String(tel||'').replace(/\D/g,''); return n?`https://wa.me/${n}?text=${encodeURIComponent(txt)}`:''; };

/* ================= piezas de pantalla ================= */
// franja de cifras que filtran: [{v,k,n,cls}] — v: valor del filtro, k: etiqueta, n: cifra
// sin act (o con cls «nofil») la cifra es sólo informativa y no se dibuja como botón
const franja=(act,on,items)=>`<div class="franja" ${act?'role="group"':''}>${items.map(x=>act&&!/nofil/.test(x.cls||'')?`<button type="button" class="fr ${x.cls||''} ${x.v===on?'on':''}" data-act="${act}" data-v="${x.v}" aria-pressed="${x.v===on}"><span>${x.k}</span><b>${x.n}</b></button>`:`<div class="fr ${x.cls||''}"><span>${x.k}</span><b>${x.n}</b></div>`).join('')}</div>`;
// círculo con iniciales; el tono sale del nombre para que cada uno se reconozca
const avatar=n=>{ let h=0; for(const ch of String(n)) h=(h*31+ch.charCodeAt(0))%6; return `<span class="av av${h}" aria-hidden="true">${esc(iniciales(n))}</span>`; };
/* ================= PANEL ================= */
// línea de tendencia mínima (sin ejes) para un indicador
function spark(vs){ if(vs.length<2) return ""; const mx=Math.max(1,...vs), w=100, h=24, x=i=>i/(vs.length-1)*w, y=v=>h-2-v/mx*(h-4);
  const pts=vs.map((v,i)=>x(i).toFixed(1)+","+y(v).toFixed(1)).join(" ");
  return `<svg class="spk" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts}" vector-effect="non-scaling-stroke"/></svg>`; }
// variación contra el período anterior («▲ 12%»). menos=true: bajar es bueno (gastos). desde: inicio del período anterior; si no hay ventas desde entonces, el % engaña y no se muestra
function delta(act,ant,txt,menos,desde){ if(!(ant>0)||(desde&&!S.ventas.some(v=>v.fecha<=desde))) return ""; const p=Math.round((act-ant)/ant*100), bien=menos?p<=0:p>=0;
  return `<span class="dlt ${p===0?"":bien?"up":"dn"}"><span aria-hidden="true">${p>0?"▲":p<0?"▼":"="}</span><span class="sr">${p>0?"subió":p<0?"bajó":"igual"}</span> ${Math.abs(p)}%</span> ${txt}`; }
VIEWS.panel=function(){
  const h=hoy(), mes=addDias(h,-29); const rh=reporte(h,h), rm=reporte(mes,h), ra=reporte(addDias(mes,-30),addDias(mes,-1));
  const stockCosto=S.productos.reduce((a,p)=>a+Math.max(0,stockDe(p.id))*p.costo,0), stockVenta=S.productos.reduce((a,p)=>a+Math.max(0,stockDe(p.id))*p.precio,0);
  const porCobrar=S.clientes.reduce((a,c)=>a+Math.max(0,saldoCliente(c.id)),0);
  const lotesV=S.config.venc?S.lotes.filter(l=>l.cant>0&&l.vence):[]; const venc=lotesV.filter(l=>difDias(l.vence,hoy())<0), porv=lotesV.filter(l=>{const d=difDias(l.vence,hoy());return d>=0&&d<=S.config.diasVence;});
  const sin=S.productos.filter(p=>p.activo&&stockDe(p.id)<=0), bajo=S.productos.filter(p=>p.activo&&stockDe(p.id)>0&&stockDe(p.id)<=p.minimo);
  const viejos=S.productos.filter(p=>{ if(!p.activo) return false; const d=diasPrecio(p); return d!=null&&d>S.config.diasPrecio; });
  const mv=typeof MOV!=='undefined'&&MOV.matches; // celular: sólo gestión a distancia (sin vender, sin ajustes)
  const al=[];
  if(venc.length) al.push(['bad',`<b>${venc.length} lote${venc.length>1?'s':''} vencido${venc.length>1?'s':''}</b> con stock: ${venc.slice(0,3).map(l=>esc((prod(l.productoId)||{}).nombre)).join(', ')}`,'inventario','lotes','Dar de baja']);
  if(porv.length) al.push(['warn',`<b>${porv.length} lote${porv.length>1?'s':''} por vencer</b> en ${S.config.diasVence} días o menos: ${porv.slice(0,3).map(l=>esc((prod(l.productoId)||{}).nombre)).join(', ')}`,'inventario','lotes','Ver']);
  if(viejos.length) al.push(['info',`<b>${viejos.length} precio${viejos.length>1?'s':''} sin actualizar</b> hace más de ${S.config.diasPrecio} días`,'productos','','Revisar']);
  if(porCobrar>0) al.push(['info',`<b>${money(porCobrar)}</b> por cobrar en cuenta corriente`,'clientes','','Ver clientes']);
  const rb=S.config.ultimoRespaldo; if(!mv&&!S.config.demo&&(!rb||difDias(h,rb)>7)) al.push(['warn',`<b>Hacé un respaldo.</b> Tus datos viven en este navegador${rb?` y el último respaldo fue el ${fechaTxt(rb)}`:' y todavía no hiciste ninguno'}.`,'ajustes','','Respaldar']);
  // gráfico 14 días
  const dias=[];for(let i=13;i>=0;i--){ const f=addDias(h,-i), vd=ventasValidas(f,f); dias.push({f,n:vd.length,t:vd.reduce((a,v)=>a+v.total,0)}); } const mx=Math.max(1,...dias.map(d=>d.t));
  const top=reporte(mes,h).prods.sort((a,b)=>b.ing-a.ing).slice(0,mv?3:6); const mt=Math.max(1,...top.map(t=>t.ing)); const st=top.reduce((a,t)=>a+t.ing,0); const pct=v=>Math.round(v/Math.max(1,rm.ingresos)*100)+'%';
  const DS=['Dom','Lun','Mar','Mié','Jue','Vie','Sáb'], dsem=f=>DS[new Date(f+'T12:00').getDay()];
  // texto del panel izquierdo para cada día del gráfico (el último es hoy)
  window.HOY_DIAS=dias.map((d,i)=>hoyNHtml(i===dias.length-1?'Vendiste hoy':'Vendiste el '+dsem(d.f)+' '+d.f.slice(8)+'/'+d.f.slice(5,7),d.t,d.n));
  const fechaLarga=(()=>{const t=new Date(h+'T12:00').toLocaleDateString('es-AR',{weekday:'long',day:'numeric',month:'long'}).replace(',','');return t.charAt(0).toUpperCase()+t.slice(1);})();
  const rep=S.productos.filter(p=>p.activo&&stockDe(p.id)<=p.minimo).map(p=>({p,s:sugerido(p)})).sort((a,b)=>stockDe(a.p.id)/Math.max(a.p.minimo,1)-stockDe(b.p.id)/Math.max(b.p.minimo,1)); const repV=rep.slice(0,mv?4:6);
  const d30=[];for(let i=29;i>=0;i--){ const f=addDias(h,-i); d30.push(ventasValidas(f,f).reduce((a,v)=>a+v.total,0)); }
  const saludo=(()=>{const hh=new Date().getHours();return hh<12?'Buen día':hh<20?'Buenas tardes':'Buenas noches';})();
  return `${S.config.demo?`<div class="demo"><span>Estás viendo <b>datos de ejemplo</b>. Probá todo con tranquilidad.</span>${mv?'':'<button class="btn sm" data-act="go" data-v="ajustes">Empezar con mis datos</button>'}</div>`:''}
  ${encab(fechaLarga,"",mv?'':`<button class="btn pri" data-act="go" data-v="ventas">Nueva venta</button>`)}
  <section class="hoy" aria-label="Ventas de hoy"><div class="hoy-n" id="hoyn" aria-live="polite">${window.HOY_DIAS[dias.length-1]}</div><div class="hoy-g"><span class="k">Últimos 14 días</span><div class="bars" role="img" aria-label="Ventas por día">${dias.map((d,i)=>{const hy=i===dias.length-1, w=hy?'Hoy':dsem(d.f), ht=Math.max(2,d.t/mx*100); return `<div class="col" tabindex="0" role="button" aria-pressed="false" data-i="${i}" style="--h:${ht}%" aria-label="${w} ${fechaTxt(d.f)}: ${money(d.t)}"><div class="bar1" style="height:${ht}%"></div><div class="lb"><span class="wd${/^(Sáb|Dom)$/.test(w)?' fin':''}">${w}</span><span>${d.f.slice(8)}</span></div></div>`;}).join('')}</div></div></section>
  <div class="kpis">
   <div class="kpi"><div class="k">Ventas, últimos 30 días</div><div class="v">${money(rm.ingresos)}</div>${spark(d30)}<div class="d">${rm.vs.length} ventas ${delta(rm.ingresos,ra.ingresos,"vs. 30 días anteriores",false,addDias(mes,-30))}</div></div>
   <div class="kpi ${rm.neto>=0?'good':'bad'}"><div class="k">Resultado, 30 días</div><div class="v">${money(rm.neto)}</div><div class="d">${delta(rm.neto,ra.neto,"vs. 30 días anteriores",false,addDias(mes,-30))||"después de gastos y mermas"}</div></div>
   <div class="kpi"><div class="k">Stock a costo</div><div class="v">${money(stockCosto)}</div><div class="d">vale ${money(stockVenta)} a precio de venta</div></div>
</div>
  <div class="grid g2"><div class="card"><h2>Alertas${al.length?`<span class="cnt">${al.length}</span>`:''}</h2><div class="alerts">${al.length?al.map(a=>`<div class="al ${a[0]}"><div class="grow">${a[1]}</div><button class="btn sm" data-act="go" data-v="${a[2]}" data-tab="${a[3]}" ${a[2]==='productos'&&a[4]==='Revisar'?'data-ver="precio"':''}>${a[4]}</button></div>`).join(''):'<div class="al good"><div class="grow">Todo en orden. No hay alertas.</div></div>'}</div></div>
   <div class="card"><h2>Más vendidos, últimos 30 días</h2>${top.length?`<div class="tv">${top.map((t,i)=>`<div class="r" title="${esc(t.nombre)}"><div class="n">${i+1}</div><div class="nm">${esc(t.nombre)}</div><div class="am">${money(t.ing)}</div><div class="ln"><div class="tr"><div class="fl" style="width:${t.ing/mt*100}%"></div></div><span class="pc">${pct(t.ing)}</span></div></div>`).join('')}<div class="ft">Estos ${top.length} productos son el <b>${pct(st)}</b> de lo vendido en 30 días.</div></div>`:vacioHtml('Todavía no hay ventas en los últimos 30 días.')}</div></div>
  <div class="card"><div class="chd"><h2>Para reponer${sin.length?`<span class="tag-bad">● ${sin.length} sin stock</span>`:''}</h2>${rep.length?`<button class="btn sm pri" data-act="go" data-v="compras" data-tab="pedido">Armar pedido</button>`:''}</div>${rep.length?`<div class="tw"><table><thead><tr><th>Producto</th><th class="n">Stock</th><th class="n">Mínimo</th><th class="n">Sugerido</th></tr></thead><tbody>${repV.map(r=>`<tr><td>${esc(r.p.nombre)}</td><td class="n ${stockDe(r.p.id)<=0?'dn b':''}">${qtyTxt(r.p,stockDe(r.p.id))}</td><td class="n">${qtyTxt(r.p,r.p.minimo)}</td><td class="n b">${qtyTxt(r.p,r.s)}</td></tr>`).join('')}</tbody></table></div>${rep.length>repV.length?`<button class="lnk" data-act="go" data-v="compras" data-tab="pedido">y ${rep.length-repV.length} más → ver todos</button>`:''}`:vacioHtml('Nada para reponer por ahora.')}</div>`;
};

/* Gráfico de 14 días: al apretar una barra, el panel de la izquierda muestra ese día (apretarla de nuevo, o Esc, vuelve a «hoy») */
function hoyNHtml(k,t,n){ return `<span class="k">${k}</span><div class="big">${money(t)}</div><div class="d">${n} venta${n===1?'':'s'}${n?` · ticket promedio <b>${money(t/n)}</b>`:''}</div>`; }
function hoyMostrar(i){ const n=$('#hoyn'), L=window.HOY_DIAS; if(!n||!L||L[i]==null) return; n.dataset.i=i; n.innerHTML=L[i];
  document.querySelectorAll('.hoy .bars .col').forEach(c=>{ const on=+c.dataset.i===i&&i!==L.length-1; c.classList.toggle('sel',on); c.setAttribute('aria-pressed',on?'true':'false'); }); }
(function(){ const col=t=>t&&t.closest&&t.closest('.hoy .bars .col');
  document.addEventListener('click',e=>{ const c=col(e.target); if(!c) return; const L=window.HOY_DIAS, i=+c.dataset.i, n=$('#hoyn'); if(!L||!n) return;
    hoyMostrar(n.dataset.i===String(i)&&i!==L.length-1?L.length-1:i); }); // apretar de nuevo la misma barra vuelve a «hoy»
  document.addEventListener('keydown',e=>{ const c=col(e.target); if(c&&(e.key==='Enter'||e.key===' ')){ e.preventDefault(); c.click(); } else if(e.key==='Escape'&&window.HOY_DIAS&&$('#hoyn')) hoyMostrar(window.HOY_DIAS.length-1); }); })();

/* ================= VENTAS ================= */
const POSCATS=()=>cats();
VIEWS.ventas=function(){
  const t=tabs([['vender','Vender'],['historial','Historial de ventas'],['cc','Cuenta corriente']],UI.ventasTab,'tab-ventas');
  if(UI.ventasTab==='cc'){ const f=UI.f.ccv; return `${encab('Ventas')}<div class="tabbar">${t}<button class="btn sm tabact" data-act="cobro-comp">${typeof CLIP!=='undefined'?CLIP:''} Cargar comprobante de pago</button></div>
    <div id="ccstrip"></div>
    <div class="ccv"><div class="card ccside"><h2>Clientes</h2>
      <span class="srch">${SVG('<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>')}<input data-bind="f.ccv.q" value="${esc(f.q)}" placeholder="Buscar por nombre, teléfono o CUIT" aria-label="Buscar cliente"></span>
      <div class="seg" role="group" aria-label="Qué clientes ver">${[['saldo','Con deuda'],['mov','Con movimientos'],['todos','Todos']].map(([v,t])=>`<button class="${f.ver===v?'on':''}" data-act="ccv-ver" data-v="${v}">${t}</button>`).join('')}</div>
      <div id="res"></div></div><div id="ccdet"></div></div>`; }
  const bComp=`<button class="btn sm tabact" data-act="venta-comp">${typeof CLIP!=='undefined'?CLIP:''} Cargar venta con comprobante</button>`;
  const tb=`<div class="tabbar">${t}${bComp}</div>`;
  if(UI.ventasTab==='historial'){ const f=UI.f.hist; return `${encab('Ventas')}${tb}
    <div class="filters"><label class="field">Buscar<span class="srch">${SVG(LUPA_D)}<input data-bind="f.hist.q" value="${esc(f.q)}" placeholder="N°, cliente o medio de pago"></span></label><label class="field">Desde<input type="date" data-bind="f.hist.desde" value="${esc(f.desde)}"></label><label class="field">Hasta<input type="date" data-bind="f.hist.hasta" value="${esc(f.hasta)}"></label></div><div id="res"></div>`; }
  const f=UI.f.pos;
  return `${encab('Ventas')}${tb}
  <div class="pos"><div class="grid" style="gap:10px"><label class="field">Buscar producto<span class="srch"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M7 8v8M10 8v8M13 8v8M16 8v8"/></svg><input id="posq" data-bind="f.pos.q" data-key="pos-enter" value="${esc(f.q)}" placeholder="Buscá por nombre o código, o escaneá el código de barras" autocomplete="off"></span></label>
   <div class="chips"><button class="chip ${f.cat===''?'on':''}" data-act="pos-cat" data-c="">Todos</button>${POSCATS().map(c=>`<button class="chip ${f.cat===c?'on':''}" data-act="pos-cat" data-c="${esc(c)}">${esc(c)}</button>`).join('')}</div><div id="res"></div></div>
   <div class="card cart" id="cart"></div></div>`;
};
ACT['ccv-ver']=el=>{ UI.f.ccv.ver=el.dataset.v; document.querySelectorAll('.seg [data-act="ccv-ver"]').forEach(b=>b.classList.toggle('on',b===el)); FILL.ventas(); };
ACT['tab-ventas']=el=>{ UI.ventasTab=el.dataset.t; if(PAGS.hist) PAGS.hist.p=1; render(); };
ACT['pos-cat']=el=>{ UI.f.pos.cat=el.dataset.c; render(); };
function posLista(){ const f=UI.f.pos; const q=f.q.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
  return S.productos.filter(p=>p.activo&&(!f.cat||p.categoria===f.cat)&&(!q||p.nombre.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').includes(q)||p.codigo.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').includes(q)||(p.barras&&p.barras.includes(q))||(p.plu&&String(p.plu)===q))); }
/* Paginado reutilizable: cada lista muestra tantas filas como entran en el alto libre de la pantalla, para verla entera sin bajar con la barra lateral.
   Uso: const pg=pagLista('clave',arreglo,firmaDeFiltros,()=>volverADibujar(),'cliente','clientes'); mostrar pg.items y pg.nav; marcar la lista con data-pf="clave". */
const PAGS={};
function paginador(act,cur,tp,total,por,sing,plur,key){
  if(total<=por) return `<div class="pager"><span class="sm muted">${total} ${total===1?sing:plur}</span></div>`;
  const a=(cur-1)*por+1, b=Math.min(total,cur*por); const nums=[]; const cerca=n=>n===1||n===tp||Math.abs(n-cur)<=1;
  for(let n=1,ult=0;n<=tp;n++){ if(!cerca(n)) continue; if(ult&&n-ult>1) nums.push(n-ult===2?n-1:'…'); nums.push(n); ult=n; }
  const bt=(p,t,al,dis)=>`<button class="pg" type="button" data-act="${act}" data-k="${key}" data-p="${p}" ${dis?'disabled':''} aria-label="${al}">${t}</button>`;
  return `<nav class="pager" aria-label="Paginado">
    <span class="sm muted pgi">Mostrando ${a}–${b} de ${total} ${plur}</span>
    <div class="pgb">${bt(cur-1,'‹ <span class="pgt">Anterior</span>','Página anterior',cur<=1)}
      <span class="pgn">${nums.map(n=>n==='…'?'<span class="gap" aria-hidden="true">…</span>':`<button class="pg ${n===cur?'on':''}" type="button" data-act="${act}" data-k="${key}" data-p="${n}" ${n===cur?'aria-current="page"':''} aria-label="Página ${n}">${n}</button>`).join('')}</span>
      <span class="pgm sm muted">${cur} de ${tp}</span>
      ${bt(cur+1,'<span class="pgt">Siguiente</span> ›','Página siguiente',cur>=tp)}</div></nav>`; }
function pagLista(key,arr,sig,re,sing,plur){ const P=PAGS[key]||(PAGS[key]={n:12,p:1,sg:null,aj:0}); P.re=re; if(P.sg!==sig){ P.sg=sig; P.p=1; } // si cambia un filtro, vuelve a la primera página
  const kk=sig+'|'+innerWidth; if(P.kk!==kk){ P.kk=kk; P.h=0; P.cw=null; P.rh=null; P.hk=null; } P.tot=arr.length; // cambió el contenido o el ancho: se vuelven a medir alto y columnas
  const tp=Math.max(1,Math.ceil(arr.length/P.n)); P.p=Math.min(Math.max(1,P.p),tp); queueMicrotask(()=>pagFit(key));
  return {P,pf:`data-pf="${key}" style="min-height:${P.h||0}px"`,items:arr.slice((P.p-1)*P.n,P.p*P.n),nav:paginador('pag',P.p,tp,arr.length,P.n,sing||'resultado',plur||'resultados',key)}; }
// cuántas filas entran en lo que queda de pantalla (en el celular, 10). Se mide con la fila más alta de la lista entera, así no depende de la página que se ve.
const pagSel=k=>'[data-pf="'+k+'"]';
function pagFilas(el){ return el.classList.contains('provs')?[...el.children]:[...el.querySelectorAll('tbody tr, .fila')]; }
function pagFit(key){ const P=PAGS[key]; let el=document.querySelector(pagSel(key)); if(!P||!el||!P.re||P.ocup) return;
  if(P.rh==null){ pagBase(key); el=document.querySelector(pagSel(key)); if(!el) return; }
  let n=10;
  if(innerWidth>860){ const top=el.getBoundingClientRect().top+scrollY, th=el.querySelector('thead'), ex=+(el.dataset.pfx||0), libre=innerHeight-top-64-24-ex, rh=P.rh||56;
    if(el.classList.contains('provs')){ const cs=getComputedStyle(el), cols=Math.max(1,cs.gridTemplateColumns.split(' ').length); n=Math.max(cols,Math.floor(libre/(rh+(parseFloat(cs.rowGap)||0)))*cols); }
    else n=Math.max(3,Math.floor((libre-(th?th.offsetHeight:0))/rh)); }
  if(n===P.n||P.aj>=2){ P.aj=0; pagAplicar(key); return; } P.aj++; P.p=Math.floor(((P.p-1)*P.n)/n)+1; P.n=n; P.h=0; P.re(); }
// Medición base (una vez por contenido y ancho): se dibuja la lista entera sin pintarla para conocer el ancho de cada columna y la fila más alta.
function pagBase(key){ const P=PAGS[key]; P.ocup=true; const n0=P.n, p0=P.p; P.rh=0; P.cw=[];
  try{ P.n=1e9; P.p=1; P.re(); const e=document.querySelector(pagSel(key));
    if(e){ const t=e.querySelector('table'), w=t?[...t.querySelectorAll('thead th')].map(x=>x.getBoundingClientRect().width):[]; P.cw=(innerWidth>640&&w.reduce((a,b)=>a+b,0)>50)?w:[]; // en celular la tabla pasa a tarjetas: no se fijan columnas
      let m=0; pagFilas(e).forEach(f=>{ const h=f.offsetHeight; if(h>m) m=h; }); P.rh=m; } }
  finally{ P.n=n0; P.p=p0; P.re(); P.ocup=false; } }
/* Estabilidad entre páginas: (1) las columnas de las tablas quedan fijas con el ancho que necesita la lista entera, así el texto no se corre al cambiar de página;
   (2) la lista conserva el alto de su página más larga, así el paginado queda siempre en el mismo lugar aunque la última página tenga pocas filas. */
function pagAplicar(key){ const P=PAGS[key]; let el=document.querySelector(pagSel(key)); if(!P||!el||P.ocup) return;
  const hk=P.kk+'|'+P.n; if(P.hk!==hk){ P.hk=hk; const tp=Math.ceil((P.tot||0)/P.n), p0=P.p;
    if(tp>1&&tp<=60){ P.ocup=true; let hm=0; try{ for(let q=1;q<=tp;q++){ P.p=q; P.re(); const e=document.querySelector(pagSel(key)); if(e){ e.style.minHeight=''; hm=Math.max(hm,e.offsetHeight); } } } finally{ P.p=p0; P.re(); P.ocup=false; } P.h=Math.max(P.h||0,hm); el=document.querySelector(pagSel(key)); if(!el) return; } }
  const t=el.querySelector('table'); if(t&&innerWidth>640&&P.cw&&P.cw.length&&P.cw.length===t.querySelectorAll('thead th').length){ if(!t.querySelector('colgroup')){ const cg=document.createElement('colgroup'); P.cw.forEach(w=>{ const c=document.createElement('col'); c.style.width=w+'px'; cg.appendChild(c); }); t.insertBefore(cg,t.firstChild); } t.style.tableLayout='fixed'; t.style.minWidth=P.cw.reduce((a,b)=>a+b,0)+'px'; }
  el.style.minHeight=''; P.h=Math.max(P.h||0,el.offsetHeight); el.style.minHeight=P.h+'px'; }
ACT['pag']=el=>{ const k=el.dataset.k, P=PAGS[k]; if(!P) return; P.p=+el.dataset.p||1; if(P.re){ P.re(); pagAplicar(k); } };
addEventListener('resize',()=>{ clearTimeout(pagFit._t); pagFit._t=setTimeout(()=>Object.keys(PAGS).forEach(k=>{ if(document.querySelector('[data-pf="'+k+'"]')){ PAGS[k].aj=0; if(PAGS[k].re) PAGS[k].re(); } }),120); });
FILL.ventas=function(){ const r=$('#res'); if(!r) return;
  if(UI.ventasTab==='cc'){ r.innerHTML=ccVentasHtml(); return; }
  if(UI.ventasTab==='historial'){ const f=UI.f.hist; const q=f.q.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
    const todas=S.ventas.filter(v=>(!f.desde||v.fecha>=f.desde)&&(!f.hasta||v.fecha<=f.hasta)&&(!q||('#'+v.id).includes(q)||String(v.id)===q||cliNom(v.clienteId).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').includes(q)||v.medio.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').includes(q))).sort((a,b)=>b.id-a.id);
    const pg=pagLista('hist',todas,[f.q,f.desde,f.hasta].join('|'),()=>FILL.ventas(),'venta','ventas'), l=pg.items;
    r.innerHTML=l.length?`<div class="tw" ${pg.pf}><table><thead><tr><th>N°</th><th>Fecha</th><th>Cliente</th><th class="n">Ítems</th><th>Pago</th><th class="n">Total</th><th>Estado</th></tr></thead><tbody>${l.map(v=>`<tr class="click ${v.estado==='Anulada'?'off':''}" data-act="venta-ver" data-id="${v.id}"><td>#${v.id}</td><td>${fechaTxt(v.fecha)} ${v.hora||''}</td><td>${esc(cliNom(v.clienteId))}</td><td class="n">${v.sinDetalle?pill('mute','sin detalle'):v.items.length}</td><td>${esc(v.medio)}${v.comprobante||v.operacion?` <span title="Con comprobante" style="color:var(--muted)">${typeof CLIP!=='undefined'?CLIP:''}</span>`:''}</td><td class="n b">${money(v.total)}</td><td>${v.estado==='Anulada'?pill('bad','Anulada'):pill('good','Registrada')}</td></tr>`).join('')}</tbody></table></div>${pg.nav}`:vacioHtml('No hay ventas con esos filtros.'); return; }
  const l=posLista().slice(0,80).sort((a,b)=>(stockDe(a.id)<=0)-(stockDe(b.id)<=0)); // los agotados van al final
  r.innerHTML=l.length?`<div class="tiles">${l.map(p=>{ const s=stockDe(p.id); return s<=0
    ?`<button class="tile out" data-act="pos-add" data-id="${p.id}"><span class="bdg">Agotado</span><span class="nm">${esc(p.nombre)}</span><span class="pr">${money(p.precio)}${p.unidad==='kg'?'<small> / kg</small>':''}</span><span class="st">Sin stock</span></button>`
    :`<button class="tile" data-act="pos-add" data-id="${p.id}"><span class="nm">${esc(p.nombre)}</span><span class="pr">${money(p.precio)}${p.unidad==='kg'?'<small> / kg</small>':''}</span><span class="st ${s<=p.minimo?'lo':''}">${s<=p.minimo?'Quedan':'Stock:'} ${qtyTxt(p,s)}</span></button>`; }).join('')}</div>`:vacioHtml(S.productos.length?'No encontré productos con esa búsqueda.':'Todavía no cargaste productos.'); marcarTiles();
};
AFTER.ventas=function(){ FILL.ventas(); if(UI.ventasTab==='vender'){ renderCart(); const q=$('#posq'); if(q&&!UI.f.pos.q) q.focus(); } };
function limpiarPos(){ UI.f.pos.q=''; const i=$('#posq'); if(i){ i.value=''; FILL.ventas(); i.focus(); } }
ACT['pos-enter']=function(){ const l=posLista(); const q=UI.f.pos.q.trim(); if(!q) return;
  const exacto=l.find(p=>p.barras===q||p.codigo.toLowerCase()===q.toLowerCase());
  if(!exacto){ const e=leerEtiquetaBalanza(q); if(e){ limpiarPos(); agregarEtiqueta(e); return; } }
  if(!l.length){ toast(/^\d{6,}$/.test(q)?'El código '+q+' no está cargado en ningún producto. Buscalo por nombre y agregá el código en su ficha.':'No encontré «'+q+'».',true); const i=$('#posq'); if(i) i.select(); return; }
  ACT['pos-add']({dataset:{id:(exacto||l[0]).id}}); limpiarPos(); };
function agregarEtiqueta(e){ // etiqueta impresa por la balanza: el producto sale del PLU y la cantidad del peso o del importe
  if(!e.p){ toast('Etiqueta de balanza con PLU '+e.plu+': no hay ningún producto con ese PLU. Cargalo en la ficha del producto.',true); return; }
  const p=e.p; if(!e.ok) toast('Ojo: el código de la etiqueta no verifica (puede estar mal leído). Revisá la cantidad.',true);
  if(p.unidad!=='kg'){ addCart(p.id,1); if(e.importe!=null){ const it=UI.cart.items.find(i=>i.productoId===p.id); if(it&&it.cant===1){ it.precio=e.importe; renderCart(); } } if(e.ok) toast('Balanza: '+p.nombre); return; }
  if(!(e.kg>0)){ toast('No pude calcular el peso de «'+p.nombre+'»'+(e.valor==='precio'?': el producto no tiene precio por kg.':'.'),true); return; }
  const q0=(UI.cart.items.find(i=>i.productoId===p.id)||{cant:0}).cant; addCart(p.id,e.kg);
  if(e.ok&&(UI.cart.items.find(i=>i.productoId===p.id)||{cant:0}).cant>q0) toast('Balanza: '+p.nombre+' · '+qtyTxt(p,e.kg)+(e.importe!=null?' · '+money2(e.importe):'')); }
ACT['pos-add']=function(el){ const p=prod(+el.dataset.id); if(!p) return; if(stockDe(p.id)<=0){ toast('«'+p.nombre+'» no tiene stock.',true); return; }
  if(p.unidad==='kg') pedirPeso(p); else addCart(p.id,1); };
function addCart(pid,cant){ const p=prod(pid); const it=UI.cart.items.find(i=>i.productoId===pid); const nueva=r3((it?it.cant:0)+cant);
  if(nueva>stockDe(pid)+1e-9){ toast('Stock insuficiente de «'+p.nombre+'»: hay '+qtyTxt(p,stockDe(pid))+'.',true); return; }
  if(it) it.cant=nueva; else UI.cart.items.push({productoId:pid,cant:r3(cant),precio:p.precio}); renderCart(); }
function pedirPeso(p){ abrir('Peso de '+p.nombre,`<p class="sm muted mt0">Precio ${money(p.precio)} por kg. Stock: ${qtyTxt(p,stockDe(p.id))}.</p><div class="chips mb12">${[100,150,200,250,300,500,1000].map(g=>`<button class="chip" data-act="peso-ok" data-g="${g}" data-id="${p.id}">${g>=1000?'1 kg':g+' g'}</button>`).join('')}</div>
  <label class="field">Otro peso en gramos<input id="peso" inputmode="decimal" data-key="peso-enter" data-id="${p.id}" placeholder="Por ejemplo 350"></label>`,{foot:`<button class="btn" data-act="cerrar">Cancelar</button><button class="btn pri" data-act="peso-ok" data-id="${p.id}" data-g="">Agregar</button>`}); }
ACT['peso-enter']=el=>ACT['peso-ok']({dataset:{id:el.dataset.id,g:''}});
ACT['peso-ok']=function(el){ let g=el.dataset.g; if(g==='') { const v=num($('#peso').value); if(!v||v<=0){ toast('Ingresá el peso en gramos.',true); return; } g=v; } cerrar(); addCart(+el.dataset.id,r3(+g/1000)); };
const LUPA_D='<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>';
const SVG=d=>`<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const PAYI={'Efectivo':SVG('<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/>'),
  'Transferencia':SVG('<path d="M4 8h14l-3.5-3.5M20 16H6l3.5 3.5"/>'),
  'Débito':SVG('<rect x="2.5" y="5.5" width="19" height="13" rx="2"/><path d="M2.5 10h19M6.5 15h4"/>'),
  'Crédito':SVG('<rect x="5.5" y="8.5" width="16" height="11" rx="2"/><path d="M5.5 12.5h16M2.5 15.5V7a2 2 0 0 1 2-2h12"/>'),
  'Mercado Pago':SVG('<rect x="3.5" y="3.5" width="7" height="7" rx="1"/><rect x="13.5" y="3.5" width="7" height="7" rx="1"/><rect x="3.5" y="13.5" width="7" height="7" rx="1"/><path d="M14 14h2.5v2.5M20.5 14v.01M14 20.5h.01M17.5 20.5h3v-3"/>'),
  'Cuenta corriente':SVG('<path d="M5.5 3.5h10.5a2 2 0 0 1 2 2v15l-3-1.8-3 1.8-3-1.8-3 1.8V5.5a2 2 0 0 1 2-2z"/><path d="M8.5 8.5h6M8.5 12h6"/>')};
const CARTI=SVG('<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2.5 3.5h2.6l2.4 11.2a1.5 1.5 0 0 0 1.5 1.2h8.8a1.5 1.5 0 0 0 1.4-1.1L21 8H6.2"/>');
const TRASH=SVG('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>');
function lineaCart(it,i){ const p=prod(it.productoId); const kg=p.unidad==='kg';
  // el precio se muestra como texto y se vuelve editable al tocarlo
  const precio=UI.cart.editP===i?`<input class="cq" data-chg="cart-price" data-i="${i}" value="${fnum(it.precio)}" inputmode="decimal" aria-label="Precio unitario" autofocus>`
    :`<button class="pe" data-act="cart-pedit" data-i="${i}" title="Cambiar precio">${money(it.precio)}</button>`;
  const cant=kg?`<span class="kgq"><input data-chg="cart-qty" data-i="${i}" value="${fnum(it.cant)}" inputmode="decimal" aria-label="Cantidad en kg"><span>kg</span></span>`
    :`<span class="stp"><button data-act="cart-step" data-i="${i}" data-d="-1" aria-label="Restar uno">−</button><b>${it.cant}</b><button data-act="cart-step" data-i="${i}" data-d="1" aria-label="Sumar uno">+</button></span>`;
  return `<div class="line"><b class="lnm">${esc(p.nombre)}</b><b class="lst">${moneyA(it.cant*it.precio)}</b>
   <span class="lpr">${kg?qtyTxt(p,it.cant):it.cant} × ${precio}${kg?' / kg':''}</span><span class="lq">${cant}<button class="del" data-act="cart-del" data-i="${i}" aria-label="Quitar">${TRASH}</button></span></div>`; }
// marca en las tarjetas cuánto de cada producto hay en la venta actual
function marcarTiles(){ const m={}; UI.cart.items.forEach(i=>m[i.productoId]=i.cant);
  document.querySelectorAll('.tiles .tile').forEach(t=>{ const id=+t.dataset.id, c=m[id]; let q=t.querySelector('.qn');
    if(c){ const p=prod(id), txt=p.unidad==='kg'?qtyTxt(p,c):String(c); t.classList.add('inc'); t.title='Clic: agregar · Clic derecho: quitar';
      if(!q){ q=document.createElement('span'); q.className='qn'; t.appendChild(q); } if(q.textContent!==txt) q.textContent=txt; }
    else { t.classList.remove('inc'); t.removeAttribute('title'); if(q) q.remove(); } }); }
// clic derecho en una tarjeta: resta una unidad (los productos por peso se quitan enteros)
function quitarCart(pid){ const i=UI.cart.items.findIndex(x=>x.productoId===pid); if(i<0) return; const it=UI.cart.items[i];
  if(prod(pid).unidad==='kg'||it.cant<=1) UI.cart.items.splice(i,1); else it.cant=r3(it.cant-1); renderCart(); }
document.addEventListener('contextmenu',e=>{ const t=e.target.closest('.tiles .tile'); if(!t) return; e.preventDefault(); quitarCart(+t.dataset.id); });
// la venta en curso se guarda en esta pestaña: si se recarga la página no se pierde (cada pestaña tiene la suya)
const CART_KEY='gestia_carrito';
function guardarCarrito(){ try{ const C=UI.cart; sessionStorage.setItem(CART_KEY,JSON.stringify({items:C.items,clienteId:C.clienteId,medio:C.medio,recibido:C.recibido,descPct:C.descPct,fecha:C.fecha})); }catch(e){} }
function restaurarCarrito(){ try{ const o=JSON.parse(sessionStorage.getItem(CART_KEY)||'null'); if(!o||!Array.isArray(o.items)) return;
  Object.assign(UI.cart,o,{items:o.items.filter(i=>prod(i.productoId)&&i.cant>0)}); if(UI.cart.clienteId&&!IDX.cli[+UI.cart.clienteId]) UI.cart.clienteId=''; }catch(e){} }
function renderCart(){ guardarCarrito(); const c=$('#cart'); if(!c) return; const C=UI.cart; const t=totalesVenta(C.items,num(C.descPct)||0); const n=C.items.length;
  c.innerHTML=`<div class="chead"><h2>Venta <span class="vnum">#${(S.seq.V||0)+1}</span>${n?`<span class="cnt">${n}</span>`:''}</h2>${n?'<button class="btn sm ghost vac" data-act="cart-clear">Vaciar</button>':''}</div>
  ${n?`<div class="clist">${C.items.map(lineaCart).join('')}</div>`:`<div class="empty cvac">${CARTI}Sin productos</div>`}
  <div class="frm mt12"><label class="field">Cliente<select data-chg="cart-cli"><option value="">Consumidor final</option>${S.clientes.filter(x=>!x.archivado||String(x.id)===String(C.clienteId)).map(x=>`<option value="${x.id}" ${sel(C.clienteId,x.id)}>${esc(x.nombre)}</option>`).join('')}</select></label>
   <label class="field">Descuento %<input data-chg="cart-desc" value="${esc(C.descPct)}" inputmode="decimal" placeholder="0"></label></div>
  <div class="pay" role="group" aria-label="Medio de pago">${MEDIOS.map(m=>`<button class="btn ${C.medio===m?'on':''}" data-act="cart-medio" data-m="${m}">${PAYI[m]||''}<span>${m==='Cuenta corriente'?'Cta. cte.':m}</span></button>`).join('')}</div>
  ${C.comp?`<div class="cartcomp"><div class="cc1">${typeof CLIP!=='undefined'?CLIP:''}<b>${esc(C.comp.file?C.comp.file.name:'Comprobante')}</b><button class="btn sm ghost" data-act="cart-comp-del" aria-label="Quitar comprobante">✕</button></div>
    <div class="cc2"><span>${moneyA(C.comp.monto)}${C.comp.datos&&C.comp.datos.nombre?' · '+esc(C.comp.datos.nombre):''}</span>${Math.abs(C.comp.monto-t.total)<0.005?pill('good','Coincide con el total'):pill('warn','No coincide: la venta suma '+moneyA(t.total))}</div></div>`
    :n&&(C.medio==='Transferencia'||C.medio==='Mercado Pago')?`<button class="btn sm ghost" style="margin-top:2px" data-act="cart-comp">${typeof CLIP!=='undefined'?CLIP:''} Adjuntar comprobante de pago</button>`:''}
  ${C.medio==='Efectivo'&&n?`<label class="field" style="margin-top:4px">Recibido en efectivo<input data-live="cart-rec" value="${esc(C.recibido)}" inputmode="decimal" placeholder="Opcional, para calcular el vuelto"></label>`:''}
  ${t.desc>0?`<div class="sm muted" style="display:flex;justify-content:space-between;margin-top:8px"><span>Subtotal</span><span>${moneyA(t.sub)}</span></div><div class="sm muted" style="display:flex;justify-content:space-between"><span>Descuento</span><span>− ${moneyA(t.desc)}</span></div>`:''}
  <div class="cobro"><div class="total"><span>Total</span><span>${moneyA(t.total)}</span></div>
  <div id="vuelto">${C.medio==='Efectivo'&&String(C.recibido||'').trim()?vueltoHtml(num(C.recibido),t.total):''}</div>
  <button class="btn pri" style="width:100%;justify-content:center;margin-top:10px;padding:12px;font-size:16px" data-act="cobrar" ${n?'':'disabled'}>Cobrar ${n?moneyA(t.total):''}</button></div>`; marcarTiles();
  if(C.editP!=null){ const e=c.querySelector('.cq'); if(e){ e.focus(); e.select(); } } }
// muestra el vuelto, lo que falta o un aviso si el monto parece mal escrito
function vueltoHtml(rec,total){ if(rec==null||!(total>0)) return '';
  if(rec<total) return `<div class="vlt falta"><span>Falta</span><b>${moneyA(r2(total-rec))}</b></div>`;
  return `<div class="vlt"><span>Vuelto</span><b>${moneyA(r2(rec-total))}</b></div>${rec>=total*5&&rec-total>=10000?`<div class="vlt-av">Revisá el monto recibido: es ${fmt(rec/total,0)} veces el total.</div>`:''}`; }
// escribe el monto con puntos de miles mientras se tipea (ej. 1.000.000) sin mover el cursor
function miles(el){ const v=el.value, pos=el.selectionStart||v.length; const antes=v.slice(0,pos).replace(/[^\d,]/g,'').length;
  let [ent,dec]=v.replace(/[^\d,]/g,'').split(','); ent=(ent||'').replace(/^0+(?=\d)/,''); const f=ent.replace(/\B(?=(\d{3})+(?!\d))/g,'.')+(dec!==undefined?','+dec.slice(0,2):'');
  el.value=f; let n=0,i=0; while(i<f.length&&n<antes){ if(/[\d,]/.test(f[i])) n++; i++; } el.setSelectionRange(i,i); }
LIVE['cart-rec']=el=>{ miles(el); UI.cart.recibido=el.value; const t=totalesVenta(UI.cart.items,num(UI.cart.descPct)||0); const v=$('#vuelto'); if(v) v.innerHTML=el.value.trim()?vueltoHtml(num(el.value),t.total):''; };
CHG['cart-qty']=el=>{ const i=+el.dataset.i,it=UI.cart.items[i]; const p=prod(it.productoId); const v=numCant(p,el.value);
  if(v==null||v<=0){ UI.cart.items.splice(i,1); } else if(v>stockDe(p.id)+1e-9){ toast('Stock insuficiente: hay '+qtyTxt(p,stockDe(p.id))+'.',true); } else it.cant=p.unidad==='kg'?r3(v):Math.round(v); renderCart(); };
CHG['cart-price']=el=>{ const v=num(el.value); if(v==null||v<0){ toast('Precio inválido.',true); } else UI.cart.items[+el.dataset.i].precio=v; UI.cart.editP=null; renderCart(); };
ACT['cart-pedit']=el=>{ UI.cart.editP=+el.dataset.i; renderCart(); };
ACT['cart-step']=el=>{ const i=+el.dataset.i, it=UI.cart.items[i]; if(!it) return; if(+el.dataset.d>0) addCart(it.productoId,1); else quitarCart(it.productoId); };
document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&UI.cart&&UI.cart.editP!=null&&e.target.classList.contains('cq')){ UI.cart.editP=null; renderCart(); } });
CHG['cart-cli']=el=>{ UI.cart.clienteId=el.value; };
CHG['cart-desc']=el=>{ const v=num(el.value); if(el.value.trim()!==''&&(v==null||v<0||v>100)){ toast('El descuento tiene que estar entre 0 y 100.',true); UI.cart.descPct=''; } else UI.cart.descPct=el.value.trim(); renderCart(); };
ACT['cart-del']=el=>{ UI.cart.items.splice(+el.dataset.i,1); UI.cart.editP=null; renderCart(); };
ACT['cart-clear']=()=>{ const n=UI.cart.items.length; confirmar(`¿Vaciar la venta? Se ${n===1?'quita el producto cargado':'quitan los '+n+' productos cargados'}.`,()=>{ UI.cart.items=[]; UI.cart.recibido=''; UI.cart.descPct=''; UI.cart.comp=null; UI.cart.editP=null; renderCart(); },'Vaciar'); };
ACT['cart-medio']=el=>{ UI.cart.medio=el.dataset.m; renderCart(); };
ACT.cobrar=function(){ const C=UI.cart; if(!C.items.length) return;
  if(C.medio==='Cuenta corriente'&&!C.clienteId){ toast('Para vender en cuenta corriente elegí un cliente.',true); return; }
  const tt=totalesVenta(C.items,num(C.descPct)||0).total, rec=C.medio==='Efectivo'?num(C.recibido):null;
  if(rec!=null&&rec<tt-0.005){ toast('Recibiste '+moneyA(rec)+' y la venta es de '+moneyA(tt)+'. Corregí lo recibido o dejalo vacío.',true); const i=document.querySelector('[data-live="cart-rec"]'); if(i){ i.focus(); i.select(); } return; }
  if(C.comp){ const dup=dupDe(C.comp.operacion,C.comp.hash); if(dup.op||dup.hash){ toast('Ese comprobante ya se usó en '+dupTxt(dup.op||dup.hash)+'. Quitalo o subí otro.',true); return; } }
  const v=crearVenta({items:C.items.map(i=>({productoId:i.productoId,cant:i.cant,precio:i.precio})),clienteId:C.clienteId?+C.clienteId:null,medio:C.medio,descPct:num(C.descPct)||0,recibido:C.medio==='Efectivo'?num(C.recibido):null,fecha:C.fecha||undefined});
  const comp=C.comp; UI.cart={items:[],clienteId:'',medio:'Efectivo',recibido:'',descPct:''}; indexar(); const nav=$('#nav'); if(nav) nav.innerHTML=navHtml(); FILL.ventas(); renderCart();
  if(comp) adjuntarAVenta(v,comp).then(()=>{ verTicket(v,true); toast('Venta #'+v.id+' registrada con comprobante'); }); else verTicket(v,true); };
function ticketTxt(v){ const w=36; const L=[S.config.nombre.toUpperCase()+(S.config.sub?' · '+S.config.sub:''),'Venta #'+v.id+'   '+fechaTxt(v.fecha)+' '+(v.hora||''),'Cliente: '+cliNom(v.clienteId),'-'.repeat(w)];
  v.items.forEach(i=>{ const p=prod(i.productoId)||{unidad:i.unidad}; L.push(i.nombre); L.push('  '+qtyTxt(p,i.cant)+' x '+money2(i.precio)+(i.unidad==='kg'?'/kg':'')+'  = '+money2(i.cant*i.precio)); });
  L.push('-'.repeat(w)); if(v.desc>0){ L.push('Subtotal: '+money2(v.sub)); L.push('Descuento '+fmt(v.descPct,0)+'%: -'+money2(v.desc)); }
  L.push('TOTAL: '+money2(v.total)); if(v.operacion) L.push('Operación N° '+v.operacion); L.push('Pago: '+v.medio+(v.recibido&&v.medio==='Efectivo'?' (recibido '+money2(v.recibido)+(v.recibido>=v.total?', vuelto '+money2(r2(v.recibido-v.total)):'')+')':'')); if(v.estado==='Anulada') L.push('*** VENTA ANULADA ***'); L.push('','¡Gracias por su compra!'); return L.join('\n'); }
function verTicket(v,nuevo){ const cl=IDX.cli[v.clienteId]; const link=cl?wa(cl.telefono,ticketTxt(v)):'';
  abrir((nuevo?'Venta registrada · ':'Venta ')+'#'+v.id,`<pre class="ticket">${esc(ticketTxt(v))}</pre>`,{foot:`${!nuevo&&v.estado!=='Anulada'?`<button class="btn bad" data-act="venta-anular" data-id="${v.id}">Anular venta</button><button class="btn" data-act="venta-medio" data-id="${v.id}">Cambiar medio de pago</button>`:''}${link?`<a class="btn" href="${link}" target="_blank" rel="noopener">Enviar por WhatsApp</a>`:''}${v.comprobante?`<button class="btn" data-act="adj-ver" data-id="${esc(v.comprobante.id)}">Ver comprobante</button>`:''}<button class="btn" id="prt">Imprimir</button><button class="btn" id="cpt">Copiar ticket</button><button class="btn pri" data-act="cerrar">${nuevo?'Nueva venta':'Cerrar'}</button>`}); $('#cpt').onclick=()=>copiar(ticketTxt(v),'Ticket copiado'); $('#prt').onclick=()=>imprimirTicket(v); }
function imprimirTicket(v){ try{ const f=document.createElement('iframe'); f.style.cssText='position:fixed;right:0;bottom:0;width:0;height:0;border:0'; document.body.appendChild(f); const d=f.contentWindow.document; d.open(); d.write('<html><head><style>@page{margin:4mm}body{font:12px/1.35 ui-monospace,Consolas,monospace;width:72mm;margin:0}pre{white-space:pre-wrap;margin:0}</style></head><body><pre>'+esc(ticketTxt(v))+'</pre></body></html>'); d.close(); setTimeout(()=>{ try{ f.contentWindow.focus(); f.contentWindow.print(); }catch(e){ toast('Este navegador no permite imprimir desde acá. Copiá el ticket.',true); } setTimeout(()=>f.remove(),1500); },150); }catch(e){ toast('No se pudo imprimir. Copiá el ticket.',true); } }
// corregir el medio de pago de una venta ya cobrada (queda registrado el cambio)
ACT['venta-medio']=el=>{ const v=S.ventas.find(x=>x.id===+el.dataset.id); if(!v||v.estado==='Anulada') return;
  const cerrada=S.cajas.some(k=>k.fecha===v.fecha), cli=v.clienteId?cliNom(v.clienteId):'';
  const av=[v.medio==='Cuenta corriente'?`Hoy está en la cuenta corriente de <b>${esc(cli)}</b>: si la cambiás, deja de sumar ${money2(v.total)} a su deuda.`:'',
    cerrada?`La caja del ${fechaTxt(v.fecha)} ya está cerrada: si el cambio toca el efectivo, después revisá el cierre.`:''].filter(Boolean);
  formModal('Cambiar medio de pago · Venta #'+v.id,[{n:'medio',l:'Medio de pago',t:'select',o:MEDIOS,full:true},{n:'cliente',l:'Cliente (obligatorio para cuenta corriente)',t:'select',o:[{v:'',t:'Consumidor final'}].concat(S.clientes.filter(c=>!c.archivado||c.id===v.clienteId).map(c=>({v:c.id,t:c.nombre}))),full:true}],{medio:v.medio,cliente:v.clienteId||''},d=>{
    if(d.medio==='Cuenta corriente'&&!d.cliente) throw new Error('Para pasarla a cuenta corriente elegí el cliente.');
    if(d.medio===v.medio&&String(d.cliente||'')===String(v.clienteId||'')){ cerrar(); return; }
    v.cambiosMedio=(v.cambiosMedio||[]).concat({fecha:hoy(),hora:hoyHora(),de:v.medio,a:d.medio,clienteAntes:v.clienteId||null});
    v.medio=d.medio; v.clienteId=d.cliente?+d.cliente:null; if(d.medio!=='Efectivo') v.recibido=null;
    guardar(); cerrar(); refrescar(); verTicket(v,false); toast('Venta #'+v.id+': ahora figura como '+d.medio); },
    {extra:`<p class="sm muted" style="margin:10px 0 0">El total, los productos y el stock no cambian.</p>${av.length?`<div class="al warn mt12"><div class="grow">${av.join('<br>')}</div></div>`:''}`,okText:'Cambiar'}); };
ACT['venta-ver']=el=>{ const v=S.ventas.find(x=>x.id===+el.dataset.id); if(v) verTicket(v,false); };
ACT['venta-anular']=el=>{ const id=+el.dataset.id; confirmar('¿Anular la venta #'+id+'? Se devuelve el stock y deja de contar en los totales y en la caja.',()=>{ anularVenta(id); toast('Venta anulada'); refrescar(); },'Anular venta'); };

/* ================= CAJA ================= */
// importes del arqueo: solo enteros, sin coma. Se muestran con puntos de miles (1.500) y se leen con entInt().
const fInt=v=>{ const n=Math.round(+v||0); return n?String(n).replace(/\B(?=(\d{3})+(?!\d))/g,'.'):(v===0||v==='0'?'0':''); };
const entInt=s=>{ const t=String(s==null?'':s).replace(/\D/g,''); return t?parseInt(t,10):null; };
document.addEventListener('input',e=>{ const el=e.target; if(!el.dataset||!el.dataset.int) return;
  let v=el.value; const tieneComa=v.includes(',')||/^\d+\.\d{1,2}$/.test(v); if(tieneComa){ v=v.split(',')[0]; if(/^\d+\.\d{1,2}$/.test(v)) v=v.split('.')[0]; toast('Sin coma: escribí solo números enteros.',true); }
  const pos=el.selectionStart==null?v.length:el.selectionStart; const antes=el.value.slice(0,pos).replace(/\D/g,'').length;
  const d=v.replace(/\D/g,'').replace(/^0+(?=\d)/,''); const f=d.replace(/\B(?=(\d{3})+(?!\d))/g,'.'); el.value=f;
  let c=0,i=0; for(;i<f.length&&c<antes;i++) if(/\d/.test(f[i])) c++; try{ el.setSelectionRange(i,i); }catch(_){}
},true);
document.addEventListener('keydown',e=>{ if(e.target.dataset&&e.target.dataset.int&&(e.key===',')){ e.preventDefault(); toast('Sin coma: escribí solo números enteros.',true); } });
VIEWS.caja=function(){
  const f=UI.caja.fecha||(UI.caja.fecha=hoy()); const r=resumenCaja(f); const efectivoTotal=r.por['Efectivo'];
  const cj=r.cierre; const hist=S.cajas.slice().sort((a,b)=>a.fecha<b.fecha?1:-1).slice(0,8);
  return `${encab('Caja','',`<label class="ccper">Día <input type="date" id="cjf" value="${f}" data-chg="caja-fecha"></label>`)}
  <section class="hoy cajon" aria-label="Efectivo en el cajón"><div class="hoy-n"><span class="k">Debería haber en el cajón</span><div class="big">${money(r.esperado)}</div><div class="d">${cj?`Cerrada · efectivo final <b>${money(cj.contado)}</b> · diferencia <b>${money(cj.dif)}</b>`:'Caja abierta, todavía sin cerrar'}</div></div>
   <div class="hoy-g"><span class="k">Ventas del día · ${money(r.totalVentas)} en ${r.vs.length} venta${r.vs.length===1?'':'s'}</span><div class="medios">${MEDIOS.filter(m=>r.por[m]>0).map(m=>`<div class="hb"><span>${m}</span><div class="tr"><div class="fl" style="width:${r.por[m]/Math.max(1,r.totalVentas)*100}%"></div></div><b>${money(r.por[m])}</b></div>`).join('')||'<p class="d">Todavía no hay ventas este día.</p>'}</div></div></section>
  <div class="grid g21"><div class="card planilla"><div class="chd"><h2>Planilla de efectivo</h2><div class="bar"><button class="btn sm" data-act="caja-mov" data-t="Retiro">Registrar retiro</button><button class="btn sm" data-act="caja-mov" data-t="Ingreso">Registrar ingreso</button></div></div><div class="tw"><table><thead><tr><th>Concepto</th><th class="n">Importe</th></tr></thead><tbody>
    <tr><td>Apertura${r.sinCerrar.length?`<div class="sm muted">Incluye ${r.sinCerrar.length===1?'el '+fechaTxt(r.sinCerrar[0])+', que quedó sin cerrar':r.sinCerrar.length+' días que quedaron sin cerrar'}</div>`:''}</td><td class="n">${money(r.apertura)}</td></tr><tr><td>Ventas en efectivo</td><td class="n">${money(efectivoTotal)}</td></tr><tr><td>Cobros de cuenta corriente en efectivo</td><td class="n">${money(r.cobEf)}</td></tr>
    <tr><td>Ingresos manuales</td><td class="n">${money(r.ing)}</td></tr><tr class="sale"><td>Retiros</td><td class="n">− ${money(r.ret)}</td></tr><tr class="sale"><td>Gastos pagados en efectivo</td><td class="n">− ${money(r.gEf)}</td></tr><tr class="sale"><td>Compras pagadas en efectivo</td><td class="n">− ${money(r.cEf)}</td></tr>
    <tr class="tot"><td>Efectivo esperado</td><td class="n">${money(r.esperado)}</td></tr></tbody></table></div>
    ${r.movs.length?`<div class="cmovs">${r.movs.map(m=>`<div><span>${m.tipo}: <b>${money(m.monto)}</b>${m.motivo?' · '+esc(m.motivo):''}</span><button class="btn sm ghost" data-act="caja-mov-del" data-id="${m.id}" title="Borrar" aria-label="Borrar ${m.tipo.toLowerCase()} de ${money(m.monto)}">✕</button></div>`).join('')}</div>`:''}</div>
  <div class="card arqueo"><h2>${cj?'Cierre guardado':'Arqueo y cierre'}</h2><p class="sm muted mt0">Solo números enteros, sin coma. La diferencia aparece al instante.</p><div class="frm"><label class="field">Efectivo con el que se abrió<input id="cj_ap" value="${fInt(r.apertura)}" inputmode="numeric" data-int="1" data-live="caja-dif" autocomplete="off"></label>
   <label class="field">Efectivo final de la caja<input id="cj_con" value="${cj?fInt(cj.contado):''}" inputmode="numeric" data-int="1" placeholder="Total en pesos" data-live="caja-dif" autocomplete="off"></label>
   <label class="field full">Notas<input id="cj_nota" value="${esc(cj?cj.notas:'')}" placeholder="Opcional"></label></div>
   <div class="sm mt8" id="cj_dif"></div><div class="bar mt12"><button class="btn pri" data-act="caja-cerrar">${cj?'Actualizar cierre':'Cerrar caja'}</button></div><p class="sm muted">La cuenta corriente es plata que todavía no entró. No suma al efectivo.</p></div></div>
  ${hist.length?`<div class="card cierres"><div class="chd"><h2>Últimos cierres</h2></div><div class="tw"><table><thead><tr><th>Día</th><th class="n">Apertura</th><th class="n">Esperado</th><th class="n">Efectivo final</th><th class="n">Diferencia</th><th>Notas</th></tr></thead><tbody>${hist.map(c=>`<tr><td>${fechaTxt(c.fecha)}</td><td class="n">${money(c.apertura)}</td><td class="n">${money(c.esperado)}</td><td class="n">${money(c.contado)}</td><td class="n ${c.dif<0?'dn':c.dif>0?'up':''} b">${money(c.dif)}</td><td>${esc(c.notas||'')}</td></tr>`).join('')}</tbody></table></div></div>`:''}`;
};
CHG['caja-fecha']=el=>{ if(el.value){ UI.caja.fecha=el.value; render(); } };
LIVE['caja-dif']=el=>{ const f=UI.caja.fecha; const r=resumenCaja(f); const ap=entInt($('#cj_ap').value)||0; const esp=Math.round(r.esperado-r.apertura+ap); const c=entInt($('#cj_con').value); const d=$('#cj_dif'); if(!d) return;
  d.innerHTML=c==null?'':(c===esp?'<span class="up b">La caja cierra justa.</span>':`Diferencia: <b class="${c<esp?'dn':'up'}">${money(c-esp)}</b> ${c<esp?'(falta plata)':'(sobra plata)'}`); };
ACT['caja-cerrar']=function(){ const f=UI.caja.fecha; const r=resumenCaja(f); if(/[,]/.test($('#cj_ap').value+$('#cj_con').value)){ toast('Sin coma: escribí solo números enteros.',true); return; }
  const ap=entInt($('#cj_ap').value); const con=entInt($('#cj_con').value);
  if(ap==null||con==null){ toast('Completá la apertura y el efectivo final de la caja.',true); return; }
  const esp=Math.round(r.esperado-r.apertura+ap); const reg={fecha:f,apertura:ap,esperado:esp,contado:con,dif:con-esp,notas:$('#cj_nota').value.trim()};
  const i=S.cajas.findIndex(c=>c.fecha===f); if(i>=0) S.cajas[i]=reg; else S.cajas.push(reg); guardar(); toast('Caja cerrada'); render(); };
ACT['caja-mov']=function(el){ const t=el.dataset.t; formModal(t==='Retiro'?'Registrar retiro':'Registrar ingreso',[{n:'monto',l:'Monto ($)',t:'num',req:true,min:0.01},{n:'motivo',l:'Motivo',t:'text',full:true,ph:t==='Retiro'?'Ej: retiro del dueño, pago a proveedor':'Ej: cambio inicial'}],{},d=>{ S.cajaMov.push({id:sig('W'),fecha:UI.caja.fecha,tipo:t,monto:d.monto,motivo:d.motivo}); guardar(); cerrar(); render(); }); };
ACT['caja-mov-del']=el=>{ const m=S.cajaMov.find(x=>x.id===+el.dataset.id); if(!m) return; const cerrada=S.cajas.some(k=>k.fecha===m.fecha);
  confirmar(`¿Borrar el ${m.tipo.toLowerCase()} de <b>${money2(m.monto)}</b>${m.motivo?' ('+esc(m.motivo)+')':''}?${cerrada?'<br><br>La caja de ese día ya está cerrada: después revisá el cierre.':''}`,()=>{ S.cajaMov=S.cajaMov.filter(x=>x.id!==m.id); guardar(); render(); toast((m.tipo==='Retiro'?'Retiro':'Ingreso')+' borrado'); },'Borrar'); };
AFTER.caja=function(){ const c=$('#cj_con'); if(c&&c.value) LIVE['caja-dif'](c); };

/* Calendario propio para los campos de fecha: reemplaza el del navegador para que siga la estética de la app */
const CAL={el:null,box:null,y:0,m:0};
const CAL_MESES=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const calIso=(y,m,d)=>y+'-'+String(m+1).padStart(2,'0')+'-'+String(d).padStart(2,'0');
function calAbrir(el){ calCerrar(); CAL.el=el; const v=el.value||hoy(); CAL.y=+v.slice(0,4); CAL.m=+v.slice(5,7)-1;
  const b=document.createElement('div'); b.className='cal'; b.setAttribute('role','dialog'); b.setAttribute('aria-label','Elegir fecha'); document.body.appendChild(b); CAL.box=b; calPintar(); calUbicar(); }
function calUbicar(){ const r=CAL.el.getBoundingClientRect(), b=CAL.box, w=b.offsetWidth, h=b.offsetHeight;
  const vw=document.documentElement.clientWidth, vh=document.documentElement.clientHeight; // sin la barra de scroll: con innerWidth el calendario se pasaba y aparecía la barra horizontal
  let top=r.bottom+6, left=Math.min(r.left, vw-w-8); if(top+h>vh-8&&r.top-h-6>8) top=r.top-h-6;
  b.style.top=(top+scrollY)+'px'; b.style.left=Math.max(8,left)+scrollX+'px'; }
function calPintar(){ const {y,m}=CAL, sel=CAL.el.value, h=hoy(); const ini=(new Date(y,m,1).getDay()+6)%7, dias=new Date(y,m+1,0).getDate();
  let cs=''; for(let i=0;i<ini;i++) cs+='<span></span>';
  for(let d=1;d<=dias;d++){ const f=calIso(y,m,d); cs+=`<button type="button" data-cal-d="${f}" class="${f===sel?'sel':''} ${f===h?'es-hoy':''}">${d}</button>`; }
  CAL.box.innerHTML=`<div class="calh"><button type="button" data-cal-m="-1" aria-label="Mes anterior">‹</button><b>${CAL_MESES[m]} ${y}</b><button type="button" data-cal-m="1" aria-label="Mes siguiente">›</button></div>
   <div class="calw">${['Lu','Ma','Mi','Ju','Vi','Sá','Do'].map(x=>`<span>${x}</span>`).join('')}</div><div class="cald">${cs}</div>
   <div class="calf"><button type="button" data-cal-x="">Borrar</button><button type="button" data-cal-x="hoy">Hoy</button></div>`; }
function calPoner(v){ const el=CAL.el; calCerrar(); el.value=v; el.dispatchEvent(new Event('input',{bubbles:true})); el.dispatchEvent(new Event('change',{bubbles:true})); }
function calCerrar(){ if(CAL.box) CAL.box.remove(); CAL.box=null; CAL.el=null; }
document.addEventListener('click',e=>{ const t=e.target;
  if(CAL.box&&CAL.box.contains(t)){ e.preventDefault(); const b=t.closest('button'); if(!b) return;
    if(b.dataset.calM){ CAL.m+= +b.dataset.calM; if(CAL.m<0){CAL.m=11;CAL.y--;} if(CAL.m>11){CAL.m=0;CAL.y++;} calPintar(); }
    else if(b.dataset.calD) calPoner(b.dataset.calD); else if(b.dataset.calX!==undefined) calPoner(b.dataset.calX==='hoy'?hoy():''); return; }
  if(t.matches&&t.matches('input[type="date"]')){ e.preventDefault(); if(CAL.el===t) calCerrar(); else calAbrir(t); return; }
  calCerrar(); },true);
document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&CAL.box){ const el=CAL.el; calCerrar(); el&&el.focus(); } });
addEventListener('resize',calCerrar); document.addEventListener('scroll',e=>{ if(CAL.box&&!CAL.box.contains(e.target)) calUbicar(); },true);

/* Desplegables propios: la lista de opciones de los <select> sigue la estética de la app.
   El teclado sigue funcionando igual y en celular queda la lista del sistema, que es más cómoda. */
const SEL={el:null,box:null};
function selAbrir(el){ selCerrar(); SEL.el=el; const b=document.createElement('div'); b.className='selm'; b.setAttribute('role','listbox');
  b.innerHTML=[...el.options].map((o,i)=>`<button type="button" role="option" data-sel-i="${i}" class="${o.selected?'on':''}" ${o.disabled?'disabled':''}>${esc(o.text)}</button>`).join('');
  document.body.appendChild(b); SEL.box=b; const r=el.getBoundingClientRect(); b.style.minWidth=r.width+'px';
  const h=b.offsetHeight, w=b.offsetWidth; const vw=document.documentElement.clientWidth, vh=document.documentElement.clientHeight; let top=r.bottom+4; if(top+h>vh-8&&r.top-h-4>8) top=r.top-h-4;
  b.style.top=(top+scrollY)+'px'; b.style.left=Math.max(8,Math.min(r.left,vw-w-8))+scrollX+'px';
  const on=b.querySelector('.on'); if(on) on.scrollIntoView({block:'nearest'}); }
function selCerrar(){ if(SEL.box) SEL.box.remove(); SEL.box=null; SEL.el=null; }
document.addEventListener('mousedown',e=>{ const t=e.target;
  if(SEL.box&&SEL.box.contains(t)){ e.preventDefault(); return; }
  if(t.tagName==='SELECT'&&!t.multiple&&!t.disabled&&e.button===0&&matchMedia('(pointer:fine)').matches){ e.preventDefault(); t.focus(); if(SEL.el===t) selCerrar(); else selAbrir(t); return; }
  selCerrar(); },true);
document.addEventListener('click',e=>{ const b=SEL.box&&e.target.closest('[data-sel-i]'); if(!b) return; const el=SEL.el; selCerrar();
  if(el.selectedIndex!==+b.dataset.selI){ el.selectedIndex=+b.dataset.selI; el.dispatchEvent(new Event('input',{bubbles:true})); el.dispatchEvent(new Event('change',{bubbles:true})); } el.focus(); },true);
document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&SEL.box){ const el=SEL.el; selCerrar(); el&&el.focus(); } else if(SEL.box&&e.target===SEL.el) selCerrar(); });
addEventListener('resize',selCerrar); document.addEventListener('scroll',e=>{ if(SEL.box&&!SEL.box.contains(e.target)) selCerrar(); },true);

/* ---------- buscador rápido (Ctrl+K), atajos y saltar al contenido ---------- */
const sinTilde=s=>String(s).normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
function itemsRapidos(){ const L=[];
  NAV.forEach(([k,t])=>{ if(k!=='#') L.push({t,s:'Sección',go:()=>ir(k)}); });
  L.push({t:'Nueva venta',s:'Acción',go:()=>ir('ventas',{tab:'vender'})},{t:'Nuevo producto',s:'Acción',go:()=>ACT['prod-nuevo']()},{t:'Nuevo cliente',s:'Acción',go:()=>ACT['cli-nuevo']()},
    {t:'Nuevo proveedor',s:'Acción',go:()=>ACT['prov-nuevo']()},{t:'Nuevo gasto',s:'Acción',go:()=>ACT['gasto-nuevo']()});
  S.productos.filter(p=>p.activo).forEach(p=>L.push({t:p.nombre,s:'Producto · '+p.codigo,go:()=>ACT['prod-edit']({dataset:{id:p.id}})}));
  S.clientes.filter(c=>!c.archivado).forEach(c=>L.push({t:c.nombre,s:'Cliente',go:()=>ACT['cli-ver']({dataset:{id:c.id}})}));
  S.proveedores.forEach(v=>L.push({t:v.nombre,s:'Proveedor',go:()=>ACT['prov-ver']({dataset:{id:v.id}})}));
  return L; }
function abrirRapido(){ const L=itemsRapidos(); let sel=0, res=[];
  abrir('Ir a…',`<input id="qk" placeholder="Sección, producto, cliente o proveedor" autocomplete="off" role="combobox" aria-expanded="true" aria-controls="qkl" aria-autocomplete="list" aria-label="Buscar"><div id="qkl" class="qkl" role="listbox"></div><p class="sm muted mt8 mb8"><kbd>↑</kbd> <kbd>↓</kbd> moverse · <kbd>Enter</kbd> abrir · <kbd>Esc</kbd> cerrar · <kbd>N</kbd> nueva venta · <kbd>/</kbd> buscar en la pantalla</p>`);
  const inp=$('#qk'), box=$('#qkl');
  const pinta=()=>{ const q=sinTilde(inp.value.trim()); res=(q?L.filter(x=>sinTilde(x.t+' '+x.s).includes(q)):L.filter(x=>x.s==='Acción'||x.s==='Sección')).slice(0,8); sel=Math.min(sel,Math.max(0,res.length-1));
    box.innerHTML=res.length?res.map((x,i)=>`<button type="button" role="option" id="qk${i}" data-qk="${i}" aria-selected="${i===sel}" class="${i===sel?'on':''}"><b>${esc(x.t)}</b><span>${esc(x.s)}</span></button>`).join(''):'<div class="empty">No encontré nada con ese nombre.</div>';
    if(res.length) inp.setAttribute('aria-activedescendant','qk'+sel); else inp.removeAttribute('aria-activedescendant'); };
  const va=i=>{ const x=res[i]; if(!x) return; cerrar(); x.go(); };
  inp.addEventListener('input',()=>{ sel=0; pinta(); });
  inp.addEventListener('keydown',e=>{ if((e.key==='ArrowDown'||e.key==='ArrowUp')&&res.length){ e.preventDefault(); sel=(sel+(e.key==='ArrowDown'?1:-1)+res.length)%res.length; pinta(); $('#qk'+sel).scrollIntoView({block:'nearest'}); } else if(e.key==='Enter'){ e.preventDefault(); va(sel); } });
  box.addEventListener('click',e=>{ const b=e.target.closest('[data-qk]'); if(b) va(+b.dataset.qk); });
  pinta(); }
ACT.rapido=()=>abrirRapido();
ACT.saltar=()=>{ const m=$('#view'); m.tabIndex=-1; m.focus(); };
document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&!e.altKey&&e.key.toLowerCase()==='k'){ e.preventDefault(); abrirRapido(); return; }
  // shortcut: atajos de una tecla sólo fuera de campos de texto; si un lector de códigos escribe fuera de un campo, «n» o «/» dispararían el atajo
  if(e.ctrlKey||e.metaKey||e.altKey||$('#ov')||(e.target.closest&&e.target.closest('input,textarea,select,[contenteditable]'))) return;
  if(e.key==='/'){ const b=document.querySelector('#view .srch input'); if(b){ e.preventDefault(); b.focus(); } }
  else if(e.key==='n'||e.key==='N'){ e.preventDefault(); ir('ventas',{tab:'vender'}); } });

/* ---------- tema: claro (predeterminado), oscuro o automático (según el sistema); se guarda por dispositivo, fuera de los datos del negocio. index.html lo aplica antes de pintar ---------- */
const TEMAS={claro:'light',oscuro:'dark'};
function temaActual(){ const t=document.documentElement.dataset.theme; return t==='light'?'claro':t==='dark'?'oscuro':'auto'; }
ACT.tema=el=>{ const v=el.dataset.v, t=TEMAS[v];
  if(t) document.documentElement.dataset.theme=t; else delete document.documentElement.dataset.theme;
  try{ localStorage.setItem('gestia-tema',t||'auto'); }catch(e){}
  document.querySelectorAll('[data-act="tema"]').forEach(b=>{ const on=b.dataset.v===v; b.classList.toggle('on',on); b.setAttribute('aria-pressed',on); }); };
