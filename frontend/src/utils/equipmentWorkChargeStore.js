// Cargos a obra emitidos: se guardan congelados para revisarlos, editarlos, descargarlos o eliminarlos.
const TABLE = 'maquinaria_cargos_obra';
const EVENTS = 'maquinaria_cargos_obra_eventos';
const BASE = 'id,empresa,estado,obra_id,obra_nombre,desde,hasta,total,emitido_por_nombre,emitido_at,actualizado_por_nombre,actualizado_at';
// Columnas de la revisión con la obra. Si la base aún no las tiene, la lista sigue funcionando sin ellas.
const REVIEW = `${BASE},revision_estado,revision`;
let LIST = BASE;
const message = error => error?.message || 'error desconocido';

/** Lista sin el documento. Si la tabla aún no existe, `available` es false y la ventana sigue funcionando. */
export async function listIssuedCharges(db, company) {
  try {
    const query = columns => db.from(TABLE).select(columns).eq('empresa', company).order('emitido_at', { ascending: false }).range(0, 199);
    let result = await query(REVIEW), review = !result.error;
    if (result.error) result = await query(BASE);
    LIST = review ? REVIEW : BASE;
    return result.error ? { available: false, review: false, items: [] } : { available: true, review, items: result.data || [] };
  } catch { return { available: false, review: false, items: [] }; }
}
/** Fila a guardar: el documento revisado tal como se emite y los ajustes para poder reabrirlo. */
export function issuedChargeRow({ company, reviewed, adjustments }) {
  if (!reviewed?.reviewed) throw Error('Solo se guarda un cargo ya revisado.');
  return { empresa: company, estado: 'emitido', obra_id: reviewed.work.id, obra_nombre: reviewed.work.nombre, desde: reviewed.from, hasta: reviewed.through, total: reviewed.total,
    documento: JSON.parse(JSON.stringify(reviewed)), ajustes: JSON.parse(JSON.stringify(adjustments || {})) };
}
/** Borrador: una revisión a medio hacer. Guarda los ajustes, sin documento. */
export const draftChargeRow = ({ company, work, from, through, total, adjustments }) => ({ empresa: company, estado: 'borrador', obra_id: work.id, obra_nombre: work.nombre,
  desde: from, hasta: through, total: total || 0, documento: null, ajustes: JSON.parse(JSON.stringify(adjustments || {})) });
/** Inserta un cargo nuevo o, con `previous`, reemplaza ese cargo o borrador. */
export async function saveIssuedCharge(db, row, previous, user = {}) {
  const now = new Date().toISOString(), id = previous?.id;
  // Un borrador que se emite pasa a contar como emitido ahora, por quien lo emite.
  const patch = previous?.estado === 'borrador' && row.estado === 'emitido' ? { emitido_por: user.id || null, emitido_por_nombre: user.name || null, emitido_at: now, actualizado_por: null, actualizado_por_nombre: null, actualizado_at: null }
    : { actualizado_por: user.id || null, actualizado_por_nombre: user.name || null, actualizado_at: now };
  const query = id ? db.from(TABLE).update({ ...row, ...patch }).eq('empresa', row.empresa).eq('id', id)
    : db.from(TABLE).insert({ ...row, emitido_por_nombre: user.name || null });
  const { data, error } = await query.select(LIST).single();
  if (error || !data) return { error: message(error) };
  return { item: data };
}
const clp = value => `$${Math.round(Number(value) || 0).toLocaleString('es-CL')}`;
/** Historial del cargo. Es un registro de apoyo: si falla no impide emitir. */
export async function addChargeEvent(db, { item, previous, user = {} }) {
  const tipo = item.estado === 'borrador' ? 'borrador' : previous?.estado === 'emitido' ? 'editado' : 'emitido';
  const detalle = tipo === 'editado' && Number(previous.total) !== Number(item.total) ? `Total: ${clp(previous.total)} → ${clp(item.total)}` : tipo === 'editado' ? 'Sin cambio en el total' : null;
  try { await db.from(EVENTS).insert({ cargo_id: item.id, empresa: item.empresa, tipo, detalle, total: item.total, autor_nombre: user.name || null }); } catch { /* registro de apoyo */ }
  return { tipo, detalle };
}
export async function listChargeEvents(db, company, id) {
  const { data, error } = await db.from(EVENTS).select('*').eq('empresa', company).eq('cargo_id', id).order('creado_at', { ascending: true }).range(0, 199);
  if (error) throw Error(`No se pudo leer el historial: ${message(error)}`);
  return data || [];
}
export async function readIssuedCharge(db, company, id) {
  const { data, error } = await db.from(TABLE).select('*').eq('empresa', company).eq('id', id).single();
  if (error || !data) throw Error(`No se pudo leer el cargo emitido: ${message(error)}`);
  return data;
}
export async function deleteIssuedCharge(db, company, id) {
  const { error } = await db.from(TABLE).delete().eq('empresa', company).eq('id', id);
  if (error) throw Error(`No se pudo eliminar el cargo: ${message(error)}`);
}
/** Cargos ya emitidos de la misma obra cuyo período se cruza con el consultado. */
export const overlappingCharges = (items, workId, from, through, exceptId = null) =>
  items.filter(x => x.estado !== 'borrador' && String(x.obra_id) === String(workId) && x.id !== exceptId && x.desde <= through && x.hasta >= from);
