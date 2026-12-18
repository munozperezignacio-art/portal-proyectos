import React,{useEffect,useState} from 'react';
import {supabase} from '../supabaseClient';
import {specialtyOptions} from '../../../mobile/src/lib/specialtyOptions.mjs';
import SpecialtyReports from './SpecialtyReports';
import PublicFormFiller from './PublicFormFiller';
import {ui,FilterChips} from './QualityUi';
export default function SpecialtyAdvanceSelector({work,user,parts,active,onHistory,onSaved,settingsRevision}){
 const [state,setState]=useState({}),[part,setPart]=useState(''),[action,setAction]=useState(null),[search,setSearch]=useState(''),[error,setError]=useState('');
 useEffect(()=>{let alive=true;(async()=>{try{const [p,r]=await Promise.all([supabase.rpc('specialty_api',{p_work:work.id,p_action:'state',p_data:{}}),supabase.rpc('specialty_registration_api',{p_work:work.id,p_action:'state',p_data:{}})]);if(p.error)throw p.error;if(r.error)throw r.error;if(alive){const next={...p.data,workId:work.id,registrationTypes:r.data.types||[]};setState(next);onHistory?.(next);setError('');}}catch(e){if(alive)setError(e.message);}})();return()=>{alive=false;};},[work.id,settingsRevision,active,onHistory]);
 const choices=specialtyOptions(parts,state.settings,state.registrationTypes,state),selected=choices.find(p=>String(p.id)===part);
 // One configured part or one kind of record leaves nothing to choose: go straight to the work.
 useEffect(()=>{if(!part&&choices.length===1)setPart(String(choices[0].id));},[part,choices.length,choices[0]?.id]);
 useEffect(()=>{if(selected&&!action&&selected.actions.length===1)setAction(selected.actions[0]);},[selected?.id,action,selected?.actions.length]);
 const leaveForm=message=>action?.mode!=='form'||window.confirm(message);
 const change=()=>{if(action?.mode==='form'&&!window.confirm('¿Cambiar de partida? Las respuestas sin enviar de este formulario se perderán.'))return;setAction(null);setPart('');};
 if(!active)return null;
 const visible=choices.filter(p=>`${p.partida} ${p.actions.map(a=>a.specialty).join(' ')}`.toLocaleLowerCase('es').includes(search.toLocaleLowerCase('es')));
 return <section className="space-y-4"><div className={`${ui.card} space-y-3 p-5`}>
  <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="text-base font-black text-slate-900">Avance por especialidad</h3>{selected&&<p className="mt-0.5 text-xs text-slate-500">{selected.partida} · {selected.unidad}</p>}</div>{selected&&choices.length>1&&<button type="button" className={ui.button} onClick={change}>Cambiar partida</button>}</div>
  {error&&<p role="alert" className="text-sm text-rose-700">{error}</p>}
  {!selected?<>
   {choices.length>6&&<label className={ui.label}>Seleccionar partida<input aria-label="Buscar partida configurada" placeholder="Buscar partida o especialidad" className={ui.field} value={search} onChange={e=>setSearch(e.target.value)}/></label>}
   {choices.length>0&&<div><span className={ui.label}>Partida</span><div className="mt-2 grid max-h-80 gap-2 overflow-y-auto sm:grid-cols-2 xl:grid-cols-3">{visible.map(p=><button type="button" key={p.id} className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-left transition hover:border-blue-300 hover:bg-blue-50 cursor-pointer" onClick={()=>{setPart(String(p.id));setAction(null);}}><span className="block text-sm font-bold text-slate-800">{p.partida} · {p.unidad}</span><span className="block text-xs text-slate-500">{[...new Set(p.actions.map(a=>a.specialty))].join(' · ')}</span></button>)}</div></div>}
   {!choices.length&&<p className="text-sm text-slate-500">No hay partidas con registros de especialidad habilitados para tu rol.</p>}
  </>:<div><span className={ui.label}>Tipo de registro</span><div className="mt-2"><FilterChips label="Tipo de registro" value={action?.id||''} onChange={id=>{if(id===action?.id||!leaveForm('¿Cambiar de registro? Las respuestas sin enviar de este formulario se perderán.'))return;setAction(selected.actions.find(a=>a.id===id));}} items={selected.actions.map(a=>[a.id,a.name])}/></div>{!action&&<p className="mt-2 text-xs text-slate-500">Selecciona el tipo de registro.</p>}</div>}
 </div>
 {selected&&action&&action.mode!=='form'&&<SpecialtyReports key={`${part}:${action.mode}`} work={work} user={user} parts={parts.filter(p=>String(p.id)===part)} selectedPartId={part} mode={action.mode} active={active} onSaved={onSaved}/>}
 {selected&&action?.mode==='form'&&<PublicFormFiller key={`${part}:${action.id}`} formToken={action.token} specialtyContext={{workId:work.id,partida_id:Number(part),tipo_id:action.id}}/>}
 </section>;
}
