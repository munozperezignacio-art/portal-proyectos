import test from 'node:test';
import assert from 'node:assert/strict';
import { worksForEquipmentOnDate } from './machineryWorkOnDate.js';
const works = [{ id: 1, nombre: 'Obra A' }, { id: 2, nombre: 'Obra B' }];
test('uses assignment periods for the report date, end date exclusive', () => {
  const periods = [{ equipo_id: 7, obra_id: 1, desde: '2026-11-01', hasta: '2026-11-10' }, { equipo_id: 7, obra_id: 2, desde: '2026-11-10', hasta: null }];
  const equipment = { id: 7, obra_nombre: 'Obra B' };
  assert.deepEqual(worksForEquipmentOnDate({ equipment, periods, works, date: '2026-11-05' }).map(w => w.nombre), ['Obra A']);
  assert.deepEqual(worksForEquipmentOnDate({ equipment, periods, works, date: '2026-11-10' }).map(w => w.nombre), ['Obra B']);
  assert.deepEqual(worksForEquipmentOnDate({ equipment, periods, works, date: '2026-10-30' }), []);
});
test('without periods, current assignment counts from its start date', () => {
  const equipment = { id: 8, obra_nombre: 'Obra A', fecha_asig: '2026-11-03' };
  assert.deepEqual(worksForEquipmentOnDate({ equipment, works, date: '2026-11-03' }).map(w => w.id), [1]);
  assert.deepEqual(worksForEquipmentOnDate({ equipment, works, date: '2026-11-02' }), []);
  assert.deepEqual(worksForEquipmentOnDate({ equipment: { id: 9 }, works, date: '2026-11-03' }), []);
  assert.deepEqual(worksForEquipmentOnDate({ equipment, works, date: '' }), []);
});
