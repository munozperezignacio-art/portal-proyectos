// Cumplimientos de prevención asignados a una persona: estado del periodo actual.
// La misma regla vive en frontend/src/utils/myCompliance.js; cambia ambas a la vez.
const pad = value => String(value).padStart(2, '0');
const WEEKDAYS = ['', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes'];
const sameText = (left, right) => String(left || '').trim().toLowerCase() === String(right || '').trim().toLowerCase();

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

/** La asignación rige ese día: dentro de sus fechas de inicio y término, si las tiene. */
export const complianceInForce = (assignment, day = complianceDay()) =>
  (!assignment?.vigente_desde || day >= assignment.vigente_desde) && (!assignment?.vigente_hasta || day <= assignment.vigente_hasta);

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
  if (compliancePaused(assignment, today)) return 'pausado';
  const weekday = now.getDay() || 7, late = `${pad(now.getHours())}:${pad(now.getMinutes())}` >= limitOf(assignment);
  if (assignment?.frecuencia === 'Semanal') {
    const due = Number(assignment.dia_semana) || 4;
    return weekday > due || (weekday === due && late) ? 'atrasado' : 'pendiente';
  }
  if (assignment?.frecuencia === 'Mensual') {
    const due = Number(assignment.dia_mes) || 20;
    return now.getDate() > due || (now.getDate() === due && late) ? 'atrasado' : 'pendiente';
  }
  if (!complianceWorkday(now)) return 'opcional';
  return late ? 'atrasado' : 'pendiente';
}

const ORDER = { atrasado: 0, pendiente: 1, opcional: 2, pausado: 3, completado: 4 };
export const COMPLIANCE_LABELS = { atrasado: 'Atrasado', pendiente: 'Pendiente', opcional: 'Opcional', pausado: 'En pausa', completado: 'Completado' };

/** Asignaciones con su estado, primero lo que falta. `todo` cuenta lo obligatorio sin completar. */
export function complianceSummary(assignments = [], logs = [], responses = [], forms = [], now = new Date()) {
  const formById = new Map((forms || []).map(form => [Number(form.id), form]));
  const today = complianceDay(now);
  const items = (assignments || []).filter(item => item && item.activo !== false && complianceInForce(item, today)).map(item => {
    const form = formById.get(Number(item.formulario_id)) || null;
    return { ...item, form, title: form?.titulo || item.registro_nombre || 'Formulario preventivo', status: complianceStatus(item, logs, responses, now), due: complianceDueText(item) };
  }).sort((left, right) => ORDER[left.status] - ORDER[right.status] || left.title.localeCompare(right.title));
  return { items, todo: items.filter(item => item.status === 'atrasado' || item.status === 'pendiente').length };
}
