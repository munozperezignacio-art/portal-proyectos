// Mirrors public.equipo_obras_fecha: the works an equipment was assigned to on a given date.
// Assignment periods win; without periods, the current assignment counts from its start date.
export function worksForEquipmentOnDate({ equipment, periods = [], works = [], date }) {
  if (!equipment || !/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return [];
  const own = periods.filter(p => String(p.equipo_id) === String(equipment.id));
  let ids;
  if (own.length) {
    ids = new Set(own.filter(p => p.desde <= date && (!p.hasta || date < p.hasta)).map(p => String(p.obra_id)));
    return works.filter(w => ids.has(String(w.id))).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  }
  const since = String(equipment.fecha_asig || equipment.created_at || '').slice(0, 10);
  if (!equipment.obra_nombre || (since && since > date)) return [];
  return works.filter(w => w.nombre === equipment.obra_nombre);
}
