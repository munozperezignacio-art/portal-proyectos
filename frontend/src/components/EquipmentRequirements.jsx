import React,{useMemo,useState} from 'react';
import {supabase} from '../supabaseClient';
import {requirementChanges,requirementDraft,todayInChile} from '../utils/equipmentRequirements';

const NO_WORK='Sin obra asignada';

// Selección masiva de qué equipos exigen reporte diario y checklist, agrupados por obra.
export default function EquipmentRequirements({company,equipment=[],canEdit=false,onSaved}) {
  const [draft,setDraft]=useState({});
  const [showUnassigned,setShowUnassigned]=useState(false);
  const [saving,setSaving]=useState(false);
  const [message,setMessage]=useState(null);
  const today=todayInChile();
  const current=item=>draft[item.id]||requirementDraft(item);
  const patch=(items,next)=>{setMessage(null);setDraft(prev=>{const copy={...prev};for(const item of items){const base=copy[item.id]||requirementDraft(item);copy[item.id]={...base,...(typeof next==='function'?next(base):next)};}return copy;});};
  const groups=useMemo(()=>{
    const map=new Map();
    for(const item of equipment){const key=item.obra_nombre||NO_WORK;if(!map.has(key))map.set(key,[]);map.get(key).push(item);}
    return [...map.entries()].map(([work,items])=>({work,items:items.sort((a,b)=>String(a.patente).localeCompare(String(b.patente),'es',{numeric:true}))}))
      .sort((a,b)=>(a.work===NO_WORK)-(b.work===NO_WORK)||a.work.localeCompare(b.work,'es'));
  },[equipment]);
  const changes=requirementChanges(equipment,draft,today);
  const required=equipment.filter(item=>{const value=current(item);return value.reporte||value.checklist;}).length;
  const visible=groups.filter(group=>group.work!==NO_WORK||showUnassigned);
  const unassigned=groups.find(group=>group.work===NO_WORK)?.items.length||0;

  const save=async()=>{
    if(!canEdit||!changes.length)return;
    setSaving(true);setMessage(null);
    const failed=[];
    for(const change of changes){
      const {error}=await supabase.from('inventario_maquinaria').update(change.payload).eq('id',change.id).eq('empresa',company);
      if(error)failed.push(change.patente);
    }
    setSaving(false);
    if(failed.length)setMessage({error:true,text:`No se pudo guardar: ${failed.join(', ')}. Revisa tus permisos e intenta de nuevo.`});
    else{setDraft({});setMessage({text:`Cambios guardados en ${changes.length} ${changes.length===1?'equipo':'equipos'}. Rigen desde el próximo aviso de las 11:00.`});}
    onSaved?.();
  };

  const box='h-5 w-5 accent-blue-900 disabled:opacity-50';
  return <section aria-label="Exigencias de registro" className="space-y-4">
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <h3 className="text-base font-extrabold text-slate-900">Reporte y checklist obligatorios</h3>
      <p className="mt-1 text-xs leading-relaxed text-slate-500">Marca qué equipos deben registrar reporte diario y checklist. Solo los equipos marcados aparecen en el correo de pendientes de las 11:00. Al desmarcar un equipo, deja de informarse junto con todo su historial.</p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-950">{required} de {equipment.length} equipos exigen registro</span>
        {unassigned>0&&<label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-600"><input type="checkbox" checked={showUnassigned} onChange={e=>setShowUnassigned(e.target.checked)} className="h-4 w-4 accent-blue-900"/>Mostrar {unassigned} equipos sin obra</label>}
      </div>
    </div>
    {!visible.length&&<p className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">No hay equipos asignados a obras.</p>}
    {visible.map(group=>{
      const values=group.items.map(current);
      const all=key=>values.every(value=>value[key]);
      const marked=group.items.filter(item=>{const value=current(item);return value.reporte||value.checklist;});
      return <article key={group.work} aria-label={group.work} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <header className="flex flex-wrap items-center justify-between gap-2 bg-slate-900 px-4 py-3 text-white">
          <div><h4 className="text-sm font-extrabold">{group.work}</h4><p className="text-[11px] text-slate-300">{marked.length} de {group.items.length} equipos exigen registro</p></div>
          {canEdit&&<div className="flex flex-wrap gap-2">
            <button type="button" onClick={()=>patch(group.items,{reporte:true,checklist:true})} className="rounded-lg bg-white/10 px-3 py-2 text-[11px] font-bold hover:bg-white/20">Exigir todos</button>
            <button type="button" onClick={()=>patch(group.items,{reporte:false,checklist:false})} className="rounded-lg bg-white/10 px-3 py-2 text-[11px] font-bold hover:bg-white/20">No exigir ninguno</button>
            <button type="button" disabled={!marked.length} title="Deja de informar los días anteriores a hoy" onClick={()=>patch(marked,{desde:today})} className="rounded-lg bg-white/10 px-3 py-2 text-[11px] font-bold hover:bg-white/20 disabled:opacity-40">Exigir desde hoy</button>
          </div>}
        </header>
        <div className="grid grid-cols-[1fr_auto_auto] items-center gap-x-4 border-b border-slate-200 bg-slate-50 px-4 py-2 text-[10px] font-extrabold uppercase tracking-wide text-slate-500 sm:grid-cols-[1fr_5rem_5rem_10rem]">
          <span>Equipo</span>
          <label className="flex cursor-pointer flex-col items-center gap-1">Reporte<input type="checkbox" aria-label={`Reporte en todos los equipos de ${group.work}`} disabled={!canEdit} checked={all('reporte')} onChange={e=>patch(group.items,{reporte:e.target.checked})} className={box}/></label>
          <label className="flex cursor-pointer flex-col items-center gap-1">Checklist<input type="checkbox" aria-label={`Checklist en todos los equipos de ${group.work}`} disabled={!canEdit} checked={all('checklist')} onChange={e=>patch(group.items,{checklist:e.target.checked})} className={box}/></label>
          <span className="hidden sm:block">Exigir desde</span>
        </div>
        <ul className="divide-y divide-slate-100">{group.items.map(item=>{
          const value=current(item),on=value.reporte||value.checklist;
          return <li key={item.id} className="grid grid-cols-[1fr_auto_auto] items-center gap-x-4 gap-y-2 px-4 py-3 sm:grid-cols-[1fr_5rem_5rem_10rem]">
            <div className="min-w-0"><p className="text-sm font-extrabold text-slate-900">{item.patente}</p><p className="truncate text-xs text-slate-500">{item.tipo}</p></div>
            <span className="flex w-12 justify-center sm:w-auto"><input type="checkbox" aria-label={`Reporte obligatorio ${item.patente}`} disabled={!canEdit} checked={value.reporte} onChange={e=>patch([item],{reporte:e.target.checked})} className={box}/></span>
            <span className="flex w-12 justify-center sm:w-auto"><input type="checkbox" aria-label={`Checklist obligatorio ${item.patente}`} disabled={!canEdit} checked={value.checklist} onChange={e=>patch([item],{checklist:e.target.checked})} className={box}/></span>
            {on?<label className="col-span-3 flex items-center gap-2 text-[11px] font-bold text-slate-500 sm:col-span-1"><span className="sm:hidden">Exigir desde</span><input type="date" aria-label={`Exigir desde ${item.patente}`} disabled={!canEdit} max={today} value={value.desde||today} onChange={e=>patch([item],{desde:e.target.value})} className="w-full rounded-lg border border-slate-300 bg-white p-2 text-xs text-slate-900"/></label>:<span className="hidden text-xs text-slate-400 sm:block">No se exige</span>}
          </li>;
        })}</ul>
      </article>;
    })}
    {message&&<p role="status" className={`rounded-xl border p-3 text-sm font-bold ${message.error?'border-rose-200 bg-rose-50 text-rose-800':'border-emerald-200 bg-emerald-50 text-emerald-800'}`}>{message.text}</p>}
    {canEdit?<div className="sticky bottom-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-lg">
      <span className="text-xs font-bold text-slate-600">{changes.length?`${changes.length} ${changes.length===1?'equipo con cambios':'equipos con cambios'} sin guardar`:'Sin cambios pendientes'}</span>
      <div className="flex gap-2">
        <button type="button" disabled={!changes.length||saving} onClick={()=>{setDraft({});setMessage(null);}} className="rounded-xl border border-slate-300 px-4 py-3 text-xs font-bold text-slate-700 disabled:opacity-40">Descartar</button>
        <button type="button" disabled={!changes.length||saving} onClick={save} className="rounded-xl bg-primary px-4 py-3 text-xs font-bold text-white disabled:opacity-40">{saving?'Guardando...':'Guardar cambios'}</button>
      </div>
    </div>:<p className="text-xs text-slate-500">Tu perfil solo puede ver esta configuración.</p>}
  </section>;
}
