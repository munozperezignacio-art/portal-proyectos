import React, {useCallback,useEffect,useState} from 'react';
import {supabase} from '../supabaseClient';
import SpecialtyReports from './SpecialtyReports';
import SpecialtyAssignmentDialog from './SpecialtyAssignmentDialog';
import ProtocolReviewAction from './ProtocolReviewAction';
import SpecialtyRegistrationSettings from './SpecialtyRegistrationSettings';
import {protocolSummary} from './SpecialtyProtocols';
import {Check,Download,Eye,Layers,Pencil,Plus,Settings} from 'lucide-react';
import {ui,Chip,FilterChips,Notice,SidePanel,SpecialtyHeader,UnderlineTabs,formatDay} from './QualityUi';
const field=ui.field,button=ui.button,primary=ui.primary;
const box=`${ui.card} p-5 space-y-4`;
const reviewed=r=>r.revision_revisada===r.revision&&!!r.revisado_at;
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Santiago',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
// A work's Calidad only operates its specialties. Calidad global passes `configurable`: there each specialty can also
// be set up (which ones the work has, their parts, protocol formats and the data each one needs).
export default function QualitySpecialties({work,user,parts=[],configurable=false}){
 const [setup,setSetup]=useState(false),configure=configurable&&setup;
 const [state,setState]=useState({specialties:[],types:[],protocols:[]}),[specialty,setSpecialty]=useState('');
 const [pileSettings,setPileSettings]=useState([]),[pileState,setPileState]=useState(null),[status,setStatus]=useState('all'),[loading,setLoading]=useState(true),[configureChoice,setConfigureChoice]=useState('');
 const [part,setPart]=useState(''),[type,setType]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 const [config,setConfig]=useState(null),[format,setFormat]=useState(null),[draft,setDraft]=useState(null);
 const [workflow,setWorkflow]=useState('protocols');
 const leave=()=>{if(!discard())return;setSpecialty('');setPart('');setType('');setDraft(null);setConfig(null);setConfigureChoice('');setFormat(null);setWorkflow('protocols');setSetup(false);setNotice('');};
 const enter=(id,config=false)=>{setSetup(config);setSpecialty(id);setPart('');setType('');setDraft(null);setConfig(null);setConfigureChoice('');setFormat(null);setWorkflow(config?'settings':'protocols');setStatus('all');setNotice('');};
 const addSpecialty=()=>{setConfigureChoice(pileSettings.length?'new':'pilas_grava');setConfig(pileSettings.length?{nombre:'',part_ids:[]}:null);};
 const choose=id=>{setConfigureChoice(id);setConfig(id==='new'?{nombre:'',part_ids:[]}:state.specialties.find(s=>s.id===id)||null);};
 const closeAssignment=()=>{if(window.confirm('¿Cerrar la asignación? Los cambios que no hayas guardado se descartarán.')){setConfigureChoice('');setConfig(null);}};
 const call=useCallback(async(action,data={})=>{const r=await supabase.rpc('quality_specialties_api',{p_work:work.id,p_action:action,p_data:data});if(r.error)throw r.error;return r.data;},[work.id]);
 const load=useCallback(async()=>{const [s,p]=await Promise.all([call('state'),supabase.rpc('specialty_api',{p_work:work.id,p_action:'state',p_data:{}})]);if(p.error)throw p.error;return {s,settings:p.data.settings||[],pile:p.data};},[call,work.id]);
 const opened=React.useRef(false);
 const accept=useCallback(({s,settings,pile})=>{setState(s);setPileSettings(settings);setPileState(pile);
  // With a single specialty the list adds a click and no information: open it directly the first time.
  if(!opened.current&&!configurable){opened.current=true;const total=(settings.length?1:0)+s.specialties.length;if(total===1)setSpecialty(settings.length?'pilas_grava':s.specialties[0].id);}
  setLoading(false);},[configurable]);
 const refresh=useCallback(async()=>accept(await load()),[load,accept]);
 useEffect(()=>{let active=true;load().then(data=>{if(active)accept(data);}).catch(e=>{if(active){setNotice(e.message);setLoading(false);}});return()=>{active=false;};},[load,accept]);
 const run=async fn=>{setBusy(true);setNotice('');try{await fn();await refresh();}catch(e){setNotice(e.message);}finally{setBusy(false);}};
 const chosen=state.specialties.find(s=>s.id===specialty),linked=parts.filter(p=>!p.es_titulo&&chosen?.part_ids.includes(p.id));
 const types=state.types.filter(t=>t.especialidad_id===specialty),selectedType=types.find(t=>t.id===type);
 const records=state.protocols.filter(p=>p.especialidad_id===specialty&&(!part||String(p.partida_id)===part)&&(!type||p.tipo_id===type));
 const discard=()=>!draft||window.confirm('¿Descartar los cambios del protocolo sin guardar?');
 const start=()=>setDraft({id:crypto.randomUUID(),fecha:today(),estado:'borrador',tipo_id:type,partida_id:Number(part),tipo_revision:selectedType.revision,controles_base:selectedType.controles,resultados:selectedType.controles.map(()=>({resultado:'Pendiente',comentario:''})),comentarios:''});
 const approve=r=>{if(window.confirm('¿Aprobar esta versión revisada?'))run(async()=>{await call('protocol',{...r,...r.snapshot,especialidad_id:specialty,estado:'aprobado'});setDraft(null);setNotice(`Protocolo #${r.correlativo} aprobado.`);});};
 const download=r=>run(async()=>{const {qualitySpecialtyPdf}=await import('../utils/qualitySpecialtyPdf');(await qualitySpecialtyPdf(r)).save(`protocolo-${r.correlativo}-${r.fecha}.pdf`);});
 const save=estado=>run(async()=>{const r=await call('protocol',{...draft,especialidad_id:specialty,estado});setDraft(null);setNotice(`Protocolo #${r.correlativo} ${estado==='aprobado'?'aprobado':'guardado'}.`);});
 const updateResult=(i,key,value)=>setDraft({...draft,resultados:draft.resultados.map((r,j)=>j===i?{...r,[key]:value}:r)});

 const hasAny=pileSettings.length>0||state.specialties.length>0;
 const pileParts=parts.filter(p=>pileSettings.some(s=>String(s.partida_id)===String(p.id)));
 const pileSummary=pileState&&pileSettings.length?protocolSummary({protocols:pileState.protocols||[]},pileState.sessions||[],pileState.elements||[]):null;
 const pileElements=(pileState?.elements||[]).filter(e=>pileSettings.some(s=>String(s.partida_id)===String(e.partida_id)));
 const filtered=records.filter(r=>status==='all'||(status==='approved'?r.estado==='aprobado':status==='ready'?r.estado==='borrador'&&reviewed(r):r.estado==='borrador'&&!reviewed(r)));
 const count=fn=>state.protocols.filter(p=>p.especialidad_id===specialty).filter(fn).length;
 const stat=(n,label,tone)=><div className={`rounded-xl p-2 text-center ${tone==='warn'&&n?'bg-amber-50':'bg-slate-50'}`}><div className={`text-lg font-black ${tone==='ok'?'text-emerald-700':tone==='warn'&&n?'text-amber-700':'text-slate-900'}`}>{n}</div><div className={`${ui.label} ${tone==='warn'&&n?'!text-amber-700':''}`}>{label}</div></div>;
 const cardClass=`${ui.card} flex flex-col p-5 text-left transition hover:border-blue-300 hover:shadow-md`;
 // In Calidad global a specialty card offers both: work on its protocols, or set it up for this work.
 const actions=(id,name)=><div className="mt-auto flex flex-wrap items-center justify-end gap-2 pt-4">{configurable&&<button type="button" className={button} aria-label={`Configurar especialidad ${name}`} onClick={()=>enter(id,true)}><Settings className="h-3.5 w-3.5"/>Configurar</button>}<button type="button" className={ui.link} aria-label={`Abrir especialidad ${name}`} onClick={()=>enter(id)}>Abrir especialidad →</button></div>;
 return <section className="space-y-4" aria-label="Calidad por especialidad">
  {!specialty&&<>
   <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="text-base font-black text-slate-900">Especialidades de la obra</h3><p className="text-xs text-slate-500">{configurable?'Abre una especialidad para trabajar sus protocolos, o configúrala para esta obra.':'Elige una especialidad para ver sus protocolos y pendientes.'}</p></div>{configurable&&state.can_configure&&<button type="button" className={primary} disabled={busy} onClick={addSpecialty}><Plus className="h-3.5 w-3.5"/>{hasAny?'Agregar especialidad':'Configurar especialidad'}</button>}</div>
   {notice&&<Notice>{notice}</Notice>}
   {loading?<p role="status" className="text-sm text-slate-500">Cargando especialidades…</p>:!hasAny?<p className={`${ui.card} p-6 text-center text-sm text-slate-500`}>{configurable?(state.can_configure?'Esta obra no tiene especialidades configuradas. Agrega la primera con Configurar especialidad.':'Esta obra no tiene especialidades configuradas y tu rol no tiene permiso para configurarlas.'):'Esta obra no tiene especialidades configuradas. Se configuran en Calidad global → Especialidades.'}</p>:
   <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
    {pileSettings.length>0&&<article className={cardClass}>
     <div className="flex items-start justify-between gap-3"><div className="flex min-w-0 items-center gap-3"><span className="rounded-xl bg-blue-50 p-2.5 text-blue-900"><Layers className="h-4 w-4"/></span><div className="min-w-0"><h4 className="font-black text-slate-900">Pilas de grava</h4><p className="truncate text-xs text-slate-500">{pileParts.map(p=>`${p.partida} · ${p.unidad}`).join(' · ')||'Partida configurada'}</p></div></div></div>
     {pileSummary&&<><div className="mt-4 grid grid-cols-3 gap-2">{stat(<>{pileElements.filter(e=>e.sesion_id).length}<span className="text-xs text-slate-400">/{pileElements.length}</span></>,'Pilas ejecutadas')}{stat(pileSummary.approved,'Aprobados','ok')}{stat(pileSummary.missing+pileSummary.drafts+pileSummary.ready,'Pendientes','warn')}</div>
     <ul className="mt-4 space-y-1 text-xs text-slate-600">{[[pileSummary.missing,'jornada sin protocolo','jornadas sin protocolo'],[pileSummary.drafts,'borrador por revisar','borradores por revisar'],[pileSummary.ready,'protocolo listo para aprobar','protocolos listos para aprobar'],[pileSummary.unmeasured,'pila sin topografía','pilas sin topografía']].filter(([n])=>n>0).map(([n,one,many])=><li key={one}>• {n} {n===1?one:many}</li>)}{!(pileSummary.missing+pileSummary.drafts+pileSummary.ready+pileSummary.unmeasured)&&<li className="text-emerald-700">Sin pendientes.</li>}</ul></>}
     {actions('pilas_grava','Pilas de grava')}
    </article>}
    {state.specialties.map(s=>{const list=state.protocols.filter(p=>p.especialidad_id===s.id),drafts=list.filter(p=>p.estado==='borrador').length;return <article key={s.id} className={cardClass}>
     <div className="flex items-start justify-between gap-3"><div className="flex min-w-0 items-center gap-3"><span className="rounded-xl bg-blue-50 p-2.5 text-blue-900"><Layers className="h-4 w-4"/></span><div className="min-w-0"><h4 className="font-black text-slate-900">{s.nombre}</h4><p className="truncate text-xs text-slate-500">{s.part_ids.length} {s.part_ids.length===1?'partida vinculada':'partidas vinculadas'}</p></div></div></div>
     <div className="mt-4 grid grid-cols-3 gap-2">{stat(state.types.filter(t=>t.especialidad_id===s.id).length,'Tipos de protocolo')}{stat(list.length-drafts,'Aprobados','ok')}{stat(drafts,'Pendientes','warn')}</div>
     {actions(s.id,s.nombre)}
    </article>;})}
    {configurable&&state.can_configure&&<button type="button" disabled={busy} onClick={addSpecialty} aria-label="Agregar otra especialidad" className="flex min-h-[200px] cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 p-5 text-center transition hover:border-blue-300 hover:bg-white"><span className="rounded-full border border-slate-200 bg-white p-3 text-slate-500"><Plus className="h-4 w-4"/></span><span className="mt-3 text-sm font-bold text-slate-700">Agregar especialidad</span><span className="mt-1 max-w-[220px] text-xs text-slate-500">Usa un formato existente o crea una nueva con sus partidas y tipos de protocolo.</span></button>}
   </div>}
  </>}
  {configurable&&configureChoice&&state.can_configure&&<SpecialtyAssignmentDialog busy={busy} onClose={closeAssignment}><div className="space-y-4">
   <div><span className={ui.label}>Especialidad a configurar</span><div role="group" aria-label="Especialidad a configurar" className="mt-2 flex flex-wrap gap-2">{[['pilas_grava','Pilas de grava · formato existente'],...state.specialties.map(s=>[s.id,s.nombre]),['new','Crear una especialidad nueva']].map(([id,label])=><button type="button" key={id} aria-pressed={configureChoice===id} onClick={()=>choose(id)} className={`rounded-xl border px-3.5 py-2 text-xs font-bold cursor-pointer ${configureChoice===id?'border-blue-900 bg-blue-900 text-white':'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'}`}>{label}</button>)}</div></div>
   {configureChoice==='pilas_grava'&&<><p className="text-sm text-slate-600">Asocia Pilas de grava a una partida medida en unidades. Las coordenadas y los frentes se administran después en Configurar.</p><SpecialtyReports settingsOnly assignmentOnly work={work} user={user} parts={parts.filter(p=>['UND','UN','UNIDAD','UNIDADES'].includes(String(p.unidad).toUpperCase()))} onSaved={async()=>{await refresh();enter('pilas_grava',true);}}/></>}
  </div>
  {config&&state.can_configure&&<form className="space-y-4 border-t border-slate-200 pt-4" onSubmit={e=>{e.preventDefault();run(async()=>{const r=await call('specialty',config);enter(r.id,true);setNotice('Especialidad y partidas guardadas.');});}}>
   <h4 className={ui.title}>{config.id?'Configurar especialidad y partidas':'Nueva especialidad'}</h4>
   {config.id?<p className="font-bold text-blue-900">{config.nombre}</p>:<label className={ui.label}>Nombre de la especialidad<input required maxLength={120} className={field} value={config.nombre} onChange={e=>setConfig({...config,nombre:e.target.value})}/></label>}
   <fieldset><legend className={`${ui.label} mb-2`}>Partidas vinculadas ({config.part_ids.length})</legend><div className="grid max-h-72 gap-2 overflow-auto md:grid-cols-2">{parts.filter(p=>!p.es_titulo).map(p=><label className={`flex cursor-pointer items-start gap-2 rounded-xl border p-3 text-sm ${config.part_ids.includes(p.id)?'border-blue-300 bg-blue-50':'border-slate-200 bg-white'}`} key={p.id}><input type="checkbox" className="mt-0.5 h-4 w-4 accent-blue-900" checked={config.part_ids.includes(p.id)} onChange={e=>setConfig({...config,part_ids:e.target.checked?[...config.part_ids,p.id]:config.part_ids.filter(id=>id!==p.id)})}/><span>{p.partida} · {p.unidad}</span></label>)}</div></fieldset>
   <div className="flex justify-end gap-2 border-t border-slate-200 pt-4"><button type="button" disabled={busy} className="rounded-xl bg-slate-100 px-4 py-3 text-sm font-bold" onClick={closeAssignment}>Cancelar</button><button className="rounded-xl bg-blue-900 px-4 py-3 text-sm font-bold text-white disabled:opacity-50" disabled={busy||!config.part_ids.length}>{busy?'Guardando…':'Guardar especialidad y partidas'}</button></div>
  </form>}
  {notice&&<Notice>{notice}</Notice>}
  </SpecialtyAssignmentDialog>}
  {specialty==='pilas_grava'&&pileSettings.length>0&&<SpecialtyReports key={`pilas:${configure}`} quality allowSettings={configure} settingsView={configure} work={work} user={user} parts={pileParts} onBack={leave}/>}
  {specialty!=='pilas_grava'&&chosen&&<>
   <SpecialtyHeader title={chosen.nombre} onBack={leave} subtitle={`${linked.length} ${linked.length===1?'partida vinculada':'partidas vinculadas'} · ${types.length} ${types.length===1?'tipo de protocolo':'tipos de protocolo'}`}>
    {!configure&&<UnderlineTabs label="Trabajo de la especialidad" value={workflow} onChange={next=>{setFormat(null);setWorkflow(next);}} items={[['protocols','Protocolos',count(()=>true)||''],]}/>}
   </SpecialtyHeader>
   {notice&&!draft&&<Notice>{notice}</Notice>}
   {configure&&!state.can_configure&&!loading&&<p className={`${ui.card} p-5 text-sm text-slate-600`}>Tu rol no tiene permiso para configurar esta especialidad en la obra.</p>}
   {configure&&workflow==='settings'&&state.can_configure&&<>
    <div className={box}><div className="flex flex-wrap items-center justify-between gap-3"><h4 className={ui.title}>Partidas vinculadas</h4><button type="button" className={button} disabled={busy} onClick={()=>{setConfigureChoice(specialty);setConfig({...chosen});}}><Pencil className="h-3.5 w-3.5"/>Asignar especialidades y partidas</button></div>
     {linked.length?<div className="flex flex-wrap gap-2">{linked.map(p=><Chip key={p.id} tone="info">{p.partida} · {p.unidad}</Chip>)}</div>:<p className="text-sm text-slate-500">Esta especialidad todavía no tiene partidas vinculadas.</p>}</div>
    <div className={box}><div className="flex flex-wrap items-center justify-between gap-3"><h4 className={ui.title}>Tipos de protocolo</h4><button type="button" className={primary} disabled={busy} onClick={()=>setFormat({nombre:'',controles:''})}><Plus className="h-3.5 w-3.5"/>Agregar tipo de protocolo</button></div>
     {!types.length?<p className="text-sm text-slate-500">Todavía no hay formatos. Agrega un tipo de protocolo con sus controles para esta especialidad.</p>:<div className="divide-y divide-slate-100">{types.map(t=><div key={t.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><strong className="text-sm text-slate-900">{t.nombre}</strong><p className="text-xs text-slate-500">{t.controles.length} {t.controles.length===1?'control':'controles'} · {t.controles.join(' · ')}</p></div><button type="button" className={button} aria-label={types.length===1?'Editar formato':`Editar formato · ${t.nombre}`} disabled={busy} onClick={()=>setFormat({...t,controles:t.controles.join('\n')})}><Pencil className="h-3.5 w-3.5"/>Editar formato</button></div>)}</div>}</div>
    {format&&<SidePanel title={format.id?'Editar formato del protocolo':'Nuevo tipo de protocolo'} subtitle={`${chosen.nombre} · Los cambios solo se aplican a protocolos nuevos.`} busy={busy} onClose={()=>setFormat(null)}>
     <form className="space-y-4" onSubmit={e=>{e.preventDefault();run(async()=>{const r=await call('type',{...format,especialidad_id:specialty,controles:format.controles.split('\n').map(s=>s.trim()).filter(Boolean)});setType(r.id);setFormat(null);setNotice('Formato guardado. Los protocolos existentes mantienen sus controles.');});}}>
      <p className="text-sm text-slate-600">Define los puntos a revisar. Cada uno tendrá un resultado y comentario opcional.</p>
      <label className={ui.label}>Nombre del tipo de protocolo<input className={field} required maxLength={120} value={format.nombre} onChange={e=>setFormat({...format,nombre:e.target.value})}/></label>
      <label className={ui.label}>Controles del protocolo (uno por línea)<textarea className={field} required rows={8} value={format.controles} onChange={e=>setFormat({...format,controles:e.target.value})}/></label>
      <div className="flex justify-end gap-2 border-t border-slate-200 pt-4"><button className={button} type="button" onClick={()=>setFormat(null)}>Cancelar</button><button className={primary} disabled={busy}>Guardar formato</button></div>
     </form></SidePanel>}
    <SpecialtyRegistrationSettings key={specialty} workId={work.id} specialtyId={specialty}/>
   </>}
   {workflow==='protocols'&&<section aria-label="Protocolos de la especialidad" className={box}>
    <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] md:items-end"><label className={ui.label}>Partida<select className={field} aria-label="Partida" value={part} disabled={busy} onChange={e=>setPart(e.target.value)}><option value="">Todas las partidas vinculadas</option>{linked.map(p=><option key={p.id} value={p.id}>{p.partida} · {p.unidad}</option>)}</select></label>
     <label className={ui.label}>Tipo de protocolo<select className={field} aria-label="Tipo de protocolo" value={type} disabled={busy} onChange={e=>setType(e.target.value)}><option value="">Todos los tipos</option>{types.map(t=><option key={t.id} value={t.id}>{t.nombre}</option>)}</select></label>
     {state.can_create&&<button type="button" className={`${primary} !py-3`} disabled={!part||!type||busy} onClick={start}><Plus className="h-3.5 w-3.5"/>Crear protocolo</button>}</div>
    {!types.length?<p className="text-sm text-slate-500">Todavía no hay formatos. Se agregan en Calidad global → Especialidades → Configurar.</p>:state.can_create&&(!part||!type)&&<p className="text-xs text-slate-500">Para crear un protocolo, selecciona una partida y un tipo.</p>}
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4"><h4 className={ui.title}>Protocolos · {chosen.nombre} ({records.length})</h4><FilterChips label="Filtrar protocolos" value={status} onChange={setStatus} items={[['all','Todos',records.length],['draft','Borradores',records.filter(r=>r.estado==='borrador'&&!reviewed(r)).length],['ready','Por aprobar',records.filter(r=>r.estado==='borrador'&&reviewed(r)).length],['approved','Aprobados',records.filter(r=>r.estado==='aprobado').length]]}/></div>
    {!filtered.length?<p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">No hay protocolos para esta selección.</p>:<div className="overflow-x-auto"><table className="w-full min-w-[760px] border-collapse"><thead><tr>{['N°','Tipo','Partida','Fecha','Autor','Estado','Acciones'].map((h,i)=><th scope="col" key={h} className={`${ui.th} ${i===6?'!text-right':''}`}>{h}</th>)}</tr></thead><tbody>{filtered.map(r=><tr key={r.id}>
     <td className={`${ui.td} font-bold text-slate-900`}>#{r.correlativo}</td><td className={ui.td}>{r.snapshot.tipo}</td><td className={ui.td}>{r.snapshot.partida}</td><td className={`${ui.td} whitespace-nowrap`}>{formatDay(r.fecha)}</td><td className={ui.td}>{r.snapshot.autor}</td>
     <td className={ui.td}>{r.estado==='aprobado'?<Chip tone="ok"><Check className="h-3 w-3"/>Aprobado</Chip>:reviewed(r)?<Chip tone="info" title={`Revisado por ${r.revisado_por} · ${new Date(r.revisado_at).toLocaleString('es-CL')}`}>Revisado por {r.revisado_por}</Chip>:<Chip tone="warn">Borrador · falta revisar</Chip>}</td>
     <td className={ui.td}><div className="flex flex-wrap items-center justify-end gap-1.5">
      <button type="button" className={ui.icon} title={r.estado==='borrador'&&state.can_edit?'Ver / editar protocolo':'Ver protocolo'} aria-label={`${r.estado==='borrador'&&state.can_edit?'Ver / editar protocolo':'Ver protocolo'} #${r.correlativo}`} onClick={()=>{if(discard())setDraft({...r,...r.snapshot});}}>{r.estado==='borrador'&&state.can_edit?<Pencil className="h-4 w-4"/>:<Eye className="h-4 w-4"/>}</button>
      {state.can_download&&<button type="button" className={ui.icon} title="Descargar PDF" aria-label={`Descargar PDF #${r.correlativo}`} disabled={busy} onClick={()=>download(r)}><Download className="h-4 w-4"/></button>}
      <ProtocolReviewAction compact workId={work.id} kind="general" protocol={r} allowed={state.can_review} onSaved={refresh}/>
      {r.estado==='borrador'&&state.can_approve&&<button type="button" className={`${primary} !px-2.5 !py-1`} disabled={busy||!reviewed(r)} title={reviewed(r)?'':'Primero marca esta versión como revisada'} onClick={()=>approve(r)}>Aprobar protocolo</button>}
     </div></td></tr>)}</tbody></table></div>}
   </section>}
   {draft&&<SidePanel wide title={`${draft.correlativo?`Protocolo #${draft.correlativo}`:'Crear protocolo'} · ${draft.tipo||selectedType?.nombre}`} subtitle={`${chosen.nombre} · ${parts.find(p=>p.id===draft.partida_id)?.partida||''}`} busy={busy} onClose={()=>{if(discard())setDraft(null);}}
    footer={<><button type="button" className={button} onClick={()=>{if(discard())setDraft(null);}}>Cerrar protocolo</button>{draft.estado!=='aprobado'&&<button type="button" className={primary} disabled={busy||!draft.fecha||(draft.revision?!state.can_edit:!state.can_create)} onClick={()=>save('borrador')}>Guardar borrador</button>}</>}>
    {notice&&<Notice>{notice}</Notice>}
    <fieldset disabled={busy||draft.estado==='aprobado'||(draft.revision?!state.can_edit:!state.can_create)} className="space-y-3">
     <label className={ui.label}>Fecha del protocolo<input required className={field} type="date" value={draft.fecha} onChange={e=>setDraft({...draft,fecha:e.target.value})}/></label>
     {draft.controles_base.map((control,i)=><div key={i} className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3"><strong className="text-sm text-slate-900">{i+1}. {control}</strong>
      <div role="group" aria-label={`Resultado · ${control}`} className="flex flex-wrap gap-2">{['Pendiente','Conforme','No conforme','No aplica'].map(r=><button type="button" key={r} aria-pressed={draft.resultados[i].resultado===r} onClick={()=>updateResult(i,'resultado',r)} className={`rounded-full border px-3 py-1 text-xs font-bold cursor-pointer disabled:cursor-not-allowed ${draft.resultados[i].resultado!==r?'border-slate-200 bg-white text-slate-600':r==='Conforme'?'border-emerald-600 bg-emerald-600 text-white':r==='No conforme'?'border-rose-600 bg-rose-600 text-white':'border-blue-900 bg-blue-900 text-white'}`}>{r}</button>)}</div>
      <label className={ui.label}>Comentario · {control} (opcional)<textarea className={field} rows={2} value={draft.resultados[i].comentario||''} onChange={e=>updateResult(i,'comentario',e.target.value)}/></label></div>)}
     <label className={ui.label}>Comentarios generales (opcional)<textarea className={field} value={draft.comentarios} onChange={e=>setDraft({...draft,comentarios:e.target.value})}/></label>
     {draft.estado!=='aprobado'&&<p className="text-xs text-slate-500">Guarda los cambios y marca esta versión como revisada en la lista antes de aprobar.</p>}
    </fieldset>
   </SidePanel>}
  </>}
 </section>;
}
