import React, {useState} from 'react';
import {supabase} from '../supabaseClient';
import {readWorkCharge,reviewWorkCharge} from '../utils/equipmentWorkCharge.js';
import {workChargeExcelBytes} from '../utils/equipmentWorkChargeExcel.js';
import eminLogo from '../assets/tarifario/emin.jpeg';

const field='mt-1 block w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm';
const clp=value=>value===null?'Por revisar':`$${value.toLocaleString('es-CL')}`;
export default function EquipmentWorkCharge({company,works,equipment,onClose}) {
  const today=new Date().toLocaleDateString('en-CA',{timeZone:'America/Santiago'});
  const [workId,setWorkId]=useState(''),[from,setFrom]=useState(`${today.slice(0,7)}-01`),[through,setThrough]=useState(today);
  const [report,setReport]=useState(null),[edits,setEdits]=useState({}),[accepted,setAccepted]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const invalidate=()=>{setReport(null);setEdits({});setAccepted(false);setError('');};
  const change=(day,key,value)=>{setEdits(old=>({...old,[`${day.equipmentId}:${day.date}`]:{...old[`${day.equipmentId}:${day.date}`],[key]:value}}));setAccepted(false);};
  let reviewed=null,reviewError='';
  if(report){try{reviewed=reviewWorkCharge(report,edits);}catch(e){reviewError=e.message;}}
  const consult=async e=>{
    e.preventDefault();setBusy(true);invalidate();
    try{
      const work=works.find(w=>String(w.id)===workId);if(!work)throw Error('Selecciona una obra.');
      const {data,error:workError}=await supabase.from('obras').select('*').eq('empresa',company).eq('id',work.id).single();
      if(workError)throw workError;
      const chargeWork={...data,tipo_obra:data.tipo_obra||data.tipo||''};
      if(data.centro_gestion_id){
        const center=await supabase.from('facturacion_centros_gestion').select('codigo').eq('empresa',company).eq('id',data.centro_gestion_id).maybeSingle();
        if(!center.error&&center.data)chargeWork.centro_costo=center.data.codigo;
      }
      setReport(await readWorkCharge(supabase,{company,work:chargeWork,from,through,equipment}));
    }catch(e){setError(e.message);}finally{setBusy(false);}
  };
  const download=async()=>{
    if(!accepted||!reviewed||!report?.daily.length)return;
    setBusy(true);setError('');
    try{
      let logo=null;if(company==='EMINSG'){const response=await fetch(eminLogo);if(!response.ok)throw Error('No se pudo cargar el logo del tarifario.');logo=await response.arrayBuffer();}
      const bytes=await workChargeExcelBytes(reviewed,logo),url=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
      const a=document.createElement('a');a.href=url;a.download=`Cargo_a_obra_${report.work.nombre.replace(/[^\p{L}\p{N}_-]/gu,'_')}_${from}_${through}.xlsx`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
    }catch(e){setError(e.message);}finally{setBusy(false);}
  };
  return <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-4"><section role="dialog" aria-modal="true" aria-labelledby="work-charge-title" className="max-h-[92vh] w-full max-w-6xl overflow-auto rounded-2xl bg-white p-6 space-y-5">
    <header className="flex items-start justify-between gap-4"><div><h3 id="work-charge-title" className="text-lg font-black text-slate-900">Cargo a obra · Tarifario de equipos</h3><p className="mt-1 text-sm text-slate-500">Consulta, revisa y descarga. Los ajustes solo afectan este documento.</p></div><button type="button" onClick={onClose} disabled={busy} aria-label="Cerrar cargo a obra" className="rounded-xl border px-3 py-2 text-sm">Cerrar</button></header>
    <form onSubmit={consult} className="grid items-end gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-4">
      <label className="text-xs font-bold">Obra<select required disabled={busy} className={field} value={workId} onChange={e=>{invalidate();setWorkId(e.target.value);}}><option value="">Selecciona una obra</option>{works.map(w=><option key={w.id} value={w.id}>{w.nombre}</option>)}</select></label>
      <label className="text-xs font-bold">Desde<input required disabled={busy} type="date" value={from} max={through} className={field} onChange={e=>{invalidate();setFrom(e.target.value);}}/></label>
      <label className="text-xs font-bold">Hasta<input required disabled={busy} type="date" value={through} min={from} className={field} onChange={e=>{invalidate();setThrough(e.target.value);}}/></label>
      <button disabled={busy} className="rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">{busy?'Procesando…':'Consultar y revisar'}</button>
    </form>
    <p className="text-xs text-slate-600">0 horas: sin cobro. Más de 0 horas: un día por equipo y fecha. Los descuentos por falla requieren confirmación. No se cambian las asignaciones, reportes ni costos históricos.</p>
    {error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {report&&<>
      <div className="flex flex-wrap gap-5 rounded-xl border p-4 text-sm"><span><b>{report.reports}</b> reportes</span><span><b>{report.hours.toLocaleString('es-CL')}</b> horas reales</span><span><b>{report.equivalentDays}</b> días con uso</span><span>Total revisado: <b>{clp(reviewed?.total??null)}</b></span></div>
      {!report.daily.length?<p role="status" className="py-5 text-center text-slate-500">No hay reportes de equipos para esta obra y período.</p>:<>
        <h4 className="font-bold">Revisión antes de emitir</h4>
        <div className="grid gap-3 sm:grid-cols-2"><label className="text-xs font-bold">Centro de costo del documento<input className={field} disabled={busy} value={report.work.centro_costo||''} placeholder="Completa si no está informado" onChange={e=>{setReport(r=>({...r,work:{...r.work,centro_costo:e.target.value}}));setAccepted(false);}}/></label><label className="text-xs font-bold">Tipo de obra<input className={field} disabled={busy} value={report.work.tipo_obra||''} onChange={e=>{setReport(r=>({...r,work:{...r.work,tipo_obra:e.target.value}}));setAccepted(false);}}/></label></div>
        <div className="overflow-x-auto rounded-xl border border-slate-200"><table className="w-full min-w-[960px] text-left text-xs"><thead className="bg-slate-50 text-slate-600"><tr>{['Fecha / equipo','Horas / días','Tarifa diaria CLP','Falla y descuento','Comentarios / motivo','Cargo neto'].map(h=><th key={h} className="p-3">{h}</th>)}</tr></thead><tbody>{report.daily.map(day=>{
          const key=`${day.equipmentId}:${day.date}`,edit=edits[key]||{},result=reviewed?.daily.find(d=>d.equipmentId===day.equipmentId&&d.date===day.date);
          return <tr key={key} className="border-t align-top"><td className="p-3"><b>{day.code}</b><p>{day.date.split('-').reverse().join('/')}</p><p className="mt-1 text-slate-500">{day.description}</p></td><td className="p-3">{day.hours.toLocaleString('es-CL')} h<br/>{day.fraction} día</td><td className="p-3 w-40"><input aria-label={`Tarifa ${key}`} type="number" min="0" step="0.01" className={field} disabled={busy} value={edit.rate??day.rate??''} onChange={e=>change(day,'rate',e.target.value)}/><p className="mt-1 text-amber-800">{day.warning}</p></td><td className="p-3 w-52">{day.hasFailure?<><label>Descuento (%)<input aria-label={`Descuento ${key}`} type="number" min="0" max="100" step="0.01" disabled={busy||day.fraction===0} className={field} value={edit.discount??0} onChange={e=>{setEdits(old=>({...old,[key]:{...old[key],discount:e.target.value,confirmed:false}}));setAccepted(false);}}/></label><label className="mt-2 flex items-start gap-2"><input type="checkbox" checked={!!edit.confirmed} disabled={busy} onChange={e=>change(day,'confirmed',e.target.checked)}/>Confirmo {Number(edit.discount||0)>0?`descontar ${edit.discount}%`:'sin descuento'} por falla</label></>:<span className="text-slate-500">Sin fallas registradas</span>}</td><td className="p-3 min-w-64"><textarea aria-label={`Comentarios ${key}`} className={field} rows={2} disabled={busy} value={edit.comments??day.comments} onChange={e=>change(day,'comments',e.target.value)}/><input aria-label={`Motivo ${key}`} placeholder="Motivo si cambias la tarifa" className={field} disabled={busy} value={edit.reason||''} onChange={e=>change(day,'reason',e.target.value)}/></td><td className="p-3 font-bold whitespace-nowrap">{clp(result?.amount??null)}</td></tr>;
        })}</tbody></table></div>
        {reviewError&&<p role="status" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{reviewError}</p>}
        <footer className="flex flex-wrap items-center justify-between gap-4 border-t pt-4"><label className="flex items-center gap-2 text-sm"><input type="checkbox" disabled={busy||!reviewed} checked={accepted} onChange={e=>setAccepted(e.target.checked)}/>Revisé tarifas, descuentos y comentarios</label><button type="button" onClick={download} disabled={busy||!accepted||!reviewed} className="rounded-xl bg-primary px-5 py-3 text-sm font-bold text-white disabled:opacity-40">Emitir y descargar Excel</button></footer>
      </>}
    </>}
  </section></div>;
}
