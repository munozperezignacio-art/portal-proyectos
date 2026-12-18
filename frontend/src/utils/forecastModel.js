import { calendarTimeline } from './sCurveTimeline.js';
import { recentProductionForecast } from './recentProductionForecast.js';

export function forecastModel({ cutoff, baselineFinish, actualProgress, plannedProgress, actualCost, costBudget, holidays = [], costError = '', productionParts, reports=[], futureCosts, machineryActual=0,futureCostThrough, idleDays=[], rateMode='proyectado', rateOverrides={}, laborActual=0, laborStart='', costGaps='' }) {
  const production=productionParts ? recentProductionForecast({parts:productionParts,reports,cutoff,holidays,idleDays,baselineFinish,rateMode,rateOverrides}) : null;
  const holidaySet = new Set(holidays);
  const workday = date => ![0,6].includes(new Date(`${date}T12:00:00Z`).getUTCDay()) && !holidaySet.has(date);
  const daysBetween = (a,b) => calendarTimeline(a,b).slice(1).filter(d => workday(d.dateStr)).length;
  // Jornadas hábiles de atraso (+) o adelanto (−) respecto del término programado.
  const signedDays = (base,date) => !base||!date ? null : date>=base ? daysBetween(base,date) : -daysBetween(date,base);
  const progress = Math.max(0,Math.min(1,Number(actualProgress)/100));
  const spi = Number(plannedProgress)>0 ? Number(actualProgress)/Number(plannedProgress) : null;
  const pendingPlan = daysBetween(cutoff,baselineFinish);
  const plannedFraction=Math.max(0,Math.min(1,Number(plannedProgress)/100));
  // El plazo restante debe cubrir la fracción REAL pendiente, no solo la programada.
  const duration = production ? production.duration : progress>=1 ? 0 : spi>0 && pendingPlan>0 && plannedFraction<1
    ? Math.ceil(pendingPlan*(1-progress)/(1-plannedFraction)/spi) : null;
  let finish = duration === 0 ? cutoff : null;
  if (duration>0 && duration<=5200) {
    const date = new Date(`${cutoff}T12:00:00Z`); let pending=duration;
    while(pending>0) { date.setUTCDate(date.getUTCDate()+1); const key=date.toISOString().slice(0,10); if(workday(key))pending--; }
    finish=date.toISOString().slice(0,10);
  }
  if(production)finish=production.finish;
  const cpi = !costError && costBudget>0 && actualCost>0 && progress>0 ? costBudget*progress/actualCost : null;
  // EAC at current cost/physical-progress rate does not require a comparison budget.
  let laborDaily=null,futureMachinery=null,futureOther=null,machineryDaysWithoutRate=0;
  let baseCost = !costError && actualCost>0 && progress>0 ? Math.round(actualCost/progress) : null;
  if(futureCosts&&finish&&!costError){
    const future=futureCosts.filter(c=>c.fecha>cutoff&&c.fecha<=finish);
    const machines=future.filter(c=>c.categoria_proyeccion==='Uso diario de maquinaria');
    const other=future.filter(c=>c.categoria_proyeccion!=='Uso diario de maquinaria');
    const otherActual=Math.max(0,actualCost-machineryActual);
    const registeredOther=other.reduce((s,c)=>s+(Number(c.monto)||0),0);
    // La mano de obra es un costo de TIEMPO: si el rendimiento futuro es menor,
    // la cuadrilla se paga más jornadas. Se proyecta como gasto diario × jornadas
    // restantes. El resto (materiales, facturas) se proyecta según el avance.
    const labor=Math.max(0,Math.min(otherActual,Number(laborActual)||0));
    const laborDays=labor>0&&laborStart&&laborStart<=cutoff?daysBetween(laborStart,cutoff)+(workday(laborStart)?1:0):0;
    laborDaily=laborDays>0?labor/laborDays:null;
    const byProgress=progress>0?(otherActual-(laborDaily!=null?labor:0))*(1-progress)/progress:null;
    const extrapolatedOther=laborDaily!=null&&duration!=null?laborDaily*duration+(byProgress||0):progress>0?otherActual*(1-progress)/progress:null;
    // A newly connected partida tariff is not proof that all future payroll is covered.
    const remainingOther=other.some(c=>c.categoria_proyeccion==='Costos proyectados de partidas')?Math.max(registeredOther,extrapolatedOther||0):other.length?registeredOther:extrapolatedOther;
    futureMachinery=machines.reduce((s,c)=>s+(Number(c.monto)||0),0);
    machineryDaysWithoutRate=machines.filter(c=>c.monto==null).length;
    futureOther=remainingOther;
    baseCost=remainingOther!=null?Math.round(actualCost+remainingOther+futureMachinery):null;
  }
  if(futureCostThrough&&finish>futureCostThrough)baseCost=null;
  const remainingCost = baseCost == null ? null : Math.max(0,baseCost-actualCost);
  const monthDays = new Map();
  if (finish && remainingCost != null) calendarTimeline(cutoff,finish).slice(1).filter(d=>workday(d.dateStr)).forEach(d=>monthDays.set(d.dateStr.slice(0,7),(monthDays.get(d.dateStr.slice(0,7))||0)+1));
  const totalDays=[...monthDays.values()].reduce((s,n)=>s+n,0);
  const dated=new Map();
  if(remainingCost!=null)for(const c of futureCosts||[])if(c.fecha>cutoff&&c.fecha<=finish){const month=c.fecha.slice(0,7);dated.set(month,(dated.get(month)||0)+(Number(c.monto)||0));if(!monthDays.has(month))monthDays.set(month,0);}
  const residual=Math.max(0,(remainingCost||0)-[...dated.values()].reduce((s,n)=>s+n,0));
  const cashflow=[...monthDays].sort(([a],[b])=>a.localeCompare(b)).map(([month,days])=>({month,amount:(dated.get(month)||0)+(totalDays?Math.floor(residual*days/totalDays):0),days}));
  if(cashflow.length)cashflow.at(-1).amount+=remainingCost-cashflow.reduce((s,m)=>s+m.amount,0);
  const coveredYears = new Set(holidays.map(d=>d.slice(0,4)));
  const missingCalendarYears = finish ? [...new Set(calendarTimeline(cutoff,finish).map(d=>d.dateStr.slice(0,4)))].filter(y=>!coveredYears.has(y)) : [];
  const calendarWarning = missingCalendarYears.length ? `Fecha referencial: se excluyen fines de semana y los feriados cargados. Falta validar los feriados de ${missingCalendarYears.join(', ')}; la fecha y el reparto mensual pueden variar.` : '';
  const excludedPending=production?production.unresolved.filter(r=>r.remaining>0):[];
  const scheduleWarning = production ? !production.rows.length ? 'No hay partidas ejecutables para proyectar.' : !production.finish ? 'Ninguna partida tiene datos suficientes para proyectar: registre avances o rendimientos planificados.' : [
    excludedPending.length ? `${excludedPending.length} partida(s) quedan fuera del término global por falta de datos: ${excludedPending.map(r=>r.name).join(', ')}.` : '',
    production.assumed.length ? `${production.assumed.length} partida(s) sin avances ni rendimiento planificado se suponen dentro del plazo de la obra.` : '',
    production.planned.length ? `${production.planned.length} partida(s) usan solo el rendimiento planificado, todavía sin ejecución.` : '',
  ].filter(Boolean).join(' ') : finish ? '' : !baselineFinish ? 'Falta la fecha de término programada de la obra.' : !(spi>0) ? 'Falta avance real o avance programado al corte para extrapolar el plazo.' : pendingPlan<=0 || plannedFraction>=1 ? 'La programación ya no tiene plazo o producción pendiente. Usa el simulador por cantidades y rendimientos para estimar el término real.' : 'El horizonte calculado excede el límite de la proyección.';
  const costNotices=[costGaps,machineryDaysWithoutRate?`${machineryDaysWithoutRate} jornada(s) futuras de maquinaria no tienen tarifa y se cuentan en $0.`:''].filter(Boolean);
  const costWarning = costError ? `No se puede calcular el costo: ${costError}.` : !(actualCost>0) ? 'Aún no hay costos reales aprobados al corte. La proyección de plazo sí está disponible; el costo al término y el flujo se habilitarán al registrar costos.' : !(progress>0) ? 'Falta avance real para estimar el costo al término.' : '';
  const finishRange=production?production.finishRange:{optimistic:finish,likely:finish,pessimistic:finish};
  return { spi,cpi,baseCost,costNotices,costBreakdown:baseCost==null?null:{actual:actualCost,laborDaily,futureMachinery,futureOther,remaining:Math.max(0,baseCost-actualCost)},finish,finishRange,confidence:production?.confidence??null,driver:production?.driver??null,duration,cashflow,calendarWarning,scheduleWarning,costWarning,production,
    delayRange: finishRange.optimistic&&finishRange.pessimistic&&baselineFinish ? {optimistic:signedDays(baselineFinish,finishRange.optimistic),pessimistic:signedDays(baselineFinish,finishRange.pessimistic)} : null,
    delay: finish ? signedDays(baselineFinish,finish) : null,
    overrun:baseCost==null || !(costBudget>0)?null:Math.max(0,baseCost-costBudget),
    milestoneRisk:spi==null?'Sin base':spi<.9?'Alto':spi<1?'Medio':'Bajo',
    scenarios:[{name:'Continuidad del ritmo actual',finish,cost:baseCost,tone:'blue'}] };
}
