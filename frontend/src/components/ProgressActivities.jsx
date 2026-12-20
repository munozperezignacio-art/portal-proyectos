import React,{useEffect,useId,useMemo,useRef,useState} from 'react';
import {Plus,Trash2,Save,MessageCircle,Copy} from 'lucide-react';
import {supabase} from '../supabaseClient';
import {activityMinutes,activityIssues,durationText,totalMinutes,mergeDayActivities,activitiesByReport,sameActivities,dailyProgressMessage,progressEntries} from '../utils/progressActivities';
import {productionDate,structureTotals} from '../utils/progressShare.mjs';
import {progressShareFiles,downloadProgressDiagrams} from '../utils/progressShareFiles';
const input='w-full min-w-0 rounded-xl border border-slate-300 bg-white p-2.5 text-sm text-slate-800 focus:border-blue-800 focus:ring-2 focus:ring-blue-100';
const norm=s=>String(s||'').trim().toLocaleLowerCase();
const loadReport=async id=>{const {data,error}=await supabase.rpc('report_progress_activities',{p_report:id});if(error)throw error;return {...data,reportId:id};};
// Hora en formato 24 horas, sin AM/PM: se escriben solo los números (1430 queda 14:30).
const typedTime=value=>{const d=String(value).replace(/\D/g,'').slice(0,4);return d.length>2?d.slice(0,2)+':'+d.slice(2):d;};
const finishedTime=value=>{const d=String(value).replace(/\D/g,'');const full=d.length===1?'0'+d+'00':d.length===2?d+'00':d.length===3?'0'+d:d;return full.length===4?full.slice(0,2)+':'+full.slice(2):'';};
function TimeField({label,value,disabled,onChange}){return <input aria-label={label} type="text" inputMode="numeric" autoComplete="off" placeholder="00:00" maxLength={5} value={value} disabled={disabled} className={input+' font-mono'} onChange={e=>onChange(typedTime(e.target.value))} onBlur={e=>{const done=finishedTime(e.target.value);if(done!==value)onChange(done);}}/>;}
// Muestra *negritas* como llegarán a WhatsApp.
function Preview({text}){return <div className="max-h-72 overflow-y-auto whitespace-pre-wrap rounded-xl bg-slate-50 p-3 text-sm text-slate-800">{text.split(/\*([^*\n]+)\*/).map((part,i)=>i%2?<strong key={i}>{part}</strong>:part)}</div>;}

