/* Costos y precios: arma el costo real de cada producto (lista del proveedor + IVA + encomienda + gastos varios),
   lo compara con los precios de la competencia y sugiere un precio competitivo con el margen que elija el dueño. */
'use strict';
const CST_VIEJO=30;  // días: pasado este plazo los precios de la competencia se consideran viejos
const CST_TOL=3;     // % de diferencia contra el mercado que todavía se considera «en línea»
const CST_MODOS=[{v:'comp',t:'Competitivo, sin bajar de mi margen'},{v:'margen',t:'Exacto por mi margen'},{v:'mercado',t:'Igualar al mercado'}];
const CST_REFS=[{v:'min',t:'El más barato'},{v:'prom',t:'El promedio'}];
UI.f.cst={q:'',cat:'',prov:'',ver:''};
let CST_ID=null;

/* ---------- reglas de cálculo ---------- */
function cfgCosteo(){ const c=Object.assign({ivaRec:false,fletePct:0,otrosPct:0,margen:30,modo:'comp',ref:'min',dif:0,redondeo:'10'},S.config.costeo||{});
  if(c.ivaPct==null||c.ivaPct==='') c.ivaPct=S.config.iva!=null?+S.config.iva:21; return c; }

// Costo real = lista del proveedor (sin IVA) + IVA (si no es recuperable) + encomienda + otros gastos.
// Precio por margen = costo / (1 - margen), igual que «Fijar margen objetivo» de Actualizar precios.
function costeoDe(p){ const g=cfgCosteo(), c=p.cst||{}, red=num(g.redondeo)||0;
  const rd=x=>red>0?Math.round(x/red)*red:r2(x), up=x=>red>0?Math.ceil(x/red-1e-9)*red:r2(x);
  const cat=precioReferencia(p.id);
  const base=c.base>0?c.base:(cat>0?cat:(p.costo||0));
  const origen=c.base>0?'manual':(cat>0?'proveedor':(p.costo>0?'costo':'ninguno'));
  const ivaPct=(c.ivaPct!=null&&c.ivaPct!=='')?+c.ivaPct:g.ivaPct;
  const iva=r2(base*ivaPct/100), flete=r2(base*(g.fletePct||0)/100+(c.flete||0)), otros=r2(base*(g.otrosPct||0)/100+(c.otros||0));
  const costo=r2(base+(g.ivaRec?0:iva)+flete+otros);
  const mProp=c.margen>0?+c.margen:0, margen=mProp||g.margen;
  const comp=(c.comp||[]).filter(x=>x.precio>0), ps=comp.map(x=>x.precio);
  const ref=ps.length?(g.ref==='prom'?r2(ps.reduce((a,b)=>a+b,0)/ps.length):Math.min(...ps)):0;
  const mercado=ref>0?rd(ref*(1+(g.dif||0)/100)):0;
  const porMargen=costo>0&&margen<100?up(costo/(1-margen/100)):0;
  let sug; if(g.modo==='margen') sug=porMargen; else if(g.modo==='mercado') sug=mercado||porMargen; else sug=(mercado&&porMargen)?Math.max(mercado,porMargen):(porMargen||mercado);
  const mg=pr=>pr>0&&costo>0?(pr-costo)/pr*100:null;
  return {g,base,origen,ivaPct,iva,flete,otros,costo,margen,propio:mProp>0,comp,ref,mercado,porMargen,sug,
    piso:!!(mercado&&porMargen&&porMargen>mercado&&sug===porMargen),margenSug:mg(sug),margenMercado:mg(mercado),margenActual:mg(p.precio),ganUnit:sug>0&&costo>0?r2(sug-costo):null}; }
// cómo está el precio ACTUAL contra el mercado
function estadoCst(p,x){ if(!(x.costo>0)&&!(x.ref>0)) return 'sincosto'; if(!(x.ref>0)) return 'sinmercado'; if(!(p.precio>0)) return 'sinprecio';
  const d=(p.precio/x.ref-1)*100; return d>CST_TOL?'caro':d<-CST_TOL?'barato':'linea'; }
