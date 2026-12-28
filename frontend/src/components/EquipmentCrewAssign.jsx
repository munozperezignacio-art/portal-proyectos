import React,{useState} from 'react';
import {supabase} from '../supabaseClient';
const todayCl=()=>new Date().toLocaleDateString('en-CA',{timeZone:'America/Santiago'});
// Asigna a una cuadrilla los equipos elegidos en el listado de maquinaria de la obra.
export default function EquipmentCrewAssign({selected,crews,company,obra,onClear,onSaved}){
 const [open,setOpen]=useState(false),[crew,setCrew]=useState(''),[from,setFrom]=useState(todayCl),[reason,setReason]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 if(!selected.length)return null;
 const label=m=>[m.tipo,m.patente].filter(Boolean).join(' ')||`Equipo ${m.id}`;
 const start=()=>{setCrew('');setFrom(todayCl());setReason('');setError('');setOpen(true);};
 const save=async e=>{
  e.preventDefault();if(busy)return;
  if(!crew){setError('Elige una cuadrilla o la opción de quitar.');return;}
  if(reason.trim().length<5){setError('Indica un motivo de al menos 5 caracteres.');return;}
  setBusy(true);setError('');
  try{
   const {error:failure}=await supabase.rpc('asignar_equipos_cuadrilla',{p_empresa:company,p_obra:obra.id,p_equipos:selected.map(m=>Number(m.id)),p_cuadrilla:crew==='none'?null:Number(crew),p_desde:from,p_motivo:reason.trim()});
   if(failure)throw failure;
   const name=crews.find(c=>String(c.id)===crew)?.nombre;
   setOpen(false);await onSaved(crew==='none'?`${selected.length===1?'Equipo quitado':`${selected.length} equipos quitados`} de su cuadrilla desde ${from}.`:`${selected.length===1?'Equipo asignado':`${selected.length} equipos asignados`} a ${name} desde ${from}. Su cargo diario se reparte según los avances de esa cuadrilla.`);
  }catch(failure){setError(failure.message||'No se pudo guardar la asignación.');}finally{setBusy(false);}
 };
 return <>
  <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-slate-900 px-4 py-3 text-sm text-white" role="group" aria-label="Equipos seleccionados">
   <span className="w-full font-bold sm:w-auto sm:min-w-0 sm:flex-1">{selected.length===1?'1 equipo seleccionado':`${selected.length} equipos seleccionados`}</span>
   <button type="button" onClick={start} className="rounded-lg bg-white px-3 py-2 text-xs font-bold text-slate-900">Asignar a cuadrilla</button>
   <button type="button" onClick={onClear} className="rounded-lg px-2 py-2 text-xs underline">Quitar selección</button>
  </div>
  {open&&<div className="fixed inset-0 z-[9999] flex items-center justify-center overflow-y-auto bg-slate-900/60 p-3">
   <form onSubmit={save} role="dialog" aria-modal="true" aria-label="Asignar equipos a cuadrilla" className="max-h-[92dvh] w-full max-w-md space-y-4 overflow-y-auto rounded-2xl bg-white p-5 text-sm shadow-2xl">
    <div className="flex items-start justify-between gap-3"><div><h3 className="text-base font-black text-slate-900">Asignar a cuadrilla</h3><p className="mt-1 text-xs text-slate-600">El cargo diario de cada equipo se repartirá entre las partidas donde su cuadrilla reporte avance. Un equipo está en una sola cuadrilla de la obra a la vez.</p></div><button type="button" aria-label="Cerrar asignación" disabled={busy} onClick={()=>setOpen(false)} className="rounded-lg border border-slate-300 px-2 py-1">✕</button></div>
    <ul className="max-h-32 space-y-1 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">{selected.map(m=><li key={m.id} className="font-semibold text-slate-800">{label(m)}</li>)}</ul>
    {error&&<p role="alert" className="rounded-lg bg-rose-50 p-3 text-xs text-rose-800">{error}</p>}
    <label className="block text-xs font-bold text-slate-700">Cuadrilla
     <select aria-label="Cuadrilla para los equipos" value={crew} onChange={e=>setCrew(e.target.value)} disabled={busy} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm font-normal"><option value="">Seleccionar…</option>{crews.map(c=><option key={c.id} value={c.id}>{c.nombre}{c.especialidad?` · ${c.especialidad}`:''}</option>)}<option value="none">Quitar de su cuadrilla</option></select>
    </label>
    {!crews.length&&<p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-900">Esta obra aún no tiene cuadrillas. Créalas en Equipo, pestaña Cuadrillas.</p>}
    <label className="block text-xs font-bold text-slate-700">Desde
     <input aria-label="Asignar desde" required type="date" max={todayCl()} value={from} onChange={e=>setFrom(e.target.value)} disabled={busy} className="mt-1 block w-full rounded-lg border border-slate-300 p-2.5 text-sm font-normal"/>
     <span className="mt-1 block font-normal text-slate-500">Una fecha anterior recalcula el reparto de esos días. No cambia cargos, tarifas ni lo aprobado a mano.</span>
    </label>
    <label className="block text-xs font-bold text-slate-700">Motivo
     <input aria-label="Motivo de la asignación" required minLength={5} maxLength={1000} value={reason} onChange={e=>setReason(e.target.value)} disabled={busy} className="mt-1 block w-full rounded-lg border border-slate-300 p-2.5 text-sm font-normal"/>
    </label>
    <div className="flex gap-2"><button type="submit" disabled={busy} className="flex-1 rounded-lg bg-indigo-900 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">{busy?'Guardando…':'Guardar asignación'}</button><button type="button" disabled={busy} onClick={()=>setOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm">Cancelar</button></div>
   </form>
  </div>}
 </>;
}
