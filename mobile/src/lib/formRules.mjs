export const WORK_COLUMNS = [
  { key: 'nombre', label: 'Obra' },
  { key: 'admin_contrato', label: 'Administrador' },
  { key: 'ubicacion', label: 'Ubicación' },
  { key: 'oficina_tecnica', label: 'Oficina técnica' },
  { key: 'cliente', label: 'Mandante' },
  { key: 'prevencionista', label: 'Prevencionista' },
  { key: 'tipo', label: 'Especialidad' }
];
export const RESPONSIBLE_COLUMNS = [{ key: 'nombre', label: 'Responsable' }, { key: 'cargo', label: 'Cargo' }];

export function responsibleCatalog(field, people, assignments, centers, today) {
  const normalize = value => String(value || '').trim().toLocaleLowerCase('es');
  const cargos = new Set((field.cargos || []).map(normalize).filter(Boolean));
  const allowedCenters = new Set(centers.map(center => String(center.id)));
  if (!cargos.size) return [];
  return people.filter(person => cargos.has(normalize(person.cargo)) && (!person.fecha_inicio_contrato || person.fecha_inicio_contrato <= today) && (!person.fecha_vencimiento_contrato || person.fecha_vencimiento_contrato >= today)).flatMap(person => {
    const membership = assignments.filter(item => String(item.trabajador_id) === String(person.id) && item.fecha_inicio <= today && (!item.fecha_termino || item.fecha_termino >= today));
    const ids = new Set(membership.map(item => String(item.centro_gestion_id)));
    if (person.centro_gestion_id && (!person.fecha_asig || person.fecha_asig <= today)) ids.add(String(person.centro_gestion_id));
    // Legacy workers can still be linked by the exact work name, never by a fuzzy match.
    if (!ids.size && person.obra_nombre && (!person.fecha_asig || person.fecha_asig <= today)) centers.filter(center => normalize(center.obra_nombre) === normalize(person.obra_nombre)).forEach(center => ids.add(String(center.id)));
    return [...ids].filter(id => allowedCenters.has(id)).map(id => ({ _id: `${person.id}:${id}`, _display: `${person.nombre} · ${person.cargo}`, centro_gestion_id: Number(id), nombre: person.nombre, cargo: person.cargo }));
  });
}

// Datos de ficha que un formulario puede mostrar de un trabajador. Lista cerrada:
// RUT, remuneraciones, previsión, cuenta bancaria y contacto nunca salen por aquí.
export const PERSONNEL_COLUMNS = [
  { key: 'nombre', label: 'Trabajador' },
  { key: 'cargo', label: 'Cargo' },
  { key: 'area', label: 'Área' },
  { key: 'fecha_ingreso_obra', label: 'Fecha de ingreso a obra o centro de trabajo' },
  { key: 'fecha_inicio_contrato', label: 'Fecha de inicio de contrato' }
];

// Personal vigente de las obras o centros indicados, un registro por persona y centro.
// `field.cargos` es un filtro opcional; sin cargos se lista todo el personal del centro.
export function personnelCatalog(field, people, assignments, centers, today) {
  const normalize = value => String(value || '').trim().toLocaleLowerCase('es');
  const date = value => { const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || '')); return match ? `${match[3]}-${match[2]}-${match[1]}` : ''; };
  const cargos = new Set((field.cargos || []).map(normalize).filter(Boolean));
  const allowedCenters = new Set(centers.map(center => String(center.id)));
  const allowedKeys = new Set(PERSONNEL_COLUMNS.map(column => column.key));
  const keys = [...new Set(['nombre', ...(field.autofillKeys || [])])].filter(key => allowedKeys.has(key));
  const byWorker = new Map();
  for (const item of assignments) {
    if (!(item.fecha_inicio <= today) || (item.fecha_termino && item.fecha_termino < today)) continue;
    const list = byWorker.get(String(item.trabajador_id)) || [];
    list.push(item); byWorker.set(String(item.trabajador_id), list);
  }
  return people.filter(person => person.nombre && (!cargos.size || cargos.has(normalize(person.cargo))) && (!person.fecha_inicio_contrato || person.fecha_inicio_contrato <= today) && (!person.fecha_vencimiento_contrato || person.fecha_vencimiento_contrato >= today)).flatMap(person => {
    const since = new Map();
    for (const item of byWorker.get(String(person.id)) || []) {
      const id = String(item.centro_gestion_id);
      if (!since.has(id) || item.fecha_inicio > since.get(id)) since.set(id, item.fecha_inicio);
    }
    const assigned = !person.fecha_asig || person.fecha_asig <= today;
    if (person.centro_gestion_id && assigned && !since.has(String(person.centro_gestion_id))) since.set(String(person.centro_gestion_id), person.fecha_asig || '');
    // Fichas antiguas sin centro: sólo por nombre exacto de la obra, nunca aproximado.
    if (!since.size && person.obra_nombre && assigned) centers.filter(center => normalize(center.obra_nombre) === normalize(person.obra_nombre)).forEach(center => since.set(String(center.id), person.fecha_asig || ''));
    return [...since].filter(([id]) => allowedCenters.has(id)).map(([id, ingreso]) => {
      const safe = { nombre: person.nombre, cargo: person.cargo || '', area: person.area || '', fecha_ingreso_obra: date(ingreso), fecha_inicio_contrato: date(person.fecha_inicio_contrato) };
      return { _id: `${person.id}:${id}`, _display: [person.nombre, person.cargo].filter(Boolean).join(' · '), centro_gestion_id: Number(id), ...Object.fromEntries(keys.map(key => [key, safe[key]])) };
    });
  }).sort((a, b) => a._display.localeCompare(b._display, 'es'));
}

