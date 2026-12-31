import test from 'node:test';
import assert from 'node:assert/strict';
import {checklistDay, checklistEquipmentId, filterReports, filterChecklists, equipmentLabel, registerFiltersActive, EMPTY_REGISTER_FILTERS, displayDay, registerEquipment} from './machineryRegister.js';

const reports = [
  {id: 1, equipo_id: 7, fecha: '2026-12-01'},
  {id: 2, equipo_id: 8, fecha: '2026-12-10'},
  {id: 3, equipo_id: 7, fecha: '2026-12-20'},
];
const checklists = [
  {id: 11, checklist_equipo_id: '7', identidad: {fecha: '2026-12-05'}, created_at: '2026-12-06T02:00:00Z'},
  {id: 12, checklist_equipo_id: '8', identidad: {}, created_at: '2026-12-15T15:00:00Z'},
  {id: 13, identidad: {equipo_id: 7, fecha: '2026-12-28'}, created_at: '2026-12-28T15:00:00Z'},
];

test('los reportes se filtran por rango de fechas y por equipo', () => {
  assert.deepEqual(filterReports(reports, {from: '2026-12-05'}).map(r => r.id), [2, 3]);
  assert.deepEqual(filterReports(reports, {to: '2026-12-10'}).map(r => r.id), [1, 2]);
  assert.deepEqual(filterReports(reports, {equipment: '7'}).map(r => r.id), [1, 3]);
  assert.deepEqual(filterReports(reports, {from: '2026-12-02', to: '2026-12-31', equipment: 7}).map(r => r.id), [3]);
  assert.equal(filterReports(reports, EMPTY_REGISTER_FILTERS).length, 3);
});

test('el checklist usa la fecha declarada y el equipo del registro', () => {
  assert.equal(checklistDay(checklists[0]), '2026-12-05');
  assert.match(checklistDay(checklists[1]), /^2026-12-1[56]$/);
  assert.equal(checklistEquipmentId(checklists[2]), '7');
  assert.deepEqual(filterChecklists(checklists, {equipment: '7'}).map(r => r.id), [11, 13]);
  assert.deepEqual(filterChecklists(checklists, {from: '2026-12-20'}).map(r => r.id), [13]);
});

test('solo con observación deja los checklists con respuestas marcadas', () => {
  const alerts = new Set([12]);
  assert.deepEqual(filterChecklists(checklists, {onlyAlerts: true}, alerts).map(r => r.id), [12]);
  assert.deepEqual(filterChecklists(checklists, {onlyAlerts: true, equipment: '7'}, alerts), []);
});

test('un registro sin fecha no pasa un filtro de fechas', () => {
  assert.deepEqual(filterReports([{id: 9, equipo_id: 1}], {from: '2026-01-01'}), []);
});

test('etiquetas y estado de los filtros', () => {
  assert.equal(equipmentLabel({id: 7, tipo: 'Excavadora', patente: 'AB-12'}), 'Excavadora (AB-12)');
  assert.equal(equipmentLabel(null, 'AB-12'), 'AB-12');
  assert.equal(equipmentLabel(null), 'Equipo no disponible');
  assert.equal(registerFiltersActive(EMPTY_REGISTER_FILTERS), false);
  assert.equal(registerFiltersActive({...EMPTY_REGISTER_FILTERS, equipment: '7'}), true);
  assert.equal(displayDay('2026-12-05'), '05-12-2026');
});

test('los equipos del filtro salen del inventario y de los propios registros', () => {
  const map = registerEquipment([{id: 7, tipo: 'Excavadora', patente: 'AB-12'}],
    [{equipo_id: 7, equipo_tipo: 'Otro nombre', equipo_patente: 'X'}, {equipo_id: 8, equipo_tipo: 'LRB18', equipo_patente: 'PIL-02'}],
    [{checklist_equipo_id: '9', identidad: {patente: 'GRU-03'}}, {checklist_equipo_id: '8', identidad: {patente: 'PIL-02'}}]);
  assert.deepEqual([...map.keys()].sort(), ['7', '8', '9']);
  assert.equal(equipmentLabel(map.get('7')), 'Excavadora (AB-12)');
  assert.equal(equipmentLabel(map.get('8')), 'LRB18 (PIL-02)');
  assert.equal(equipmentLabel(map.get('9')), 'GRU-03');
});

test('un checklist de equipo se reconoce en el resumen y en el registro completo', async () => {
  const {isEquipmentChecklist, summaryResponse} = await import('./checklistHistory.js');
  assert.equal(isEquipmentChecklist(summaryResponse({id: 1, identidad: {equipo_id: 8}})), true);
  assert.equal(isEquipmentChecklist({checklist_equipo_id: '8'}), true);
  assert.equal(isEquipmentChecklist({respuestas: {_qr_identidad: {equipo_id: 8}}}), true);
  assert.equal(isEquipmentChecklist(summaryResponse({id: 2, identidad: {rut: '1-9'}})), false);
  assert.equal(isEquipmentChecklist(summaryResponse({id: 3, identidad: null})), false);
});