// Registro de actividades por hora del día. Junta las actividades de todos los reportes de la fecha;
// cada una sigue guardada en su reporte y las nuevas van a `reportId` (o al primer reporte del día).
// En modo `draft` aún no existe el reporte: las filas nuevas se entregan con onDraft y se guardan junto con él.
export default function ProgressActivities({work,date,reportId=null,reports=[],parts=[],share=true,sender='',draft=false,onDraft,onDirty}){
 const [states,setStates]=useState([]),[rows,setRows]=useState([]),[busy,setBusy]=useState(true),[dirty,setDirty]=useState(false),[attempted,setAttempted]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');const list=useId();
 const [notes,setNotes]=useState(undefined),[files,setFiles]=useState([]),[fileWarning,setFileWarning]=useState(''),[structures,setStructures]=useState({});
 const idsKey=[...new Set([...reports.filter(r=>r.id!=null&&productionDate(r)===date).map(r=>Number(r.id)),...(reportId?[Number(reportId)]:[])])].sort((a,b)=>a-b).join(',');
 const dayIds=useMemo(()=>idsKey?idsKey.split(',').map(Number):[],[idsKey]);
 const target=reportId?Number(reportId):dayIds[0];
 const previousDates=useMemo(()=>[...new Set(reports.map(productionDate).filter(d=>d&&d<date))].sort().reverse().slice(0,7),[reports,date]);
 const diagramIds=JSON.stringify(progressEntries(parts,reports).filter(e=>e.part.id&&e.history.some(r=>productionDate(r)===date)).map(e=>e.part.id));
 const draftCallback=useRef(onDraft),dirtyCallback=useRef(onDirty);useEffect(()=>{draftCallback.current=onDraft;dirtyCallback.current=onDirty;});
 useEffect(()=>{let live=true;setFiles([]);setFileWarning('');setStructures({});if(!share)return;
  Promise.resolve(supabase.rpc('specialty_api',{p_work:work.id,p_action:'state',p_data:{}})).then(({data,error})=>{if(error)throw error;if(!live)return null;setStructures(structureTotals(data?.elements));return progressShareFiles(data||{},work,date,JSON.parse(diagramIds));}).then(f=>{if(live&&f)setFiles(f);}).catch(()=>{if(live)setFileWarning('No se pudo cargar el detalle de la especialidad. Puedes compartir el texto; el avance por estructura y el diagrama pueden faltar.');});
  return()=>{live=false;};},[work.id,date,diagramIds,share]);
 useEffect(()=>{let live=true;setBusy(true);setStates([]);setRows([]);setDirty(false);setAttempted(false);setError('');setNotice('');
  Promise.all(dayIds.map(loadReport)).then(loaded=>{if(!live)return;setStates(loaded);setRows(mergeDayActivities(loaded));}).catch(e=>{if(live)setError(e.message);}).finally(()=>{if(live)setBusy(false);});return()=>{live=false;};
 },[dayIds]);
 useEffect(()=>{dirtyCallback.current?.(dirty);},[dirty]);
 useEffect(()=>{if(draft)draftCallback.current?.(rows.filter(r=>r.report_id==null));},[rows,draft]);
 const meta=states[0];
 const partOptions=meta?.parts||parts.filter(p=>p.id&&!p.es_titulo&&!['TITULO','GRUPO'].includes(p.unidad)).map(p=>({id:p.id,partida:p.partida}));
 const loadFailed=dayIds.length>0&&!states.length;
 const canWrite=draft?!loadFailed:states.length>0&&states.every(s=>s.can_write);
 const canEdit=canWrite&&!busy;
 const issues=activityIssues(rows),hasIssues=issues.some(Boolean);
 const showIssue=i=>issues[i]&&(attempted||!issues[i].startsWith('Falta')&&!issues[i].startsWith('Completa'));
 function change(next){setRows(next);setDirty(true);setNotice('');}
 function update(i,values){change(rows.map((r,j)=>i===j?{...r,...values}:r));}
 function rename(i,value){const part=partOptions.find(p=>norm(p.partida)===norm(value));update(i,{actividad:value,partida_id:part?Number(part.id):null});}
 async function save(){
  setError('');setAttempted(true);
  if(hasIssues){setError('Corrige las actividades marcadas antes de guardar.');return false;}
  setBusy(true);
  try{
   const wanted=activitiesByReport(rows,dayIds,target),next=[...states];
   for(let k=0;k<next.length;k++){
    const state=next[k];if(sameActivities(wanted[state.reportId],state.entries))continue;
    const {data,error}=await supabase.rpc('report_progress_activities',{p_report:state.reportId,p_entries:wanted[state.reportId],p_revision:state.revision});if(error)throw error;
    next[k]={...data,reportId:state.reportId};
   }
   setStates(next);setRows(mergeDayActivities(next));setDirty(false);setAttempted(false);setNotice('Actividades y tiempos guardados.');return true;
  }catch(e){setError(e.message);return false;}finally{setBusy(false);}
 }
 async function repeatLast(){
  setError('');setBusy(true);
  try{
   for(const day of previousDates){
    const ids=[...new Set(reports.filter(r=>r.id!=null&&productionDate(r)===day).map(r=>Number(r.id)))];
    const found=mergeDayActivities(await Promise.all(ids.map(loadReport)));
    if(found.length){change(found.map(r=>({inicio:r.inicio,termino:r.termino,actividad:r.actividad,partida_id:r.partida_id})));setNotice('Se copiaron las actividades del '+day.split('-').reverse().join('-')+'. Ajusta las horas si cambiaron.');return;}
   }
   setNotice('No hay actividades de días anteriores para repetir.');
  }catch(e){setError(e.message);}finally{setBusy(false);}
 }
 const message=dailyProgressMessage(work.nombre,date,rows,reports,notes,parts,{sender,structures});
 const originalNotes=[...new Set(reports.filter(r=>productionDate(r)===date).map(r=>r.observaciones).filter(Boolean))].join('\n');
 const shareBlock=!rows.length?'Agrega al menos una actividad para compartir.':hasIssues?'Corrige las actividades marcadas para compartir.':'';
 async function shareMessage(){
  if(dirty&&!(await save()))return;
  try{if(files.length&&navigator.canShare?.({files}))await navigator.share({text:message,files});else window.open('https://wa.me/?text='+encodeURIComponent(message),'_blank','noopener,noreferrer');}
  catch(e){if(e.name==='NotAllowedError')setNotice('Actividades guardadas. Presiona Compartir por WhatsApp otra vez para enviarlas.');else if(e.name!=='AbortError')setError('No fue posible abrir el envío: '+e.message);}
 }
 const total=totalMinutes(rows);
 return <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
  <h4 className="font-bold text-blue-950">Actividades del día · {date.split('-').reverse().join('-')}</h4>
  <p className="text-xs text-slate-500">{draft?'Anota qué se hizo y a qué hora, en formato 24 horas. Se guardan junto con el reporte.':'Un solo registro para toda la jornada. Horas en formato 24 horas: escribe 1430 para 14:30.'}</p>
  {busy&&<p role="status">Cargando…</p>}
  <datalist id={list}>{partOptions.map(p=><option key={'p'+p.id} value={p.partida}/>)}{meta?.catalog.filter(c=>!partOptions.some(p=>norm(p.partida)===norm(c.nombre))).map(c=><option key={c.nombre} value={c.nombre}/>)}</datalist>
  {rows.map((r,i)=>{const locked=!canEdit||(draft&&r.report_id!=null),bad=showIssue(i);return <div key={i} className={`grid gap-2 rounded-xl border p-3 sm:grid-cols-[110px_110px_1fr_auto] ${bad?'border-red-300 bg-red-50':'border-slate-200 bg-slate-50'}`}>
   <label className="text-xs font-semibold">Inicio<TimeField label={`Inicio ${i+1}`} value={r.inicio} disabled={locked} onChange={v=>update(i,{inicio:v})}/></label>
   <label className="text-xs font-semibold">Término<TimeField label={`Término ${i+1}`} value={r.termino} disabled={locked} onChange={v=>update(i,{termino:v})}/></label>
   <div className="space-y-1"><label className="text-xs font-semibold">Actividad<input aria-label={`Actividad ${i+1}`} list={list} maxLength={300} placeholder="Escribe o elige. Ej.: Charla y HCR" className={input} disabled={locked} value={r.actividad} onChange={e=>rename(i,e.target.value)}/></label>
    {bad?<p role="alert" className="text-xs font-semibold text-red-800">{issues[i]}</p>:<p className="text-xs text-slate-500">{activityMinutes(r)>0?durationText(activityMinutes(r)):'Completa el horario'}{r.partida_id?' · Partida de la obra':''}</p>}</div>
   <button type="button" disabled={locked} aria-label={`Quitar actividad ${i+1}`} className="self-center rounded-lg p-2 text-red-700 hover:bg-red-50 disabled:opacity-40" onClick={()=>change(rows.filter((_,j)=>j!==i))}><Trash2 size={18}/></button>
  </div>;})}
  {!busy&&!rows.length&&<p className="text-sm text-slate-500">Sin actividades registradas para este día.</p>}
  {rows.length>0&&<p className="text-sm font-bold text-blue-950">Total registrado: {durationText(total)||'0 min'}</p>}
  <div className="flex flex-wrap gap-2">
   {canWrite&&<button type="button" disabled={busy} className="flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 font-bold text-blue-900" onClick={()=>change([...rows,{inicio:rows.at(-1)?.termino||'',termino:'',actividad:'',partida_id:null}])}><Plus size={16}/>Agregar actividad</button>}
   {canWrite&&!rows.length&&previousDates.length>0&&<button type="button" disabled={busy} className="flex items-center gap-2 rounded-xl border border-blue-200 px-4 py-2 font-bold text-blue-900" onClick={repeatLast}><Copy size={16}/>Repetir actividades del último día</button>}
   {canWrite&&!draft&&<button type="button" disabled={busy||!dirty} onClick={save} className={`flex items-center gap-2 rounded-xl px-4 py-2 font-bold disabled:opacity-50 ${share?'border border-blue-200 text-blue-900':'bg-blue-900 text-white'}`}><Save size={16}/>{share?'Solo guardar':'Guardar actividades'}</button>}
   {share&&<button type="button" disabled={busy||loadFailed||Boolean(shareBlock)} onClick={shareMessage} className="flex items-center gap-2 rounded-xl bg-emerald-800 px-4 py-2 font-bold text-white disabled:opacity-50"><MessageCircle size={16}/>{dirty&&canWrite?'Guardar y compartir por WhatsApp':'Compartir por WhatsApp'}</button>}
   {share&&files.length>0&&<button type="button" onClick={()=>downloadProgressDiagrams(files)} className="rounded-xl border border-blue-200 px-4 py-2 font-bold text-blue-900">Descargar diagramas</button>}
  </div>
  {share&&!busy&&shareBlock&&<p className="text-xs text-slate-600">{shareBlock}</p>}
  {dirty&&!draft&&<p className="text-xs text-amber-800">Hay cambios sin guardar.</p>}{notice&&<p role="status" className="text-sm text-emerald-800">{notice}</p>}{error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-red-800">{error}</p>}
  {share&&<><label className="block text-sm font-semibold">Observaciones para compartir<textarea className={input} value={notes??originalNotes} onChange={e=>setNotes(e.target.value)}/></label><p className="text-xs text-slate-500">Vista previa del mensaje. Si el navegador admite archivos, se comparten texto y diagramas juntos. En WhatsApp Web puedes adjuntar los diagramas descargados.</p>{fileWarning&&<p className="text-xs text-amber-800">{fileWarning}</p>}<Preview text={message}/></>}
 </section>;
}
