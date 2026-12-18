// Datos de presentación para el personal y los equipos asignados a una obra.
import { workerAdditionalCenters } from './workerCenters.js';

const normalize = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

export const EQUIPMENT_STATES = ['Operativo', 'En Mantención', 'Fuera de Servicio'];

/** Fecha ISO (o timestamp) a dd-mm-aaaa, sin desfase por zona horaria. */
export function formatDateCl(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ''));
  return match ? `${match[3]}-${match[2]}-${match[1]}` : '';
}

/** Estado operacional real del equipo, tolerante a textos antiguos. */
export function equipmentState(equipment) {
  const status = normalize(equipment?.estado_equipo);
  if (/mantencion|mantenimiento/.test(status)) return { code: 'mantencion', value: 'En Mantención', label: 'En mantención', className: 'bg-orange-50 text-orange-900 border-orange-200' };
  if (/paraliz|fuera de servicio|inoperativ|baja/.test(status)) return { code: 'fuera_servicio', value: 'Fuera de Servicio', label: 'Fuera de servicio', className: 'bg-red-50 text-red-800 border-red-200' };
  return { code: 'operativo', value: 'Operativo', label: 'Operativo', className: 'bg-emerald-50 text-emerald-800 border-emerald-200' };
}

/**
 * Primer día de la asignación vigente del equipo en la obra. Los cambios de tarifa abren períodos
 * nuevos con el mismo asignacion_id, por lo que se toma el inicio más antiguo de esa asignación.
 */
export function equipmentAssignedSince(equipment, periods = [], today) {
  const own = periods.filter(p => String(p.equipo_id) === String(equipment?.id) && p.desde);
  const current = own.filter(p => p.desde <= today && (!p.hasta || p.hasta > today)).sort((a, b) => b.desde.localeCompare(a.desde))[0];
  if (!current) return equipment?.fecha_asig ? String(equipment.fecha_asig).slice(0, 10) : null;
  const group = String(current.asignacion_id || current.id);
  return own.filter(p => String(p.asignacion_id || p.id) === group).map(p => p.desde).sort()[0];
}

/** Equipo principal del que un aditamento hereda el horómetro (solo un nivel, misma empresa). */
export function meterParent(equipment, allEquipment = []) {
  if (!equipment?.equipo_principal_id) return null;
  const parent = allEquipment.find(item => String(item.id) === String(equipment.equipo_principal_id));
  if (!parent || parent.empresa !== equipment.empresa || parent.equipo_principal_id) return null;
  return { id: parent.id, patente: parent.patente, tipo: parent.tipo, horometro_inicial: parent.horometro_inicial };
}

/** Suspensión de cobro vigente: el último cambio de estado la activó y aún no se reanuda. */
export function activeChargeSuspension(history = [], equipmentId) {
  const last = history.filter(row => String(row.equipo_id) === String(equipmentId)).sort((a, b) => Number(b.id) - Number(a.id))[0];
  return last?.cobro_suspendido && !last.cobro_reanudado_desde ? last : null;
}

/**
 * Fecha desde la que el trabajador está en la obra: la asignación directa usa fecha_asig; quien llega
 * por un centro de gestión adicional usa el inicio de ese vínculo.
 */
export function workerAssignedSince(worker, work, links = []) {
  if (worker.obra_nombre === work.nombre) return worker.fecha_asig ? String(worker.fecha_asig).slice(0, 10) : null;
  const link = workerAdditionalCenters(worker, links).find(item => String(item.centro_gestion_id) === String(work.centro_gestion_id));
  return link?.fecha_inicio ? String(link.fecha_inicio).slice(0, 10) : null;
}
