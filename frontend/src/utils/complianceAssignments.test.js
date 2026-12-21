import test from 'node:test';
import assert from 'node:assert/strict';
import { assignmentRoles, assignmentWorks, filterAssignmentUsers, buildAssignments, pauseChange } from './complianceAssignments.js';

const users = [
  { id: 23, nombre: 'Ana Soto', usuario: 'asoto', rol: 'Supervisor', obras: 'Edificio Norte, Puente Sur', trabajador_rut: '1-9' },
  { id: 30, nombre: 'Luis Rojas', usuario: 'lrojas', rol: 'Capataz', obras: ['Puente Sur'] },
  { id: 40, nombre: 'Paula Díaz', usuario: 'pdiaz', rol: 'Supervisor', obras: 'Todas' },
];
const form = { id: 9, titulo: ' Charla diaria ' };

test('filtra por rol, obra y texto; quien tiene todas las obras calza con cualquiera', () => {
  assert.deepEqual(assignmentRoles(users), ['Capataz', 'Supervisor']);
  assert.deepEqual(assignmentWorks(users), ['Edificio Norte', 'Puente Sur']);
  assert.deepEqual(filterAssignmentUsers(users, { role: 'Supervisor' }).map(u => u.id), [23, 40]);
  assert.deepEqual(filterAssignmentUsers(users, { work: 'Edificio Norte' }).map(u => u.id), [23, 40]);
  assert.deepEqual(filterAssignmentUsers(users, { work: 'puente sur', role: 'Capataz' }).map(u => u.id), [30]);
  assert.deepEqual(filterAssignmentUsers(users, { search: 'diaz' }).map(u => u.id), [40]);
});

test('crea una asignación por persona y omite las que ya existen', () => {
  const existing = [{ usuario_id: 23, formulario_id: 9, frecuencia: 'Diario', activo: true }, { usuario_id: 30, formulario_id: 9, frecuencia: 'Semanal', activo: true }];
  const { rows, skipped } = buildAssignments({ company: 'PRUEBA', users, form, frequency: 'Diario', limit: '09:00', notify: true, from: '2026-12-22', until: '2027-03-31' }, existing);
  assert.deepEqual(rows.map(row => row.usuario_id), [30, 40]);
  assert.deepEqual(skipped.map(person => person.id), [23]);
  assert.deepEqual(rows[0], { empresa: 'PRUEBA', usuario_id: 30, formulario_id: 9, trabajador_rut: 'lrojas', trabajador_nombre: 'Luis Rojas', registro_nombre: 'Charla diaria', frecuencia: 'Diario', hora_limite: '09:00', dia_semana: null, dia_mes: null, notificar_pendiente: true, activo: true, vigente_desde: '2026-12-22', vigente_hasta: '2027-03-31' });
});

test('semanal y mensual guardan su día; las fechas invertidas se rechazan', () => {
  assert.equal(buildAssignments({ company: 'P', users: [users[0]], form, frequency: 'Semanal', weekday: '2' }).rows[0].dia_semana, 2);
  assert.equal('vigente_desde' in buildAssignments({ company: 'P', users: [users[0]], form, frequency: 'Semanal' }).rows[0], false);
  assert.equal(buildAssignments({ company: 'P', users: [users[0]], form, frequency: 'Mensual', monthDay: '31' }).rows[0].dia_mes, 28);
  assert.throws(() => buildAssignments({ company: 'P', users, form, frequency: 'Diario', from: '2026-12-22', until: '2026-12-01' }), /término/);
  assert.throws(() => buildAssignments({ company: 'P', users: [], form, frequency: 'Diario' }), /persona/);
  assert.throws(() => buildAssignments({ company: 'P', users, form: null, frequency: 'Diario' }), /formulario/);
});

test('la pausa se guarda con su motivo y se borra al reanudar', () => {
  assert.deepEqual(pauseChange({ from: '2026-12-22', until: '2027-01-05', reason: ' Vacaciones ' }), { pausa_desde: '2026-12-22', pausa_hasta: '2027-01-05', pausa_motivo: 'Vacaciones' });
  assert.deepEqual(pauseChange({ from: '2026-12-22' }), { pausa_desde: '2026-12-22', pausa_hasta: null, pausa_motivo: null });
  assert.deepEqual(pauseChange(), { pausa_desde: null, pausa_hasta: null, pausa_motivo: null });
  assert.throws(() => pauseChange({ from: '2026-12-22', until: '2026-12-01' }), /pausa/);
});
