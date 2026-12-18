import React,{useEffect,useMemo,useState} from 'react';
import {Plus,Trash2,RefreshCw} from 'lucide-react';
import {supabase} from '../supabaseClient';
import {loadWorkMaterials,displayMovementDate} from '../utils/workMaterials';
import {MATERIAL_UNITS} from '../utils/materialMovement';
import {specialtySupplies,supplyDraft,supplyDrafts,supplyStats} from '../utils/specialtyMaterials';
import {ui,Chip,FilterChips,Notice,formatDay} from './QualityUi';

const unitName=u=>u==='M3'?'m³':u==='M2'?'m²':u;
const fmt=(n,d=1)=>Number(n).toLocaleString('es-CL',{maximumFractionDigits:d,minimumFractionDigits:0});
// Categorical slots 1 and 2 of the validated chart palette (light surface).
const series=[['ingresado','Ingresado por guías','#257de0'],['colocado','Colocado en pilas','#f47230']];

// Calidad → Configurar: the fixed supply of the specialty. Name and unit are chosen here, never in each entry.
export function SupplySettings({cfg,call,refresh,disabled}){
 const saved=useMemo(()=>specialtySupplies(cfg.datos_fijos),[cfg.datos_fijos]);
 const [drafts,setDrafts]=useState(()=>saved.map(supplyDraft)),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 useEffect(()=>{setDrafts(saved.map(supplyDraft));},[saved]);
 const change=(i,k,v)=>{setMessage('');setDrafts(drafts.map((d,n)=>n===i?{...d,[k]:v}:d));};
 const save=async()=>{setBusy(true);setMessage('');try{
  // Removing a row shifts the rest, so a rename is only tracked while the list keeps its length.
  const insumos=supplyDrafts(drafts,drafts.length===saved.length?saved:[]);
  await call('protocol_defaults',{partida_id:cfg.partida_id,datos_fijos:{...cfg.datos_fijos,insumos},request_id:crypto.randomUUID()});
  await refresh();setMessage('Insumos guardados. Ya se pueden seleccionar al registrar ingresos en Materiales.');
 }catch(e){setMessage(e.message);}finally{setBusy(false);}};
 return <section className={`${ui.card} space-y-3 p-5`} aria-label="Insumos de la especialidad">
  <div><h4 className={ui.title}>Insumos de la especialidad</h4><p className="mt-1 text-xs text-slate-500">Define el insumo que consume esta especialidad y su unidad. En Materiales, cada ingreso selecciona el insumo, usa siempre esta unidad y anota el material específico.</p></div>
  {!drafts.length&&<p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-sm text-slate-500">Esta especialidad aún no tiene insumos.</p>}
  {drafts.map((d,i)=><fieldset key={i} disabled={disabled||busy} className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-[2fr_1fr_1fr_auto]">
   <label className={ui.label}>Nombre del insumo<input className={ui.field} maxLength={80} value={d.nombre} placeholder="Ej. Grava" onChange={e=>change(i,'nombre',e.target.value)}/></label>
   <label className={ui.label}>Unidad fija<select className={ui.field} value={d.unidad} onChange={e=>change(i,'unidad',e.target.value)}><option value="">Selecciona</option>{MATERIAL_UNITS.map(u=><option key={u}>{u}</option>)}</select></label>
   {d.unidad&&d.unidad!=='M3'?<label className={ui.label}>m³ por {d.unidad}<input className={ui.field} type="number" min="0" step="any" value={d.m3_por_unidad} placeholder="Opcional" onChange={e=>change(i,'m3_por_unidad',e.target.value)}/></label>:<span/>}
   <button type="button" className={`${ui.icon} self-end !text-red-700`} aria-label={`Quitar insumo ${d.nombre||i+1}`} title="Quitar insumo" onClick={()=>{setMessage('');setDrafts(drafts.filter((_,n)=>n!==i));}}><Trash2 className="h-4 w-4"/></button>
   <label className={`${ui.label} sm:col-span-4`}>Ingresos anteriores a sumar (nombres de material, separados por coma)<input className={ui.field} value={d.nombres_previos} placeholder="Ej. GRAVA, Grava 3/4" onChange={e=>change(i,'nombres_previos',e.target.value)}/></label>
   {d.unidad&&d.unidad!=='M3'&&<p className="text-xs text-slate-500 sm:col-span-4">Lo colocado en pilas se mide en m³. Indica cuántos m³ equivale 1 {d.unidad} para calcular el saldo.</p>}
  </fieldset>)}
  {message&&<p role="status" className="text-xs font-semibold text-slate-700">{message}</p>}
  <div className="flex flex-wrap gap-2"><button type="button" className={ui.button} disabled={disabled||busy} onClick={()=>{setMessage('');setDrafts([...drafts,supplyDraft()]);}}><Plus className="h-3.5 w-3.5"/>Agregar insumo</button>
   <button type="button" className={ui.primary} disabled={disabled||busy} onClick={save}>Guardar insumos</button></div>
 </section>;
}

function Tile({label,value,unit,note,tone}){
 return <div className={`${ui.card} p-4`}><p className={ui.label}>{label}</p>
  <p className="mt-1 text-2xl font-black tabular-nums text-slate-900">{value}{unit&&<span className="ml-1 text-sm font-bold text-slate-500">{unit}</span>}</p>
  {note&&<p className={`mt-1 text-xs ${tone==='warn'?'font-semibold text-amber-700':'text-slate-500'}`}>{note}</p>}</div>;
}

// Cumulative m³ per week: delivered against placed. One axis, two lines, labelled at their ends.
function CumulativeChart({data}){
 const [hover,setHover]=useState(null),[table,setTable]=useState(false);
 const W=720,H=260,m={t:16,r:132,b:30,l:48},pw=W-m.l-m.r,ph=H-m.t-m.b;
 const max=Math.max(1,...data.flatMap(d=>[d.ingresado,d.colocado]));
 const step=10**Math.floor(Math.log10(max))/10,unit=[1,2,5,10,20,50].map(k=>k*step).find(s=>max/s<=5)||step*100,top=Math.ceil(max/unit)*unit;
 const x=i=>m.l+(data.length>1?i/(data.length-1):.5)*pw,y=v=>m.t+ph-v/top*ph;
 const last=data[data.length-1];
 // Keep the two end labels apart when the lines finish close together.
 const ends=series.map(([k,name,color])=>({k,name,color,at:y(last[k])})).sort((a,b)=>a.at-b.at);
 if(ends[1].at-ends[0].at<28){const mid=(ends[0].at+ends[1].at)/2;ends[0].at=mid-14;ends[1].at=mid+14;}
 const ticks=data.map((_,i)=>i).filter(i=>data.length<=6||i%Math.ceil(data.length/6)===0||i===data.length-1);
 const move=e=>{const box=e.currentTarget.getBoundingClientRect(),px=(e.clientX-box.left)/box.width*W;setHover(Math.max(0,Math.min(data.length-1,Math.round((px-m.l)/pw*(data.length-1||1)))));};
 const h=hover==null?null:data[hover];
 return <div className={`${ui.card} p-4`}>
  <div className="flex flex-wrap items-center justify-between gap-2"><div><h4 className={ui.title}>Ingresado y colocado acumulado</h4><p className="mt-1 text-xs text-slate-500">m³ acumulados por semana</p></div>
   <button type="button" className={ui.button} aria-pressed={table} onClick={()=>setTable(!table)}>{table?'Ver gráfico':'Ver tabla'}</button></div>
  <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-700">{series.map(([k,name,color])=><span key={k} className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="inline-block h-0.5 w-4 rounded" style={{background:color}}/>{name}</span>)}</div>
  {table?<div className="mt-3 max-h-72 overflow-auto rounded-xl border border-slate-200"><table className="w-full border-collapse"><thead><tr>{['Semana del','Ingresado m³','Colocado m³','Saldo m³'].map(t=><th key={t} scope="col" className={ui.th}>{t}</th>)}</tr></thead>
   <tbody>{data.map(d=><tr key={d.semana}><td className={ui.td}>{formatDay(d.semana)}</td><td className={`${ui.td} tabular-nums`}>{fmt(d.ingresado)}</td><td className={`${ui.td} tabular-nums`}>{fmt(d.colocado)}</td><td className={`${ui.td} tabular-nums`}>{fmt(d.ingresado-d.colocado)}</td></tr>)}</tbody></table></div>
  :<div className="mt-2 overflow-x-auto"><div className="relative min-w-[560px]">
   <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Acumulado al ${formatDay(last.semana)}: ${fmt(last.ingresado)} m³ ingresados y ${fmt(last.colocado)} m³ colocados`} onMouseMove={move} onMouseLeave={()=>setHover(null)}>
    {Array.from({length:Math.round(top/unit)+1},(_,i)=>i*unit).map(v=><g key={v}><line x1={m.l} x2={m.l+pw} y1={y(v)} y2={y(v)} stroke="#e2e8f0" strokeWidth="1"/><text x={m.l-8} y={y(v)+4} textAnchor="end" fontSize="11" fill="#64748b">{fmt(v,0)}</text></g>)}
    {ticks.map(i=><text key={i} x={x(i)} y={H-8} textAnchor="middle" fontSize="11" fill="#64748b">{formatDay(data[i].semana).slice(0,5)}</text>)}
    {series.map(([k,,color])=><g key={k}><polyline fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" points={data.map((d,i)=>`${x(i)},${y(d[k])}`).join(' ')}/><circle cx={x(data.length-1)} cy={y(last[k])} r="4" fill={color} stroke="#fff" strokeWidth="2"/></g>)}
    {ends.map(e=><g key={e.k}><text x={m.l+pw+12} y={e.at-1} fontSize="12" fontWeight="700" fill="#0f172a">{fmt(last[e.k])} m³</text><text x={m.l+pw+12} y={e.at+12} fontSize="10.5" fill="#64748b">{e.name.split(' ')[0]}</text></g>)}
    {h&&<g pointerEvents="none"><line x1={x(hover)} x2={x(hover)} y1={m.t} y2={m.t+ph} stroke="#94a3b8" strokeWidth="1"/>{series.map(([k,,color])=><circle key={k} cx={x(hover)} cy={y(h[k])} r="4" fill={color} stroke="#fff" strokeWidth="2"/>)}</g>}
   </svg>
   {h&&<div role="status" className="pointer-events-none absolute top-2 z-10 w-48 rounded-xl border border-slate-200 bg-white p-2.5 text-xs shadow-lg" style={hover>data.length/2?{right:`${100-x(hover)/W*100+2}%`}:{left:`${x(hover)/W*100+2}%`}}>
    <p className="font-bold text-slate-900">Semana del {formatDay(h.semana)}</p>
    {series.map(([k,name,color])=><p key={k} className="mt-1 flex items-center justify-between gap-2 text-slate-700"><span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="inline-block h-0.5 w-3 rounded" style={{background:color}}/>{name.split(' ')[0]}</span><span className="font-bold tabular-nums">{fmt(h[k])} m³</span></p>)}
    <p className="mt-1 flex justify-between border-t border-slate-100 pt-1 text-slate-500"><span>Saldo</span><span className="tabular-nums">{fmt(h.ingresado-h.colocado)} m³</span></p>
   </div>}
  </div></div>}
 </div>;
}

// Obra → Estadísticas → Materiales por especialidad. Global scope lists every specialty of the work;
// a partida scope shows only its own. Everything is cut at the statistics cutoff date.
export function WorkSupplyStatistics({work,user,parts=[],partIds=null,cutoff=''}){
 const [state,setState]=useState(null),[error,setError]=useState('');
 useEffect(()=>{let active=true;
  supabase.rpc('specialty_api',{p_work:work.id,p_action:'state',p_data:{}}).then(({data,error:e})=>{if(!active)return;if(e)setError(e.message);else setState(data||{});},e=>{if(active)setError(e.message);});
  return()=>{active=false;};},[work.id]);
 if(error)return <Notice>No se pudieron cargar las especialidades: {error}</Notice>;
 if(!state)return <p role="status" className="text-sm text-slate-500">Cargando especialidades…</p>;
 const settings=(state.settings||[]).filter(s=>!partIds||partIds.some(id=>String(id)===String(s.partida_id)));
 if(!settings.length)return <div className={`${ui.card} p-8 text-center`}><p className="text-sm font-bold text-slate-800">{partIds?'El alcance seleccionado no tiene una especialidad asociada.':'Esta obra aún no tiene especialidades.'}</p><p className="mx-auto mt-1 max-w-md text-xs text-slate-500">Las especialidades se asignan a una partida en Calidad → Protocolos por especialidad. {partIds&&'Cambia el filtro de alcance a Global para ver todas.'}</p></div>;
 return <div className="space-y-6">{settings.map(cfg=>{const part=parts.find(p=>String(p.id)===String(cfg.partida_id));
  return <section key={cfg.partida_id} className="space-y-3" aria-label={`Especialidad de ${part?.partida||'la partida'}`}>
   <div className="flex flex-wrap items-baseline gap-2"><h4 className={ui.title}>Pilas de grava</h4><span className="text-xs text-slate-500">Partida: {part?.partida||cfg.partida_id}</span></div>
   <SpecialtyMaterials work={work} user={user} cfg={cfg} cutoff={cutoff} sessions={(state.sessions||[]).filter(s=>String(s.partida_id)===String(cfg.partida_id))} elements={(state.elements||[]).filter(e=>String(e.partida_id)===String(cfg.partida_id))}/>
  </section>;})}</div>;
}

// What entered by guides against what the piles of one specialty consumed.
export default function SpecialtyMaterials({work,user,cfg,sessions,elements,cutoff=''}){
 const supplies=useMemo(()=>specialtySupplies(cfg.datos_fijos),[cfg.datos_fijos]);
 const [rows,setRows]=useState(null),[error,setError]=useState(''),[tick,setTick]=useState(0),[pick,setPick]=useState(''),[limit,setLimit]=useState(8);
 const company=work.empresa||user.empresa;
 useEffect(()=>{if(!supplies.length)return;let active=true;setError('');
  loadWorkMaterials(supabase,company,work.nombre).then(d=>{if(active)setRows(d);}).catch(e=>{if(active){setRows([]);setError(e.message||'Intenta actualizar nuevamente.');}});
  return()=>{active=false;};},[company,work.nombre,tick,supplies.length]);
 const supply=supplies.find(s=>s.nombre===pick)||supplies[0];
 const stats=useMemo(()=>supply&&rows?supplyStats({supply,materials:cutoff?rows.filter(r=>!r.fecha_movimiento||r.fecha_movimiento<=cutoff):rows,sessions:cutoff?sessions.filter(s=>s.fecha<=cutoff):sessions,elements,fixed:cfg.datos_fijos,partId:cfg.partida_id}):null,[supply,rows,sessions,elements,cfg,cutoff]);
 if(!supplies.length)return <div className={`${ui.card} p-8 text-center`}><p className="text-sm font-bold text-slate-800">Esta especialidad aún no tiene un insumo definido.</p><p className="mx-auto mt-1 max-w-md text-xs text-slate-500">Defínelo una sola vez en Calidad → Protocolos por especialidad → Configurar. Después, cada ingreso de Materiales que lo seleccione se suma aquí y se compara con lo colocado en pilas.</p></div>;
 if(!stats)return <p role="status" className="text-sm text-slate-500">Cargando materiales…</p>;
 const u=unitName(supply.unidad),m3=stats.ingresadoM3!=null;
 return <section className="space-y-4" aria-label="Materiales de la especialidad">
  <div className="flex flex-wrap items-center justify-between gap-2">
   {supplies.length>1?<FilterChips label="Insumo" value={supply.nombre} onChange={setPick} items={supplies.map(s=>[s.nombre,s.nombre])}/>:<p className="text-sm text-slate-700"><strong className="text-slate-900">{supply.nombre}</strong> · unidad fija {supply.unidad}</p>}
   <button type="button" className={ui.button} onClick={()=>setTick(n=>n+1)}><RefreshCw className="h-3.5 w-3.5"/>Actualizar</button>
  </div>
  {error&&<Notice>No se pudieron cargar los materiales: {error}</Notice>}
  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
   <Tile label="Ingresado por guías" value={fmt(stats.ingresado)} unit={u} note={`${stats.guias} ${stats.guias===1?'guía':'guías'} · ${stats.movimientos} ${stats.movimientos===1?'ingreso':'ingresos'}${supply.unidad!=='M3'&&m3?` · ${fmt(stats.ingresadoM3)} m³`:''}`}/>
   <Tile label="Colocado en pilas" value={fmt(stats.colocado)} unit="m³" note={`${stats.pilas} ${stats.pilas===1?'pila':'pilas'} en jornadas cerradas`}/>
   <Tile label="Saldo teórico en obra" value={m3?fmt(stats.saldo):'—'} unit={m3?'m³':''} tone={m3&&stats.saldo<0?'warn':''} note={!m3?`Indica en Configurar cuántos m³ equivale 1 ${u}.`:stats.saldo<0?'Se colocó más de lo ingresado: revisa guías pendientes de registrar.':stats.pilasQueAlcanza!=null?`Alcanza para unas ${stats.pilasQueAlcanza} pilas al consumo promedio.`:'Sin pilas con volumen para estimar.'}/>
   <Tile label="Consumo sobre diseño" value={stats.sobreDiseno==null?'—':`${stats.sobreDiseno>0?'+':''}${fmt(stats.sobreDiseno*100)}`} unit={stats.sobreDiseno==null?'':'%'} note={stats.sobreDiseno==null?'Falta el diámetro en Configurar o la longitud de las pilas.':`Diseño ${fmt(stats.diseno)} m³ según diámetro y longitud.`}/>
  </div>
  {(stats.otherUnit>0||stats.pilasSinVolumen>0||stats.sinFecha>0)&&<Notice>{[stats.otherUnit>0&&`${stats.otherUnit} ${stats.otherUnit===1?'ingreso anterior está':'ingresos anteriores están'} en otra unidad y no se ${stats.otherUnit===1?'suma':'suman'}: corrígelos en Materiales.`,stats.pilasSinVolumen>0&&`${stats.pilasSinVolumen} ${stats.pilasSinVolumen===1?'pila conciliada no tiene':'pilas conciliadas no tienen'} paladas registradas y no ${stats.pilasSinVolumen===1?'cuenta':'cuentan'} en lo colocado.`,stats.sinFecha>0&&`${stats.sinFecha} ${stats.sinFecha===1?'ingreso sin fecha no aparece':'ingresos sin fecha no aparecen'} en el gráfico.`].filter(Boolean).join(' ')}</Notice>}
  {m3&&stats.series.length>0&&<CumulativeChart data={stats.series}/>}
  <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
   <div className={`${ui.card} overflow-hidden`}><div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"><h4 className={ui.title}>Ingresos del insumo</h4><Chip>{stats.rows.length} en total</Chip></div>
    {!stats.rows.length?<p className="border-t border-slate-200 p-6 text-center text-sm text-slate-500">Aún no hay ingresos de {supply.nombre}. Regístralos en Control Materiales seleccionando este insumo.</p>:
    <div className="overflow-x-auto"><table className="w-full border-collapse"><thead><tr>{['Fecha','Guía','Material','Cantidad','Proveedor'].map(t=><th key={t} scope="col" className={ui.th}>{t}</th>)}</tr></thead>
     <tbody>{stats.rows.slice(0,limit).map(r=><tr key={r.id}><td className={`${ui.td} whitespace-nowrap`}>{displayMovementDate(r.fecha_movimiento)}</td><td className={ui.td}>{r.guia||'—'}</td><td className={ui.td}>{r.material}{!r.insumo&&<Chip className="ml-2">Anterior</Chip>}</td><td className={`${ui.td} whitespace-nowrap tabular-nums`}>{fmt(r.cantidad,3)} {unitName(r.unidad)}{r.unidad!==supply.unidad&&<Chip tone="warn" className="ml-2">Otra unidad</Chip>}</td><td className={ui.td}>{r.proveedor_nombre||'—'}</td></tr>)}</tbody></table></div>}
    {stats.rows.length>limit&&<div className="border-t border-slate-200 p-3 text-center"><button type="button" className={ui.link} onClick={()=>setLimit(limit+20)}>Ver más ingresos</button></div>}
   </div>
   <div className={`${ui.card} p-4`}><h4 className={ui.title}>Por material</h4>
    {!stats.byMaterial.length?<p className="mt-3 text-sm text-slate-500">Sin ingresos todavía.</p>:<ul className="mt-3 space-y-3">{stats.byMaterial.map(b=><li key={b.material}><div className="flex items-baseline justify-between gap-2 text-sm"><span className="font-semibold text-slate-800">{b.material}</span><span className="whitespace-nowrap tabular-nums text-slate-700">{fmt(b.cantidad)} {u}</span></div>
     <div className="mt-1 h-1.5 rounded-full bg-slate-100"><div className="h-1.5 rounded-full" style={{width:`${Math.max(2,b.cantidad/(stats.ingresado||1)*100)}%`,background:series[0][2]}}/></div><p className="mt-0.5 text-[11px] text-slate-500">{b.movimientos} {b.movimientos===1?'ingreso':'ingresos'}</p></li>)}</ul>}
   </div>
  </div>
  <p className="text-xs text-slate-500">El saldo es teórico: compara las guías ingresadas con el volumen colocado según paladas y balde. No descuenta pérdidas ni acopio.</p>
 </section>;
}
