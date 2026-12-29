import {matchesPile} from '../utils/specialtyAdvance';
import {crewName,journalCrewKey} from '../../../mobile/src/lib/pileCrew.mjs';
import React,{useEffect,useState} from 'react';
import {loadSpecialtyProtocolPdf,downloadSpecialtyProtocol} from '../utils/specialtyProtocolPdf';
import {protocolDefaults,protocolDayNumber} from '../utils/specialtyProtocolSetup';
import './SpecialtyProtocols.css';
import ProtocolReviewAction from './ProtocolReviewAction';
import {Check,Download,Eye,Gauge,MessageSquare,Pencil,Plus,X} from 'lucide-react';
import {ui,Chip,FilterChips,Notice,SidePanel,formatDay} from './QualityUi';
const input='w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm bg-white';
const button=ui.button;
const present=v=>v!=null&&String(v).trim()!=='';
export const topographyDone=e=>present(e.topografia?.cota_inicial)&&present(e.topografia?.cota_final);
const refFields=[['referencia','Referencia'],['norte','Norte'],['este','Este'],['elevacion','Elevación']];
// The printed format keeps four rows; here only the points in use are shown and others are added one by one.
function ReferencePoints({points,onChange,max=4}){
 const filled=points.reduce((n,p,i)=>refFields.some(([k])=>present(p?.[k]))?i+1:n,0);
 const [extra,setExtra]=useState(0),rows=Math.min(max,Math.max(1,filled,extra));
 const set=(i,k,v)=>{const next=[...points];next[i]={...next[i],[k]:v};onChange(next);};
 const remove=i=>{onChange(points.filter((_,j)=>j!==i));setExtra(Math.max(1,rows-1));};
 return <fieldset className="mt-3 rounded-xl border border-slate-200 p-3"><legend className="px-1 text-xs font-bold text-slate-700">Ítem 3.2 · Puntos de referencia</legend>
  {Array.from({length:rows},(_,i)=><div key={i} className="mb-2 flex items-end gap-2"><div className="grid min-w-0 flex-1 gap-2 md:grid-cols-4">{refFields.map(([k,label])=><label key={k}>{label} {i+1}<input aria-label={`${label} ${i+1}`} className={input} value={points[i]?.[k]||''} onChange={e=>set(i,k,e.target.value)}/></label>)}</div>{rows>1&&<button type="button" aria-label={`Quitar referencia ${i+1}`} title="Quitar referencia" className="mb-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-700" onClick={()=>remove(i)}><X size={16}/></button>}</div>)}
  <div className="flex flex-wrap items-center gap-3">{rows<max&&<button type="button" className={`${ui.button} inline-flex items-center gap-1.5`} onClick={()=>setExtra(rows+1)}><Plus size={15}/>Agregar referencia</button>}<span className="text-xs text-slate-500">{rows} de {max}. Las que no uses quedan en blanco en el protocolo impreso.</span></div>
 </fieldset>;
}
const controlOnly=['tipo_control','deformacion','cst','bst','profundidad_control'];
const reviewed=p=>p.revision_revisada===p.revision&&!!p.revisado_at;
const typeNames={ejecucion:'Ejecución',topografia:'Topografía'};
// What is still owed for a closed day: its execution protocol, drafts to review or approve, and pile topography.
export function protocolSummary(state,sessions,elements){
 const days=sessions.filter(s=>s.estado!=='abierta').sort((a,b)=>b.fecha.localeCompare(a.fecha)).map(s=>{
  const piles=elements.filter(e=>e.sesion_id===s.id),protocols=state.protocols.filter(p=>p.sesion_id===s.id);
  const measured=piles.filter(topographyDone).length;
  return {session:s,piles,measured,protocols,pending:!protocols.some(p=>p.tipo==='ejecucion')||protocols.some(p=>p.estado==='borrador')||measured<piles.length};
 });
 const all=days.flatMap(d=>d.protocols);
 return {days,missing:days.filter(d=>!d.protocols.some(p=>p.tipo==='ejecucion')).length,drafts:all.filter(p=>p.estado==='borrador'&&!reviewed(p)).length,ready:all.filter(p=>p.estado==='borrador'&&reviewed(p)).length,approved:all.filter(p=>p.estado==='aprobado').length,unmeasured:days.reduce((n,d)=>n+d.piles.length-d.measured,0)};
}
const common=[['plano','Plano / revisión'],['direccion','Dirección'],['mandante','Mandante'],['estructura','Estructura'],['cota_local','Referencia cota local (m)'],['cota_referencia','Referencia cota absoluta (msnm)'],['cargo_elaborador','Cargo de quien elabora'],['cargo_aprobador','Cargo de quien aprueba']];
const execution=[['graduacion','Graduación del agregado'],['chancado','Chancado (%)'],['diametro','Diámetro (m)'],['desgaste','Desgaste Los Ángeles (%)'],['finos','Finos (%)'],['volumen_cuchara','Volumen del balde (m³)'],['criterio_control','Criterio de aceptación CST / BST']];
// Base data of the progress viewer (Estadísticas → Avance): it is not printed on the protocols.
const viewer=[['longitud_proyecto','Largo de proyecto de las pilas (m)'],['sobreconsumo_admitido','Sobreconsumo de grava admitido (%)']];
const viewerIssue=fixed=>{for(const [key,label] of viewer){const text=String(fixed[key]??'').trim(),n=Number(text.replace(',','.'));if(text&&!(Number.isFinite(n)&&(key==='longitud_proyecto'?n>0:n>=0)))return `${label}: ingresa un número ${key==='longitud_proyecto'?'mayor que cero':'igual o mayor que cero'}.`;}return '';};
const topo=[['sistema_coordenadas','Sistema de coordenadas'],['instrumento','Tipo de instrumento'],['marca','Marca'],['modelo','Modelo'],['serie','Número de serie'],['certificado','Certificado de calibración'],['fecha_calibracion','Fecha de calibración'],['descripcion','Descripción del control'],['terreno_natural_real','Terreno natural: cota terreno'],['terreno_natural_proyecto','Terreno natural: cota proyecto'],['plataforma_real','Plataforma: cota terreno'],['plataforma_proyecto','Plataforma: cota proyecto'],['sello_real','Nivel de sello: cota terreno'],['sello_proyecto','Nivel de sello: cota proyecto']];
const checks=['pilas_grava','trazado_fundacion','estacas_principales','estacas_auxiliares','dimension_excavacion','verticalidad_paredes','estabilidad_paredes','anclaje','taludes_seguridad','sello_fundacion','perfiles_hincado','material_excavado'];
// In Configurar one group shows at a time; elsewhere the groups stay as collapsible blocks.
function Group({view,current,id,title,className,children}){
 return view==='settings'?<div className={className} hidden={current!==id}><h5 className="text-sm font-extrabold text-slate-900">{title}</h5>{children}</div>:<details className={className}><summary>{title}</summary>{children}</details>;
}
export default function SpecialtyProtocols({state,cfg,sessions,elements,call,refresh,work,user,renderTopo,view='all',createSignal=0,onOpenTopography,crews=[],crewFilter=''}){
 const crewLabel=s=>crews.length>1?crewName(crews,journalCrewKey(s,crews))||'Todas las cuadrillas':'';
 const [sessionId,setSessionId]=useState(''),[type,setType]=useState('ejecucion'),[ids,setIds]=useState([]),[correlative,setCorrelative]=useState(''),[fixed,setFixed]=useState({}),[editing,setEditing]=useState(null),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[preview,setPreview]=useState('');
 const [pileSearch,setPileSearch]=useState(''),[panel,setPanel]=useState(false),[filter,setFilter]=useState(''),[limit,setLimit]=useState(30),[group,setGroup]=useState('background'),[pileEdit,setPileEdit]=useState(null);
 const quality=state.can_quality===true;
 const selectedSession=sessions.find(s=>s.id===sessionId),available=elements.filter(e=>e.sesion_id===sessionId);
 const summary=protocolSummary(state,sessions,elements);
 useEffect(()=>{setFixed(protocolDefaults(cfg.datos_fijos));setSessionId('');setIds([]);setEditing(null);setPanel(false);},[cfg.partida_id]);
 useEffect(()=>{if(!editing)setCorrelative(protocolDayNumber(sessions,sessionId));},[sessions,sessionId,editing]);
 useEffect(()=>()=>{if(preview)URL.revokeObjectURL(preview);},[preview]);
 const run=async fn=>{setBusy(true);setMessage('');try{await fn();await refresh();}catch(e){setMessage(e.message);}finally{setBusy(false);}};
 const payload=(status)=>{
  if(!editing&&state.protocols.some(p=>p.tipo===type&&p.correlativo===correlative.trim()))throw new Error('Este correlativo ya pertenece a un protocolo guardado. Abre su borrador para editar las pilas; no se modificó ni duplicó el protocolo existente.');
  return {id:sessionId,partida_id:cfg.partida_id,protocol_id:editing?.id||crypto.randomUUID(),tipo:type,correlativo:correlative.trim(),estado:status,revision:editing?.revision||0,element_ids:ids,fijos:fixed,request_id:crypto.randomUUID()};
 };
 const pickSession=id=>{setSessionId(id);setIds(elements.filter(e=>e.sesion_id===id).map(e=>e.id));setPileSearch('');};
 const create=(id='',kind='ejecucion')=>{setEditing(null);setType(kind);pickSession(id||summary.days.find(d=>!d.protocols.some(p=>p.tipo===kind))?.session.id||'');if(editing)setFixed(protocolDefaults(cfg.datos_fijos));setMessage('');setPanel(true);};
 const edit=p=>{setEditing(p);setSessionId(p.sesion_id);setType(p.tipo);setCorrelative(p.correlativo);setIds(p.snapshot.pilas.map(e=>e.id));setFixed({...p.snapshot.fijos,usar_cota_plataforma:true});setPileSearch('');setMessage('Editando borrador. Los cambios se aplican únicamente al guardar. Revisa la cota de plataforma en Información de topografía.');setPanel(true);};
 const clear=()=>{setPileEdit(null);setEditing(null);setSessionId('');setIds([]);setCorrelative('');setFixed(protocolDefaults(cfg.datos_fijos));setPanel(false);};
 const firstSignal=React.useRef(createSignal);
 useEffect(()=>{if(createSignal!==firstSignal.current){firstSignal.current=createSignal;create();}},[createSignal]);
 const showPreview=async p=>{setBusy(true);setMessage('');try{const doc=await loadSpecialtyProtocolPdf(p);setPreview(URL.createObjectURL(doc.output('blob')));}catch(e){setMessage(e.message);}finally{setBusy(false);}};
 const draftPreview=(kind,blank=false)=>showPreview({tipo:kind,estado:'borrador',fecha:blank?'':selectedSession?.fecha,correlativo:blank?'':correlative,snapshot:{obra:work.nombre,empresa:user.empresa,fijos:blank?{}:fixed,autor:blank?'':editing?.snapshot?.autor||user.nombre,observaciones:blank?'':selectedSession?.datos?.observaciones,pilas:blank?[]:available.filter(e=>ids.includes(e.id)).map(e=>({...e,topografia:e.topografia||{},ejecucion:selectedSession.datos.pilas.find(p=>p.element_id===e.id)||{}})),catalogo:blank?[]:elements}});
 const suggestions=k=>[...new Set([cfg.datos_fijos?.[k],...(k==='mandante'?[work.cliente]:k==='direccion'?[work.direccion,work.ubicacion]:k==='instrumento'?['Estación total','Nivel óptico','Receptor GNSS']:[]),...state.protocols.filter(p=>sessions.some(s=>s.id===p.sesion_id)).map(p=>p.snapshot?.fijos?.[k])].filter(v=>typeof v==='string'&&v.trim()))];
 const canWrite=editing?state.protocol_edit:state.protocol_create;
 const showSettings=view==='all'||view==='settings';
 const showTray=view==='all'||view==='protocols';
 const renderFields=fields=><div className="protocol-fields">{fields.map(([key,label])=><label key={key}>{label}{key==='estructura'?<select aria-label={label} className={input} value={fixed[key]??''} onChange={e=>setFixed({...fixed,[key]:e.target.value})}><option value="">Selecciona un frente de trabajo</option>{[...new Set([...(state.fronts||[]),fixed.estructura].filter(Boolean))].map(f=><option key={f} value={f}>{f}</option>)}</select>:<input aria-label={label} className={input} type={key==='fecha_calibracion'?'date':'text'} list={'sugerencias-'+key} value={fixed[key]??''} onChange={e=>setFixed({...fixed,[key]:e.target.value})}/>}<datalist id={'sugerencias-'+key}>{suggestions(key).map(v=><option value={v} key={v}/>)}</datalist></label>)}</div>;
 const approve=p=>{if(window.confirm('¿Aprobar el protocolo? Quedará bloqueado para conservar su trazabilidad.'))run(()=>call('protocol',{id:p.sesion_id,protocol_id:p.id,tipo:p.tipo,correlativo:p.correlativo,estado:'aprobado',revision:p.revision,element_ids:p.snapshot.pilas.map(e=>e.id),fijos:p.snapshot.fijos,request_id:crypto.randomUUID()}));};
 // One cell per protocol type of a day: its state and the next step, so nothing has to be looked up elsewhere.
 const cell=(day,kind)=>{
  const list=day.protocols.filter(p=>p.tipo===kind);
  if(!list.length)return state.protocol_create?<button type="button" className={kind==='ejecucion'?ui.primary:ui.button} disabled={busy||!day.piles.length} aria-label={`Crear protocolo de ${typeNames[kind].toLowerCase()} · ${formatDay(day.session.fecha)}`} onClick={()=>create(day.session.id,kind)}><Plus className="h-3.5 w-3.5"/>Crear</button>:<Chip>Sin protocolo</Chip>;
  return <div className="space-y-2">{list.map(p=>{const label=`${typeNames[kind]} N° ${p.correlativo}`;return <div key={p.id} className="flex flex-wrap items-center gap-1.5">
   {p.estado==='aprobado'?<Chip tone="ok"><Check className="h-3 w-3"/>N° {p.correlativo} · Aprobado</Chip>:reviewed(p)?<Chip tone="info" title={`Revisado por ${p.revisado_por}`}>N° {p.correlativo} · Revisado</Chip>:<Chip tone="warn">N° {p.correlativo} · Borrador</Chip>}
   <button type="button" className={ui.icon} disabled={busy} title="Vista previa PDF" aria-label={`Vista previa PDF · ${label}`} onClick={()=>showPreview(p)}><Eye className="h-4 w-4"/></button>
   {state.protocol_download&&<button type="button" className={ui.icon} disabled={busy} title="Descargar PDF" aria-label={`Descargar PDF · ${label}`} onClick={()=>run(()=>downloadSpecialtyProtocol(p))}><Download className="h-4 w-4"/></button>}
   {p.estado==='borrador'&&state.protocol_edit&&<button type="button" className={ui.icon} disabled={busy} title="Editar borrador" aria-label={`Editar borrador · ${label}`} onClick={()=>edit(p)}><Pencil className="h-4 w-4"/></button>}
   {p.estado==='borrador'&&!reviewed(p)&&<ProtocolReviewAction compact workId={work.id} kind="pilas" protocol={p} allowed={state.protocol_review} onSaved={refresh}/>}
   {p.estado==='borrador'&&reviewed(p)&&quality&&<button type="button" className={`${ui.primary} !px-2.5 !py-1`} disabled={busy} aria-label={`Aprobar protocolo · ${label}`} onClick={()=>approve(p)}>Aprobar</button>}
  </div>;})}</div>;
 };
 const activeFilter=filter||(summary.days.some(d=>d.pending)?'pending':'all');
 const rows=summary.days.filter(d=>(activeFilter==='all'||d.pending)&&(!crewFilter||journalCrewKey(d.session,crews)===crewFilter));
 const closePanel=()=>{if(window.confirm('¿Cerrar sin guardar? Se descartarán los cambios de este protocolo.'))clear();};
 return <div className="specialty-protocols space-y-4">
  {showSettings&&<>
  <div><h4 className={ui.title}>Datos de los protocolos</h4><p className="mt-1 text-xs text-slate-500">Se completan una vez y se usan en todos los protocolos nuevos de esta partida.</p></div>
  {view==='settings'&&<FilterChips label="Grupo de datos" value={group} onChange={setGroup} items={[['background','Antecedentes'],['aggregate','Árido'],['topography','Datos de topografía']]}/>}
  <Group view={view} current={group} id="background" className="protocol-section protocol-background" title="Antecedentes del proyecto">{renderFields([...common,...execution.filter(([k])=>['diametro','volumen_cuchara','criterio_control'].includes(k)),...(view==='settings'?viewer:[])])}{view==='settings'&&<p className="mt-2 text-xs text-slate-500">El visor de avance usa el diámetro y el largo de proyecto para marcar las pilas que ocuparon más grava que su volumen geométrico o que quedaron más cortas. El largo de aquí vale para toda la obra; una pila con su propio largo en Pilas y coordenadas usa el suyo. Deja el sobreconsumo vacío para marcar cualquier exceso.</p>}</Group>
  <Group view={view} current={group} id="aggregate" className="protocol-section protocol-aggregate" title="Información del árido · valores editables">{renderFields(execution.filter(([k])=>['graduacion','chancado','desgaste','finos'].includes(k)))}</Group>
  <Group view={view} current={group} id="topography" className="protocol-section protocol-topography" title="Información de topografía">
   {renderFields(topo.map(([key,label])=>[key,key==='plataforma_proyecto'?'Plataforma: cota de proyecto / control (m)':label]))}
   <p className="text-sm text-slate-600">La cota de plataforma de proyecto se usa como cota de control de las pilas en los nuevos protocolos topográficos.</p>
<><ReferencePoints points={fixed.puntos_referencia||[]} onChange={points=>setFixed({...fixed,puntos_referencia:points})}/><fieldset className="mt-3 rounded-xl border border-slate-200 p-3"><legend className="px-1 text-xs font-bold text-slate-700">Ítem 4 · Autocontrol</legend><div className="grid gap-3 md:grid-cols-3">{checks.map(k=><label key={k}>{k.replaceAll('_',' ')}<select className={input} value={fixed.autocontrol?.[k]||''} onChange={e=>setFixed({...fixed,autocontrol:{...fixed.autocontrol,[k]:e.target.value}})}><option value="">Sin verificar</option><option value="si">Sí</option><option value="no">No</option><option value="na">No aplica</option></select></label>)}</div></fieldset></>
  </Group>
  <div className="flex flex-wrap items-center justify-between gap-2"><div className="flex flex-wrap items-center gap-2"><span className={ui.label}>Ver formato en blanco</span>{[['ejecucion','Ejecución'],['topografia','Topografía']].map(([k,label])=><button type="button" key={k} className={button} disabled={busy} onClick={()=>draftPreview(k,true)}><Eye className="h-3.5 w-3.5"/>Vista previa · {label}</button>)}</div>
  {(quality||state.can_configure||state.protocol_edit)&&<button type="button" className={ui.primary} disabled={busy} onClick={()=>run(async()=>{const issue=viewerIssue(fixed);if(issue)throw new Error(issue);await call('protocol_defaults',{partida_id:cfg.partida_id,datos_fijos:{...fixed,...(cfg.datos_fijos?.insumos?{insumos:cfg.datos_fijos.insumos}:{})},request_id:crypto.randomUUID()});setMessage('Configuración guardada: antecedentes, áridos y topografía.');})}>Guardar configuración</button>}</div>
  </>}
  {message&&!panel&&<Notice role="alert">{message}</Notice>}
  {showTray&&<>
  <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[[summary.missing,summary.missing===1?'Jornada sin protocolo':'Jornadas sin protocolo','warn'],[summary.drafts,summary.drafts===1?'Borrador por revisar':'Borradores por revisar','warn'],[summary.ready,summary.ready===1?'Listo para aprobar':'Listos para aprobar','info'],[summary.unmeasured,summary.unmeasured===1?'Pila sin topografía':'Pilas sin topografía','warn']].map(([n,label,tone])=><div key={label} className={`${ui.card} flex items-center gap-3 p-3.5`}><span className={`rounded-xl px-3 py-1 text-lg font-black ${!n?'bg-slate-100 text-slate-400':tone==='info'?'bg-blue-50 text-blue-700':'bg-amber-50 text-amber-700'}`}>{n}</span><span className="text-xs font-bold text-slate-700">{label}</span></div>)}</div>
  <section aria-label="Jornadas y protocolos" className={`${ui.card} p-5`}>
   <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h4 className={ui.title}>Jornadas cerradas</h4>{summary.days.length>0&&<FilterChips label="Filtrar jornadas" value={activeFilter} onChange={v=>{setFilter(v);setLimit(30);}} items={[['pending','Con pendientes',summary.days.filter(d=>d.pending).length],['all','Todas',summary.days.length]]}/>}</div>
   {!canWrite&&!state.protocol_create&&summary.days.length>0&&<p className="mb-3 text-sm text-slate-500">Para crear o editar protocolos necesitas el permiso Crear o Editar de Calidad de obra.</p>}
   {!summary.days.length?<p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">Todavía no hay jornadas cerradas en esta partida. Los protocolos se crean a partir de las jornadas registradas en Avances o conciliadas.</p>:!rows.length?<p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">No quedan jornadas con pendientes.</p>:
   <div className="overflow-x-auto"><table className="w-full min-w-[720px] border-collapse"><thead><tr>{['Jornada','Pilas','Topografía','Protocolo de ejecución','Protocolo topográfico'].map(h=><th scope="col" key={h} className={ui.th}>{h}</th>)}</tr></thead>
    <tbody>{rows.slice(0,limit).map(d=>{const numbers=d.piles.map(e=>e.numero);return <tr key={d.session.id}>
     <td className={`${ui.td} whitespace-nowrap font-bold text-slate-900`}>{formatDay(d.session.fecha)}{crewLabel(d.session)&&<span className="block text-[11px] font-semibold text-slate-500">{crewLabel(d.session)}</span>}{d.session.estado==='historica'&&<span className="block text-[11px] font-normal text-slate-400">Conciliada</span>}</td>
     <td className={ui.td}>{d.piles.length}{numbers.length>0&&<span className="text-xs text-slate-400"> · {numbers.length>4?`${numbers[0]} a ${numbers[numbers.length-1]}`:numbers.join(', ')}</span>}</td>
     <td className={ui.td}>{!d.piles.length?<Chip>Sin pilas</Chip>:<button type="button" className="cursor-pointer" title="Ver la topografía de esta jornada" aria-label={`Topografía ${d.measured} de ${d.piles.length} · ${formatDay(d.session.fecha)}`} onClick={()=>onOpenTopography?.(d.session.fecha)}><Chip tone={d.measured===d.piles.length?'ok':'warn'}>{d.measured===d.piles.length&&<Check className="h-3 w-3"/>}{d.measured} de {d.piles.length}</Chip></button>}</td>
     <td className={ui.td}>{cell(d,'ejecucion')}</td><td className={ui.td}>{cell(d,'topografia')}</td>
    </tr>;})}</tbody></table></div>}
   {rows.length>limit&&<div className="mt-3 text-center"><button type="button" className={button} onClick={()=>setLimit(limit+30)}>Ver más jornadas</button></div>}
  </section>
  </>}
  {panel&&<SidePanel title={editing?`Editar borrador · ${typeNames[type]} N° ${correlative}`:'Crear protocolo'} subtitle={selectedSession?`Jornada ${formatDay(selectedSession.fecha)} · ${available.length} pilas`:'Elige la jornada cerrada que respalda el protocolo.'} busy={busy} onClose={closePanel}
   footer={<><button type="button" className={button} disabled={busy} onClick={closePanel}>Cancelar</button><div className="flex flex-wrap gap-2"><button type="button" className={button} disabled={busy||!selectedSession} onClick={()=>draftPreview(type)}><Eye className="h-3.5 w-3.5"/>Vista previa con los datos ingresados</button><button type="button" className={ui.primary} disabled={busy||!canWrite||!sessionId||!ids.length||!correlative.trim()} onClick={()=>run(async()=>{await call('protocol',payload('borrador'));clear();setMessage('Borrador guardado. Puedes revisarlo, editarlo y descargarlo antes de aprobar.');})}>{editing?'Guardar cambios del borrador':'Crear protocolo'}</button></div></>}>
   {message&&<Notice role="alert">{message}</Notice>}
   {!canWrite&&<p className="text-sm text-slate-600">Puedes preparar una vista previa. Para guardar, necesitas el permiso Crear o Editar de Calidad de obra.</p>}
   <div className="grid gap-3 sm:grid-cols-2"><label className={ui.label}>Jornada<select aria-label="Jornada del protocolo" className={ui.field} disabled={!!editing} value={sessionId} onChange={e=>pickSession(e.target.value)}><option value="">Selecciona una jornada cerrada</option>{sessions.filter(s=>s.estado!=='abierta').map(s=><option key={s.id} value={s.id}>{formatDay(s.fecha)}{crewLabel(s)?` · ${crewLabel(s)}`:''} · {s.datos.pilas.filter(p=>p.terminada).length} pilas</option>)}</select></label>
   <label className={ui.label}>Correlativo automático<input className={`${ui.field} !bg-slate-50`} readOnly value={correlative}/><small className="mt-1 block text-[11px] font-normal normal-case tracking-normal text-slate-500">Orden cronológico de jornadas: la fecha más antigua es 1.</small></label></div>
   <div><span className={ui.label}>Tipo de protocolo</span><div role="group" aria-label="Tipo de protocolo" className="mt-1 flex flex-wrap gap-2">{[['ejecucion','Entrega / ejecución de pilas'],['topografia','Topográfico']].map(([k,label])=><button type="button" key={k} aria-pressed={type===k} disabled={!!editing} onClick={()=>setType(k)} className={`rounded-xl border px-3.5 py-2 text-xs font-bold cursor-pointer disabled:cursor-not-allowed ${type===k?'border-blue-900 bg-blue-900 text-white':'border-slate-200 bg-white text-slate-700 disabled:opacity-40'}`}>{label}</button>)}</div></div>
   {!selectedSession&&<p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-500">Al elegir la jornada se marcan todas sus pilas. Luego puedes quitar las que no correspondan.</p>}
   {selectedSession&&<fieldset className="space-y-2"><legend className={ui.label}>Pilas del protocolo ({ids.length} de {available.length})</legend>
    <div className="flex flex-wrap items-center gap-2"><input aria-label="Buscar pila del día" className={`${ui.field} !mt-0 min-w-0 flex-1`} placeholder="Buscar pila" value={pileSearch} onChange={e=>setPileSearch(e.target.value)}/><button type="button" className={button} onClick={()=>setIds(available.map(e=>e.id))}>Seleccionar todas las pilas del día</button><button type="button" className={button} disabled={!ids.length} onClick={()=>setIds([])}>Quitar todas</button></div>
    <div className="max-h-64 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200">{available.filter(e=>matchesPile(e,pileSearch)).map(e=>{
     const hasControl=controlOnly.some(k=>present(e.topografia?.[k])),hasComment=present(e.topografia?.observaciones),name=`Pila ${e.numero}`;
     // Controls and comments are optional per pile: two small row actions open the editor for that pile only.
     const act=(kind,on,label,Icon)=><button type="button" aria-label={`${label} · ${name}`} title={label} aria-pressed={pileEdit?.id===e.id&&pileEdit.kind===kind} disabled={busy} onClick={()=>{if(!ids.includes(e.id))setIds([...ids,e.id]);setPileEdit({id:e.id,kind});}} className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border transition ${pileEdit?.id===e.id&&pileEdit.kind===kind?'border-blue-900 bg-blue-900 text-white':on?'border-blue-200 bg-blue-50 text-blue-900':'border-transparent text-slate-400 hover:border-slate-200 hover:bg-slate-50 hover:text-slate-700'}`}><Icon size={15}/></button>;
     return <div key={e.id} className="flex items-center justify-between gap-2 px-3 py-1.5 text-sm"><label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 py-1"><input type="checkbox" className="h-4 w-4 accent-blue-900" checked={ids.includes(e.id)} onChange={ev=>{setIds(ev.target.checked?[...ids,e.id]:ids.filter(id=>id!==e.id));if(!ev.target.checked&&pileEdit?.id===e.id)setPileEdit(null);}}/><span><strong className="text-slate-900">{name}</strong> <span className="text-slate-500">· {e.frente||'Sin frente'}</span></span></label><span className="flex shrink-0 items-center gap-1">{!topographyDone(e)&&<Chip tone="warn">Sin topografía</Chip>}{act('control',hasControl,hasControl?'Editar BST / CST':'Agregar BST / CST',Gauge)}{act('comment',hasComment,hasComment?'Editar comentario':'Agregar comentario',MessageSquare)}</span></div>;})}{!available.length&&<p className="p-3 text-sm text-slate-500">Esta jornada no tiene pilas vinculadas.</p>}</div>
    {available.length>0&&<p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500"><span className="inline-flex items-center gap-1"><Gauge size={13}/> BST / CST</span><span className="inline-flex items-center gap-1"><MessageSquare size={13}/> Comentario</span><span>Son opcionales: agrégalos solo en las pilas que los necesitan.</span></p>}
   </fieldset>}
   {(()=>{
    const e=pileEdit&&available.find(x=>x.id===pileEdit.id);
    return e?<section key={e.id+pileEdit.kind} ref={el=>el?.scrollIntoView?.({block:'nearest',behavior:'smooth'})} aria-label="BST / CST y comentarios por pila" className="protocol-section space-y-2">
     <div className="flex items-center justify-between gap-2"><h5 className="text-sm font-extrabold text-slate-900">{pileEdit.kind==='control'?'BST / CST':'Comentario'} · Pila {e.numero}</h5><button type="button" aria-label="Cerrar edición de la pila" className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100" onClick={()=>setPileEdit(null)}><X size={16}/></button></div>
     {renderTopo(e,{startOpen:true,focus:pileEdit.kind})}
    </section>:null;})()}
  </SidePanel>}
  {preview&&<div role="dialog" aria-modal="true" aria-label="Vista previa del protocolo" className="fixed inset-0 z-[100] flex flex-col gap-2 bg-white p-4"><div className="flex items-center justify-between"><a href={preview} target="_blank" rel="noreferrer" className={button}>Abrir PDF en otra pestaña</a><button type="button" autoFocus className={button} onClick={()=>setPreview('')}>Cerrar vista previa</button></div><iframe title="Vista previa del protocolo" src={preview} className="w-full flex-1"/></div>}
 </div>;
}
