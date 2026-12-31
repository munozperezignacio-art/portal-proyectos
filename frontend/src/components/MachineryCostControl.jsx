import React,{useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {supabase} from '../supabaseClient';
import WorkPersonnelAllocations from './WorkPersonnelAllocations';
const money=n=>n==null?'Tarifa pendiente':Number(n).toLocaleString('es-CL',{style:'currency',currency:'CLP',maximumFractionDigits:0});
export default function MachineryCostControl({approved=[],rows,periods,sharedDays=[],decisions=[],obra,company,canEdit,onSaved,parts=[],user,failures=[],maintenances=[],works=[]}){
 const today=new Date().toLocaleDateString('en-CA',{timeZone:'America/Santiago'});
 const [edit,setEdit]=useState(null),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const reactivationDialog=useRef(null),offDialog=useRef(null);
 const [tab,setTab]=useState('partidas'),[offOpen,setOffOpen]=useState(false),[actionsHost,setActionsHost]=useState(null),[shownGroups,setShownGroups]=useState(12),[sharedOpen,setSharedOpen]=useState(false),[sharedDaysOpen,setSharedDaysOpen]=useState([]),[picked,setPicked]=useState([]),[target,setTarget]=useState(''),[sharedReason,setSharedReason]=useState(''),[sharedAmount,setSharedAmount]=useState(''),[sharedError,setSharedError]=useState(false);
 const sharedDialog=useRef(null);
 useEffect(()=>{if(sharedOpen&&!sharedDialog.current?.open)sharedDialog.current?.showModal();},[sharedOpen]);
 useEffect(()=>{if(offOpen&&!offDialog.current?.open)offDialog.current?.showModal();},[offOpen]);
 useEffect(()=>{if(edit?.tipo==='restablecer'&&!reactivationDialog.current?.open)reactivationDialog.current?.showModal();},[edit]);
 const [offDate,setOffDate]=useState(today),[offPeriod,setOffPeriod]=useState('');
 const assignments=periods.filter(p=>String(p.obra_id)===String(obra.id)&&p.desde<=offDate&&(!p.hasta||p.hasta>offDate));
 async function endAssignment(){
  if(busy||!canEdit||!assignments.some(p=>String(p.id)===offPeriod))return;
  setBusy(true);try{const {error}=await supabase.rpc('baja_equipo_obra',{p_empresa:company,p_obra:obra.id,p_periodo:Number(offPeriod),p_fecha:offDate});if(error)throw error;await onSaved();setOffPeriod('');setOffOpen(false);setMessage('Asignación cerrada en esta obra. Se conservó el historial.');}catch(e){setMessage(e.message);}finally{setBusy(false);}
 }
 const save=async e=>{e.preventDefault();if(!canEdit||busy)return;setBusy(true);setMessage('');try{
   const payload={empresa:company,equipo_id:Number(edit.equipo_id),obra_id:obra.id,fecha:edit.fecha,tipo:edit.tipo,periodo_id:edit.periodo_id||null,motivo:edit.motivo,monto:edit.tipo==='confirmar'?Number(edit.monto):null};
   const {error}=await supabase.from('maquinaria_decisiones_costo').upsert(payload,{onConflict:'empresa,equipo_id,fecha'});if(error)throw error;
   await onSaved();setEdit(null);setMessage(edit.tipo==='restablecer'?'Cargo reactivado. Se actualizó el listado sin duplicar cargos.':'Decisión guardada. El cargo se recalculó sin duplicarse.');
 }catch(error){setMessage(error.message);}finally{setBusy(false);}};
 const periodFor=r=>r.periodo_id||periods.find(p=>String(p.equipo_id)===String(r.equipo_id)&&String(p.obra_id)===String(obra.id)&&p.desde<=r.fecha&&(!p.hasta||r.fecha<p.hasta))?.id;
 // Nombre legible de cada equipo: las decisiones solo guardan su id.
 const names=new Map();
 [...periods,...rows,...sharedDays].forEach(x=>{const label=[x.equipo_tipo,x.equipo_patente].filter(Boolean).join(' ');if(label&&!names.has(String(x.equipo_id)))names.set(String(x.equipo_id),label);});
 const equipmentName=id=>names.get(String(id))||`Equipo ${id}`;
 const longDay=d=>new Date(`${d}T12:00:00Z`).toLocaleDateString('es-CL',{timeZone:'UTC',weekday:'short',day:'numeric',month:'short',year:'numeric'});
 const monthTitle=m=>{const t=new Date(`${m}-01T12:00:00Z`).toLocaleDateString('es-CL',{timeZone:'UTC',month:'long',year:'numeric'});return t.charAt(0).toUpperCase()+t.slice(1);};
 const excluded=decisions.filter(d=>String(d.obra_id)===String(obra.id)&&['no_uso','retiro'].includes(d.tipo));
 // Un renglón por fecha y motivo, con sus equipos al lado, en vez de una fila por equipo.
 const groups=[];
 [...excluded].sort((a,b)=>b.fecha.localeCompare(a.fecha)||a.tipo.localeCompare(b.tipo)||String(a.motivo||'').localeCompare(String(b.motivo||''))||Number(a.equipo_id)-Number(b.equipo_id)).forEach(d=>{
  const key=`${d.fecha}|${d.tipo}|${d.motivo||''}`;let g=groups.find(x=>x.key===key);if(!g){g={key,fecha:d.fecha,tipo:d.tipo,motivo:d.motivo,items:[]};groups.push(g);}g.items.push(d);});
 const shownList=groups.slice(0,shownGroups);
 const shared=sharedDays.filter(r=>String(r.obra_id)===String(obra.id)).sort((a,b)=>b.fecha.localeCompare(a.fecha));
 const sharedGroups=[...new Set(shared.map(r=>String(r.equipo_id)))].map(id=>{const items=shared.filter(r=>String(r.equipo_id)===id);return {id,items,total:items.reduce((n,r)=>n+(Number(r.monto_candidato)||0),0)};}).sort((a,b)=>b.total-a.total);
 const sharedVisible=sharedOpen&&shared.length>0;
 // Selección de varios equipos y días: una sola decisión los manda a la obra elegida.
 const dayKey=r=>`${r.equipo_id}:${r.fecha}`;
 const optionsOf=r=>r.opciones?.length?r.opciones:[{obra_id:String(obra.id),periodo_id:periodFor(r)||null,monto:r.monto_candidato}];
 const chosen=shared.filter(r=>picked.includes(dayKey(r)));
 const workName=id=>String(id)===String(obra.id)?`Esta obra (${obra.nombre})`:works.find(w=>String(w.id)===String(id))?.nombre||`Obra ${id}`;
 // Solo se ofrecen las obras donde todos los días marcados tienen asignado el equipo.
 const targets=chosen.length?optionsOf(chosen[0]).map(o=>String(o.obra_id)).filter(id=>chosen.every(r=>optionsOf(r).some(o=>String(o.obra_id)===id))):[];
 const dest=targets.includes(target)?target:targets.includes(String(obra.id))?String(obra.id):targets[0]||'';
 const optionFor=r=>optionsOf(r).find(o=>String(o.obra_id)===dest);
 const chosenTotal=chosen.reduce((n,r)=>n+(Number(optionFor(r)?.monto)||0),0);
 const toggle=(items,on)=>{const keys=items.map(dayKey);setPicked(old=>on?[...new Set([...old,...keys])]:old.filter(k=>!keys.includes(k)));setSharedAmount('');};
 const closeShared=()=>{setSharedOpen(false);setPicked([]);setSharedReason('');setSharedAmount('');setTarget('');};
 const saveShared=async e=>{e.preventDefault();if(!canEdit||busy||!chosen.length||!dest)return;setBusy(true);setMessage('');try{
   const payload=chosen.map(r=>{const o=optionFor(r);return {empresa:company,equipo_id:Number(r.equipo_id),obra_id:Number(dest),fecha:r.fecha,tipo:'confirmar',periodo_id:o.periodo_id||null,motivo:sharedReason,monto:chosen.length===1&&sharedAmount!==''?Number(sharedAmount):Number(o.monto)};});
   const {error}=await supabase.from('maquinaria_decisiones_costo').upsert(payload,{onConflict:'empresa,equipo_id,fecha'});if(error)throw error;
   const n=chosen.length,where=String(dest)===String(obra.id)?'esta obra':workName(dest);
   await onSaved();setPicked([]);setSharedReason('');setSharedAmount('');setSharedError(false);setMessage(`${n===1?'Se cargó 1 día':`Se cargaron ${n} días`} a ${where}.`);
 }catch(error){setSharedError(true);setMessage(error.message);}finally{setBusy(false);}};
 useEffect(()=>{if(sharedOpen&&!shared.length){setSharedOpen(false);setPicked([]);}},[sharedOpen,shared.length]);
 const tabs=[['partidas','Reparto a partidas',null],['excluidos','No cargados',excluded.length]];
 return <section aria-label="Costos de maquinaria" className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 text-sm">
  <div className="flex flex-wrap items-start justify-between gap-3">
   <div className="min-w-0 flex-1"><h4 className="text-base font-black text-slate-900">Costos de maquinaria</h4><p className="mt-1 max-w-3xl text-xs text-slate-600">Cada equipo asignado genera un cargo por día hábil. Sábados, domingos y feriados solo cuentan si tienen reporte de uso. Cuando la obra aprueba el cargo mensual de equipos propios, ese cargo reemplaza este cálculo en su período.</p></div>
   <div className="flex flex-wrap gap-2">{shared.length>0&&<button type="button" onClick={()=>{setMessage('');setEdit(null);setSharedError(false);setSharedOpen(true);}} className="shrink-0 rounded-lg border border-amber-400 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900">Equipos compartidos por resolver <span className="ml-1 rounded-full bg-amber-200 px-2 py-0.5 tabular-nums">{shared.length}</span></button>}<span ref={setActionsHost} className="contents"/>{canEdit&&<button type="button" onClick={()=>{setMessage('');setOffOpen(true);}} className="shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700">Dar de baja un equipo</button>}</div>
  </div>
  <div role="note" aria-label="Cargos aprobados" className={`rounded-xl border p-3 text-xs ${approved.length?'border-emerald-200 bg-emerald-50 text-emerald-950':'border-slate-200 bg-slate-50 text-slate-600'}`}>
   {approved.length?<><p className="font-bold">Equipos propios rectificados con el cargo aprobado</p><ul className="mt-1 space-y-0.5">{approved.map(c=><li key={c.id}>{c.desde.split('-').reverse().join('/')} al {c.hasta.split('-').reverse().join('/')}: {money(c.despues)} según el cargo aprobado. El cálculo por asignación daba {money(c.antes)}{c.quitados?`, con ${c.quitados} ${c.quitados===1?'día que el cargo no cobra':'días que el cargo no cobra'}`:''}{c.agregados?` y ${c.agregados} ${c.agregados===1?'día agregado':'días agregados'} por el cargo`:''}.</li>)}</ul><p className="mt-1">Los demás períodos y los equipos arrendados son provisorios: siguen el cálculo por asignación y reportes.</p></>
    :<p>Costo provisorio de equipos propios: ningún cargo mensual de esta obra está aprobado todavía. Al aprobarse, el cargo reemplaza este cálculo en su período.</p>}
  </div>
  <div role="tablist" aria-label="Secciones de costos de maquinaria" className="flex gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1">{tabs.map(([id,label,n])=><button key={id} type="button" role="tab" aria-selected={tab===id} onClick={()=>setTab(id)} className="whitespace-nowrap rounded-lg px-3 py-2 text-xs font-bold text-slate-600 aria-selected:bg-white aria-selected:text-indigo-900 aria-selected:shadow-sm">{label}{n!=null&&<span className="ml-2 rounded-full bg-slate-200 px-2 py-0.5 text-[11px] tabular-nums text-slate-700">{n}</span>}</button>)}</div>
  {message&&!offOpen&&!sharedVisible&&edit?.tipo!=='restablecer'&&<p role="status" className="rounded-lg bg-blue-50 p-3 text-sm">{message}</p>}
  <div hidden={tab!=='partidas'}><WorkPersonnelAllocations machinery actionsHost={actionsHost} failures={failures} maintenances={maintenances} suppliedRows={rows} obra={obra} user={user||{empresa:company}} parts={parts} onSaved={onSaved}/></div>
  {tab==='excluidos'&&<div className="space-y-3">
   <p className="text-xs text-slate-600">Días que no se cargan a esta obra, agrupados por fecha y motivo.{canEdit?' Toca un equipo para reactivar su cargo.':''}</p>
   {!groups.length&&<p className="rounded-xl border border-slate-200 p-4 text-xs text-slate-500">No hay días excluidos ni retiros en esta obra.</p>}
   {groups.length>0&&<ul aria-label="Días no cargados" className="overflow-hidden rounded-xl border border-slate-200">{shownList.map((g,i)=><React.Fragment key={g.key}>
    {(i===0||shownList[i-1].fecha.slice(0,7)!==g.fecha.slice(0,7))&&<li className="border-b border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">{monthTitle(g.fecha.slice(0,7))}</li>}
    <li className="grid gap-2 border-b border-slate-100 px-3 py-2.5 last:border-b-0 lg:grid-cols-[15rem_minmax(0,1fr)]">
     <div className="min-w-0"><p className="text-sm font-bold text-slate-900">{longDay(g.fecha)}</p><p className="break-words text-xs text-slate-600"><span className={`mr-1.5 rounded px-1.5 py-0.5 text-[11px] font-bold ${g.tipo==='retiro'?'bg-rose-100 text-rose-900':'bg-amber-100 text-amber-900'}`}>{g.tipo==='retiro'?'Retiro':'No cargado'}</span>{g.motivo||'Sin motivo registrado'}</p></div>
     <div className="flex flex-wrap content-start gap-1.5">{g.items.map(d=>canEdit
      ?<button key={d.equipo_id} type="button" disabled={busy} aria-label={`Reactivar cargo ${equipmentName(d.equipo_id)} ${d.fecha}`} title="Reactivar cargo" onClick={()=>{setMessage('');setEdit({...d,tipo:'restablecer',motivo:'Reactivar cargo automático',equipo_patente:d.equipo_id});}} className="rounded-full border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-800 hover:border-indigo-400 hover:bg-indigo-50 disabled:opacity-40">{equipmentName(d.equipo_id)} <span aria-hidden="true" className="text-indigo-700">↺</span></button>
      :<span key={d.equipo_id} className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700">{equipmentName(d.equipo_id)}</span>)}</div>
    </li></React.Fragment>)}</ul>}
   {groups.length>shownGroups&&<button type="button" onClick={()=>setShownGroups(n=>n+24)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700">Ver anteriores ({groups.length-shownGroups})</button>}
  </div>}
 {edit?.tipo==='restablecer'&&createPortal(<dialog ref={reactivationDialog} aria-labelledby="reactivate-charge-title" onCancel={e=>{e.preventDefault();if(!busy)setEdit(null);}} className="fixed inset-0 m-auto max-h-[94dvh] w-[calc(100%-1.5rem)] max-w-lg overflow-y-auto rounded-2xl border-0 bg-white p-5 shadow-2xl backdrop:bg-slate-950/50 sm:p-6">
  <div className="mb-4 flex items-start justify-between gap-3 border-b border-slate-200 pb-3"><h3 id="reactivate-charge-title" className="text-lg font-black text-slate-900">Reactivar cargo</h3><button type="button" disabled={busy} aria-label="Cerrar confirmación" onClick={()=>setEdit(null)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100">✕</button></div>
  <form onSubmit={save} className="space-y-4">
   <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm"><p>{equipmentName(edit.equipo_id)} · {obra.nombre}</p><p className="mt-1 font-bold">Fecha del cargo: {edit.fecha}</p></div>
   <p className="text-sm text-slate-600">Se quitará la exclusión seleccionada y se volverá a calcular el cargo según las reglas de asignación y uso. No se modificarán reportes ni tarifas.</p>
   <label className="block text-xs font-bold text-slate-700">Motivo / respaldo<input required disabled={busy} value={edit.motivo} onChange={e=>setEdit({...edit,motivo:e.target.value})} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-3 text-sm"/></label>
   {message&&<p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{message}</p>}
   <div className="flex justify-end gap-2 border-t border-slate-200 pt-4"><button autoFocus type="button" disabled={busy} onClick={()=>setEdit(null)} className="rounded-xl bg-slate-100 px-4 py-3 text-sm font-bold">Cancelar</button><button type="submit" disabled={busy||!canEdit} className="rounded-xl bg-blue-900 px-4 py-3 text-sm font-bold text-white disabled:opacity-50">{busy?'Reactivando…':'Confirmar reactivación'}</button></div>
  </form>
 </dialog>,document.body)}
 {offOpen&&createPortal(<dialog ref={offDialog} aria-labelledby="equipment-off-title" onCancel={e=>{e.preventDefault();if(!busy)setOffOpen(false);}} className="fixed inset-0 m-auto max-h-[94dvh] w-[calc(100%-1.5rem)] max-w-lg overflow-y-auto rounded-2xl border-0 bg-white p-5 shadow-2xl backdrop:bg-slate-950/50 sm:p-6">
  <div className="mb-4 flex items-start justify-between gap-3 border-b border-slate-200 pb-3"><h3 id="equipment-off-title" className="text-lg font-black text-slate-900">Dar de baja un equipo de esta obra</h3><button type="button" disabled={busy} aria-label="Cerrar baja de equipo" onClick={()=>setOffOpen(false)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100">✕</button></div>
  <form onSubmit={e=>{e.preventDefault();endAssignment();}} className="space-y-4">
   <p className="text-sm text-slate-600">Cierra la asignación del equipo en esta obra. La fecha de baja es el primer día sin asignación. No elimina el equipo, sus reportes ni los cargos ya confirmados.</p>
   <label className="block text-xs font-bold text-slate-700">Fecha de baja<input required type="date" max={today} disabled={busy} value={offDate} onChange={e=>{setOffDate(e.target.value);setOffPeriod('');}} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-3 text-sm font-normal"/></label>
   <label className="block text-xs font-bold text-slate-700">Equipo<select required disabled={busy} value={offPeriod} onChange={e=>setOffPeriod(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm font-normal"><option value="">Seleccionar…</option>{assignments.map(p=><option key={p.id} value={p.id}>{p.equipo_patente} · {p.equipo_tipo}</option>)}</select></label>
   {!assignments.length&&<p className="text-xs text-slate-500">No hay equipos asignados a esta obra en esa fecha.</p>}
   {message&&<p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{message}</p>}
   <div className="flex justify-end gap-2 border-t border-slate-200 pt-4"><button type="button" disabled={busy} onClick={()=>setOffOpen(false)} className="rounded-xl bg-slate-100 px-4 py-3 text-sm font-bold">Cancelar</button><button type="submit" disabled={busy||!offPeriod||offDate>today} className="rounded-xl bg-rose-700 px-4 py-3 text-sm font-bold text-white disabled:opacity-50">{busy?'Guardando…':'Dar de baja en esta obra'}</button></div>
  </form>
 </dialog>,document.body)}
 {sharedVisible&&createPortal(<dialog ref={sharedDialog} aria-labelledby="shared-equipment-title" onCancel={e=>{e.preventDefault();if(!busy)closeShared();}} className="fixed inset-0 m-auto max-h-[94dvh] w-[calc(100%-1.5rem)] max-w-2xl overflow-hidden rounded-2xl border-0 bg-white p-0 shadow-2xl backdrop:bg-slate-950/50">
  <div className="flex max-h-[94dvh] flex-col">
  <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 sm:px-6"><div><h3 id="shared-equipment-title" className="text-lg font-black text-slate-900">Equipos compartidos por resolver</h3><p className="text-xs text-slate-500">{shared.length===1?'1 día':`${shared.length} días`} de {sharedGroups.length===1?'1 equipo':`${sharedGroups.length} equipos`}. Están asignados a más de una obra y no suman en ninguna hasta que elijas a cuál van.{canEdit?' Marca equipos o días y elige la obra.':''}</p></div><button type="button" disabled={busy} aria-label="Cerrar equipos compartidos" onClick={closeShared} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100">✕</button></div>
  <div data-shared-list className="min-h-0 flex-1 overflow-y-auto px-5 pb-1 pt-4 sm:px-6">
  {message&&<p role={sharedError?'alert':'status'} className={`mb-3 rounded-lg p-3 text-sm ${sharedError?'bg-rose-50 text-rose-700':'bg-blue-50'}`}>{message}</p>}
  {canEdit&&<label className="mb-2 flex items-center gap-2 text-xs font-bold text-slate-700"><input type="checkbox" disabled={busy} checked={chosen.length===shared.length} ref={el=>{if(el)el.indeterminate=chosen.length>0&&chosen.length<shared.length;}} onChange={e=>toggle(shared,e.target.checked)} className="h-4 w-4"/>Seleccionar todo</label>}
  <ul aria-label="Equipos compartidos" className="space-y-2">{sharedGroups.map(g=>{const opened=sharedDaysOpen.includes(g.id),label=equipmentName(g.id),on=g.items.filter(r=>picked.includes(dayKey(r))).length;return <li key={g.id} className={`rounded-xl border p-3 ${on?'border-indigo-300 bg-indigo-50/40':'border-slate-200'}`}>
   <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
    {canEdit&&<input type="checkbox" disabled={busy} aria-label={`Seleccionar ${label}`} checked={on===g.items.length} ref={el=>{if(el)el.indeterminate=on>0&&on<g.items.length;}} onChange={e=>toggle(g.items,e.target.checked)} className="h-4 w-4 shrink-0"/>}
    <div className="min-w-0 flex-1 basis-56"><p className="break-words text-sm font-bold text-slate-900">{label}</p><p className="text-xs text-slate-600">{g.items.length===1?`1 día · ${longDay(g.items[0].fecha)}`:`${g.items.length} días · del ${longDay(g.items.at(-1).fecha)} al ${longDay(g.items[0].fecha)}`} · <b className="tabular-nums">{money(g.total)}</b>{on>0&&on<g.items.length&&<span className="ml-1 font-bold text-indigo-900">· {on} marcados</span>}</p></div>
    {g.items.length>1&&<button type="button" aria-expanded={opened} aria-label={`Ver días ${label}`} onClick={()=>setSharedDaysOpen(old=>opened?old.filter(id=>id!==g.id):[...old,g.id])} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700">{opened?'Ocultar días':'Elegir días'}</button>}
   </div>
   {opened&&<ul className="mt-2 divide-y divide-slate-100 border-t border-slate-100">{g.items.map(r=><li key={r.fecha}><label className="flex items-center gap-3 py-2 text-xs">{canEdit&&<input type="checkbox" disabled={busy} aria-label={`Seleccionar ${label} ${r.fecha}`} checked={picked.includes(dayKey(r))} onChange={e=>toggle([r],e.target.checked)} className="h-4 w-4"/>}<span>{longDay(r.fecha)}</span><span className="ml-auto tabular-nums">{money(r.monto_candidato)}</span></label></li>)}</ul>}
  </li>;})}</ul>
  </div>
  {canEdit&&chosen.length>0&&<form onSubmit={saveShared} aria-label="Cargar selección" className="mx-5 mb-5 mt-3 shrink-0 space-y-3 rounded-xl border border-indigo-200 bg-indigo-50 p-3 sm:mx-6 sm:mb-6 sm:p-4">
   <p className="text-sm font-bold text-slate-900">{chosen.length===1?'1 día marcado':`${chosen.length} días marcados`} · <span className="tabular-nums">{money(chosen.length===1&&sharedAmount!==''?Number(sharedAmount):chosenTotal)}</span></p>
   <div className="grid gap-3 sm:grid-cols-2">
    <label className="block text-xs font-bold text-slate-700">Cargar a<select required disabled={busy} value={dest} onChange={e=>{setTarget(e.target.value);setSharedAmount('');}} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-normal">{targets.map(id=><option key={id} value={id}>{workName(id)}</option>)}</select></label>
    {chosen.length===1&&<label className="block text-xs font-bold text-slate-700">Monto<input required min="0" step="1" type="number" disabled={busy} value={sharedAmount!==''?sharedAmount:optionFor(chosen[0])?.monto??''} onChange={e=>setSharedAmount(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-normal"/></label>}
    <label className={`block text-xs font-bold text-slate-700 ${chosen.length===1?'sm:col-span-2':''}`}>Motivo / respaldo<input required disabled={busy} value={sharedReason} onChange={e=>setSharedReason(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-normal"/></label>
   </div>
   {!targets.length&&<p className="text-xs text-rose-700">Los días marcados no comparten una misma obra. Márcalos por separado.</p>}
   {chosen.length>1&&<p className="text-xs text-slate-600">Cada día queda con el monto de su tarifa en la obra elegida.</p>}
   <div className="flex justify-end gap-2"><button type="button" disabled={busy} onClick={()=>{setPicked([]);setSharedAmount('');}} className="rounded-xl bg-white px-4 py-2.5 text-sm font-bold">Quitar selección</button><button type="submit" disabled={busy||!dest} className="rounded-xl bg-indigo-900 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">{busy?'Guardando…':chosen.length===1?'Cargar 1 día':`Cargar ${chosen.length} días`}</button></div>
  </form>}
  </div>
 </dialog>,document.body)}
 </section>;
}
