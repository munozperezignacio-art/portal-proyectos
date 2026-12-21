import test from 'node:test';
import assert from 'node:assert/strict';
import { monthDays, complianceObligations, monthlyTracking, ALL_WORKS, NO_WORK } from './complianceTracking.js';

const now = new Date('2026-12-17T18:00:00'); // jueves
const daily = { id: 1, usuario_id: 23, formulario_id: 9, frecuencia: 'Diario', hora_limite: '17:00:00', trabajador_nombre: 'Ana Soto', registro_nombre: 'Charla diaria' };
const weekly = { id: 2, usuario_id: 23, formulario_id: 34, frecuencia: 'Semanal', hora_limite: '17:00:00', dia_semana: 4, trabajador_nombre: 'Ana Soto', registro_nombre: 'Inspección' };
const monthly = { id: 3, usuario_id: 30, formulario_id: 70, frecuencia: 'Mensual', hora_limite: '12:00:00', dia_mes: 20, trabajador_nombre: 'Luis Rojas', registro_nombre: 'Observación' };
const done = (id, day) => ({ asignacion_id: id, estado: 'Cumple', fecha_cumplimiento: day });
const count = (list, state) => list.filter(item => item.state === state).length;

test('un diario se exige cada día hábil del mes, sin fines de semana ni feriados', () => {
  assert.equal(monthDays('2026-12').length, 31);
  const list = complianceObligations(daily, '2026-12', [done(1, '2026-12-01'), done(1, '2026-12-17'), done(1, '2026-12-05')], [], now);
  // Diciembre 2026: 23 días de lunes a viernes, menos el 8 y el 25 feriados.
  assert.equal(list.length, 21);
  assert.equal(list.some(item => ['2026-12-05', '2026-12-08', '2026-12-25'].includes(item.due)), false);
  assert.equal(count(list, 'cumplido'), 2);
  assert.equal(count(list, 'atrasado'), 10);
  assert.equal(count(list, 'pendiente'), 9);
});

test('el día de hoy sigue pendiente hasta su hora límite', () => {
  const before = complianceObligations(daily, '2026-12', [], [], new Date('2026-12-17T16:00:00'));
  assert.equal(before.find(item => item.due === '2026-12-17').state, 'pendiente');
  assert.equal(complianceObligations(daily, '2026-12', [], [], now).find(item => item.due === '2026-12-17').state, 'atrasado');
});

test('un semanal se exige una vez por semana y vale cualquier día de esa semana', () => {
  const list = complianceObligations(weekly, '2026-12', [done(2, '2026-12-01')], [{ formulario_id: 34, inspector: 'ana soto', created_at: new Date('2026-12-12T10:00:00').toISOString() }], now);
  assert.deepEqual(list.map(item => [item.due, item.state]), [['2026-12-03', 'cumplido'], ['2026-12-10', 'cumplido'], ['2026-12-17', 'atrasado'], ['2026-12-24', 'pendiente'], ['2026-12-31', 'pendiente']]);
});

test('un mensual se exige una vez; la pausa y la vigencia quitan exigencias', () => {
  assert.deepEqual(complianceObligations(monthly, '2026-12', [], [], now).map(item => [item.due, item.state]), [['2026-12-20', 'pendiente']]);
  assert.equal(complianceObligations({ ...monthly, pausa_desde: '2026-12-15', pausa_hasta: '2026-12-31' }, '2026-12', [], [], now).length, 0);
  const ranged = complianceObligations({ ...daily, vigente_desde: '2026-12-14', pausa_desde: '2026-12-16', pausa_hasta: '2026-12-16' }, '2026-12', [], [], now);
  assert.deepEqual(ranged.filter(item => item.due <= '2026-12-17').map(item => item.due), ['2026-12-14', '2026-12-15', '2026-12-17']);
});

test('el resumen agrupa por persona y obra; lo que sigue en plazo no baja el porcentaje', () => {
  const works = new Map([[23, 'Edificio Norte, Puente Sur'], [30, 'Todas']]);
  const logs = [done(1, '2026-12-01'), done(1, '2026-12-02'), done(1, '2026-12-03'), done(2, '2026-12-02'), done(2, '2026-12-09')];
  const result = monthlyTracking({ assignments: [daily, weekly, monthly, { ...daily, id: 9, usuario_id: 55, trabajador_nombre: 'Sin Obra', activo: false }], logs, works, month: '2026-12', now });
  const ana = result.rows.find(row => row.name === 'Ana Soto'), luis = result.rows.find(row => row.name === 'Luis Rojas');
  assert.deepEqual([ana.required, ana.done, ana.late, ana.pending, ana.pct], [26, 5, 10, 11, 33]);
  assert.deepEqual([luis.required, luis.done, luis.late, luis.pct], [1, 0, 0, null]);
  assert.equal(result.rows[0].name, 'Ana Soto');
  assert.deepEqual(result.works.map(entry => [entry.name, entry.people, entry.pct]), [['Edificio Norte', 1, 33], ['Puente Sur', 1, 33], [ALL_WORKS, 1, null]]);
  assert.deepEqual([result.totals.done, result.totals.late, result.totals.pct, result.totals.peopleLate], [5, 10, 33, 1]);
  assert.deepEqual(ana.items.find(item => item.id === 2).lateDays, ['2026-12-17']);
  assert.deepEqual(monthlyTracking({ assignments: [daily, monthly], logs, works, month: '2026-12', now, work: 'Puente Sur' }).rows.map(row => row.name), ['Ana Soto']);
  assert.equal(monthlyTracking({ assignments: [monthly], month: '2026-12', now }).rows[0].works[0], NO_WORK);
});
