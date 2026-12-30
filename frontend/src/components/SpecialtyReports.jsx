import React,{useCallback,useEffect,useMemo,useState} from 'react';
import {workFronts} from './WorkFronts';
import {supabase} from '../supabaseClient';
import {createJournalStore,pileDiagram} from '../../../mobile/src/lib/specialtyJournal.mjs';
import {blockingReports,crewChoiceNeeded,crewForNewPile,crewName,defaultJournalCrew,elementCrew,findJournal,journalCrewKey,missingCrewPiles,pilesByCrew} from '../../../mobile/src/lib/pileCrew.mjs';
import SpecialtyProtocols,{protocolSummary,topographyDone} from './SpecialtyProtocols';
import PilePlan from './PilePlan';
import {Check,ClipboardList,FileSpreadsheet,Lock,MapPin,Package,Pencil,Plus,Scale,Settings,SlidersHorizontal} from 'lucide-react';
import {ui,Chip,FilterChips,Notice,SidePanel,SpecialtyHeader,UnderlineTabs,formatDay} from './QualityUi';
import SpecialtyWorkbookImport from './SpecialtyWorkbookImport';
import SpecialtyPileTopography from './SpecialtyPileTopography';
import SavedPileCoordinates from './SavedPileCoordinates';
import SpecialtyTopographyEntry from './SpecialtyTopographyEntry';
import SpecialtyTopographyBoard from './SpecialtyTopographyBoard';
import {SupplySettings} from './SpecialtyMaterials';
import {WorkCriteria,criteriaHint} from './QualitySpecialtyDefaults';
import {configuredAdvanceParts,matchesPile,sortPiles} from '../utils/specialtyAdvance';

