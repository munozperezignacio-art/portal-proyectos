import test from 'node:test';
import assert from 'node:assert/strict';
import { dayLabel, filterNotifications, groupByDay, moduleCounts, notificationDetail, notificationKind, notificationModule, timeLabel, userDisplayName, userInitials } from './notificationCenter.js';

const now = new Date(2026, 11, 19, 12, 0, 0);
const at = (day, hour, minute = 0) => new Date(2026, 11, day, hour, minute).toISOString();
const items = [
  { id: 1, evento_codigo: 'obra_reporte_maquinaria', asunto: 'Nuevo reporte de maquinaria', obra_nombre: 'IP- MTV LIBERTAD', created_at: at(19, 11), leida_at: null, payload: { prioridad: 'normal', detalle: 'IP- MTV LIBERTAD · LRB18 · PIL-02. PIL-02 · 18-12-2026 · 13 horas. Más realiza armado' } },
  { id: 2, evento_codigo: 'obra_alerta_plazo', asunto: 'Alerta de obra', obra_nombre: 'IP- ASTURIAS III', created_at: at(18, 9), leida_at: null, payload: { prioridad: 'media', detalle: 'Atraso de 56.5%' } },
  { id: 3, evento_codigo: 'enex_pendiente', asunto: 'Combustibles: 3 cargas', created_at: at(18, 8), leida_at: at(18, 10), payload: {} },
  { id: 4, evento_codigo: 'obra_reporte_avance', asunto: 'Nuevo reporte de avance', obra_nombre: 'IP- MTV LIBERTAD', created_at: at(15, 17), leida_at: null, payload: { prioridad: 'normal' } },
];

test('each notification is filed under the module that owns it', () => {
  assert.equal(notificationModule('obra_reporte_maquinaria'), 'Maquinaria');
  assert.equal(notificationModule('maquinaria_imputacion_pendiente'), 'Maquinaria');
  assert.equal(notificationModule('gastos_imputacion_pendiente'), 'Gastos');
  assert.equal(notificationModule('obra_reporte_avance'), 'Avance');
  assert.equal(notificationModule('enex_pendiente'), 'Combustibles');
  assert.equal(notificationModule('prevencion_cumplimiento_pendiente'), 'Formularios');
  assert.equal(notificationModule('prevencion_accion_vencida'), 'Prevención');
  assert.equal(notificationModule('obra_alerta_plazo'), 'Obras');
});

test('detail drops the work name and the repeated equipment code', () => {
  assert.equal(notificationDetail(items[0]), 'LRB18 · PIL-02 · 18-12-2026 · 13 horas. Más realiza armado');
  assert.equal(notificationDetail(items[1]), 'Atraso de 56.5%');
  assert.equal(notificationDetail({ obra_nombre: 'Lonco', payload: { detalle: 'Loncoche norte: 3 UND' } }), 'Loncoche norte: 3 UND');
});

test('filters by status, module, importance and text', () => {
  assert.deepEqual(filterNotifications(items).map(i => i.id), [1, 2, 4]);
  assert.deepEqual(filterNotifications(items, { status: 'all' }).map(i => i.id), [1, 2, 3, 4]);
  assert.deepEqual(filterNotifications(items, { module: 'Maquinaria' }).map(i => i.id), [1]);
  assert.deepEqual(filterNotifications(items, { importantOnly: true }).map(i => i.id), [2]);
  assert.deepEqual(filterNotifications(items, { query: 'asturias' }).map(i => i.id), [2]);
  assert.deepEqual(filterNotifications(items, { query: 'lrb18' }).map(i => i.id), [1]);
});

test('module counts are ordered from most to fewest notices', () => {
  assert.deepEqual(moduleCounts([...items, { ...items[0], id: 5 }]), [
    { name: 'Maquinaria', count: 2 }, { name: 'Avance', count: 1 }, { name: 'Combustibles', count: 1 }, { name: 'Obras', count: 1 },
  ]);
});

test('notices are grouped by day with today and yesterday named', () => {
  const groups = groupByDay(items, now);
  assert.deepEqual(groups.map(g => [g.label, g.items.length]), [['Hoy', 1], ['Ayer', 2], ['Martes, 15 de diciembre', 1]]);
  assert.match(dayLabel(new Date(2025, 11, 30, 10), now), /2025/);
});

test('time is relative today and a clock time on older days', () => {
  assert.equal(timeLabel(new Date(2026, 11, 19, 11, 59, 40), now), 'Ahora');
  assert.equal(timeLabel(new Date(2026, 11, 19, 11, 35), now), 'Hace 25 min');
  assert.equal(timeLabel(at(19, 9), now), 'Hace 3 h');
  assert.equal(timeLabel(at(18, 22, 38), now), '22:38');
});

test('the person is shown by name, falling back to the login', () => {
  assert.equal(userDisplayName({ nombre: ' Ignacio Muñoz ', usuario: 'imunoz' }), 'Ignacio Muñoz');
  assert.equal(userInitials({ nombre: 'Ignacio Muñoz Pérez', usuario: 'imunoz' }), 'IM');
  assert.equal(userDisplayName({ nombre: '', usuario: 'imunoz' }), 'imunoz');
  assert.equal(userInitials({ usuario: 'imunoz' }), 'IM');
});

test('pending items and alarms are told apart from activity', () => {
  assert.deepEqual(items.map(notificationKind), ['actividad', 'atencion', 'atencion', 'actividad']);
  assert.equal(notificationKind({ evento_codigo: 'maquinaria_reporte_pendiente' }), 'atencion');
  assert.equal(notificationKind({ evento_codigo: 'maquinaria_falla_reportada' }), 'atencion');
  assert.equal(notificationKind({ evento_codigo: 'formulario_respuesta_alerta' }), 'atencion');
  assert.equal(notificationKind({ evento_codigo: 'solicitudes_actualizacion' }), 'atencion');
  assert.equal(notificationKind({ evento_codigo: 'prevencion_registro_recibido' }), 'actividad');
  assert.equal(notificationKind({ evento_codigo: 'algo_nuevo_registrado' }), 'actividad');
  assert.equal(notificationKind({ evento_codigo: 'algo_desconocido' }), 'atencion');
  assert.deepEqual(filterNotifications(items, { kind: 'atencion' }).map(i => i.id), [2]);
  assert.deepEqual(filterNotifications(items, { kind: 'actividad', status: 'all' }).map(i => i.id), [1, 4]);
});
