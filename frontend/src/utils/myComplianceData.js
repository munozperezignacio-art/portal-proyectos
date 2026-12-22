import { assigneeWorks, complianceDay, compliancePeriodStart, complianceSummary } from './myCompliance.js';

const ASSIGNMENT_FIELDS = '*';

/**
 * Cumplimientos asignados a la persona que inició sesión. No depende del módulo de
 * Prevención: cualquier usuario de la empresa puede leer sus asignaciones.
 */
export async function loadMyCompliance(db, user, now = new Date()) {
  if (!user?.id || !user?.empresa) return complianceSummary();
  const { data: assignments, error } = await db.from('prevencion_cumplimiento_asignaciones').select(ASSIGNMENT_FIELDS)
    .eq('empresa', user.empresa).eq('usuario_id', Number(user.id)).eq('activo', true);
  if (error) throw error;
  if (!assignments?.length) return complianceSummary();
  const formIds = [...new Set(assignments.map(item => item.formulario_id).filter(id => id != null))];
  const weekStart = compliancePeriodStart('Semanal', now), monthStart = compliancePeriodStart('Mensual', now);
  const earliest = weekStart < monthStart ? weekStart : monthStart;
  const [logs, forms, responses, works] = await Promise.all([
    db.from('prevencion_cumplimiento_registros').select('asignacion_id,fecha_cumplimiento,estado').in('asignacion_id', assignments.map(item => item.id)).gte('fecha_cumplimiento', earliest),
    formIds.length ? db.from('prevencion_formularios').select('id,titulo,publico_token').eq('empresa', user.empresa).in('id', formIds) : { data: [] },
    formIds.length ? db.from('prevencion_respuestas').select('formulario_id,inspector,created_at').in('formulario_id', formIds).gte('created_at', new Date(`${earliest}T00:00:00`).toISOString()) : { data: [] },
    loadAssigneeWorks(db, user.empresa, [user.id]),
  ]);
  if (logs.error) throw logs.error;
  // Sin el título o las respuestas la lista sigue siendo útil: no se bloquea por ellos.
  return complianceSummary(assignments, logs.data || [], responses.error ? [] : responses.data || [], forms.error ? [] : forms.data || [], now, works?.get(Number(user.id)));
}

/**
 * Obras de cada responsable, para exigir el cumplimiento solo con una obra en ejecución.
 * Si no se pueden leer devuelve undefined y no se filtra nada.
 */
export async function loadAssigneeWorks(db, company, userIds) {
  const ids = [...new Set((userIds || []).map(Number).filter(Boolean))];
  if (!company || !ids.length) return undefined;
  try {
    const [people, works] = await Promise.all([
      db.from('usuarios').select('id,obras').eq('empresa', company).in('id', ids),
      db.from('obras').select('nombre,estado,fecha_inicio_real,fecha_termino_real').eq('empresa', company),
    ]);
    if (people.error || works.error) return undefined;
    return assigneeWorks(people.data || [], works.data || []);
  } catch { return undefined; }
}

/** Usuario de Obraxis de la sesión abierta en este navegador, o null si no hay sesión. */
async function sessionPerson(db, company) {
  const { data } = await db.auth.getSession();
  const authId = data?.session?.user?.id;
  if (!authId) return null;
  let query = db.from('usuarios').select('id,nombre,usuario,correo,empresa').eq('auth_user_id', authId);
  if (company) query = query.eq('empresa', company);
  const { data: rows, error } = await query.limit(1);
  return error ? null : rows?.[0] || null;
}

/** Nombre para proponer como responsable cuando el formulario se abre desde un cumplimiento asignado. */
export async function complianceActorName(db) {
  const person = await sessionPerson(db);
  return person?.nombre || person?.usuario || '';
}

/**
 * Deja registrado el cumplimiento de hoy después de enviar el formulario.
 * Solo lo hace si la asignación es de quien tiene la sesión abierta y corresponde a ese formulario.
 */
export async function markComplianceDone(db, assignmentId, formId, now = new Date()) {
  const id = Number(assignmentId);
  if (!Number.isInteger(id) || id <= 0) return false;
  const { data: assignment, error } = await db.from('prevencion_cumplimiento_asignaciones').select('id,empresa,usuario_id,formulario_id').eq('id', id).eq('activo', true).maybeSingle();
  if (error || !assignment || Number(assignment.formulario_id) !== Number(formId)) return false;
  const person = await sessionPerson(db, assignment.empresa);
  if (!person || Number(person.id) !== Number(assignment.usuario_id)) return false;
  const day = complianceDay(now);
  const payload = { empresa: assignment.empresa, asignacion_id: id, fecha_cumplimiento: day, estado: 'Cumple', observaciones: 'Formulario completado desde Obraxis.', verificado_por: person.correo || person.usuario || 'Usuario Obraxis' };
  const { data: existing, error: lookupError } = await db.from('prevencion_cumplimiento_registros').select('id').eq('asignacion_id', id).eq('fecha_cumplimiento', day).maybeSingle();
  if (lookupError) return false;
  const saved = existing?.id
    ? await db.from('prevencion_cumplimiento_registros').update(payload).eq('id', existing.id)
    : await db.from('prevencion_cumplimiento_registros').insert([payload]);
  return !saved.error;
}
