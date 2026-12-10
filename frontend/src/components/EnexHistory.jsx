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
   {data.rows.map(r=><article key={r.id} className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
    <h3 className="font-bold">{r.vehicle} · Documento {r.document}</h3>
    <p className="text-sm">{String(r.date).replace('T',' ')} · {r.portal} · {(Number(r.liters_milli)/1000).toLocaleString('es-CL',{maximumFractionDigits:3})} litros · ${Number(r.amount).toLocaleString('es-CL')}</p>
    <p className="text-sm">Centro de gestión: {r.center_name?[r.center_code,r.center_name].filter(Boolean).join(' · '):'Sin centro registrado'}{r.work_name?` · Obra: ${r.work_name}`:''}</p>
    {r.station&&<p className="text-sm text-slate-600">Estación: {r.station}{r.station_commune?` · ${r.station_commune}`:''}</p>}
    <p className="text-sm text-slate-600">Asignada el {new Date(r.assigned_at).toLocaleString('es-CL',{timeZone:'America/Santiago'})}</p>
    {r.note&&<p className="text-sm">Observación: {r.note}</p>}
    {!r.is_current&&<p className="text-sm text-amber-800">Modificada posteriormente. Aquí se muestra la asignación que tú realizaste.</p>}
   </article>)}
   <div className="flex gap-3"><button className={button} disabled={query.page===0} onClick={()=>setQuery(q=>({...q,page:q.page-1}))}>Anterior</button><button className={button} disabled={!data.has_more} onClick={()=>setQuery(q=>({...q,page:q.page+1}))}>Siguiente</button></div>
  </>}
 </section>;
}
