import {CHILEAN_HOLIDAYS} from './chileanHolidays.js';
const number = value => value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value)) ? Number(value) : null;
export const chargeDay = value => String(value || '').slice(0, 10);
export function equivalentDays(hours) {
  if (!Number.isFinite(hours) || hours < 0) throw Error('Las horas deben ser un número mayor o igual a cero.');
  return hours === 0 ? 0 : 1;
}
export function validateChargeRange(from, through) {
  const valid = value => /^\d{4}-\d{2}-\d{2}$/.test(value || '') && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
  if (!valid(from) || !valid(through) || from > through) throw Error('Selecciona un rango de fechas válido.');
}
export function reportHours(report) {
  const reported = number(report.horas_trabajadas);
  if (reported !== null) { if (reported < 0) throw Error(`Horas negativas en reporte ${report.id}.`); return reported; }
  if (report.reporte_datos?.unidad === 'km') throw Error(`El reporte ${report.id} tiene kilómetros, pero no horas trabajadas.`);
  const start = number(report.horometro_inicial), end = number(report.horometro_final);
  if (start === null || end === null || end < start) throw Error(`Faltan horas válidas en reporte ${report.id}.`);
  return end - start;
}
const holidays = new Set(CHILEAN_HOLIDAYS);
const nextDay = date => new Date(Date.parse(`${date}T00:00:00Z`) + 86400000).toISOString().slice(0, 10);
/** Lunes a viernes sin feriados nacionales: la misma regla de día hábil que Costos de la obra. */
export const isBusinessDay = date => { const d = new Date(`${date}T00:00:00Z`).getUTCDay(); return d !== 0 && d !== 6 && !holidays.has(date); };
/** El tarifario es solo de equipos propios: los arrendados se cargan a la obra en Costos de la obra. */
export const isRented = eq => eq?.tipo_activo === 'Arrendado';
const yes = value => value === true || value === 'si' || value === 'sí' || value === 'true';
/** Solo una falla que detuvo el equipo (marcada así o con horas fuera de servicio) pide decidir un descuento. */
export const failureStopped = failure => yes(failure?.detuvo_equipo) || (number(failure?.horas_fuera_servicio) ?? 0) > 0;
/** Días en que el equipo estuvo asignado a la obra dentro del rango; `hasta` del período es exclusivo. */
function assignedDates(periods, equipmentId, from, through, businessOnly) {
  const days = new Set();
  for (const p of periods) {
    if (String(p.equipo_id) !== equipmentId || !p.desde) continue;
    const end = p.hasta ? chargeDay(p.hasta) : null;
    for (let d = chargeDay(p.desde) > from ? chargeDay(p.desde) : from; d <= through && (!end || d < end); d = nextDay(d)) if (!businessOnly || isBusinessDay(d)) days.add(d);
  }
  return days;
}
export const CHARGE_MODES = ['depende', 'habiles', 'no_cobrar'];
/**
 * Arma el cargo a obra del período, solo con equipos propios.
 * - Días con reporte: un día por equipo y fecha con más de 0 horas.
 * - Falla: solo pide decisión si detuvo el equipo.
 * - Arrendados: quedan fuera del documento, pero un aditamento propio puede depender de uno.
 * - Equipos asignados sin ningún reporte (aditamentos): se cobran según `dependencies`
 *   (los días de su equipo principal, sus días hábiles, o nada). Sin definir, bloquean la emisión.
 * - Días hábiles sin reporte de un equipo que sí reporta: se sugiere no cobrarlos; `chargedSkipped`
 *   ({equipo: [fechas]}) cobra los que se elijan. `noUse` son los días ya marcados sin uso en Costos de la obra.
 */
