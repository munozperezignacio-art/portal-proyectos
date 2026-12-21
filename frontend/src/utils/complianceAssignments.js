// Asignación de cumplimientos de prevención a varias personas a la vez.
const plain = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
const listOf = value => (Array.isArray(value) ? value : String(value || '').split(',')).map(item => String(item).trim()).filter(Boolean);

export const assignmentRoles = users => [...new Set((users || []).map(person => person.rol).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
export const assignmentWorks = users => [...new Set((users || []).flatMap(person => listOf(person.obras)).filter(name => plain(name) !== 'todas'))].sort((a, b) => a.localeCompare(b, 'es'));

/** Usuarios que calzan con el rol, la obra y el texto buscado. "Todas" las obras calza con cualquier obra. */
export function filterAssignmentUsers(users, { role = '', work = '', search = '' } = {}) {
  const words = plain(search).split(/\s+/).filter(Boolean);
  return (users || []).filter(person => {
    if (role && person.rol !== role) return false;
    if (work) {
      const works = listOf(person.obras).map(plain);
      if (!works.includes('todas') && !works.includes(plain(work))) return false;
    }
    const text = plain([person.nombre, person.usuario, person.cargo, person.rol].join(' '));
    return words.every(word => text.includes(word));
  });
}

/**
 * Filas a insertar, una por persona. Omite a quien ya tiene activo el mismo formulario
 * con la misma frecuencia, que la base de datos no permite repetir.
 */
export function buildAssignments({ company, users, form, frequency, limit, weekday, monthDay, notify, from, until }, existing = []) {
  if (!company || !form?.id) throw new Error('Selecciona un formulario.');
  if (!users?.length) throw new Error('Selecciona al menos una persona.');
  if (from && until && until < from) throw new Error('La fecha de término no puede ser anterior a la de inicio.');
  const taken = new Set((existing || []).filter(item => item.activo !== false && Number(item.formulario_id) === Number(form.id) && item.frecuencia === frequency).map(item => Number(item.usuario_id)));
  const rows = [], skipped = [];
  for (const person of users) {
    if (taken.has(Number(person.id))) { skipped.push(person); continue; }
    taken.add(Number(person.id));
    rows.push({
      empresa: company, usuario_id: Number(person.id), formulario_id: Number(form.id),
      trabajador_rut: person.trabajador_rut || person.usuario || '', trabajador_nombre: String(person.nombre || person.usuario || '').trim(),
      registro_nombre: String(form.titulo || '').trim(), frecuencia: frequency, hora_limite: limit || '17:00',
      dia_semana: frequency === 'Semanal' ? Number(weekday) || 4 : null, dia_mes: frequency === 'Mensual' ? Math.min(28, Math.max(1, Number(monthDay) || 20)) : null,
      notificar_pendiente: notify !== false, activo: true,
      // Sin fechas no se envían estas columnas: así la asignación simple no depende de ellas.
      ...(from || until ? { vigente_desde: from || null, vigente_hasta: until || null } : {}),
    });
  }
  return { rows, skipped };
}

/** Cambio que deja la asignación en pausa o la reanuda. */
export function pauseChange({ from, until, reason } = {}) {
  if (!from) return { pausa_desde: null, pausa_hasta: null, pausa_motivo: null };
  if (until && until < from) throw new Error('El término de la pausa no puede ser anterior a su inicio.');
  return { pausa_desde: from, pausa_hasta: until || null, pausa_motivo: String(reason || '').trim().slice(0, 200) || null };
}

/** Asignaciones agrupadas por trabajador, en orden alfabético, para mostrarlas juntas. */
export function groupAssignments(assignments) {
  const groups = new Map();
  for (const item of assignments || []) {
    const key = String(item.usuario_id ?? item.trabajador_rut ?? item.trabajador_nombre);
    if (!groups.has(key)) groups.set(key, { key, name: item.trabajador_nombre || 'Responsable', rut: item.trabajador_rut || '', items: [] });
    groups.get(key).items.push(item);
  }
  return [...groups.values()].sort((left, right) => left.name.localeCompare(right.name, 'es'))
    .map(group => ({ ...group, items: group.items.sort((left, right) => String(left.registro_nombre).localeCompare(String(right.registro_nombre), 'es')) }));
}

/**
 * Cambio para editar una asignación sin perder su historial: frecuencia, día, hora, aviso y vigencia.
 * La persona y el formulario no cambian; para eso se crea otra asignación.
 */
export function editChange(assignment, { frequency, limit, weekday, monthDay, notify, from, until }, existing = []) {
  if (!['Diario', 'Semanal', 'Mensual'].includes(frequency)) throw new Error('Selecciona una frecuencia.');
  if (!/^\d{2}:\d{2}/.test(String(limit || ''))) throw new Error('Indica la hora límite.');
  if (from && until && until < from) throw new Error('La fecha de término no puede ser anterior a la de inicio.');
  const repeated = (existing || []).some(item => Number(item.id) !== Number(assignment.id) && item.activo !== false && Number(item.usuario_id) === Number(assignment.usuario_id)
    && Number(item.formulario_id) === Number(assignment.formulario_id) && item.frecuencia === frequency);
  if (repeated) throw new Error(`Esta persona ya tiene ese formulario con frecuencia ${frequency.toLowerCase()}.`);
  const dated = from || until || assignment.vigente_desde || assignment.vigente_hasta;
  return {
    frecuencia: frequency, hora_limite: String(limit).slice(0, 5),
    dia_semana: frequency === 'Semanal' ? Number(weekday) || 4 : null, dia_mes: frequency === 'Mensual' ? Math.min(28, Math.max(1, Number(monthDay) || 20)) : null,
    notificar_pendiente: notify !== false,
    ...(dated ? { vigente_desde: from || null, vigente_hasta: until || null } : {}),
  };
}
