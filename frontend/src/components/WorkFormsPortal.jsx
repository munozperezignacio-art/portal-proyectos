import React,{useState,useEffect,useMemo,useCallback,useRef} from 'react';
import {workQrRequest} from '../utils/workQrRequest';
import PublicFormFiller from './PublicFormFiller';
export default function WorkFormsPortal({token}){
 const [rut,setRut]=useState(''),[confirmedRut,setConfirmedRut]=useState(''),[data,setData]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[selected,setSelected]=useState(null),[search,setSearch]=useState('');
 const context=useMemo(()=>({token,rut:confirmedRut}),[token,confirmedRut]);
 const request=useRef(0);
 const load=useCallback(async(value='')=>{const id=++request.current;setBusy(true);setError('');try{const result=await workQrRequest({action:'obra_qr',token,rut:value});if(id===request.current){setData(result);setConfirmedRut(value);}}catch(e){if(id===request.current)setError(e.message);}finally{if(id===request.current)setBusy(false);}},[token]);
 useEffect(()=>{setData(null);setSelected(null);load();return()=>{request.current++;};},[load]);
 return <main className="mx-auto max-w-4xl space-y-5 p-4 sm:p-6"><header className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h1 className="text-xl font-black text-slate-900">Registros operacionales</h1><p className="mt-1 font-semibold text-slate-600">{data?.obra||'Formularios de la obra'}</p>{data?.actor&&<p className="mt-2 text-sm text-slate-600">{data.actor.nombre} · {data.actor.cargo}</p>}</header>
 {error&&<p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">{error}</p>}
 {busy&&<p role="status">Cargando…</p>}
 {data?.identificacion_requerida&&<form onSubmit={e=>{e.preventDefault();load(rut);}} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5"><label className="block text-sm font-bold">Tu RUT<input required autoComplete="off" value={rut} onChange={e=>setRut(e.target.value)} placeholder="Con o sin puntos y guion" className="mt-2 w-full rounded-xl border border-slate-300 p-3"/></label><p className="text-xs text-slate-500">Usa tu propio RUT. Se comprobará tu asignación a esta obra.</p><button disabled={busy} className="rounded-xl bg-primary px-5 py-3 font-bold text-white">Continuar</button></form>}
 {data?.actor&&(selected?<><button onClick={()=>setSelected(null)} className="rounded-xl border bg-white px-4 py-2 font-bold">Volver a formularios</button><PublicFormFiller key={selected.token} formToken={selected.token} workQrContext={context}/></>:<section className="space-y-3"><input aria-label="Buscar formulario" placeholder="Buscar formulario" value={search} onChange={e=>setSearch(e.target.value)} className="w-full rounded-xl border border-slate-300 p-3"/>{(data.formularios||[]).filter(f=>`${f.titulo} ${f.codigo||''}`.toLowerCase().includes(search.toLowerCase())).map(f=><button key={f.id} onClick={()=>setSelected(f)} className="block w-full rounded-2xl border border-slate-200 bg-white p-4 text-left font-bold text-slate-800 hover:border-primary">{f.titulo}</button>)}{!data.formularios?.length&&<p>No hay formularios habilitados para esta obra.</p>}</section>)}
 </main>;
}
