import React,{useEffect,useMemo,useState} from 'react';
import {supabase} from '../supabaseClient';
import {allowanceMonth} from '../utils/workerAllowances';
import {assignmentOverview,deleteWorkEarning} from '../utils/workEarningsManage';

const control='mt-1 block w-full rounded-lg border border-slate-300 bg-white p-2 text-sm';
const money=n=>'$'+Number(n||0).toLocaleString('es-CL');
const normal=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const itemKey=i=>i.row?JSON.stringify([i.row.obra_id,i.row.trabajador_id,i.row.referencia,i.row.tipo,i.row.clave]):JSON.stringify([i.origin,i.name,i.period]);
// RRHH tab: every worker's earnings for a payroll month, ficha RRHH next to obra, so duplicates are visible.
export default function WorkerEarningsOverview({company,workers,canDeleteObra=false,onEditWorker,work=null}){
 const [month,setMonth]=useState(allowanceMonth),[rows,setRows]=useState([]),[busy,setBusy]=useState(false),[err,setErr]=useState('');
 const [search,setSearch]=useState(''),[onlyRepeated,setOnlyRepeated]=useState(false),[version,refresh]=useState(0),[removing,setRemoving]=useState(null),[notice,say]=useState(''),[allowances,setAllowances]=useState(new Map());
 useEffect(()=>{let active=true;setBusy(true);setErr('');(async()=>{try{const all=[];if(month)for(let n=0;;n+=500){
   let query=supabase.from('rrhh_haberes_obra').select('empresa,obra_id,trabajador_id,periodo,referencia,tipo,clave,concepto,monto,obras(nombre),maestro_personal(nombre,rut)').eq('empresa',company).eq('periodo',month);if(work)query=query.eq('obra_id',work.id);
   const {data,error}=await query.order('trabajador_id').order('obra_id').order('referencia').order('tipo').order('clave').range(n,n+499);
   if(error)throw error;all.push(...data);if(data.length<500)break;}
   // Inside a work the roster may come without ficha fields; read the RRHH monthly allowances the database lets this user see.
   const ids=[...new Set([...(work?workers.map(w=>w.id):[]),...all.map(r=>r.trabajador_id)].map(String))].filter(id=>!workers.find(w=>String(w.id)===id)?.otras_asignaciones);
   const found=new Map();for(let n=0;work&&ids.length&&n<ids.length;n+=200){const {data}=await supabase.from('maestro_personal_asignaciones').select('id,otras_asignaciones').eq('empresa',company).in('id',ids.slice(n,n+200));for(const a of data||[])found.set(String(a.id),a.otras_asignaciones||[]);}
   if(active){setRows(all);setAllowances(found);}}catch(e){if(active){setRows([]);setErr(e.message);}}finally{if(active)setBusy(false);}})();return()=>{active=false;};},[company,month,version]);
 const people=useMemo(()=>assignmentOverview(workers.filter(w=>(w.empresa||company)===company&&String(w.estado||'Activo').toLowerCase()!=='inactivo').map(w=>w.otras_asignaciones||!allowances.has(String(w.id))?w:{...w,otras_asignaciones:allowances.get(String(w.id))}),rows,month||''),[workers,company,rows,month,allowances]);
 const q=normal(search).trim(),visible=people.filter(p=>(!onlyRepeated||p.repeated)&&(!q||normal(p.worker.nombre).includes(q)||normal(p.worker.rut).replace(/[^0-9k]/g,'').includes(q.replace(/[^0-9k]/g,'')||'\u0000')));
 async function remove(item){setBusy(true);say('');try{await deleteWorkEarning(supabase,item.row);setRemoving(null);say('Haber de obra eliminado.');refresh(v=>v+1);}catch(e){say(e.message);}finally{setBusy(false);}}
 return <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 text-sm">
  <div><h3 className="text-base font-extrabold text-slate-800">Asignaciones por trabajador{work?' · '+work.nombre:''}</h3><p className="text-xs text-slate-500">Haberes de la ficha RRHH (asignaciones mensuales, colación y movilización) junto a los haberes registrados {work?'en esta obra':'en cada obra'} para el mes de nómina. Se marcan los conceptos que se repiten, por ejemplo "Asignación Teléfono" en la ficha y "Bono teléfono" en una obra.</p></div>
  <div className="grid gap-3 sm:grid-cols-3"><label className="font-bold">Mes de nómina<input className={control} type="month" value={month} onChange={e=>setMonth(e.target.value)}/></label>
   <label className="font-bold">Trabajador<input className={control} type="search" placeholder="Nombre o RUT" value={search} onChange={e=>setSearch(e.target.value)}/></label>
   <label className="flex items-end gap-2 pb-2"><input type="checkbox" checked={onlyRepeated} onChange={e=>setOnlyRepeated(e.target.checked)}/>Solo con posibles repetidos</label></div>
  {busy?<p role="status">Cargando asignaciones…</p>:err?<p role="alert" className="text-red-700">No se pudieron cargar los haberes de obra: {err}</p>:<p>{visible.length} trabajadores · {people.filter(p=>p.repeated).length} con posibles repetidos</p>}
  {notice&&<p role="status" className="font-bold text-blue-900">{notice}</p>}
  {visible.map(p=><article key={p.id} className={'rounded-xl border p-3 '+(p.repeated?'border-amber-300 bg-amber-50/40':'border-slate-200')}>
   <div className="flex flex-wrap items-center justify-between gap-2"><div><b>{p.worker.nombre}</b> <span className="text-xs text-slate-500">{p.worker.rut}</span>{p.repeated>0&&<strong className="ml-2 text-xs text-amber-800">⚠ {p.repeated} haberes con el mismo concepto</strong>}</div>
    {onEditWorker&&p.worker.empresa&&<button type="button" className="rounded-lg border px-3 py-1 text-xs font-bold text-blue-900" onClick={()=>onEditWorker(p.worker)}>Editar ficha RRHH</button>}</div>
   <div className="mt-2 overflow-x-auto"><table className="w-full text-left text-xs"><thead className="text-slate-500"><tr><th className="py-1 pr-2">Origen</th><th className="pr-2">Concepto</th><th className="pr-2">Monto base</th><th className="pr-2">Tipo</th><th className="pr-2">Vigencia</th><th className="pr-2">Cálculo</th><th/></tr></thead>
    <tbody>{p.items.map(i=><React.Fragment key={itemKey(i)}><tr className={'border-t '+(i.repeated?'bg-amber-100/60':'')}><td className="py-1 pr-2 font-bold">{i.source==='rrhh'?'RRHH':'Obra'} · {i.origin}</td><td className="pr-2">{i.name}{i.repeated&&<span className="ml-1 font-bold text-amber-800">repetido</span>}</td><td className="pr-2">{money(i.amount)}</td><td className="pr-2">{i.type}</td><td className="pr-2">{i.period}</td><td className="pr-2">{i.calc}</td>
     <td>{i.source==='obra'&&canDeleteObra&&<button type="button" disabled={busy} className="font-bold text-red-700" onClick={()=>{setRemoving(itemKey(i));say('');}}>Eliminar</button>}</td></tr>
     {removing===itemKey(i)&&<tr><td colSpan={7}><div role="alert" className="my-1 flex flex-wrap items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-2 text-red-800">¿Eliminar {i.name} de {i.origin}? No se puede deshacer.<button type="button" disabled={busy} className="rounded-lg bg-red-700 px-3 py-1 font-bold text-white" onClick={()=>remove(i)}>Sí, eliminar</button><button type="button" onClick={()=>setRemoving(null)}>Cancelar</button></div></td></tr>}</React.Fragment>)}</tbody></table></div>
   {p.items.some(i=>i.source==='rrhh')&&<p className="mt-1 text-[11px] text-slate-500">Las asignaciones de la ficha RRHH se quitan desde "Editar ficha RRHH".</p>}
  </article>)}
 </section>;
}
