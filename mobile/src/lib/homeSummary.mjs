// Lógica pura de Inicio, la obra activa y el centro de notificaciones (probada en tests/homeSummary.test.cjs).
const day = value => String(value || '').slice(0, 10);
const text = value => String(value || '').trim().toLocaleLowerCase('es-CL');

/** Obra que Inicio muestra: la última que la persona eligió si sigue disponible; si no, la primera de la lista. */
export function pickActiveWork(works, savedId) {
  const list = Array.isArray(works) ? works : [];
  return list.find(work => String(work.id) === String(savedId)) || list[0] || null;
}

/** Resumen del día de una obra para la portada. `data` es lo que guarda workData. */
export function daySummary(data, metrics, today) {
  const reports = (data?.adv || []).filter(row => day(row.fecha || row.fecha_avance || row.created_at) === today).length;
  const marked = new Map();
  for (const row of data?.attendance || []) {
    if (day(row.fecha_marcacion || row.created_at) !== today) continue;
    const key = text(row.rut || row.trabajador || row.id).replace(/[.\-\s]/g, '');
    const old = marked.get(key);
    if (!old || String(row.updated_at || row.created_at || '') > String(old.updated_at || old.created_at || '')) marked.set(key, row);
  }
  const present = [...marked.values()].filter(row => text(row.asistencia || row.estado).includes('pres')).length;
  const used = new Set((data?.usage || []).filter(row => day(row.fecha) === today).map(row => String(row.equipo_id)));
  const equipment = (data?.equip || []).filter(item => !/baja|vendid/.test(text(item.estado_equipo)));
  const withoutReport = equipment.filter(item => !used.has(String(item.id))).length;
  const progress = Number(metrics?.progress) || 0, planned = Number(metrics?.planned) || 0;
  const late = (metrics?.detail || []).filter(part => part.planned > part.pct + 0.1 && part.pct < 100);
  return { reports, present, workers: (data?.workers || []).length, marked: marked.size, equipment: equipment.length, withoutReport, progress, planned, gap: progress - planned, late };
}

/** Lo que pide atención hoy, ordenado por urgencia. Solo usa datos ya cargados; nunca inventa. */
export function attentionItems(summary, upcoming, access = {}) {
  const items = [];
  if (access.equipos !== false) {
    const overdue = (upcoming || []).filter(entry => entry.remaining <= 0);
    if (overdue.length) items.push({ key: 'mantencion', tone: 'red', icon: 'construct-outline', section: 'equipos', title: overdue.length === 1 ? 'Mantención vencida' : `${overdue.length} mantenciones vencidas`, detail: `${overdue[0].item.tipo || 'Equipo'} · ${overdue[0].item.patente || 'S/P'}` });
    if (summary.equipment && summary.withoutReport) items.push({ key: 'uso', tone: 'amber', icon: 'speedometer-outline', section: 'equipos', title: summary.withoutReport === 1 ? '1 equipo sin reporte de uso hoy' : `${summary.withoutReport} equipos sin reporte de uso hoy`, detail: 'Registra horómetro o kilometraje del día' });
  }
  if (access.avance !== false) {
    if (summary.late.length) items.push({ key: 'atraso', tone: 'amber', icon: 'time-outline', section: 'estadisticas', title: summary.late.length === 1 ? '1 partida bajo el plan' : `${summary.late.length} partidas bajo el plan`, detail: summary.late[0].partida });
    if (!summary.reports) items.push({ key: 'avance', tone: 'blue', icon: 'trending-up-outline', section: 'avance', title: 'Sin avance registrado hoy', detail: 'Registra lo ejecutado antes de cerrar el día' });
  }
  if (access.asistencia !== false && summary.workers && !summary.marked) items.push({ key: 'asistencia', tone: 'blue', icon: 'people-outline', section: 'asistencia', title: 'Asistencia de hoy sin marcar', detail: `${summary.workers} personas asignadas a la obra` });
  return items;
}

/** Texto corto de la brecha frente al plan. */
export function gapLabel(progress, planned, hasPlan = true) {
  if (!hasPlan) return 'Sin plan cargado';
  const gap = Math.round((Number(progress) || 0) - (Number(planned) || 0));
  if (gap === 0) return 'Según el plan';
  const points = Math.abs(gap) === 1 ? '1 punto' : `${Math.abs(gap)} puntos`;
  return gap < 0 ? `${points} bajo el plan` : `${points} sobre el plan`;
}

/** Agrupa los avisos por día (Hoy, Ayer, fecha) y, dentro del día, junta los del mismo asunto y obra. */
export function groupNotifications(items, today) {
  const shift = (value, days) => { const d = new Date(`${value}T12:00:00`); d.setDate(d.getDate() + days); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const local = value => { const d = new Date(value); return Number.isFinite(d.getTime()) ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` : ''; };
  const yesterday = shift(today, -1), sections = new Map();
  for (const item of [...(items || [])].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))) {
    const date = local(item.created_at);
    const label = date === today ? 'Hoy' : date === yesterday ? 'Ayer' : date ? `${date.slice(8, 10)}/${date.slice(5, 7)}/${date.slice(0, 4)}` : 'Sin fecha';
    if (!sections.has(label)) sections.set(label, new Map());
    const groups = sections.get(label), key = `${item.evento_codigo || ''}|${text(item.asunto)}|${text(item.obra_nombre)}`;
    if (!groups.has(key)) groups.set(key, { key: `${label}|${key}`, title: item.asunto || 'Nueva notificación', work: item.obra_nombre || 'Nivel empresa', items: [], unread: 0, latest: item.created_at });
    const group = groups.get(key); group.items.push(item); if (!item.leida_at) group.unread += 1;
  }
  return [...sections].map(([label, groups]) => ({ label, groups: [...groups.values()] }));
}