export function buildWorkCharge({ company, work, from, through, equipment = [], usage = [], failures = [], periods = [], dependencies = [], noUse = [], chargedSkipped = {}, today = null }) {
  validateChargeRange(from, through);
  if (!company || !work?.nombre) throw Error('Selecciona una obra.');
  const inScope = row => row.empresa === company && row.obra_nombre === work.nombre && chargeDay(row.fecha) >= from && chargeDay(row.fecha) <= through;
  const inventory = new Map(equipment.filter(e => !e.empresa || e.empresa === company).map(e => [String(e.id), e]));
  const companyPeriods = periods.filter(p => p.empresa === company && p.desde && chargeDay(p.desde) <= through && (!p.hasta || chargeDay(p.hasta) > from));
  const ownPeriods = companyPeriods.filter(p => work.id !== undefined && String(p.obra_id) === String(work.id));
  const limit = today && today < through ? today : through;
  const days = new Map(), seen = new Set();
  for (const report of usage.filter(inScope)) {
    if (seen.has(String(report.id))) throw Error('Hay reportes repetidos en la consulta. Vuelve a consultar.');
    seen.add(String(report.id));
    const key = `${report.equipo_id}:${chargeDay(report.fecha)}`;
    const item = days.get(key) || { equipmentId: String(report.equipo_id), date: chargeDay(report.fecha), reports: [], hours: 0 };
    item.reports.push(report); item.hours += reportHours(report); days.set(key, item);
  }
  const allDays = [...days.values()].map(item => {
    const eq = inventory.get(item.equipmentId) || {}, first = item.reports[0];
    const snapshots = [...new Set(item.reports.map(r => number(r.tarifa_diaria_aplicada)).filter(v => v !== null))];
    const uf = item.reports.find(r => r.tarifa_uf)?.tarifa_uf;
    let rate = null, rateSource = '', warning = '';
    if (snapshots.length > 1) warning = 'Tarifas históricas diferentes en la misma fecha';
    else if (uf && !['UF/día', 'UF/dia'].includes(uf.unidad)) warning = 'La tarifa histórica no es diaria; requiere revisión';
    else if (snapshots.length === 1) { rate = snapshots[0]; rateSource = 'Tarifa guardada en reporte'; }
    else if (['$/día', '$/dia'].includes(eq.unidad_costo_interno) && number(eq.costo_interno) !== null) {
      rate = number(eq.costo_interno); rateSource = 'Tarifa diaria actual'; warning = 'Sin tarifa histórica: se usa la tarifa diaria actual';
    } else warning = 'Falta tarifa diaria en CLP';
    if (rate !== null && rate < 0) { rate = null; warning = 'Tarifa diaria inválida'; }
    const fraction = equivalentDays(item.hours);
    const events = failures.filter(f => inScope(f) && String(f.equipo_id) === item.equipmentId && chargeDay(f.fecha) === item.date);
    const declaredFailures = item.reports.filter(r => r.reporte_datos?.hubo_falla === true);
    const failureDetails = events.length ? events : declaredFailures.map(r => r.reporte_datos);
    const hasFailure = events.length > 0 || declaredFailures.length > 0;
    const stopped = failureDetails.some(failureStopped), failureDecision = hasFailure && stopped && fraction > 0;
    return { ...item, source: 'reporte', code: first.equipo_patente || eq.patente || item.equipmentId, description: first.equipo_tipo || eq.tipo || 'Equipo', rented: isRented(eq),
      rate, rateSource, warning, rateOptions: snapshots.length > 1 ? snapshots : null, fraction, hasFailure, failureDecision,
      failureNote: hasFailure && !stopped ? 'No detuvo el equipo: se carga completo' : '',
      discount: 0, discountConfirmed: !failureDecision, amount: fraction === 0 ? 0 : rate === null ? null : Math.round(rate * fraction),
      comments: failureDetails.map(f => [f.descripcion || 'Falla declarada en reporte', f.causa && `Causa: ${f.causa}`, number(f.horas_fuera_servicio) !== null && `Detención: ${Number(f.horas_fuera_servicio)} h`].filter(Boolean).join(' · ')).join('\n') };
  });
  // Los arrendados no entran al documento; sus días con uso siguen sirviendo a los aditamentos que dependen de ellos.
  const daily = allDays.filter(d => !d.rented);
  const reported = new Map();
  for (const d of allDays) if (!reported.has(d.equipmentId)) reported.set(d.equipmentId, d);
  const label = id => { const eq = inventory.get(id) || {}, p = ownPeriods.find(x => String(x.equipo_id) === id) || {}, r = reported.get(id);
    return { code: r?.code || eq.patente || p.equipo_patente || id, description: r?.description || eq.tipo || p.equipo_tipo || 'Equipo' }; };
  // Día sin reporte propio: toma la tarifa de la asignación a la obra y, si no hay, la tarifa diaria actual.
  const extraDay = (equipmentId, date, source, comments) => {
    const eq = inventory.get(equipmentId) || {}, period = ownPeriods.find(p => String(p.equipo_id) === equipmentId && chargeDay(p.desde) <= date && (!p.hasta || chargeDay(p.hasta) > date)) || ownPeriods.find(p => String(p.equipo_id) === equipmentId) || {};
    let rate = number(period.tarifa), rateSource = 'Tarifa de la asignación a la obra', warning = '';
    if (rate === null && ['$/día', '$/dia'].includes(eq.unidad_costo_interno) && number(eq.costo_interno) !== null) { rate = number(eq.costo_interno); rateSource = 'Tarifa diaria actual'; }
    if (rate === null) warning = period.tarifa_uf ? 'Tarifa en UF: indica la tarifa diaria en CLP' : 'Falta tarifa diaria en CLP';
    else if (rate < 0) { rate = null; warning = 'Tarifa diaria inválida'; }
    else if (rate === 0) warning = 'Tarifa $0';
    return { equipmentId, date, reports: [], hours: 0, source, ...label(equipmentId), rented: false, rate, rateSource, warning, rateOptions: null, fraction: 1,
      hasFailure: false, failureDecision: false, failureNote: '', discount: 0, discountConfirmed: true, amount: rate === null ? null : Math.round(rate), comments };
  };
  const skipped = [];
  for (const [id, first] of reported) {
    const missing = [...assignedDates(ownPeriods, id, from, limit, true)].filter(date => !days.has(`${id}:${date}`)).sort();
    if (!missing.length || first.rented) continue;
    const notes = {};
    for (const date of missing) {
      const marked = noUse.find(d => String(d.equipo_id) === id && chargeDay(d.fecha) === date && (d.obra_id === undefined || d.obra_id === null || String(d.obra_id) === String(work.id)));
      if (marked) notes[date] = `Marcado sin uso en Costos de la obra${marked.motivo ? `: ${marked.motivo}` : ''}`;
      else if (today && date === today) notes[date] = 'Es hoy: el reporte puede llegar todavía';
    }
    const charged = missing.filter(date => (chargedSkipped[id] || []).includes(date));
    for (const date of charged) daily.push(extraDay(id, date, 'sin_reporte', 'Sin reporte: se cobra por decisión al emitir el cargo'));
    // Si todos los días ya están marcados sin uso en Costos de la obra, no hay nada nuevo que decidir.
    skipped.push({ equipmentId: id, code: first.code, description: first.description, dates: missing, notes, charged, settled: missing.every(date => notes[date]?.startsWith('Marcado sin uso')) });
  }
  // Un día sin reporte que se decide cobrar también cuenta para los aditamentos que dependen de ese equipo.
  const chargedDates = id => [...allDays.filter(d => d.equipmentId === id && d.fraction > 0).map(d => d.date), ...(skipped.find(x => x.equipmentId === id)?.charged || [])].sort();
  const principalOptions = [...reported.keys()].map(id => ({ equipmentId: id, ...label(id), rented: reported.get(id).rented, days: chargedDates(id).length })).sort((a, b) => a.code.localeCompare(b.code, 'es', { numeric: true }));
  const unreported = [...new Set(ownPeriods.map(p => String(p.equipo_id)))].filter(id => !reported.has(id) && !isRented(inventory.get(id))).map(id => {
    const business = [...assignedDates(ownPeriods, id, from, limit, true)].sort();
    if (!business.length) return null;
    const eq = inventory.get(id) || {}, linked = eq.equipo_principal_id ? String(eq.equipo_principal_id) : null;
    const saved = dependencies.find(d => (!d.empresa || d.empresa === company) && (d.obra_id === undefined || String(d.obra_id) === String(work.id)) && String(d.equipo_id) === id && CHARGE_MODES.includes(d.modo));
    const config = saved ? { mode: saved.modo, principalId: saved.modo === 'depende' ? String(saved.equipo_principal_id) : null, source: saved.source || 'guardada' }
      : linked && reported.has(linked) ? { mode: 'depende', principalId: linked, source: 'horometro' } : null;
    const sample = extraDay(id, business[0], 'habiles', '');
    const sharedWorkIds = [...new Set(companyPeriods.filter(p => String(p.equipo_id) === id && String(p.obra_id) !== String(work.id)).map(p => String(p.obra_id)))];
    let dates = [];
    if (config?.mode === 'habiles') dates = business;
    if (config?.mode === 'depende') { const own = assignedDates(ownPeriods, id, from, limit, false); dates = chargedDates(config.principalId).filter(date => own.has(date)); }
    const principal = config?.mode === 'depende' ? label(config.principalId).code : '';
    for (const date of dates) daily.push({ ...extraDay(id, date, config.mode, config.mode === 'depende' ? `Sin reporte propio: se cobra los días de ${principal}` : 'Sin reporte: se cobra el día hábil asignado'), ...(config.mode === 'depende' ? { principalId: config.principalId } : {}) });
    return { equipmentId: id, ...label(id), rate: sample.rate, warning: sample.warning, businessDays: business.length, linkedPrincipalId: linked, sharedWorkIds, config, chargedDays: dates.length };
  }).filter(Boolean).sort((a, b) => a.code.localeCompare(b.code, 'es', { numeric: true }));
  daily.sort((a, b) => a.date.localeCompare(b.date) || a.equipmentId.localeCompare(b.equipmentId));
  const grouped = new Map();
  for (const day of daily) {
    const key = `${day.equipmentId}:${day.rate}`;
    const row = grouped.get(key) || { equipmentId: day.equipmentId, code: day.code, description: day.description, rate: day.rate, days: 0, hours: 0, amount: 0, warnings: new Set() };
    row.days += day.fraction; row.hours += day.hours;
    row.amount = row.amount === null || day.amount === null ? null : row.amount + day.amount;
    if (day.warning) row.warnings.add(day.warning);
    grouped.set(key, row);
  }
  const rows = [...grouped.values()].sort((a,b) => a.code.localeCompare(b.code, 'es', {numeric:true})).map(r => ({...r, warnings:[...r.warnings]}));
  const rentedIds = new Set([...allDays.filter(d => d.rented).map(d => d.equipmentId), ...ownPeriods.map(p => String(p.equipo_id)).filter(id => isRented(inventory.get(id)))]);
  const excludedRented = [...rentedIds].map(id => ({ equipmentId: id, ...label(id) })).sort((a, b) => a.code.localeCompare(b.code, 'es', { numeric: true }));
  return { company, work, from, through, rows, daily, failures: failures.filter(f => inScope(f) && !rentedIds.has(String(f.equipo_id))), unreported, principalOptions, skipped, excludedRented,
    total: rows.some(r => r.amount === null) ? null : rows.reduce((sum,r) => sum + r.amount, 0),
    hours: daily.reduce((sum,r) => sum+r.hours,0), equivalentDays: daily.reduce((sum,r)=>sum+r.fraction,0), reports: daily.reduce((sum,d)=>sum+d.reports.length,0) };
}
const dayKey = day => `${day.equipmentId}:${day.date}`;
/**
 * Lo que necesita una decisión antes de emitir, con su estado según los ajustes ya hechos:
 * tarifa faltante (una vez por equipo), tarifas distintas en un mismo día y fallas que detuvieron el equipo.
 */
