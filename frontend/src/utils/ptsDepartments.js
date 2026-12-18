// Reglas puras de la biblioteca de PTS por departamento.

export const ALL_DEPARTMENTS = 'todos';
export const NO_DEPARTMENT = 'sin';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Separa un texto con correos (coma, punto y coma, espacio o salto de línea) en correos válidos y únicos. */
export function parseEmails(text) {
  const valid = [], invalid = [];
  for (const raw of String(text || '').split(/[\s,;]+/)) {
    const email = raw.trim().toLowerCase();
    if (!email) continue;
    if (!EMAIL.test(email)) invalid.push(raw.trim());
    else if (!valid.includes(email)) valid.push(email);
  }
  return { valid, invalid };
}

/** Procedimientos visibles en la pestaña elegida. */
export function filterByDepartment(procedures, tab) {
  if (tab === ALL_DEPARTMENTS) return procedures;
  if (tab === NO_DEPARTMENT) return procedures.filter(item => item.departamento_id == null);
  return procedures.filter(item => String(item.departamento_id) === String(tab));
}

/** Pestañas: Todos, un departamento por fila configurada y, si hace falta, Sin departamento. */
export function departmentTabs(procedures, departments) {
  const count = id => procedures.filter(item => String(item.departamento_id) === String(id)).length;
  const known = new Set(departments.map(item => String(item.id)));
  const loose = procedures.filter(item => item.departamento_id == null || !known.has(String(item.departamento_id))).length;
  return [
    { id: ALL_DEPARTMENTS, label: 'Todos', count: procedures.length },
    ...departments.map(item => ({ id: String(item.id), label: item.nombre, count: count(item.id) })),
    ...(loose ? [{ id: NO_DEPARTMENT, label: 'Sin departamento', count: loose }] : []),
  ];
}

/** Correos que reciben la alerta: los marcados para todos los departamentos y los que eligieron este departamento. */
export function alertRecipients(alerts, departmentId) {
  const target = departmentId == null || departmentId === '' ? null : Number(departmentId);
  return [...new Set((alerts || [])
    .filter(alert => alert.todos || (target != null && (alert.departamento_ids || []).map(Number).includes(target)))
    .map(alert => String(alert.correo).trim().toLowerCase())
    .filter(Boolean))];
}

/** Texto corto de a qué departamentos notifica un correo. */
export function alertScopeLabel(alert, departments) {
  if (alert.todos) return 'Todos los departamentos';
  const names = departments.filter(d => (alert.departamento_ids || []).map(Number).includes(Number(d.id))).map(d => d.nombre);
  return names.length ? names.join(', ') : 'Ningún departamento';
}

/** El servidor acepta hasta 10 destinatarios por correo. */
export function chunk(list, size = 10) {
  const out = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const ACTIONS = {
  create: 'Nuevo procedimiento registrado',
  edit: 'Procedimiento actualizado',
  revision: 'Nueva versión de procedimiento',
};

/** Asunto y cuerpo del aviso de actualización. */
export function alertEmail({ mode, procedure, departmentName, actorName, company }) {
  const action = ACTIONS[mode] || ACTIONS.edit;
  const rows = [
    ['Código', procedure.codigo],
    ['Nombre', procedure.nombre],
    ['Versión', procedure.version],
    ['Departamento', departmentName || 'Sin departamento'],
    ['Área / especialidad', procedure.area || '—'],
    ['Documento', procedure.archivo_nombre || 'Sin documento adjunto'],
    ['Actualizado por', actorName || '—'],
  ];
  return {
    subject: `${action}: ${procedure.codigo} · ${procedure.nombre}`.slice(0, 200),
    html: `<div style="max-width:650px;margin:auto;background:white;border-radius:18px;padding:28px;color:#0f172a"><h2 style="margin:0 0 6px">${escapeHtml(action)}</h2><p style="margin:0 0 18px;color:#475569">Biblioteca de Procedimientos de Trabajo Seguro${company ? ` · ${escapeHtml(company)}` : ''}</p><table style="width:100%;border-collapse:collapse;font-size:14px">${rows.map(([label, value]) => `<tr><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;color:#64748b;width:40%">${escapeHtml(label)}</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-weight:bold">${escapeHtml(value)}</td></tr>`).join('')}</table><p style="margin-top:18px;font-size:12px;color:#64748b">Revisa el documento vigente en Obraxis › Prevención › Procedimientos (PTS).</p></div>`,
  };
}

const norm = value => String(value || '').trim().toLowerCase();

/** Áreas de obra disponibles (obras.tipo), sin repetir y ordenadas. */
export function workAreas(works) {
  const seen = new Map();
  for (const work of works || []) {
    const area = String(work?.tipo || '').trim();
    if (area && !seen.has(norm(area))) seen.set(norm(area), area);
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b, 'es'));
}

/**
 * Áreas en las que aplica un PTS. Siempre son áreas de su departamento:
 * todas (por defecto) o solo las elegidas que el departamento aún tenga.
 * Sin departamento devuelve null: el PTS es de la biblioteca corporativa.
 */
export function procedureAreas(procedure, department) {
  if (!department) return null;
  const own = (department.areas || []).map(item => String(item).trim()).filter(Boolean);
  const chosen = new Set((procedure?.areas || []).map(norm).filter(Boolean));
  if (procedure?.todas_areas || !chosen.size) return own;
  return own.filter(item => chosen.has(norm(item)));
}

const departmentOf = (procedure, departments) => procedure?.departamento_id == null ? null
  : (departments || []).find(d => String(d.id) === String(procedure.departamento_id)) || null;

/**
 * PTS que se ven en la prevención de una obra: los que aplican al área de la obra
 * (según su departamento) y los que no tienen departamento (biblioteca corporativa).
 */
export function proceduresForWorkArea(procedures, departments, area) {
  const target = norm(area);
  return (procedures || []).filter(p => {
    const areas = procedureAreas(p, departmentOf(p, departments));
    return areas === null || (Boolean(target) && areas.some(item => norm(item) === target));
  });
}

/** Texto de la columna Área de un PTS. */
export function procedureAreasLabel(procedure, department) {
  const areas = procedureAreas(procedure, department);
  if (areas === null) return 'Todas las obras';
  if (!areas.length) return 'Sin áreas';
  const all = areas.length === (department.areas || []).filter(item => String(item).trim()).length;
  return all && areas.length > 1 ? `Todas (${areas.join(', ')})` : areas.join(', ');
}

const plain = value => norm(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Busca por código, nombre, versión o departamento, sin distinguir mayúsculas ni tildes. Cada palabra debe aparecer. */
export function searchProcedures(procedures, query) {
  const words = plain(query).split(/\s+/).filter(Boolean);
  if (!words.length) return procedures || [];
  return (procedures || []).filter(p => {
    const text = plain([p.codigo, p.nombre, p.version, p.departamento_nombre].join(' '));
    return words.every(word => text.includes(word));
  });
}
