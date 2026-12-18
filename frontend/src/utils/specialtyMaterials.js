import { MATERIAL_UNITS } from './materialMovement.js';

// A specialty's supply ("insumo") is fixed per work: its name and unit are chosen once in
// Calidad → Configurar and every material entry that selects it inherits that unit.
const clean = value => String(value ?? '').trim();
const key = value => clean(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').toLowerCase();
const number = value => { const n = Number(String(value ?? '').replace(',', '.')); return clean(value) !== '' && Number.isFinite(n) ? n : null; };
const isMissingSupplyColumn = error => /insumo/i.test(`${error?.message || ''} ${error?.details || ''}`) && (['42703', 'PGRST204'].includes(error?.code) || /column|columna|schema cache/i.test(error?.message || ''));
export { isMissingSupplyColumn };

export function specialtySupplies(fixed) {
  const list = Array.isArray(fixed?.insumos) ? fixed.insumos : [];
  return list.filter(s => clean(s?.nombre) && MATERIAL_UNITS.includes(s?.unidad)).map(s => ({
    nombre: clean(s.nombre), unidad: s.unidad,
    m3_por_unidad: s.unidad === 'M3' ? 1 : number(s.m3_por_unidad) > 0 ? number(s.m3_por_unidad) : null,
    nombres_previos: [...new Set((Array.isArray(s.nombres_previos) ? s.nombres_previos : []).map(clean).filter(Boolean))],
  }));
}

// Validates the editable form rows before they are stored in datos_fijos.insumos.
export function supplyDrafts(drafts, saved = []) {
  const seen = new Set();
  return drafts.map((draft, index) => {
    const nombre = clean(draft.nombre), before = saved[index];
    if (!nombre) throw new Error('Indica el nombre del insumo.');
    if (nombre.length > 80) throw new Error('El nombre del insumo admite hasta 80 caracteres.');
    if (!MATERIAL_UNITS.includes(draft.unidad)) throw new Error(`Selecciona la unidad de ${nombre}.`);
    if (seen.has(key(nombre))) throw new Error(`El insumo ${nombre} está repetido.`);
    seen.add(key(nombre));
    const factor = number(draft.m3_por_unidad);
    if (draft.unidad !== 'M3' && clean(draft.m3_por_unidad) !== '' && !(factor > 0)) throw new Error(`La equivalencia en m³ de ${nombre} debe ser mayor que cero.`);
    const previous = String(draft.nombres_previos ?? '').split(/[\n,;]/).map(clean).filter(Boolean);
    // A renamed supply keeps reading the entries saved under its former name.
    if (before && key(before.nombre) !== key(nombre)) previous.push(before.nombre);
    return { nombre, unidad: draft.unidad, ...(draft.unidad !== 'M3' && factor > 0 ? { m3_por_unidad: factor } : {}),
      nombres_previos: [...new Map(previous.map(p => [key(p), p])).values()] };
  });
}

export const supplyDraft = supply => ({ nombre: supply?.nombre || '', unidad: supply?.unidad || '', m3_por_unidad: supply && supply.unidad !== 'M3' && supply.m3_por_unidad ? String(supply.m3_por_unidad) : '', nombres_previos: (supply?.nombres_previos || []).join(', ') });

export function belongsToSupply(row, supply) {
  if (clean(row.insumo)) return key(row.insumo) === key(supply.nombre) || supply.nombres_previos.some(p => key(p) === key(row.insumo));
  return supply.nombres_previos.some(p => key(p) === key(row.material));
}

// Every active supply of the work, with the specialty part it belongs to (used by the Materiales form).
export function workSupplies(settings = [], parts = []) {
  const seen = new Set(), out = [];
  for (const setting of settings) for (const supply of specialtySupplies(setting.datos_fijos)) {
    if (seen.has(key(supply.nombre))) continue;
    seen.add(key(supply.nombre));
    out.push({ ...supply, partida: parts.find(p => String(p.id) === String(setting.partida_id))?.partida || '' });
  }
  return out;
}

// Fields a material movement saves when a supply is selected: the unit is the supply's, never the user's.
export function supplyMovement(data, supplies) {
  if (!clean(data.insumo)) return { insumo: null };
  const supply = supplies.find(s => key(s.nombre) === key(data.insumo));
  if (!supply) throw new Error('El insumo seleccionado ya no está configurado en la especialidad.');
  return { insumo: supply.nombre, unidad: supply.unidad };
}

const weekStart = day => { const d = new Date(`${day}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); };
const nextWeek = day => { const d = new Date(`${day}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + 7); return d.toISOString().slice(0, 10); };

// Placed volume comes from the closed days of the specialty: paladas × balde, as stored when the day closed.
export function placedPiles(sessions, elements, fixed, partId) {
  const bucket = number(fixed?.volumen_cuchara), diameter = number(fixed?.diametro);
  const byId = new Map(elements.map(e => [e.id, e]));
  return sessions.filter(s => s.estado !== 'abierta' && (partId == null || String(s.partida_id) === String(partId))).flatMap(session =>
    (session.datos?.pilas || []).filter(p => p.terminada !== false).map(p => {
      const paladas = number(p.paladas), stored = number(p.volumen);
      const volumen = stored > 0 ? stored : paladas > 0 && bucket > 0 ? paladas * bucket : null;
      const longitud = number(p.longitud) ?? number(byId.get(p.element_id)?.longitud_diseno);
      const d = number(p.diametro) ?? diameter;
      return { fecha: session.fecha, element_id: p.element_id, volumen, diseno: volumen != null && d > 0 && longitud > 0 ? Math.PI * d * d / 4 * longitud : null };
    }));
}

export function supplyStats({ supply, materials = [], sessions = [], elements = [], fixed = {}, partId = null }) {
  const rows = materials.filter(r => r.tipo_movimiento === 'INGRESO' && belongsToSupply(r, supply));
  const sameUnit = rows.filter(r => r.unidad === supply.unidad), otherUnit = rows.length - sameUnit.length;
  const factor = supply.m3_por_unidad;
  const ingresado = sameUnit.reduce((n, r) => n + (Number(r.cantidad) || 0), 0);
  const ingresadoM3 = factor ? ingresado * factor : null;
  const piles = placedPiles(sessions, elements, fixed, partId), withVolume = piles.filter(p => p.volumen != null);
  const colocado = withVolume.reduce((n, p) => n + p.volumen, 0);
  const designed = withVolume.filter(p => p.diseno != null);
  const diseno = designed.reduce((n, p) => n + p.diseno, 0), colocadoDisenado = designed.reduce((n, p) => n + p.volumen, 0);
  const saldo = ingresadoM3 == null ? null : ingresadoM3 - colocado;
  const porPila = withVolume.length ? colocado / withVolume.length : null;
  const guides = new Set(sameUnit.map(r => clean(r.guia)).filter(g => g && g.toUpperCase() !== 'N/A'));
  const byMaterial = [...sameUnit.reduce((map, r) => { const name = clean(r.material) || supply.nombre, k = key(name), cur = map.get(k) || { material: name, cantidad: 0, movimientos: 0 }; cur.cantidad += Number(r.cantidad) || 0; cur.movimientos += 1; return map.set(k, cur); }, new Map()).values()].sort((a, b) => b.cantidad - a.cantidad);
  // Weekly cumulative series, both in m³, from the first to the last week with data.
  const events = [...(factor ? sameUnit.filter(r => r.fecha_movimiento).map(r => [weekStart(r.fecha_movimiento), 'in', (Number(r.cantidad) || 0) * factor]) : []), ...withVolume.map(p => [weekStart(p.fecha), 'out', p.volumen])];
  const series = [];
  if (events.length) {
    const weeks = events.map(e => e[0]).sort();
    let inSum = 0, outSum = 0;
    for (let week = weeks[0]; week <= weeks[weeks.length - 1] && series.length < 520; week = nextWeek(week)) {
      for (const [w, kind, value] of events) if (w === week) { if (kind === 'in') inSum += value; else outSum += value; }
      series.push({ semana: week, ingresado: inSum, colocado: outSum });
    }
  }
  return { rows, movimientos: sameUnit.length, guias: guides.size, otherUnit, sinFecha: sameUnit.filter(r => !r.fecha_movimiento).length,
    ingresado, ingresadoM3, colocado, pilas: withVolume.length, pilasSinVolumen: piles.length - withVolume.length,
    saldo, pilasQueAlcanza: saldo != null && porPila > 0 ? Math.max(0, Math.floor(saldo / porPila)) : null,
    diseno, sobreDiseno: diseno > 0 ? colocadoDisenado / diseno - 1 : null, byMaterial, series };
}