export function workCatalog(field, works) {
  const allowed = new Set(WORK_COLUMNS.map(column => column.key));
  const keys = ['nombre', ...(field.autofillKeys || [])].filter(key => allowed.has(key));
  return works.map(work => ({
    _id: String(work.id), _display: work.nombre,
    obra_id: work.id, centro_gestion_id: work.centro_gestion_id,
    ...Object.fromEntries(keys.map(key => [key, work[key] ?? '']))
  }));
}

// Conditions may reference an earlier question only. Hidden parents cannot
// activate children, even when the client still holds an old answer.
export function visibleFormFields(fields, answers = {}) {
  const active = new Set();
  return fields.filter(field => {
    const rule = field.showWhen;
    if (rule) {
      const value = answers?.[rule.fieldId];
      if (!active.has(String(rule.fieldId)) ||
          !(Array.isArray(value) ? value.includes(rule.equals) : value === rule.equals)) return false;
    }
    active.add(String(field.id));
    return true;
  });
}

export function removeHiddenAnswers(fields, answers) {
  const active = new Set(visibleFormFields(fields,answers).map(f => String(f.id)));
  for (const f of fields) if (!active.has(String(f.id))) delete answers[f.id];
}

// Shared by the public UI and the server: required controls cannot be bypassed.
export function validateFormAnswers(fields, answers) {
  const errors = [];
  for (const field of visibleFormFields(fields,answers)) {
    const value = answers?.[field.id];
    const empty = value == null || value === '' || (typeof value === 'string' && !value.trim()) || (Array.isArray(value) && !value.length);
    const fail = message => errors.push(`${field.label || 'Campo'}: ${message}`);
    if (empty) { if (field.required) fail('es obligatorio.'); continue; }
    switch (field.type) {
      case 'number': {
        const n = Number(value);
        if (!['string','number'].includes(typeof value) || !/^-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(String(value)) || !Number.isFinite(n) || (field.min != null && n < field.min) || (field.max != null && n > field.max)) fail('ingresa un número válido.');
        break;
      }
      case 'email':
        if (typeof value !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) fail('ingresa un correo válido.');
        break;
      case 'tel':
        if (typeof value !== 'string' || !/^[+\d() .-]+$/.test(value) || !/\d/.test(value)) fail('ingresa un teléfono válido.');
        break;
      case 'text': case 'textarea':
        if (typeof value !== 'string' && typeof value !== 'number') fail('texto inválido.');
        break;
      case 'date': {
        const date = new Date(`${value}T00:00:00Z`);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) fail('usa una fecha válida.');
        break;
      }
      case 'time':
        if (!/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(value)) fail('usa una hora válida.');
        break;
      case 'select': case 'radio':
        if (!(field.options || []).includes(value)) fail('selecciona una alternativa válida.');
        break;
      case 'checkbox':
        if (!Array.isArray(value) || value.some(item => !(field.options || []).includes(item))) fail('selecciona alternativas válidas.');
        break;
      case 'status_switch':
        if (!['Cumple', 'No Cumple', 'N/A'].includes(value)) fail('selecciona un estado válido.');
        break;
      case 'rating':
        if (!Number.isInteger(Number(value)) || Number(value) < 1 || Number(value) > (Number(field.maxRating) || 5)) fail('valor fuera de la escala.');
        break;
      case 'attachments':
        if (!Array.isArray(value) || (field.maxFiles && value.length > field.maxFiles) || (field.multiple === false && value.length > 1) || value.some(a => !a || typeof a.name!=='string' || !a.name.trim() || a.name.length>250 || typeof a.data!=='string' || !/^data:image\/(?:jpeg;base64,\/9j\/|png;base64,iVBORw0KGgo)[A-Za-z0-9+/]*={0,2}$/.test(a.data))) fail('adjunta imágenes JPG o PNG válidas.');
        break;
      case 'photo': case 'signature':
        if (typeof value !== 'string' || !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(value)) fail('imagen o firma inválida.');
        break;
      case 'data_lookup':
        if (typeof value !== 'object' || !value._id) fail('selecciona un registro.');
        break;
      case 'repeater':
        if (!Array.isArray(value)) fail('grupo inválido.');
        else value.forEach((row, index) => {
          const children = field.subFields || [];
          const hasValue = row && Object.values(row).some(item => item != null && item !== '' && (!Array.isArray(item) || item.length));
          if (field.required && !hasValue) fail(`completa el registro ${index + 1}.`);
          errors.push(...validateFormAnswers(children, row).map(error => `${field.label} #${index + 1} · ${error}`));
        });
        break;
      default: fail('tipo de campo no compatible.');
    }
  }
  return errors;
}
export function workQuestion(field) {
  if (field.type === 'data_lookup') return field.source === 'works';
  const name = String(field.label || '').split('·').pop().trim().toLowerCase().replace(/\s*\/\s*/g,'/');
  return field.type === 'text' && /^(?:nombre (?:de (?:la )?|del ))?(?:obra|proyecto|faena|centro de gesti[oó]n)(?:\/(?:obra|proyecto|faena|centro de gesti[oó]n))*$/.test(name);
}
