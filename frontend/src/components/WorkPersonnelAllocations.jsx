import React, {useCallback,useEffect,useRef,useState} from 'react';
import {supabase} from '../supabaseClient';
import {outsideChargePeriod} from '../utils/costControl';
const money=n=>'$'+Math.round(Number(n)||0).toLocaleString('es-CL');
const today=()=>new Date().toLocaleDateString('en-CA',{timeZone:'America/Santiago'});
const initialFrom=()=>{const d=new Date();d.setDate(d.getDate()-90);return d.toISOString().slice(0,10);};
const status=r=>r.fuera_periodo?'Fuera de período':Number(r.version_imputacion)>0?'Manual':r.obra_liquidaciones_partidas?.length?'Automática':'Pendiente';
const dayTitle=d=>{const t=new Date(`${d}T12:00:00Z`).toLocaleDateString('es-CL',{timeZone:'UTC',weekday:'long',day:'numeric',month:'long'});return t.charAt(0).toUpperCase()+t.slice(1);};
const count=(n,one,many)=>`${n} ${n===1?one:many}`;
const capital=text=>text.charAt(0).toUpperCase()+text.slice(1);
const sum=list=>list.reduce((s,r)=>s+(Number(r.monto_real)||0),0);
const statusLabel=r=>status(r)==='Pendiente'?(r.estado_imputacion_partidas||'Sin distribución a partidas').replace(/^Pendiente de aprobación:\s*/,'').replace(/^Pendiente de revisión:\s*/,''):status(r);

