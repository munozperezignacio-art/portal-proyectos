// Cumplimientos de prevención asignados a una persona: estado del periodo actual.
// La misma regla vive en frontend/src/utils/myCompliance.js; cambia ambas a la vez.
const pad = value => String(value).padStart(2, '0');
const WEEKDAYS = ['', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes'];
const sameText = (left, right) => String(left || '').trim().toLowerCase() === String(right || '').trim().toLowerCase();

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

/**
 * Estado de una asignación: completado, opcional (diario en fin de semana), atrasado o pendiente.
 * Cuenta el registro de cumplimiento y también el formulario enviado con el nombre del asignado,
 * igual que el aviso automático de pendientes.
 */
export function complianceStatus(assignment, logs = [], responses = [], now = new Date()) {
  const today = complianceDay(now), from = compliancePeriodStart(assignment?.frecuencia, now);
  const inPeriod = day => Boolean(day) && day >= from && day <= today;
  const completed = (logs || []).some(log => Number(log.asignacion_id) === Number(assignment.id) && log.estado === 'Cumple' && inPeriod(log.fecha_cumplimiento))
    || (responses || []).some(row => assignment.formulario_id != null && Number(row.formulario_id) === Number(assignment.formulario_id)
      && sameText(row.inspector, assignment.trabajador_nombre) && row.created_at && inPeriod(complianceDay(new Date(row.created_at))));
  if (completed) return 'completado';
  const weekday = now.getDay() || 7, late = `${pad(now.getHours())}:${pad(now.getMinutes())}` >= limitOf(assignment);
  if (assignment?.frecuencia === 'Semanal') {
    const due = Number(assignment.dia_semana) || 4;
    return weekday > due || (weekday === due && late) ? 'atrasado' : 'pendiente';
  }
  if (assignment?.frecuencia === 'Mensual') {
    const due = Number(assignment.dia_mes) || 20;
    return now.getDate() > due || (now.getDate() === due && late) ? 'atrasado' : 'pendiente';
  }
  if (weekday > 5) return 'opcional';
  return late ? 'atrasado' : 'pendiente';
}

const ORDER = { atrasado: 0, pendiente: 1, opcional: 2, completado: 3 };
export const COMPLIANCE_LABELS = { atrasado: 'Atrasado', pendiente: 'Pendiente', opcional: 'Opcional', completado: 'Completado' };

/** Asignaciones con su estado, primero lo que falta. `todo` cuenta lo obligatorio sin completar. */
export function complianceSummary(assignments = [], logs = [], responses = [], forms = [], now = new Date()) {
  const formById = new Map((forms || []).map(form => [Number(form.id), form]));
  const items = (assignments || []).filter(item => item && item.activo !== false).map(item => {
    const form = formById.get(Number(item.formulario_id)) || null;
    return { ...item, form, title: form?.titulo || item.registro_nombre || 'Formulario preventivo', status: complianceStatus(item, logs, responses, now), due: complianceDueText(item) };
  }).sort((left, right) => ORDER[left.status] - ORDER[right.status] || left.title.localeCompare(right.title));
  return { items, todo: items.filter(item => item.status === 'atrasado' || item.status === 'pendiente').length };
}