function aplicarCst(p,x,conCosto){
  if(conCosto&&x.costo>0&&Math.abs(p.costo-x.costo)>=0.005){ S.historial.push({id:sig('H'),fecha:hoy(),productoId:p.id,proveedorId:0,precio:x.costo,origen:'Costos y precios'}); p.costo=x.costo; }
  p.precio=x.sug; }

/* ---------- pantalla ---------- */
VIEWS.costeo=function(){ const f=UI.f.cst, g=cfgCosteo();
  const sub=esc((CST_MODOS.find(m=>m.v===g.modo)||{}).t)+' · referencia: '+esc((CST_REFS.find(m=>m.v===g.ref)||{}).t.toLowerCase())+' · IVA '+fmt(g.ivaPct,1)+'% '+(g.ivaRec?'recuperable':'suma al costo');
  return `${encab('Costos y precios',sub,`<button class="btn pri" data-act="cst-aplicar-todos">Aplicar precios sugeridos</button><button class="btn" data-act="cst-ajustes">Ajustes de costeo</button>`)}
  <div class="filters"><label class="field">Buscar<span class="srch">${SVG(LUPA_D)}<input data-bind="f.cst.q" value="${esc(f.q)}" placeholder="Nombre, código o categoría"></span></label>
   <label class="field">Categoría<select data-bind="f.cst.cat"><option value="">Todas</option>${opts(cats(),f.cat)}</select></label>
   <label class="field">Proveedor<select data-bind="f.cst.prov">${opts(selProveedores('Todos'),f.prov)}</select></label></div><div id="res"></div>`; };
AFTER.costeo=()=>FILL.costeo();

function listaCst(){ return S.productos.filter(p=>p.activo).map(p=>{ const x=costeoDe(p); return {p,x,e:estadoCst(p,x),cambia:x.sug>0&&Math.abs(x.sug-p.precio)>=0.005}; }); }
function filtradosCst(){ const f=UI.f.cst, q=normNom(f.q);
  return listaCst().filter(o=>{ const p=o.p; if(f.cat&&p.categoria!==f.cat) return false;
    if(f.prov&&!S.catalogo.some(c=>c.productoId===p.id&&String(c.proveedorId)===String(f.prov))) return false;
    if(q&&!(normNom(p.nombre).includes(q)||normNom(p.codigo).includes(q)||normNom(p.categoria).includes(q))) return false;
    if(f.ver==='cambios'&&!o.cambia) return false; if(f.ver==='caro'&&o.e!=='caro') return false; if(f.ver==='sinmer'&&o.x.ref>0) return false; return true; })
    .sort((a,b)=>a.p.nombre.localeCompare(b.p.nombre)); }
function franjaCst(all){ const f=UI.f.cst, nc=all.filter(o=>o.cambia).length, nk=all.filter(o=>o.e==='caro').length, ns=all.filter(o=>!(o.x.ref>0)).length;
  return franja('costeo-ver',f.ver,[{v:'',k:'Productos',n:all.length},{v:'cambios',k:'Con precio a cambiar',n:nc,cls:nc?'warn':''},{v:'caro',k:'Más caros que el mercado',n:nk,cls:nk?'bad':''},{v:'sinmer',k:'Sin precios de la competencia',n:ns}]); }

