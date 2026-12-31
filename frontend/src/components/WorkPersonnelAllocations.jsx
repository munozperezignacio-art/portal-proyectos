import React, {useCallback,useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {supabase} from '../supabaseClient';
import {outsideChargePeriod} from '../utils/costControl';
import {CHILEAN_HOLIDAYS} from '../utils/chileanHolidays';
import CompensatedDays from './CompensatedDays';
const money=n=>'$'+Math.round(Number(n)||0).toLocaleString('es-CL');
const today=()=>new Date().toLocaleDateString('en-CA',{timeZone:'America/Santiago'});
const initialFrom=()=>{const d=new Date();d.setDate(d.getDate()-90);return d.toISOString().slice(0,10);};
const status=r=>r.fuera_periodo?'Fuera de período':Number(r.version_imputacion)>0?'Manual':r.obra_liquidaciones_partidas?.length?'Automática':'Pendiente';
const dayTitle=d=>{const t=new Date(`${d}T12:00:00Z`).toLocaleDateString('es-CL',{timeZone:'UTC',weekday:'long',day:'numeric',month:'long'});return t.charAt(0).toUpperCase()+t.slice(1);};
const count=(n,one,many)=>`${n} ${n===1?one:many}`;
const capital=text=>text.charAt(0).toUpperCase()+text.slice(1);
const sum=list=>list.reduce((s,r)=>s+(Number(r.monto_real)||0),0);
const addDays=(d,n)=>{const t=new Date(`${d}T12:00:00Z`);t.setUTCDate(t.getUTCDate()+n);return t.toISOString().slice(0,10);};
const weekend=d=>[0,6].includes(new Date(`${d}T12:00:00Z`).getUTCDay());
const holidays=new Set(CHILEAN_HOLIDAYS);
const shortDay=d=>new Date(`${d}T12:00:00Z`).toLocaleDateString('es-CL',{timeZone:'UTC',day:'numeric',month:'short'});
const hints=[[/sin cuadrilla asignada/i,'Asígnalo a una cuadrilla en Maquinaria, pestaña Asignaciones, y se repartirá solo.'],[/0 horas/i,'Su reporte de maquinaria dice que no trabajó. Elige otras partidas o usa No cargar a obra.'],[/sin reporte de maquinaria/i,'Es un equipo con reporte obligatorio y ese día no lo tiene. Al cargar el reporte se reparte solo.'],[/no reportó avance/i,'La cuadrilla del equipo no registró avance ese día. Elige las partidas donde trabajó.'],[/sin reporte de avance/i,'Ese día no se registró avance en la obra. Elige las partidas donde se trabajó.'],[/cuadrilla/i,'No integra la cuadrilla que reportó avance ese día.'],[/sin vínculo/i,'La partida del reporte no calza con una sola partida de la obra.'],[/aprobación/i,'Falta indicar en qué partidas trabajó.']];
// Color de cada motivo pendiente: el mismo en su tarjeta y en los días de la franja.
const tones=[[/falla/i,'bg-red-600'],[/mantenimiento/i,'bg-cyan-600'],[/sin cuadrilla asignada/i,'bg-purple-600'],[/0 horas/i,'bg-slate-600'],[/sin reporte de maquinaria/i,'bg-sky-500'],[/no reportó avance/i,'bg-amber-400'],[/sin reporte de avance/i,'bg-amber-400'],[/cuadrilla/i,'bg-fuchsia-500'],[/sin vínculo/i,'bg-orange-700']];
const spareTones=['bg-teal-700','bg-pink-300','bg-stone-500'];
const hint=name=>hints.find(([pattern])=>pattern.test(name))?.[1]||'';
const shares=r=>(r.obra_liquidaciones_partidas||[]).map(p=>({id:p.partida_id,name:p.partida,amount:Number(p.monto_imputado ?? Number(p.factor)*Number(r.monto_real))||0,pct:Number(p.factor ?? Number(p.monto_imputado)/Number(r.monto_real))*100||0,criterio:p.criterio}));
const statusLabel=r=>status(r)==='Pendiente'?(r.estado_imputacion_partidas||'Sin distribución a partidas').replace(/^Pendiente de aprobación:\s*/,'').replace(/^Pendiente de revisión:\s*/,''):status(r);

export default function WorkPersonnelAllocations({obra,user,parts,onSaved,machinery=false,suppliedRows,failures=[],maintenances=[],actionsHost=null}) {
 const company=obra.empresa||user.empresa;
 const [from,setFrom]=useState(initialFrom),[through,setThrough]=useState(today),[search,setSearch]=useState('');
 const [rows,setRows]=useState([]),[permissions,setPermissions]=useState({}),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [editing,setEditing]=useState(null),[selection,setSelection]=useState({}),[reason,setReason]=useState(''),[saving,setSaving]=useState(false);
 const [workers,setWorkers]=useState([]),[batch,setBatch]=useState([]),[compensated,setCompensated]=useState([]);
 const [period,setPeriod]=useState({}),[periodFrom,setPeriodFrom]=useState(''),[periodUntil,setPeriodUntil]=useState(''),[periodReason,setPeriodReason]=useState(''),[periodOpen,setPeriodOpen]=useState(false),[periodError,setPeriodError]=useState('');
 const periodDialog=useRef(null);
 useEffect(()=>{if(periodOpen&&!periodDialog.current?.open)periodDialog.current?.showModal();},[periodOpen]);
 const [action,setAction]=useState('distribute'),[partial,setPartial]=useState(false),[focusRequest,setFocusRequest]=useState(0);
 const [cause,setCause]=useState(null),[partSearch,setPartSearch]=useState(''),[tab,setTab]=useState('pendientes'),[origin,setOrigin]=useState('Todos'),[detail,setDetail]=useState(null),[group,setGroup]=useState('persona'),[open,setOpen]=useState([]);
 const editorRef=useRef(null);
 useEffect(()=>{if(!focusRequest)return;const frame=requestAnimationFrame(()=>{editorRef.current?.focus({preventScroll:true});});return()=>cancelAnimationFrame(frame);},[focusRequest]);
 const request=useRef(0),inFlight=useRef(false);
 const closePanel=useCallback(()=>{if(inFlight.current)return;setEditing(null);setBatch([]);setDetail(null);setError('');},[]);
 const panelOpen=!!editing||detail!=null;
 useEffect(()=>{if(!panelOpen)return;const onKey=e=>{if(e.key==='Escape')closePanel();};window.addEventListener('keydown',onKey);return()=>window.removeEventListener('keydown',onKey);},[panelOpen,closePanel]);
 const load=useCallback(async()=>{
  const serial=++request.current;setBusy(true);setError('');
  try{
   if(!from||!through||from>through)throw new Error('Revisa el rango de fechas.');
   const rights=await supabase.rpc('permisos_imputaciones_personal_obra',{p_empresa:company,p_obra:obra.id});
   if(rights.error)throw rights.error;
   if(!rights.data?.ver)throw new Error('No tienes acceso a las imputaciones de esta obra.');
   const limits=await supabase.from('obra_periodo_cargos').select('*').eq('empresa',company).eq('obra_id',obra.id).maybeSingle();
   if(limits.error)throw limits.error;
   const all=[];
   if(machinery)all.push(...(suppliedRows||[]).filter(r=>r.fecha>=from&&r.fecha<=through&&r.fecha<=today()).map(r=>({...r,id:`${r.equipo_id}:${r.fecha}`,trabajador:`${r.equipo_tipo||''} ${r.equipo_patente||r.equipo_id}`,monto_real:r.monto,fuente:r.origen_costo,estado_imputacion_partidas:r.version_imputacion?'Aprobada manualmente':r.reparto_automatico?'Repartido según los avances de su cuadrilla':r.motivo_pendiente?`Pendiente de aprobación: ${r.motivo_pendiente}`:'Pendiente de aprobación'})));
   else for(let offset=0;;offset+=1000){
    const result=await supabase.from('rrhh_costos_personal_vigentes').select('*').eq('empresa',company).eq('obra_id',obra.id).gte('fecha',from).lte('fecha',through).order('fecha',{ascending:false}).order('id').range(offset,offset+999);
    if(result.error)throw result.error;all.push(...result.data);if(result.data.length<1000)break;
   }
   // Días compensados de la obra: solo afectan al personal. Si no se pueden leer, la franja sigue sin ellos.
   const comp=machinery?{data:[]}:await supabase.from('obra_dias_compensados').select('*').eq('empresa',company).eq('obra_id',obra.id).order('fecha',{ascending:false});
   if(serial===request.current){setCompensated(comp.data||[]);setRows(all.map(r=>({...r,fuera_periodo:outsideChargePeriod(r.fecha,limits.data)})));setPermissions(rights.data);setPeriod(limits.data||{});setPeriodFrom(limits.data?.desde||'');setPeriodUntil(limits.data?.hasta||'');}
  }catch(e){if(serial===request.current){setRows([]);setPermissions({});setError(e.message);}}
  finally{if(serial===request.current)setBusy(false);}
 },[company,obra.id,from,through,machinery,suppliedRows]);
 useEffect(()=>{setEditing(null);setDetail(null);setWorkers([]);setBatch([]);load();return()=>{request.current++;};},[load]);
 const available=parts.filter(p=>!p.es_titulo && p.id);
 const filtered=rows.filter(r=>String(r.trabajador||'').toLocaleLowerCase().includes(search.toLocaleLowerCase()));
 // Cargo completo del día de un equipo: si ya se cargó solo una parte, monto_base guarda la tarifa del día.
 const fullOf=r=>machinery&&Number(r.monto_base)>0?Number(r.monto_base):Number(r.monto_real)||0;
 const begin=r=>{setPartSearch('');setAction('distribute');setFocusRequest(n=>n+1);setBatch([]);setEditing(r);setReason('');setError('');setNotice('');let assigned=0;const list=r.obra_liquidaciones_partidas||[],scale=fullOf(r)>0&&Number(r.monto_real)<fullOf(r)?Number(r.monto_real)/fullOf(r):1;setPartial(scale<1);setSelection(Object.fromEntries(list.map((p,i)=>{const share=Number(p.factor ?? Number(p.monto_imputado)/Number(r.monto_real));const value=scale<1?Math.round(share*scale*10000)/100:i===list.length-1?100-assigned:Math.round(share*10000)/100;assigned+=value;return[p.partida_id,value.toFixed(2)];})));};
 const total=Object.values(selection).reduce((s,v)=>s+(Number(v)||0),0);
 const weight=(values=selection)=>{
  const selected=available.filter(p=>Object.hasOwn(values,p.id));
  const weights=selected.map(p=>Number(p.cantidad ?? p.cantidad_presupuestada)*Number(p.pu ?? p.costo_por_dia));
  if(!selected.length||weights.some(w=>!(w>0))){setError('Selecciona partidas con presupuesto total mayor a cero.');return;}
  const sum=weights.reduce((a,b)=>a+b,0);let assigned=0;
  setSelection(Object.fromEntries(selected.map((p,i)=>{const value=i===selected.length-1?100-assigned:Math.round(weights[i]/sum*10000)/100;assigned+=value;return[p.id,value.toFixed(2)];})));setError('');
 };
 const beginBatch=list=>{
  if(!list.length)return;
  begin(list[0]);setBatch(list);setPartial(false);
  const ids=new Set(list.flatMap(r=>(r.obra_liquidaciones_partidas||[]).map(p=>String(p.partida_id))));
  if(ids.size)weight(Object.fromEntries([...ids].map(id=>[id,''])));
  else setSelection({});
 };
 const savePeriod=async()=>{
  if(inFlight.current)return;
  if(periodFrom&&periodUntil&&periodFrom>periodUntil){setPeriodError('El cierre no puede ser anterior al inicio.');return;}
  if(periodReason.trim().length<5){setPeriodError('Indica el motivo del cambio de período.');return;}
  inFlight.current=true;setSaving(true);setPeriodError('');
  try{
   const result=await supabase.rpc('guardar_periodo_cargos_obra',{p_empresa:company,p_obra:obra.id,p_desde:periodFrom||null,p_hasta:periodUntil||null,p_version:period.version||0,p_motivo:periodReason.trim()});
   if(result.error)throw result.error;
   setPeriodReason('');setPeriodOpen(false);setEditing(null);setWorkers([]);await load();await onSaved?.();setNotice('Período de cargos actualizado para personal y maquinaria. El historial se conserva.');
  }catch(e){setPeriodError(e.message);}finally{setSaving(false);inFlight.current=false;}
 };
 const save=async()=>{
  if(inFlight.current||!editing)return;
  // Distribuir exige tarifa válida; sacar el cargo de la obra no, porque deja de sumar al costo.
  const noRate=r=>r.monto_real==null||String(r.monto_real).trim()===''||!Number.isFinite(Number(r.monto_real))||Number(r.monto_real)<0;
  if(machinery&&action!=='exclude'&&(batch.length?batch:[editing]).some(noRate)){setError('Falta la tarifa de algún equipo. Cárgala (puede ser $0) para repartirlo a partidas, o usa No cargar a obra.');return;}
  const part=machinery&&partial&&action!=='exclude';
  if(action!=='exclude'&&(!Object.keys(selection).length||Object.values(selection).some(v=>!(Number(v)>0))||(part?total>100.000001:Math.abs(total-100)>0.000001))){setError(part?'Los porcentajes deben ser positivos y sumar 100% o menos.':'Los porcentajes deben ser positivos y sumar 100%.');return;}
  // La tarifa en UF queda fijada por la base al valor del día, así que no admite un monto parcial.
  if(part&&total<99.999999&&(batch.length?batch:[editing]).some(r=>r.tarifa_uf)){setError('Los equipos con tarifa en UF no admiten cargo parcial por ahora. Cárgalos al 100% o usa No cargar a obra.');return;}
  if(reason.trim().length<5){setError('Indica un motivo de al menos 5 caracteres.');return;}
  inFlight.current=true;setSaving(true);setError('');
  try{
   const targets=batch.length?batch:[editing];let confirmed=0;
   for(const row of targets){
    // Cargo parcial: primero se fija cuánto del día se carga a la obra y luego ese monto se reparte completo entre las partidas.
    let amount=Number(row.monto_real),shares=Object.entries(selection).map(([id,porcentaje])=>({partida_id:Number(id),porcentaje:Number(porcentaje)}));
    if(machinery&&action!=='exclude'&&!row.tarifa_uf){
     const charged=Math.round(fullOf(row)*Math.min(total,100))/100;
     if(Math.abs(charged-amount)>0.004){
      const fixed=await supabase.from('maquinaria_decisiones_costo').upsert({empresa:company,equipo_id:Number(row.equipo_id),obra_id:obra.id,fecha:row.fecha,tipo:'confirmar',periodo_id:row.periodo_id||null,motivo:reason.trim(),monto:charged},{onConflict:'empresa,equipo_id,fecha'});
      if(fixed.error)throw new Error(/row-level security/i.test(fixed.error.message)?'No tienes permiso para cambiar el monto que se carga a la obra.':fixed.error.message);
      amount=charged;
     }
     if(part&&total<99.999999){let given=0;shares=shares.map((x,i)=>{const porcentaje=i===shares.length-1?Math.round((100-given)*100)/100:Math.round(x.porcentaje/total*10000)/100;given+=porcentaje;return {...x,porcentaje};});}
    }
    const result=await supabase.rpc(action==='exclude'?'excluir_cargo_maquinaria_obra':machinery?'guardar_imputacion_maquinaria_partidas':'guardar_imputacion_personal_partidas',{p_empresa:company,p_obra:obra.id,p_cargo:row.id,p_version:Number(row.version_imputacion)||0,p_monto:action==='exclude'&&noRate(row)?null:amount,...(action==='exclude'?{}:{p_distribucion:shares}),p_motivo:reason.trim()});
    if(result.error){if(targets.length>1){setEditing(null);setBatch([]);setWorkers([]);await load();await onSaved?.();throw new Error(`${confirmed} de ${targets.length} guardados. Se detuvo el lote: ${result.error.message}. Actualiza y revisa antes de continuar.`);}throw result.error;}
    confirmed++;
   }
   setEditing(null);setBatch([]);setWorkers([]);await load();await onSaved?.();setNotice(action==='exclude'?'Cargos excluidos del costo de la obra. Se conserva el respaldo y puedes reactivarlos en Control de costos.':part&&total<99.999999?`Distribución guardada. Se carga a la obra el ${Number(total.toFixed(2)).toLocaleString('es-CL')}% del cargo y el resto queda sin cargo.`:'Distribución guardada. Se conserva el costo total y queda registro del cambio.');
  }catch(e){setError(e.message||'No se pudo confirmar el guardado. Actualiza antes de volver a intentarlo.');}
  finally{inFlight.current=false;setSaving(false);}
 };
 const one=machinery?'equipo':'trabajador',many=machinery?'equipos':'trabajadores';
 const byKind=kind=>filtered.filter(r=>status(r)===kind);
 const pendingRows=byKind('Pendiente'),autoRows=byKind('Automática'),manualRows=byKind('Manual'),outsideRows=byKind('Fuera de período');
 const causes=[...new Set(pendingRows.map(statusLabel))].map(name=>({name,rows:pendingRows.filter(r=>statusLabel(r)===name)})).sort((a,b)=>sum(b.rows)-sum(a.rows));
 const activeCause=causes.some(c=>c.name===cause)?cause:null;
 // Fallas del equipo por día (horas fuera de servicio), para marcarlas en rojo.
 const failureHours=new Map();
 const failureList=new Map();
 if(machinery)failures.forEach(f=>{const key=`${f.equipo_id}:${String(f.fecha||f.fecha_inicio||'').slice(0,10)}`;failureHours.set(key,(failureHours.get(key)||0)+(Number(f.horas_fuera_servicio??f.horas_parada)||0));failureList.set(key,[...(failureList.get(key)||[]),f]);});
 const partialText=r=>machinery&&Number(r.monto_base)>0&&Number(r.monto_real)<Number(r.monto_base)-0.004?`Cargado ${Math.round(Number(r.monto_real)/Number(r.monto_base)*100)}% · ${money(Number(r.monto_base)-Number(r.monto_real))} sin cargo`:'';
 const failed=r=>machinery&&failureHours.has(`${r.equipo_id}:${r.fecha}`);
 const serviceList=new Map();
 if(machinery)maintenances.forEach(m=>{const key=`${m.equipo_id}:${String(m.fecha||'').slice(0,10)}`;serviceList.set(key,[...(serviceList.get(key)||[]),m]);});
 // Mantenimiento del día: tipo y lo que se hizo, en una línea.
 const serviceText=r=>{const list=machinery?serviceList.get(`${r.equipo_id}:${r.fecha}`)||[]:[];if(!list.length)return '';
  const what=list.map(m=>{const d=String(m.descripcion||'').replace(/\s+/g,' ').trim();return [m.tipo,d.length>140?`${d.slice(0,140)}…`:d].filter(Boolean).join(': ');}).filter(Boolean).join(' / ');
  return `Mantenimiento${what?` · ${what}`:' registrado, sin detalle'}`;};
 const hoursText=h=>`${Number(h.toFixed(1)).toLocaleString('es-CL')} h fuera de servicio`;
 // Detalle de la falla del día: qué se registró y cuánto estuvo detenido. Si no hay horas, dice por qué.
 const failureText=r=>{const k=`${r.equipo_id}:${r.fecha}`,h=failureHours.get(k),list=failureList.get(k)||[];
  const what=[...new Set(list.map(f=>String(f.descripcion||f.motivo||'').trim()).filter(Boolean))].join(' / ');
  return `${what?`Falla: ${what}`:'Presentó falla'} · ${h>0?hoursText(h):list.length&&list.every(f=>f.detuvo_equipo===false)?'no detuvo el equipo':'horas fuera de servicio no registradas'}`;};
 const unknownCauses=causes.map(c=>c.name).filter(name=>!tones.some(([pattern])=>pattern.test(name))).sort();
 const tone=name=>tones.find(([pattern])=>pattern.test(name))?.[1]||spareTones[unknownCauses.indexOf(name)%spareTones.length]||'bg-amber-400';
 const distributed=[...autoRows,...manualRows];
 const shownPending=activeCause?pendingRows.filter(r=>statusLabel(r)===activeCause):pendingRows;
 const shownDistributed=origin==='Automática'?autoRows:origin==='Manual'?manualRows:distributed;
 const tabRows=tab==='pendientes'?shownPending:tab==='repartidos'?shownDistributed:[];
 const chosenRows=tabRows.filter(r=>workers.includes(r.id));
 const batchDays=new Set(batch.map(r=>r.fecha)).size;
 const shownParts=available.filter(p=>Object.hasOwn(selection,p.id)||String(p.partida||'').toLocaleLowerCase().includes(partSearch.toLocaleLowerCase()));
 const inRange=sum(pendingRows)+sum(distributed),progress=inRange>0?Math.round(sum(distributed)/inRange*100):100;
 const byPart=Object.values(distributed.reduce((map,r)=>{shares(r).forEach(s=>{const item=map[s.id]??={name:s.name,amount:0,charges:0};item.amount+=s.amount;item.charges++;});return map;},{})).sort((a,b)=>b.amount-a.amount);
 const maxPart=Math.max(sum(pendingRows),...byPart.map(p=>p.amount),1);
 const detailRow=editing?null:rows.find(r=>r.id===detail);
 const base=editing?(batch.length?batch:[editing]).reduce((n,r)=>n+fullOf(r),0):0;
 const canApprove=!!permissions.aprobar,canEdit=!!permissions.editar;
 const tabs=[['pendientes','Por repartir',pendingRows.length],['repartidos','Repartido',distributed.length],['partidas','Por partida',null],...(outsideRows.length?[['historial','Fuera de período',outsideRows.length]]:[])];
 const activeTab=tabs.some(t=>t[0]===tab)?tab:'pendientes';
 const alertNode=error&&<p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{error}</p>;
 const badge={Pendiente:'bg-amber-100 text-amber-900',Automática:'bg-emerald-100 text-emerald-900',Manual:'bg-indigo-100 text-indigo-900','Fuera de período':'bg-slate-200 text-slate-700'};
 const offDays=new Set(compensated.map(d=>String(d.fecha).slice(0,10)));
 const badgeText={Pendiente:'Por repartir',Automática:'Automático',Manual:'Editado a mano','Fuera de período':'Fuera de período'};
 const renderDays=(list,kind,allowed)=>[...new Set(list.map(r=>r.fecha))].sort().reverse().map(day=>{
  const daily=list.filter(r=>r.fecha===day),chosen=daily.filter(r=>workers.includes(r.id));
  return <div key={day} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
   <div className="flex items-center gap-3 border-b border-slate-200 bg-slate-50 px-3 py-2">
    {allowed&&<input type="checkbox" className="h-4 w-4" aria-label={`Seleccionar todos ${kind} ${day}`} disabled={saving} checked={chosen.length===daily.length} onChange={e=>setWorkers(old=>e.target.checked?[...new Set([...old,...daily.map(r=>r.id)])]:old.filter(id=>!daily.some(r=>r.id===id)))}/>}
    <h5 className="min-w-0 flex-1 text-sm font-bold text-slate-900">{dayTitle(day)} <span className="font-normal text-slate-500">· {count(daily.length,one,many)}</span></h5>
    <b className="text-sm tabular-nums">{money(sum(daily))}</b>
   </div>
   <ul className="divide-y divide-slate-100">{daily.map(r=>{const parts=shares(r);return <li key={r.id} className={`flex items-center gap-3 px-3 py-2 ${workers.includes(r.id)?'bg-indigo-50':''}`}>
    {allowed&&<input type="checkbox" className="h-4 w-4 shrink-0" aria-label={`Seleccionar ${r.trabajador} ${r.fecha}`} disabled={saving} checked={workers.includes(r.id)} onChange={e=>setWorkers(old=>e.target.checked?[...old,r.id]:old.filter(id=>id!==r.id))}/>}
    <button type="button" aria-label={`Ver detalle ${r.trabajador} ${r.fecha}`} onClick={()=>setDetail(r.id)} className="min-w-0 flex-1 text-left">
     <span className="block break-words text-sm font-semibold text-slate-900">{r.trabajador}</span>
     <span className="block break-words text-xs text-slate-500">{kind==='Pendiente'?capital(statusLabel(r)):parts.length?parts.map(p=>`${p.name} ${Math.round(p.pct)}%`).join(' · '):badgeText[status(r)]}</span>
     {failed(r)&&<span data-failure={r.id} className="block break-words text-xs font-bold text-red-700">{failureText(r)}</span>}
     {serviceText(r)&&<span data-service={r.id} className="block break-words text-xs font-bold text-cyan-800">{serviceText(r)}</span>}{partialText(r)&&<span data-partial={r.id} className="block break-words text-xs font-bold text-amber-800">{partialText(r)}</span>}
    </button>
    {kind==='Repartido'&&status(r)==='Manual'&&<span className={`hidden shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold sm:inline ${badge.Manual}`}>Editado a mano</span>}
    <span className="shrink-0 text-sm font-bold tabular-nums">{r.monto_real==null?'Sin tarifa':money(r.monto_real)}</span>
    {allowed&&kind==='Pendiente'&&<button type="button" aria-label={`Repartir ${r.trabajador} ${r.fecha}`} disabled={saving} onClick={()=>begin(r)} className="shrink-0 rounded-lg bg-indigo-900 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-40">Repartir</button>}
   </li>;})}</ul>
  </div>;
 });
 const renderPeople=(list,kind,allowed)=>{
  if(!list.length)return null;
  const dates=list.map(r=>r.fecha).sort(),last=dates.at(-1);
  let first=dates[0]<addDays(last,-30)?addDays(last,-30):dates[0];if(first>addDays(last,-13))first=addDays(last,-13);
  const strip=[];for(let d=first;d<=last;d=addDays(d,1))strip.push(d);
  const people=[...new Set(list.map(r=>r.trabajador))].map(name=>({name,rows:list.filter(r=>r.trabajador===name).sort((a,b)=>b.fecha.localeCompare(a.fecha))})).sort((a,b)=>sum(b.rows)-sum(a.rows));
  const cell={Pendiente:'bg-amber-400',Automática:'bg-emerald-300',Manual:'bg-indigo-300','Fuera de período':'bg-slate-300'};
  return <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
   <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
    <span>{count(people.length,one,many)} · mayor monto primero · franja del {shortDay(first)} al {shortDay(last)}</span>
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1" aria-hidden="true">{kind==='Pendiente'&&<span className="flex items-center gap-1"><span className="flex gap-0.5">{[...new Set(causes.map(c=>tone(c.name)))].map(color=><span key={color} className={`h-2.5 w-2.5 rounded-sm ${color}`}/>)}</span>Por repartir, con el color de su motivo</span>}{[...(kind==='Pendiente'?[]:[['bg-amber-400','Por repartir']]),['bg-emerald-300','Repartido'],['bg-indigo-300','Editado a mano'],['bg-slate-200','Fin de semana'],['bg-sky-200','Feriado'],...(offDays.size?[['bg-rose-200','Día compensado']]:[]),...(machinery&&failureHours.size?[['bg-white ring-2 ring-red-600','Falla del equipo']]:[])].map(([color,label])=><span key={label} className="flex items-center gap-1"><span className={`h-2.5 w-2.5 rounded-sm ${color}`}/>{label}</span>)}</span>
   </div>
   <ul className="divide-y divide-slate-100">{people.map(p=>{
    const mine=filtered.filter(r=>r.trabajador===p.name),state=Object.fromEntries(mine.map(r=>[r.fecha,status(r)])),why=Object.fromEntries(mine.filter(r=>status(r)==='Pendiente').map(r=>[r.fecha,statusLabel(r)])),broke=Object.fromEntries(mine.filter(failed).map(r=>[r.fecha,failureText(r)])),brokeDays=p.rows.filter(failed).length,brokeHours=p.rows.filter(failed).reduce((n,r)=>n+(failureHours.get(`${r.equipo_id}:${r.fecha}`)||0),0);
    const chosen=p.rows.filter(r=>workers.includes(r.id)),opened=open.includes(p.name);
    const reasons=[...new Set(p.rows.map(statusLabel))],totals={};
    p.rows.forEach(r=>shares(r).forEach(s=>{totals[s.name]=(totals[s.name]||0)+s.amount;}));
    const top=Object.entries(totals).sort((a,b)=>b[1]-a[1]);
    const note=kind==='Pendiente'?(reasons.length===1?capital(reasons[0]):`${reasons.length} causas`):top.length?top.slice(0,2).map(([name,value])=>`${name} ${Math.round(value/(sum(p.rows)||1)*100)}%`).join(' · ')+(top.length>2?` · +${top.length-2}`:''):badgeText[kind]||kind;
    return <li key={p.name} className={chosen.length?'bg-indigo-50':''}>
     <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-3">
      {allowed&&<input type="checkbox" className="h-4 w-4 shrink-0" aria-label={`Seleccionar todos ${kind} ${p.name}`} disabled={saving} checked={chosen.length===p.rows.length} onChange={e=>setWorkers(old=>e.target.checked?[...new Set([...old,...p.rows.map(r=>r.id)])]:old.filter(id=>!p.rows.some(r=>r.id===id)))}/>}
      <div className="min-w-0 flex-1 lg:w-48 lg:flex-none"><p className="break-words text-sm font-semibold text-slate-900">{p.name}</p><p className="break-words text-xs text-slate-500">{count(p.rows.length,'día','días')} · {note}</p>{brokeDays>0&&<p className="text-xs font-bold text-red-700">{brokeDays===1?failureText(p.rows.find(failed))+` · ${shortDay(p.rows.find(failed).fecha)}`:`Presentó falla en ${brokeDays} días${brokeHours>0?` · ${hoursText(brokeHours)}`:''}`}</p>}</div>
      <div className="order-last flex w-full gap-0.5 lg:order-none lg:w-auto lg:flex-1" aria-hidden="true">{strip.map(d=><span key={d} data-day={d} data-cause={why[d]||undefined} data-failure-day={broke[d]?d:undefined} title={`${dayTitle(d)}${offDays.has(d)?' · Día compensado':holidays.has(d)?' · Feriado':''}${state[d]&&!(broke[d]&&/falla/i.test(why[d]||''))?` · ${why[d]?capital(why[d]):badgeText[state[d]]}`:''}${broke[d]?` · ${broke[d]}`:''}`} className={`h-5 min-w-0 flex-1 rounded-sm lg:max-w-[14px] ${broke[d]?'ring-2 ring-inset ring-red-600 ':''}${why[d]?tone(why[d]):cell[state[d]]||(offDays.has(d)?'bg-rose-200':holidays.has(d)?'bg-sky-200':weekend(d)?'bg-slate-200':'border border-slate-200 bg-white')}`}/>)}</div>
      <span className="w-24 shrink-0 text-right text-sm font-bold tabular-nums">{money(sum(p.rows))}</span>
      <div className="order-last flex w-full gap-2 lg:order-none lg:w-auto">
       <button type="button" aria-label={`Ver días ${p.name}`} aria-expanded={opened} onClick={()=>setOpen(old=>opened?old.filter(name=>name!==p.name):[...old,p.name])} className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 lg:flex-none">{opened?'Ocultar días':'Ver días'}</button>
       {allowed&&kind==='Pendiente'&&<button type="button" aria-label={`Repartir ${count(p.rows.length,'cargo','cargos')} de ${p.name}`} disabled={saving} onClick={()=>p.rows.length>1?beginBatch(p.rows):begin(p.rows[0])} className="flex-1 rounded-lg bg-indigo-900 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-40 lg:flex-none">Repartir</button>}
      </div>
     </div>
     {opened&&<ul className="divide-y divide-slate-100 border-t border-slate-100 bg-slate-50 pl-6">{p.rows.map(r=>{const parts=shares(r);return <li key={r.id} className="flex items-center gap-3 px-3 py-2">
      {allowed&&<input type="checkbox" className="h-4 w-4 shrink-0" aria-label={`Seleccionar ${r.trabajador} ${r.fecha}`} disabled={saving} checked={workers.includes(r.id)} onChange={e=>setWorkers(old=>e.target.checked?[...old,r.id]:old.filter(id=>id!==r.id))}/>}
      <button type="button" aria-label={`Ver detalle ${r.trabajador} ${r.fecha}`} onClick={()=>setDetail(r.id)} className="min-w-0 flex-1 text-left"><span className="block text-sm font-semibold text-slate-900">{dayTitle(r.fecha)}</span><span className="block break-words text-xs text-slate-500">{status(r)==='Pendiente'?capital(statusLabel(r)):parts.length?parts.map(s=>`${s.name} ${Math.round(s.pct)}%`).join(' · '):badgeText[status(r)]}</span>{failed(r)&&<span data-failure={r.id} className="block break-words text-xs font-bold text-red-700">{failureText(r)}</span>}{serviceText(r)&&<span data-service={r.id} className="block break-words text-xs font-bold text-cyan-800">{serviceText(r)}</span>}{partialText(r)&&<span data-partial={r.id} className="block break-words text-xs font-bold text-amber-800">{partialText(r)}</span>}</button>
      <span className="shrink-0 text-sm font-bold tabular-nums">{r.monto_real==null?'Sin tarifa':money(r.monto_real)}</span>
      {allowed&&kind==='Pendiente'&&<button type="button" aria-label={`Repartir ${r.trabajador} ${r.fecha}`} disabled={saving} onClick={()=>begin(r)} className="shrink-0 rounded-lg border border-indigo-300 bg-white px-3 py-1.5 text-xs font-bold text-indigo-900 disabled:opacity-40">Repartir</button>}
     </li>;})}</ul>}
    </li>;
   })}</ul>
  </div>;
 };
 const renderList=(list,kind,allowed)=>group==='dia'?renderDays(list,kind,allowed):renderPeople(list,kind,allowed);
 const selectionBar=chosenRows.length>0&&<div className="sticky bottom-3 z-10 flex flex-wrap items-center gap-2 rounded-2xl bg-slate-900 px-4 py-3 text-sm text-white shadow-xl">
  <span className="w-full font-bold sm:w-auto sm:min-w-0 sm:flex-1">{count(chosenRows.length,'cargo seleccionado','cargos seleccionados')} · {money(sum(chosenRows))}</span>
  <button type="button" disabled={saving} onClick={()=>beginBatch(chosenRows)} className="rounded-lg bg-white px-3 py-2 text-xs font-bold text-slate-900">Distribuir seleccionados ({chosenRows.length})</button>
  {machinery&&<button type="button" disabled={saving} onClick={()=>{beginBatch(chosenRows);setAction('exclude');}} className="rounded-lg border border-rose-300 px-3 py-2 text-xs font-bold text-rose-100">No cargar seleccionados a obra</button>}
  <button type="button" onClick={()=>setWorkers([])} className="rounded-lg px-2 py-2 text-xs underline">Quitar selección</button>
 </div>;
 const longDate=d=>new Date(`${d}T12:00:00Z`).toLocaleDateString('es-CL',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'});
 const periodButton=permissions.ver?<button type="button" onClick={()=>{setPeriodError('');setPeriodFrom(period.desde||'');setPeriodUntil(period.hasta||'');setPeriodReason('');setPeriodOpen(true);}} className="shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700">Período de cargos · {period.hasta?`cierra el ${longDate(period.hasta)}`:'sin cierre'}</button>:null;
 return <section className="space-y-4" aria-label={machinery?"Imputaciones de maquinaria":"Imputaciones de personal"}>
  <div className="flex flex-wrap items-end justify-between gap-3">
   <div className="min-w-0"><h3 className="text-lg font-black text-slate-900">{machinery?"Imputaciones de maquinaria":"Imputaciones de personal"}</h3><p className="mt-1 max-w-xl text-xs text-slate-600">{machinery?"A qué partidas va el cargo diario de cada equipo. No modifica el costo ni confirma el uso del equipo.":"A qué partidas va el costo diario de cada persona. Se reparte solo con los avances del día; aquí resuelves lo que quedó sin partida. No cambia sueldos ni el costo total."}</p></div>
   <div className="flex flex-wrap items-end gap-2 text-xs">
    <label>Desde<input aria-label="Imputaciones desde" type="date" value={from} onChange={e=>setFrom(e.target.value)} className="block rounded-lg border border-slate-300 bg-white p-2"/></label>
    <label>Hasta<input aria-label="Imputaciones hasta" type="date" value={through} onChange={e=>setThrough(e.target.value)} className="block rounded-lg border border-slate-300 bg-white p-2"/></label>
    <button type="button" onClick={()=>machinery?onSaved?.():load()} disabled={busy||saving} className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-bold text-indigo-900">Actualizar</button>
    {!actionsHost&&periodButton}
   </div>
  </div>
  <div className="rounded-2xl border border-slate-200 bg-white p-4" role="group" aria-label="Resumen del rango">
   <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
    <div><p className="text-xs text-slate-500">Costo del rango</p><p className="text-2xl font-black tabular-nums text-slate-900">{money(inRange)}</p></div>
    <p className="text-sm font-bold text-slate-900">{progress}% repartido a partidas</p>
   </div>
   <div className="mt-3 flex h-3 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">{inRange>0&&[[sum(autoRows),'bg-emerald-500'],[sum(manualRows),'bg-indigo-500'],[sum(pendingRows),'bg-amber-400']].map(([value,color])=>value>0&&<div key={color} className={color} style={{width:`${value/inRange*100}%`}}/>)}</div>
   <dl className="mt-3 grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">{[['Repartido automático',autoRows,'bg-emerald-500'],['Editado a mano',manualRows,'bg-indigo-500'],['Por repartir',pendingRows,'bg-amber-400']].map(([label,list,color])=><div key={label} className="flex items-center gap-2"><span className={`h-2.5 w-2.5 shrink-0 rounded-full ${color}`}/><dt className="text-slate-600">{label}</dt><dd className="ml-auto font-bold tabular-nums text-slate-900 sm:ml-0">{money(sum(list))} <span className="font-normal text-slate-500">· {count(list.length,'cargo','cargos')}</span></dd></div>)}</dl>
  </div>
  {!machinery&&permissions.ver&&<CompensatedDays obra={obra} company={company} canEdit={!!permissions.editar} days={compensated} onChanged={async()=>{await load();await onSaved?.();}}/>}
  {!editing&&alertNode}{notice&&<p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm">{notice}</p>}
  {machinery&&rows.some(r=>r.monto_real==null)&&<p className="rounded-lg bg-amber-50 p-3 text-sm">Hay equipos sin tarifa. Corrige sus tarifas antes de imputar; sus montos no están incluidos en el total.</p>}
  <div className="flex flex-wrap items-center gap-3 border-b border-slate-200">
   <div role="tablist" aria-label="Vistas de imputaciones" className="flex min-w-0 basis-full gap-1 overflow-x-auto lg:flex-1 lg:basis-0">{tabs.map(([id,label,n])=><button key={id} type="button" role="tab" aria-selected={activeTab===id} onClick={()=>{setTab(id);setWorkers([]);}} className="-mb-px whitespace-nowrap border-b-2 border-transparent px-3 py-2 text-sm font-bold text-slate-500 aria-selected:border-indigo-900 aria-selected:text-indigo-900">{label}{n!=null&&<span className={`ml-2 rounded-full px-2 py-0.5 text-[11px] tabular-nums ${id==='pendientes'&&n?'bg-amber-100 text-amber-900':'bg-slate-100 text-slate-600'}`}>{n}</span>}</button>)}</div>
   {activeTab!=='partidas'&&<div role="group" aria-label="Agrupar por" className="mb-2 flex overflow-hidden rounded-lg border border-slate-300 text-xs font-bold">{[['persona',machinery?'Por equipo':'Por persona'],['dia','Por día']].map(([id,label])=><button key={id} type="button" aria-pressed={group===id} onClick={()=>setGroup(id)} className="bg-white px-3 py-2 text-slate-600 aria-pressed:bg-indigo-900 aria-pressed:text-white">{label}</button>)}</div>}
   {activeTab!=='partidas'&&<input type="search" aria-label={machinery?'Buscar equipo':'Buscar trabajador'} value={search} onChange={e=>setSearch(e.target.value)} className="mb-2 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white p-2 text-xs lg:w-56 lg:flex-none" placeholder={machinery?'Buscar equipo…':'Buscar trabajador…'}/>}
  </div>
  {busy?<p role="status">Cargando imputaciones…</p>:<>
   {activeTab==='pendientes'&&(pendingRows.length?<section aria-label="Pendientes" className="grid gap-4 lg:grid-cols-[17rem_minmax(0,1fr)]">
    <div role="group" aria-label="Pendientes por causa" className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
     <p className="hidden text-xs font-bold uppercase tracking-wide text-slate-500 lg:block">Por qué quedaron sin partida</p>
     {causes.map(c=><div key={c.name} className={`w-60 shrink-0 rounded-2xl border bg-white p-3 lg:w-auto ${activeCause===c.name?'border-indigo-900 ring-1 ring-indigo-900':'border-slate-200'}`}>
      <button type="button" aria-label={`${capital(c.name)} · ${c.rows.length} · ${money(sum(c.rows))}`} aria-pressed={activeCause===c.name} onClick={()=>{setCause(activeCause===c.name?null:c.name);setWorkers([]);}} className="block w-full text-left">
       <span className="flex items-start gap-2 text-sm font-bold text-slate-900"><span data-cause-color={c.name} aria-hidden="true" className={`mt-1 h-3 w-3 shrink-0 rounded-sm ${tone(c.name)}`}/><span className="min-w-0">{capital(c.name)}</span></span>
       <span className="mt-1 block text-lg font-black tabular-nums text-slate-900">{money(sum(c.rows))}</span>
       <span className="block text-xs text-slate-500">{count(c.rows.length,'cargo','cargos')} · {count(new Set(c.rows.map(r=>r.trabajador)).size,one,many)}</span>
      </button>
      {hint(c.name)&&<p className="mt-2 text-xs text-slate-600">{hint(c.name)}</p>}
      {canApprove&&c.rows.length>1&&<button type="button" aria-label={`Repartir juntos los ${c.rows.length} cargos: ${capital(c.name)}`} disabled={saving} onClick={()=>beginBatch(c.rows)} className="mt-3 w-full rounded-lg border border-indigo-300 px-3 py-2 text-xs font-bold text-indigo-900 disabled:opacity-40">Repartir los {c.rows.length} juntos</button>}
     </div>)}
     {activeCause&&<button type="button" onClick={()=>setCause(null)} className="shrink-0 self-start text-xs font-bold text-indigo-900 underline">Ver todas las causas</button>}
    </div>
    <div className="min-w-0 space-y-3">{renderList(shownPending,'Pendiente',canApprove)}{selectionBar}</div>
   </section>:<div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center"><p className="text-sm font-bold text-emerald-900">{search?'Ningún pendiente coincide con la búsqueda.':'Nada por repartir en este rango.'}</p>{!search&&<p className="mt-1 text-xs text-emerald-800">Todo el costo del rango ya tiene partida.</p>}</div>)}
   {activeTab==='repartidos'&&<section aria-label="Repartidos" className="space-y-3">
    <div className="flex flex-wrap gap-2" role="group" aria-label="Origen del reparto">{[['Todos',distributed],['Automática',autoRows],['Manual',manualRows]].map(([id,list])=><button key={id} type="button" aria-pressed={origin===id} onClick={()=>{setOrigin(id);setWorkers([]);}} className="rounded-full border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold aria-pressed:border-indigo-900 aria-pressed:bg-indigo-900 aria-pressed:text-white">{id==='Todos'?'Todos':badgeText[id]} · {list.length}</button>)}</div>
    {shownDistributed.length?renderList(shownDistributed,'Repartido',canEdit):<p className="rounded-2xl border border-slate-200 bg-white p-4 text-sm">No hay cargos repartidos para este rango y filtro.</p>}{selectionBar}
   </section>}
   {activeTab==='partidas'&&<section aria-label="Costo por partida" className="rounded-2xl border border-slate-200 bg-white p-4">
    <p className="text-xs text-slate-600">Cuánto del costo del rango llegó a cada partida.</p>
    <ul className="mt-3 space-y-3">{byPart.map(p=><li key={p.name}><div className="flex items-baseline justify-between gap-3 text-sm"><span className="min-w-0 break-words font-semibold text-slate-900">{p.name}</span><span className="shrink-0 font-bold tabular-nums">{money(p.amount)} <span className="font-normal text-slate-500">· {inRange>0?Math.round(p.amount/inRange*100):0}%</span></span></div><div className="mt-1 h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-indigo-500" style={{width:`${p.amount/maxPart*100}%`}}/></div><p className="mt-0.5 text-[11px] text-slate-500">{count(p.charges,'cargo','cargos')}</p></li>)}
     {pendingRows.length>0&&<li><div className="flex items-baseline justify-between gap-3 text-sm"><span className="font-semibold text-amber-900">Sin partida todavía</span><span className="shrink-0 font-bold tabular-nums">{money(sum(pendingRows))} <span className="font-normal text-slate-500">· {100-progress}%</span></span></div><div className="mt-1 h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-amber-400" style={{width:`${sum(pendingRows)/maxPart*100}%`}}/></div><button type="button" onClick={()=>setTab('pendientes')} className="mt-1 text-[11px] font-bold text-indigo-900 underline">Ver los {pendingRows.length} por repartir</button></li>}
     {!byPart.length&&!pendingRows.length&&<li className="text-sm">No hay cargos en este rango.</li>}</ul>
   </section>}
   {activeTab==='historial'&&<section aria-label="Fuera de período" className="space-y-3"><p className="text-xs text-slate-600">Cargos anteriores o posteriores al período de cargos de la obra. Se conservan como historial y no requieren revisión.</p>{renderList(outsideRows,'Fuera de período',false)}</section>}
  </>}
  <p className="text-xs text-slate-500">Solo Administrador de Empresa y Administrador de Contratos pueden editar o aprobar.</p>
  {periodButton&&(actionsHost?createPortal(periodButton,actionsHost):null)}
  {periodOpen&&createPortal(<dialog ref={periodDialog} aria-labelledby="charge-period-title" onCancel={e=>{e.preventDefault();if(!saving)setPeriodOpen(false);}} className="fixed inset-0 m-auto max-h-[94dvh] w-[calc(100%-1.5rem)] max-w-lg overflow-y-auto rounded-2xl border-0 bg-white p-5 shadow-2xl backdrop:bg-slate-950/50 sm:p-6">
   <div className="mb-4 flex items-start justify-between gap-3 border-b border-slate-200 pb-3"><div><h3 id="charge-period-title" className="text-lg font-black text-slate-900">Período de cargos de la obra</h3><p className="text-xs text-slate-500">Personal y maquinaria · {period.desde?longDate(period.desde):'sin inicio definido'} → {period.hasta?longDate(period.hasta):'sin cierre definido'}</p></div><button type="button" disabled={saving} aria-label="Cerrar período de cargos" onClick={()=>setPeriodOpen(false)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100">✕</button></div>
   <form onSubmit={e=>{e.preventDefault();savePeriod();}} className="space-y-4">
    <p className="text-sm text-slate-600">Define desde y hasta qué día esta obra recibe cargos automáticos de personal y de maquinaria. Al poner un cierre, desde el día siguiente dejan de generarse cargos. No se borra nada: lo que quede fuera del período se muestra aparte. Deja una fecha vacía para quitar ese límite.</p>
    <fieldset disabled={saving||!permissions.editar||!permissions.aprobar} className="space-y-4">
     <div className="grid gap-3 sm:grid-cols-2"><label className="block text-xs font-bold text-slate-700">Inicio de cargos<input type="date" value={periodFrom} onChange={e=>setPeriodFrom(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-3 text-sm font-normal"/></label><label className="block text-xs font-bold text-slate-700">Cierre de cargos (último día)<input type="date" value={periodUntil} onChange={e=>setPeriodUntil(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-3 text-sm font-normal"/></label></div>
     <label className="block text-xs font-bold text-slate-700">Motivo del cambio de período<input maxLength={1000} value={periodReason} onChange={e=>setPeriodReason(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-3 text-sm font-normal"/></label>
    </fieldset>
    {!(permissions.editar&&permissions.aprobar)&&<p className="text-xs text-slate-500">Solo Administrador de Empresa y Administrador de Contratos pueden cambiar el período.</p>}
    {periodError&&<p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{periodError}</p>}
    {period.historial?.length>0&&<div className="rounded-xl bg-slate-50 p-3"><p className="text-xs font-bold text-slate-700">Cambios anteriores</p><ul className="mt-1 space-y-1">{[...period.historial].reverse().slice(0,5).map((h,i)=><li key={i} className="text-xs text-slate-600">{new Date(h.fecha).toLocaleString('es-CL')} · {h.desde||'Sin inicio'} → {h.hasta||'Sin cierre'} · {h.motivo}</li>)}</ul></div>}
    <div className="flex justify-end gap-2 border-t border-slate-200 pt-4"><button type="button" disabled={saving} onClick={()=>setPeriodOpen(false)} className="rounded-xl bg-slate-100 px-4 py-3 text-sm font-bold">Cancelar</button><button type="submit" disabled={saving||!permissions.editar||!permissions.aprobar} className="rounded-xl bg-indigo-900 px-4 py-3 text-sm font-bold text-white disabled:opacity-50">{saving?'Guardando…':'Guardar período de cargos'}</button></div>
   </form>
  </dialog>,document.body)}
  {(editing||detailRow)&&<div className="fixed inset-0 z-50 flex justify-end">
   <div className="absolute inset-0 bg-slate-900/40" aria-hidden="true" onClick={closePanel}/>
   {editing?<div ref={editorRef} tabIndex={-1} className="relative flex h-full w-full max-w-lg flex-col bg-white shadow-2xl outline-none" role="region" aria-label={machinery?'Editar distribución de maquinaria':'Editar distribución de personal'}>
    <div className="flex items-start gap-3 border-b border-slate-200 p-4">
     <div className="min-w-0 flex-1"><p className="text-xs font-bold uppercase tracking-wide text-indigo-900">{action==='exclude'?'No cargar a obra':status(editing)==='Pendiente'?'Repartir a partidas':'Editar reparto'}</p><h4 className="break-words text-base font-black text-slate-900">{batch.length>1?count(batch.length,'cargo','cargos'):editing.trabajador}</h4><p className="text-xs text-slate-500">{batch.length>1?`${count(new Set(batch.map(r=>r.trabajador)).size,one,many)} · ${batchDays>1?`${batchDays} días`:dayTitle(editing.fecha)}`:dayTitle(editing.fecha)}</p></div>
     <p className="shrink-0 text-lg font-black tabular-nums text-slate-900">{money(base)}</p>
     <button type="button" aria-label="Cerrar panel" onClick={closePanel} className="shrink-0 rounded-lg border border-slate-300 px-2 py-1 text-sm">✕</button>
    </div>
    <fieldset disabled={saving} className="flex min-h-0 flex-1 flex-col">
     <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
      {(batch.length?batch:[editing]).filter(serviceText).slice(0,5).map(r=><p key={r.id} data-service-detail className="rounded-lg bg-cyan-50 p-3 text-xs font-bold text-cyan-900">{batch.length>1?`${r.trabajador.trim()} · ${shortDay(r.fecha)} · `:''}{serviceText(r)}</p>)}
      {(batch.length?batch:[editing]).filter(failed).slice(0,5).map(r=><p key={r.id} data-failure-detail className="rounded-lg bg-red-50 p-3 text-xs font-bold text-red-800">{batch.length>1?`${r.trabajador.trim()} · ${shortDay(r.fecha)} · `:''}{failureText(r)}</p>)}
      {batch.length>0&&<p className="rounded-lg bg-indigo-50 p-3 text-xs">Distribución para {count(new Set(batch.map(r=>r.trabajador)).size,one,many)} {batchDays>1?`en ${batchDays} días`:`del ${editing.fecha}`} · {money(sum(batch))}. Se aplica el mismo porcentaje a cada costo individual.</p>}
      {machinery&&<div className="flex flex-wrap gap-2"><button type="button" aria-pressed={action==='distribute'} onClick={()=>setAction('distribute')} className="rounded-lg border px-3 py-2 text-sm aria-pressed:border-indigo-900 aria-pressed:bg-indigo-900 aria-pressed:text-white">Distribuir a partidas</button><button type="button" aria-pressed={action==='exclude'} onClick={()=>setAction('exclude')} className="rounded-lg border border-rose-300 px-3 py-2 text-sm text-rose-900 aria-pressed:bg-rose-700 aria-pressed:text-white">No cargar a obra</button></div>}
      {action==='exclude'&&<p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-900">Se excluirán del costo de esta obra únicamente los equipos y fechas seleccionados. No se eliminan reportes ni tarifas, ni se detienen cargos de otros días. Revisa el motivo y confirma.</p>}
      {action!=='exclude'&&<>
       <div className="flex flex-wrap gap-2"><button type="button" onClick={()=>weight()} className="rounded-lg border border-indigo-300 px-3 py-2 text-xs font-bold text-indigo-900">Ponderar según presupuesto</button><button type="button" onClick={()=>weight(Object.fromEntries(available.map(p=>[p.id,''])))} className="rounded-lg border border-indigo-300 px-3 py-2 text-xs font-bold text-indigo-900">Seleccionar todas las partidas y ponderar</button></div>
       {available.length>8&&<input type="search" aria-label="Buscar partida" placeholder="Buscar partida…" value={partSearch} onChange={e=>setPartSearch(e.target.value)} className="block w-full rounded-lg border border-slate-300 p-2 text-sm"/>}
       <div className="space-y-1">{shownParts.map(p=>{const on=Object.hasOwn(selection,p.id);return <div key={p.id} className={`flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border p-2 text-sm ${on?'border-indigo-300 bg-indigo-50':'border-transparent bg-slate-50'}`}><label className="min-w-0 flex-1 break-words"><input type="checkbox" checked={on} onChange={e=>setSelection(old=>{const next={...old};if(e.target.checked)next[p.id]='';else delete next[p.id];return next;})}/> {p.partida}</label>{on&&<><label className="text-xs"><span className="sr-only">Porcentaje</span><input aria-label={`Porcentaje ${p.partida}`} type="number" min="0.01" max="100" step="0.01" value={selection[p.id]} onChange={e=>setSelection(old=>({...old,[p.id]:e.target.value}))} className="w-20 rounded border border-slate-300 p-1.5 text-right"/> %</label><span className="w-24 text-right text-xs font-bold tabular-nums text-slate-700">{money(base*(Number(selection[p.id])||0)/100)}</span></>}</div>;})}{!shownParts.length&&<p className="p-2 text-xs text-slate-500">Ninguna partida coincide con la búsqueda.</p>}</div>
      </>}
     </div>
     <div className="space-y-3 border-t border-slate-200 bg-slate-50 p-4">
      {alertNode}
      {action!=='exclude'&&machinery&&<label className="flex items-start gap-2 text-xs text-slate-700"><input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0" checked={partial} onChange={e=>{setPartial(e.target.checked);setError('');}}/><span><b>Cargar solo una parte.</b> Lo que falte para el 100% queda sin cargo a la obra.</span></label>}
      {action!=='exclude'&&<div className="flex items-center justify-between gap-3 text-sm"><span className="text-slate-600">{count(Object.keys(selection).length,'partida','partidas')}</span><strong className={`rounded-full px-3 py-1 tabular-nums ${(machinery&&partial?total>0&&total<100.000001:Math.abs(total-100)<0.000001)?'bg-emerald-100 text-emerald-900':'bg-amber-100 text-amber-900'}`}>Total: {total.toFixed(2)}%</strong></div>}
      {action!=='exclude'&&machinery&&partial&&total>0&&total<99.999999&&<p data-partial-summary className="rounded-lg bg-amber-50 p-2 text-xs text-amber-900">Se carga a la obra <b className="tabular-nums">{money(base*total/100)}</b>. Queda sin cargo <b className="tabular-nums">{money(base*(100-total)/100)}</b> ({Number((100-total).toFixed(2)).toLocaleString('es-CL')}%).</p>}
      <label className="block text-xs font-bold">Motivo de la aprobación o edición<textarea rows={2} maxLength={1000} value={reason} onChange={e=>setReason(e.target.value)} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white p-2 font-normal"/></label>
      <div className="flex flex-wrap gap-2"><button type="button" onClick={save} className="flex-1 rounded-lg bg-indigo-900 px-4 py-2.5 text-sm font-bold text-white">{saving?'Guardando…':action==='exclude'?'Confirmar no cargar a obra':status(editing)==='Pendiente'?'Aprobar distribución':'Guardar cambios'}</button><button type="button" onClick={closePanel} className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm">Cancelar</button></div>
     </div>
    </fieldset>
   </div>:<div className="relative flex h-full w-full max-w-lg flex-col bg-white shadow-2xl" role="region" aria-label="Detalle del cargo">
    <div className="flex items-start gap-3 border-b border-slate-200 p-4">
     <div className="min-w-0 flex-1"><span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-bold ${badge[status(detailRow)]}`}>{badgeText[status(detailRow)]}</span><h4 className="mt-1 break-words text-base font-black text-slate-900">{detailRow.trabajador}</h4><p className="text-xs text-slate-500">{dayTitle(detailRow.fecha)}</p></div>
     <p className="shrink-0 text-lg font-black tabular-nums text-slate-900">{detailRow.monto_real==null?'Sin tarifa':money(detailRow.monto_real)}</p>
     <button type="button" aria-label="Cerrar panel" onClick={closePanel} className="shrink-0 rounded-lg border border-slate-300 px-2 py-1 text-sm">✕</button>
    </div>
    <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 text-xs">
     <p className="text-sm text-slate-700">{detailRow.estado_imputacion_partidas}</p>
     {serviceText(detailRow)&&<p data-service-detail className="rounded-lg bg-cyan-50 p-3 text-sm font-bold text-cyan-900">{serviceText(detailRow)}</p>}
     {failed(detailRow)&&<p data-failure-detail className="rounded-lg bg-red-50 p-3 text-sm font-bold text-red-800">{failureText(detailRow)}</p>}
     {shares(detailRow).length>0&&<div><h5 className="mb-2 font-bold uppercase tracking-wide text-slate-500">Reparto</h5><ul className="space-y-2">{shares(detailRow).map(p=><li key={p.id}><div className="flex items-baseline justify-between gap-3 text-sm"><span className="min-w-0 break-words">{p.name}</span><span className="shrink-0 font-bold tabular-nums">{money(p.amount)} · {p.pct.toFixed(2)}%</span></div><div className="mt-1 h-1.5 rounded-full bg-slate-100"><div className="h-1.5 rounded-full bg-indigo-500" style={{width:`${Math.min(100,p.pct)}%`}}/></div>{p.criterio?<p className="mt-0.5 text-slate-500">{p.criterio}</p>:null}</li>)}</ul></div>}
     <div><h5 className="mb-2 font-bold uppercase tracking-wide text-slate-500">Historial</h5><p>Origen: {detailRow.fuente}. {Number(detailRow.version_imputacion)>0?'Distribución manual vigente.':'Cálculo automático vigente según los reportes y presupuesto.'}</p>{(detailRow.historial_imputacion||[]).map((h,i)=><div key={i} className="mt-2 rounded-lg border border-slate-200 p-2"><p>{new Date(h.fecha).toLocaleString('es-CL',{timeZone:'America/Santiago'})} · {h.responsable||'Usuario autorizado'} · {h.accion}</p><p>{h.motivo}</p><p>Anterior: {(h.anterior||[]).map(p=>`${p.partida} (${p.porcentaje ?? (Number(p.factor)||0)*100}%)`).join(' · ')||'Sin distribución'}</p><p>Nueva: {(h.nueva||[]).map(p=>`${p.partida} (${p.porcentaje}%)`).join(' · ')}</p></div>)}</div>
    </div>
    {status(detailRow)!=='Fuera de período'&&(status(detailRow)==='Pendiente'?canApprove:canEdit)&&<div className="border-t border-slate-200 bg-slate-50 p-4"><button type="button" disabled={saving} onClick={()=>{setDetail(null);begin(detailRow);}} className="w-full rounded-lg bg-indigo-900 px-4 py-2.5 text-sm font-bold text-white">{status(detailRow)==='Pendiente'?'Revisar y aprobar':'Editar imputación'}</button></div>}
   </div>}
  </div>}
 </section>;
}
