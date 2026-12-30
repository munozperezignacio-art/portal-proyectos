// Datos de la ficha sin los cuales el sistema no calcula el costo diario del
// trabajador (misma regla que private.rrhh_calcular_costo_dia): sus días quedan
// pendientes y valen $0 para la obra hasta que se completen.
const validContracts = ['indefinido', 'plazo fijo', 'por obra o faena'];
const text = value => String(value ?? '').trim();

export const pendingFieldLabels = { rut: 'RUT', sueldo_base: 'Sueldo base', tipo_contrato: 'Tipo de contrato', afp: 'AFP' };

export function workerPendingFields(worker) {
  const pending = [];
  if (!text(worker.rut)) pending.push('rut');
  if (!(Number(worker.sueldo_base) > 0)) pending.push('sueldo_base');
  if (!validContracts.includes(text(worker.tipo_contrato).toLowerCase())) pending.push('tipo_contrato');
  if (!text(worker.afp)) pending.push('afp');
  return pending;
}

export const workerPendingText = worker => workerPendingFields(worker).map(field => pendingFieldLabels[field]).join(', ');

// Resumen para la alerta de RRHH: cuántas fichas y cuántas por cada dato.
export function pendingSummary(workers) {
  const byField = Object.fromEntries(Object.keys(pendingFieldLabels).map(field => [field, 0]));
  let total = 0;
  for (const worker of workers) {
    const fields = workerPendingFields(worker);
    if (!fields.length) continue;
    total++;
    for (const field of fields) byField[field]++;
  }
  return { total, fields: Object.entries(byField).filter(([, count]) => count > 0).map(([field, count]) => ({ field, label: pendingFieldLabels[field], count })) };
}