function celdasCst(o){ const {p,x,e}=o, u=p.unidad==='kg'?' / kg':'', C={};
  C.c=x.costo>0?`<b>${money2(x.costo)}</b><div class="sm muted">${x.origen==='costo'?'costo cargado':'lista'} ${money2(x.base)} · +${money2(x.costo-x.base)}</div>`:'<span class="muted">—</span>';
  const viejo=p.cst&&p.cst.fcomp&&difDias(hoy(),p.cst.fcomp)>CST_VIEJO;
  C.m=x.ref>0?`<b>${money2(x.ref)}</b><div class="sm muted">${x.comp.length} precio${x.comp.length>1?'s':''}${viejo?' · viejos':''}</div>`:'<span class="muted">—</span>';
  const dl=x.sug>0&&p.precio>0?(x.sug/p.precio-1)*100:null;
  C.s=x.sug>0?`<b>${money2(x.sug)}${u}</b><div class="sm muted">margen ${fmt(x.margenSug,0)}%${dl!=null&&Math.abs(dl)>=0.05?' · '+(dl>0?'+':'')+fmt(dl,1)+'% vs actual':''}</div>`:'<span class="muted">—</span>';
  C.a=`<b>${money2(p.precio)}</b><div class="sm muted">${x.margenActual!=null?'margen '+fmt(x.margenActual,0)+'%':'—'}</div>`;
  C.e=({sincosto:pill('mute','Sin costo ni mercado'),sinmercado:pill('mute','Sin competencia'),sinprecio:pill('mute','Sin precio'),caro:'<span class="est warn">Más caro que el mercado</span>',barato:pill('info','Podés subir'),linea:'<span class="est">En línea</span>'})[e]
    +(x.piso?`<div class="sm muted">Tu margen no llega a ${money2(x.mercado)}</div>`:'');
  C.b=`<div class="cstb"><button class="btn sm" data-act="cst-edit" data-id="${p.id}">Costos</button><button class="btn sm" data-act="cst-aplicar" data-id="${p.id}" ${o.cambia?'':'disabled'}>Aplicar</button></div>`;
  return C; }
function filaCst(o){ const p=o.p, x=o.x, C=celdasCst(o);
  return `<tr data-cid="${p.id}"><td><b>${esc(p.nombre)}</b><div class="sm muted">${esc(p.codigo)}${p.categoria?' · '+esc(p.categoria):''}${p.unidad==='kg'?' · por kg':''}</div></td><td class="n" data-k="c">${C.c}</td><td class="n" data-k="m">${C.m}</td>
   <td class="n"><input class="cstm" inputmode="decimal" data-chg="cst-margen" data-id="${p.id}" value="${x.propio?fnum(p.cst.margen):''}" placeholder="${fnum(x.g.margen)}" aria-label="Margen de ${esc(p.nombre)} en %"></td>
   <td class="n" data-k="s">${C.s}</td><td class="n" data-k="a">${C.a}</td><td data-k="e">${C.e}</td><td class="n" data-k="b" data-l="">${C.b}</td></tr>`; }

FILL.costeo=function(){ const r=$('#res'); if(!r) return; const f=UI.f.cst, all=listaCst(), l=filtradosCst();
  if(!S.productos.length){ r.innerHTML=vacioHtml('Todavía no hay productos. Creá el primero desde Productos.'); return; }
  const sinComp=all.length&&!all.some(o=>o.x.comp.length);
  const pg=pagLista('cst',l,JSON.stringify(f),()=>FILL.costeo(),'producto','productos');
  r.innerHTML=franjaCst(all)+(sinComp?'<div class="al info mb12"><div class="grow">Cargá los precios de la competencia en cada producto (botón <b>Costos</b>) para ver a qué precio competir. Mientras tanto, el precio sugerido sale de tu costo real y tu margen.</div></div>':'')
    +(l.length?`<div class="tw" ${pg.pf}><table><thead><tr><th>Producto</th><th class="n">Costo real</th><th class="n">Mercado</th><th class="n">Margen %</th><th class="n">Precio sugerido</th><th class="n">Precio actual</th><th>Estado</th><th></th></tr></thead><tbody>${pg.items.map(filaCst).join('')}</tbody></table></div><p class="sm muted mt8">En «Margen %» escribí el que querés ganar en ese producto; vacío usa el general (${fnum(cfgCosteo().margen)}%). Se actualiza solo al salir del campo.</p>${pg.nav}`
      :vacioHtml('No hay productos con esos filtros.')); };
ACT['costeo-ver']=el=>{ UI.f.cst.ver=el.dataset.v; render(); };