export default function WorkPersonnelAllocations({obra,user,parts,onSaved,machinery=false,suppliedRows}) {
 const company=obra.empresa||user.empresa;
 const [from,setFrom]=useState(initialFrom),[through,setThrough]=useState(today),[filter,setFilter]=useState('Todas'),[search,setSearch]=useState('');
 const [rows,setRows]=useState([]),[permissions,setPermissions]=useState({}),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [editing,setEditing]=useState(null),[selection,setSelection]=useState({}),[reason,setReason]=useState(''),[saving,setSaving]=useState(false);
 const [workers,setWorkers]=useState([]),[batch,setBatch]=useState([]);
 const [period,setPeriod]=useState({}),[periodFrom,setPeriodFrom]=useState(''),[periodUntil,setPeriodUntil]=useState(''),[periodReason,setPeriodReason]=useState('');
 const [action,setAction]=useState('distribute'),[focusRequest,setFocusRequest]=useState(0);
 const [cause,setCause]=useState(null),[partSearch,setPartSearch]=useState('');
 const editorRef=useRef(null);
 useEffect(()=>{if(!focusRequest)return;const frame=requestAnimationFrame(()=>{editorRef.current?.focus({preventScroll:true});editorRef.current?.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});});return()=>cancelAnimationFrame(frame);},[focusRequest]);
 const request=useRef(0),inFlight=useRef(false);
 const load=useCallback(async()=>{
  const serial=++request.current;setBusy(true);setError('');
  try{
   if(!from||!through||from>through)throw new Error('Revisa el rango de fechas.');
   const rights=await supabase.rpc('permisos_imputaciones_personal_obra',{p_empresa:company,p_obra:obra.id});
   if(rights.error)throw rights.error;
   if(!rights.data?.ver)throw new Error('No tienes acceso a las imputaciones de esta obra.');
   const limits=await supabase.from('obra_periodo_cargos').select('*').eq('empresa',company).eq('obra_id',obra.id).maybeSingle();
   if(limits.error)throw limits.error;
   const all=[];
   if(machinery)all.push(...(suppliedRows||[]).filter(r=>r.fecha>=from&&r.fecha<=through&&r.fecha<=today()).map(r=>({...r,id:`${r.equipo_id}:${r.fecha}`,trabajador:`${r.equipo_tipo||''} ${r.equipo_patente||r.equipo_id}`,monto_real:r.monto,fuente:r.origen_costo,estado_imputacion_partidas:r.version_imputacion?'Aprobada manualmente':'Pendiente de aprobación'})));
   else for(let offset=0;;offset+=1000){
    const result=await supabase.from('rrhh_costos_personal_vigentes').select('*').eq('empresa',company).eq('obra_id',obra.id).gte('fecha',from).lte('fecha',through).order('fecha',{ascending:false}).order('id').range(offset,offset+999);
    if(result.error)throw result.error;all.push(...result.data);if(result.data.length<1000)break;
   }
   if(serial===request.current){setRows(all.map(r=>({...r,fuera_periodo:outsideChargePeriod(r.fecha,limits.data)})));setPermissions(rights.data);setPeriod(limits.data||{});setPeriodFrom(limits.data?.desde||'');setPeriodUntil(limits.data?.hasta||'');}
  }catch(e){if(serial===request.current){setRows([]);setPermissions({});setError(e.message);}}
  finally{if(serial===request.current)setBusy(false);}
 },[company,obra.id,from,through,machinery,suppliedRows]);
 useEffect(()=>{setEditing(null);setWorkers([]);setBatch([]);load();return()=>{request.current++;};},[load]);
 const available=parts.filter(p=>!p.es_titulo && p.id);
 const filtered=rows.filter(r=>(filter==='Todas'||status(r)===filter)&&String(r.trabajador||'').toLocaleLowerCase().includes(search.toLocaleLowerCase()));
 const begin=r=>{setPartSearch('');setAction('distribute');setFocusRequest(n=>n+1);setBatch([]);setEditing(r);setReason('');setError('');setNotice('');let assigned=0;const list=r.obra_liquidaciones_partidas||[];setSelection(Object.fromEntries(list.map((p,i)=>{const value=i===list.length-1?100-assigned:Math.round(Number(p.factor ?? Number(p.monto_imputado)/Number(r.monto_real))*10000)/100;assigned+=value;return[p.partida_id,value.toFixed(2)];})));};
 const total=Object.values(selection).reduce((s,v)=>s+(Number(v)||0),0);
 const weight=(values=selection)=>{
  const selected=available.filter(p=>Object.hasOwn(values,p.id));
  const weights=selected.map(p=>Number(p.cantidad ?? p.cantidad_presupuestada)*Number(p.pu ?? p.costo_por_dia));
  if(!selected.length||weights.some(w=>!(w>0))){setError('Selecciona partidas con presupuesto total mayor a cero.');return;}
  const sum=weights.reduce((a,b)=>a+b,0);let assigned=0;
  setSelection(Object.fromEntries(selected.map((p,i)=>{const value=i===selected.length-1?100-assigned:Math.round(weights[i]/sum*10000)/100;assigned+=value;return[p.id,value.toFixed(2)];})));setError('');
 };
 const beginBatch=list=>{
  if(!list.length)return;
  begin(list[0]);setBatch(list);
  const ids=new Set(list.flatMap(r=>(r.obra_liquidaciones_partidas||[]).map(p=>String(p.partida_id))));
  if(ids.size)weight(Object.fromEntries([...ids].map(id=>[id,''])));
  else setSelection({});
 };
 const savePeriod=async()=>{
  if(inFlight.current)return;
  if(periodFrom&&periodUntil&&periodFrom>periodUntil){setError('El cierre no puede ser anterior al inicio.');return;}
  if(periodReason.trim().length<5){setError('Indica el motivo del cambio de período.');return;}
  inFlight.current=true;setSaving(true);setError('');
  try{
   const result=await supabase.rpc('guardar_periodo_cargos_obra',{p_empresa:company,p_obra:obra.id,p_desde:periodFrom||null,p_hasta:periodUntil||null,p_version:period.version||0,p_motivo:periodReason.trim()});
   if(result.error)throw result.error;
   setPeriodReason('');setEditing(null);setWorkers([]);await load();await onSaved?.();setNotice('Período de cargos actualizado para personal y maquinaria. El historial se conserva.');
  }catch(e){setError(e.message);}finally{setSaving(false);inFlight.current=false;}
 };
 const save=async()=>{
  if(inFlight.current||!editing)return;
  if(machinery&&(batch.length?batch:[editing]).some(r=>r.monto_real==null||String(r.monto_real).trim()===''||!Number.isFinite(Number(r.monto_real))||Number(r.monto_real)<0)){setError('Falta una tarifa válida en algún equipo. Una tarifa de $0 sí está permitida.');return;}
  if(action!=='exclude'&&(Math.abs(total-100)>0.000001||!Object.keys(selection).length||Object.values(selection).some(v=>!(Number(v)>0)))){setError('Los porcentajes deben ser positivos y sumar 100%.');return;}
  if(reason.trim().length<5){setError('Indica un motivo de al menos 5 caracteres.');return;}
  inFlight.current=true;setSaving(true);setError('');
  try{
   const targets=batch.length?batch:[editing];let confirmed=0;
   for(const row of targets){
    const result=await supabase.rpc(action==='exclude'?'excluir_cargo_maquinaria_obra':machinery?'guardar_imputacion_maquinaria_partidas':'guardar_imputacion_personal_partidas',{p_empresa:company,p_obra:obra.id,p_cargo:row.id,p_version:Number(row.version_imputacion)||0,p_monto:Number(row.monto_real),...(action==='exclude'?{}:{p_distribucion:Object.entries(selection).map(([id,porcentaje])=>({partida_id:Number(id),porcentaje:Number(porcentaje)}))}),p_motivo:reason.trim()});
    if(result.error){if(targets.length>1){setEditing(null);setBatch([]);setWorkers([]);await load();await onSaved?.();throw new Error(`${confirmed} de ${targets.length} guardados. Se detuvo el lote: ${result.error.message}. Actualiza y revisa antes de continuar.`);}throw result.error;}
    confirmed++;
   }
   setEditing(null);setBatch([]);setWorkers([]);await load();await onSaved?.();setNotice(action==='exclude'?'Cargos excluidos del costo de la obra. Se conserva el respaldo y puedes reactivarlos en Control de costos.':'Distribución guardada. Se conserva el costo total y queda registro del cambio.');
  }catch(e){setError(e.message||'No se pudo confirmar el guardado. Actualiza antes de volver a intentarlo.');}
  finally{inFlight.current=false;setSaving(false);}
 };
 const one=machinery?'equipo':'trabajador',many=machinery?'equipos':'trabajadores';
 const byKind=kind=>filtered.filter(r=>status(r)===kind);
 const pendingRows=byKind('Pendiente'),causes=[...new Set(pendingRows.map(statusLabel))].map(name=>({name,rows:pendingRows.filter(r=>statusLabel(r)===name)})).sort((a,b)=>sum(b.rows)-sum(a.rows));
 const activeCause=causes.some(c=>c.name===cause)?cause:null;
 const distributed=[...byKind('Automática'),...byKind('Manual')];
 const batchDays=new Set(batch.map(r=>r.fecha)).size;
 const shownParts=available.filter(p=>Object.hasOwn(selection,p.id)||String(p.partida||'').toLocaleLowerCase().includes(partSearch.toLocaleLowerCase()));
 const tiles=[
  ['Repartido a partidas',money(sum(distributed)),count(distributed.length,'cargo','cargos'),''],
  ['Por repartir',money(sum(pendingRows)),pendingRows.length?`${count(pendingRows.length,'cargo','cargos')} · ya ${pendingRows.length===1?'está':'están'} en el costo de la obra`:'Nada pendiente en este rango',pendingRows.length?'border-amber-300 bg-amber-50':''],
  ['Editado a mano',money(sum(byKind('Manual'))),count(byKind('Manual').length,'cargo','cargos'),''],
  ['Total del rango',money(sum(filtered)),count(filtered.length,'cargo','cargos'),''],
 ];
 const tone={Pendiente:'border-amber-300 bg-amber-50',Automática:'border-emerald-200 bg-emerald-50/60',Manual:'border-slate-200 bg-slate-50','Fuera de período':'border-slate-200 bg-slate-50'};
 const titles={Pendiente:'Por repartir · requieren revisión',Automática:'Ver automáticas · ya distribuidas',Manual:'Ver editadas y aprobadas','Fuera de período':'Ver historial fuera del período · no requiere revisión'};
 const regions={Pendiente:'Pendientes',Automática:'Automáticas',Manual:'Editadas y aprobadas','Fuera de período':'Fuera de período'};
 return <section className="space-y-4" aria-label={machinery?"Imputaciones de maquinaria":"Imputaciones de personal"}>
  <div><h3 className="text-lg font-black text-slate-900">{machinery?"Imputaciones de maquinaria":"Imputaciones de personal"}</h3><p className="mt-1 text-xs text-slate-600">{machinery?"Reparto del cargo diario de cada equipo entre las partidas de la obra. No modifica el costo ni confirma el uso del equipo.":"Reparto del costo diario de cada persona entre las partidas de la obra. Se hace solo según los avances del día; aquí se revisa lo que no se pudo repartir. No cambia sueldos ni el costo total."}</p></div>
  <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-3 text-xs">
   <label>Desde<input aria-label="Imputaciones desde" type="date" value={from} onChange={e=>setFrom(e.target.value)} className="block rounded-lg border border-slate-300 p-2"/></label>
   <label>Hasta<input aria-label="Imputaciones hasta" type="date" value={through} onChange={e=>setThrough(e.target.value)} className="block rounded-lg border border-slate-300 p-2"/></label>
   <label>Estado<select aria-label="Estado" value={filter} onChange={e=>setFilter(e.target.value)} className="block rounded-lg border border-slate-300 p-2">{['Todas','Automática','Pendiente','Manual','Fuera de período'].map(v=><option key={v}>{v}</option>)}</select></label>
   <label className="min-w-[9rem] flex-1">{machinery?"Equipo":"Trabajador"}<input value={search} onChange={e=>setSearch(e.target.value)} className="block w-full rounded-lg border border-slate-300 p-2" placeholder="Buscar por nombre"/></label>
   <button type="button" onClick={()=>machinery?onSaved?.():load()} disabled={busy||saving} className="rounded-lg border border-slate-300 px-3 py-2 font-bold text-indigo-900">Actualizar</button>
  </div>
  <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{tiles.map(([label,value,note,extra])=><div key={label} className={`rounded-2xl border border-slate-200 bg-white p-4 ${extra}`}><p className="text-xs text-slate-500">{label}</p><p className="mt-1 text-xl font-black tabular-nums text-slate-900">{value}</p><p className="mt-1 text-[11px] text-slate-500">{note}</p></div>)}</div>
  {error&&<p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}{notice&&<p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm">{notice}</p>}
  {machinery&&rows.some(r=>r.monto_real==null)&&<p className="rounded-lg bg-amber-50 p-3 text-sm">Hay equipos sin tarifa. Corrige sus tarifas antes de imputar; sus montos no están incluidos en el total.</p>}
  {editing&&<div ref={editorRef} tabIndex={-1} style={{scrollMarginTop:24}} className="space-y-3 rounded-2xl border-2 border-indigo-300 bg-white p-4 shadow-lg" role="region" aria-label={machinery?'Editar distribución de maquinaria':'Editar distribución de personal'}>
   <h4 className="font-bold">{action==='exclude'?'No cargar a obra':status(editing)==='Pendiente'?'Aprobar':'Editar'} · {batch.length>1?count(batch.length,'cargo','cargos'):`${editing.trabajador} · ${dayTitle(editing.fecha)}`} · {money(batch.length?sum(batch):editing.monto_real)}</h4>
   {batch.length>0&&<p className="rounded-lg bg-indigo-50 p-3 text-sm">Distribución para {batch.length} {many} {batchDays>1?`en ${batchDays} días`:`del ${editing.fecha}`} · {money(sum(batch))}. Se aplica el mismo porcentaje a cada costo individual. Selecciona las partidas a aprobar; no se asignan partidas supuestas.</p>}
   <fieldset disabled={saving} className="space-y-2">{machinery&&<div className="flex flex-wrap gap-2"><button type="button" aria-pressed={action==='distribute'} onClick={()=>setAction('distribute')} className="rounded-lg border px-3 py-2 text-sm aria-pressed:border-indigo-900 aria-pressed:bg-indigo-900 aria-pressed:text-white">Distribuir a partidas</button><button type="button" aria-pressed={action==='exclude'} onClick={()=>setAction('exclude')} className="rounded-lg border border-rose-300 px-3 py-2 text-sm text-rose-900 aria-pressed:bg-rose-700 aria-pressed:text-white">No cargar a obra</button></div>}{action==='exclude'&&<p className="rounded-lg bg-rose-50 p-3 text-rose-900">Se excluirán del costo de esta obra únicamente los equipos y fechas seleccionados. No se eliminan reportes ni tarifas, ni se detienen cargos de otros días. Revisa el motivo y confirma.</p>}{action!=='exclude'&&<><legend className="mb-2 text-xs">Selecciona partidas y distribuye el 100% del costo.</legend>
   <div className="flex flex-wrap items-center gap-2"><button type="button" onClick={()=>weight()} className="rounded-lg border border-indigo-300 px-3 py-2 text-xs font-bold text-indigo-900">Ponderar según presupuesto</button><button type="button" onClick={()=>weight(Object.fromEntries(available.map(p=>[p.id,''])))} className="rounded-lg border border-indigo-300 px-3 py-2 text-xs font-bold text-indigo-900">Seleccionar todas las partidas y ponderar</button><strong className={`ml-auto rounded-full px-3 py-1 text-sm tabular-nums ${Math.abs(total-100)<0.000001?'bg-emerald-100 text-emerald-900':'bg-amber-100 text-amber-900'}`}>Total: {total.toFixed(2)}%</strong></div>
   {available.length>8&&<input type="search" aria-label="Buscar partida" placeholder="Buscar partida…" value={partSearch} onChange={e=>setPartSearch(e.target.value)} className="block w-full rounded-lg border border-slate-300 p-2 text-sm"/>}
   <div className="max-h-80 space-y-1 overflow-y-auto pr-1">{shownParts.map(p=><div key={p.id} className={`flex flex-wrap items-center gap-3 rounded-lg p-2 text-sm ${Object.hasOwn(selection,p.id)?'bg-indigo-50':'bg-slate-50'}`}><label className="min-w-0 flex-1 break-words"><input type="checkbox" checked={Object.hasOwn(selection,p.id)} onChange={e=>setSelection(old=>{const next={...old};if(e.target.checked)next[p.id]='';else delete next[p.id];return next;})}/> {p.partida}</label>{Object.hasOwn(selection,p.id)&&<label className="text-xs">Porcentaje<input aria-label={`Porcentaje ${p.partida}`} type="number" min="0.01" max="100" step="0.01" value={selection[p.id]} onChange={e=>setSelection(old=>({...old,[p.id]:e.target.value}))} className="ml-2 w-24 rounded border border-slate-300 p-2"/>%</label>}</div>)}{!shownParts.length&&<p className="p-2 text-xs text-slate-500">Ninguna partida coincide con la búsqueda.</p>}</div></>}
   <label className="block text-xs font-bold">Motivo de la aprobación o edición<textarea maxLength={1000} value={reason} onChange={e=>setReason(e.target.value)} className="mt-1 block w-full rounded-lg border border-slate-300 p-2 font-normal"/></label>
   <div className="flex flex-wrap gap-2"><button type="button" onClick={save} className="rounded-lg bg-indigo-900 px-4 py-2 text-sm font-bold text-white">{saving?'Guardando…':action==='exclude'?'Confirmar no cargar a obra':status(editing)==='Pendiente'?'Aprobar distribución':'Guardar cambios'}</button><button type="button" onClick={()=>setEditing(null)} className="rounded-lg border px-4 py-2 text-sm">Cancelar</button></div></fieldset>
  </div>}
  {busy?<p role="status">Cargando imputaciones…</p>:<div className="space-y-4">{['Pendiente','Automática','Manual','Fuera de período'].map(kind=>{
   const all=byKind(kind);if(!all.length)return null;
   const section=kind==='Pendiente'&&activeCause?all.filter(r=>statusLabel(r)===activeCause):all;
   const days=[...new Set(section.map(r=>r.fecha))].sort().reverse();
   const allowed=kind!=='Fuera de período'&&(kind==='Pendiente'?permissions.aprobar:permissions.editar);
   return <section key={kind} aria-label={regions[kind]} className={`rounded-2xl border-2 p-4 ${tone[kind]}`}><details open={kind==='Pendiente'}><summary className="cursor-pointer text-sm font-bold text-slate-900">{titles[kind]} · {count(all.length,'cargo','cargos')} · {money(sum(all))}</summary><div className="mt-4 space-y-3">
    {kind==='Pendiente'&&<div className="space-y-2" role="group" aria-label="Pendientes por causa"><div className="flex flex-wrap gap-2">{causes.length>1&&<button type="button" aria-pressed={!activeCause} onClick={()=>setCause(null)} className="rounded-full border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold aria-pressed:border-indigo-900 aria-pressed:bg-indigo-900 aria-pressed:text-white">Todas las causas</button>}{causes.map(c=><button type="button" key={c.name} aria-pressed={causes.length===1||activeCause===c.name} onClick={()=>setCause(activeCause===c.name?null:c.name)} className="rounded-full border border-slate-300 bg-white px-3 py-1.5 text-left text-xs font-bold aria-pressed:border-indigo-900 aria-pressed:bg-indigo-900 aria-pressed:text-white">{capital(c.name)} · {c.rows.length} · {money(sum(c.rows))}</button>)}</div>
     {allowed&&(activeCause||causes.length===1)&&section.length>1&&<button type="button" disabled={saving} onClick={()=>{setWorkers(section.map(r=>r.id));beginBatch(section);}} className="rounded-lg bg-indigo-900 px-4 py-2 text-xs font-bold text-white disabled:opacity-40">Repartir juntos los {section.length} cargos de esta causa</button>}</div>}
    {days.map(day=>{
    const daily=section.filter(r=>r.fecha===day),chosen=daily.filter(r=>workers.includes(r.id));
    return <div key={day} className="space-y-2 rounded-xl border border-slate-200 bg-white p-3"><div className="flex flex-wrap items-center justify-between gap-2"><h5 className="font-bold text-slate-900">{dayTitle(day)} <span className="font-normal text-slate-500">· {count(daily.length,one,many)}</span></h5><b className="tabular-nums">{money(sum(daily))}</b></div>{allowed&&<div className="flex flex-wrap items-center gap-3 text-sm"><label><input type="checkbox" aria-label={`Seleccionar todos ${kind} ${day}`} disabled={saving} checked={chosen.length===daily.length} onChange={e=>{setWorkers(old=>e.target.checked?[...new Set([...old,...daily.map(r=>r.id)])]:old.filter(id=>!daily.some(r=>r.id===id)));if(e.target.checked)beginBatch(daily);else {setEditing(null);setBatch([]);}}}/> Seleccionar todos los {many} del día</label><button type="button" disabled={!chosen.length||saving} onClick={()=>beginBatch(chosen)} className="rounded-lg border border-indigo-300 px-3 py-2 text-xs font-bold text-indigo-900 disabled:opacity-40">Distribuir seleccionados ({chosen.length})</button>{machinery&&<button type="button" disabled={!chosen.length||saving} onClick={()=>{beginBatch(chosen);setAction('exclude');}} className="rounded-lg border border-rose-300 px-3 py-2 text-xs font-bold text-rose-900 disabled:opacity-40">No cargar seleccionados a obra</button>}</div>}
{daily.map(r=><div key={r.id} className="flex items-start gap-2">{allowed&&<input className="mt-3.5" type="checkbox" aria-label={`Seleccionar ${r.trabajador} ${r.fecha}`} disabled={saving} checked={workers.includes(r.id)} onChange={e=>{setEditing(null);setBatch([]);setWorkers(old=>e.target.checked?[...old,r.id]:old.filter(id=>id!==r.id));}}/>}<details className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white p-3"><summary className="cursor-pointer text-sm"><strong className="break-words">{r.trabajador}</strong><span className="ml-2 tabular-nums">{money(r.monto_real)}</span><span className={`ml-2 inline-block rounded-full px-2 py-0.5 text-[11px] font-bold ${kind==='Pendiente'?'bg-amber-100 text-amber-900':kind==='Automática'?'bg-emerald-100 text-emerald-900':'bg-slate-200 text-slate-700'}`}>{capital(statusLabel(r))}</span></summary><div className="mt-3 space-y-2 text-xs"><p>{r.estado_imputacion_partidas}</p>{(r.obra_liquidaciones_partidas||[]).map(p=><p key={p.partida_id} className="rounded-lg bg-slate-50 p-2">{p.partida} · {money(p.monto_imputado)} · {(Number(p.factor ?? p.monto_imputado/r.monto_real)*100).toFixed(2)}%{p.criterio?<span className="block text-slate-500">{p.criterio}</span>:null}</p>)}
   {(status(r)!=='Fuera de período'&&(status(r)==='Pendiente'?permissions.aprobar:permissions.editar))&&<button type="button" onClick={()=>begin(r)} disabled={saving} className="rounded-lg border border-indigo-300 px-3 py-2 font-bold text-indigo-900">{status(r)==='Pendiente'?'Revisar y aprobar':'Editar imputación'}</button>}
   <h5 className="font-bold">Historial</h5><p>Origen: {r.fuente}. {Number(r.version_imputacion)>0?'Distribución manual vigente.':'Cálculo automático vigente según los reportes y presupuesto.'}</p>{(r.historial_imputacion||[]).map((h,i)=><div key={i} className="rounded-lg border p-2"><p>{new Date(h.fecha).toLocaleString('es-CL',{timeZone:'America/Santiago'})} · {h.responsable||'Usuario autorizado'} · {h.accion}</p><p>{h.motivo}</p><p>Anterior: {(h.anterior||[]).map(p=>`${p.partida} (${p.porcentaje ?? (Number(p.factor)||0)*100}%)`).join(' · ')||'Sin distribución'}</p><p>Nueva: {(h.nueva||[]).map(p=>`${p.partida} (${p.porcentaje}%)`).join(' · ')}</p></div>)}</div></details></div>)}</div>;
   })}</div></details></section>;
  })}{!filtered.length&&<p className="rounded-xl border bg-white p-4 text-sm">No hay cargos para este rango y filtro.</p>}</div>}
  <p className="text-xs text-slate-500">Solo Administrador de Empresa y Administrador de Contratos pueden editar o aprobar.</p>
  <details className="rounded-xl border border-slate-200 bg-white p-4"><summary className="cursor-pointer text-sm font-bold">Período de cargos de la obra · Personal y maquinaria · {period.desde||'Sin inicio definido'} → {period.hasta||'Sin cierre definido'}</summary><p className="my-3 text-xs">Fechas inclusivas, compartidas por ambos módulos. Desde el día siguiente al cierre no se generan cargos automáticos de maquinaria ni nuevos cargos automáticos de personal para esta obra. El historial, los reportes reales, las confirmaciones y las nóminas existentes no se borran: fuera del período se muestran separados, sin pendientes de revisión. No modifica contratos de arriendo ni remuneraciones. Dejar una fecha vacía elimina ese límite.</p><fieldset disabled={saving||!permissions.editar||!permissions.aprobar} className="flex flex-wrap items-end gap-3 text-xs"><label>Inicio de cargos<input type="date" value={periodFrom} onChange={e=>setPeriodFrom(e.target.value)} className="block rounded-lg border p-2"/></label><label>Cierre de cargos (último día)<input type="date" value={periodUntil} onChange={e=>setPeriodUntil(e.target.value)} className="block rounded-lg border p-2"/></label><label>Motivo del cambio de período<input maxLength={1000} value={periodReason} onChange={e=>setPeriodReason(e.target.value)} className="block rounded-lg border p-2"/></label><button type="button" onClick={savePeriod} className="rounded-lg bg-indigo-900 px-3 py-2 text-white">Guardar período de cargos</button></fieldset>{period.historial?.length>0&&<details className="mt-3"><summary>Historial de períodos</summary>{period.historial.map((h,i)=><p key={i} className="mt-2 text-xs">{new Date(h.fecha).toLocaleString('es-CL')} · {h.desde||'Sin inicio'} → {h.hasta||'Sin cierre'} · {h.motivo}</p>)}</details>}</details>
 </section>;
}
