import React,{useMemo,useRef,useState} from 'react';
import {Check} from 'lucide-react';
import PilePlan from './PilePlan';
import {ui,Chip,FilterChips,Notice,formatDay} from './QualityUi';
import {matchesPile,sortPiles} from '../utils/specialtyAdvance';

// Calidad → Pilas de grava → Topografía. One day at a time: the plan shows what is measured and
// the grid takes the levels of every pile of that day at once (typed, tabbed or pasted from Excel).
const columns=[['cota_inicial','Cota inicial (m)'],['cota_final','Cota final (m)'],['norte_real','Norte medido (m)'],['este_real','Este medido (m)'],['cota_real','Cota medida (NPT)']];
const historicalFields=['cota_inicial','cota_final','cst','bst','norte_real','este_real','cota_real','cota_diseno','deformacion','profundidad_control'];
const missing=v=>v==null||String(v).trim()==='';
const NONE='sin-ejecutar';

export default function SpecialtyTopographyBoard({sessions,elements,disabled,busy,save,refresh,initialDay=''}){
 const bySession=useMemo(()=>new Map(sessions.map(s=>[s.id,s])),[sessions]);
 const historical=useMemo(()=>new Map(sessions.filter(s=>s.estado==='historica').flatMap(s=>(s.datos?.pilas||[]).map(p=>[p.element_id,p.origen_excel||p]))),[sessions]);
 const dayOf=e=>bySession.get(e.sesion_id)?.fecha||NONE;
 const isPending=e=>{const t=e.topografia||{},h=historical.get(e.id)||{};return !!bySession.get(e.sesion_id)&&(missing(t.cota_inicial)||missing(t.cota_final)||historicalFields.some(k=>missing(t[k])&&!missing(h[k])));};
 const days=(()=>{const map=new Map();for(const e of elements){const d=dayOf(e);if(d===NONE)continue;const cur=map.get(d)||{day:d,total:0,pending:0};cur.total++;if(isPending(e))cur.pending++;map.set(d,cur);}return [...map.values()].sort((a,b)=>b.day.localeCompare(a.day));})();
 const unexecuted=elements.filter(e=>dayOf(e)===NONE).length;
 const [day,setDay]=useState(()=>initialDay||days.find(d=>d.pending)?.day||days[0]?.day||NONE);
 const [edits,setEdits]=useState({}),[search,setSearch]=useState(''),[onlyPending,setOnlyPending]=useState(false),[extra,setExtra]=useState(false),[limit,setLimit]=useState(60);
 const [saving,setSaving]=useState(false),[message,setMessage]=useState(''),[errors,setErrors]=useState({});
 const grid=useRef(null);
 const inDay=sortPiles(elements.filter(e=>dayOf(e)===day));
 const rows=inDay.filter(e=>(!onlyPending||isPending(e))&&matchesPile(e,search));
 const shown=rows.slice(0,limit),cols=extra?columns:columns.slice(0,2);
 const value=(e,k)=>edits[e.id]?.[k]??e.topografia?.[k]??'';
 const dirtyIds=Object.keys(edits).filter(id=>{const e=elements.find(x=>x.id===id);return e&&Object.entries(edits[id]).some(([k,v])=>String(v)!==String(e.topografia?.[k]??''));});
 const locked=disabled||busy||saving;
 const set=(id,k,v)=>{setMessage('');setEdits(prev=>({...prev,[id]:{...prev[id],[k]:String(v).trim().replace(',','.')}}));};
 const focusCell=(row,col)=>grid.current?.querySelector(`[data-cell="${row}:${col}"]`)?.focus();
 // A block copied from Excel fills the grid from the focused cell, down and to the right.
 const paste=(event,row,col)=>{const text=event.clipboardData.getData('text');if(!/[\t\n]/.test(text.trim()))return;event.preventDefault();
  const lines=text.replace(/\r/g,'').split('\n').filter((l,i,a)=>l!==''||i<a.length-1);
  setMessage('');setEdits(prev=>{const next={...prev};lines.forEach((line,i)=>{const e=shown[row+i];if(!e)return;line.split('\t').forEach((cell,j)=>{const key=cols[col+j]?.[0];if(key)next[e.id]={...next[e.id],[key]:cell.trim().replace(',','.')};});});return next;});};
 const keyDown=(event,row,col)=>{if(event.key==='Enter'||event.key==='ArrowDown'){event.preventDefault();focusCell(row+1,col);}else if(event.key==='ArrowUp'){event.preventDefault();focusCell(row-1,col);}};
 const withHistory=inDay.filter(e=>historicalFields.some(k=>missing(value(e,k))&&!missing(historical.get(e.id)?.[k])));
 const copyHistory=()=>setEdits(prev=>{const next={...prev};for(const e of withHistory){const h=historical.get(e.id);next[e.id]={...next[e.id],...Object.fromEntries(historicalFields.filter(k=>missing(value(e,k))&&!missing(h[k])).map(k=>[k,String(h[k]).replace(',','.')]))};}return next;});
 const commit=async()=>{
  const invalid=Object.fromEntries(dirtyIds.filter(id=>Object.values(edits[id]).some(v=>!missing(v)&&!Number.isFinite(Number(v)))).map(id=>[id,'Revisa los valores numéricos.']));
  if(Object.keys(invalid).length){setErrors(invalid);setMessage('Hay valores que no son números. Corrígelos antes de guardar.');return;}
  setSaving(true);setErrors({});setMessage('');const failed={},done=[];
  for(const id of dirtyIds){const e=elements.find(x=>x.id===id);try{await save(e,{...e.topografia,...edits[id]});done.push(id);}catch(err){failed[id]=err.message;}}
  try{await refresh();}catch{/* the grid keeps the typed values; the next refresh brings the saved ones */}
  setEdits(prev=>Object.fromEntries(Object.entries(prev).filter(([id])=>!done.includes(id))));setErrors(failed);setSaving(false);
  setMessage(Object.keys(failed).length?`${done.length} ${done.length===1?'pila guardada':'pilas guardadas'}. ${Object.keys(failed).length} no se ${Object.keys(failed).length===1?'pudo':'pudieron'} guardar: revisa las filas marcadas.`:`${done.length} ${done.length===1?'pila guardada':'pilas guardadas'}.`);
 };
 const pick=p=>{const target=dayOf(p);if(target!==day){setDay(target);setSearch('');setOnlyPending(false);setLimit(60);return;}
  const index=shown.findIndex(e=>e.id===p.id);if(index<0){setSearch('');setOnlyPending(false);setLimit(inDay.length);}
  requestAnimationFrame(()=>focusCell(Math.max(0,sortPiles(inDay).findIndex(e=>e.id===p.id)),0));};
 const totalPending=days.reduce((n,d)=>n+d.pending,0);
 return <section aria-label="Topografía por pila" className="space-y-4">
  <div className={`${ui.card} p-4`}>
   <div className="flex flex-wrap items-center justify-between gap-2"><div><h4 className={ui.title}>Topografía por jornada</h4><p className="mt-1 text-xs text-slate-500">Elige una jornada y completa las cotas de todas sus pilas en la misma tabla. Puedes pegar una columna copiada desde Excel.</p></div>
    {totalPending?<Chip tone="warn">{totalPending} {totalPending===1?'pila pendiente':'pilas pendientes'}</Chip>:<Chip tone="ok"><Check className="h-3 w-3"/>Sin pendientes</Chip>}</div>
   <div role="group" aria-label="Jornada" className="mt-3 flex gap-2 overflow-x-auto pb-1">
    {days.map(d=><button type="button" key={d.day} aria-pressed={day===d.day} aria-label={`Jornada ${formatDay(d.day)}`} onClick={()=>{setDay(d.day);setLimit(60);}} className={`shrink-0 rounded-xl border px-3 py-2 text-left transition cursor-pointer ${day===d.day?'border-blue-900 bg-blue-50':'border-slate-200 bg-white hover:bg-slate-50'}`}>
     <span className="block text-xs font-extrabold text-slate-900">{formatDay(d.day)}</span>
     <span className={`mt-0.5 block text-[11px] font-bold ${d.pending?'text-amber-700':'text-emerald-700'}`}>{d.pending?`${d.total-d.pending} de ${d.total} medidas`:`${d.total} medidas`}</span></button>)}
    {unexecuted>0&&<button type="button" aria-pressed={day===NONE} aria-label="Pilas sin ejecutar" onClick={()=>{setDay(NONE);setLimit(60);}} className={`shrink-0 rounded-xl border px-3 py-2 text-left transition cursor-pointer ${day===NONE?'border-blue-900 bg-blue-50':'border-dashed border-slate-300 bg-white hover:bg-slate-50'}`}>
     <span className="block text-xs font-extrabold text-slate-900">Sin ejecutar</span><span className="mt-0.5 block text-[11px] font-bold text-slate-500">{unexecuted} pilas</span></button>}
    {!days.length&&!unexecuted&&<p className="text-sm text-slate-500">Esta partida aún no tiene pilas.</p>}
   </div>
  </div>
  {disabled&&<Notice>Tu rol necesita permiso de edición de topografía para guardar mediciones.</Notice>}
  <div className="grid gap-4 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
   <div className={`${ui.card} self-start p-4`}><h4 className={ui.title}>Plano de pilas</h4><p className="mb-3 mt-1 text-xs text-slate-500">Toca una pila para ir a su fila. Las de otra jornada te llevan a esa jornada.</p>
    <PilePlan elements={elements} label="Plano de pilas de topografía" onPick={pick} tone={p=>dayOf(p)!==day?'mute':day===NONE?'idle':isPending(p)?'warn':'ok'} legend={day===NONE?[['idle','Sin ejecutar'],['mute','Otras pilas']]:[['ok','Medida'],['warn','Pendiente'],['mute','Otra jornada']]}/></div>
   <div className={`${ui.card} min-w-0 overflow-hidden`}>
    <div className="flex flex-wrap items-end justify-between gap-3 p-4">
     <div><h4 className={ui.title}>{day===NONE?'Pilas sin ejecutar':`Jornada ${formatDay(day)}`}</h4><p role="status" className="mt-1 text-xs text-slate-500">{rows.length} {rows.length===1?'pila':'pilas'}{rows.length!==inDay.length?` de ${inDay.length}`:''}</p></div>
     <div className="flex flex-wrap items-end gap-2">
      <label className={ui.label}>Número de pila<input className={`${ui.field} !py-1.5`} type="search" placeholder="Ej.: 101" value={search} onChange={e=>{setSearch(e.target.value);setLimit(60);}}/></label>
      {day!==NONE&&<FilterChips label="Filtrar pilas" value={onlyPending?'pending':'all'} onChange={v=>{setOnlyPending(v==='pending');setLimit(60);}} items={[['all','Todas',inDay.length],['pending','Pendientes',inDay.filter(isPending).length]]}/>}
      <button type="button" className={ui.button} aria-pressed={extra} onClick={()=>setExtra(!extra)}>{extra?'Ocultar coordenadas medidas':'Mostrar coordenadas medidas'}</button>
     </div>
    </div>
    {withHistory.length>0&&<div className="mx-4 mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-900"><span>Hay mediciones del Excel histórico para {withHistory.length} {withHistory.length===1?'pila':'pilas'} de esta jornada.</span><button type="button" className={ui.button} disabled={locked} onClick={copyHistory}>Copiar datos históricos faltantes</button></div>}
    <div ref={grid} className="max-h-[560px] overflow-auto border-t border-slate-200"><table className="w-full border-collapse">
     <thead className="sticky top-0 z-10"><tr><th scope="col" className={ui.th}>Pila</th>{cols.map(([k,label])=><th scope="col" key={k} className={ui.th}>{label}</th>)}<th scope="col" className={ui.th}>Estado</th></tr></thead>
     <tbody>{shown.map((e,row)=>{const dirty=dirtyIds.includes(e.id);return <tr key={e.id} className={errors[e.id]?'bg-red-50':dirty?'bg-amber-50/60':''}>
      <th scope="row" className={`${ui.td} whitespace-nowrap text-left`}><span className="font-extrabold text-slate-900">{e.numero}</span><span className="block text-[11px] font-normal text-slate-500">{e.frente||'Sin frente'}</span></th>
      {cols.map(([k,label],col)=><td key={k} className={`${ui.td} !px-2 !py-1.5`}><input data-cell={`${row}:${col}`} aria-label={`${label} · Pila ${e.numero}`} inputMode="decimal" disabled={locked} value={value(e,k)} onChange={ev=>set(e.id,k,ev.target.value)} onPaste={ev=>paste(ev,row,col)} onKeyDown={ev=>keyDown(ev,row,col)} className="w-full min-w-[5.5rem] rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm tabular-nums text-slate-900 disabled:bg-slate-50"/></td>)}
      <td className={`${ui.td} whitespace-nowrap`}>{errors[e.id]?<span role="alert" className="text-xs font-bold text-red-700">{errors[e.id]}</span>:dirty?<Chip tone="info">Sin guardar</Chip>:day===NONE?<Chip>Sin ejecutar</Chip>:isPending(e)?<Chip tone="warn">Pendiente</Chip>:<Chip tone="ok"><Check className="h-3 w-3"/>Completa</Chip>}</td>
     </tr>;})}
     {!shown.length&&<tr><td colSpan={cols.length+2} className="p-8 text-center text-sm text-slate-500">No hay pilas que coincidan con los filtros.</td></tr>}</tbody>
    </table></div>
    {rows.length>limit&&<div className="border-t border-slate-200 p-3 text-center"><button type="button" className={ui.link} onClick={()=>setLimit(limit+60)}>Ver más pilas</button></div>}
    <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white p-3">
     <p role="status" className="text-xs font-semibold text-slate-700">{message||(dirtyIds.length?`${dirtyIds.length} ${dirtyIds.length===1?'pila con cambios':'pilas con cambios'} sin guardar`:'Sin cambios pendientes')}</p>
     <div className="flex gap-2"><button type="button" className={ui.button} disabled={locked||!dirtyIds.length} onClick={()=>{setEdits({});setErrors({});setMessage('');}}>Descartar</button>
      <button type="button" className={ui.primary} disabled={locked||!dirtyIds.length} onClick={commit}>{saving?'Guardando…':'Guardar topografía'}</button></div>
    </div>
   </div>
  </div>
 </section>;
}
