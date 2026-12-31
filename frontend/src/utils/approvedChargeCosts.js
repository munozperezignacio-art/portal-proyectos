// Costos de la obra: el cargo mensual de equipos que la obra aprobó pasa a ser el costo
// de los equipos propios en ese período. No se guarda nada: se calcula al leer, así que
// reabrir el cargo devuelve el mes al cálculo por asignación y reportes.
import {costState} from './costControl.js';

const key = (id, date) => `${id}:${date}`;

/** Cargos emitidos y aprobados de la empresa. Si la base aún no tiene la revisión, no hay ninguno. */
export async function listApprovedCharges(db, company) {
  try {
    const {data, error} = await db.from('maquinaria_cargos_obra').select('id,obra_id,desde,hasta,total,documento,revision')
      .eq('empresa', company).eq('estado', 'emitido').eq('revision_estado', 'aprobado').order('desde').range(0, 499);
    return error ? [] : data || [];
  } catch { return []; }
}

/**
 * Reemplaza los días de equipos propios dentro de cada cargo aprobado por lo que dice el cargo.
 *  - Un día que el cargo no cobra deja de ser costo.
 *  - Un día que el cargo cobra y no estaba en costos, se agrega.
 *  - Los arrendados y los días fuera del período no cambian.
 *  - Un día de equipo compartido "por resolver" dentro del período queda resuelto por el cargo:
 *    cobrado si el cargo lo cobra, sin costo si no. Y si el cargo aprobado de OTRA obra cobra ese
 *    día, deja de estar por resolver aquí, para que no se cuente dos veces.
 * `rows` puede traer días por resolver (`pendiente_obra`); `charges` son los aprobados de la empresa.
 * `rentedIds`: equipos arrendados; `known`: false si no se pudo leer la flota (entonces no se rectifica,
 * para no quitar costos de arrendados por error).
 * Devuelve las filas y un resumen por cargo: {id, desde, hasta, antes, despues}.
 */
export function applyApprovedCharges(rows, charges, {rentedIds = [], known = true, periods = [], obraId, obraName, cutoff} = {}) {
  if (!known || !charges?.length) return {rows, summary: []};
  const rented = new Set(rentedIds.map(String));
  const summary = [];
  // Días que el cargo aprobado de otra obra ya cobra: aquí no pueden seguir por resolver.
  const claimed = new Set();
  for (const charge of charges) if (String(charge.obra_id) !== String(obraId))
    for (const d of charge.documento?.daily || []) if (!rented.has(String(d.equipmentId)) && Number(d.amount) > 0) claimed.add(key(d.equipmentId, d.date));
  let current = claimed.size ? rows.filter(r => !(r.pendiente_obra && claimed.has(key(r.equipo_id, r.fecha)))) : rows;
  // Si dos cargos aprobados se cruzan, manda el aprobado más tarde.
  const ordered = charges.filter(c => String(c.obra_id) === String(obraId)).sort((a, b) => String(a.revision?.aprobado_at || '').localeCompare(String(b.revision?.aprobado_at || '')) || Number(a.id) - Number(b.id));
  for (const charge of ordered) {
    const doc = charge.documento || {}, from = String(charge.desde).slice(0, 10), through = String(charge.hasta).slice(0, 10);
    const approved = new Map();
    for (const d of doc.daily || []) {
      if (rented.has(String(d.equipmentId)) || d.date < from || d.date > through) continue;
      const k = key(d.equipmentId, d.date), old = approved.get(k);
      approved.set(k, {equipmentId: String(d.equipmentId), date: d.date, code: d.code, amount: (old?.amount || 0) + (Number(d.amount) || 0), hours: (old?.hours || 0) + (Number(d.hours) || 0)});
    }
    const inScope = r => r.fecha >= from && r.fecha <= through && !rented.has(String(r.equipo_id));
    const replaced = new Map(current.filter(inScope).map(r => [key(r.equipo_id, r.fecha), r]));
    const before = [...replaced.values()].reduce((sum, r) => sum + (Number(r.monto) || 0), 0);
    const added = [];
    for (const [k, d] of approved) {
      if (!(d.amount > 0)) continue;
      const old = replaced.get(k)?.pendiente_obra ? null : replaced.get(k);
      const period = old ? null : periods.find(p => String(p.equipo_id) === d.equipmentId && String(p.obra_id) === String(obraId) && p.desde <= d.date && (!p.hasta || d.date < p.hasta))
        || periods.find(p => String(p.equipo_id) === d.equipmentId);
      const base = old || {equipo_id: d.equipmentId, equipo_tipo: period?.equipo_tipo || '', equipo_patente: period?.equipo_patente || d.code || '', periodo_id: period?.id || null, obra_id: obraId, obra_nombre: obraName, reporte_id: k};
      const row = {...base, equipo_id: d.equipmentId, fecha: d.date, monto: d.amount, monto_base: old ? old.monto : null, pendiente_obra: false, origen_costo: 'Cargo aprobado por la obra', cargo_aprobado_id: charge.id, estado_costo: 'confirmado'};
      added.push({...row, estado_costo: costState(row, cutoff)});
    }
    current = [...current.filter(r => !inScope(r)), ...added];
    summary.push({id: charge.id, desde: from, hasta: through, antes: before, despues: added.reduce((sum, r) => sum + r.monto, 0), quitados: [...replaced.keys()].filter(k => !(approved.get(k)?.amount > 0)).length, agregados: added.filter(r => r.monto_base === null).length});
  }
  current.sort((a, b) => b.fecha.localeCompare(a.fecha) || String(a.equipo_id).localeCompare(String(b.equipo_id)));
  return {rows: current, summary};
}
