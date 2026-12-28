import test from 'node:test';
import assert from 'node:assert/strict';
import { monthDays, complianceObligations, monthlyTracking, weekCompliance, NO_WORK } from './complianceTracking.js';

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

const norte = { obra: 'Edificio Norte', estado: 'Activa' }, sur = { obra: 'Puente Sur', estado: 'Activa' };

test('el resumen agrupa por persona y obra; lo que sigue en plazo no baja el porcentaje', () => {
  const works = new Map([[23, [norte, sur]], [30, [{ obra: 'Torre Este', estado: 'Activa' }]]]);
  const logs = [done(1, '2026-12-01'), done(1, '2026-12-02'), done(1, '2026-12-03'), done(2, '2026-12-02'), done(2, '2026-12-09')];
  const result = monthlyTracking({ assignments: [daily, weekly, monthly, { ...daily, id: 9, usuario_id: 55, trabajador_nombre: 'Sin Obra', activo: false }], logs, works, month: '2026-12', now });
  const ana = result.rows.find(row => row.name === 'Ana Soto'), luis = result.rows.find(row => row.name === 'Luis Rojas');
  assert.deepEqual([ana.required, ana.done, ana.late, ana.pending, ana.pct], [26, 5, 10, 11, 33]);
  assert.deepEqual([luis.required, luis.done, luis.late, luis.pct], [1, 0, 0, null]);
  assert.equal(result.rows[0].name, 'Ana Soto');
  assert.deepEqual(result.works.map(entry => [entry.name, entry.people, entry.pct]), [['Edificio Norte', 1, 33], ['Puente Sur', 1, 33], ['Torre Este', 1, null]]);
  assert.deepEqual([result.totals.done, result.totals.late, result.totals.pct, result.totals.peopleLate], [5, 10, 33, 1]);
  assert.deepEqual(ana.items.find(item => item.id === 2).lateDays, ['2026-12-17']);
  assert.deepEqual(monthlyTracking({ assignments: [daily, monthly], logs, works, month: '2026-12', now, work: 'Puente Sur' }).rows.map(row => row.name), ['Ana Soto']);
  // Sin obras conocidas (error al cargar) no se oculta nada; queda como "Sin obra registrada".
  assert.equal(monthlyTracking({ assignments: [monthly], month: '2026-12', now }).rows[0].works[0], NO_WORK);
});

test('no se exige antes de crear la asignación ni sin una obra en ejecución', () => {
  const created = { ...daily, created_at: new Date('2026-12-14T10:20:00').toISOString() };
  assert.equal(complianceObligations(created, '2026-12', [], [], now)[0].due, '2026-12-14');
  // Obra terminada el 30-10: en diciembre no hay nada exigido.
  const coquimbo = { obra: 'CAM Coquimbo', estado: 'Terminada', fecha_inicio_real: '2026-10-26', fecha_termino_real: '2026-10-30' };
  assert.equal(complianceObligations(daily, '2026-12', [], [], now, undefined, [coquimbo]).length, 0);
  assert.equal(complianceObligations(daily, '2026-12', [], [], now, undefined, []).length, 0);
  assert.deepEqual(complianceObligations(daily, '2026-10', [], [], now, undefined, [coquimbo]).map(item => item.due), ['2026-10-26', '2026-10-27', '2026-10-28', '2026-10-29', '2026-10-30']);
  // Con una obra activa y otra terminada, todo se imputa solo a la activa.
  const result = monthlyTracking({ assignments: [daily], works: new Map([[23, [coquimbo, norte]]]), month: '2026-12', now });
  assert.deepEqual(result.works.map(entry => [entry.name, entry.required]), [['Edificio Norte', 21]]);
  assert.deepEqual(result.rows[0].works, ['Edificio Norte']);
  assert.equal(monthlyTracking({ assignments: [daily], works: new Map([[23, [coquimbo]]]), month: '2026-12', now }).rows.length, 0);
});

test('la semana de la grilla marca atrasos y lo que no se exige', () => {
  const week = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20'];
  const created = { ...daily, created_at: new Date('2026-12-15T10:00:00').toISOString() };
  const result = weekCompliance(created, week, [done(1, '2026-12-16')], [], now, [norte]);
  assert.deepEqual(Object.values(result.cells), ['no_exigido', 'atrasado', 'cumplido', 'atrasado', 'pendiente', null, null]);
  assert.deepEqual([result.required, result.done, result.late, result.pending, result.pct], [4, 1, 2, 1, 33]);
  const coquimbo = { obra: 'CAM Coquimbo', estado: 'Terminada', fecha_termino_real: '2026-10-30' };
  assert.deepEqual(Object.values(weekCompliance(weekly, week, [], [], now, [coquimbo]).cells), [null, null, null, 'no_exigido', null, null, null]);
  assert.equal(weekCompliance(weekly, week, [], [], now, [coquimbo]).pct, null);
});

test('un día cumplido encuentra el registro enviado para abrir sus respuestas', async () => {
  const { complianceResponse } = await import('./complianceTracking.js');
  const week = ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27'];
  const person = { ...daily, trabajador_nombre: 'Luis Gonzalez' };
  const responses = [
    { id: 156, formulario_id: 9, inspector: 'GONZALEZ SUAZO LUIS EDUARDO', created_at: '2026-12-22T14:00:00Z' },
    { id: 167, formulario_id: 9, inspector: 'GONZALEZ SUAZO LUIS EDUARDO', created_at: '2026-12-24T13:00:00Z' },
    { id: 168, formulario_id: 9, inspector: 'Otra Persona Distinta', created_at: '2026-12-24T13:30:00Z' },
    { id: 171, formulario_id: 34, inspector: 'GONZALEZ SUAZO LUIS EDUARDO', created_at: '2026-12-23T13:00:00Z' },
  ];
  // Diario: el registro de ese día y de esa persona, aunque firme con el nombre de su ficha.
  assert.equal(complianceResponse(person, 9, { estado: 'Cumple', autoGenerated: true }, '2026-12-24', week, responses).id, 167);
  assert.equal(complianceResponse(person, 9, { estado: 'Cumple' }, '2026-12-23', week, responses), null);
  // El servidor anotó el número del registro: manda ese, si es del mismo formulario.
  assert.equal(complianceResponse(person, 9, { observaciones: 'Marcado automáticamente al enviar el formulario (registro N.º 156).' }, '2026-12-24', week, responses).id, 156);
  assert.equal(complianceResponse(person, 9, { observaciones: 'Marcado automáticamente al enviar el formulario (registro N.º 171).' }, '2026-12-23', week, responses), null);
  // Semanal y mensual: el del periodo, cualquiera sea el día de la celda.
  assert.equal(complianceResponse({ ...person, frecuencia: 'Semanal' }, 34, { estado: 'Cumple' }, '2026-12-21', week, responses).id, 171);
  assert.equal(complianceResponse({ ...person, frecuencia: 'Mensual' }, 9, { estado: 'Cumple' }, '2026-12-01', week, responses).id, 167);
  // Marcado a mano o sin formulario asociado: no hay registro que abrir.
  assert.equal(complianceResponse(person, null, { estado: 'Cumple' }, '2026-12-24', week, responses), null);
  assert.equal(complianceResponse(person, 9, { estado: 'Cumple', observaciones: 'Revisado en terreno' }, '2026-12-21', week, []), null);
});