const field='rounded-lg border border-slate-300 bg-white p-2 text-sm w-full';
const button='rounded-lg border border-indigo-200 px-3 py-2 text-sm font-bold text-indigo-900 disabled:opacity-40';
const dayKey=date=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Santiago',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
const today=()=>dayKey(new Date());
const yesterday=()=>dayKey(new Date(Date.now()-86400000));
const bucket=cfg=>Number(String(cfg?.datos_fijos?.volumen_cuchara??'').replace(',','.'));
const storage={getItem:async k=>localStorage.getItem(k),setItem:async(k,v)=>localStorage.setItem(k,v)};
const empty={settings:[],elements:[],sessions:[],protocols:[],users:[]};
const executionFields=[['paladas','Paladas'],['volumen','Volumen m³'],['longitud','Longitud m'],['longitud_perforacion','Perforación m'],['profundidad','Profundidad m']];
export default function SpecialtyReports({work,user,parts=[],quality=false,settingsOnly=false,assignmentOnly=false,onSaved=()=>{},settingsRevision=0,onHistory,mode='journal',active=true,selectedPartId=null,onBack,allowSettings=true,settingsView=false}){
 // In Calidad, a work only operates its specialties (allowSettings=false); Calidad global opens them straight on their settings (settingsView).
 const [state,setState]=useState(empty),[partId,setPartId]=useState(''),[draft,setDraft]=useState(null),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 const [tab,setTab]=useState(settingsOnly||settingsView?'settings':quality?'protocols':mode),[config,setConfig]=useState({});
 const [createSignal,setCreateSignal]=useState(0),[topoDay,setTopoDay]=useState(''),[section,setSection]=useState(''),[crewFilter,setCrewFilter]=useState(''),[editing,setEditing]=useState(null);
 useEffect(()=>{if(!quality&&!settingsOnly){setTab(mode);setNotice('');}},[mode,quality,settingsOnly]);
 const call=useCallback(async(action,data={})=>{const r=await supabase.rpc('specialty_api',{p_work:work.id,p_action:action,p_data:data});if(r.error)throw r.error;return r.data;},[work.id]);
 const refresh=useCallback(async()=>{try{const next=await call('state');setState(next);onHistory?.({workId:work.id,sessions:next.sessions,elements:next.elements,settings:next.settings,can_execute:next.can_execute,can_topography:next.can_topography});setNotice('');}catch(e){setNotice(e.message);}},[call,onHistory,work.id]);
 useEffect(()=>{refresh();},[refresh,settingsRevision]);
 const availableParts=useMemo(()=>settingsOnly?parts.filter(p=>!p.es_titulo):configuredAdvanceParts(parts,state.settings,null),[settingsOnly,parts,state.settings]);
 useEffect(()=>{if(!availableParts.some(p=>String(p.id)===partId))setPartId(String(availableParts[0]?.id||''));},[availableParts,partId]);
 const cfg=state.settings.find(s=>String(s.partida_id)===partId);
 useEffect(()=>{setConfig(cfg||{activa_desde:today()});},[cfg]);
 const journal=useMemo(()=>createJournalStore({storage,send:call,uuid:()=>crypto.randomUUID(),scope:`${user.empresa}:${user.auth_user_id||user.id}:${work.id}:${partId}`}),[call,user.empresa,user.auth_user_id,user.id,work.id,partId]);
 useEffect(()=>{if(settingsOnly||quality)return;let active=true;journal.read().then(s=>{if(active)setDraft(s.draft||null);});return()=>{active=false;};},[journal,settingsOnly,quality]);
 const sync=useCallback(async()=>{try{const response=await journal.sync();const local=await journal.read();setDraft(local.draft||null);if(response){setNotice(response.cancelled?'Jornada cancelada sin registrar avance':local.draft?'Guardado y sincronizado':'Jornada cerrada. Avance consolidado una sola vez.');if(!local.draft){await refresh();onSaved();}}}catch(e){setDraft((await journal.read()).draft||null);setNotice(`Borrador conservado en este dispositivo. ${e.message}`);}},[journal,refresh,onSaved]);
 useEffect(()=>{if(!draft||!active||tab!=='journal'||!cfg||state.can_execute!==true)return;const timer=setInterval(sync,5000);return()=>clearInterval(timer);},[draft,sync,active,tab,cfg,state.can_execute]);
 const action=async fn=>{setBusy(true);try{await fn();await refresh();if(settingsOnly)await onSaved();}catch(e){setNotice(e.message);}finally{setBusy(false);}};
 const edit=async next=>{setDraft(next);try{await journal.edit(next);setNotice('Guardado en este dispositivo');}catch(e){setNotice(`No se pudo guardar localmente: ${e.message}`);}};
 const elements=sortPiles(state.elements.filter(e=>String(e.partida_id)===partId));
 const sessions=state.sessions.filter(s=>String(s.partida_id)===partId);
 const [workDate,setWorkDate]=useState(today);
 const crews=state.crews||[];
 // Con dos o más cuadrillas, cada supervisor abre la jornada de su cuadrilla; '' es una jornada para todas.
 const [journalCrew,setJournalCrew]=useState(null);
 const chosenCrew=crews.length<2?defaultJournalCrew(crews):journalCrew??defaultJournalCrew(crews);
 const found=findJournal(sessions,{partId,date:workDate,crew:chosenCrew,crews});
 const activeSession=found.session;
 const blocked=!workDate||workDate>today()||workDate<cfg?.activa_desde?'Selecciona una fecha dentro del período de registro.':
 found.blocked||(!activeSession&&blockingReports(state.reports,{partId,date:workDate,crew:crews.length>1?chosenCrew:''}).length?'Ya existe un reporte por cantidad de esta partida para la fecha seleccionada. Revisa el historial.':'');
 const start=async()=>{if(blocked)return;const next=activeSession||{id:crypto.randomUUID(),partida_id:Number(partId),fecha:workDate,revision:0,...(crews.length>1&&chosenCrew?{cuadrilla_id:Number(chosenCrew)}:{}),datos:{pilas:[],observaciones:''}};await edit(next);};
 const canExecute=state.can_execute===true,canTopo=state.can_topography===true;
 const [pileSearch,setPileSearch]=useState('');
 const rows=draft?.datos?.pilas||[];
 const draftCrew=draft?journalCrewKey(draft,crews):'',chooseCrew=crewChoiceNeeded(crews)&&!draftCrew;
 const pileMatches=elements.filter(e=>matchesPile(e,pileSearch));
 const visibleRows=rows.filter(r=>matchesPile(elements.find(e=>e.id===r.element_id),pileSearch));
 const updatePile=(id,key,value)=>edit({...draft,datos:{...draft.datos,pilas:rows.map(p=>p.element_id===id?{...p,[key]:value}:p)}});
 const diagram=pileDiagram(elements,rows.filter(p=>p.terminada).map(p=>p.element_id));
 const summary=protocolSummary(state,sessions,elements),pendingDays=pendingReportDays(state.reports,sessions,partId);
 // Configurar is split in sections so each one fits on a screen; a section only shows to who can use it.
 const supplyNames=(cfg?.datos_fijos?.insumos||[]).map(i=>`${i.nombre} · ${i.unidad}`).join(', ');
 const sections=[state.can_configure&&['general','Registro',cfg?`Desde ${formatDay(cfg.activa_desde)}`:'Sin configurar',SlidersHorizontal],
  cfg&&['piles','Pilas y coordenadas',`${elements.length} pilas en el plano`,MapPin],
  cfg&&(state.can_configure||state.protocol_edit||state.can_quality===true)&&['supplies','Insumos',supplyNames||'Sin insumo definido',Package],
  cfg&&(state.can_configure||state.protocol_edit||state.can_quality===true)&&['criteria','Criterios de aceptación',criteriaHint(cfg.datos_fijos),Scale],
  cfg&&['protocols','Datos de los protocolos','Antecedentes, árido y topografía',ClipboardList]].filter(Boolean);
 const sec=sections.some(x=>x[0]===section)?section:sections[0]?.[0];
 const planTone=e=>!e.sesion_id?'idle':crewFilter&&elementCrew(e,sessions,crews)!==crewFilter?'mute':topographyDone(e)?'ok':'warn';
 const canSeeSettings=!!(state.can_configure||state.can_import||state.can_create_piles||state.can_edit_piles||state.protocol_edit||state.can_quality);
 if(settingsOnly&&!state.can_configure&&!state.can_import)return <p role="status">{notice||(!state.actor?'Cargando configuración…':'Tu rol necesita el permiso Obras → Especialidades de obra y coordenadas → Configurar o Importar.')}</p>;
 if(settingsOnly&&!parts.some(p=>!p.es_titulo))return <p>No hay partidas compatibles para configurar Pilas de grava. Agrega una partida medida en unidades al presupuesto de esta obra.</p>;
 if(!settingsOnly&&!quality&&!availableParts.length)return notice?<p role="status">{notice}</p>:null;
 const journalView=!quality&&!settingsOnly&&tab==='journal';
 // Without coordinates there is no drawing to pick from, so the catalogue list stays visible.
 const hasPlan=diagram.length>0;
 const addPile=e=>{if(draft.closeRequested||e.sesion_id||rows.some(r=>r.element_id===e.id))return;edit({...draft,datos:{...draft.datos,pilas:[...rows,{element_id:e.id,paladas:'',volumen:'',longitud:'',equipo:'',terminada:false,...(draftCrew?{}:{cuadrilla_id:crewForNewPile(rows,crews)})}]}});setPileSearch('');};
 const dayVolume=rows.reduce((n,r)=>n+(r.paladas!==''&&bucket(cfg)>0?Number(r.paladas)*bucket(cfg):0),0);
 return <section className={quality||assignmentOnly||journalView?'space-y-4':'rounded-2xl border border-slate-200 bg-white p-5 space-y-4'}>
  {!quality&&!assignmentOnly&&!journalView&&<div><h3 className="text-lg font-bold text-slate-900">{settingsOnly?'Configuración por partida':tab==='topography'?'Pilas de grava · Topografía':'Pilas de grava · Ejecución'}</h3></div>}
  {!selectedPartId&&!quality&&<div className={assignmentOnly?'':'rounded-xl border border-slate-200 bg-white p-4'}><label className="block text-sm font-bold">Partida asociada<select className={field} value={partId} onChange={e=>{setPartId(e.target.value);setPileSearch('');setDraft(null);}}>{availableParts.map(p=><option key={p.id} value={p.id}>{p.partida} · {p.unidad}</option>)}</select></label></div>}
  {quality&&<SpecialtyHeader title="Pilas de grava" onBack={onBack}
   subtitle={<>{availableParts.length===1&&<span>Partida: {availableParts[0].partida} · {availableParts[0].unidad}</span>}{cfg&&<span>{availableParts.length===1?' · ':''}{elements.length} pilas · registro desde {formatDay(cfg.activa_desde)}</span>}</>}
   actions={settingsView?null:<>{allowSettings&&canSeeSettings&&<button type="button" aria-label="Configurar" aria-pressed={tab==='settings'} className={tab==='settings'?ui.primary:ui.button} onClick={()=>setTab(tab==='settings'?'protocols':'settings')}><Settings className="h-3.5 w-3.5"/>Configurar</button>}{cfg&&state.protocol_create&&<button type="button" className={ui.primary} onClick={()=>{setTab('protocols');setCreateSignal(n=>n+1);}}><Plus className="h-3.5 w-3.5"/>Nuevo protocolo</button>}</>}>
   {availableParts.length>1&&<div className="py-3"><FilterChips label="Partida asociada" value={partId} onChange={id=>{setPartId(id);setPileSearch('');setDraft(null);}} items={availableParts.map(p=>[String(p.id),`${p.partida} · ${p.unidad}`])}/></div>}
   {!settingsView&&crews.length>1&&<div className="pb-3"><FilterChips label="Cuadrilla" value={crewFilter} onChange={setCrewFilter} items={[['','Todas'],...crews.map(c=>[String(c.id),c.nombre])]}/></div>}
   {!settingsView&&<UnderlineTabs label="Trabajo de la especialidad" value={tab} onChange={next=>{setTopoDay('');setTab(next);}} items={[['protocols','Jornadas y protocolos'],['topography','Topografía',summary.unmeasured?`${summary.unmeasured} ${summary.unmeasured===1?'pendiente':'pendientes'}`:'','warn'],...(state.can_configure?[['reconciliation','Conciliaciones',pendingDays.length?`${pendingDays.length} ${pendingDays.length===1?'día':'días'}`:'','warn']]:[])]}/>}
  </SpecialtyHeader>}
  {notice&&!(journalView&&draft)&&(quality||journalView?<Notice>{notice}</Notice>:<p role="status" className="rounded-lg bg-amber-50 p-3 text-sm">{notice}</p>)}
  {!cfg&&tab!=='settings'&&<p>Esta partida no tiene una especialidad configurada. La configuración se administra en Calidad global → Especialidades.</p>}
  {quality&&settingsView&&state.actor&&!canSeeSettings&&<p className={`${ui.card} p-5 text-sm text-slate-600`}>Tu rol no tiene permiso para configurar esta especialidad en la obra.</p>}
  {quality&&tab==='settings'&&<nav aria-label="Secciones de configuración" className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5">{sections.map(([id,title,hint,Icon])=><button type="button" key={id} aria-label={title} aria-current={sec===id?'page':undefined} onClick={()=>setSection(id)} className={`flex items-start gap-3 rounded-2xl border p-3.5 text-left transition cursor-pointer ${sec===id?'border-blue-900 bg-blue-50':'border-slate-200 bg-white hover:bg-slate-50'}`}>
   <span className={`rounded-xl p-2 ${sec===id?'bg-blue-900 text-white':'bg-slate-100 text-slate-600'}`}><Icon className="h-4 w-4"/></span>
   <span className="min-w-0"><span className="block text-xs font-extrabold text-slate-900">{title}</span><span className="mt-0.5 block truncate text-[11px] text-slate-500">{hint}</span></span></button>)}</nav>}
  {(quality?sec==='general':settingsOnly)&&tab==='settings'&&state.can_configure&&<div className={quality?`${ui.card} space-y-3 p-5`:'space-y-4'}>
   {quality&&<h4 className={ui.title}>Registro de la especialidad</h4>}
   {!assignmentOnly&&<p className="text-sm text-slate-600">Configura el detalle por pila sin deshabilitar los reportes normales. Los permisos de cada rol autorizan las acciones en sus obras asignadas; las responsabilidades solo determinan el seguimiento de pendientes.</p>}
   <label className={quality?ui.label:'block'}>Inicio del registro por especialidad<input disabled={sessions.some(s=>s.estado!=='historica')} type="date" className={quality?ui.field:field} value={config.activa_desde||''} onChange={e=>setConfig({...config,activa_desde:e.target.value})}/></label>
   <p className="text-xs text-slate-500">Los días anteriores se concilian con sus reportes existentes; no vuelven a sumarse.</p>
   <div className={assignmentOnly?'flex justify-end gap-2 border-t border-slate-200 pt-4':''}><button className={assignmentOnly?'rounded-xl bg-blue-900 px-4 py-3 text-sm font-bold text-white disabled:opacity-50':quality?ui.primary:button} disabled={busy} onClick={()=>action(()=>call('configure',{activa_desde:config.activa_desde,revision:config.revision,datos_fijos:config.datos_fijos,partida_id:Number(partId),request_id:crypto.randomUUID()}))}>Guardar configuración de especialidad</button></div>
   {cfg&&!assignmentOnly&&<p className="text-xs text-slate-500">Si ya registraste cantidades, vincula sus pilas en la pestaña Conciliaciones. Esa vinculación no suma avance nuevamente.</p>}
  </div>}
  {quality&&tab==='settings'&&sec==='criteria'&&cfg&&<WorkCriteria key={`criteria:${partId}`} empresa={user.empresa} cfg={cfg} call={call} refresh={refresh} disabled={busy}/>}
  {quality&&tab==='settings'&&sec==='supplies'&&cfg&&<SupplySettings key={`supplies:${partId}`} cfg={cfg} call={call} refresh={refresh} disabled={busy}/>}
  {(quality?sec==='piles':settingsOnly)&&tab==='settings'&&cfg&&!assignmentOnly&&<SavedPileCoordinates key={`coordinates:${partId}`} elements={elements} workId={work.id} partId={Number(partId)} state={state} onSaved={refresh}/>}
  {settingsOnly&&!quality&&tab==='settings'&&cfg&&state.can_import&&!assignmentOnly&&<SpecialtyWorkbookImport key={`catalog-import:${partId}`} work={work} partId={Number(partId)} state={state} call={call} onSaved={refresh} catalogOnly/>}
  {quality&&sec==='piles'&&tab==='settings'&&cfg&&state.can_import&&<details className={`${ui.card} p-5`}><summary className="cursor-pointer text-sm font-extrabold text-slate-900">Cargar coordenadas desde un Excel</summary><div className="mt-4"><SpecialtyWorkbookImport key={`catalog-import:${partId}`} work={work} partId={Number(partId)} state={state} call={call} onSaved={refresh} catalogOnly/></div></details>}
  {tab==='settings'&&!cfg&&!assignmentOnly&&(!quality||sec!=='general')&&<p>Primero guarda la configuración de esta partida. A continuación podrás cargar aquí su archivo de coordenadas.</p>}
  {quality&&cfg&&tab==='reconciliation'&&state.can_configure&&<section className="space-y-4">
   <div className="rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900"><strong>¿Qué es conciliar?</strong> Son avances que se reportaron solo por cantidad. Aquí indicas qué pilas fueron. El avance no se vuelve a sumar.</div>
   <div className={`${ui.card} p-5`}><h4 className={`${ui.title} mb-4`}>Avances por cantidad pendientes de identificar</h4>
    <PendingReports workId={work.id} key={`pending:${partId}`} crews={crews} crewFilter={crewFilter} reports={state.reports} sessions={sessions} config={cfg} elements={elements} call={call} refresh={refresh}/>
   </div>
   <div className={`${ui.card} p-5`}><h4 className={`${ui.title} mb-3`}>Conciliaciones realizadas ({sessions.filter(s=>s.estado==='historica').length})</h4>
    {!sessions.some(s=>s.estado==='historica')?<p className="text-sm text-slate-500">Todavía no hay conciliaciones en esta partida.</p>:<div className="overflow-x-auto"><table className="w-full min-w-[560px] border-collapse"><thead><tr>{['Fecha','Reportes','Pilas','Estado','Acción'].map((h,i)=><th scope="col" key={h} className={`${ui.th} ${i===4?'!text-right':''}`}>{h}</th>)}</tr></thead><tbody>{sessions.filter(s=>s.estado==='historica').sort((x,y)=>y.fecha.localeCompare(x.fecha)).map(s=>{const locked=state.protocols.some(p=>p.sesion_id===s.id);return <tr key={s.id}>
     <td className={`${ui.td} whitespace-nowrap font-bold text-slate-900`}>{formatDay(s.fecha)}</td><td className={ui.td}>{(s.report_ids||[]).map(id=>'#'+id).join(' · ')}</td><td className={ui.td}>{(s.datos?.pilas||[]).length}</td><td className={ui.td}><Chip tone="ok"><Check className="h-3 w-3"/>Conciliada</Chip></td>
     <td className={`${ui.td} text-right`}>{locked?<Chip><Lock className="h-3 w-3"/>Protegida por protocolo</Chip>:<span className="inline-flex flex-wrap items-center justify-end gap-x-4 gap-y-1"><button type="button" aria-label={`Editar conciliación del ${formatDay(s.fecha)}`} className="inline-flex items-center gap-1 text-xs font-bold text-blue-900 hover:underline cursor-pointer disabled:opacity-40" disabled={busy} onClick={()=>setEditing(s.id)}><Pencil className="h-3 w-3"/>Editar</button><button type="button" className="text-xs font-bold text-rose-700 hover:underline cursor-pointer disabled:opacity-40" disabled={busy} onClick={()=>{if(window.confirm('¿Deshacer la conciliación del '+formatDay(s.fecha)+'? Las pilas quedarán desvinculadas. Se conservarán los reportes y sus cantidades de avance.'))action(()=>call('undo_reconcile',{id:s.id,partida_id:s.partida_id,revision:s.revision}));}}>Deshacer conciliación</button></span>}</td>
    </tr>;})}</tbody></table></div>}
    {sessions.some(s=>s.id===editing&&s.estado==='historica')&&<ReconciliationEditor key={editing} workId={work.id} session={sessions.find(s=>s.id===editing)} config={cfg} elements={elements} crews={crews} call={call} refresh={refresh} onClose={()=>setEditing(null)}/>}
   </div>
   <details className={`${ui.card} p-5`}><summary className="flex cursor-pointer items-center gap-2 text-sm font-bold text-slate-900"><FileSpreadsheet className="h-4 w-4 text-blue-900"/>Conciliar desde Excel</summary><div className="mt-4"><SpecialtyWorkbookImport key={`reconciliation-import:${partId}`} work={work} partId={Number(partId)} state={state} call={call} onSaved={refresh}/></div></details>
  </section>}
  {cfg&&tab==='journal'&&<div className="space-y-4">
   {!canExecute?<p className={`${ui.card} p-5 text-sm text-slate-600`}>Tu rol no tiene permiso para registrar avances en esta obra.</p>:!draft?<div className={`${ui.card} space-y-3 p-5`}>
    <h4 className={ui.title}>Jornada de trabajo</h4>
    <div className="flex flex-wrap items-end gap-3"><FilterChips label="Día de la jornada" value={workDate===today()?'today':workDate===yesterday()?'yesterday':''} onChange={v=>setWorkDate(v==='today'?today():yesterday())} items={[['today','Hoy'],['yesterday','Ayer']]}/><label className={ui.label}>Fecha de la jornada<input className={ui.field} type="date" min={cfg.activa_desde} max={today()} value={workDate} onChange={e=>setWorkDate(e.target.value)}/></label></div>
    {crews.length>1&&<FilterChips label="Cuadrilla de la jornada" value={chosenCrew} onChange={setJournalCrew} items={[...crews.map(c=>[String(c.id),c.mia?`${c.nombre} (tu cuadrilla)`:c.nombre]),['','Todas las cuadrillas']]}/>}
    {crews.length>1&&<p className="text-xs text-slate-500">{chosenCrew?'Cada supervisor abre la jornada de su cuadrilla. Las pilas y el avance quedan en esa cuadrilla.':'Una sola jornada para todas las cuadrillas: eliges la cuadrilla de cada pila. Úsala cuando un mismo supervisor lleva a todas.'}</p>}
    <p className="text-sm text-slate-600">{blocked||'Para registrar producción atrasada, selecciona el día en que se ejecutaron las pilas.'}</p>
    <button type="button" className={ui.primary} disabled={!!blocked} onClick={start}>{activeSession?.estado==='abierta'?'Continuar jornada abierta':'Iniciar jornada de trabajo'}</button></div>:<>
    <div className="grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
     <section aria-label="Plano de pilas" className={`${ui.card} space-y-3 p-5`}>
      <div className="flex flex-wrap items-center justify-between gap-2"><h4 className={ui.title}>Plano de pilas</h4><span className="text-xs text-slate-500">Toca una pila para sumarla al día</span></div>
      <PilePlan elements={elements} pickedIds={rows.map(r=>r.element_id)} onPick={addPile} legend={['Del día','Pendientes','Ya ejecutadas']}/>
      <label className={ui.label}>Buscar pila por número o frente<input className={ui.field} type="search" placeholder="Ej.: 140" value={pileSearch} onChange={e=>setPileSearch(e.target.value)}/></label>
      {(pileSearch.trim()!==''||!hasPlan)&&<><p className="text-xs text-slate-500">{pileMatches.length} coincidencias en el catálogo · {visibleRows.length} en esta jornada.</p>
      <div className="max-h-56 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200">{pileMatches.map(e=>{const added=rows.some(r=>r.element_id===e.id);return <div key={e.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm"><span>Pila {e.numero} · {e.frente||'Sin frente'}</span><button type="button" className={ui.button} disabled={draft.closeRequested||added||!!e.sesion_id} onClick={()=>addPile(e)}>{added?'En esta jornada':e.sesion_id?'Ejecución ya registrada':'Agregar pila '+e.numero}</button></div>;})}{!pileMatches.length&&<p className="p-3 text-sm text-slate-500">No se encontraron pilas con ese número o frente en esta partida.</p>}</div></>}
     </section>
     <section aria-label="Pilas de la jornada" className={`${ui.card} min-w-0 space-y-3 p-5`}>
      <div className="flex flex-wrap items-center justify-between gap-2"><h4 className={ui.title}>Jornada {formatDay(draft.fecha)}{draftCrew&&crews.length>1?` · ${crewName(crews,draftCrew)}`:''}</h4><div className="flex flex-wrap gap-2"><Chip tone="ok"><Check className="h-3 w-3"/>{rows.filter(p=>p.terminada).length} {rows.filter(p=>p.terminada).length===1?'pila terminada':'pilas terminadas'}</Chip>{rows.some(p=>!p.terminada)&&<Chip tone="warn">{rows.filter(p=>!p.terminada).length} en curso</Chip>}{dayVolume>0&&<Chip>{dayVolume.toLocaleString('es-CL',{maximumFractionDigits:2})} m³</Chip>}{chooseCrew&&pilesByCrew(rows,crews).map(c=><Chip key={c.id||'none'} tone={c.id?undefined:'warn'}>{c.nombre}: {c.count}</Chip>)}</div></div>
      {!rows.length?<p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">Todavía no hay pilas en esta jornada. Tócalas en el plano o búscalas por número.</p>:
      <div className="overflow-x-auto"><table className="w-full border-collapse text-sm"><thead><tr>{['Pila',...(chooseCrew?['Cuadrilla']:[]),...executionFields.map(f=>f[1]),'Terminada',''].map((x,i)=><th scope="col" className={`${ui.th} !px-2`} key={i}>{x}</th>)}</tr></thead><tbody>{(pileSearch.trim()?visibleRows:rows).map(r=>{const pile=elements.find(e=>e.id===r.element_id);return <tr key={r.element_id}><td className={`${ui.td} !px-2`}><strong className="text-slate-900">{pile?.numero}</strong><span className="block text-[11px] text-slate-400">{pile?.frente||'Sin frente'}</span></td>{chooseCrew&&<td className={`${ui.td} !px-1.5`}><select aria-label={`Cuadrilla de la pila ${pile?.numero}`} className={`${field} min-w-[8rem] ${r.terminada&&!r.cuadrilla_id?'border-rose-400':''}`} disabled={draft.closeRequested} value={r.cuadrilla_id||''} onChange={e=>updatePile(r.element_id,'cuadrilla_id',e.target.value)}><option value="">Elegir…</option>{crews.map(c=><option key={c.id} value={c.id}>{c.nombre}</option>)}</select></td>}{executionFields.map(([k])=><td className={`${ui.td} !px-1.5`} key={k}>{k==='volumen'?<output className="whitespace-nowrap px-2 text-slate-500">{r.paladas!==''&&bucket(cfg)>0?(Number(r.paladas)*bucket(cfg)).toLocaleString('es-CL',{maximumFractionDigits:6}):<span title="Pendiente de balde o paladas">—</span>}</output>:<input aria-label={`${k} pila ${pile?.numero}`} disabled={draft.closeRequested} className="w-full min-w-16 rounded-xl border border-slate-300 bg-white px-2 py-2 text-sm" type="number" min="0" step="any" value={r[k]??''} onChange={e=>updatePile(r.element_id,k,e.target.value)}/>}</td>)}
       <td className={`${ui.td} !px-2`}><label className="relative inline-flex cursor-pointer items-center"><input aria-label="Pila terminada" type="checkbox" className="peer sr-only" disabled={draft.closeRequested} checked={!!r.terminada} onChange={e=>updatePile(r.element_id,'terminada',e.target.checked)}/><span aria-hidden="true" className="h-5 w-9 rounded-full bg-slate-300 transition peer-checked:bg-blue-900 after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:transition peer-checked:after:translate-x-4"/></label></td>
       <td className={`${ui.td} !px-1`}><button type="button" aria-label={`Quitar pila ${pile?.numero}`} title="Quitar pila" className="rounded-lg px-2 py-1 font-bold text-slate-400 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-40 cursor-pointer" disabled={draft.closeRequested} onClick={()=>{if(window.confirm('¿Quitar esta pila de la jornada? Seguirá disponible en el catálogo.'))edit({...draft,datos:{...draft.datos,pilas:rows.filter(p=>p.element_id!==r.element_id)}});}}>✕</button></td></tr>;})}</tbody></table></div>}
      {!(bucket(cfg)>0)&&rows.length>0&&<p className="text-xs text-amber-700">Falta el volumen del balde en Calidad para calcular el volumen.</p>}
      <label className={ui.label}>Comentarios generales del reporte<textarea className={ui.field} disabled={draft.closeRequested} value={draft.datos.observaciones||''} onChange={e=>edit({...draft,datos:{...draft.datos,observaciones:e.target.value}})}/></label>
     </section>
    </div>
    <div className={`${ui.card} flex flex-wrap items-center justify-between gap-3 p-4`}>
     <div className="flex min-w-0 flex-wrap items-center gap-3"><span role="status" className={`max-w-full rounded-full border px-3 py-1 text-xs font-bold ${/^(Guardado|Jornada)/.test(notice||'Guardado')?'border-emerald-200 bg-emerald-50 text-emerald-700':'border-amber-200 bg-amber-50 text-amber-700'}`}>{notice||'Guardado en este dispositivo'}</span><button type="button" className={ui.link} onClick={sync}>Sincronizar ahora</button><span className="text-xs text-slate-500" title="Autoguardado en este dispositivo. No borres los datos del navegador antes de sincronizar. Un conflicto conserva tu borrador para revisión.">Solo las pilas terminadas suman avance.</span></div>
     <div className="flex flex-wrap items-center gap-4"><button type="button" className="text-xs font-bold text-rose-700 hover:underline disabled:opacity-40 cursor-pointer" disabled={draft.closeRequested} onClick={async()=>{if(!window.confirm('¿Cancelar toda la jornada? Se descartarán sus pilas y comentarios sin generar avance.'))return;await journal.cancel();setDraft((await journal.read()).draft);await sync();await sync();}}>Cancelar jornada</button>
     <button type="button" className={`${ui.primary} !px-4 !py-2.5`} aria-label={draft.cancelRequested?'Cancelación pendiente':draft.closeRequested?'Cierre pendiente de sincronización':'Cerrar jornada y consolidar avance'} disabled={draft.closeRequested} onClick={async()=>{const missing=draftCrew?[]:missingCrewPiles(rows,crews);if(missing.length){setNotice(`Indica la cuadrilla de ${missing.length===1?'la pila':'las pilas'} ${missing.map(r=>elements.find(e=>e.id===r.element_id)?.numero).filter(Boolean).join(', ')} antes de cerrar.`);return;}if(!window.confirm(chooseCrew?`¿Cerrar la jornada? Solo las pilas terminadas se sumarán al avance, separadas por cuadrilla (${pilesByCrew(rows,crews).map(c=>`${c.nombre}: ${c.count}`).join(' · ')}). Calidad continuará por separado.`:'¿Cerrar la jornada? Solo las pilas terminadas se sumarán al avance. Calidad continuará por separado.'))return;await journal.close();setDraft((await journal.read()).draft);await sync();await sync();}}>{draft.cancelRequested?'Cancelación pendiente':draft.closeRequested?'Cierre pendiente de sincronización':`Cerrar jornada · ${rows.filter(p=>p.terminada).length} ${rows.filter(p=>p.terminada).length===1?'pila':'pilas'} al avance`}</button></div>
    </div>
   </>}
  </div>}
  {quality&&cfg&&tab==='topography'&&<SpecialtyTopographyBoard key={`topography:${partId}:${topoDay}`} initialDay={topoDay} sessions={sessions} elements={elements} disabled={!canTopo} busy={busy} refresh={refresh} save={(e,datos)=>call('topography',{partida_id:Number(partId),element_id:e.id,revision:e.revision_topografia,datos,request_id:crypto.randomUUID()})}/>}
  {!quality&&!settingsOnly&&cfg&&tab==='topography'&&<SpecialtyTopographyEntry key={`entry:${partId}`} scope={`web-topography:${user.empresa}:${user.auth_user_id||user.id}:${work.id}:${partId}`} elements={elements} sessions={sessions} partId={Number(partId)} allowed={canTopo} call={call} refresh={refresh}/>}
  {cfg&&tab==='history'&&<><svg viewBox="0 0 600 400" className="max-h-96 w-full border rounded-xl" aria-label="Esquema de pilas por coordenadas">{diagram.map(e=><g key={e.id}><circle cx={e.x} cy={e.y} r="3" fill={e.status==='day'?'#10b981':e.status==='done'?'#243a80':'#d1d5db'}/><title>Pila {e.numero} · {e.frente||'Sin frente'}</title></g>)}</svg><p className="text-xs">Verde: jornada actual · Azul: ejecutada · Gris: pendiente.</p>{sessions.map(s=><details key={s.id} className="rounded-lg border p-3"><summary>{s.fecha.split('-').reverse().join('-')} · {s.estado} · {s.datos.pilas.filter(p=>p.terminada).length} pilas</summary><p className="text-sm mt-2">{s.datos.pilas.map(p=>elements.find(e=>e.id===p.element_id)?.numero).join(', ')}</p><p>{s.datos.observaciones}</p></details>)}</>}
{quality&&cfg&&tab==='protocols'&&elements.length>0&&<div className={`${ui.card} grid gap-4 p-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]`}>
   <PilePlan className="max-h-[300px]" elements={elements} label="Plano de avance de la partida" tone={planTone} onPick={p=>{const day=sessions.find(x=>x.id===p.sesion_id)?.fecha;if(day){setTopoDay(day);setTab('topography');}}} legend={[['ok','Ejecutada y medida'],['warn','Ejecutada sin topografía'],['idle','Por ejecutar'],...(crewFilter?[['mute','Otra cuadrilla']]:[])]}/>
   <div className="space-y-3"><div><h4 className={ui.title}>Plano de la partida</h4><p className="mt-1 text-xs text-slate-500">Cada círculo es una pila en su coordenada. Toca una pila ejecutada para abrir la topografía de su jornada.</p></div>
    <dl className="grid grid-cols-3 gap-2 text-center">{[['Medidas',elements.filter(e=>planTone(e)==='ok').length,'text-emerald-700'],['Sin topografía',elements.filter(e=>planTone(e)==='warn').length,'text-amber-700'],['Por ejecutar',elements.filter(e=>planTone(e)==='idle').length,'text-slate-700']].map(([label,n,color])=><div key={label} className="rounded-xl border border-slate-200 p-2.5"><dd className={`text-xl font-black tabular-nums ${color}`}>{n}</dd><dt className="mt-0.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">{label}</dt></div>)}</dl>
    {allowSettings&&canSeeSettings&&<button type="button" className={ui.link} onClick={()=>{setSection('piles');setTab('settings');}}>Ver coordenadas y editar pilas</button>}</div>
  </div>}
{cfg&&(quality||tab==='protocols')&&<div hidden={quality&&!(tab==='protocols'||(tab==='settings'&&sec==='protocols'))}><SpecialtyProtocols key={cfg.partida_id} crews={crews} crewFilter={crewFilter} view={quality?tab:'all'} createSignal={createSignal} onOpenTopography={day=>{setTopoDay(day);setTab('topography');}} work={work} user={user} state={state} cfg={cfg} sessions={sessions} elements={elements} call={call} refresh={refresh} renderTopo={(e,opts={})=><SpecialtyPileTopography mode="controls" startOpen={opts.startOpen} focus={opts.focus} key={e.id+':'+e.revision_topografia+':'+(opts.focus||'')} element={e} disabled={!canTopo||busy} onSave={datos=>action(()=>call('topography',{partida_id:Number(partId),element_id:e.id,revision:e.revision_topografia,datos,request_id:crypto.randomUUID()}))}/>}/></div>}
 </section>;
}

function QuickPilePicker({number,setNumber,elements,items,full,add,sessionId}){
 const input=React.useRef(null),q=number.trim().toLowerCase();
 const available=elements.filter(e=>(!e.sesion_id||e.sesion_id===sessionId)&&!items.some(i=>i.element_id===e.id));
 const matches=available.filter(e=>String(e.numero).toLowerCase().startsWith(q));
 const exact=matches.filter(e=>String(e.numero).toLowerCase()===q);
 const choose=e=>{if(!full&&e){add(e);input.current?.focus();}};
 return <div className="space-y-2"><div className="flex flex-wrap items-end gap-2"><label className={`${ui.label} min-w-0 flex-1`}>Número de pila
 <input ref={input} className={ui.field} placeholder="Ej.: 111" value={number} disabled={full} onChange={e=>setNumber(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();if(exact.length===1)choose(exact[0]);}}}/></label>
 <button type="button" className={`${ui.primary} !py-3`} disabled={full||exact.length!==1} onClick={()=>choose(exact[0])}>Agregar pila</button></div>
 <span className="block text-xs text-slate-500" role="status">{full?'Cantidad del reporte completa.':!matches.length?'No hay pilas disponibles con ese número.':exact.length>1?'Número repetido: selecciona el frente.':'Escribe el número completo y pulsa Enter.'}</span>
 {(exact.length>1||!elements.some(e=>Number.isFinite(Number(e.este))&&Number.isFinite(Number(e.norte))))&&<select className={ui.field} disabled={full} aria-label="Agregar pila a conciliación" value="" onChange={e=>choose(matches.find(p=>String(p.id)===e.target.value))}><option value="">Seleccionar pila por frente y número</option>{matches.map(e=><option key={e.id} value={e.id}>Pila {e.numero} · {e.frente||'Sin frente'}</option>)}</select>}</div>;
}
function frontComparison(rows,piles){
 const balance=new Map();
 const add=(name,n)=>balance.set(name,(balance.get(name)||0)+n);
 for(const r of rows)add(r.frente?.trim()||'Frente Principal',Number(r.cantidad));
 for(const e of piles)add(e.frente??'Frente Principal',-1);
 return piles.some(e=>e.frente!=null)?[...balance].filter(([,n])=>n!==0):[];
}
function displayVolume(v){return v===''?'':Number(Number(v).toFixed(2));}
const pendingReports=(reports=[],sessions,partId)=>{const linked=new Set(sessions.flatMap(session=>(session.report_ids||[]).map(String)));return reports.filter(r=>String(r.partida_id)===String(partId)&&r.fecha&&!linked.has(String(r.id)));};
export const pendingReportDays=(reports,sessions,partId)=>[...new Set(pendingReports(reports,sessions,partId).map(r=>r.fecha))].sort().reverse();
function PendingReports({workId,reports=[],sessions,config,elements,call,refresh,crews=[],crewFilter=''}){
 const [number,setNumber]=useState('');
 const [date,setDate]=useState(''),[items,setItems]=useState([]),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const pending=pendingReports(reports,sessions,config.partida_id);
 // Con dos o más cuadrillas cada día se concilia por cuadrilla: la jornada histórica queda en la cuadrilla de sus reportes.
 const byCrew=crews.length>1,crewOf=r=>byCrew?String(r.cuadrilla_id??''):'',groupOf=r=>`${r.fecha}|${crewOf(r)}`;
 const days=[...new Set(pending.filter(r=>!byCrew||!crewFilter||crewOf(r)===crewFilter).map(groupOf))].sort().reverse();
 const day=pending.filter(r=>groupOf(r)===date),total=day.reduce((n,r)=>n+Number(r.cantidad),0);
 const [dayDate,dayCrew]=date.split('|'),groupLabel=g=>{const [f,c]=g.split('|');return byCrew?`${formatDay(f)} · ${c?crewName(crews,c)||'Cuadrilla '+c:'Sin cuadrilla'}`:formatDay(f);};
 const [details,setDetails]=useState(null),[notice,setNotice]=useState('');
 useEffect(()=>{
  let active=true;
  setDetails(null);setNotice('');
  if(date)workFronts(workId,'reports',{partida_id:config.partida_id})
   .then(rows=>{if(active)setDetails(rows)})
   .catch(()=>{if(active)setNotice('No se pudo consultar el frente para edición. Se validará al conciliar.')});
  return ()=>{active=false};
 },[workId,config.partida_id,date]);
 const rows=day.map(r=>details?.find(d=>String(d.id)===String(r.id))??r);
 const piles=items.map(i=>elements.find(e=>e.id===i.element_id)).filter(Boolean);
 const differences=items.length===total&&rows.every(r=>'frente' in r)?frontComparison(rows,piles):[];
 async function correct(r,target){
  if(!window.confirm('¿Cambiar el frente del reporte #'+r.id+' de «'+(r.frente||'Frente Principal')+'» a «'+target+'»? Se conservará la cantidad. La conciliación se realiza después.'))return;
  setBusy(true);setError('');setNotice('');
  try{
   await workFronts(workId,'correct_reports',{partida_id:config.partida_id,frente:target,reports:[{id:r.id,frente:r.frente}]});
   setDetails(prev=>prev.map(d=>d.id===r.id?{...d,frente:target}:d));
   setNotice('Frente del reporte #'+r.id+' actualizado. Revisa las pilas antes de conciliar.');
  }catch(e){setError(e.message)}finally{setBusy(false)}
 }
 const change=(id,k,v)=>setItems(items.map(x=>x.element_id===id?{...x,[k]:v,...(k==='paladas'?{volumen:v!==''&&Number(String(config.datos_fijos?.volumen_cuchara??'').replace(',','.'))>0?Number(v)*Number(String(config.datos_fijos.volumen_cuchara).replace(',','.')):''}:{})}:x));
 const full=items.length>=total;
 const add=e=>{setItems(prev=>prev.length>=total||prev.some(i=>i.element_id===e.id)?prev:[...prev,{element_id:e.id,terminada:true,paladas:'',volumen:'',longitud:''}]);setNumber('');};
 const toggle=e=>items.some(i=>i.element_id===e.id)?setItems(items.filter(i=>i.element_id!==e.id)):add(e);
 const open=d=>{setDate(d);setItems([]);setError('');setNumber('');};
 const close=()=>{if(!items.length||window.confirm('¿Cerrar sin conciliar? Se descartarán las pilas elegidas.')){setDate('');setItems([]);setError('');}};
 if(!pending.length)return <p className="text-sm text-slate-500">No hay avances por cantidad pendientes en esta partida.</p>;
 return <>
  <div className="overflow-x-auto"><table className="w-full min-w-[560px] border-collapse"><thead><tr>{['Fecha del avance','Reportes','Cantidad reportada','Acción'].map((h,i)=><th scope="col" key={h} className={`${ui.th} ${i===3?'!text-right':''}`}>{h}</th>)}</tr></thead><tbody>{days.map(d=>{const list=pending.filter(r=>groupOf(r)===d);return <tr key={d}>
   <td className={`${ui.td} whitespace-nowrap font-bold text-slate-900`}>{groupLabel(d)}</td><td className={ui.td}>{list.map(r=>'#'+r.id).join(' · ')}</td><td className={ui.td}>{list.reduce((n,r)=>n+Number(r.cantidad),0)} pilas</td>
   <td className={`${ui.td} text-right`}><button type="button" className={ui.primary} aria-label={`Conciliar avance del ${groupLabel(d)}`} onClick={()=>open(d)}>Conciliar</button></td></tr>;})}</tbody></table></div>
  {date&&day.length>0&&<SidePanel wide title={`Conciliar avance del ${groupLabel(date)}`} subtitle={rows.map(r=>`Reporte #${r.id} · ${r.cantidad} pilas · ${'frente' in r?r.frente||'Frente Principal':'Frente por verificar'}`).join('  |  ')} busy={busy} onClose={close}
   footer={<><button type="button" className={ui.button} disabled={busy} onClick={close}>Cancelar</button><div className="flex items-center gap-3"><span className="text-xs text-slate-500">Conciliar no modifica la cantidad registrada.</span><button type="button" className={ui.primary} disabled={busy||differences.length>0||!items.length||items.length!==total} onClick={async()=>{setBusy(true);setError('');try{await call('reconcile',{id:crypto.randomUUID(),fecha:dayDate,partida_id:config.partida_id,...(dayCrew?{cuadrilla_id:Number(dayCrew)}:{}),revision:0,report_ids:day.map(r=>r.id),datos:{pilas:items,observaciones:'Conciliación de avance por cantidad en Calidad.'},request_id:crypto.randomUUID()});setItems([]);setDate('');await refresh();}catch(e){setError(e.message);}finally{setBusy(false);}}}>Conciliar sin sumar avance</button></div></>}>
   <fieldset disabled={busy} className="space-y-4">
    <div className="flex items-center gap-3"><div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200"><div className="h-2 rounded-full bg-blue-900 transition-all" style={{width:`${total?Math.min(100,items.length/total*100):0}%`}}/></div><strong role="status" className="text-sm text-slate-900">{items.length} de {total} pilas identificadas</strong></div>
    {notice&&<Notice tone="info">{notice}</Notice>}
    <div><span className={ui.label}>Toca las pilas en el plano o escribe su número</span><div className="mt-2"><PilePlan elements={elements} pickedIds={items.map(i=>i.element_id)} onPick={toggle} label="Plano para elegir las pilas del avance"/></div></div>
    <QuickPilePicker number={number} setNumber={setNumber} elements={elements} items={items} full={full} add={add}/>
    {items.length>0&&<div className="space-y-2">{items.map(i=>{
     const pile=elements.find(e=>e.id===i.element_id);
     return <div key={i.element_id} className="grid min-w-0 grid-cols-3 items-end gap-2 rounded-xl border border-slate-200 bg-white p-3 md:grid-cols-[1.3fr_repeat(3,minmax(0,1fr))_auto] md:gap-3">
      <div className="col-span-2 min-w-0 self-center md:col-span-1"><strong className="block text-sm text-slate-900">Pila {pile?.numero}</strong><span className="block break-words text-xs text-slate-500">{pile?.frente??'Frente Principal'}</span></div>
      <button type="button" aria-label={'Quitar pila '+pile?.numero} className="justify-self-end rounded-lg px-2 py-2 text-sm font-bold text-slate-400 hover:bg-rose-50 hover:text-rose-700 md:order-last cursor-pointer" onClick={()=>setItems(items.filter(x=>x!==i))}>✕</button>
      {executionFields.filter(([k])=>['paladas','volumen','longitud'].includes(k)).map(([k,label])=><label className={ui.label} key={k}>{label}<input className={`${ui.field} read-only:bg-slate-50`} type="number" readOnly={k==='volumen'} min="0" step="any" value={k==='volumen'?displayVolume(i[k]):i[k]} onChange={e=>change(i.element_id,k,e.target.value)}/></label>)}
     </div>;})}</div>}
    {differences.length>0&&<div role="alert" className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
     <strong>El total coincide, pero los frentes no.</strong>
     {differences.map(([f,n])=><p key={f}>{f}: {n>0?'faltan':'sobran'} {Math.abs(n)} pilas respecto de lo reportado.</p>)}
     <p>Revisa las pilas seleccionadas. Corrige el reporte solo si su frente es incorrecto.</p>
     {rows.filter(r=>r.blocked===false&&differences.some(([f,n])=>f===(r.frente?.trim()||'Frente Principal')&&n>=Number(r.cantidad))).map(r=>
     differences.filter(([,n])=>-n>=Number(r.cantidad)&&n<0).map(([f])=><button type="button" key={r.id+':'+f} className={ui.button} onClick={()=>correct(r,f)}>Cambiar reporte #{r.id} a {f}</button>))}
    </div>}
    {error&&<Notice role="alert">{error}</Notice>}
   </fieldset>
  </SidePanel>}
 </>;
}
// Editing a conciliation keeps its reports and their quantities: only which piles it holds and their data change.
const numeric=v=>v!==''&&v!=null&&Number.isFinite(Number(String(v).replace(',','.')));
const round6=n=>Number(n.toFixed(6));
export function editedPile(row,key,value,config){
 const next={...row,[key]:value};
 if(key==='paladas'){const b=Number(row.volumen_cuchara)>0?Number(row.volumen_cuchara):bucket(config);next.volumen=numeric(value)&&b>0?round6(Number(value)*b):'';}
 // Historic loads keep the diameter implied by volume and length; it follows both.
 if('diametro_equivalente' in row&&numeric(next.volumen)&&Number(next.longitud)>0)next.diametro_equivalente=round6(Math.sqrt(4*Number(next.volumen)/(Math.PI*Number(next.longitud))));
 return next;
}
function ReconciliationEditor({workId,session,config,elements,crews=[],call,refresh,onClose}){
 const original=useMemo(()=>session.datos?.pilas||[],[session]);
 const [items,setItems]=useState(original),[number,setNumber]=useState(''),[search,setSearch]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[reports,setReports]=useState(null);
 const total=original.length;
 useEffect(()=>{let active=true;workFronts(workId,'reports',{partida_id:config.partida_id}).then(rows=>{if(active)setReports(rows.filter(r=>(session.report_ids||[]).some(id=>String(id)===String(r.id))));}).catch(()=>{});return()=>{active=false;};},[workId,config.partida_id,session]);
 const pileOf=i=>elements.find(e=>e.id===i.element_id);
 const before=new Map(original.map(p=>[p.element_id,p]));
 const same=i=>JSON.stringify(before.get(i.element_id))===JSON.stringify(i);
 const changed=items.filter(i=>!same(i)),removed=original.filter(p=>!items.some(i=>i.element_id===p.element_id));
 const dirty=changed.length>0||removed.length>0;
 const incomplete=items.filter(i=>!numeric(i.paladas)||Number(i.paladas)<0||!numeric(i.volumen)||!(Number(i.longitud)>0));
 const differences=items.length===total&&reports?.length===(session.report_ids||[]).length?frontComparison(reports,items.map(pileOf).filter(Boolean)):[];
 const change=(id,k,v)=>setItems(items.map(x=>x.element_id===id?editedPile(x,k,v,config):x));
 // A pile taken out and put back returns with its saved data.
 const add=e=>{setItems(prev=>prev.length>=total||prev.some(i=>i.element_id===e.id)?prev:[...prev,before.get(e.id)||{element_id:e.id,terminada:true,paladas:'',volumen:'',longitud:'',...(session.cuadrilla_id?{cuadrilla_id:session.cuadrilla_id}:{})}]);setNumber('');};
 const toggle=e=>items.some(i=>i.element_id===e.id)?setItems(items.filter(i=>i.element_id!==e.id)):add(e);
 const close=()=>{if(!dirty||window.confirm('¿Cerrar sin guardar? Se descartarán los cambios de esta conciliación.'))onClose();};
 const save=async()=>{setBusy(true);setError('');try{await call('edit_reconcile',{id:session.id,partida_id:session.partida_id,revision:session.revision,datos:{pilas:items},request_id:crypto.randomUUID()});await refresh();onClose();}catch(e){setError(e.message);}finally{setBusy(false);}};
 const hasEquipment=items.some(i=>'equipo' in i);
 const shown=items.filter(i=>matchesPile(pileOf(i),search));
 const crew=session.cuadrilla_id&&crews.length>1?crewName(crews,String(session.cuadrilla_id)):'';
 return <SidePanel wide title={`Editar conciliación del ${formatDay(session.fecha)}${crew?` · ${crew}`:''}`} subtitle={`${(session.report_ids||[]).map(id=>'Reporte #'+id).join(' · ')} · ${total} pilas`} busy={busy} onClose={close}
  footer={<><button type="button" className={ui.button} disabled={busy} onClick={close}>Cancelar</button><div className="flex items-center gap-3"><span className="text-xs text-slate-500" role="status">{!dirty?'Sin cambios.':`${changed.length} ${changed.length===1?'pila modificada':'pilas modificadas'}${removed.length?` · ${removed.length} ${removed.length===1?'quitada':'quitadas'}`:''}. El avance no cambia.`}</span><button type="button" className={ui.primary} disabled={busy||!dirty||items.length!==total||incomplete.length>0||differences.length>0} onClick={save}>Guardar cambios</button></div></>}>
  <fieldset disabled={busy} className="space-y-4">
   <Notice tone="info">Corrige los datos de cada pila o cambia cuáles pilas componen el día. La cantidad debe seguir siendo {total}, igual que sus reportes.</Notice>
   {items.length!==total&&<div className="flex items-center gap-3"><div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200"><div className="h-2 rounded-full bg-blue-900 transition-all" style={{width:`${total?Math.min(100,items.length/total*100):0}%`}}/></div><strong role="status" className="text-sm text-slate-900">{items.length} de {total} pilas identificadas</strong></div>}
   <details open={items.length!==total}><summary className="cursor-pointer text-sm font-bold text-slate-900">Cambiar las pilas del día</summary>
    <div className="mt-3 space-y-3"><p className="text-xs text-slate-500">Toca una pila elegida para quitarla y luego elige la que corresponde.</p>
     <PilePlan elements={elements} pickedIds={items.map(i=>i.element_id)} isTaken={e=>!!e.sesion_id&&e.sesion_id!==session.id} onPick={toggle} label="Plano para cambiar las pilas de la conciliación" legend={['De este día','Disponibles','De otro día']}/>
     <QuickPilePicker number={number} setNumber={setNumber} elements={elements} items={items} full={items.length>=total} add={add} sessionId={session.id}/></div>
   </details>
   {total>8&&<label className={ui.label}>Buscar pila por número o frente<input className={ui.field} type="search" placeholder="Ej.: 465" value={search} onChange={e=>setSearch(e.target.value)}/></label>}
   <div className="space-y-2">{shown.map(i=>{
    const pile=pileOf(i),isNew=!before.has(i.element_id),edited=!isNew&&!same(i);
    return <div key={i.element_id} className={`grid min-w-0 grid-cols-3 items-end gap-2 rounded-xl border bg-white p-3 md:gap-3 ${hasEquipment?'md:grid-cols-[1.2fr_repeat(3,minmax(0,1fr))_1.2fr_auto]':'md:grid-cols-[1.3fr_repeat(3,minmax(0,1fr))_auto]'} ${isNew||edited?'border-blue-300':'border-slate-200'}`}>
     <div className="col-span-2 min-w-0 self-center md:col-span-1"><strong className="block text-sm text-slate-900">Pila {pile?.numero}</strong><span className="block break-words text-xs text-slate-500">{pile?.frente??'Frente Principal'}{isNew?' · agregada':edited?' · modificada':''}</span></div>
     <button type="button" aria-label={'Quitar pila '+pile?.numero} title="Quitar del día" className="justify-self-end rounded-lg px-2 py-2 text-sm font-bold text-slate-400 hover:bg-rose-50 hover:text-rose-700 md:order-last cursor-pointer" onClick={()=>setItems(items.filter(x=>x!==i))}>✕</button>
     {executionFields.filter(([k])=>['paladas','volumen','longitud'].includes(k)).map(([k,label])=><label className={ui.label} key={k}>{label}<input aria-label={`${label} pila ${pile?.numero}`} className={`${ui.field} read-only:bg-slate-50`} type="number" readOnly={k==='volumen'} min="0" step="any" value={k==='volumen'?displayVolume(i[k]??''):i[k]??''} onChange={e=>change(i.element_id,k,e.target.value)}/></label>)}
     {hasEquipment&&<label className={`${ui.label} col-span-3 md:col-span-1`}>Equipo<input aria-label={`Equipo pila ${pile?.numero}`} className={ui.field} value={i.equipo??''} onChange={e=>change(i.element_id,'equipo',e.target.value)}/></label>}
    </div>;})}
    {!shown.length&&<p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-500">No hay pilas de este día con ese número o frente.</p>}</div>
   {incomplete.length>0&&<p className="text-xs text-amber-700" role="status">Completa paladas y longitud de {incomplete.length===1?'la pila':'las pilas'} {incomplete.map(i=>pileOf(i)?.numero).filter(Boolean).join(', ')}.</p>}
   {differences.length>0&&<div role="alert" className="space-y-1 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800"><strong>El total coincide, pero los frentes no.</strong>{differences.map(([f,n])=><p key={f}>{f}: {n>0?'faltan':'sobran'} {Math.abs(n)} pilas respecto de lo reportado.</p>)}</div>}
   {error&&<Notice role="alert">{error}</Notice>}
  </fieldset>
 </SidePanel>;
}
// Kept under its former name for the harnesses that mount the topography view on its own.
export const TopoInbox=SpecialtyTopographyBoard;
