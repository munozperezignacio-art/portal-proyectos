import { isMissingSupplyColumn } from './specialtyMaterials.js';

const COLUMNS = 'id,created_at,fecha_movimiento,revision,guia,tipo_movimiento,material,cantidad,unidad,proveedor_rut,proveedor_nombre';
export async function loadWorkMaterials(client, company, work) {
  if (!company || !work) return [];
  const rows = [];
  // "insumo" is published by its own migration: until then the history loads without it.
  let columns = `${COLUMNS},insumo`;
  for (let offset = 0; ; offset += 1000) {
    const page = () => client.from('inventario_materiales')
      .select(columns)
      .eq('empresa', company).eq('obra_nombre', work)
      .order('fecha_movimiento', { ascending: false, nullsFirst: false }).order('id', { ascending: false })
      .range(offset, offset + 999);
    let { data, error } = await page();
    if (error && !offset && columns !== COLUMNS && isMissingSupplyColumn(error)) { columns = COLUMNS; ({ data, error } = await page()); }
    if (error) throw error;
    rows.push(...(data || []));
    if (!data || data.length < 1000) return rows;
  }
}

export function movementDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '') || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0,10) !== value) throw new Error('Selecciona una fecha válida para el ingreso / movimiento.');
  return value;
}
export function displayMovementDate(value) { return value ? value.split('-').reverse().join('-') : 'Por completar'; }

export function filterWorkMaterials(rows, search, movement) {
  const normalize = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const query = normalize(search).trim();
  return rows.filter(row => (!movement || row.tipo_movimiento === movement) &&
    (!query || normalize(`${row.material} ${row.insumo || ''} ${row.guia} ${row.proveedor_nombre || ''} ${row.proveedor_rut || ''}`).includes(query) ||
      (/[0-9]/.test(query) && normalize(row.proveedor_rut).replace(/[.\-\s]/g, '').includes(query.replace(/[.\-\s]/g, '')))));
}
