import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estimatedAmount, filterStoppages, minimumLabel, moneyTotals, rentalSnapshot, stoppageExportRows, stoppagePayload, summarizeStoppages, tariffLabel } from './rentalStoppages.js';

const rows = [
  { id: 1, fecha: '2026-12-02', proveedor: 'SK Rental', equipo_tipo: 'Manipulador 10 M', equipo_patente: 'AC84645', obra_nombre: 'MTV', origen: 'falla', motivo: 'Neumático pinchado', horas_detenido: '1.00', valor_hora: '0.7700', moneda: 'UF', tarifa: '0.77', unidad_tarifa: 'UF/hr', tipo_condicion_minima: 'horas_mes', cantidad_minima: '180', estado: 'Pendiente', monto_acordado: null },
  { id: 2, fecha: '2026-12-25', proveedor: 'SK Rental', equipo_tipo: 'Manipulador 10 M', equipo_patente: 'AC84645', origen: 'falla', motivo: 'Parabrisas', horas_detenido: '8.00', valor_hora: '0.7700', moneda: 'UF', estado: 'Aceptada', monto_acordado: '5.00' },
  { id: 3, fecha: '2026-11-10', proveedor: 'SOFOSUR', equipo_patente: 'TVZZ34', origen: 'mantencion', motivo: 'Mantención preventiva', horas_detenido: null, valor_hora: '0.9167', moneda: 'UF', estado: 'Presentada' },
  { id: 4, fecha: '2026-12-27', proveedor: 'Rodillos Sur', equipo_patente: 'ROD-01', origen: 'manual', motivo: 'Espera de repuesto', horas_detenido: '5', valor_hora: null, moneda: 'CLP', tarifa: '90000', unidad_tarifa: '$/día', tipo_condicion_minima: 'dias_mes', cantidad_minima: '20', estado: 'Rechazada', monto_acordado: '1000' },
];

test('totals separate currencies and flag what still lacks hours or value', () => {
  const s = summarizeStoppages(rows);
  assert.equal(s.count, 4); assert.equal(s.hours, 14); assert.equal(s.withoutHours, 1); assert.equal(s.withoutAmount, 2);
  assert.deepEqual(s.estimated, { UF: 6.93 });
  // Solo lo aceptado cuenta como acordado.
  assert.deepEqual(s.agreed, { UF: 5 });
  assert.deepEqual(s.states, { Pendiente: 1, Presentada: 1, Aceptada: 1, Rechazada: 1 });
  assert.equal(moneyTotals(s.estimated), '6,93 UF'); assert.equal(moneyTotals({}), '—');
  assert.equal(moneyTotals({ CLP: 1500000.4, UF: 2 }), '2,00 UF + $1.500.000');
});

test('filters by provider, month and state, newest first', () => {
  assert.deepEqual(filterStoppages(rows, { provider: 'SK Rental' }).map(r => r.id), [2, 1]);
  assert.deepEqual(filterStoppages(rows, { month: '2026-12', state: 'Pendiente' }).map(r => r.id), [1]);
  assert.deepEqual(filterStoppages(rows).map(r => r.id), [4, 2, 1, 3]);
});

test('labels and export describe the rental terms', () => {
  assert.equal(estimatedAmount(rows[0]), 0.77); assert.equal(estimatedAmount(rows[2]), null);
  assert.equal(minimumLabel(rows[0]), 'Mínimo 180 h/mes'); assert.equal(minimumLabel(rows[1]), 'Sin mínimo');
  assert.equal(tariffLabel(rows[0]), '0,77 UF/hr'); assert.equal(tariffLabel(rows[3]), '$90.000 por día'); assert.equal(tariffLabel(rows[1]), 'Sin tarifa registrada');
  const [first, , third] = stoppageExportRows(rows);
  assert.deepEqual(first, { Fecha: '2026-12-02', Proveedor: 'SK Rental', Equipo: 'Manipulador 10 M', 'Código / patente': 'AC84645', Obra: 'MTV', Origen: 'Falla', Motivo: 'Neumático pinchado', 'Horas detenido': 1, Tarifa: '0,77 UF/hr', Mínimo: 'Mínimo 180 h/mes', 'Valor hora': 0.77, Moneda: 'UF', 'Monto estimado': 0.77, Estado: 'Pendiente', 'Monto acordado': '', 'Respuesta del proveedor': '' });
  assert.equal(third['Horas detenido'], ''); assert.equal(third['Monto estimado'], ''); assert.equal(third.Origen, 'Mantención');
});

test('form payload validates numbers and what a manual entry needs', () => {
  assert.deepEqual(stoppagePayload({ horas_detenido: '2,5', valor_hora: '', moneda: 'UF', estado: 'Presentada', monto_acordado: '', resolucion_detalle: '  ' }),
    { horas_detenido: 2.5, valor_hora: null, moneda: 'UF', estado: 'Presentada', monto_acordado: null, resolucion_detalle: null });
  assert.throws(() => stoppagePayload({ horas_detenido: '-1' }), /horas detenido/);
  assert.throws(() => stoppagePayload({ horas_detenido: 'abc' }), /horas detenido/);
  assert.throws(() => stoppagePayload({ estado: 'Aceptada' }), /monto acordado/);
  assert.equal(stoppagePayload({ estado: 'Aceptada', monto_acordado: '0' }).monto_acordado, 0);
  assert.throws(() => stoppagePayload({ fecha: '', proveedor: 'x', motivo: 'y' }, { manual: true }), /fecha/);
  assert.throws(() => stoppagePayload({ fecha: '2026-12-28', proveedor: ' ', motivo: 'y' }, { manual: true }), /proveedor/);
  assert.throws(() => stoppagePayload({ fecha: '2026-12-28', proveedor: 'x', motivo: '' }, { manual: true }), /motivo/);
  assert.equal(stoppagePayload({ fecha: '2026-12-28', proveedor: ' SK ', motivo: ' Espera ' }, { manual: true }).motivo, 'Espera');
});

test('rental snapshot derives the hourly value only when the minimum allows it', () => {
  assert.deepEqual(rentalSnapshot({ id: 148, patente: 'AC84645', tipo: 'Manipulador', proveedor_nombre: 'SK Rental', obra_nombre: 'MTV', costo_interno: '0.77', unidad_costo_interno: 'UF/hr', tipo_condicion_minima: 'horas_mes', cantidad_minima: '180' }),
    { equipo_id: 148, equipo_patente: 'AC84645', equipo_tipo: 'Manipulador', proveedor: 'SK Rental', obra_nombre: 'MTV', tarifa: 0.77, unidad_tarifa: 'UF/hr', tipo_condicion_minima: 'horas_mes', cantidad_minima: 180, valor_hora: 0.77, moneda: 'UF' });
  assert.equal(rentalSnapshot({ costo_interno: 165, unidad_costo_interno: 'UF/mes', tipo_condicion_minima: 'horas_mes', cantidad_minima: 180 }).valor_hora, 0.9167);
  assert.equal(rentalSnapshot({ costo_interno: 90000, unidad_costo_interno: '$/día', tipo_condicion_minima: 'horas_dia', cantidad_minima: 9 }).valor_hora, 10000);
  assert.equal(rentalSnapshot({ costo_interno: 90000, unidad_costo_interno: '$/día', tipo_condicion_minima: 'dias_mes', cantidad_minima: 20 }).valor_hora, null);
  assert.deepEqual(rentalSnapshot(null), {});
});
