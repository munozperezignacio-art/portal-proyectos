import test from 'node:test';
import assert from 'node:assert/strict';
import { formatDateCl, equipmentState, equipmentAssignedSince, meterParent, activeChargeSuspension, workerAssignedSince } from './assignedResources.js';

test('dates are shown as dd-mm-yyyy without timezone shift', () => {
  assert.equal(formatDateCl('2026-12-01'), '01-12-2026');
  assert.equal(formatDateCl('2026-12-01T03:00:00+00:00'), '01-12-2026');
  assert.equal(formatDateCl(null), '');
});

test('equipment state reads legacy texts', () => {
  assert.equal(equipmentState({}).code, 'operativo');
  assert.equal(equipmentState({ estado_equipo: 'En Mantención' }).code, 'mantencion');
  assert.equal(equipmentState({ estado_equipo: 'Paralizado' }).value, 'Fuera de Servicio');
  assert.equal(equipmentState({ estado_equipo: 'Fuera de Servicio' }).label, 'Fuera de servicio');
});

test('assigned-since uses the start of the current assignment, across rate changes', () => {
  const periods = [
    { id: 1, equipo_id: 7, desde: '2026-08-01', hasta: '2026-09-01', asignacion_id: 1 },
    { id: 2, equipo_id: 7, desde: '2026-10-05', hasta: '2026-11-01', asignacion_id: 2 },
    { id: 3, equipo_id: 7, desde: '2026-11-01', hasta: null, asignacion_id: 2 },
    { id: 4, equipo_id: 8, desde: '2026-12-01', hasta: null },
  ];
  assert.equal(equipmentAssignedSince({ id: 7 }, periods, '2026-12-18'), '2026-10-05');
  assert.equal(equipmentAssignedSince({ id: 8 }, periods, '2026-12-18'), '2026-12-01');
  assert.equal(equipmentAssignedSince({ id: 9, fecha_asig: '2026-07-02' }, periods, '2026-12-18'), '2026-07-02');
  assert.equal(equipmentAssignedSince({ id: 9 }, periods, '2026-12-18'), null);
});

test('attachments resolve a single-level parent of the same company', () => {
  const all = [{ id: 1, empresa: 'A', patente: 'EXC-01', horometro_inicial: 100 }, { id: 2, empresa: 'A', equipo_principal_id: 1 }, { id: 3, empresa: 'B', equipo_principal_id: 1 }, { id: 4, empresa: 'A', equipo_principal_id: 2 }];
  assert.deepEqual(meterParent(all[1], all), { id: 1, patente: 'EXC-01', tipo: undefined, horometro_inicial: 100 });
  assert.equal(meterParent(all[2], all), null);
  assert.equal(meterParent(all[3], all), null);
  assert.equal(meterParent(all[0], all), null);
});

test('charge suspension is active only while the latest change keeps it', () => {
  const history = [{ id: 1, equipo_id: 7, cobro_suspendido: true, cobro_reanudado_desde: '2026-12-10' }, { id: 2, equipo_id: 7, cobro_suspendido: true }, { id: 3, equipo_id: 8, cobro_suspendido: false }];
  assert.equal(activeChargeSuspension(history, 7).id, 2);
  assert.equal(activeChargeSuspension(history, 8), null);
  assert.equal(activeChargeSuspension([...history, { id: 4, equipo_id: 7, cobro_suspendido: false }], 7), null);
});

test('worker assigned-since distinguishes direct assignment from an additional center', () => {
  const work = { nombre: 'Lonco', centro_gestion_id: 5, empresa: 'A' };
  assert.equal(workerAssignedSince({ id: 1, obra_nombre: 'Lonco', fecha_asig: '2026-11-03' }, work, []), '2026-11-03');
  assert.equal(workerAssignedSince({ id: 1, obra_nombre: 'Lonco' }, work, []), null);
  const links = [{ trabajador_id: 2, centro_gestion_id: 5, fecha_inicio: '2026-12-01', fecha_termino: null }];
  assert.equal(workerAssignedSince({ id: 2, obra_nombre: 'Otra', fecha_asig: '2026-01-01' }, work, links), '2026-12-01');
});
