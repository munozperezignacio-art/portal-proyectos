import React,{useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {supabase} from '../supabaseClient';
import {costStateLabel,costTotals} from '../utils/costControl';
import WorkPersonnelAllocations from './WorkPersonnelAllocations';
const money=n=>n==null?'Tarifa pendiente':Number(n).toLocaleString('es-CL',{style:'currency',currency:'CLP',maximumFractionDigits:0});
export default function MachineryCostControl({rows,periods,sharedDays=[],decisions=[],obra,company,canEdit,onSaved,parts=[],user}){
 const today=new Date().toLocaleDateString('en-CA',{timeZone:'America/Santiago'});
 const [month,setMonth]=useState(today.slice(0,7)),[edit,setEdit]=useState(null),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const reactivationDialog=useRef(null);
 useEffect(()=>{if(edit?.tipo==='restablecer'&&!reactivationDialog.current?.open)reactivationDialog.current?.showModal();},[edit]);
 const visible=rows.filter(r=>r.fecha.startsWith(month)),totals=costTotals(visible,today);
 const [offDate,setOffDate]=useState(today),[offPeriod,setOffPeriod]=useState('');
 const assignments=periods.filter(p=>String(p.obra_id)===String(obra.id)&&p.desde<=offDate&&(!p.hasta||p.hasta>offDate));
 async function endAssignment(){
  if(busy||!canEdit||!assignments.some(p=>String(p.id)===offPeriod)||!window.confirm('¿Cerrar esta asignación desde la fecha indicada? No se eliminará el equipo ni sus otras asignaciones.'))return;
  setBusy(true);try{const {error}=await supabase.rpc('baja_equipo_obra',{p_empresa:company,p_obra:obra.id,p_periodo:Number(offPeriod),p_fecha:offDate});if(error)throw error;await onSaved();setOffPeriod('');setMessage('Asignación cerrada en esta obra. Se conservó el historial.');}catch(e){setMessage(e.message);}finally{setBusy(false);}
 }
 const save=async e=>{e.preventDefault();if(!canEdit||busy)return;setBusy(true);setMessage('');try{
   const payload={empresa:company,equipo_id:Number(edit.equipo_id),obra_id:obra.id,fecha:edit.fecha,tipo:edit.tipo,periodo_id:edit.periodo_id||null,motivo:edit.motivo,monto:edit.tipo==='confirmar'?Number(edit.monto):null};
   const {error}=await supabase.from('maquinaria_decisiones_costo').upsert(payload,{onConflict:'empresa,equipo_id,fecha'});if(error)throw error;
   await onSaved();setEdit(null);setMessage(edit.tipo==='restablecer'?'Cargo reactivado. Se actualizó el listado sin duplicar cargos.':'Decisión guardada. El cargo se recalculó sin duplicarse.');
 }catch(error){setMessage(error.message);}finally{setBusy(false);}};
 const choose=(r,tipo)=>setEdit({...r,tipo,motivo:'',monto:r.monto??'',periodo_id:r.periodo_id||periods.find(p=>String(p.equipo_id)===String(r.equipo_id)&&String(p.obra_id)===String(obra.id)&&p.desde<=r.fecha&&(!p.hasta||r.fecha<p.hasta))?.id});
 return <details className="rounded-xl border bg-white p-4 text-xs"><summary className="cursor-pointer font-bold">Control de costos de maquinaria · confirmar, no uso y retiro</summary>
 <p className="my-3 text-slate-600">Laborales: cargo automático por asignación. Sábado, domingo o feriado: solo con reporte. Un cargo por equipo y día. El retiro detiene el cargo automático desde la fecha indicada; un reporte de uso conserva su cargo. Los períodos anteriores no se borran.</p>
 <label>Mes <input aria-label="Mes de costos de maquinaria" type="month" value={month} onChange={e=>setMonth(e.target.value)} className="rounded border p-2"/></label>
 {canEdit&&<details className="my-3 rounded border p-3"><summary className="cursor-pointer font-bold">Dar de baja un equipo de esta obra</summary><p className="my-2">La fecha de baja es el primer día sin asignación. No elimina reportes ni cargos ya confirmados.</p>
 <label>Fecha de baja <input type="date" max={today} value={offDate} onChange={e=>{setOffDate(e.target.value);setOffPeriod('');}}/></label>
 <label> Equipo <select value={offPeriod} onChange={e=>setOffPeriod(e.target.value)}><option value="">Seleccionar…</option>{assignments.map(p=><option key={p.id} value={p.id}>{p.equipo_patente} · {p.equipo_tipo}</option>)}</select></label>
 <button disabled={busy||!offPeriod||offDate>today} onClick={endAssignment} className="ml-2 rounded border px-3 py-2">Dar de baja en esta obra</button></details>}
 <details className="my-3 rounded border border-amber-300 p-3"><summary className="cursor-pointer font-bold">Equipos compartidos · pendientes de elegir obra ({sharedDays.filter(r=>String(r.obra_id)===String(obra.id)&&r.fecha.startsWith(month)).length})</summary><p className="my-2">Estos días no suman en ninguna obra hasta que se resuelva el cargo.</p>{sharedDays.filter(r=>String(r.obra_id)===String(obra.id)&&r.fecha.startsWith(month)).map(r=><div key={r.equipo_id+':'+r.fecha} className="flex items-center gap-3 border-t p-2"><span>{r.fecha} · {r.equipo_patente} · {money(r.monto_candidato)}</span>{canEdit&&<button className="rounded border p-2" onClick={()=>choose({...r,monto:r.monto_candidato},'confirmar')}>Confirmar en esta obra</button>}</div>)}</details>
 <p className="mt-2 text-slate-500">Calendario laboral: lunes a viernes, excluidos los feriados cargados de la obra. Revisa el calendario si proyectas a un año sin feriados cargados.</p>
 {decisions.filter(d=>String(d.obra_id)===String(obra.id)&&['no_uso','retiro'].includes(d.tipo)).map(d=><div key={`${d.equipo_id}:${d.fecha}`} className="my-2 rounded bg-amber-50 p-2">{d.fecha} · Equipo {d.equipo_id} · {d.tipo==='retiro'?'Retiro':'No cargar a obra / no uso'} · {d.motivo}{canEdit&&<button type="button" disabled={busy} className="ml-3 underline" onClick={()=>{setMessage('');setEdit({...d,tipo:'restablecer',motivo:'Reactivar cargo automático',equipo_patente:d.equipo_id});}}>Reactivar cargo</button>}</div>)}
 {edit?.tipo==='restablecer'&&createPortal(<dialog ref={reactivationDialog} aria-labelledby="reactivate-charge-title" onCancel={e=>{e.preventDefault();if(!busy)setEdit(null);}} className="fixed inset-0 m-auto max-h-[94dvh] w-[calc(100%-1.5rem)] max-w-lg overflow-y-auto rounded-2xl border-0 bg-white p-5 shadow-2xl backdrop:bg-slate-950/50 sm:p-6">
  <div className="mb-4 flex items-start justify-between gap-3 border-b border-slate-200 pb-3"><h3 id="reactivate-charge-title" className="text-lg font-black text-slate-900">Reactivar cargo</h3><button type="button" disabled={busy} aria-label="Cerrar confirmación" onClick={()=>setEdit(null)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100">✕</button></div>
  <form onSubmit={save} className="space-y-4">
   <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm"><p>Equipo {edit.equipo_id} · {obra.nombre}</p><p className="mt-1 font-bold">Fecha del cargo: {edit.fecha}</p></div>
   <p className="text-sm text-slate-600">Se quitará la exclusión seleccionada y se volverá a calcular el cargo según las reglas de asignación y uso. No se modificarán reportes ni tarifas.</p>
   <label className="block text-xs font-bold text-slate-700">Motivo / respaldo<input required disabled={busy} value={edit.motivo} onChange={e=>setEdit({...edit,motivo:e.target.value})} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-3 text-sm"/></label>
   {message&&<p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{message}</p>}
   <div className="flex justify-end gap-2 border-t border-slate-200 pt-4"><button autoFocus type="button" disabled={busy} onClick={()=>setEdit(null)} className="rounded-xl bg-slate-100 px-4 py-3 text-sm font-bold">Cancelar</button><button type="submit" disabled={busy||!canEdit} className="rounded-xl bg-blue-900 px-4 py-3 text-sm font-bold text-white disabled:opacity-50">{busy?'Reactivando…':'Confirmar reactivación'}</button></div>
  </form>
 </dialog>,document.body)}
 <div className="my-3 flex flex-wrap gap-4">{Object.keys(costStateLabel).map(k=><p key={k}>{costStateLabel[k]}: <b>{money(totals[k])}</b></p>)}</div>
 <div className="my-4"><WorkPersonnelAllocations machinery suppliedRows={rows} obra={obra} user={user||{empresa:company}} parts={parts} onSaved={onSaved}/></div>
 {message&&<p role="status" className="my-2 rounded bg-blue-50 p-3">{message}</p>}
 {edit&&edit.tipo!=='restablecer'&&<form onSubmit={save} className="my-3 grid gap-3 rounded border bg-slate-50 p-3 sm:grid-cols-2"><b>{edit.tipo==='confirmar'?'Confirmar costo':edit.tipo==='retiro'?'Detener cargo por retiro':'Registrar no uso sin cargo'} · {edit.equipo_patente}</b><label>Fecha<input required type="date" value={edit.fecha} disabled={edit.tipo==='confirmar'} onChange={e=>setEdit({...edit,fecha:e.target.value})} className="block rounded border p-2"/></label>{edit.tipo==='confirmar'&&<label>Monto confirmado<input required min="0" step="1" type="number" value={edit.monto} onChange={e=>setEdit({...edit,monto:e.target.value})} className="block rounded border p-2"/></label>}<label>Motivo / respaldo<input required value={edit.motivo} onChange={e=>setEdit({...edit,motivo:e.target.value})} className="block w-full rounded border p-2"/></label><div className="flex gap-3"><button disabled={busy} className="rounded bg-indigo-900 px-3 py-2 text-white">Guardar decisión</button><button type="button" onClick={()=>setEdit(null)}>Cancelar</button></div></form>}
 <div className="max-h-80 overflow-auto"><table className="w-full min-w-[650px] text-left"><thead><tr>{['Fecha','Equipo','Origen','Estado','Costo','Acciones'].map(s=><th key={s} className="p-2">{s}</th>)}</tr></thead><tbody>{visible.map(r=><tr key={`${r.equipo_id}:${r.fecha}`} className="border-t"><td className="p-2">{r.fecha}</td><td className="p-2">{r.equipo_tipo} {r.equipo_patente}</td><td className="p-2">{r.origen_costo}</td><td className="p-2">{costStateLabel[r.estado_costo]}</td><td className="p-2">{money(r.monto)}</td><td className="p-2">{canEdit&&<div className="flex gap-3">{r.fecha<=today&&<button onClick={()=>choose(r,'confirmar')}>Confirmar</button>}<button onClick={()=>choose(r,'no_uso')}>No uso</button>{r.periodo_id&&<button onClick={()=>choose(r,'retiro')}>Retiro</button>}</div>}</td></tr>)}</tbody></table>{!visible.length&&<p className="p-3">No hay cargos en este mes.</p>}</div>
 </details>;
}
