import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseEmails, filterByDepartment, departmentTabs, alertRecipients, alertScopeLabel, chunk, alertEmail, ALL_DEPARTMENTS, NO_DEPARTMENT} from './ptsDepartments.js';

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
