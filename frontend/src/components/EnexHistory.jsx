import React,{useEffect,useState} from 'react';
import {supabase} from '../supabaseClient';

const button='rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-primary disabled:opacity-50';
export default function EnexHistory({company,db=supabase}){
 const [dates,setDates]=useState({from:'',through:''});
 const [query,setQuery]=useState({from:'',through:'',page:0,revision:0});
 const [data,setData]=useState(null),[error,setError]=useState('');
 useEffect(()=>{
  let live=true;setData(null);setError('');
  (async()=>{try{
   const {data:result,error:failure}=await db.rpc('enex_my_history',{p_company:company,p_from:query.from||null,p_through:query.through||null,p_page:query.page});
   if(failure||!Array.isArray(result?.rows))throw failure||Error();
   if(live)setData(result);
  }catch{if(live)setError('No se pudo consultar tu historial. Pulsa Actualizar historial para reintentar.');}})();
  return()=>{live=false;};
 },[company,db,query]);
 return <section className="space-y-4" aria-label="Mis asignaciones realizadas">
  <h2 className="text-xl font-bold">Mis asignaciones realizadas</h2>
  <p className="text-sm text-slate-600">Consulta tus asignaciones anteriores. Solo se muestra la última asignación que tú realizaste para cada carga; no permite modificarla.</p>
  <form className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4" onSubmit={e=>{e.preventDefault();setQuery({...dates,page:0,revision:query.revision+1});}}>
   <label className="text-sm font-semibold">Carga desde<input aria-label="Carga desde" type="date" value={dates.from} max={dates.through||undefined} onChange={e=>setDates(d=>({...d,from:e.target.value}))} className="mt-1 block rounded-xl border border-slate-300 bg-white px-3 py-2"/></label>
   <label className="text-sm font-semibold">Carga hasta<input aria-label="Carga hasta" type="date" value={dates.through} min={dates.from||undefined} onChange={e=>setDates(d=>({...d,through:e.target.value}))} className="mt-1 block rounded-xl border border-slate-300 bg-white px-3 py-2"/></label>
   <button className={button} type="submit">Aplicar fechas</button>
   <button className={button} type="button" onClick={()=>{setDates({from:'',through:''});setQuery({from:'',through:'',page:0,revision:query.revision+1});}}>Ver todas</button>
   <button className={button} type="button" onClick={()=>setQuery(q=>({...q,revision:q.revision+1}))}>Actualizar historial</button>
  </form>
  {error?<p role="alert" className="rounded-xl bg-amber-50 p-4 text-amber-950">{error}</p>:!data?<p role="status">Cargando historial…</p>:<>
   <p role="status">{data.total===0?'No tienes asignaciones realizadas en este período.':`${data.total} cargas asignadas · Página ${query.page+1}`}</p>
   {data.rows.length>0&&<div className="min-w-0">
    <p id="enex-history-scroll-hint" className="mb-2 text-sm text-slate-600">Desliza la tabla hacia los lados para ver estación y destino. El movimiento permanece visible.</p>
    <div role="region" aria-label="Tabla de asignaciones realizadas" aria-describedby="enex-history-scroll-hint" tabIndex={0} className="overflow-x-auto rounded-xl border border-slate-200 focus-visible:outline-2 focus-visible:outline-primary">
     <table className="w-full min-w-[630px] table-fixed border-separate border-spacing-0 text-left text-sm">
      <caption className="sr-only">Historial personal de cargas y destinos asignados</caption>
      <colgroup><col className="w-[120px]"/><col className="w-[80px]"/><col className="w-[110px]"/><col className="w-[160px]"/><col className="w-[160px]"/></colgroup>
      <thead className="bg-slate-100 text-xs font-bold text-slate-600"><tr>
       <th scope="col" className="sticky left-0 z-10 border-r border-slate-200 bg-slate-100 px-3 py-3">Movimiento</th>
       <th scope="col" className="px-3 py-3 text-right">Litros</th><th scope="col" className="px-3 py-3 text-right">Monto (CLP)</th>
       <th scope="col" className="px-3 py-3">Estación de servicio</th><th scope="col" className="px-3 py-3">Destino asignado</th>
      </tr></thead>
      <tbody>{data.rows.map((r,index)=><tr key={r.id} data-history-row className={index%2?'bg-slate-50':'bg-white'}>
       <th scope="row" className={`sticky left-0 z-10 border-r border-t border-slate-200 px-3 py-4 align-top font-normal ${index%2?'bg-slate-50':'bg-white'}`}>
        <span className="block break-words font-bold text-primary">{r.vehicle}</span>
        <span className="mt-1 block break-words">Documento {r.document||'pendiente'}</span>
        <span className="mt-2 block text-xs text-slate-600">{String(r.date).replace('T',' ')}</span><span className="block text-xs capitalize text-slate-600">{r.portal}</span>
       </th>
       <td className="border-t border-slate-200 px-3 py-4 text-right align-top tabular-nums whitespace-nowrap">{(Number(r.liters_milli)/1000).toLocaleString('es-CL',{maximumFractionDigits:3})}</td>
       <td className="border-t border-slate-200 px-3 py-4 text-right align-top tabular-nums whitespace-nowrap">${Number(r.amount).toLocaleString('es-CL')}</td>
       <td className="break-words border-t border-slate-200 px-3 py-4 align-top">{r.station||'Sin información'}{r.station_commune&&<span className="mt-1 block text-xs text-slate-600">{r.station_commune}</span>}</td>
       <td className="space-y-2 break-words border-t border-slate-200 px-3 py-4 align-top">
        <p className="font-semibold">{r.center_name?[r.center_code,r.center_name].filter(Boolean).join(' · '):'Sin centro registrado'}</p>
        {r.work_name&&<p>Obra: {r.work_name}</p>}
        <p className="text-xs text-slate-600">Asignada el {new Date(r.assigned_at).toLocaleString('es-CL',{timeZone:'America/Santiago'})}</p>
        {r.note&&<p>Observación: {r.note}</p>}
        {!r.is_current&&<p className="text-xs text-amber-800">Modificada posteriormente. Aquí se muestra la asignación que tú realizaste.</p>}
       </td>
      </tr>)}</tbody>
     </table>
    </div>
   </div>}
   <div className="flex gap-3"><button className={button} disabled={query.page===0} onClick={()=>setQuery(q=>({...q,page:q.page-1}))}>Anterior</button><button className={button} disabled={!data.has_more} onClick={()=>setQuery(q=>({...q,page:q.page+1}))}>Siguiente</button></div>
  </>}
 </section>;
}
