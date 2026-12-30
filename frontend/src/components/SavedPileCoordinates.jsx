import React,{useRef,useState} from 'react';
import {Plus,Upload,History,Pencil} from 'lucide-react';
import PileCatalogDialog from './PileCatalogDialog';
import PilePlan from './PilePlan';
import {ui,Chip} from './QualityUi';
import {matchesPile} from '../utils/specialtyAdvance';

// The pile catalogue of a partida: its plan by coordinates beside the table. Touching a pile on the
// plan finds it in the table, so nobody has to scroll a long list to check or correct one.
export default function SavedPileCoordinates({elements,workId,partId,state={},onSaved}){
 const [editor,setEditor]=useState(null),[notice,setNotice]=useState('');
 const [search,setSearch]=useState(''),[front,setFront]=useState(''),[selected,setSelected]=useState('');
 const table=useRef(null);
 const frontOf=e=>e.frente||'Sin frente';
 const fronts=[...new Set(elements.map(frontOf))].sort();
 const rows=elements.filter(e=>(!front||frontOf(e)===front)&&matchesPile(e,search)).sort((a,b)=>String(a.numero).localeCompare(String(b.numero),'es',{numeric:true}));
 const visible=new Set(rows.map(e=>e.id)),executed=elements.filter(e=>e.sesion_id).length;
 const pick=p=>{setSelected(p.id);if(!visible.has(p.id)){setSearch('');setFront('');}requestAnimationFrame(()=>table.current?.querySelector(`[data-pile="${p.id}"]`)?.scrollIntoView({block:'nearest'}));};
 const chosen=elements.find(e=>e.id===selected);
 return <section aria-label="Coordenadas guardadas" className={`${ui.card} min-w-0 space-y-4 p-5`}>
  <div className="flex flex-wrap items-start justify-between gap-3">
   <div><h4 className={ui.title}>Pilas y coordenadas</h4><p className="mt-1 text-xs text-slate-500">{elements.length} pilas guardadas en esta partida · {executed} ejecutadas. Consultar y filtrar no modifica las pilas.</p></div>
   {workId&&<div className="flex flex-wrap gap-2">{[['create','Agregar pila',state.can_create_piles,Plus],['import','Importar revisión de planos',state.can_import,Upload],['history','Historial de revisiones',true,History]].filter(([, ,allowed])=>allowed).map(([mode,label,,Icon])=><button key={mode} type="button" className={mode==='create'?ui.primary:ui.button} onClick={()=>setEditor({mode})}><Icon className="h-3.5 w-3.5"/>{label}</button>)}</div>}
  </div>
  {notice&&<p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
  {editor&&<PileCatalogDialog {...editor} elements={elements} workId={workId} partId={partId} onClose={()=>setEditor(null)} onSaved={async r=>{setNotice(`${r.added} pilas agregadas · ${r.updated} modificadas. Historial conservado; reportes y protocolos sin cambios.`);await onSaved();}}/>}
  {elements.length===0?<p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">Todavía no hay coordenadas guardadas para esta partida.</p>:<div className="grid gap-4 xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
   <div className="min-w-0">
    <PilePlan front={front} onFront={setFront} elements={elements} pickedIds={selected?[selected]:[]} onPick={pick} label="Plano de pilas por coordenadas" tone={p=>!visible.has(p.id)?'mute':p.sesion_id?'ok':'idle'} legend={[['ok','Ejecutada'],['idle','Por ejecutar'],['picked','Seleccionada'],...(rows.length<elements.length?[['mute','Fuera del filtro']]:[])]}/>
    {chosen&&<div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-900"><span><strong>Pila {chosen.numero}</strong> · {frontOf(chosen)} · N {chosen.norte??'—'} · E {chosen.este??'—'}</span>{state.can_edit_piles&&<button type="button" className={ui.button} onClick={()=>setEditor({mode:'edit',element:chosen})}><Pencil className="h-3.5 w-3.5"/>Editar esta pila</button>}</div>}
   </div>
   <div className="min-w-0 space-y-3">
    <div className="grid gap-3 sm:grid-cols-2">
     <label className={ui.label}>Buscar pila<input type="search" className={ui.field} placeholder="Número de pila" value={search} onChange={e=>setSearch(e.target.value)}/></label>
     <label className={ui.label}>Filtrar por estructura<select className={ui.field} value={front} onChange={e=>setFront(e.target.value)}><option value="">Todas las estructuras</option>{fronts.map(f=><option key={f}>{f}</option>)}</select></label>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-2"><p role="status" className="text-xs text-slate-500">Mostrando {rows.length} de {elements.length} pilas guardadas.</p><button type="button" className={ui.link} disabled={!search&&!front} onClick={()=>{setSearch('');setFront('');}}>Limpiar filtros</button></div>
    <div ref={table} className="max-h-[420px] overflow-auto rounded-xl border border-slate-200"><table aria-label="Coordenadas guardadas de la partida" className="w-full border-collapse text-left"><thead className="sticky top-0"><tr>{['Pila','Norte','Este','Frente','Largo proyecto','Estado',...(state.can_edit_piles?['Editar']:[])].map(label=><th scope="col" key={label} className={ui.th}>{label}</th>)}</tr></thead>
     <tbody>{rows.map(e=><tr key={e.id} data-pile={e.id} aria-selected={selected===e.id} onClick={()=>setSelected(e.id)} className={`cursor-pointer ${selected===e.id?'bg-yellow-50':'hover:bg-slate-50'}`}>{[e.numero,e.norte??'—',e.este??'—',frontOf(e),e.longitud_diseno==null?'—':`${e.longitud_diseno} m`].map((value,i)=><td key={i} className={`${ui.td} whitespace-nowrap tabular-nums ${i===0?'font-extrabold text-slate-900':''}`}>{value}</td>)}
      <td className={ui.td}>{e.sesion_id?<Chip tone="ok">Ejecutada</Chip>:<Chip>Por ejecutar</Chip>}</td>
      {state.can_edit_piles&&<td className={ui.td}><button type="button" aria-label={`Editar pila ${e.numero} · ${e.frente||'Sin frente'}`} title="Editar pila" className={ui.icon} onClick={ev=>{ev.stopPropagation();setEditor({mode:'edit',element:e});}}><Pencil className="h-4 w-4"/></button></td>}</tr>)}
      {!rows.length&&<tr><td colSpan={state.can_edit_piles?7:6} className="px-4 py-6 text-center text-sm text-slate-500">No hay pilas que coincidan con los filtros.</td></tr>}</tbody></table></div>
   </div>
  </div>}
 </section>;
}
