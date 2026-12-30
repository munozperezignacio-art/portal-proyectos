// Paralizaciones de obra: duración, monto a cobrar y plazo que aportan.
// Las fechas son 'YYYY-MM-DD' y los cálculos no dependen de la zona horaria.

export const STOPPAGE_RESPONSIBLES = ['Mandante', 'Propio', 'Clima / fuerza mayor', 'Tercero'];
export const STOPPAGE_REASONS = ['Falta entrega de terreno', 'Orden de detención del mandante o ITO', 'Interferencia no informada', 'Falta de definición o planos', 'Lluvia / clima', 'Falta de material', 'Falta de personal', 'Falla de equipo', 'Paro o bloqueo de terceros', 'Otro'];
export const STOPPAGE_SCOPES = [['obra', 'Toda la obra'], ['partida', 'Una partida'], ['cuadrilla', 'Una cuadrilla'], ['equipo', 'Un equipo']];
export const STOPPAGE_STATES = ['Registrada', 'Presentada', 'Aprobada', 'Rechazada'];
export const DEFAULT_WORKDAY_HOURS = 9;

const EPS = 1e-6;
const key = value => String(value || '').slice(0, 10);
const nextDay = (date, n = 1) => new Date(Date.parse(`${date}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const minutes = value => { const m = /^(\d{1,2}):(\d{2})/.exec(String(value || '')); return m ? Number(m[1]) * 60 + Number(m[2]) : NaN; };
const round2 = value => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

export const isWeekday = date => ![0, 6].includes(new Date(`${date}T12:00:00Z`).getUTCDay());
export const workdayChecker = (holidays = []) => { const set = new Set(holidays); return date => isWeekday(date) && !set.has(date); };

/**
 * Horas y jornada de una paralización antes de guardarla.
 * hoursForDate(date) entrega las horas de la jornada de la obra ese día (0 si no se trabaja).
 */
export function stoppageDuration({ modalidad, fecha, fecha_hasta, hora_desde, hora_hasta }, hoursForDate = () => DEFAULT_WORKDAY_HOURS, isWorkday = isWeekday) {
  const start = key(fecha);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) throw new Error('Indica la fecha de la paralización.');
  const dayHours = date => { const h = Number(hoursForDate(date)); return h > 0 ? h : 0; };
  if (modalidad === 'horas') {
    const from = minutes(hora_desde), to = minutes(hora_hasta);
    if (!Number.isFinite(from) || !Number.isFinite(to)) throw new Error('Indica la hora de inicio y de término.');
    if (to <= from) throw new Error('La hora de término debe ser posterior a la de inicio.');
    const horas = round2((to - from) / 60);
    const jornada = dayHours(start) || DEFAULT_WORKDAY_HOURS;
    return { horas, horas_jornada: round2(jornada), dias: round2(horas / jornada), fecha: start, fecha_hasta: start, jornadas: 1 };
  }
  const end = key(fecha_hasta) || start;
  if (end < start) throw new Error('La fecha de término debe ser igual o posterior a la de inicio.');
  let horas = 0, jornadas = 0;
  for (let d = start, guard = 0; d <= end; d = nextDay(d)) {
    if (++guard > 366) throw new Error('Registra como máximo un año por paralización.');
    if (!isWorkday(d)) continue;
    horas += dayHours(d) || DEFAULT_WORKDAY_HOURS; jornadas += 1;
  }
  if (!jornadas) throw new Error('El rango no incluye días hábiles de la obra.');
  return { horas: round2(horas), horas_jornada: round2(horas / jornadas), dias: jornadas, fecha: start, fecha_hasta: end, jornadas };
}

export const stoppageDays = row => {
  if (row?.dias_equivalentes != null && row.dias_equivalentes !== '') return Number(row.dias_equivalentes) || 0;
  const jornada = Number(row?.horas_jornada) || DEFAULT_WORKDAY_HOURS;
  return round2((Number(row?.horas) || 0) / jornada);
};
export const stoppageAmount = row => row?.se_cobra ? round2((Number(row.horas) || 0) * (Number(row.monto_hora) || 0)) : 0;
const grantsTerm = row => row?.estado === 'Aprobada' && Boolean(row.da_plazo);
const inReview = row => ['Registrada', 'Presentada'].includes(row?.estado);
const byDate = (a, b) => key(a.fecha).localeCompare(key(b.fecha)) || Number(a.id || 0) - Number(b.id || 0);
const resolvedAt = row => key(row.resuelto_el) || key(row.fecha_hasta) || key(row.fecha);

/** Días hábiles completos que las paralizaciones aprobadas suman al plazo: las fracciones se acumulan. */
export function grantedTermDays(rows = []) {
  const total = rows.filter(grantsTerm).reduce((sum, row) => sum + stoppageDays(row), 0);
  return { total: round2(total), whole: Math.floor(total + EPS), fraction: round2(total - Math.floor(total + EPS)) };
}

/** Mueve una fecha n días hábiles hacia adelante. Con n = 0 devuelve la misma fecha. */
export function shiftWorkdays(date, n, isWorkday = isWeekday) {
  let current = key(date);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(current)) return '';
  for (let left = Math.max(0, Math.floor(Number(n) || 0)), guard = 0; left > 0 && guard < 5000; guard++) {
    current = nextDay(current);
    if (isWorkday(current)) left -= 1;
  }
  return current;
}

/** Término vigente: la fecha original más los días hábiles completos aprobados. */
export function effectiveFinish(original, rows = [], isWorkday = isWeekday) {
  const date = key(original);
  if (!date) return '';
  return shiftWorkdays(date, grantedTermDays(rows).whole, isWorkday);
}

/**
 * Días que dejan de ser hábiles en el calendario de la obra: paralizaciones de
 * toda la obra, aprobadas y con derecho a plazo. Un día completo saca ese día;
 * las horas sueltas se acumulan y sacan el día en que completan una jornada.
 */
export function stoppageNonWorkingDays(rows = [], isWorkday = isWeekday) {
  const days = new Set();
  let pending = 0;
  rows.filter(row => grantsTerm(row) && (row.alcance || 'obra') === 'obra').sort(byDate).forEach(row => {
    const start = key(row.fecha), end = key(row.fecha_hasta) || start;
    if (row.modalidad === 'dias') {
      for (let d = start, guard = 0; d <= end && guard < 366; d = nextDay(d), guard++) if (isWorkday(d)) days.add(d);
      return;
    }
    pending += stoppageDays(row);
    if (pending + EPS >= 1 && isWorkday(start) && !days.has(start)) { days.add(start); pending -= 1; }
  });
  return [...days].sort();
}

/** Historia del plazo: cómo cada aprobación movió la fecha de término. */
export function termHistory(original, rows = [], isWorkday = isWeekday) {
  const base = key(original);
  let total = 0;
  return rows.filter(grantsTerm).sort((a, b) => resolvedAt(a).localeCompare(resolvedAt(b)) || byDate(a, b)).map(row => {
    const before = base ? shiftWorkdays(base, Math.floor(total + EPS), isWorkday) : '';
    total += stoppageDays(row);
    const after = base ? shiftWorkdays(base, Math.floor(total + EPS), isWorkday) : '';
    return { row, days: stoppageDays(row), accumulated: round2(total), before, after, moved: before !== after };
  });
}

/** Indicadores para la Bitácora y Estadísticas. cutoff limita por fecha de inicio. */
export function summarizeStoppages(rows = [], { cutoff = '', original = '', isWorkday = isWeekday } = {}) {
  const list = rows.filter(row => !cutoff || key(row.fecha) <= cutoff);
  const live = list.filter(row => row.estado !== 'Rechazada');
  const money = () => ({ CLP: 0, UF: 0 });
  const amounts = { total: money(), aprobado: money(), enRevision: money() };
  const byResponsible = new Map(), byReason = new Map();
  let hours = 0;
  live.forEach(row => {
    const h = Number(row.horas) || 0, amount = stoppageAmount(row), currency = row.moneda === 'UF' ? 'UF' : 'CLP';
    hours += h;
    byResponsible.set(row.responsable, (byResponsible.get(row.responsable) || 0) + h);
    byReason.set(row.motivo, (byReason.get(row.motivo) || 0) + h);
    amounts.total[currency] += amount;
    if (row.estado === 'Aprobada') amounts.aprobado[currency] += amount; else amounts.enRevision[currency] += amount;
  });
  Object.values(amounts).forEach(bucket => { bucket.CLP = Math.round(bucket.CLP); bucket.UF = round2(bucket.UF); });
  const granted = grantedTermDays(list);
  const reviewDays = round2(list.filter(row => inReview(row) && row.da_plazo).reduce((sum, row) => sum + stoppageDays(row), 0));
  const base = key(original);
  const ranked = map => [...map.entries()].map(([name, value]) => ({ name: name || 'Sin clasificar', hours: round2(value) })).sort((a, b) => b.hours - a.hours);
  return {
    count: live.length, rejected: list.length - live.length, hours: round2(hours),
    equivalentDays: round2(live.reduce((sum, row) => sum + stoppageDays(row), 0)),
    granted, reviewDays, amounts,
    byResponsible: ranked(byResponsible), byReason: ranked(byReason),
    original: base,
    current: base ? shiftWorkdays(base, granted.whole, isWorkday) : '',
    ifReviewApproved: base ? shiftWorkdays(base, Math.floor(granted.total + reviewDays + EPS), isWorkday) : '',
  };
}

/** Días completos de paralización (no rechazados) que la proyección no debe contar como producción cero. */
export function stoppageIdleDays(rows = [], isWorkday = isWeekday) {
  const out = [];
  rows.filter(row => row.estado !== 'Rechazada' && row.modalidad === 'dias' && ['obra', 'partida'].includes(row.alcance || 'obra')).forEach(row => {
    const start = key(row.fecha), end = key(row.fecha_hasta) || start;
    if (row.alcance === 'partida' && row.partida_id == null) return;
    for (let d = start, guard = 0; d <= end && guard < 366; d = nextDay(d), guard++) {
      if (isWorkday(d)) out.push({ id: `paralizacion-${row.id}-${d}`, fecha: d, partida_id: row.alcance === 'partida' ? row.partida_id : null, motivo: 'Paralización', detalle: row.motivo });
    }
  });
  return out;
}

export const formatStoppageMoney = (value, currency = 'CLP') => currency === 'UF'
  ? `${(Number(value) || 0).toLocaleString('es-CL', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} UF`
  : `$${Math.round(Number(value) || 0).toLocaleString('es-CL')}`;
export const formatStoppageAmounts = bucket => {
  const parts = [];
  if (bucket?.CLP) parts.push(formatStoppageMoney(bucket.CLP, 'CLP'));
  if (bucket?.UF) parts.push(formatStoppageMoney(bucket.UF, 'UF'));
  return parts.length ? parts.join(' + ') : '$0';
};
export const formatStoppageNumber = value => (Number(value) || 0).toLocaleString('es-CL', { maximumFractionDigits: 2 });
export const formatStoppageDate = date => key(date) ? key(date).split('-').reverse().join('/') : '—';
export const stoppageScopeLabel = row => row?.alcance === 'obra' || !row?.alcance ? 'Toda la obra' : `${{ partida: 'Partida', cuadrilla: 'Cuadrilla', equipo: 'Equipo' }[row.alcance] || 'Alcance'}: ${row.alcance_detalle || 'sin detalle'}`;
export function stoppageWhen(row) {
  if (row?.modalidad === 'horas') return `${formatStoppageDate(row.fecha)} · ${String(row.hora_desde || '').slice(0, 5)} a ${String(row.hora_hasta || '').slice(0, 5)}`;
  return key(row?.fecha_hasta) && key(row.fecha_hasta) !== key(row.fecha) ? `${formatStoppageDate(row.fecha)} al ${formatStoppageDate(row.fecha_hasta)} · días completos` : `${formatStoppageDate(row?.fecha)} · día completo`;
}
export function stoppageDurationLabel(row) {
  const hours = `${formatStoppageNumber(row?.horas)} h`;
  if (row?.modalidad !== 'dias') return hours;
  const days = stoppageDays(row);
  return `${formatStoppageNumber(days)} ${days === 1 ? 'día' : 'días'} (${hours})`;
}
export function stoppageTermLabel(row) {
  if (!row?.da_plazo) return 'No aplica';
  const days = stoppageDays(row), text = `+${formatStoppageNumber(days)} ${days === 1 ? 'día' : 'días'}`;
  return row.estado === 'Aprobada' ? text : row.estado === 'Rechazada' ? `${text}, rechazado` : `${text}, en revisión`;
}
