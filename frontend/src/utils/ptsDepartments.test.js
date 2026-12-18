import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseEmails, filterByDepartment, departmentTabs, alertRecipients, alertScopeLabel, chunk, alertEmail, workAreas, proceduresForWorkArea, procedureAreas, procedureAreasLabel, searchProcedures, ALL_DEPARTMENTS, NO_DEPARTMENT} from './ptsDepartments.js';

const procedures = [{id: 1, departamento_id: 1}, {id: 2, departamento_id: null}, {id: 3, departamento_id: 2}, {id: 4, departamento_id: 99}];
const departments = [{id: 1, nombre: 'Mantención'}, {id: 2, nombre: 'Operaciones'}];

test('parseEmails separa, normaliza y descarta repetidos', () => {
  assert.deepEqual(parseEmails('A@x.cl, b@x.cl; a@x.cl\nmalo'), {valid: ['a@x.cl', 'b@x.cl'], invalid: ['malo']});
});

test('pestañas: Todos, departamentos y Sin departamento (incluye departamentos borrados)', () => {
  assert.deepEqual(departmentTabs(procedures, departments).map(t => [t.id, t.count]), [[ALL_DEPARTMENTS, 4], ['1', 1], ['2', 1], [NO_DEPARTMENT, 2]]);
  assert.deepEqual(departmentTabs([{id: 1, departamento_id: 1}], departments).map(t => t.id), [ALL_DEPARTMENTS, '1', '2']);
});

test('filtro por pestaña', () => {
  assert.equal(filterByDepartment(procedures, ALL_DEPARTMENTS).length, 4);
  assert.deepEqual(filterByDepartment(procedures, '2').map(p => p.id), [3]);
  assert.deepEqual(filterByDepartment(procedures, NO_DEPARTMENT).map(p => p.id), [2]);
});

test('destinatarios: los de todos los departamentos más los que eligieron ese departamento', () => {
  const alerts = [{correo: 'G@x.cl', todos: true, departamento_ids: []}, {correo: 'a@x.cl', todos: false, departamento_ids: [1, 2]}, {correo: 'b@x.cl', todos: false, departamento_ids: [2]}, {correo: 'g@x.cl', todos: false, departamento_ids: [1]}];
  assert.deepEqual(alertRecipients(alerts, 2), ['g@x.cl', 'a@x.cl', 'b@x.cl']);
  assert.deepEqual(alertRecipients(alerts, '1'), ['g@x.cl', 'a@x.cl']);
  assert.deepEqual(alertRecipients(alerts, null), ['g@x.cl']);
  assert.deepEqual(alertRecipients(null, 1), []);
});

test('etiqueta del alcance de un correo', () => {
  assert.equal(alertScopeLabel({todos: true}, departments), 'Todos los departamentos');
  assert.equal(alertScopeLabel({todos: false, departamento_ids: [2, 1]}, departments), 'Mantención, Operaciones');
  assert.equal(alertScopeLabel({todos: false, departamento_ids: [9]}, departments), 'Ningún departamento');
});

test('chunk agrupa de a 10', () => {
  assert.deepEqual(chunk([...Array(23).keys()]).map(c => c.length), [10, 10, 3]);
});

test('el correo escapa el contenido', () => {
  const {subject, html} = alertEmail({mode: 'revision', procedure: {codigo: 'P-1', nombre: '<b>x</b>', version: 'v2'}, departmentName: 'Mantención'});
  assert.match(subject, /^Nueva versión de procedimiento: P-1/);
  assert.ok(html.includes('&lt;b&gt;x&lt;/b&gt;') && !html.includes('<b>x</b>'));
});

test('áreas de obra sin repetir', () => {
  assert.deepEqual(workAreas([{tipo: 'Cimentaciones'}, {tipo: ' cimentaciones '}, {tipo: null}, {tipo: 'Control de erosión'}]), ['Cimentaciones', 'Control de erosión']);
});

test('la obra ve los PTS de los departamentos con su área y los sin departamento', () => {
  const deps = [{id: 1, areas: ['Cimentaciones']}, {id: 2, areas: ['Edificación', 'cimentaciones']}, {id: 3, areas: []}];
  const pts = [{id: 'a', departamento_id: 1}, {id: 'b', departamento_id: 2}, {id: 'c', departamento_id: 3}, {id: 'd', departamento_id: null}, {id: 'e', departamento_id: 99}];
  assert.deepEqual(proceduresForWorkArea(pts, deps, 'Cimentaciones').map(p => p.id), ['a', 'b', 'd', 'e']);
  assert.deepEqual(proceduresForWorkArea(pts, deps, 'Edificación').map(p => p.id), ['b', 'd', 'e']);
  assert.deepEqual(proceduresForWorkArea(pts, deps, '').map(p => p.id), ['d', 'e']);
});

test('las áreas elegidas de un PTS son siempre de su departamento', () => {
  const dep = {id: 1, areas: ['Cimentaciones', 'Muros']};
  assert.equal(procedureAreas({areas: ['Muros']}, null), null);
  assert.deepEqual(procedureAreas({areas: []}, dep), ['Cimentaciones', 'Muros']);
  assert.deepEqual(procedureAreas({todas_areas: true, areas: ['Muros']}, dep), ['Cimentaciones', 'Muros']);
  assert.deepEqual(procedureAreas({areas: [' muros ', 'Otra']}, dep), ['Muros']);
  const pts = [
    {id: 'muros', departamento_id: 1, areas: ['Muros']},
    {id: 'todas', departamento_id: 1, todas_areas: true, areas: []},
    {id: 'ajena', departamento_id: 1, areas: ['Edificación']},
    {id: 'suelta', departamento_id: null, areas: ['Muros']},
  ];
  assert.deepEqual(proceduresForWorkArea(pts, [dep], 'Cimentaciones').map(p => p.id), ['todas', 'suelta']);
  assert.deepEqual(proceduresForWorkArea(pts, [dep], 'Muros').map(p => p.id), ['muros', 'todas', 'suelta']);
  assert.deepEqual(proceduresForWorkArea(pts, [dep], 'Edificación').map(p => p.id), ['suelta']);
});

test('etiqueta de áreas de un PTS', () => {
  const dep = {id: 1, areas: ['A', 'B']};
  assert.equal(procedureAreasLabel({areas: ['A']}, null), 'Todas las obras');
  assert.equal(procedureAreasLabel({areas: []}, dep), 'Todas (A, B)');
  assert.equal(procedureAreasLabel({areas: ['b']}, dep), 'B');
  assert.equal(procedureAreasLabel({areas: []}, {id: 2, areas: ['A']}), 'A');
  assert.equal(procedureAreasLabel({areas: []}, {id: 3, areas: []}), 'Sin áreas');
});

test('buscador de procedimientos sin tildes ni mayúsculas', () => {
  const list = [{id: 1, codigo: 'PC-PCM-03', nombre: 'Procedimiento de investigación de incidentes', version: '4'}, {id: 2, codigo: 'PC-OCM-11', nombre: 'Carga y descarga de equipos', departamento_nombre: 'Operaciones'}];
  assert.deepEqual(searchProcedures(list, 'INVESTIGACION').map(p => p.id), [1]);
  assert.deepEqual(searchProcedures(list, 'ocm carga').map(p => p.id), [2]);
  assert.deepEqual(searchProcedures(list, 'operaciones').map(p => p.id), [2]);
  assert.equal(searchProcedures(list, '  ').length, 2);
  assert.equal(searchProcedures(list, 'nada').length, 0);
});
