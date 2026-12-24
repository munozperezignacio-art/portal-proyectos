// Cumplimientos de prevención asignados a una persona: estado del periodo actual.
// La misma regla vive en frontend/src/utils/myCompliance.js; cambia ambas a la vez.
const pad = value => String(value).padStart(2, '0');
const WEEKDAYS = ['', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes'];
const nameWords = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
/**
 * Misma persona aunque el nombre esté escrito distinto: "Luis Gonzalez" (usuario) y
 * "GONZALEZ SUAZO LUIS EDUARDO" (ficha de personal, con la que se firma al entrar por el QR de la obra).
 * Todas las palabras del nombre más corto deben estar en el más largo, y deben ser al menos dos.
 */
export function samePerson(left, right) {
  const a = nameWords(left), b = nameWords(right);
  const [short, long] = a.length <= b.length ? [a, new Set(b)] : [b, new Set(a)];
  return short.length >= 2 && short.every(word => long.has(word));
}

// Feriados de Chile desde 2026 (misma lista que chileanHolidays.js): un diario no es obligatorio esos días.
export const COMPLIANCE_HOLIDAYS = ['2026-01-01', '2026-04-03', '2026-04-04', '2026-05-01', '2026-05-21', '2026-06-07', '2026-06-29', '2026-07-16', '2026-08-15', '2026-09-18', '2026-09-19', '2026-10-12', '2026-10-31', '2026-11-01', '2026-12-08', '2026-12-25', '2027-01-01', '2027-03-26', '2027-03-27', '2027-05-01', '2027-05-21', '2027-06-21', '2027-06-28', '2027-07-16', '2027-08-15', '2027-09-17', '2027-09-18', '2027-09-19', '2027-10-11', '2027-10-31', '2027-11-01', '2027-12-08', '2027-12-25'];

export const complianceDay = (date = new Date()) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const limitOf = assignment => String(assignment?.hora_limite || '17:00').slice(0, 5);

/** Primer día del periodo vigente: hoy, el lunes de la semana o el día 1 del mes. */
export function compliancePeriodStart(frequency, now = new Date()) {
  if (frequency === 'Semanal') {
    const monday = new Date(now);
    monday.setDate(now.getDate() - ((now.getDay() || 7) - 1));
    return complianceDay(monday);
  }
  return frequency === 'Mensual' ? `${complianceDay(now).slice(0, 7)}-01` : complianceDay(now);
}

export function complianceDueText(assignment) {
  const limit = limitOf(assignment);
  if (assignment?.frecuencia === 'Semanal') return `${WEEKDAYS[Number(assignment.dia_semana) || 4]} · ${limit}`;
  if (assignment?.frecuencia === 'Mensual') return `Día ${assignment.dia_mes || 20} · ${limit}`;
  return `Lun–Vie · ${limit}`;
}

/** Primer día en que se exige: el día en que se creó la asignación, o su fecha "rige desde" si es posterior. */
export function complianceStart(assignment) {
  const created = assignment?.created_at ? complianceDay(new Date(assignment.created_at)) : '';
  const from = assignment?.vigente_desde || '';
  return created > from ? created : from;
}

/** La asignación rige ese día: desde que se creó y dentro de sus fechas de inicio y término, si las tiene. */
export const complianceInForce = (assignment, day = complianceDay()) =>
  day >= complianceStart(assignment) && (!assignment?.vigente_hasta || day <= assignment.vigente_hasta);

const CLOSED_WORK = ['terminada', 'archivada', 'inactiva', 'cerrada', 'finalizada'];
/** La obra está en ejecución ese día: después de su inicio real y antes de su término real; sin término, según su estado. */
export function workActiveOn(work, day) {
  if (!work) return false;
  if (work.fecha_inicio_real && day < work.fecha_inicio_real) return false;
  if (work.fecha_termino_real) return day <= work.fecha_termino_real;
  return !CLOSED_WORK.includes(String(work.estado || '').trim().toLowerCase());
}

/**
 * Sin una obra en ejecución no se exige el cumplimiento. `works` son las obras asignadas a la persona;
 * si no se conocen (undefined) no se filtra, para no ocultar exigencias por un error de carga.
 */
export const complianceHasWork = (works, day) => works === undefined || (works || []).some(work => workActiveOn(work, day));
/** Obras en ejecución ese día, por nombre. */
export const activeWorkNames = (works, day) => [...new Set((works || []).filter(work => workActiveOn(work, day)).map(work => work.obra || work.nombre))];

/**
 * Obras de cada persona a partir de `usuarios.obras` (nombres separados por coma, o "Todas") y de la tabla de obras.
 * Una obra nombrada que no aparece en la tabla se toma como en ejecución, para no dejar de exigir por un nombre distinto.
 * Devuelve un mapa usuario_id -> filas { obra, estado, fecha_inicio_real, fecha_termino_real }.
 */
export function assigneeWorks(people = [], works = []) {
  const byName = new Map((works || []).map(work => [String(work.nombre || '').trim().toLowerCase(), work]));
  const row = work => ({ obra: work.nombre, estado: work.estado, fecha_inicio_real: work.fecha_inicio_real || null, fecha_termino_real: work.fecha_termino_real || null });
  return new Map((people || []).map(person => {
    const names = String(person.obras || '').split(',').map(name => name.trim()).filter(Boolean);
    const own = names.some(name => name.toLowerCase() === 'todas') ? (works || []).map(row)
      : names.map(name => byName.has(name.toLowerCase()) ? row(byName.get(name.toLowerCase())) : { obra: name, estado: '', fecha_inicio_real: null, fecha_termino_real: null });
    return [Number(person.id), own];
  }));
}

/** En pausa ese día (vacaciones, licencia): no se exige ni se avisa. Sin fecha de término, la pausa sigue abierta. */
export const compliancePaused = (assignment, day = complianceDay()) =>
  Boolean(assignment?.pausa_desde) && day >= assignment.pausa_desde && (!assignment.pausa_hasta || day <= assignment.pausa_hasta);

/** Día en que un diario es obligatorio: lunes a viernes que no sea feriado. */
export const complianceWorkday = (date, holidays = COMPLIANCE_HOLIDAYS) => {
  const weekday = date.getDay();
  return weekday >= 1 && weekday <= 5 && !holidays.includes(complianceDay(date));
};

/**
 * Estado de una asignación: completado, en pausa, opcional (diario en fin de semana o feriado), atrasado o pendiente.
 * Cuenta el registro de cumplimiento y también el formulario enviado por el asignado (ver samePerson),
 * igual que el aviso automático de pendientes.
 */
export function complianceStatus(assignment, logs = [], responses = [], now = new Date(), works = undefined) {
  const today = complianceDay(now), from = compliancePeriodStart(assignment?.frecuencia, now);
  const inPeriod = day => Boolean(day) && day >= from && day <= today;
  const completed = (logs || []).some(log => Number(log.asignacion_id) === Number(assignment.id) && log.estado === 'Cumple' && inPeriod(log.fecha_cumplimiento))
    || (responses || []).some(row => assignment.formulario_id != null && Number(row.formulario_id) === Number(assignment.formulario_id)
      && samePerson(row.inspector, assignment.trabajador_nombre) && row.created_at && inPeriod(complianceDay(new Date(row.created_at))));
  if (completed) return 'completado';
  if (compliancePaused(assignment, today)) return 'pausado';
  const late = `${pad(now.getHours())}:${pad(now.getMinutes())}` >= limitOf(assignment);
  let dueDay = today;
  if (assignment?.frecuencia === 'Semanal') {
    const due = new Date(now); due.setDate(now.getDate() + (Number(assignment.dia_semana) || 4) - (now.getDay() || 7)); dueDay = complianceDay(due);
  } else if (assignment?.frecuencia === 'Mensual') {
    dueDay = `${today.slice(0, 8)}${pad(Number(assignment.dia_mes) || 20)}`;
  } else if (!complianceWorkday(now)) return 'opcional';
  // Lo que venció antes de crear la asignación, o sin obra en ejecución ese día, no se exige.
  if (dueDay < complianceStart(assignment) || !complianceHasWork(works, dueDay)) return 'opcional';
  return dueDay < today || (dueDay === today && late) ? 'atrasado' : 'pendiente';
}

const ORDER = { atrasado: 0, pendiente: 1, opcional: 2, pausado: 3, completado: 4 };
export const COMPLIANCE_LABELS = { atrasado: 'Atrasado', pendiente: 'Pendiente', opcional: 'Opcional', pausado: 'En pausa', completado: 'Completado' };

/** Asignaciones con su estado, primero lo que falta. `todo` cuenta lo obligatorio sin completar. `works`: obras de la persona. */
export function complianceSummary(assignments = [], logs = [], responses = [], forms = [], now = new Date(), works = undefined) {
  const formById = new Map((forms || []).map(form => [Number(form.id), form]));
  const today = complianceDay(now);
  // Sin obra en ejecución hoy no se exige nada: la lista no se muestra.
  const items = (assignments || []).filter(item => item && item.activo !== false && complianceInForce(item, today) && complianceHasWork(works, today)).map(item => {
    const form = formById.get(Number(item.formulario_id)) || null;
    return { ...item, form, title: form?.titulo || item.registro_nombre || 'Formulario preventivo', status: complianceStatus(item, logs, responses, now, works), due: complianceDueText(item) };
  }).sort((left, right) => ORDER[left.status] - ORDER[right.status] || left.title.localeCompare(right.title));
  return { items, todo: items.filter(item => item.status === 'atrasado' || item.status === 'pendiente').length };
}