// margen elegido en la fila: se guarda y se recalcula solo esa fila (sin perder el foco)
CHG['cst-margen']=el=>{ const p=prod(+el.dataset.id); if(!p) return; const raw=el.value.trim(); let v=0;
  if(raw!==''){ v=num(raw); if(v==null||v<=0||v>=100){ toast('El margen tiene que estar entre 0 y 100 (por ejemplo 35).',true); el.value=p.cst&&p.cst.margen>0?fnum(p.cst.margen):''; return; } }
  p.cst=Object.assign({},p.cst,{margen:v}); guardar();
  const tr=el.closest('tr'), o=listaCst().find(z=>z.p.id===p.id); if(!tr||!o) return;
  const C=celdasCst(o); tr.querySelectorAll('[data-k]').forEach(td=>{ td.innerHTML=C[td.dataset.k]; });
  const fr=$('#res .franja'); if(fr) fr.outerHTML=franjaCst(listaCst()); };

ACT['cst-aplicar']=el=>{ const p=prod(+el.dataset.id), x=costeoDe(p); if(!(x.sug>0)){ toast('Falta el costo o el precio de la competencia para sugerir un precio.',true); return; }
  const ant=p.precio; aplicarCst(p,x,true); guardar(); refrescar(); toast('«'+p.nombre+'»: '+money2(ant)+' → '+money2(x.sug)); };
ACT['cst-aplicar-todos']=()=>{ const l=filtradosCst().filter(o=>o.cambia); if(!l.length){ toast('No hay precios para cambiar con estos filtros.',true); return; }
  const sube=l.filter(o=>o.x.sug>o.p.precio).length, baja=l.length-sube;
  const prev=`<p class="sm"><b>${l.length}</b> producto${l.length>1?'s':''}: ${sube} sube${sube===1?'':'n'} y ${baja} baja${baja===1?'':'n'}. Ejemplos:</p><div class="tw"><table><thead><tr><th>Producto</th><th class="n">Precio</th><th class="c">Margen</th></tr></thead><tbody>${l.slice(0,6).map(o=>`<tr><td>${esc(o.p.nombre)}</td><td class="n">${money2(o.p.precio)} → <b>${money2(o.x.sug)}</b></td><td class="c">${fmt(o.x.margenSug,0)}%</td></tr>`).join('')}</tbody></table></div>${l.length>6?`<p class="sm muted">y ${l.length-6} más.</p>`:''}`;
  formModal('Aplicar precios sugeridos',[{n:'costo',l:'También actualizar el costo de cada producto con el costo real (lista + IVA + encomienda + gastos)',t:'check',full:true}],{costo:true},d=>{
    l.forEach(o=>aplicarCst(o.p,o.x,d.costo)); guardar(); cerrar(); refrescar(); toast(l.length+' precio'+(l.length>1?'s':'')+' actualizado'+(l.length>1?'s':'')); },{wide:true,okText:'Aplicar cambios',extra:'<div class="mt12">'+prev+'</div>'}); };

/* ---------- ajustes generales del costeo ---------- */
ACT['cst-ajustes']=()=>{ const g=cfgCosteo(); const err=(c,m)=>Object.assign(new Error(m),{campo:c});
  formModal('Ajustes de costeo',[
    {n:'modo',l:'Cómo se calcula el precio sugerido',t:'select',full:true,o:CST_MODOS,hint:'<b>Competitivo:</b> el precio del mercado, pero nunca por debajo de tu margen. <b>Exacto:</b> sale solo de tu costo y tu margen; la competencia sólo se compara. <b>Igualar:</b> siempre el mercado, aunque ganes menos que tu margen.'},
    {n:'margen',l:'Margen general a ganar (%)',t:'num',min:0,hint:'Sobre el precio de venta. Cada producto puede tener el suyo.'},
    {n:'ref',l:'Precio de referencia de la competencia',t:'select',o:CST_REFS},
    {n:'dif',l:'Estar por encima o debajo del mercado (%)',t:'num',hint:'Ej.: -3 = un 3% más barato que la referencia; 5 = un 5% más caro.'},
    {n:'ivaPct',l:'IVA de compra general (%)',t:'num',min:0},
    {n:'ivaRec',l:'El IVA de compra es recuperable (crédito fiscal): no suma al costo',t:'check',full:true},
    {n:'fletePct',l:'Encomienda / flete (% sobre el precio de lista)',t:'num',min:0},
    {n:'otrosPct',l:'Otros gastos varios (% sobre el precio de lista)',t:'num',min:0,hint:'Embalaje, comisiones, merma, etc.'},
    {n:'redondeo',l:'Redondear precios a',t:'select',o:[{v:'0',t:'Centavos (sin redondeo)'},{v:'10',t:'$10'},{v:'50',t:'$50'},{v:'100',t:'$100'}]}],
    g,d=>{ if(d.margen<=0||d.margen>=100) throw err('margen','El margen tiene que estar entre 0 y 100.'); if(d.dif<=-100) throw err('dif','No puede ser -100% o menos.'); if(d.ivaPct>100) throw err('ivaPct','El IVA no puede superar 100%.');
      S.config.costeo={modo:d.modo,margen:d.margen,ref:d.ref,dif:d.dif,ivaPct:d.ivaPct,ivaRec:!!d.ivaRec,fletePct:d.fletePct,otrosPct:d.otrosPct,redondeo:d.redondeo};
      guardar(); cerrar(); render(); toast('Ajustes guardados'); },{wide:true}); };

