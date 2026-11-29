import React,{useCallback,useEffect,useState} from 'react';
import {supabase} from '../supabaseClient';
import SpecialtyAssignmentDialog from './SpecialtyAssignmentDialog';
const button='rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700 disabled:opacity-40';
const field='mt-1 w-full rounded-xl border border-slate-300 bg-white p-3 text-sm';
export default function SpecialtyRegistrationSettings({workId,specialtyId}){
 const [data,setData]=useState({types:[],forms:[]}),[draft,setDraft]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const call=useCallback(async(action,payload={})=>{const r=await supabase.rpc('specialty_registration_api',{p_work:workId,p_action:action,p_data:payload});if(r.error)throw r.error;return r.data;},[workId]);
 useEffect(()=>{let active=true;call('state').then(d=>{if(active)setData(d);}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[call,specialtyId]);
 const rows=data.types.filter(t=>t.especialidad_id===specialtyId);
 return <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-3"><div className="flex flex-wrap items-center justify-between gap-3"><h4 className="font-bold">Tipos de registro en Avances</h4>{data.can_configure&&<button className={button} onClick={()=>setDraft({nombre:'',formulario_id:'',permiso:'obras.avances.crear',activo:true})}>Agregar tipo de registro</button>}</div>
 <p className="text-sm text-slate-500">Se muestran al elegir una partida de esta especialidad, en la web y la app. Cada tipo usa un formulario de la biblioteca. Son controles: no suman avance ni cambian costos.</p>
 {rows.map(t=><div className="flex items-center justify-between gap-3 border-t border-slate-100 py-3" key={t.id}><div><strong>{t.nombre}</strong><p className="text-sm text-slate-500">{t.formulario} · {t.activo?'Activo':'Inactivo'}</p></div>{data.can_configure&&<button className={button} onClick={()=>setDraft({...t})}>Editar</button>}</div>)}
 {!rows.length&&<p className="text-sm">Todavía no hay tipos de registro configurados.</p>}{error&&<p role="alert">{error}</p>}
 {draft&&<SpecialtyAssignmentDialog title="Tipo de registro por especialidad" description="Vincula un formulario existente. Sus respuestas y protocolos anteriores no cambian." busy={busy} onClose={()=>{if(window.confirm('¿Cerrar sin guardar?'))setDraft(null);}}><form className="space-y-4" onSubmit={async e=>{e.preventDefault();setBusy(true);setError('');try{await call('type',{...draft,especialidad_id:specialtyId});setData(await call('state'));setDraft(null);}catch(e){setError(e.message);}finally{setBusy(false);}}}>
 <label className="block text-sm font-bold">Nombre del registro<input className={field} required maxLength={120} value={draft.nombre} onChange={e=>setDraft({...draft,nombre:e.target.value})}/></label>
 <label className="block text-sm font-bold">Formulario<select aria-label="Formulario" className={field} required value={draft.formulario_id} onChange={e=>setDraft({...draft,formulario_id:Number(e.target.value)})}><option value="">Seleccionar formulario publicado</option>{data.forms.map(f=><option key={f.id} value={f.id}>{f.titulo}</option>)}</select></label>
 <label className="block text-sm font-bold">Permiso necesario del rol<select aria-label="Permiso necesario del rol" className={field} value={draft.permiso} onChange={e=>setDraft({...draft,permiso:e.target.value})}><option value="obras.avances.crear">Avances · Crear</option><option value="obras.topografia.editar">Topografía · Editar</option><option value="obras.calidad.crear">Calidad · Crear</option></select></label>
 <p className="text-xs text-slate-500">También se requiere acceso a la obra y permisos para ver y completar formularios. Esto no asigna responsabilidades ni avisos.</p>
 <label className="flex gap-2"><input type="checkbox" checked={draft.activo} onChange={e=>setDraft({...draft,activo:e.target.checked})}/>Disponible para nuevos registros</label>
 {error&&<p role="alert">{error}</p>}<div className="flex justify-end border-t border-slate-200 pt-4"><button disabled={busy} className="rounded-xl bg-blue-900 px-4 py-3 text-sm font-bold text-white disabled:opacity-40">{busy?'Guardando…':'Guardar tipo de registro'}</button></div>
 </form></SpecialtyAssignmentDialog>}
 </section>;
}
