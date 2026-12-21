// Cumplimiento de prevención: al enviar un formulario asignado, el servidor deja
// registrado el cumplimiento. Así vale igual desde la web, la app y un envío que
// quedó en cola sin conexión, sin depender del nombre escrito en el formulario.
const chileDay = date => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago' }).format(date);
const DAY = 86400000;

/**
 * Día al que se imputa el cumplimiento. Un envío sin conexión llega después, por eso
 * se acepta la fecha en que se completó, hasta 31 días atrás y nunca en el futuro.
 */
export function complianceDate(value, now = new Date()) {
  const today = chileDay(now), text = String(value || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text) || Number.isNaN(Date.parse(`${text}T12:00:00Z`))) return today;
  const oldest = chileDay(new Date(now.getTime() - 31 * DAY));
  return text > today || text < oldest ? today : text;
}

/**
 * Registra el cumplimiento si la asignación está vigente, es del formulario enviado y
 * pertenece a quien inició sesión. Devuelve true solo cuando quedó registrado; nunca
 * hace fallar el envío del formulario.
 */
export async function markAssignedCompliance(db, { jwt, form, assignmentId, date, responseId, now = new Date() }) {
  const id = Number(assignmentId);
  if (!Number.isInteger(id) || id <= 0 || !jwt) return false;
  try {
    const { data: identity, error: identityError } = await db.auth.getUser(jwt);
    if (identityError || !identity?.user) return false;
    const { data: assignment } = await db.from('prevencion_cumplimiento_asignaciones').select('id,empresa,usuario_id,formulario_id').eq('id', id).eq('activo', true).maybeSingle();
    if (!assignment || assignment.empresa !== form.empresa || Number(assignment.formulario_id) !== Number(form.id)) return false;
    const { data: person } = await db.from('usuarios').select('id,correo,usuario').eq('auth_user_id', identity.user.id).eq('empresa', form.empresa).maybeSingle();
    if (!person || Number(person.id) !== Number(assignment.usuario_id)) return false;
    const day = complianceDate(date, now);
    const payload = { empresa: form.empresa, asignacion_id: id, fecha_cumplimiento: day, estado: 'Cumple', observaciones: `Marcado automáticamente al enviar el formulario (registro N.º ${responseId}).`, verificado_por: person.correo || person.usuario || 'Usuario Obraxis' };
    const { data: existing, error: lookupError } = await db.from('prevencion_cumplimiento_registros').select('id').eq('asignacion_id', id).eq('fecha_cumplimiento', day).limit(1);
    if (lookupError) return false;
    const saved = existing?.[0]?.id
      ? await db.from('prevencion_cumplimiento_registros').update(payload).eq('id', existing[0].id)
      : await db.from('prevencion_cumplimiento_registros').insert(payload);
    return !saved.error;
  } catch (error) {
    console.error('No se pudo registrar el cumplimiento', error);
    return false;
  }
}