/* ---------- costos y competencia de un producto ---------- */
ACT['cst-edit']=el=>cstForm(prod(+el.dataset.id));
function leerCstForm(){ const f=$('#frm'), E=n=>f.elements[n], nv=n=>num(E(n).value)||0, comp=[];
  for(let i=1;i<=4;i++){ const pr=nv('cp'+i); if(pr>0) comp.push({n:E('cn'+i).value.trim(),precio:pr}); }
  return {base:nv('base'),ivaPct:E('iva').value===''?null:+E('iva').value,flete:nv('flete'),otros:nv('otros'),margen:nv('margen'),comp}; }
LIVE.costeo=()=>{ const e=$('#cstv'), f=$('#frm'), p=prod(CST_ID); if(!e||!f||!p) return;
  const x=costeoDe(Object.assign({},p,{cst:leerCstForm()})), g=x.g; let av='';
  if(!(x.costo>0)) av='<div class="al warn mt12"><div class="grow">Cargá el precio de lista del proveedor para calcular el costo real.</div></div>';
  else if(!(x.ref>0)) av='<div class="al info mt12"><div class="grow">Cargá el precio de al menos un competidor para comparar y ver a cuánto podés vender.</div></div>';
  else if(x.piso){ const mm=x.margenMercado; av=`<div class="al warn mt12"><div class="grow">Con tu margen del ${fmt(x.margen,0)}% el precio mínimo es ${money2(x.porMargen)} y el mercado está en ${money2(x.mercado)} (${fmt((x.porMargen/x.mercado-1)*100,1)}% más caro). ${mm>0?'Para igualarlo tendrías que ganar '+fmt(mm,1)+'%.':'Igualarlo daría pérdida: el mercado está por debajo de tu costo.'}</div></div>`; }
  else av=`<div class="al good mt12"><div class="grow">Al precio de mercado (${money2(x.mercado)}) ganás ${fmt(x.margenMercado,1)}%${x.margenMercado>x.margen?', más que tu margen del '+fmt(x.margen,0)+'%':''}.</div></div>`;
  e.innerHTML=`<div class="tw"><table><tbody>
   <tr><td>${x.origen==='costo'?'Costo cargado en el producto':'Precio de lista (sin IVA)'}</td><td class="n">${money2(x.base)}</td></tr>
   <tr><td>IVA ${fmt(x.ivaPct,1)}%${g.ivaRec?' (recuperable, no suma)':''}</td><td class="n">${g.ivaRec?'—':'+ '+money2(x.iva)}</td></tr>
   <tr><td>Encomienda / flete</td><td class="n">+ ${money2(x.flete)}</td></tr><tr><td>Otros gastos</td><td class="n">+ ${money2(x.otros)}</td></tr>
   <tr class="tot"><td><b>Costo real</b></td><td class="n"><b>${money2(x.costo)}</b></td></tr></tbody></table></div>
   <div class="ccsum mt12"><div><span>Por tu margen (${fmt(x.margen,0)}%)</span><b>${x.porMargen?money2(x.porMargen):'—'}</b></div><div><span>Mercado${x.ref>0?' (ref. '+money2(x.ref)+')':''}</span><b>${x.mercado?money2(x.mercado):'—'}</b></div><div><span>Ganancia por unidad</span><b>${x.ganUnit!=null?money2(x.ganUnit):'—'}</b></div><div class="tot"><span>Precio sugerido</span><b>${x.sug?money2(x.sug):'—'}</b></div></div>${av}`; };
