import { calculateAttendanceHours } from './attendanceHours.js';
import { matchesWorkReport } from './workReportCalculations.js';

const PRESENT = new Set(['presente','asiste','p']);
const number = value => Number.isFinite(Number(value)) ? Number(value) : 0;
const day = r => String(r.fecha || r.fecha_avance || r.created_at || '').slice(0,10);

// "08:00 a.m." / "6:00 PM" / "18:00" -> "HH:MM" (24 h). null si no se reconoce.
export function normalizeClock(value) {
  const text = String(value || '').trim().toLowerCase().replace(/\./g,'').replace(/\s+/g,' ');
  const match = text.match(/^(\d{1,2}):([0-5]\d)(?::[0-5]\d)?\s*(am|pm)?$/);
  if (!match) return null;
  let hour = Number(match[1]);
  if (match[3]) { if (hour < 1 || hour > 12) return null; if (match[3] === 'pm' && hour !== 12) hour += 12; if (match[3] === 'am' && hour === 12) hour = 0; }
  if (hour > 23) return null;
  return `${String(hour).padStart(2,'0')}:${match[2]}`;
}

/**
 * Horas trabajadas de una marca de asistencia.
 * 1) Horas ya calculadas por el sistema (ordinarias + extras).
 * 2) Si no existen, ingreso/salida descontando colación (si la marca no dice
 *    nada y la jornada supera 6 h, se asume 1 h de colación).
 * 3) Sin horas, se usa la jornada ordinaria registrada o 9 h.
 */
export function workedHours(mark, fallback = 9) {
  if (!PRESENT.has(String(mark?.asistencia || '').trim().toLowerCase())) return 0;
  const ordinary = number(mark.horas_ordinarias);
  const extra = Math.max(0, number(mark.horas_extras_auto), number(mark.horas_extras_manual));
  if (ordinary > 0) return ordinary + extra;
  const entry = normalizeClock(mark.ingreso), exit = normalizeClock(mark.salida);
  if (entry && exit) {
    const raw = calculateAttendanceHours({ ingreso: entry, salida: exit, colacion: 'NO' }).worked;
    const lunch = mark.colacion === 'SI' || (mark.colacion == null && raw > 6) ? 1 : 0;
    const worked = Math.max(0, raw - lunch);
    if (worked > 0 && worked <= 24) return Math.round(worked * 100) / 100;
  }
  return number(mark.jornada_ordinaria_horas) > 0 ? number(mark.jornada_ordinaria_horas) : fallback;
}

export const totalWorkedHours = marks => Math.round((marks || []).reduce((sum, mark) => sum + workedHours(mark), 0) * 100) / 100;

// Lunes ISO de la semana de una fecha.
export const weekStart = date => { const d = new Date(`${date}T12:00:00Z`); const dow = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - dow); return d.toISOString().slice(0,10); };

/**
 * Avance valorizado por semana (venta ganada / venta total, en %) y el ritmo
 * semanal necesario para terminar en el plazo programado. Reemplaza el
 * "promedio de avance diario" (promedio simple entre partidas).
 */
