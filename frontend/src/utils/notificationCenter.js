// Lógica del centro de notificaciones web: clasificación, filtros, agrupación y textos.
const startsWithAny = (value, prefixes) => prefixes.some(prefix => value.startsWith(prefix));

export function notificationModule(code) {
  const value = String(code || '').toLowerCase();
  if (value.startsWith('solicitudes_')) return 'Solicitudes';
  if (value.startsWith('enex_')) return 'Combustibles';
  if (value.endsWith('_imputacion_pendiente')) return value.startsWith('rrhh_') ? 'Recursos Humanos' : value.startsWith('maquinaria_') ? 'Maquinaria' : 'Gastos';
  if (startsWithAny(value, ['maquinaria_', 'mantenimiento_', 'obra_reporte_maquinaria'])) return 'Maquinaria';
  if (startsWithAny(value, ['obra_reporte_avance', 'avance_', 'especialidad_', 'reportes_diarios_'])) return 'Avance';
  if (startsWithAny(value, ['rrhh_', 'personal_', 'asistencia_'])) return 'Recursos Humanos';
  if (startsWithAny(value, ['prevencion_registro_', 'prevencion_cumplimiento_pendiente', 'formulario_'])) return 'Formularios';
  if (startsWithAny(value, ['prevencion_', 'cumplimiento_', 'incidente_'])) return 'Prevención';
  if (startsWithAny(value, ['calidad_', 'rdi_', 'nc_', 'recepcion_'])) return 'Calidad';
  if (value.startsWith('acreditacion_')) return 'Acreditaciones';
  if (startsWithAny(value, ['bodega_', 'stock_', 'material_'])) return 'Bodega';
  if (startsWithAny(value, ['facturacion_', 'factura_', 'dte_'])) return 'Facturación';
  if (startsWithAny(value, ['gastos_', 'gasto_'])) return 'Gastos';
  return 'Obras';
}

export function notificationPriority(item) {
  const explicit = String(item?.payload?.prioridad || item?.payload?.priority || '').toLowerCase();
  if (explicit) return explicit;
  const code = String(item?.evento_codigo || '').toLowerCase();
  if (/falla|vencid|incidente|accidente|rechaz|error|sobrecosto/.test(code)) return 'alta';
  if (/pendiente|observad|mantenimiento|plazo/.test(code)) return 'media';
  return 'normal';
}

export const isImportant = item => ['alta', 'media'].includes(notificationPriority(item));

// El detalle llega con la obra al inicio y a veces repite el código del equipo; la obra ya se muestra aparte.
export function notificationDetail(item) {
  let text = String(item?.payload?.detalle || item?.payload?.mensaje || item?.payload?.resumen || '').replace(/\s+/g, ' ').trim();
  const work = String(item?.obra_nombre || '').trim();
  if (work && text.toLowerCase().startsWith(work.toLowerCase())) {
    const rest = text.slice(work.length);
    if (/^\s*[·.]\s*/.test(rest)) text = rest.replace(/^\s*[·.]\s*/, '');
  }
  return text.replace(/([^·.\s][^·.]*?)\. \1(?= ·|$)/, '$1');
}

export function filterNotifications(items, { query = '', status = 'unread', module = 'Todos', importantOnly = false } = {}) {
  const needle = query.trim().toLowerCase();
  return items.filter(item => {
    if (status === 'unread' && item.leida_at) return false;
    if (module !== 'Todos' && notificationModule(item.evento_codigo) !== module) return false;
    if (importantOnly && !isImportant(item)) return false;
    if (!needle) return true;
    return `${item.asunto || ''} ${item.obra_nombre || ''} ${notificationDetail(item)} ${notificationModule(item.evento_codigo)}`.toLowerCase().includes(needle);
  });
}

// Módulos presentes en la vista, del que tiene más avisos al que tiene menos.
export function moduleCounts(items) {
  const counts = new Map();
  for (const item of items) {
    const name = notificationModule(item.evento_codigo);
    counts.set(name, (counts.get(name) || 0) + 1);
  }
  return [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'es'));
}

const dayKey = date => `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
const capitalize = text => text.charAt(0).toUpperCase() + text.slice(1);

export function dayLabel(value, now = new Date()) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Sin fecha';
  if (dayKey(date) === dayKey(now)) return 'Hoy';
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (dayKey(date) === dayKey(yesterday)) return 'Ayer';
  return capitalize(date.toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long', ...(date.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }) }));
}

export function groupByDay(items, now = new Date()) {
  const groups = [];
  for (const item of items) {
    const label = dayLabel(item.created_at, now);
    const last = groups[groups.length - 1];
    if (last?.label === label) last.items.push(item); else groups.push({ label, items: [item] });
  }
  return groups;
}

export function timeLabel(value, now = new Date()) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const minutes = Math.floor((now.getTime() - date.getTime()) / 60000);
  if (minutes >= 0 && minutes < 1) return 'Ahora';
  if (minutes >= 0 && minutes < 60) return `Hace ${minutes} min`;
  if (minutes >= 0 && dayKey(date) === dayKey(now)) return `Hace ${Math.floor(minutes / 60)} h`;
  return date.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hour12: false });
}

// Nombre visible de la persona; el usuario de ingreso queda solo como respaldo.
export function userDisplayName(user) {
  return String(user?.nombre || '').trim() || String(user?.usuario || '').trim() || 'Usuario';
}

export function userInitials(user) {
  const words = userDisplayName(user).split(/\s+/).filter(Boolean);
  return (words.length > 1 ? words[0][0] + words[1][0] : words[0].slice(0, 2)).toUpperCase();
}
