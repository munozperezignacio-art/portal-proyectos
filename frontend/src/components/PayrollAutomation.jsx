import AttendanceAction from './AttendanceAction';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Building2, CheckCircle2, FileSpreadsheet, Printer, RefreshCw, Save } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { attendanceSummary, calculatePayroll, payrollIsClosed, closedPayrollRows } from '../utils/payrollChile';
import {laborCostParameters} from '../utils/laborCostParameters';
import {earningDates,workEarningShare} from '../utils/earningPeriod';
import WorkerBatch from './WorkerBatch';
import LoncoDownload from './LoncoDownload';

const afpCommissionRates = { Habitat: 11.27, Capital: 11.44, Cuprum: 11.44, Modelo: 10.58, PlanVital: 11.16, ProVida: 11.45, Uno: 10.49, 'Sin Previsión': 0 };

const money = value => `$${Number(value || 0).toLocaleString('es-CL')}`;
const currentPeriod = () => new Date().toISOString().slice(0, 7);

// Amount × días trabajados en la obra ÷ días hábiles de la vigencia; the assigned amount stays as base_amount.
function proratedWorkEarnings(worker,workEarnings){
  return Object.fromEntries(Object.entries(workEarnings?.byWorker?.[worker.id]||{}).map(([key,h])=>{
    const [start,end]=earningDates(h.date),share=workEarningShare({worker,workId:h.workId,amount:h.amount},workEarnings.marks,start,end);
    return [key,{date:h.date,type:h.type,name:h.name,amount:share.amount,base_amount:h.amount,worked_days:share.included,business_days:share.base}];
  }));
}
export default function PayrollAutomation({ user, personal, obras = [], centrosGestion = [], indicadores, onEmit }) {
  const [period, setPeriod] = useState(currentPeriod());
  const [attendance, setAttendance] = useState([]);
  const [approvedDays, setApprovedDays] = useState([]);
  const [workEarnings,setWorkEarnings]=useState(null);
  const [costConfig, setCostConfig] = useState(null);
  const [novelties, setNovelties] = useState({});
  const [savedItems, setSavedItems] = useState([]);
  const [status, setStatus] = useState('Borrador');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [centerFilter, setCenterFilter] = useState('Todos');
  const parameters = useMemo(() => ({ ...indicadores, horasSemanales: costConfig?.horas_semanales || indicadores.horasSemanales || 42, topeGratificacionMensual: costConfig?.tope_gratificacion_mensual, cargasEmpleadorPct: costConfig?.cargas_empleador_pct, factorHoraExtra: costConfig?.factor_hora_extra, afpRates: afpCommissionRates }), [indicadores,costConfig]);

  const load = useCallback(async () => {
    setLoading(true); setMessage('');setWorkEarnings(null);
    const automation=await supabase.from('rrhh_costeo_automatico_empresas').select('empresa').eq('empresa',user.empresa).maybeSingle();
    if(automation.error){setMessage(automation.error.message);setLoading(false);return;}
    if(automation.data){
      const prepared=await supabase.rpc('preparar_imputaciones_personal',{p_empresa:user.empresa,p_periodo:period});
      if(prepared.error){setMessage(prepared.error.message);setLoading(false);return;}
    }
    const start = `${period}-01`, endDate = new Date(`${period}-01T12:00:00`); endDate.setMonth(endDate.getMonth() + 1); endDate.setDate(0);
    const loadAttendance=async(from=start,to=endDate.toISOString().slice(0,10))=>{
      const rows=[];
      for(let offset=0;;offset+=500){
        const {data,error}=await supabase.from('asistencia_personal').select('*').eq('empresa',user.empresa).gte('fecha_marcacion',from).lte('fecha_marcacion',to).order('id').range(offset,offset+499);
        if(error)return {data:[],error};rows.push(...data);if(data.length<500)return {data:rows,error:null};
      }
    };
    const [attendanceResult, runResult] = await Promise.all([
      loadAttendance(),
      supabase.from('rrhh_nominas_mensuales').select('*,rrhh_nomina_items(*)').eq('empresa', user.empresa).eq('periodo', period).maybeSingle()
    ]);
    setAttendance(attendanceResult.data || []);
    const [approved, config] = await Promise.all([
      supabase.from('rrhh_imputaciones_diarias').select('trabajador_id,estado,fecha,horas_extra_aprobadas,haber_imponible,haber_no_imponible').eq('empresa',user.empresa).eq('estado','Aprobada').gte('fecha',start).lte('fecha',endDate.toISOString().slice(0,10)),
      supabase.from('rrhh_costeo_parametros').select('*').eq('empresa',user.empresa).eq('periodo',period).maybeSingle()
    ]);
    if (attendanceResult.error || runResult.error || approved.error || config.error) { setMessage((attendanceResult.error || runResult.error || approved.error || config.error).message); setLoading(false); return; }
    setApprovedDays(approved.data || []); setCostConfig(config.data);
    const extra={},workRows=[];
    for(let offset=0;;offset+=500){
      const {data,error}=await supabase.from('rrhh_haberes_obra').select('trabajador_id,obra_id,referencia,tipo,concepto,monto').eq('empresa',user.empresa).eq('periodo',period).order('trabajador_id').order('obra_id').order('referencia').order('tipo').order('clave').range(offset,offset+499);
      if(error){setMessage('No se pudieron cargar los haberes de obra: '+error.message);setLoading(false);return;}
      workRows.push(...data);
      if(data.length<500)break;
    }
    // Obra earnings follow the days worked on that work during their whole vigencia, which can start before this month.
    const monthEnd=endDate.toISOString().slice(0,10);let marksFrom=start,marksTo=monthEnd;
    for(const h of workRows){const [a,b]=earningDates(h.referencia);if(a<marksFrom)marksFrom=a;if(b>marksTo)marksTo=b;}
    const workMarks=marksFrom===start&&marksTo===monthEnd?attendanceResult:await loadAttendance(marksFrom,marksTo);
    if(workMarks.error){setMessage('No se pudieron cargar los marcajes de los haberes de obra: '+workMarks.error.message);setLoading(false);return;}
    for(const h of workRows){const dest=extra[h.trabajador_id]??={};const key=JSON.stringify([h.obra_id,h.referencia,h.tipo,h.concepto.trim().toLocaleLowerCase('es-CL')]);dest[key]={date:h.referencia,type:h.tipo,name:h.concepto,amount:h.monto,workId:h.obra_id};}
    setWorkEarnings({byWorker:extra,marks:workMarks.data||[]});
    if (runResult.data) { setStatus(runResult.data.estado); setSavedItems(runResult.data.rrhh_nomina_items || []); setNovelties(Object.fromEntries((runResult.data.rrhh_nomina_items || []).map(item => [item.trabajador_id, item.novedades || {}]))); }
    else { setStatus('Borrador'); setSavedItems([]); setNovelties({}); }
    setLoading(false);
  }, [period, user.empresa]);
  useEffect(() => { load(); }, [load]);

  const centerMap = useMemo(() => new Map(centrosGestion.map(center => [String(center.id), center])), [centrosGestion]);
  const allCalculations = useMemo(() => {
    if(payrollIsClosed(status))return closedPayrollRows(savedItems);
    return personal.filter(worker => String(worker.estado || 'Activo').toLowerCase() !== 'inactivo').map(worker => {
    const center = centerMap.get(String(worker.centro_gestion_id || ''));
    const effective=laborCostParameters(worker,costConfig);
    const workerParameters={...parameters,periodo:period,horasSemanales:effective.horas_semanales || parameters.horasSemanales,cargasEmpleadorPct:effective.cargas_empleador_pct ?? parameters.cargasEmpleadorPct,gratificarHaberesVariables:costConfig?.origen==='Automático'};
    const n=novelties[worker.id]||{};
    return { ...calculatePayroll(worker, attendanceSummary(worker, attendance, period, approvedDays), workerParameters, {...n,haberes_detallados:{...n.haberes_detallados,...proratedWorkEarnings(worker,workEarnings)}}), centroGestionId: worker.centro_gestion_id || null, centroGestion: center ? `${center.codigo} · ${center.nombre}` : 'Sin centro de gestión' };
    });
  }, [personal, attendance, period, parameters, novelties, centerMap,approvedDays,costConfig,workEarnings,status,savedItems]);
  const calculationErrors=allCalculations.flatMap(row=>row.calculationErrors || []);
  const calculations = useMemo(() => centerFilter === 'Todos' ? allCalculations : allCalculations.filter(row => String(row.centroGestionId || '') === centerFilter), [allCalculations, centerFilter]);
  const totals = useMemo(() => calculations.reduce((sum, row) => ({ gross: sum.gross + row.totalAssets, legal: sum.legal + row.legalDiscounts, net: sum.net + row.net }), { gross: 0, legal: 0, net: 0 }), [calculations]);
  const payrollTotals = useMemo(() => allCalculations.reduce((sum, row) => ({ gross: sum.gross + row.totalAssets, legal: sum.legal + row.legalDiscounts, net: sum.net + row.net }), { gross: 0, legal: 0, net: 0 }), [allCalculations]);
  const setNovelty = (id, key, value) => setNovelties(current => ({ ...current, [id]: { ...(current[id] || {}), [key]: value } }));

  const save = async (close = false) => {
    if(payrollIsClosed(status)){setMessage('La nómina está cerrada: se conserva el cálculo guardado.');return;}
    if(calculationErrors.length){setMessage('Faltan marcajes para calcular las asignaciones. Revisa los avisos antes de guardar o cerrar.');return;}
    if(!workEarnings||loading){setMessage('Actualiza la nómina para cargar los haberes de obra antes de guardar.');return;}
    if (!costConfig) { setMessage('No hay referencias verificadas para este período. Revise la configuración excepcional en Asignaciones y distribución de costos.'); return; }
    setMessage('');
    const header = { empresa: user.empresa, periodo: period, estado: close ? 'Cerrada' : 'Borrador', parametros: parameters, total_haberes: payrollTotals.gross, total_descuentos: payrollTotals.legal, total_liquido: payrollTotals.net, generado_por: user.nombre || user.usuario || user.correo, updated_at: new Date().toISOString() };
    const { data: payroll, error } = await supabase.from('rrhh_nominas_mensuales').upsert(header, { onConflict: 'empresa,periodo' }).select().single();
    if (error) { setMessage(error.message); return; }
    const itemCleanup = await supabase.from('rrhh_nomina_items').delete().eq('nomina_id', payroll.id);
    if (itemCleanup.error) {
      if (close) await supabase.from('rrhh_nominas_mensuales').update({ estado: 'Borrador' }).eq('id', payroll.id);
      setStatus('Borrador');
      setMessage(`No fue posible actualizar el detalle de la nómina: ${itemCleanup.error.message}`);
      return;
    }
    const items = allCalculations.map(row => ({ nomina_id: payroll.id, trabajador_id: row.workerId, trabajador_rut: row.rut, trabajador_nombre: row.nombre, obra_nombre: row.obra, centro_gestion_id: row.centroGestionId, cargo: row.cargo, novedades: novelties[row.workerId] || {}, calculo: row, sueldo_liquido: row.net }));
    const itemResult = await supabase.from('rrhh_nomina_items').insert(items);
    if (itemResult.error) {
      if (close) await supabase.from('rrhh_nominas_mensuales').update({ estado: 'Borrador' }).eq('id', payroll.id);
      setStatus('Borrador');
      setMessage(itemResult.error.message);
      return;
    }
    setStatus(header.estado);
    setSavedItems(items);
    if (close) {
      const reconciliation=await supabase.rpc('distribuir_nomina_a_obras',{p_nomina_id:payroll.id});
      setMessage(reconciliation.error ? `Nómina cerrada; conciliación pendiente: ${reconciliation.error.message}. Se conserva la provisión sin duplicarla.` : reconciliation.data?.distribuida ? 'Nómina cerrada y conciliada: sustituye las provisiones diarias, sin duplicar costos.' : `Nómina cerrada; quedan ${reconciliation.data?.pendientes || 0} días por aprobar. No se duplicaron costos.`);
      return;
    }
    setMessage(close
      ? 'Nómina cerrada. Revise y apruebe los destinos en RRHH → Asignaciones y distribución de costos; luego distribuya esta nómina.'
      : 'Borrador mensual guardado.');
  };

  const printPayroll = () => {
    if(loading||calculationErrors.length)return setMessage('No se puede imprimir una nómina con cálculos pendientes. Revisa los marcajes del período.');
    if (!calculations.length) return setMessage('No existen trabajadores para imprimir con el centro seleccionado.');
    const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[char]));
    const popup = window.open('', '_blank', 'width=1100,height=800');
    if (!popup) return setMessage('El navegador bloqueó la ventana de impresión. Habilita ventanas emergentes e inténtalo nuevamente.');
    const rows = calculations.map((row, index) => `<tr><td>${index + 1}</td><td><b>${escape(row.nombre)}</b><small>${escape(row.rut || 'Sin RUT')}</small></td><td>${escape(row.cargo || '—')}</td><td>${escape(row.centroGestion)}</td><td class="num">${money(row.totalAssets)}</td><td class="num">${money(row.legalDiscounts + row.otherDiscounts)}</td><td class="num strong">${money(row.net)}</td></tr>`).join('');
    const selectedCenter = centrosGestion.find(center => String(center.id) === centerFilter);
    popup.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Nómina ${escape(period)}</title><style>@page{size:letter landscape;margin:12mm}*{box-sizing:border-box}body{font-family:Arial,sans-serif;color:#172033;margin:0;font-size:10px}.head{display:grid;grid-template-columns:1fr auto;gap:20px;border-bottom:3px solid #173b32;padding-bottom:12px;margin-bottom:14px}h1{font-size:19px;margin:0 0 5px}.meta{text-align:right;line-height:1.6}.scope{border:1px solid #ccd6d2;background:#f4f8f6;padding:9px 12px;margin-bottom:12px;display:flex;justify-content:space-between}table{width:100%;border-collapse:collapse}th{background:#173b32;color:white;text-align:left;font-size:9px;text-transform:uppercase;padding:8px}td{border-bottom:1px solid #dce3e0;padding:7px;vertical-align:top}small{display:block;color:#667085;margin-top:2px}.num{text-align:right;white-space:nowrap}.strong{font-weight:700;color:#126144}tfoot td{border-top:2px solid #173b32;border-bottom:0;font-weight:700}.foot{margin-top:18px;color:#667085;font-size:8px;display:flex;justify-content:space-between}.actions{text-align:right;margin-bottom:12px}.actions button{background:#173b32;color:white;border:0;border-radius:8px;padding:9px 15px;font-weight:700}@media print{.actions{display:none}}</style></head><body><div class="actions"><button onclick="window.print()">Imprimir / Guardar PDF</button></div><header class="head"><div><h1>Nómina mensual de remuneraciones</h1><b>${escape(user.empresa || 'Empresa')}</b></div><div class="meta"><b>Período ${escape(period)}</b><br>${escape(new Date().toLocaleString('es-CL'))}<br>Sistema Obraxis</div></header><section class="scope"><span><b>Centro de gestión:</b> ${escape(selectedCenter ? `${selectedCenter.codigo} · ${selectedCenter.nombre}` : 'Todos')}</span><span><b>Trabajadores:</b> ${calculations.length}</span></section><table><thead><tr><th>N°</th><th>Trabajador</th><th>Cargo</th><th>Centro de gestión</th><th class="num">Haberes</th><th class="num">Descuentos</th><th class="num">Líquido</th></tr></thead><tbody>${rows}</tbody><tfoot><tr><td colspan="4">Totales</td><td class="num">${money(totals.gross)}</td><td class="num">${money(totals.legal)}</td><td class="num">${money(totals.net)}</td></tr></tfoot></table><footer class="foot"><span>Documento de control interno.</span><span>Generado mediante sistema Obraxis</span></footer></body></html>`);
    popup.document.close(); popup.focus();
  };

  const emitPayroll=row=>{
    if(loading||row.calculationErrors?.length){setMessage('No se puede emitir la liquidación: faltan marcajes para calcular sus asignaciones.');return;}
    onEmit({...personal.find(worker=>worker.id===row.workerId),id:row.workerId,nombre:row.nombre,rut:row.rut,cargo:row.cargo,obra_nombre:row.obra,payroll:row,periodo:period});
  };
  return <div className="space-y-4">
    {!loading&&calculationErrors.length>0&&<div role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950"><p className="font-bold">Nómina incompleta: faltan datos para calcular asignaciones.</p><p>No se puede guardar, cerrar ni emitir los cálculos pendientes.</p><ul className="mt-2 list-disc pl-5">{calculationErrors.map((error,index)=><li key={index}>{error}</li>)}</ul></div>}
    <div className="rounded-2xl border border-slate-200 bg-gradient-to-r from-emerald-950 to-slate-950 p-5 text-white"><div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between"><div><h4 className="text-base font-black">Cálculo mensual automatizado</h4><p className="mt-1 text-xs text-emerald-100">Ficha contractual + asistencia + horas extra + novedades + parámetros previsionales del período.</p></div><div className="flex flex-wrap gap-2"><input type="month" value={period} onChange={e => setPeriod(e.target.value)} className="rounded-xl bg-white px-3 py-2 text-xs font-black text-slate-900"/><button onClick={load} className="rounded-xl border border-white/20 px-3 py-2 text-xs font-black"><RefreshCw className="mr-1 inline h-4 w-4"/>Actualizar</button><span className={`rounded-xl px-3 py-2 text-xs font-black ${payrollIsClosed(status) ? 'bg-emerald-400 text-emerald-950' : 'bg-amber-400 text-amber-950'}`}>{status}</span></div></div></div>
    <div className="flex flex-wrap items-center gap-2">{!loading&&!payrollIsClosed(status)&&<AttendanceAction primary title="Registrar haberes"><WorkerBatch company={user.empresa} draft={novelties} inline key={period} title="Registrar haberes por período o día" period={period} workers={calculations.map(r=>({id:r.workerId,name:r.nombre}))} onApply={(workers,f)=>{
      const name=f.name.trim(), amount=Number(f.amount), date=f.scope==='dia'?f.day:f.from+'/'+f.to, type=f.type||'Imponible';
      if(!name||!Number.isSafeInteger(amount)||amount<=0||!date?.split('/').at(-1)?.startsWith(period))throw new Error('Revisa el concepto, período y monto.');
      const key=JSON.stringify([date,type,name.toLocaleLowerCase('es-CL')]);
      setNovelties(prev=>{const next={...prev};for(const {id} of workers){const n=prev[id]||{};next[id]={...n,haberes_detallados:{...n.haberes_detallados,[key]:{date,type,name,amount,proportional:!!f.proportional}}};}return next;});
    }}/></AttendanceAction>}<AttendanceAction title="Descargar haberes"><LoncoDownload empresa={user.empresa} period={period} workers={personal} obras={obras} allowPayroll novelties={novelties} disabled={loading||!workEarnings}/></AttendanceAction></div>
    {message && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-bold text-emerald-900">{message}</div>}
    {costConfig?.origen==='Automático' && <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs">Costeo preparado automáticamente. {costConfig.reglas?.advertencia} Revise estas particularidades antes de cerrar la nómina definitiva.</p>}
    <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-end"><label className="flex-1"><span className="mb-1.5 flex items-center gap-1 text-[10px] font-black uppercase text-slate-500"><Building2 className="h-3.5 w-3.5"/>Centro de gestión</span><select value={centerFilter} onChange={event => setCenterFilter(event.target.value)} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-black"><option value="Todos">Todos los centros</option>{centrosGestion.filter(center => center.activo !== false).map(center => <option key={center.id} value={center.id}>{center.codigo} · {center.nombre}</option>)}<option value="">Sin centro asignado</option></select></label><p className="pb-2 text-[10px] font-bold text-slate-500">{calculations.length} de {allCalculations.length} trabajadores</p><button onClick={printPayroll} className="flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-black text-white"><Printer className="h-4 w-4"/>Imprimir nómina filtrada</button></div>
    <div className="grid gap-3 sm:grid-cols-3"><Metric label="Total haberes filtrados" value={money(totals.gross)}/><Metric label="Descuentos filtrados" value={money(totals.legal)}/><Metric label="Líquido filtrado" value={money(totals.net)} strong/></div>
    <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white"><table className="w-full min-w-[1500px] text-left text-[11px]"><thead className="bg-slate-100 text-[9px] font-black uppercase text-slate-600"><tr><th className="p-3">Trabajador</th><th className="p-3">Asistencia</th><th className="p-3">Días pagados</th><th className="p-3">H. extra</th><th className="p-3">Bonos imponibles</th><th className="p-3">Base</th><th className="p-3">Gratificación</th><th className="p-3">Imponible</th><th className="p-3">AFP</th><th className="p-3">Salud</th><th className="p-3">AFC</th><th className="p-3">Impuesto</th><th className="p-3">Otros desc.</th><th className="p-3">Líquido</th><th className="p-3">Documento</th></tr></thead><tbody className="divide-y divide-slate-100">{calculations.map(row => <tr key={row.workerId} className="hover:bg-slate-50"><td className="p-3"><b>{row.nombre}</b><div className="font-mono text-[9px] text-slate-500">{row.rut} · {row.obra || 'Sin obra'}</div></td><td className="p-3"><b>{row.attendanceRecords}</b> marcas<div className="text-[9px] text-slate-500">{row.absentDays} ausencias</div></td><td className="p-2"><input disabled={payrollIsClosed(status)} type="number" min="0" max="30" value={novelties[row.workerId]?.dias_pagados ?? row.paidDays} onChange={e => setNovelty(row.workerId, 'dias_pagados', e.target.value)} className="w-16 rounded-lg border p-2"/></td><td className="p-2"><input disabled={payrollIsClosed(status)} type="number" min="0" step="0.5" value={novelties[row.workerId]?.horas_extra ?? row.overtimeHours} onChange={e => setNovelty(row.workerId, 'horas_extra', e.target.value)} className="w-16 rounded-lg border p-2"/></td><td className="p-2"><input disabled={payrollIsClosed(status)} type="number" min="0" value={novelties[row.workerId]?.bonos ?? ''} onChange={e => setNovelty(row.workerId, 'bonos', e.target.value)} className="w-24 rounded-lg border p-2"/></td><MoneyCell value={row.base}/><MoneyCell value={row.gratification}/><MoneyCell value={row.taxableGross} bold/><MoneyCell value={row.afp}/><MoneyCell value={row.health}/><MoneyCell value={row.afc}/><MoneyCell value={row.tax}/><td className="p-2"><input disabled={payrollIsClosed(status)} type="number" min="0" value={novelties[row.workerId]?.otros_descuentos ?? ''} onChange={e => setNovelty(row.workerId, 'otros_descuentos', e.target.value)} className="w-24 rounded-lg border p-2"/></td><MoneyCell value={row.net} bold green/><td className="p-3"><button disabled={loading||!!row.calculationErrors?.length} onClick={() => emitPayroll(row)} className="rounded-lg bg-slate-900 px-2.5 py-1.5 text-[9px] font-black text-white">Liquidación</button></td></tr>)}</tbody></table></div>
    <div className="flex flex-wrap justify-end gap-2"><button disabled={loading || payrollIsClosed(status) || calculationErrors.length>0} onClick={() => save(false)} className="rounded-xl bg-slate-200 px-4 py-2.5 text-xs font-black text-slate-800 disabled:opacity-40"><Save className="mr-1 inline h-4 w-4"/>Guardar borrador</button><button disabled={loading || payrollIsClosed(status) || calculationErrors.length>0} onClick={() => save(true)} className="rounded-xl bg-emerald-800 px-4 py-2.5 text-xs font-black text-white disabled:opacity-40"><CheckCircle2 className="mr-1 inline h-4 w-4"/>Cerrar nómina mensual</button><button disabled={!savedItems.length && !payrollIsClosed(status)} className="rounded-xl bg-blue-900 px-4 py-2.5 text-xs font-black text-white disabled:opacity-40"><FileSpreadsheet className="mr-1 inline h-4 w-4"/>Emitir planillas</button></div>
    <p className="text-[10px] text-slate-500">Cerrar la nómina no carga costos automáticamente. La distribución requiere aprobar los destinos diarios en RRHH → Asignaciones y distribución de costos.</p>
  </div>;
}
function Metric({ label, value, strong }) { return <div className={`rounded-2xl border p-4 ${strong ? 'border-emerald-300 bg-emerald-50' : 'border-slate-200 bg-white'}`}><div className="text-[9px] font-black uppercase text-slate-500">{label}</div><div className={`mt-2 text-xl font-black ${strong ? 'text-emerald-900' : 'text-slate-900'}`}>{value}</div></div>; }
function MoneyCell({ value, bold, green }) { return <td className={`p-3 font-mono ${bold ? 'font-black' : 'font-bold'} ${green ? 'text-emerald-800' : ''}`}>{money(value)}</td>; }