export function chargeDecisions(report, edits = {}) {
  const set = (day, key) => edits[dayKey(day)]?.[key] !== undefined && edits[dayKey(day)]?.[key] !== '';
  const rates = new Map(), conflicts = [], failures = [];
  for (const day of report.daily) {
    if (day.fraction > 0 && day.rate === null) {
      if (day.rateOptions) conflicts.push({ day, resolved: set(day, 'rate') });
      else { const item = rates.get(day.equipmentId) || { equipmentId: day.equipmentId, code: day.code, description: day.description, warning: day.warning, days: [], resolved: true };
        item.days.push(day); item.resolved = item.resolved && set(day, 'rate'); rates.set(day.equipmentId, item); }
    }
    if (day.failureDecision) failures.push({ day, resolved: !!edits[dayKey(day)]?.confirmed });
  }
  const list = [...rates.values()];
  return { rates: list, conflicts, failures, pending: list.filter(x => !x.resolved).length + conflicts.filter(x => !x.resolved).length + failures.filter(x => !x.resolved).length };
}
export function reviewWorkCharge(report, edits) {
  const undefinedEquipment = (report.unreported || []).filter(u => !u.config);
  if (undefinedEquipment.length) throw Error(`Define cómo se cobra ${undefinedEquipment[0].code}${undefinedEquipment.length > 1 ? ` y ${undefinedEquipment.length - 1} equipo(s) más` : ''}, que no tiene reportes.`);
  const daily=report.daily.map(day=>{
    const edit=edits[dayKey(day)]||{};
    const rate=number(edit.rate === undefined ? day.rate : edit.rate);
    // Un equipo que depende de otro se cobra en el mismo porcentaje que el día de su equipo principal.
    const discount=number((day.principalId ? edits[`${day.principalId}:${day.date}`]?.discount : edit.discount) ?? 0);
    if(day.fraction>0 && (rate===null||rate<0))throw Error(`Revisa la tarifa de ${day.code} del ${day.date}.`);
    if(discount===null||discount<0||discount>100)throw Error(`Porcentaje a cobrar inválido para ${day.code} del ${day.date}.`);
    if(day.failureDecision&&!edit.confirmed)throw Error(`Decide el descuento por la falla de ${day.code} del ${day.date}.`);
    if(rate!==day.rate&&!String(edit.reason||'').trim())throw Error(`Indica el motivo del cambio de tarifa de ${day.code}.`);
    const gross=day.fraction===0?0:Math.round(rate);
    const discountAmount=Math.round(gross*discount/100);
    return {...day,rate,discount,discountConfirmed:true,discountAmount,gross,amount:gross-discountAmount,comments:edit.comments??day.comments,adjustmentReason:String(edit.reason||'').trim()};
  });
  const groups=new Map();
  for(const d of daily){
    const key=`${d.equipmentId}:${d.rate}`;
    const row=groups.get(key)||{equipmentId:d.equipmentId,code:d.code,description:d.description,rate:d.rate,days:0,hours:0,amount:0,discountAmount:0,warnings:[]};
    row.days+=d.fraction;row.hours+=d.hours;row.amount+=d.amount;row.discountAmount+=d.discountAmount;
    if(d.warning&&!row.warnings.includes(d.warning))row.warnings.push(d.warning);groups.set(key,row);
  }
  return {...report,daily,rows:[...groups.values()].sort((a,b)=>a.code.localeCompare(b.code,'es',{numeric:true})),total:daily.reduce((sum,d)=>sum+d.amount,0),reviewed:true};
}
/** Lee de la base todo lo que el cargo necesita. No escribe nada. */
export async function readWorkChargeData(db, options) {
  validateChargeRange(options.from, options.through);
  const pages = async (table, filter) => {
    const all = [];
    for (let offset=0; offset<100000; offset+=500) {
      const {data,error}=await filter(db.from(table).select('*').eq('empresa',options.company)).order('id').range(offset,offset+499);
      if(error) throw Error(`No se pudo consultar ${table}: ${error.message}`);
      all.push(...(data||[])); if((data||[]).length<500) return all;
    }
    throw Error('Reduce el período: no se generará una descarga incompleta.');
  };
  const byWork = q => q.eq('obra_nombre',options.work.nombre).gte('fecha',options.from).lte('fecha',options.through);
  const hasWork = options.work.id !== undefined && options.work.id !== null;
  const [usage,failures,periods]=await Promise.all([pages('maquinaria_uso_diario',byWork),pages('maquinaria_fallas',byWork),
    hasWork ? pages('maquinaria_periodos_costo',q=>q.lte('desde',options.through)) : []]);
  // La tabla de dependencias puede no existir aún en una base sin la migración: el cargo sigue funcionando sin guardar.
  let dependencies=[],dependenciesAvailable=false;
  if(hasWork){
    const saved=await db.from('maquinaria_dependencias_cobro').select('*').eq('empresa',options.company).eq('obra_id',options.work.id).order('equipo_id').range(0,999);
    if(!saved?.error){dependencies=saved?.data||[];dependenciesAvailable=true;}
  }
  // Días que alguien ya marcó sin uso en Costos de la obra: sirven de motivo al revisar los días sin reporte.
  let noUse=[];
  if(hasWork){
    const marked=await db.from('maquinaria_decisiones_costo').select('*').eq('empresa',options.company).eq('obra_id',options.work.id).eq('tipo','no_uso').gte('fecha',options.from).lte('fecha',options.through).order('fecha').range(0,999);
    if(!marked?.error)noUse=marked?.data||[];
  }
  return {...options,usage,failures,periods,dependencies,dependenciesAvailable,noUse};
}
export async function readWorkCharge(db, options) {
  return buildWorkCharge(await readWorkChargeData(db, options));
}
