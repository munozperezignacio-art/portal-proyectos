import React,{useEffect,useState} from 'react';
import {supabase} from '../supabaseClient';

function useResponsibleUsers(company) {
  const [users,setUsers]=useState([]),[error,setError]=useState(''),[loading,setLoading]=useState(true);
  useEffect(()=>{let active=true;setLoading(true);setError('');
    (async()=>{try{const result=await supabase.rpc('obra_supervisores_disponibles',{p_empresa:company});if(result.error)throw result.error;if(active)setUsers(result.data||[]);}catch{if(active)setError('No se pudieron cargar los usuarios. Cierra y vuelve a abrir la ficha.');}finally{if(active)setLoading(false);}})();
    return()=>{active=false;};
  },[company]);
  return {users,error,loading};
}

const roles=[['admin_contrato','Administrador de contrato'],['oficina_tecnica','Oficina técnica'],['prevencionista','Prevencionista']];

export function ProjectResponsibleFields({company,form,onChange,showTemporary=false}) {
  const {users,error,loading}=useResponsibleUsers(company);
  const work=String(form.nombre||'').trim().toLowerCase();
  const supervisors=users.filter(u=>[u.rol,u.rol_base].some(r=>String(r||'').trim().toLowerCase()==='supervisor')&&work&&String(u.obras||'').split(',').some(w=>['todas',work].includes(w.trim().toLowerCase())));
  return <div className="space-y-3">
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{roles.map(([key,label])=>{
      const isSupervisor=key==='supervisor_usuario_id',value=form[key]||'';
      const matches=users.filter(u=>isSupervisor?String(u.id)===String(value):u.nombre===value);
      const selected=matches.length===1?matches[0]:null;
      const selectValue=selected?String(selected.id):value?'existing':'';
      return <div key={key} className="min-w-0 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
        <label className="block text-xs font-bold text-slate-700">{label}<select aria-label={label} disabled={loading||!!error} value={selectValue} onChange={e=>{const person=users.find(u=>String(u.id)===e.target.value);onChange({...form,[key]:isSupervisor?e.target.value:person?.nombre||''});}} className="mt-2 block w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm"><option value="">{loading?'Cargando usuarios…':'Sin asignar'}</option>{value&&!selected&&<option value="existing">{isSupervisor?`Usuario ${value}`:value} · asignación actual</option>}{users.map(u=><option key={u.id} value={u.id}>{u.nombre} · {u.correo}</option>)}</select></label>
        <p className="min-h-4 break-words text-xs text-slate-500">{selected?`Correo: ${selected.correo}`:value?'Se conserva la asignación existente.':'Selecciona un usuario de la empresa.'}</p>
        {key==='admin_contrato'&&showTemporary&&<label className="flex items-start gap-2 text-xs font-bold text-slate-700"><input type="checkbox" className="mt-0.5" checked={!!form.admin_contrato_temporal} disabled={!value} onChange={e=>onChange({...form,admin_contrato_temporal:e.target.checked})}/><span>Es temporal<span className="block font-normal text-slate-500">Mientras se define el definitivo. Igual aprueba los cargos de equipos.</span></span></label>}
      </div>;
    })}
    <div className="min-w-0 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
      <span className="block text-xs font-bold text-slate-700">Supervisores asignados</span>
      <div className="rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm" aria-label="Supervisores asignados">{loading?'Cargando usuarios…':error?'No disponible':supervisors.length?supervisors.map(u=><div key={u.id} className="break-words">{u.nombre}<p className="text-xs text-slate-500">{u.correo}</p></div>):'Sin supervisores asignados'}</div>
      <p className="text-xs text-slate-500">Se administra en Usuarios → Obras asignadas.</p>
    </div></div>
    {error&&<p role="alert" className="text-xs text-red-700">{error}</p>}
    <p className="text-xs leading-relaxed text-slate-500">A las 11:00, cada supervisor recibe los pendientes de sus obras asignadas y activas. Si hay varios supervisores, se avisa a todos. Sin pendientes no se envía correo. Asignar responsables no concede permisos.</p>
  </div>;
}
