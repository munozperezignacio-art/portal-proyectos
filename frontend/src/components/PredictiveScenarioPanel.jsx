import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CalendarRange, CheckCircle2, ChevronDown, CircleDollarSign, Flag, History, Info, Save, TrendingUp } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { forecastModel } from '../utils/forecastModel';
import ProductionAdvice, { ConfidenceBadge } from './ProductionAdvice';
import IdleDaysPanel from './IdleDaysPanel';
import ProjectionTrack from './ProjectionTrack';
import FutureRatePanel from './FutureRatePanel';
import CostFinishChart from './CostFinishChart';
import { RATE_MODES } from '../utils/recentProductionForecast';
import {costTotals,costStateLabel} from '../utils/costControl';
import ProjectCompletionSimulator from './ProjectCompletionSimulator';
import TargetDateProjection from './TargetDateProjection';
import {scheduledProjectedCosts} from '../utils/projectedWorkCosts';

const DAY = 86400000;
const number = value => Number(value || 0);
const money = value => new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(number(value));
const dateKey = value => String(value || '').slice(0, 10);
const validDate = value => { const date = new Date(`${dateKey(value)}T12:00:00`); return Number.isNaN(date.getTime()) ? null : date; };

export default function PredictiveScenarioPanel({ obra, user, cutoff, baselineFinish, costBudget, actualCost, costError, holidays = [],  spi, cpi, actualProgress, plannedProgress, advances = [], costs = [],  productionParts = [], simulationEquipment=[],futureCosts:registeredFutureCosts=[],projectedCosts=null,machineryActual=0,futureCostThrough, scopeLabel='Obra completa', isGlobal=true, idleDays=[], onIdleDaysChanged, bac=null, costGaps='', laborActual=0, laborStart='' }) {
  const [rateMode,setRateMode]=useState('proyectado');
  const [rateOverrides,setRateOverrides]=useState({});
  const [rateFactor,setRateFactor]=useState(100);
  const futureCosts=useMemo(()=>[...registeredFutureCosts,...scheduledProjectedCosts({items:projectedCosts,parts:productionParts,cutoff,baselineFinish,holidays})],[registeredFutureCosts,projectedCosts,productionParts,cutoff,baselineFinish,holidays]);
  const [showSimulator,setShowSimulator]=useState(false);
  const [history, setHistory] = useState([]);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [historyMessage, setHistoryMessage] = useState('');
  const build = useCallback((mode,overrides) => {
    const dates=advances.map(r=>validDate(r.fecha||r.fecha_avance||r.created_at)).filter(Boolean).sort((a,b)=>a-b);
    const historyDays=dates.length>1?Math.round((dates.at(-1)-dates[0])/DAY):0;
    const result=forecastModel({cutoff,baselineFinish:dateKey(baselineFinish),actualProgress,plannedProgress,actualCost,costBudget,holidays,costError,productionParts,reports:advances,futureCosts,machineryActual,futureCostThrough,idleDays,rateMode:mode,rateOverrides:overrides,laborActual,laborStart,costGaps});
    return {...result,productionConfidence:result.confidence,historyDays,ready:false,confidence:[advances.length>0,actualCost>0,historyDays>0,Boolean(baselineFinish),costBudget>0].filter(Boolean).length*20};
  },[advances,cutoff,baselineFinish,actualProgress,plannedProgress,actualCost,costBudget,holidays,costError,productionParts,futureCosts,machineryActual,futureCostThrough,idleDays,laborActual,laborStart,costGaps]);
  // baseModel: proyección del modelo (la que se registra en el historial).
  // model: la misma, o el escenario de rendimiento futuro que eligió el usuario.
  const comparison = useMemo(() => Object.keys(RATE_MODES).map(mode => { const m=build(mode,{}); return {mode,model:m,finish:m.finish,cost:m.baseCost}; }),[build]);
  const baseModel = comparison[0].model;
  const cleanOverrides = useMemo(() => Object.fromEntries(Object.entries(rateOverrides).filter(([,value]) => Number(value) > 0)),[rateOverrides]);
  const scenarioActive = rateMode !== 'proyectado' || Object.keys(cleanOverrides).length > 0;
  const model = useMemo(() => scenarioActive ? build(rateMode,cleanOverrides) : baseModel,[scenarioActive,build,rateMode,cleanOverrides,baseModel]);
  const company = user?.empresa || obra?.empresa || 'Obraxis';
  const loadHistory = useCallback(async () => {
    if (!obra?.id) return setHistory([]);
    const { data, error } = await supabase.from('predicciones_obra_historial').select('*').eq('empresa', company).eq('obra_id', obra.id).order('created_at', { ascending: false }).limit(12);
    if (error) setHistoryMessage(`No fue posible cargar la validación histórica: ${error.message}`); else { setHistory(data || []); setHistoryLoaded(true); }
  }, [company, obra?.id]);
  useEffect(() => { loadHistory(); }, [loadHistory]);
  const snapshotRow = (base, userId, origen) => ({ empresa: company, obra_id: obra.id, obra_nombre: obra.nombre, fecha_corte: dateKey(cutoff) || new Date().toISOString().slice(0, 10), fecha_termino_predicha: base.finish, fecha_termino_optimista: baseModel.finishRange?.optimistic || null, fecha_termino_pesimista: baseModel.finishRange?.pessimistic || null, costo_final_predicho: base.cost == null ? null : Math.max(0, number(base.cost)), spi: number(spi), cpi: number(cpi), confianza_datos: baseModel.confidence ?? 0, confianza: baseModel.productionConfidence || null, origen, modo: 'Simulación', creado_por: userId });
  const saveSnapshot = async () => {
    if (!obra?.id) return setHistoryMessage('La obra debe estar guardada antes de registrar una proyección.');
    if (!isGlobal) return setHistoryMessage('Registra la proyección con el filtro "Obra completa" para que sea comparable al cierre.');
    const { data: auth } = await supabase.auth.getUser();
    if (!auth?.user?.id) return setHistoryMessage('Debes iniciar sesión para registrar una proyección.');
    const base = baseModel.scenarios[0];
    if (!base.finish) return setHistoryMessage('Falta un término proyectado para registrar la proyección.');
    const { error } = await supabase.from('predicciones_obra_historial').insert(snapshotRow(base, auth.user.id, 'Manual'));
    setHistoryMessage(error ? (error.code === '23505' ? 'Esta proyección ya fue registrada para el mismo corte.' : `No fue posible registrar: ${error.message}`) : 'Proyección registrada y congelada para validación posterior.');
    if (!error) await loadHistory();
  };
  // Foto semanal automática: al abrir la proyección con corte de hoy y obra
  // completa, si no hay una foto automática de los últimos 7 días.
  const autoTried = useRef('');
  useEffect(() => {
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago' }).format(new Date());
    const key = `${obra?.id}:${cutoff}`;
    if (!historyLoaded || !obra?.id || !isGlobal || dateKey(cutoff) !== today || !baseModel.finish || autoTried.current === key) return;
    autoTried.current = key;
    const weekAgo = new Date(Date.parse(`${today}T12:00:00Z`) - 6 * DAY).toISOString().slice(0, 10);
    if (history.some(item => item.origen === 'Automática' && dateKey(item.fecha_corte) >= weekAgo)) return;
    (async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth?.user?.id) return;
      const { error } = await supabase.from('predicciones_obra_historial').insert(snapshotRow(baseModel.scenarios[0], auth.user.id, 'Automática'));
      if (!error) loadHistory();
    })();
  });
  const validateSnapshot = async snapshot => {
    const finish = dateKey(obra?.fecha_termino_real), closed = ['terminada', 'finalizada', 'cerrada', 'inactiva'].includes(String(obra?.estado || '').toLowerCase());
    if (!finish || !closed) return setHistoryMessage('La obra debe estar terminada y tener fecha de término real para validar.');
    if (costError || cutoff < finish) return setHistoryMessage('Para validar, seleccione un corte que cubra el término real y cargue todos los costos.');
    const { data: auth } = await supabase.auth.getUser();
    const actualCost = costs.reduce((sum, row) => sum + number(row.monto || row.monto_real), 0);
    const predictedDate = validDate(snapshot.fecha_termino_predicha), realDate = validDate(finish);
    const errorDays = predictedDate && realDate ? Math.round((realDate - predictedDate) / DAY) : null;
    const errorCost = number(snapshot.costo_final_predicho) > 0 ? (actualCost - number(snapshot.costo_final_predicho)) / number(snapshot.costo_final_predicho) * 100 : null;
    const { error } = await supabase.from('predicciones_obra_historial').update({ fecha_termino_real: finish, costo_final_real: actualCost, error_plazo_dias: errorDays, error_costo_pct: errorCost, estado_validacion: 'Validada', validado_por: auth?.user?.id || null, validada_at: new Date().toISOString() }).eq('id', snapshot.id).eq('empresa', company).eq('obra_id', obra.id);
    setHistoryMessage(error ? `No fue posible validar: ${error.message}` : 'Predicción validada contra el resultado real de la obra.');
    if (!error) await loadHistory();
  };
  const maxCash = Math.max(1, ...model.cashflow.map(item => item.amount));
  const totals=costTotals([...costs,...futureCosts.filter(c=>model.finish&&c.fecha<=model.finish)],cutoff);
  const fmtDate = value => value ? new Date(`${dateKey(value)}T12:00:00`).toLocaleDateString('es-CL') : '—';
  const delayText = days => days == null ? 'Sin término programado' : days > 0 ? `${days} días hábiles de atraso` : days < 0 ? `${-days} días hábiles de adelanto` : 'En el plazo programado';
  const signed = days => days > 0 ? `+${days}` : `${days}`;
  const notices = [model.scheduleWarning, model.calendarWarning, ...(model.production?.warnings || [])].filter(Boolean);
  const pendingDriver = model.driver && model.driver.remaining > 0 ? model.driver : null;
  // El deslizador aplica el mismo porcentaje al ritmo del modelo de cada partida pendiente.
  const applyFactor = value => { setRateFactor(value); setRateMode('proyectado'); setRateOverrides(value === 100 ? {} : Object.fromEntries((baseModel.production?.rows || []).filter(row => row.remaining > 0 && row.modelRate > 0).map(row => [row.id, String(Math.round(row.modelRate * value) / 100)]))); };
  const sale = Number(bac) > 0 ? Number(bac) : null;
  const projectedResult = sale != null && model.baseCost != null ? sale - model.baseCost : null;
  const projectedMargin = projectedResult != null ? projectedResult / sale * 100 : null;
  const budgetMarginPct = Number(obra?.margen_presupuestado_pct);
  const costReason = model.baseCost != null ? '' : model.costWarning || 'Faltan datos para estimar el costo.';
  return <div className="space-y-5">
    <section aria-label="Resumen de la proyección" className="grid gap-3 lg:grid-cols-3">
      <Headline label={`Fecha de término proyectada · ${scopeLabel}`} value={model.finish ? fmtDate(model.finish) : 'Sin datos suficientes'} alert={model.delay > 0}
        lines={[model.finish && model.finishRange?.optimistic ? `Rango probable: ${fmtDate(model.finishRange.optimistic)} a ${fmtDate(model.finishRange.pessimistic)}` : '', baselineFinish ? `Programado: ${fmtDate(baselineFinish)} · ${delayText(model.delay)}` : 'Sin término programado']}/>
      <Headline label="Costo proyectado al término" value={model.baseCost != null ? money(model.baseCost) : 'No calculable todavía'} alert={model.overrun > 0}
        lines={model.baseCost != null ? [`Gastado al corte: ${money(actualCost)} · falta gastar: ${money(model.baseCost - actualCost)}`, costBudget > 0 ? `Costo objetivo: ${money(costBudget)} · ${model.baseCost > costBudget ? `${money(model.baseCost - costBudget)} sobre el objetivo` : `${money(costBudget - model.baseCost)} bajo el objetivo`}` : 'Sin costo objetivo: falta el margen presupuestado'] : [costReason]}/>
      <Headline label="Resultado proyectado al término" value={projectedResult != null ? money(projectedResult) : 'No calculable todavía'} alert={projectedResult != null && projectedResult < 0}
        lines={projectedResult != null ? [`Venta contratada: ${money(sale)} · margen ${projectedMargin.toFixed(1)}%`, Number.isFinite(budgetMarginPct) && obra?.margen_presupuestado_pct != null && obra?.margen_presupuestado_pct !== '' ? `Margen presupuestado: ${budgetMarginPct}% (${(projectedMargin - budgetMarginPct) >= 0 ? '+' : ''}${(projectedMargin - budgetMarginPct).toFixed(1)} puntos)` : ''] : [sale == null ? 'Falta la venta contratada de las partidas.' : 'Requiere el costo proyectado.']}/>
    </section>
    {scenarioActive && <p role="status" className="rounded-xl border border-indigo-300 bg-indigo-50 p-3 text-xs font-bold text-indigo-950">Estás viendo un escenario con tu supuesto de rendimiento futuro ({Object.keys(cleanOverrides).length ? 'rendimientos ingresados por ti' : RATE_MODES[rateMode]}). El registro histórico guarda siempre la proyección del modelo.</p>}
    {model.costNotices?.length > 0 && model.baseCost != null && <ul className="list-disc space-y-1 rounded-xl border border-amber-200 bg-amber-50 p-3 pl-7 text-xs text-amber-950">{model.costNotices.map(text => <li key={text}>{text}</li>)}</ul>}
    <FutureRatePanel rows={model.production?.rows || []} mode={rateMode} overrides={rateOverrides} onMode={mode => { setRateMode(mode); setRateOverrides({}); setRateFactor(100); }} onOverride={(id,value) => setRateOverrides(current => ({...current,[id]:value}))} onReset={() => { setRateMode('proyectado'); setRateOverrides({}); setRateFactor(100); }} comparison={comparison} factor={rateFactor} onFactor={applyFactor}/>
    <CostFinishChart costs={costs} cutoff={cutoff} actualCost={actualCost} base={baseModel} scenario={scenarioActive ? model : null} costBudget={costBudget} baselineFinish={dateKey(baselineFinish)}/>
    <section className={`rounded-2xl border-2 p-5 ${model.delay > 0 ? 'border-rose-200 bg-rose-50/60' : 'border-indigo-200 bg-indigo-50/60'}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><p className="text-[10px] font-black uppercase tracking-wider text-slate-500">Plazo · {scopeLabel}</p><p className="mt-1 text-sm font-black text-slate-900">Qué sostiene la fecha de término</p></div>
        <div className="text-right"><p className="text-[10px] font-black uppercase text-slate-500">Confianza</p><div className="mt-1"><ConfidenceBadge value={model.productionConfidence}/></div><p className="mt-2 text-[10px] text-slate-500">{advances.length} avances · {model.historyDays} días de historial</p></div>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <Metric icon={CalendarRange} label="Término programado" value={baselineFinish ? fmtDate(baselineFinish) : 'Sin fecha programada'}/>
        <Metric icon={Flag} label="Contra el programa" value={delayText(model.delay)} alert={model.delay > 0} detail={model.delayRange ? `Rango: ${signed(model.delayRange.optimistic)} a ${signed(model.delayRange.pessimistic)} días hábiles (+ atraso, − adelanto)` : ''}/>
        <Metric icon={TrendingUp} label="Partida que manda el término" value={pendingDriver ? pendingDriver.name : 'Sin partidas pendientes'} detail={pendingDriver ? `${pendingDriver.basisLabel} · termina ${fmtDate(pendingDriver.finish)}` : ''}/>
      </div>
      {notices.length > 0 && <details className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950"><summary className="cursor-pointer font-bold">{notices.length} aviso(s) sobre los datos usados</summary><ul className="mt-2 list-disc space-y-1 pl-5">{notices.map(text => <li key={text}>{text}</li>)}</ul></details>}
    </section>
    <IdleDaysPanel obra={obra} user={user} cutoff={cutoff} stale={model.production?.stale || []} parts={productionParts} idleDays={idleDays} onChanged={onIdleDaysChanged}/>
    <ProductionAdvice parts={productionParts} reports={advances} costs={costs} cutoff={cutoff} baselineFinish={dateKey(baselineFinish)} holidays={holidays} costError={costError} idleDays={idleDays} rateMode={rateMode} rateOverrides={cleanOverrides}/>
    <ProjectionTrack parts={productionParts} reports={advances} cutoff={cutoff} holidays={holidays} idleDays={idleDays} baselineFinish={dateKey(baselineFinish)}/>
    <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
      <h4 className="text-xs font-black uppercase text-slate-900">Costo al término</h4>
      <div className="grid gap-3 sm:grid-cols-3"><Metric icon={CircleDollarSign} label="Costo previsto al término" value={model.baseCost==null ? 'No calculable todavía' : money(model.baseCost)}/><Metric icon={CircleDollarSign} label="Sobrecosto estimado" value={model.overrun == null ? (!(costBudget>0) ? 'Falta presupuesto de costos' : 'Pendiente de costos reales') : money(model.overrun)} alert={model.overrun > 0}/><Metric icon={CircleDollarSign} label="Costo objetivo (margen presupuestado)" value={costBudget==null?'Margen pendiente':money(costBudget)}/></div>
      <div className="grid gap-3 sm:grid-cols-3">{Object.keys(costStateLabel).map(state=><Metric key={state} icon={CircleDollarSign} label={costStateLabel[state]} value={costError?'Carga incompleta':money(totals[state])}/>)}</div>
      {model.costBreakdown && <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-700"><p className="font-black text-slate-900">Cómo se compone el costo que falta ({money(model.costBreakdown.remaining)})</p><ul className="mt-2 list-disc space-y-1 pl-5">
        {model.costBreakdown.laborDaily != null && <li>Mano de obra: {money(model.costBreakdown.laborDaily)} por jornada (promedio pagado hasta el corte) × {model.duration} jornadas que faltan = <b>{money(model.costBreakdown.laborDaily * model.duration)}</b>.</li>}
        <li>Maquinaria asignada hasta el término: <b>{money(model.costBreakdown.futureMachinery)}</b> (tarifa diaria de cada equipo por las jornadas que faltan).</li>
        <li>Total de mano de obra y otros costos futuros: <b>{money(model.costBreakdown.futureOther)}</b>{model.costBreakdown.laborDaily != null ? ' (lo que no es mano de obra se proyecta según el avance que falta)' : ' (proyectado según el avance que falta)'}.</li>
      </ul></div>}
      {model.cashflow.length>0 ? <div><p className="text-[10px] text-slate-500">Flujo de costo restante: reparto por días hábiles de cada mes hasta el término probable. No representa compromisos de pago.</p><div className="mt-3 flex h-44 items-end gap-2 border-b border-slate-200 px-2">{model.cashflow.map(item => <div key={item.month} className="flex h-full flex-1 flex-col justify-end"><div title={`${item.month}: ${money(item.amount)}`} className="min-h-1 rounded-t bg-indigo-700" style={{ height: `${Math.max(4, item.amount / maxCash * 100)}%` }}/><p className="mt-1 text-center text-[8px] font-bold text-slate-500">{item.month}</p></div>)}</div></div> : <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600">{model.costWarning || 'No hay costo pendiente por distribuir.'}</p>}
    </section>
    <Collapsible title="Proyectar a una fecha objetivo" subtitle="Qué ritmo, venta y costo implica terminar en una fecha que tú eliges.">
      <TargetDateProjection key={`${obra?.id}:${cutoff}:${scopeLabel}`} parts={productionParts} reports={advances} cutoff={cutoff} baselineFinish={dateKey(baselineFinish)} holidays={holidays} actualCost={actualCost} costError={costError} futureCosts={futureCosts} costBudget={costBudget} budgetMargin={obra.margen_presupuestado_pct} futureCostThrough={futureCostThrough} machineryActual={machineryActual} idleDays={idleDays}/>
    </Collapsible>
    <Collapsible title="Simulador de término" subtitle="Fechas, calendario, rendimientos, equipos y costos futuros editables. No modifica datos." onToggle={setShowSimulator}>
      {showSimulator&&<ProjectCompletionSimulator key={JSON.stringify([obra?.id,user?.empresa,cutoff,actualCost,productionParts.map(p=>[p.id,p.partida,p.quantity]),advances.map(r=>[r.id,r.cantidad,r.fecha||r.fecha_avance||r.created_at])])} cutoff={cutoff} baselineFinish={baselineFinish} actualCost={actualCost} costError={costError} costBudget={costBudget} holidays={holidays} productionParts={productionParts} advances={advances} costs={costs} equipment={simulationEquipment} futureCosts={futureCosts.filter(c=>c.categoria_proyeccion!=='Costos proyectados de partidas')} projectedCosts={projectedCosts} machineryActual={machineryActual} useWorkBaseline scopeLabel={scopeLabel}/>}
    </Collapsible>
    <Collapsible title="Registro de proyecciones y validación al cierre" subtitle="Se guarda una foto automática por semana; al cerrar la obra se mide el error real.">
      <RetrospectiveValidation history={history} message={historyMessage} onSave={saveSnapshot} onValidate={validateSnapshot}/>
    </Collapsible>
    <details className="rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-700"><summary className="flex cursor-pointer items-center gap-2 font-bold"><Info className="h-4 w-4 text-indigo-800"/>Cómo se calcula</summary><div className="mt-3 space-y-2">
      <p><b>Ritmo de cada partida:</b> promedio de toda su producción, con más peso a lo reciente (lo de hace 10 jornadas pesa la mitad). Un reporte que acumula varios días se reparte entre esos días, y los días sin trabajo registrados no cuentan como cero.</p>
      <p><b>Plan:</b> si la partida tiene rendimiento planificado o fechas programadas, se mezcla con el historial según la evidencia (el plan vale como 5 jornadas). Sin avances se usa el plan, y sin plan se supone que la partida termina dentro del plazo de la obra (confianza baja).</p>
      <p><b>Término de la obra:</b> el más tardío de las partidas, respetando inicio programado y dependencias FS/SS. Una partida con datos inválidos queda fuera y se avisa, pero no anula la fecha. Una dependencia circular o inexistente se ignora con aviso.</p>
      <p><b>Rango:</b> optimista y pesimista (≈ percentiles 20 y 80) según la variabilidad de la producción diaria y la cantidad de evidencia de cada partida. No es una garantía: no nivela recursos compartidos.</p>
      <p><b>Costo:</b> incluye confirmados y pendientes de confirmar. La maquinaria futura se calcula por jornadas asignadas hasta el término (la UF futura se estima con el último valor cargado). La mano de obra futura es el gasto diario promedio por las jornadas que faltan, así que un rendimiento menor la encarece. Otros costos usan los importes futuros registrados o, si no existen, se extrapolan según avance. No registres la misma tarifa como gasto manual.</p>
    </div></details>
  </div>;
}

function Collapsible({ title, subtitle, children, onToggle }) {
  const [open, setOpen] = useState(false);
  return <section className="rounded-2xl border border-slate-200 bg-white">
    <button type="button" aria-expanded={open} onClick={() => { setOpen(!open); onToggle?.(!open); }} className="flex w-full items-center justify-between gap-3 p-4 text-left"><div><h4 className="font-black text-indigo-950">{title}</h4><p className="mt-1 text-xs text-slate-600">{subtitle}</p></div><ChevronDown className={`h-5 w-5 shrink-0 text-slate-500 transition ${open ? 'rotate-180' : ''}`}/></button>
    {open && <div className="border-t p-4">{children}</div>}
  </section>;
}

function Headline({ label, value, lines = [], alert = false }) { return <div className={`rounded-2xl border-2 p-5 ${alert ? 'border-rose-300 bg-rose-50' : 'border-indigo-200 bg-indigo-50/60'}`}><p className="text-[10px] font-black uppercase tracking-wider text-slate-500">{label}</p><p className={`mt-1 text-2xl font-black sm:text-3xl ${alert ? 'text-rose-800' : 'text-indigo-950'}`}>{value}</p>{lines.filter(Boolean).map(text => <p key={text} className="mt-1 text-xs text-slate-700">{text}</p>)}</div>; }
function Metric({ icon: Icon, label, value, alert = false, detail = '' }) { return <div className={`rounded-2xl border p-4 ${alert ? 'border-rose-200 bg-rose-50' : 'border-slate-200 bg-white'}`}><Icon className={`h-4 w-4 ${alert ? 'text-rose-700' : 'text-indigo-800'}`}/><p className="mt-3 text-[9px] font-black uppercase text-slate-500">{label}</p><p className={`mt-1 text-base font-black ${alert ? 'text-rose-800' : 'text-slate-900'}`}>{value}</p>{detail && <p className="mt-1 text-[10px] text-slate-500">{detail}</p>}</div>; }
function RetrospectiveValidation({ history, message, onSave, onValidate }) { return <section className="rounded-2xl border bg-white p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div className="flex items-start gap-3"><History className="mt-0.5 h-5 w-5 text-indigo-800"/><div><h4 className="text-xs font-black uppercase text-slate-900">Validación retrospectiva</h4><p className="mt-1 text-[10px] text-slate-500">Congela la proyección (una foto automática por semana o manual) y, al cerrar la obra, mide el error de plazo y costo.</p></div></div><button type="button" onClick={onSave} className="flex items-center gap-2 rounded-xl bg-indigo-900 px-3 py-2 text-xs font-black text-white"><Save className="h-4 w-4"/>Registrar proyección</button></div>{message && <p className="mt-3 rounded-xl bg-blue-50 p-3 text-[11px] font-bold text-blue-900">{message}</p>}<div className="mt-4 overflow-x-auto"><table className="w-full min-w-[900px] text-left text-xs"><thead className="border-b bg-slate-50 text-[9px] uppercase text-slate-500"><tr><th className="p-3">Corte</th><th className="p-3">Origen</th><th className="p-3">Término previsto</th><th className="p-3">Rango</th><th className="p-3 text-right">Costo previsto</th><th className="p-3 text-right">Error plazo</th><th className="p-3 text-right">Error costo</th><th className="p-3 text-right">Estado</th></tr></thead><tbody>{history.map(item => <tr key={item.id} className="border-b last:border-0"><td className="p-3">{new Date(`${item.fecha_corte}T12:00:00`).toLocaleDateString('es-CL')}</td><td className="p-3"><span className="rounded-full bg-slate-100 px-2 py-1 text-[9px] font-black">{item.origen || 'Manual'}</span></td><td className="p-3">{new Date(`${item.fecha_termino_predicha}T12:00:00`).toLocaleDateString('es-CL')}</td><td className="p-3 text-[10px] text-slate-500">{item.fecha_termino_optimista && item.fecha_termino_pesimista ? `${new Date(`${item.fecha_termino_optimista}T12:00:00`).toLocaleDateString('es-CL')} a ${new Date(`${item.fecha_termino_pesimista}T12:00:00`).toLocaleDateString('es-CL')}` : '—'}</td><td className="p-3 text-right">{item.costo_final_predicho == null ? 'Sin costo' : money(item.costo_final_predicho)}</td><td className="p-3 text-right">{item.error_plazo_dias == null ? 'Pendiente' : `${item.error_plazo_dias > 0 ? '+' : ''}${item.error_plazo_dias} días`}</td><td className="p-3 text-right">{item.error_costo_pct == null ? 'Pendiente' : `${number(item.error_costo_pct).toFixed(1)}%`}</td><td className="p-3 text-right">{item.estado_validacion === 'Validada' ? <span className="inline-flex items-center gap-1 text-emerald-700"><CheckCircle2 className="h-4 w-4"/>Validada</span> : <button type="button" onClick={() => onValidate(item)} className="rounded-lg bg-amber-100 px-2 py-1 text-[9px] font-black text-amber-900">Validar al cierre</button>}</td></tr>)}</tbody></table>{!history.length && <p className="p-5 text-center text-xs text-slate-500">Aún no hay proyecciones congeladas para esta obra.</p>}</div></section>; }
