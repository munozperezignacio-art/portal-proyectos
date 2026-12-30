// Paralizaciones de obra: duración, monto a cobrar y plazo que aportan.
// Las fechas son 'YYYY-MM-DD' y los cálculos no dependen de la zona horaria.

import { scheduleForDate } from './weeklyWorkSchedule.js';

export const STOPPAGE_RESPONSIBLES = ['Mandante', 'Propio', 'Clima / fuerza mayor', 'Tercero'];
export const STOPPAGE_REASONS = ['Falta entrega de terreno', 'Orden de detención del mandante o ITO', 'Interferencia no informada', 'Falta de definición o planos', 'Lluvia / clima', 'Falta de material', 'Falta de personal', 'Falla de equipo', 'Paro o bloqueo de terceros', 'Otro'];
export const STOPPAGE_SCOPES = [['obra', 'Toda la obra'], ['partida', 'Una partida'], ['cuadrilla', 'Una cuadrilla'], ['equipo', 'Un equipo']];
export const STOPPAGE_STATES = ['Registrada', 'Presentada', 'Aprobada', 'Rechazada'];
export const DEFAULT_WORKDAY_HOURS = 9;

const EPS = 1e-6;
const key = value => String(value || '').slice(0, 10);
const nextDay = (date, n = 1) => new Date(Date.parse(`${date}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const round2 = value => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

export const isWeekday = date => ![0, 6].includes(new Date(`${date}T12:00:00Z`).getUTCDay());
export const workdayChecker = (holidays = []) => { const set = new Set(holidays); return date => isWeekday(date) && !set.has(date); };

const overlap = (a, b, c, d) => Math.max(0, Math.min(b, d) - Math.max(a, c));
const clock = value => { const m = /^([01]?\d|2[0-3]):([0-5]\d)/.exec(String(value || '')); return m ? Number(m[1]) * 60 + Number(m[2]) : NaN; };
const hhmm = value => `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`;
const windowHours = w => (w.end - w.start - (w.breakEnd > w.breakStart ? w.breakEnd - w.breakStart : 0)) / 60;

/** Jornada de 08:00 con una hora de colación a las 13:00, para obras sin horario semanal configurado. */
export function defaultWorkWindow(hours = DEFAULT_WORKDAY_HOURS) {
  const total = Math.round((Number(hours) > 0 ? Number(hours) : DEFAULT_WORKDAY_HOURS) * 60);
  return total > 300 ? { start: 480, end: 540 + total, breakStart: 780, breakEnd: 840 } : { start: 480, end: 480 + total, breakStart: 0, breakEnd: 0 };
}

/**
 * Jornada de la obra por fecha: date => { start, end, breakStart, breakEnd } en minutos, o null si ese día no se trabaja.
 * scheduleFor(date) entrega el día del horario semanal de la obra ({ active, start, end, breakStart, breakEnd }) o null
 * si la obra no lo tiene configurado; en ese caso se usa la jornada ordinaria en los días hábiles.
 */
export function workWindowFor(scheduleFor = () => null, isWorkday = isWeekday, ordinaryHours = DEFAULT_WORKDAY_HOURS) {
  return date => {
    const day = scheduleFor(date);
    if (!day) return isWorkday(date) ? defaultWorkWindow(ordinaryHours) : null;
    // Un feriado no se trabaja aunque el horario semanal marque ese día de la semana.
    if (!day.active || (isWeekday(date) && !isWorkday(date))) return null;
    const start = clock(day.start), end = clock(day.end);
    if (!(end > start)) return null;
    const breakStart = clock(day.breakStart), breakEnd = clock(day.breakEnd);
    return breakEnd > breakStart ? { start, end, breakStart, breakEnd } : { start, end, breakStart: 0, breakEnd: 0 };
  };
}
/** Jornada por fecha de una obra: su horario semanal vigente o, si no tiene, la jornada ordinaria en días hábiles. */
export const obraWorkWindow = (obra, isWorkday = isWeekday) => workWindowFor(date => scheduleForDate(obra, date), isWorkday, obra?.jornada_ordinaria_horas);
export const workWindowLabel = w => w ? `${hhmm(w.start)} a ${hhmm(w.end)}${w.breakEnd > w.breakStart ? `, colación ${hhmm(w.breakStart)} a ${hhmm(w.breakEnd)}` : ''}` : '';
export const workWindowBounds = w => w ? { start: hhmm(w.start), end: hhmm(w.end) } : { start: '08:00', end: '18:00' };

/** Horas de jornada que un tramo [desde, hasta] ocupa cada día: [{ date, hours, dayHours, fraction }]. */
function spanDays(start, end, from, to, windowForDate) {
  const out = [];
  for (let d = start, guard = 0; d <= end; d = nextDay(d)) {
    if (++guard > 366) throw new Error('Registra como máximo un año por paralización.');
    const w = windowForDate(d);
    if (!w) continue;
    const a = d === start ? from : 0, b = d === end ? to : 1440;
    const worked = (overlap(a, b, w.start, w.end) - overlap(a, b, w.breakStart, w.breakEnd)) / 60, dayHours = windowHours(w);
    if (worked > EPS && dayHours > 0) out.push({ date: d, hours: worked, dayHours, fraction: Math.min(1, worked / dayHours) });
  }
  return out;
}

/**
 * Horas y jornada de una paralización antes de guardarla, desde (fecha y hora) hasta (fecha y hora).
 * Solo cuentan las horas que caen dentro de la jornada de la obra de cada día (windowForDate), sin la colación.
 * Un tramo dentro del mismo día se guarda como 'horas'; uno que cruza días, como 'dias'.
 */
export function stoppageDuration({ fecha, fecha_hasta, hora_desde, hora_hasta }, windowForDate = workWindowFor()) {
  const start = key(fecha), end = key(fecha_hasta) || start;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) throw new Error('Indica la fecha de inicio de la paralización.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(end)) throw new Error('Indica la fecha de término de la paralización.');
  const from = clock(hora_desde), to = clock(hora_hasta);
  if (!Number.isFinite(from) || !Number.isFinite(to)) throw new Error('Indica la hora de inicio y de término.');
  if (end < start || (end === start && to <= from)) throw new Error('El término debe ser posterior al inicio.');
  const days = spanDays(start, end, from, to, windowForDate);
  const horas = round2(days.reduce((sum, day) => sum + day.hours, 0));
  if (!(horas > 0)) throw new Error('Ese tramo queda fuera de la jornada de la obra: no hay horas de trabajo paralizadas.');
  const exact = days.reduce((sum, day) => sum + day.fraction, 0);
  // dias_equivalentes se calcula en la base como horas / horas_jornada: se guarda la jornada que reproduce estos días.
  const horas_jornada = Math.min(24, round2(horas / Math.max(exact, 0.01)));
  return { modalidad: start === end ? 'horas' : 'dias', horas, horas_jornada, dias: round2(horas / horas_jornada), fecha: start, fecha_hasta: end, hora_desde: hhmm(from), hora_hasta: hhmm(to), jornadas: days.length };
}

/**
 * Parte de la jornada paralizada cada día por un registro guardado: [{ date, fraction }].
 * Los registros antiguos por días completos (sin horas) valen la jornada entera de cada día trabajado.
 */
export function stoppageDayFractions(row, windowForDate = workWindowFor()) {
  const start = key(row?.fecha), end = key(row?.fecha_hasta) || start;
  if (!start) return [];
  const from = clock(row.hora_desde), to = clock(row.hora_hasta);
  try {
    if (row.modalidad === 'dias' && !(Number.isFinite(from) && Number.isFinite(to))) return spanDays(start, end, 0, 1440, windowForDate);
    if (!Number.isFinite(from) || !Number.isFinite(to)) return [];
    return spanDays(start, end, from, to, windowForDate);
  } catch { return []; }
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
export function stoppageNonWorkingDays(rows = [], isWorkday = isWeekday, windowForDate = workWindowFor(undefined, isWorkday)) {
  const days = new Set();
  let pending = 0;
  rows.filter(row => grantsTerm(row) && (row.alcance || 'obra') === 'obra').sort(byDate).forEach(row => {
    const parts = stoppageDayFractions(row, windowForDate);
    // Sin jornada que cruzar (registro fuera de horario): vale lo que quedó guardado, en su fecha.
    if (!parts.length) parts.push({ date: key(row.fecha), fraction: stoppageDays(row) });
    parts.forEach(({ date, fraction }) => {
      if (fraction + EPS >= 1) { days.add(date); return; }
      pending += fraction;
      if (pending + EPS >= 1 && !days.has(date)) { days.add(date); pending -= 1; }
    });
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
export function stoppageIdleDays(rows = [], isWorkday = isWeekday, windowForDate = workWindowFor(undefined, isWorkday)) {
  const out = [];
  rows.filter(row => row.estado !== 'Rechazada' && ['obra', 'partida'].includes(row.alcance || 'obra')).forEach(row => {
    if (row.alcance === 'partida' && row.partida_id == null) return;
    stoppageDayFractions(row, windowForDate).filter(day => day.fraction + EPS >= 1).forEach(({ date }) => {
      out.push({ id: `paralizacion-${row.id}-${date}`, fecha: date, partida_id: row.alcance === 'partida' ? row.partida_id : null, motivo: 'Paralización', detalle: row.motivo });
    });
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
  const from = String(row?.hora_desde || '').slice(0, 5), to = String(row?.hora_hasta || '').slice(0, 5);
  const several = key(row?.fecha_hasta) && key(row.fecha_hasta) !== key(row.fecha);
  if (from && to) return several ? `${formatStoppageDate(row.fecha)} ${from} al ${formatStoppageDate(row.fecha_hasta)} ${to}` : `${formatStoppageDate(row?.fecha)} · ${from} a ${to}`;
  return several ? `${formatStoppageDate(row.fecha)} al ${formatStoppageDate(row.fecha_hasta)} · días completos` : `${formatStoppageDate(row?.fecha)} · día completo`;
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
