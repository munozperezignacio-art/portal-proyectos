import test from 'node:test';
import assert from 'node:assert/strict';
import { complianceStatus, complianceSummary, compliancePeriodStart, complianceDueText } from './myCompliance.js';

const at = (day, time = '10:00') => new Date(`${day}T${time}:00`);
const daily = { id: 1, formulario_id: 9, frecuencia: 'Diario', hora_limite: '17:00:00', trabajador_nombre: 'Ana Soto' };
const weekly = { id: 2, formulario_id: 34, frecuencia: 'Semanal', hora_limite: '17:00:00', dia_semana: 4, trabajador_nombre: 'Ana Soto' };
const monthly = { id: 3, formulario_id: 70, frecuencia: 'Mensual', hora_limite: '12:00:00', dia_mes: 20, trabajador_nombre: 'Ana Soto' };

test('el periodo parte hoy, el lunes o el día 1 según la frecuencia', () => {
  const thursday = at('2026-12-17');
  assert.equal(compliancePeriodStart('Diario', thursday), '2026-12-17');
  assert.equal(compliancePeriodStart('Semanal', thursday), '2026-12-14');
  assert.equal(compliancePeriodStart('Semanal', at('2026-12-20')), '2026-12-14');
  assert.equal(compliancePeriodStart('Mensual', thursday), '2026-12-01');
});

test('un diario pasa de pendiente a atrasado en su hora límite y es opcional el fin de semana', () => {
  assert.equal(complianceStatus(daily, [], [], at('2026-12-17', '16:59')), 'pendiente');
  assert.equal(complianceStatus(daily, [], [], at('2026-12-17', '17:00')), 'atrasado');
  assert.equal(complianceStatus(daily, [], [], at('2026-12-19', '18:00')), 'opcional');
});

test('el registro de cumplimiento del periodo lo completa; el de otro periodo o de otra asignación no', () => {
  const done = { asignacion_id: 1, estado: 'Cumple', fecha_cumplimiento: '2026-12-17' };
  assert.equal(complianceStatus(daily, [done], [], at('2026-12-17', '18:00')), 'completado');
  assert.equal(complianceStatus(daily, [done], [], at('2026-12-18', '18:00')), 'atrasado');
  assert.equal(complianceStatus(daily, [{ ...done, estado: 'No Cumple' }], [], at('2026-12-17')), 'pendiente');
  assert.equal(complianceStatus(weekly, [done], [], at('2026-12-17')), 'pendiente');
  assert.equal(complianceStatus(weekly, [{ ...done, asignacion_id: 2, fecha_cumplimiento: '2026-12-14' }], [], at('2026-12-18')), 'completado');
});

test('el formulario enviado con el nombre del asignado también cuenta', () => {
  const sent = { formulario_id: 34, inspector: ' ana soto ', created_at: at('2026-12-15').toISOString() };
  assert.equal(complianceStatus(weekly, [], [sent], at('2026-12-18')), 'completado');
  assert.equal(complianceStatus(weekly, [], [{ ...sent, inspector: 'Otra Persona' }], at('2026-12-18')), 'atrasado');
  assert.equal(complianceStatus(weekly, [], [{ ...sent, formulario_id: 9 }], at('2026-12-16')), 'pendiente');
});

test('semanal y mensual se atrasan desde su día y hora de aviso', () => {
  assert.equal(complianceStatus(weekly, [], [], at('2026-12-17', '16:00')), 'pendiente');
  assert.equal(complianceStatus(weekly, [], [], at('2026-12-17', '17:30')), 'atrasado');
  assert.equal(complianceStatus(weekly, [], [], at('2026-12-19')), 'atrasado');
  assert.equal(complianceStatus(monthly, [], [], at('2026-12-20', '11:00')), 'pendiente');
  assert.equal(complianceStatus(monthly, [], [], at('2026-12-20', '12:00')), 'atrasado');
  assert.equal(complianceStatus(monthly, [], [], at('2026-12-05')), 'pendiente');
});

test('el resumen ordena primero lo que falta y cuenta solo lo obligatorio', () => {
  const now = at('2026-12-17', '18:00');
  const logs = [{ asignacion_id: 3, estado: 'Cumple', fecha_cumplimiento: '2026-12-02' }];
  const summary = complianceSummary([monthly, weekly, { ...daily, activo: false }, { ...daily, id: 4, hora_limite: '19:00' }], logs, [], [{ id: 34, titulo: 'Charla semanal', publico_token: 'abc' }], now);
  assert.deepEqual(summary.items.map(item => item.status), ['atrasado', 'pendiente', 'completado']);
  assert.equal(summary.items[0].title, 'Charla semanal');
  assert.equal(summary.items[0].form.publico_token, 'abc');
  assert.equal(summary.todo, 2);
  assert.equal(complianceSummary().todo, 0);
});

test('el texto del vencimiento usa los valores por defecto del aviso', () => {
  assert.equal(complianceDueText(daily), 'Lun–Vie · 17:00');
  assert.equal(complianceDueText({ frecuencia: 'Semanal' }), 'Jueves · 17:00');
  assert.equal(complianceDueText(monthly), 'Día 20 · 12:00');
});
