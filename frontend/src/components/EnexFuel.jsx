import React,{useEffect,useState,useRef} from 'react';
import {Fuel,Download} from 'lucide-react';
import './EnexFuel.css';
import AssignmentWindow from './EnexAssignmentWindow';
import EnexOwners from './EnexOwners';
import EnexInvoiceRules from './EnexInvoiceRules';
import EnexInvoices from './EnexInvoices';
import {groupFuelByVehicle} from '../utils/enexStatistics';
import {filterFuelMovements} from '../utils/enexMovementFilters';
import {downloadAssignments} from '../utils/enexAssignmentsExport';
import {supabase} from '../supabaseClient';
import useUserPermissions from '../utils/useUserPermissions';
import {parseEnexCsv,planImport,summarize,createOperationGate} from '../utils/enex.js';
import {readEnex,importEnex,sendEnexSummary} from '../services/enexService';

export default function EnexFuel({user}) {
 const [tab,setTab]=useState('Movimientos');
 const operation=useRef(createOperationGate()),mailAttempted=useRef(false);
 const [mailConfirm,setMailConfirm]=useState(false),[mailStatus,setMailStatus]=useState('');
 const {permissions,loading:permissionsLoading}=useUserPermissions(user);
 const allowed=action=>permissions[`maquinaria.enex.${action}`]===true;
 const [rows,setRows]=useState([]),[works,setWorks]=useState([]),[centers,setCenters]=useState([]);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [exporting,setExporting]=useState(false),exportGate=useRef(false);
 const [preview,setPreview]=useState(null),[confirmed,setConfirmed]=useState(false),[updated,setUpdated]=useState('');
 const [portal,setPortal]=useState(''),[from,setFrom]=useState(''),[to,setTo]=useState(''),[work,setWork]=useState(''),[center,setCenter]=useState(''),[status,setStatus]=useState(''),[search,setSearch]=useState('');
 const [editing,setEditing]=useState(null),[assignWork,setAssignWork]=useState(''),[assignCenter,setAssignCenter]=useState(''),[note,setNote]=useState('');
 useEffect(()=>{setMailConfirm(false);},[portal,from,to,work,center,status,search,rows]);
 useEffect(()=>{let active=true;
  if(permissionsLoading||!allowed('ver'))return ()=>{active=false;};
  setBusy(true);
  Promise.all([readEnex(supabase,user.empresa),supabase.from('obras').select('id,nombre,centro_gestion_id').eq('empresa',user.empresa),supabase.from('facturacion_centros_gestion').select('id,codigo,nombre,activo').eq('empresa',user.empresa).eq('activo',true)])
   .then(([data,w,c])=>{if(w.error||c.error)throw Error('No se pudieron cargar obras y centros');if(active){setRows(data);setWorks(w.data||[]);setCenters(c.data||[]);setUpdated(new Date().toISOString());}})
   .catch(()=>{if(active)setError('Enex no disponible. Se requiere desplegar y validar el esquema y sus permisos.');}).finally(()=>{if(active)setBusy(false);});
  return ()=>{active=false;};
 },[user.empresa,permissionsLoading,permissions]);
 if(permissionsLoading)return <p>Cargando permisos…</p>;
 if(!allowed('ver'))return <p>Sin permiso para consultar combustible.</p>;
 const filtered=filterFuelMovements(rows,{portal,from,to,work,center,status,search});
 const total=summarize(filtered);
 async function exportAssignments(){
  if(busy||exportGate.current||!filtered.length||(from&&to&&from>to))return;
  exportGate.current=true;setExporting(true);setError('');setNotice('');
  try{
   const count=await downloadAssignments({db:supabase,company:user.empresa,ids:filtered.map(r=>r.id),filters:{portal,from,to,work,center,status,search},filterLabels:[['Portal',portal||'Ambos'],['Desde',from||'Sin límite'],['Hasta',to||'Sin límite'],['Obra',works.find(w=>String(w.id)===work)?.nombre||'Todas'],['Centro',centers.find(c=>String(c.id)===center)?.nombre||'Todos'],['Estado',status==='assigned'?'Asignados':status==='pending'?'Pendientes':'Asignados y pendientes'],['Búsqueda',search||'Sin filtro']]});
   setNotice(`Excel preparado: ${count} movimientos, con resumen y detalle de asignaciones.`);
  }catch(e){setError(e.message);}finally{exportGate.current=false;setExporting(false);}
 }
 async function chooseFile(event) {
  setError('');setPreview(null);setConfirmed(false);
  const file=event.target.files?.[0];if(!file)return;
  try {if(file.size>1000000)throw Error('Máximo 1 MB');const incoming=parseEnexCsv(await file.text());const plan=planImport(user.empresa,incoming,rows);setPreview({incoming,...plan});}catch(e){setError(e.message);}
  event.target.value='';
 }
 async function commitImport() {
  if(!confirmed||!preview||busy||!operation.current.enter())return;setBusy(true);setError('');
  try {const result=await importEnex(supabase,user.empresa,preview.incoming);setRows(result.stored);setUpdated(new Date().toISOString());setNotice(`Persistencia verificada: ${result.result.inserted} nuevas, ${result.result.repeated} repetidas.`);setPreview(null);setConfirmed(false);}
  catch(e){setError(e.message);setPreview(null);setConfirmed(false);}finally{operation.current.leave();setBusy(false);}
 }
 async function saveAssignment() {
  if(!editing||busy||(!assignWork&&!assignCenter)||!operation.current.enter())return;setBusy(true);setError('');
  try {const {error:e}=await supabase.from('enex_assignments').upsert({movement_id:editing,empresa:user.empresa,obra_id:assignWork?Number(assignWork):null,centro_gestion_id:assignCenter?Number(assignCenter):null,note},{onConflict:'movement_id'});if(e)throw Error('Asignación no confirmada; revise empresa y centro de la obra');const data=await readEnex(supabase,user.empresa);setRows(data);setEditing(null);setUpdated(new Date().toISOString());}catch(e){setError(e.message);}finally{operation.current.leave();setBusy(false);}
 }
 async function sendSummary() {
  if(!mailConfirm||mailAttempted.current||busy||!operation.current.enter())return;
  mailAttempted.current=true;setBusy(true);setMailStatus('Envío solicitado; no repetir mientras se comprueba.');
  try {const id=await sendEnexSummary(supabase,user.empresa,user.correo,filtered);setMailStatus(`Proveedor aceptó el correo. ID: ${id}. No confirma entrega en bandeja.`);}
  catch(e){setMailStatus(e.message);}finally{operation.current.leave();setBusy(false);}
 }
 return <section className="enex-fuel" aria-label="Combustible Enex" aria-busy={busy}>
  <header className="enex-heading"><div className="enex-icon"><Fuel size={24}/></div><div><span className="enex-eyebrow">MAQUINARIA Y EQUIPOS · {user.empresa}</span><h2>Combustible Enex</h2><p>Consulta el consumo y asigna cada carga a su obra o centro de gestión.</p></div></header>
  <nav aria-label="Combustibles" className="enex-tabs">{['Movimientos',...(allowed('editar')?['Responsables']:[]),'Estadísticas','Facturas',...(allowed('editar')?['Configuración']:[])].map(t=><button key={t} aria-pressed={tab===t} onClick={()=>setTab(t)}>{t}</button>)}</nav>
  {tab==='Facturas'?<EnexInvoices key={user.empresa} company={user.empresa} canImport={allowed('importar')}/>:tab==='Configuración'&&allowed('editar')?<EnexInvoiceRules key={user.empresa} company={user.empresa} canEdit={allowed('editar')}/>:tab==='Responsables'&&allowed('editar')?<EnexOwners company={user.empresa} vehicles={groupFuelByVehicle(rows)}/>:<>
  <div className="enex-metrics">{[['Cargas registradas',total.count.toLocaleString('es-CL')],['Litros cargados',(total.liters_milli/1000).toLocaleString('es-CL',{minimumFractionDigits:3})],['Consumo del portal',`$${Math.abs(total.amount_signed).toLocaleString('es-CL')}`],['Por asignar',total.pending.toLocaleString('es-CL')]].map(([label,value])=><div className="enex-metric" key={label}><span>{label}</span><strong>{busy?'…':value}</strong></div>)}</div>
  <p className="enex-info">Movimientos originales: no generan costos contables ni alteran registros de uso. Importes del portal, con moneda e impuestos pendientes de confirmar.</p>
  {error&&<p role="alert" className="text-red-700">{error}</p>}{notice&&<p role="status">{notice}</p>}
  <fieldset disabled={busy} className="enex-filters"><legend>Filtrar movimientos</legend>
   <label>Buscar vehículo, boleta o estación <input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Patente, GD/boleta, estación o comuna"/></label>
   <label>Portal <select value={portal} onChange={e=>setPortal(e.target.value)}><option value="">Ambos</option><option value="transporte">Transporte</option><option value="empresa">Empresa</option></select></label>
   <label>Desde <input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label>Hasta <input type="date" value={to} onChange={e=>setTo(e.target.value)}/></label>
   <label>Obra <select value={work} onChange={e=>setWork(e.target.value)}><option value="">Todas</option>{works.map(w=><option key={w.id} value={w.id}>{w.nombre}</option>)}</select></label>
   <label>Centro <select value={center} onChange={e=>setCenter(e.target.value)}><option value="">Todos</option>{centers.map(c=><option key={c.id} value={c.id}>{c.codigo} — {c.nombre}</option>)}</select></label>
   <label>Estado de asignación <select value={status} onChange={e=>setStatus(e.target.value)}><option value="">Todos</option><option value="pending">Pendientes</option><option value="assigned">Asignados</option></select></label>
   <button type="button" onClick={()=>{setPortal('');setFrom('');setTo('');setWork('');setCenter('');setStatus('');setSearch('');}}>Limpiar filtros</button>
  </fieldset>
  {from&&to&&from>to&&<p role="alert" className="text-red-700">La fecha Desde no puede ser posterior a Hasta.</p>}
  <p className="enex-info">{filtered.length} de {rows.length} movimientos · Más recientes primero, según fecha y hora de la carga.</p>
  <div className="enex-export-toolbar"><p>Descarga el resumen y el detalle según los filtros actuales.</p><button type="button" onClick={exportAssignments} disabled={busy||exporting||!filtered.length||Boolean(from&&to&&from>to)}><Download size={17} aria-hidden="true"/>{exporting?'Preparando Excel…':'Descargar asignaciones'}</button></div>
  {tab==='Estadísticas'?<div className="enex-table-wrap"><table><caption>Consumo por vehículo en el período seleccionado</caption><thead><tr>{['Vehículo','Portal','Cargas','Litros','Consumo ($)','Pendientes'].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{groupFuelByVehicle(filtered).map(v=><tr key={v.portal+v.vehicle}>{[v.vehicle,v.portal,v.count,(v.litersMilli/1000).toLocaleString('es-CL'),v.debit.toLocaleString('es-CL'),v.pending].map((cell,i)=><td key={i}>{cell}</td>)}</tr>)}</tbody></table></div>:<>
  <section className="enex-info" aria-label="Movimientos sospechosos"><h3 className="font-bold">Movimientos sospechosos · revisión parcial</h3><p>{filtered.filter(r=>r.liters_milli>250000).length} cargas de más de 250 litros en los movimientos visibles.</p><p>Reglas por tarjeta: dos cargas consecutivas en menos de 30 minutos o más de tres cargas en un día. No evaluables todavía: la importación actual no contiene el identificador de tarjeta.</p><p>Una alerta indica que hay que revisar la carga; no confirma un uso indebido.</p></section>
  {allowed('importar')&&<fieldset disabled={busy}><legend>Importar lectura verificada</legend><input aria-label="CSV Enex" type="file" accept=".csv,text/csv" onChange={chooseFile}/>
   {preview&&<div><p>{preview.incoming.length} filas: {preview.added.length} nuevas y {preview.repeated} repetidas.</p><label><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> Confirmo que el archivo corresponde a {user.empresa} y a las lecturas revisadas de los portales.</label><button disabled={!confirmed} onClick={commitImport} className="border rounded p-2">Importar y verificar persistencia</button></div>}
  </fieldset>}
  <div className="enex-table-wrap" tabIndex={0} role="region" aria-label="Movimientos de combustible"><table><thead><tr>{['Portal','Fecha local','Vehículo visible','GD/Boleta','Estación de servicio','Litros','Débito original','Asignación'].map(x=><th scope="col" key={x}>{x}</th>)}</tr></thead><tbody>{filtered.map(r=><tr key={r.id}><td><span className="enex-badge">{r.portal==='empresa'?'Empresa':'Transporte'}</span></td><td>{r.occurred_local}</td><td><strong>{r.vehicle}</strong></td><td>{r.document||'Guía pendiente'}</td><td>{r.station||'Sin información'}{r.station_commune&&<div className="text-xs text-slate-500">{r.station_commune}</div>}</td><td>{(r.liters_milli/1000).toLocaleString('es-CL',{minimumFractionDigits:3})}{r.liters_milli>250000&&<div className="enex-pending">Revisar: supera 250 L</div>}</td><td>${r.amount_signed.toLocaleString('es-CL')}</td><td><div className="enex-assignment"><span className={r.assignment?'':'enex-pending'}>{r.assignment?(works.find(w=>w.id===r.assignment.obra_id)?.nombre||centers.find(c=>c.id===r.assignment.centro_gestion_id)?.nombre||'Asignada'):'Pendiente'}</span> {allowed('editar')&&<button disabled={busy} onClick={()=>{setEditing(r.id);setAssignWork(String(r.assignment?.obra_id||''));setAssignCenter(String(r.assignment?.centro_gestion_id||''));setNote(r.assignment?.note||'');}}>Asignar</button>}</div></td></tr>)}{!filtered.length&&<tr><td colSpan={8} className="enex-empty">{busy?'Cargando movimientos…':error?'No fue posible cargar los movimientos.':'No hay cargas para estos filtros.'}</td></tr>}</tbody></table></div>
  {editing&&<AssignmentWindow row={rows.find(r=>r.id===editing)} busy={busy} error={error} onClose={()=>setEditing(null)}><fieldset disabled={busy}><legend>Destino de la carga</legend><label>Obra <select value={assignWork} onChange={e=>{setAssignWork(e.target.value);setAssignCenter('');}}><option value="">Sin obra</option>{works.map(w=><option key={w.id} value={w.id}>{w.nombre}</option>)}</select></label><label>Centro <select value={assignCenter} onChange={e=>setAssignCenter(e.target.value)}><option value="">Sin centro</option>{centers.filter(c=>!assignWork||works.find(w=>String(w.id)===assignWork)?.centro_gestion_id===c.id).map(c=><option key={c.id} value={c.id}>{c.codigo} — {c.nombre}</option>)}</select></label><label>Nota <input maxLength={500} value={note} onChange={e=>setNote(e.target.value)}/></label><button disabled={!assignWork&&!assignCenter} onClick={saveAssignment}>Guardar asignación</button><button onClick={()=>setEditing(null)}>Cancelar</button></fieldset></AssignmentWindow>}
  {updated&&<section className="enex-info" aria-label="Resumen por correo"><h3 className="font-bold">Enviar resumen por correo</h3><p>Incluye las cargas visibles con los filtros actuales. El envío verifica los registros guardados.</p>
  {permissions['maquinaria.enex.enviar']===true && user.correo && filtered.length>0 && <div><label><input type="checkbox" checked={mailConfirm} disabled={busy||mailAttempted.current} onChange={e=>setMailConfirm(e.target.checked)}/> Confirmo enviar este resumen a mi correo: {user.correo}</label><button className="border rounded p-2" disabled={!mailConfirm||busy||mailAttempted.current} onClick={sendSummary}>Enviar resumen una vez</button></div>}
  {mailStatus&&<p role="status">{mailStatus}</p>}</section>}
 </>}</>}
 </section>;
}
