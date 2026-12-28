// Seguimiento mensual del cumplimiento de prevención: qué se exigía en el mes y qué se cumplió.
import { COMPLIANCE_HOLIDAYS, activeWorkNames, complianceDay, complianceHasWork, complianceInForce, compliancePaused, complianceWorkday, samePerson } from './myCompliance.js';

const pad = value => String(value).padStart(2, '0');
const limitOf = assignment => String(assignment?.hora_limite || '17:00').slice(0, 5);
const dateOf = day => new Date(`${day}T12:00:00`);
export const NO_WORK = 'Sin obra registrada';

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
    if (Number(row.formulario_id) === Number(assignment.formulario_id) && samePerson(row.inspector, assignment.trabajador_nombre) && row.created_at) days.add(complianceDay(new Date(row.created_at)));
  }
  return [...days].sort();
}

/**
 * Exigencias de una asignación en el mes. Cada una vence un día (`due`) y se cumple con un registro
 * dentro de su periodo (`from`..`to`). Estados: cumplido, atrasado (venció sin cumplirse) o pendiente
 * (aún en plazo). No hay exigencia antes de crear la asignación, en pausa, fuera de vigencia, sin obra en ejecución
 * ni, para un diario, en fin de semana o feriado. `works`: obras asignadas a la persona.
 */
export function complianceObligations(assignment, month, logs = [], responses = [], now = new Date(), holidays = COMPLIANCE_HOLIDAYS, works = undefined) {
  const days = monthDays(month), today = complianceDay(now), time = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  // Se exige desde que se creó la asignación, dentro de su vigencia, fuera de pausa y con una obra en ejecución.
  const required = day => complianceInForce(assignment, day) && !compliancePaused(assignment, day) && complianceHasWork(works, day);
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
    return { ...period, doneOn, state: doneOn ? 'cumplido' : overdue ? 'atrasado' : 'pendiente', works: activeWorkNames(works, period.due) };
  });
}

const percent = (done, late) => done + late ? Math.round(done / (done + late) * 100) : null;
const emptyTotals = () => ({ required: 0, done: 0, late: 0, pending: 0 });
const add = (totals, row) => { totals.required += row.required; totals.done += row.done; totals.late += row.late; totals.pending += row.pending; return totals; };

/**
 * Resumen del mes por persona y por obra. El porcentaje compara lo cumplido contra lo ya vencido;
 * lo que sigue en plazo no baja el indicador. `works` es un mapa usuario_id -> obras de esa persona
 * (filas con obra, estado y fechas). Cada exigencia se imputa a las obras en ejecución el día en que vence,
 * así una obra terminada no acumula atrasos después de su término.
 */
export function monthlyTracking({ assignments = [], logs = [], responses = [], works = new Map(), month, now = new Date(), work = '' }) {
  const people = new Map(), byWork = new Map();
  const touch = (name, key) => {
    if (!byWork.has(name)) byWork.set(name, { name, keys: new Set(), ...emptyTotals() });
    const entry = byWork.get(name); entry.keys.add(key); return entry;
  };
  for (const assignment of assignments) {
    if (assignment.activo === false) continue;
    const own = works.has(Number(assignment.usuario_id)) ? works.get(Number(assignment.usuario_id)) : undefined;
    let obligations = complianceObligations(assignment, month, logs, responses, now, COMPLIANCE_HOLIDAYS, own);
    if (work) obligations = obligations.filter(o => o.works.includes(work));
    if (!obligations.length) continue;
    const key = String(assignment.usuario_id ?? assignment.trabajador_rut ?? assignment.trabajador_nombre);
    if (!people.has(key)) people.set(key, { key, name: assignment.trabajador_nombre || 'Responsable', works: new Set(), ...emptyTotals(), items: [] });
    const person = people.get(key);
    const item = { id: assignment.id, title: assignment.registro_nombre, frequency: assignment.frecuencia, required: obligations.length, done: 0, late: 0, pending: 0, lateDays: [] };
    for (const o of obligations) {
      const field = o.state === 'cumplido' ? 'done' : o.state === 'atrasado' ? 'late' : 'pending';
      item[field] += 1;
      if (o.state === 'atrasado') item.lateDays.push(o.due);
      const names = o.works.length ? o.works : [NO_WORK];
      for (const name of names) {
        if (work && name !== work) continue;
        person.works.add(name);
        const entry = touch(name, key); entry.required += 1; entry[field] += 1;
      }
    }
    item.pct = percent(item.done, item.late);
    person.items.push(item); add(person, item);
  }
  const rows = [...people.values()].map(person => ({ ...person, works: [...person.works].sort((a, b) => a.localeCompare(b, 'es')), pct: percent(person.done, person.late) }))
    .sort((left, right) => (left.pct ?? 101) - (right.pct ?? 101) || right.late - left.late || left.name.localeCompare(right.name, 'es'));
  const worksList = [...byWork.values()].map(({ keys, ...entry }) => ({ ...entry, people: keys.size, pct: percent(entry.done, entry.late) }))
    .sort((left, right) => (left.pct ?? 101) - (right.pct ?? 101) || left.name.localeCompare(right.name, 'es'));
  const totals = rows.reduce(add, emptyTotals());
  return { rows, works: worksList, totals: { ...totals, pct: percent(totals.done, totals.late), peopleLate: rows.filter(person => person.late > 0).length } };
}