function cstForm(p){ if(!p) return; CST_ID=p.id; const g=cfgCosteo(), c=p.cst||{}, comp=c.comp||[], u=p.unidad==='kg'?'kg':'unidad';
  const cat=precioReferencia(p.id), vid=mejorProveedor(p.id);
  const hBase=cat>0?'Vacío = el mejor precio cargado: '+money2(cat)+(vid?' ('+esc(provNom(vid))+')':''):(p.costo>0?'Vacío = el costo actual del producto ('+money2(p.costo)+'). Si ese costo ya incluye IVA o flete, cargá acá el precio de lista para no sumarlos dos veces.':'');
  const campos=[{n:'base',l:'Precio de lista del proveedor (sin IVA)',t:'num',min:0,live:'costeo',full:true,hint:hBase},
    {n:'iva',l:'IVA de compra',t:'select',live:'costeo',o:[{v:'',t:'El general ('+fmt(g.ivaPct,1)+'%)'},{v:'21',t:'21%'},{v:'10.5',t:'10,5%'},{v:'27',t:'27%'},{v:'0',t:'Exento (0%)'}]},
    {n:'margen',l:'Margen que querés ganar (%)',t:'num',min:0,live:'costeo',hint:'Vacío = el general ('+fnum(g.margen)+'%)'},
    {n:'flete',l:'Encomienda / flete por '+u+' ($)',t:'num',min:0,live:'costeo'},{n:'otros',l:'Otros gastos por '+u+' ($)',t:'num',min:0,live:'costeo'}];
  const vals={base:c.base>0?c.base:'',iva:(c.ivaPct!=null&&c.ivaPct!=='')?String(c.ivaPct):'',margen:c.margen>0?c.margen:'',flete:c.flete>0?c.flete:'',otros:c.otros>0?c.otros:''};
  for(let i=1;i<=4;i++){ const k=comp[i-1]||{}; campos.push({n:'cn'+i,l:'Competidor '+i,t:'text',ph:'Ej. Mayorista Centro'},{n:'cp'+i,l:'Su precio de venta ($)'+(p.unidad==='kg'?' por kg':''),t:'num',min:0,live:'costeo'}); vals['cn'+i]=k.n||''; vals['cp'+i]=k.precio>0?k.precio:''; }
  const nuevo=d=>{ if(d.margen>=100) throw Object.assign(new Error('El margen tiene que ser menor a 100.'),{campo:'margen'});
    const cm=[1,2,3,4].map(i=>({n:String(d['cn'+i]||'').trim(),precio:d['cp'+i]||0})).filter(z=>z.precio>0);
    return {base:d.base>0?d.base:0,ivaPct:d.iva===''?null:+d.iva,flete:d.flete||0,otros:d.otros||0,margen:d.margen>0?d.margen:0,comp:cm,fcomp:JSON.stringify(cm)!==JSON.stringify(comp)?(cm.length?hoy():''):(c.fcomp||'')}; };
  formModal('Costos y precio · '+p.nombre,campos,vals,d=>{ p.cst=nuevo(d); guardar(); cerrar(); refrescar(); toast('Costeo guardado'); },
    {wide:true,okText:'Guardar',extra:'<div id="cstv" class="mt12"></div>',foot:'<button class="btn" id="cstap" type="button">Guardar y aplicar al producto</button>'});
  $('#cstap').onclick=()=>{ try{ const prev=p.cst; p.cst=nuevo(leerForm(campos,$('#frm'))); const x=costeoDe(p);
      if(!(x.sug>0)){ p.cst=prev; throw new Error('Falta el costo o el precio de la competencia para sugerir un precio.'); }
      aplicarCst(p,x,true); guardar(); cerrar(); refrescar(); toast('Precio de «'+p.nombre+'»: '+money2(x.sug)); }catch(err){ $('#err').textContent=err.message; } };
  LIVE.costeo(); }