export function weeklyEarnedProgress({ parts = [], reports = [], cutoff, baselineFinish = '', weeks = 8, priceOf = p => number(p.pu ?? p.unitPrice) }) {
  const executable = parts.filter(p => !p.es_titulo && !['TITULO','GRUPO'].includes(p.unidad));
  const qty = p => Math.max(0, number(p.cantidad ?? p.quantity ?? p.cantidad_presupuestada));
  const total = executable.reduce((s, p) => s + qty(p) * priceOf(p), 0);
  if (!(total > 0) || !cutoff) return { rows: [], total, earnedPct: null, recentWeeklyPct: null, requiredWeeklyPct: null };
  const executed = new Map(executable.map(p => [p, 0]));
  const byWeek = new Map();
  const sorted = reports.filter(r => day(r) && day(r) <= cutoff).sort((a, b) => day(a).localeCompare(day(b)));
  for (const r of sorted) {
    const p = executable.find(part => matchesWorkReport(r, part)); if (!p) continue;
    const before = Math.min(qty(p), executed.get(p));
    const after = Math.min(qty(p), Math.max(0, executed.get(p) + number(r.cantidad)));
    executed.set(p, executed.get(p) + number(r.cantidad));
    const week = weekStart(day(r));
    byWeek.set(week, (byWeek.get(week) || 0) + (after - before) * priceOf(p));
  }
  const last = weekStart(cutoff), rows = [];
  for (let i = weeks - 1; i >= 0; i--) { const d = new Date(`${last}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - 7 * i); const week = d.toISOString().slice(0,10); rows.push({ week, pct: (byWeek.get(week) || 0) / total * 100 }); }
  const earned = [...executed].reduce((s, [p, q]) => s + Math.min(qty(p), Math.max(0, q)) * priceOf(p), 0);
  const earnedPct = earned / total * 100;
  // Ritmo reciente: promedio de las 4 semanas completas anteriores a la del corte.
  const complete = rows.slice(-5, -1);
  const recentWeeklyPct = complete.length ? complete.reduce((s, r) => s + r.pct, 0) / complete.length : null;
  const weeksLeft = baselineFinish && baselineFinish > cutoff ? (Date.parse(`${baselineFinish}T12:00:00Z`) - Date.parse(`${cutoff}T12:00:00Z`)) / (7 * 86400000) : 0;
  const requiredWeeklyPct = earnedPct >= 100 ? 0 : weeksLeft > 0 ? (100 - earnedPct) / weeksLeft : null;
  return { rows, total, earnedPct, recentWeeklyPct, requiredWeeklyPct };
}

const nameKey = value => String(value || '').trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ');

/**
 * Horas hombre de cada reporte de avance. Usa horas_cuadrilla si viene
 * informado; si no, suma las horas de asistencia de ese día de los miembros
 * de la cuadrilla y las reparte entre las partidas que esa cuadrilla
 * reportó el mismo día. null si no hay cuadrilla o asistencia para estimar.
 */
export function reportLaborHours(reports = [], attendance = []) {
  const byDayWorker = new Map();
  for (const mark of attendance) {
    const date = String(mark.fecha || mark.fecha_marcacion || mark.created_at || '').slice(0,10);
    const key = `${date}|${nameKey(mark.trabajador)}`;
    byDayWorker.set(key, (byDayWorker.get(key) || 0) + workedHours(mark));
  }
  const crewDayCount = new Map();
  const crewKey = r => `${day(r)}|${r.cuadrilla_id ?? (r.cuadrilla_miembros || []).map(nameKey).sort().join(',')}`;
  for (const r of reports) if ((r.cuadrilla_miembros || []).length) crewDayCount.set(crewKey(r), (crewDayCount.get(crewKey(r)) || 0) + 1);
  return new Map(reports.map(r => {
    if (number(r.horas_cuadrilla) > 0) return [r, { hours: number(r.horas_cuadrilla), source: 'reportadas' }];
    const members = r.cuadrilla_miembros || [];
    if (!members.length) return [r, null];
    const hours = members.reduce((sum, member) => sum + (byDayWorker.get(`${day(r)}|${nameKey(member)}`) || 0), 0);
    return [r, hours > 0 ? { hours: hours / (crewDayCount.get(crewKey(r)) || 1), source: 'asistencia' } : null];
  }));
}

/**
 * Productividad de mano de obra por partida: horas hombre por unidad
 * ejecutada (HH/unidad), con las horas de reportLaborHours. Compara la
 * primera mitad de los reportes con la segunda para mostrar la tendencia.
 */
export function laborProductivity({ parts = [], reports = [], attendance = [], cutoff }) {
  const scoped = reports.filter(r => day(r) && day(r) <= cutoff);
  const hoursOf = reportLaborHours(scoped, attendance.filter(m => String(m.fecha || m.created_at || '').slice(0,10) <= cutoff));
  return parts.filter(p => !p.es_titulo && !['TITULO','GRUPO'].includes(p.unidad)).map(p => {
    const own = scoped.filter(r => matchesWorkReport(r, p)).sort((a, b) => day(a).localeCompare(day(b)));
    const measured = own.filter(r => hoursOf.get(r) && number(r.cantidad) > 0);
    const ratio = list => { const q = list.reduce((s, r) => s + number(r.cantidad), 0); return q > 0 ? list.reduce((s, r) => s + hoursOf.get(r).hours, 0) / q : null; };
    const half = Math.floor(measured.length / 2);
    const early = measured.length >= 4 ? ratio(measured.slice(0, half)) : null, late = measured.length >= 4 ? ratio(measured.slice(half)) : null;
    return { id: p.id, partida: p.partida, unidad: p.unidad, reports: own.length, measured: measured.length,
      hours: measured.reduce((s, r) => s + hoursOf.get(r).hours, 0), quantity: measured.reduce((s, r) => s + number(r.cantidad), 0),
      hhPerUnit: ratio(measured), trendPct: early && late ? (late / early - 1) * 100 : null };
  }).filter(r => r.reports > 0);
}

/**
 * Avance y rendimiento por cuadrilla y partida. Cada fila suma la cantidad
 * que esa cuadrilla informó en la partida y, cuando hay asistencia de sus
 * integrantes, las HH y las HH por unidad. Los reportes sin cuadrilla quedan
 * agrupados aparte para que se vea cuánto avance no tiene responsable.
 */
export function crewProductivity({ parts = [], reports = [], attendance = [], cutoff }) {
  const executable = parts.filter(p => !p.es_titulo && !['TITULO','GRUPO'].includes(p.unidad));
  const scoped = reports.filter(r => day(r) && day(r) <= cutoff && number(r.cantidad) > 0);
  const hoursOf = reportLaborHours(scoped, attendance.filter(m => String(m.fecha || m.created_at || '').slice(0,10) <= cutoff));
  const rows = new Map();
  for (const r of scoped) {
    const part = executable.find(p => matchesWorkReport(r, p));
    if (!part) continue;
    const crew = r.cuadrilla_id != null ? String(r.cuadrilla_id) : '';
    const key = `${crew}|${part.id ?? part.partida}`;
    const row = rows.get(key) || { key, crewId: crew || null, crew: r.cuadrilla_nombre || (crew ? `Cuadrilla ${crew}` : 'Sin cuadrilla'),
      partId: part.id, partida: part.partida, unidad: part.unidad, reports: 0, days: new Set(), quantity: 0, measuredQuantity: 0, hours: 0 };
    row.reports++; row.days.add(day(r)); row.quantity += number(r.cantidad);
    const hours = hoursOf.get(r);
    if (hours) { row.hours += hours.hours; row.measuredQuantity += number(r.cantidad); }
    rows.set(key, row);
  }
  return [...rows.values()].map(({ days, ...row }) => ({ ...row, days: days.size,
    perDay: days.size ? row.quantity / days.size : null,
    hhPerUnit: row.measuredQuantity > 0 ? row.hours / row.measuredQuantity : null }))
    .sort((a, b) => (a.crewId ? 0 : 1) - (b.crewId ? 0 : 1) || a.crew.localeCompare(b.crew, 'es') || String(a.partida).localeCompare(String(b.partida), 'es'));
}

/**
 * Indicadores de seguridad: reactivos (TF, TG) y adelantados (registros
 * preventivos: inspecciones, charlas, checklists, por cada 1.000 HHT).
 */
export function safetyIndicators({ hht = 0, accidents = 0, lostDays = 0, preventive = [] }) {
  const per = (n, base) => hht > 0 ? n * base / hht : null;
  const byCategory = {};
  for (const item of preventive) { const key = item.categoria || 'Sin categoría'; byCategory[key] = (byCategory[key] || 0) + 1; }
  return {
    frequency: per(accidents, 1e6), severity: per(lostDays, 1e6),
    preventiveCount: preventive.length, preventivePer1000h: per(preventive.length, 1000),
    preventivePerEvent: accidents > 0 ? preventive.length / accidents : null,
    categories: Object.entries(byCategory).map(([categoria, count]) => ({ categoria, count })).sort((a, b) => b.count - a.count),
  };
}

/** Last Planner: PPC por semana y causas de no cumplimiento. */
export function plannerPerformance(commitments = []) {
  const weeks = new Map();
  for (const c of commitments) {
    if (!c.semana) continue;
    const w = weeks.get(c.semana) || { week: c.semana, total: 0, done: 0, causes: {} };
    if (c.estado === 'Cumplido' || c.estado === 'No cumplido') {
      w.total++;
      if (c.estado === 'Cumplido') w.done++;
      else { const cause = c.causa_no_cumplimiento || 'Sin causa'; w.causes[cause] = (w.causes[cause] || 0) + 1; }
    }
    weeks.set(c.semana, w);
  }
  const rows = [...weeks.values()].sort((a, b) => a.week.localeCompare(b.week)).map(w => ({ ...w, ppc: w.total ? w.done / w.total * 100 : null }));
  const causes = {};
  rows.forEach(w => Object.entries(w.causes).forEach(([k, v]) => { causes[k] = (causes[k] || 0) + v; }));
  const evaluated = rows.filter(r => r.ppc != null);
  return { rows, causes: Object.entries(causes).map(([cause, count]) => ({ cause, count })).sort((a, b) => b.count - a.count),
    averagePpc: evaluated.length ? evaluated.reduce((s, r) => s + r.ppc, 0) / evaluated.length : null };
}