/** El día es de vencimiento para la asignación (sin mirar vigencia, pausa ni obra). */
function dueDayOf(assignment, day, holidays) {
  const date = dateOf(day);
  if (assignment.frecuencia === 'Semanal') return (date.getDay() || 7) === (Number(assignment.dia_semana) || 4);
  if (assignment.frecuencia === 'Mensual') return Number(day.slice(8)) === Math.min(Number(assignment.dia_mes) || 20, monthDays(day.slice(0, 7)).length);
  return complianceWorkday(date, holidays);
}

/**
 * Semana de una asignación para la grilla de Prevención, con la misma regla del seguimiento mensual.
 * `cells[día]`: estado de lo que vence ese día (cumplido, atrasado, pendiente), "no_exigido" si es día de
 * vencimiento pero no se exige (antes de asignarlo, en pausa o sin obra en ejecución), o null.
 */
export function weekCompliance(assignment, weekDays, logs = [], responses = [], now = new Date(), works = undefined, holidays = COMPLIANCE_HOLIDAYS) {
  const months = [...new Set(weekDays.map(day => day.slice(0, 7)))];
  const due = new Map(months.flatMap(month => complianceObligations(assignment, month, logs, responses, now, holidays, works)).map(o => [o.due, o]));
  const cells = {}, totals = { required: 0, done: 0, late: 0, pending: 0 };
  for (const day of weekDays) {
    const hit = due.get(day);
    cells[day] = hit ? hit.state : dueDayOf(assignment, day, holidays) ? 'no_exigido' : null;
    if (!hit) continue;
    totals.required += 1;
    totals[hit.state === 'cumplido' ? 'done' : hit.state === 'atrasado' ? 'late' : 'pending'] += 1;
  }
  return { cells, ...totals, pct: percent(totals.done, totals.late) };
}

/**
 * Registro de formulario que respalda un día cumplido de la grilla, para abrir sus respuestas o su PDF.
 * Primero el que el servidor anotó al marcar el cumplimiento ("registro N.º 170"); si no, el que esa persona
 * envió en el periodo: ese día, o el más reciente de la semana o del mes. Devuelve null si se marcó a mano.
 */
export function complianceResponse(assignment, formId, log, day, weekDays = [], responses = []) {
  if (!formId) return null;
  const own = (responses || []).filter(row => Number(row.formulario_id) === Number(formId) && row.created_at);
  const noted = /registro N\.º\s*(\d+)/.exec(log?.observaciones || '')?.[1];
  const linked = noted && own.find(row => String(row.id) === noted);
  if (linked) return linked;
  const inPeriod = date => assignment.frecuencia === 'Semanal' ? weekDays.includes(date) : assignment.frecuencia === 'Mensual' ? date.startsWith(day.slice(0, 7)) : date === day;
  const sent = own.filter(row => samePerson(row.inspector, assignment.trabajador_nombre) && inPeriod(complianceDay(new Date(row.created_at))))
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  return sent.find(row => complianceDay(new Date(row.created_at)) === day) || sent[0] || null;
}
