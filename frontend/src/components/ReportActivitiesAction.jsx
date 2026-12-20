import React,{useCallback,useEffect,useRef,useState} from 'react';
import {X,ClipboardList,MessageCircle} from 'lucide-react';
import ProgressActivities from './ProgressActivities';
import {productionDate} from '../utils/progressShare.mjs';
// Abre el "Reporte del día" de una fecha: actividades por hora y mensaje de WhatsApp.
// Con `report` se abre desde una fila; sin él (botón general) usa `date` y el primer reporte de esa fecha.
export default function ReportActivitiesAction({work,report,date,reports,parts,sender,prominent=false}){
 const [open,setOpen]=useState(false),[confirming,setConfirming]=useState(false);const dirty=useRef(false);
 const day=report?productionDate(report):date,label=day?day.split('-').reverse().join('-'):'';
 const close=useCallback(()=>{if(dirty.current)setConfirming(true);else setOpen(false);},[]);
 const discard=()=>{dirty.current=false;setConfirming(false);setOpen(false);};
 useEffect(()=>{if(!open)return;const onKey=e=>{if(e.key==='Escape')close();};window.addEventListener('keydown',onKey);return()=>window.removeEventListener('keydown',onKey);},[open,close]);
 if(!day)return null;
 return <><button type="button" onClick={()=>{dirty.current=false;setConfirming(false);setOpen(true);}} title="Actividades por hora y mensaje de WhatsApp del día" className={prominent?'flex items-center gap-2 rounded-xl bg-emerald-800 px-4 py-2 text-xs font-bold text-white':'mt-2 flex items-center gap-1 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold not-italic text-blue-900'}>{prominent?<MessageCircle size={16}/>:<ClipboardList size={16}/>}{prominent?`Reporte del día ${label}`:'Reporte del día'}</button>
 {open&&<div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/60 p-3 text-left not-italic"><div role="dialog" aria-modal="true" aria-label={`Reporte del día ${label}`} className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-4 shadow-xl"><div className="mb-4 flex items-center justify-between gap-3"><div><h3 className="font-bold text-blue-950">Reporte del día · {label}</h3><p className="text-sm text-slate-600">{work.nombre}</p></div><button type="button" aria-label="Cerrar reporte del día" onClick={close} className="rounded-xl bg-slate-100 p-3"><X size={20}/></button></div>
  {confirming&&<div role="alertdialog" aria-label="Cambios sin guardar" className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"><span className="flex-1 font-semibold">Tienes actividades sin guardar. Si sales ahora se pierden.</span><button type="button" onClick={()=>setConfirming(false)} className="rounded-xl bg-blue-900 px-3 py-2 font-bold text-white">Seguir editando</button><button type="button" onClick={discard} className="rounded-xl border border-amber-400 px-3 py-2 font-bold">Salir sin guardar</button></div>}
  <ProgressActivities reportId={report?.id??null} work={work} date={day} reports={reports} parts={parts} sender={sender} onDirty={value=>{dirty.current=value;if(!value)setConfirming(false);}}/></div></div>}</>;
}
