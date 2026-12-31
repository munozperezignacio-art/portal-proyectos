// Detenciones de equipos arrendados: cálculos de la pantalla y de la planilla
// que se envía al proveedor. Los datos nacen en maquinaria_detenciones_arriendo.
const number = value => value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value)) ? Number(value) : null;
const day = value => String(value || '').slice(0, 10);

export const STOPPAGE_STATES = ['Pendiente', 'Presentada', 'Aceptada', 'Rechazada'];
export const STOPPAGE_ORIGINS = { falla: 'Falla', mantencion: 'Mantención', manual: 'Registro manual' };

export function stoppageMoney(amount, currency) {
  const value = number(amount);
  if (value === null) return '—';
  return currency === 'UF'
    ? `${value.toLocaleString('es-CL', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} UF`
    : `$${Math.round(value).toLocaleString('es-CL')}`;
}

export function minimumLabel(row) {
  const amount = number(row?.cantidad_minima);
  const unit = { horas_dia: 'h/día', horas_mes: 'h/mes', dias_mes: 'días/mes' }[row?.tipo_condicion_minima];
  return unit && amount > 0 ? `Mínimo ${amount.toLocaleString('es-CL')} ${unit}` : 'Sin mínimo';
}

export function tariffLabel(row) {
  const rate = number(row?.tarifa);
  if (rate === null || !row?.unidad_tarifa) return 'Sin tarifa registrada';
  const uf = String(row.unidad_tarifa).startsWith('UF/');
  return `${uf ? rate.toLocaleString('es-CL', { maximumFractionDigits: 4 }) : `$${Math.round(rate).toLocaleString('es-CL')}`} ${uf ? row.unidad_tarifa : row.unidad_tarifa.replace('$/', 'por ')}`;
}

// Monto que se reclama: horas por valor hora. Queda vacío si falta alguno.
export function estimatedAmount(row) {
  const hours = number(row?.horas_detenido), rate = number(row?.valor_hora);
  return hours === null || rate === null ? null : Math.round(hours * rate * 100) / 100;
}

export function filterStoppages(rows, { provider = '', month = '', state = '' } = {}) {
  return rows.filter(row => (!provider || row.proveedor === provider) && (!month || day(row.fecha).startsWith(month)) && (!state || row.estado === state))
    .sort((a, b) => day(b.fecha).localeCompare(day(a.fecha)) || Number(b.id) - Number(a.id));
}

export function summarizeStoppages(rows) {
  const summary = { count: rows.length, hours: 0, withoutHours: 0, withoutAmount: 0, estimated: {}, agreed: {}, states: Object.fromEntries(STOPPAGE_STATES.map(s => [s, 0])) };
  for (const row of rows) {
    const hours = number(row.horas_detenido), amount = estimatedAmount(row), agreed = number(row.monto_acordado), currency = row.moneda === 'UF' ? 'UF' : 'CLP';
    if (hours === null) summary.withoutHours += 1; else summary.hours += hours;
    if (amount === null) summary.withoutAmount += 1; else summary.estimated[currency] = (summary.estimated[currency] || 0) + amount;
    if (row.estado === 'Aceptada' && agreed !== null) summary.agreed[currency] = (summary.agreed[currency] || 0) + agreed;
    if (row.estado in summary.states) summary.states[row.estado] += 1;
  }
  return summary;
}

export const moneyTotals = totals => ['UF', 'CLP'].filter(c => totals[c] !== undefined).map(c => stoppageMoney(totals[c], c)).join(' + ') || '—';

export function stoppageExportRows(rows) {
  return rows.map(row => ({
    Fecha: day(row.fecha),
    Proveedor: row.proveedor,
    Equipo: row.equipo_tipo || '',
    'Código / patente': row.equipo_patente || '',
    Obra: row.obra_nombre || '',
    Origen: STOPPAGE_ORIGINS[row.origen] || row.origen,
    Motivo: row.motivo,
    'Horas detenido': number(row.horas_detenido) ?? '',
    Tarifa: tariffLabel(row),
    Mínimo: minimumLabel(row),
    'Valor hora': number(row.valor_hora) ?? '',
    Moneda: row.moneda,
    'Monto estimado': estimatedAmount(row) ?? '',
    Estado: row.estado,
    'Monto acordado': number(row.monto_acordado) ?? '',
    'Respuesta del proveedor': row.resolucion_detalle || '',
  }));
}

// Valida lo que se guarda desde el formulario. Devuelve el payload o lanza el
// mensaje que ve la persona.
export function stoppagePayload(form, { manual = false } = {}) {
  const optional = (value, label) => {
    if (value === '' || value === null || value === undefined) return null;
    const parsed = Number(String(value).replace(',', '.'));
    if (!Number.isFinite(parsed) || parsed < 0) throw Error(`${label} debe ser un número mayor o igual a cero.`);
    return parsed;
  };
  const payload = {
    horas_detenido: optional(form.horas_detenido, 'Las horas detenido'),
    valor_hora: optional(form.valor_hora, 'El valor hora'),
    moneda: form.moneda === 'UF' ? 'UF' : 'CLP',
    estado: STOPPAGE_STATES.includes(form.estado) ? form.estado : 'Pendiente',
    monto_acordado: optional(form.monto_acordado, 'El monto acordado'),
    resolucion_detalle: String(form.resolucion_detalle || '').trim() || null,
  };
  if (payload.horas_detenido !== null && payload.horas_detenido > 24 * 366) throw Error('Las horas detenido superan el máximo permitido.');
  if (payload.estado === 'Aceptada' && payload.monto_acordado === null) throw Error('Indica el monto acordado con el proveedor para marcarla como aceptada.');
  if (manual) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.fecha || '')) throw Error('Indica la fecha de la detención.');
    if (!String(form.proveedor || '').trim()) throw Error('Indica el proveedor del equipo.');
    if (!String(form.motivo || '').trim()) throw Error('Describe el motivo de la detención.');
    Object.assign(payload, { fecha: form.fecha, proveedor: String(form.proveedor).trim(), motivo: String(form.motivo).trim() });
  }
  return payload;
}

// Datos del arriendo que se copian a una detención manual al elegir el equipo.
export function rentalSnapshot(equipment) {
  if (!equipment) return {};
  const rate = number(equipment.costo_interno), unit = equipment.unidad_costo_interno || '', kind = equipment.tipo_condicion_minima || 'sin_minimo', minimum = number(equipment.cantidad_minima) || 0;
  let hourly = null;
  if (rate > 0) {
    if (/\/hr$/.test(unit)) hourly = rate;
    else if (/\/d[ií]a$/.test(unit) && kind === 'horas_dia' && minimum > 0) hourly = rate / minimum;
    else if (/\/mes$/.test(unit) && kind === 'horas_mes' && minimum > 0) hourly = rate / minimum;
  }
  return { equipo_id: equipment.id, equipo_patente: equipment.patente || '', equipo_tipo: equipment.tipo || '', proveedor: equipment.proveedor_nombre || '', obra_nombre: equipment.obra_nombre || null,
    tarifa: rate, unidad_tarifa: unit || null, tipo_condicion_minima: kind, cantidad_minima: minimum,
    valor_hora: hourly === null ? null : Math.round(hourly * 10000) / 10000, moneda: unit.startsWith('UF/') ? 'UF' : 'CLP' };
}
