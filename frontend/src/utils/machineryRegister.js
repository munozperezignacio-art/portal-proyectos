// Registro de uso de Maquinaria: filtros compartidos por las pestañas Reportes y Checklists.
const DAY = /^\d{4}-\d{2}-\d{2}/;

function localDay(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

// El checklist guarda la fecha declarada al llenarlo; si falta, vale el día en que se registró.
export const checklistDay = row => {
  const declared = String(row?.identidad?.fecha || '');
  return DAY.test(declared) ? declared.slice(0, 10) : localDay(row?.created_at);
};
export const checklistEquipmentId = row => String(row?.checklist_equipo_id || row?.identidad?.equipo_id || '');
export const reportDay = row => DAY.test(String(row?.fecha || '')) ? String(row.fecha).slice(0, 10) : localDay(row?.created_at);

export const EMPTY_REGISTER_FILTERS = {from: '', to: '', equipment: '', onlyAlerts: false};
export const registerFiltersActive = filters => Boolean(filters?.from || filters?.to || filters?.equipment || filters?.onlyAlerts);

function inRange(day, {from = '', to = ''} = {}) {
  if (!from && !to) return true;
  return Boolean(day) && (!from || day >= from) && (!to || day <= to);
}

export function filterReports(rows, filters = {}) {
  return (rows || []).filter(row => inRange(reportDay(row), filters)
    && (!filters.equipment || String(row.equipo_id) === String(filters.equipment)));
}

export function filterChecklists(rows, filters = {}, alertIds = new Set()) {
  return (rows || []).filter(row => inRange(checklistDay(row), filters)
    && (!filters.equipment || checklistEquipmentId(row) === String(filters.equipment))
    && (!filters.onlyAlerts || alertIds.has(row.id)));
}

export function equipmentLabel(equipment, fallback = '') {
  if (!equipment) return fallback || 'Equipo no disponible';
  return [equipment.tipo, equipment.patente ? `(${equipment.patente})` : ''].filter(Boolean).join(' ') || fallback || `Equipo ${equipment.id}`;
}

export const displayDay = day => DAY.test(String(day || '')) ? String(day).slice(0, 10).split('-').reverse().join('-') : (day || 'Sin fecha');
