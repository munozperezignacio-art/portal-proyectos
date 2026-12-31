import React, {useState} from 'react';
import {supabase} from '../supabaseClient';

const fmt=d=>d?String(d).slice(0,10).split('-').reverse().join('/'):'';
const empty={fecha:'',modo:'horas',desde:'',hasta:'',horas:'1',otra:'',jornada:'9',detalle:''};

// Días compensados de la obra (interferiados): una fecha hábil que no se trabaja y se
// recupera hora por hora. Su sueldo se reparte en los demás días y la recuperación no
// se costea como hora extra.
export default function CompensatedDays({obra,company,canEdit,days=[],onChanged}) {
 const [open,setOpen]=useState(false),[form,setForm]=useState(empty),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const set=(key,value)=>setForm(f=>({...f,[key]:value}));
 const save=async event=>{
  event.preventDefault();
  const byDate=form.modo==='fecha';
  const desde=byDate?form.otra:form.desde,hasta=byDate?form.otra:form.hasta,horas=Number(byDate?form.jornada:form.horas);
  if(!form.fecha||!desde||!hasta||hasta<desde)return setMessage('Revisa las fechas.');
  if(!(horas>0&&horas<=24))return setMessage('Las horas deben estar entre 0 y 24.');
  if(byDate&&form.otra===form.fecha)return setMessage('La fecha de recuperación debe ser distinta del día compensado.');
  setBusy(true);setMessage('');
  const {data:auth}=await supabase.auth.getUser();
  const {error}=await supabase.from('obra_dias_compensados').insert({empresa:company,obra_id:obra.id,fecha:form.fecha,recupera_desde:desde,recupera_hasta:hasta,horas_por_dia:horas,detalle:form.detalle.trim()||null,creado_por:auth?.user?.id});
  setBusy(false);
  if(error)return setMessage(error.code==='23505'?'Ese día ya está registrado como compensado.':`No fue posible registrar: ${error.message}`);
  setForm(empty);setMessage('Día compensado registrado. El costo de personal se recalculó.');await onChanged?.();
 };
 const remove=async item=>{
  if(!confirm(`¿Eliminar el día compensado del ${fmt(item.fecha)}? El costo de personal se recalcula.`))return;
  setBusy(true);
  const {error}=await supabase.from('obra_dias_compensados').delete().eq('id',item.id).eq('empresa',company).eq('obra_id',obra.id);
  setBusy(false);setMessage(error?`No fue posible eliminar: ${error.message}`:'Día compensado eliminado. El costo de personal se recalculó.');
  if(!error)await onChanged?.();
 };
 const how=d=>d.recupera_desde===d.recupera_hasta?`trabajando el ${fmt(d.recupera_desde)} (${Number(d.horas_por_dia)} h)`:`con ${Number(d.horas_por_dia)} h por día del ${fmt(d.recupera_desde)} al ${fmt(d.recupera_hasta)}`;
 const input='mt-1 w-full rounded border border-slate-300 bg-white p-2';
 return <section className="rounded-2xl border border-slate-200 bg-white p-4 text-sm">
  <div className="flex flex-wrap items-center justify-between gap-2">
   <div><h4 className="font-bold text-slate-900">Días compensados · {days.length}</h4><p className="text-xs text-slate-500">Días hábiles que la obra no trabaja y recupera hora por hora, como un interferiado. Su sueldo se reparte en los demás días y las horas de recuperación no se cobran como extra.</p></div>
   <button type="button" onClick={()=>setOpen(v=>!v)} aria-expanded={open} className="shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700">{open?'Cerrar':days.length?'Ver o agregar':'Agregar día compensado'}</button>
  </div>
  {open&&<div className="mt-3 space-y-3">
   {days.length>0&&<ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">{days.map(d=><li key={d.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"><span><b>{fmt(d.fecha)}</b> no se trabaja · se recupera {how(d)}{d.detalle?` · ${d.detalle}`:''}</span>{canEdit&&<button type="button" disabled={busy} onClick={()=>remove(d)} className="rounded border border-slate-300 px-2 py-1 font-bold text-rose-700">Eliminar</button>}</li>)}</ul>}
   {canEdit?<form onSubmit={save} className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
    <label className="font-bold">Día que no se trabaja<input type="date" required value={form.fecha} onChange={e=>set('fecha',e.target.value)} className={input}/></label>
    <label className="font-bold">Cómo se recupera<select value={form.modo} onChange={e=>set('modo',e.target.value)} className={input}><option value="horas">Con horas en otros días</option><option value="fecha">Trabajando otra fecha</option></select></label>
    {form.modo==='horas'?<>
     <label className="font-bold">Se recupera desde<input type="date" required value={form.desde} onChange={e=>setForm(f=>({...f,desde:e.target.value,hasta:f.hasta&&f.hasta>=e.target.value?f.hasta:e.target.value}))} className={input}/></label>
     <label className="font-bold">Hasta<input type="date" required value={form.hasta} min={form.desde} onChange={e=>set('hasta',e.target.value)} className={input}/></label>
     <label className="font-bold">Horas de recuperación por día<input type="number" required min="0.25" max="24" step="0.25" value={form.horas} onChange={e=>set('horas',e.target.value)} className={input}/></label>
    </>:<>
     <label className="font-bold">Fecha en que se recupera<input type="date" required value={form.otra} onChange={e=>set('otra',e.target.value)} className={input}/></label>
     <label className="font-bold">Horas de esa jornada<input type="number" required min="0.25" max="24" step="0.25" value={form.jornada} onChange={e=>set('jornada',e.target.value)} className={input}/></label>
    </>}
    <label className="font-bold sm:col-span-2">Detalle<input value={form.detalle} maxLength={300} onChange={e=>set('detalle',e.target.value)} placeholder="Opcional, por ejemplo: interferiado" className={input}/></label>
    <div className="sm:col-span-2 lg:col-span-4"><button disabled={busy} className="rounded-lg bg-indigo-900 px-4 py-2 font-bold text-white disabled:opacity-60">{busy?'Guardando…':'Guardar día compensado'}</button></div>
   </form>:<p className="text-xs text-slate-500">Necesitas permiso de edición de imputaciones para registrar días compensados.</p>}
  </div>}
  {message&&<p role="status" className="mt-3 rounded-xl bg-blue-50 p-3 text-xs font-bold text-blue-900">{message}</p>}
 </section>;
}
