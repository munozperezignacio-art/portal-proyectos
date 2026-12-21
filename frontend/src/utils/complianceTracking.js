// Seguimiento mensual del cumplimiento de prevención: qué se exigía en el mes y qué se cumplió.
import { COMPLIANCE_HOLIDAYS, complianceDay, complianceInForce, compliancePaused, complianceWorkday } from './myCompliance.js';

const pad = value => String(value).padStart(2, '0');
const sameText = (left, right) => String(left || '').trim().toLowerCase() === String(right || '').trim().toLowerCase();
const listOf = value => (Array.isArray(value) ? value : String(value || '').split(',')).map(item => String(item).trim()).filter(Boolean);
const limitOf = assignment => String(assignment?.hora_limite || '17:00').slice(0, 5);
const dateOf = day => new Date(`${day}T12:00:00`);
export const ALL_WORKS = 'Todas las obras', NO_WORK = 'Sin obra asignada';

/** Días del mes "AAAA-MM" como texto AAAA-MM-DD. */
export function monthDays(month) {
  const [year, index] = String(month).split('-').map(Number);
  const count = new Date(year, index, 0).getDate();
  return Array.from({ length: count }, (_, day) => `${year}-${pad(index)}-${pad(day + 1)}`);
}

/** Días en que la asignación quedó cumplida: registros "Cumple" y formularios enviados con el nombre del asignado. */
function doneDays(assignment, logs, responses) {
  const days = new Set();
  for (const log of logs || []) if (Number(log.asignacion_id) === Number(assignment.id) && log.estado === 'Cumple' && log.fecha_cumplimiento) days.add(log.fecha_cumplimiento);
  if (assignment.formulario_id != null) for (const row of responses || []) {
    if (Number(row.formulario_id) === Number(assignment.formulario_id) && sameText(row.inspector, assignment.trabajador_nombre) && row.created_at) days.add(complianceDay(new Date(row.created_at)));
  }
  return [...days].sort();
}

/**
 * Exigencias de una asignación en el mes. Cada una vence un día (`due`) y se cumple con un registro
 * dentro de su periodo (`from`..`to`). Estados: cumplido, atrasado (venció sin cumplirse) o pendiente
 * (aún en plazo). No hay exigencia en pausa, fuera de vigencia ni, para un diario, en fin de semana o feriado.
 */
export function complianceObligations(assignment, month, logs = [], responses = [], now = new Date(), holidays = COMPLIANCE_HOLIDAYS) {
  const days = monthDays(month), today = complianceDay(now), time = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  const required = day => complianceInForce(assignment, day) && !compliancePaused(assignment, day);
  let periods = [];
  if (assignment.frecuencia === 'Semanal') {
    const due = Number(assignment.dia_semana) || 4;
    periods = days.filter(day => (dateOf(day).getDay() || 7) === due).map(day => {
      const monday = dateOf(day); monday.setDate(monday.getDate() - (due - 1));
      const sunday = new Date(monday); sunday.setDate(monday.getDate() + 6);
      return { due: day, from: complianceDay(monday), to: complianceDay(sunday) };
    });
  } else if (assignment.frecuencia === 'Mensual') {
    const due = `${month}-${pad(Math.min(Number(assignment.dia_mes) || 20, days.length))}`;
    periods = [{ due, from: days[0], to: days[days.length - 1] }];
  } else {
    periods = days.filter(day => complianceWorkday(dateOf(day), holidays)).map(day => ({ due: day, from: day, to: day }));
  }
  const done = doneDays(assignment, logs, responses);
  return periods.filter(period => required(period.due)).map(period => {
    const doneOn = done.find(day => day >= period.from && day <= period.to) || null;
    const overdue = period.due < today || (period.due === today && time >= limitOf(assignment));
    return { ...period, doneOn, state: doneOn ? 'cumplido' : overdue ? 'atrasado' : 'pendiente' };
  });
}

const percent = (done, late) => done + late ? Math.round(done / (done + late) * 100) : null;
const emptyTotals = () => ({ required: 0, done: 0, late: 0, pending: 0 });
const add = (totals, row) => { totals.required += row.required; totals.done += row.done; totals.late += row.late; totals.pending += row.pending; return totals; };

/**
 * Resumen del mes por persona y por obra. El porcentaje compara lo cumplido contra lo ya vencido;
 * lo que sigue en plazo no baja el indicador. `works` es un mapa usuario_id -> obras de esa persona.
 */
export function monthlyTracking({ assignments = [], logs = [], responses = [], works = new Map(), month, now = new Date(), work = '' }) {
  const people = new Map();
  for (const assignment of assignments) {
    if (assignment.activo === false) continue;
    const obligations = complianceObligations(assignment, month, logs, responses, now);
    if (!obligations.length) continue;
    const key = String(assignment.usuario_id ?? assignment.trabajador_rut ?? assignment.trabajador_nombre);
    const own = listOf(works.get(Number(assignment.usuario_id)));
    const personWorks = !own.length ? [NO_WORK] : own.some(name => sameText(name, 'todas')) ? [ALL_WORKS] : own;
    if (work && !personWorks.includes(work)) continue;
    if (!people.has(key)) people.set(key, { key, name: assignment.trabajador_nombre || 'Responsable', works: personWorks, ...emptyTotals(), items: [] });
    const item = { id: assignment.id, title: assignment.registro_nombre, frequency: assignment.frecuencia, required: obligations.length, done: obligations.filter(o => o.state === 'cumplido').length, late: obligations.filter(o => o.state === 'atrasado').length, pending: obligations.filter(o => o.state === 'pendiente').length, lateDays: obligations.filter(o => o.state === 'atrasado').map(o => o.due) };
    item.pct = percent(item.done, item.late);
    const person = people.get(key);
    person.items.push(item); add(person, item);
  }
  const rows = [...people.values()].map(person => ({ ...person, pct: percent(person.done, person.late) }))
    .sort((left, right) => (left.pct ?? 101) - (right.pct ?? 101) || right.late - left.late || left.name.localeCompare(right.name, 'es'));
  const byWork = new Map();
  for (const person of rows) for (const name of person.works) {
    if (!byWork.has(name)) byWork.set(name, { name, people: 0, ...emptyTotals() });
    const entry = byWork.get(name); entry.people += 1; add(entry, person);
  }
  const worksList = [...byWork.values()].map(entry => ({ ...entry, pct: percent(entry.done, entry.late) })).sort((left, right) => (left.pct ?? 101) - (right.pct ?? 101) || left.name.localeCompare(right.name, 'es'));
  const totals = rows.reduce(add, emptyTotals());
  return { rows, works: worksList, totals: { ...totals, pct: percent(totals.done, totals.late), peopleLate: rows.filter(person => person.late > 0).length } };
}
