import React,{useEffect,useState} from 'react';
import {supabase} from '../supabaseClient';
import {crewEquipmentOn} from '../utils/costControl';
// Al registrar avance: muestra los equipos de las cuadrillas del reporte, ya marcados.
// Desmarcar uno indica que ese día no trabajó con su cuadrilla; sigue asignado a ella.
export default function CrewEquipmentDay({company,obra,crewIds,date,equipment=[],crews=[],disabled,onChange}){
 const [links,setLinks]=useState([]),[initial,setInitial]=useState([]),[off,setOff]=useState([]);
 useEffect(()=>{let live=true;(async()=>{
  const [a,b]=await Promise.all([
   supabase.from('obra_equipos_cuadrilla').select('id,equipo_id,cuadrilla_id,desde').eq('empresa',company).eq('obra_id',obra.id).order('id'),
   supabase.from('obra_equipos_dias_sin_trabajo').select('equipo_id').eq('empresa',company).eq('obra_id',obra.id).eq('fecha',date)]);
  if(!live||a.error||b.error)return;
  const flagged=b.data.map(r=>String(r.equipo_id));setLinks(a.data);setInitial(flagged);setOff(flagged);
 })();return()=>{live=false;};},[company,obra.id,date]);
 const wanted=[...new Set(crewIds.filter(Boolean).map(String))];
 const shown=wanted.flatMap(crew=>crewEquipmentOn(links,crew,date).map(id=>({id,crew})));
 const signature=`${shown.map(s=>s.id).join(',')}|${off.join(',')}|${initial.join(',')}`;
 useEffect(()=>{onChange?.({shown:shown.map(s=>s.id),off:off.filter(id=>shown.some(s=>s.id===id)),initial});},[signature]); // eslint-disable-line react-hooks/exhaustive-deps
 if(!shown.length)return null;
 const label=id=>{const m=equipment.find(e=>String(e.id)===id);return m?[m.tipo,m.patente].filter(Boolean).join(' ')||`Equipo ${id}`:`Equipo ${id}`;};
 return <fieldset disabled={disabled} className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs" aria-label="Equipos de la cuadrilla este día">
  <legend className="px-1 text-[10px] font-bold uppercase text-slate-500">Equipos de la cuadrilla este día</legend>
  <p className="mb-2 text-slate-600">Desmarca el equipo que no trabajó con la cuadrilla. Sigue asignado a ella, pero su cargo de este día no irá a estas partidas y quedará por repartir.</p>
  <div className="grid gap-1 sm:grid-cols-2">{shown.map(s=>{const crew=crews.find(c=>String(c.id)===s.crew);return <label key={s.id} className={`flex items-center gap-2 rounded-lg border bg-white p-2 ${off.includes(s.id)?'border-amber-300 text-slate-500':'border-slate-200 text-slate-800'}`}>
   <input type="checkbox" className="h-4 w-4" aria-label={`Trabajó ${label(s.id)}`} checked={!off.includes(s.id)} onChange={e=>setOff(old=>e.target.checked?old.filter(id=>id!==s.id):[...old,s.id])}/>
   <span className="min-w-0 flex-1 break-words font-semibold">{label(s.id)}{wanted.length>1&&crew?<span className="font-normal text-slate-500"> · {crew.nombre}</span>:null}</span>
   {off.includes(s.id)&&<span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">No trabajó</span>}
  </label>;})}</div>
 </fieldset>;
}
