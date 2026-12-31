import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {decisionFor, defaultFlow, flowStatus, hasWorkAssigned, isLocked, monthBoard, monthRange, pendingPeople, shiftMonth, stepActors, uncoveredRanges, waivedPeople} from './equipmentWorkChargeFlow.js';

const all = keys => Object.fromEntries(keys.map(k => [k, true]));
const REV = 'obras.maquinaria.revisar', APR = 'obras.maquinaria.aprobar';
const users = [
  {id: 1, nombre: 'Olga Técnica', empresa: 'T', rol: 'OT', permisos: all([REV]), obras: 'Obra A'},
  {id: 2, nombre: 'Ana Admin', empresa: 'T', rol: 'Adm', permisos: all([APR]), obras: 'Todas'},
  {id: 3, nombre: 'Beto Admin', empresa: 'T', rol: 'Adm', permisos: all([APR]), obras: 'Obra B'},
  {id: 4, nombre: 'Sin Permiso', empresa: 'T', rol: 'Bodega', permisos: {[APR]: false, [REV]: false}, obras: 'Obra A'},
  {id: 5, nombre: 'Carla Suplente', empresa: 'T', rol: 'Adm', permisos: all([APR]), obras: 'Obra A'},
];
const work = {id: 10, nombre: 'Obra A', oficina_tecnica: 'olga técnica ', admin_contrato: 'Ana Admin'};

test('obra asignada: por nombre o "Todas"', () => {
  assert.equal(hasWorkAssigned(users[0], 'obra a'), true);
  assert.equal(hasWorkAssigned(users[1], 'Obra Z'), true);
  assert.equal(hasWorkAssigned(users[2], 'Obra A'), false);
});

test('por defecto toma Oficina Técnica y administrador de la ficha', () => {
  const flow = defaultFlow(work, users);
  assert.deepEqual([flow.revisores, flow.aprobadores], [[1], [2]]);
  const s = flowStatus(work, users, [], null);
  assert.equal(s.canSend, true); assert.equal(s.skipsReview, false); assert.equal(s.origen, 'ficha');
});

test('sin Oficina Técnica se omite la revisión; sin administrador no se puede enviar', () => {
  const noReview = flowStatus({...work, oficina_tecnica: ''}, users, [], null);
  assert.equal(noReview.skipsReview, true); assert.equal(noReview.canSend, true);
  const noAdmin = flowStatus({...work, admin_contrato: ''}, users, [], null);
  assert.equal(noAdmin.canSend, false); assert.match(noAdmin.blocked, /Falta designar/);
  const ghost = flowStatus({...work, admin_contrato: 'Persona Externa'}, users, [], null);
  assert.match(ghost.blocked, /no es un usuario/);
});

test('avisa cuando una persona designada no tiene el permiso del rol o la obra asignada', () => {
  const s = flowStatus(work, users, [], {revisores: [1], aprobadores: [2, 3, 4]});
  assert.equal(s.canSend, false);
  assert.deepEqual(s.stuck.map(p => [p.user.id, p.issues]), [[3, ['no tiene esta obra asignada']], [4, ['su rol no tiene permiso para aprobar']]]);
});

test('el permiso puede venir del rol', () => {
  const roleUsers = [{id: 9, nombre: 'Rol Admin', empresa: 'T', rol: 'Adm', permisos: null, obras: 'Obra A'}];
  const s = flowStatus({...work, admin_contrato: 'Rol Admin', oficina_tecnica: ''}, roleUsers, [{nombre: 'Adm', empresa: 'T', permisos: all([APR])}], null);
  assert.equal(s.canSend, true);
});

test('ausencia: con suplente actúa el suplente, sin suplente no se le exige', () => {
  const saved = {revisores: [1], aprobadores: [2, 3], ausencias: [{usuario_id: 3, paso: 'aprobadores', suplente_id: 5, desde: '2026-12-20', hasta: '2027-01-05'}]};
  const during = flowStatus(work, users, [], saved, '2026-12-31');
  assert.deepEqual(during.actuanAprobadores.map(p => [p.user.id, p.replaces?.id ?? null]), [[2, null], [5, 3]]);
  assert.equal(during.canSend, true);
  const noRole = users.map(u => u.id === 5 ? {...u, permisos: {[APR]: false}} : u);
  assert.equal(flowStatus(work, noRole, [], saved, '2026-12-31').canSend, true, 'al suplente no se le exige el permiso del rol');
  assert.equal(decisionFor({estado: 'emitido', revision_estado: 'aprobacion', revision: {aprobadores: [2, 3], aprobaciones: []}}, noRole[4], noRole[4].permisos, 'Obra A', saved, '2026-12-31').can, true);
  assert.equal(flowStatus(work, users.map(u => u.id === 5 ? {...u, obras: ''} : u), [], saved, '2026-12-31').canSend, false, 'pero sí la obra asignada');
  // Terminada la ausencia vuelve a exigirse al titular, que aquí no tiene la obra asignada.
  const after = flowStatus(work, users, [], saved, '2027-01-06');
  assert.deepEqual(after.actuanAprobadores.map(p => p.user.id), [2, 3]); assert.equal(after.canSend, false);
  const paused = flowStatus(work, users, [], {revisores: [], aprobadores: [2, 3], ausencias: [{usuario_id: 3, paso: 'aprobadores', suplente_id: null, desde: '', hasta: ''}]}, '2026-12-31');
  assert.deepEqual(paused.actuanAprobadores.map(p => p.user.id), [2]); assert.equal(paused.canSend, true);
  const nobody = flowStatus(work, users, [], {revisores: [], aprobadores: [2], ausencias: [{usuario_id: 2, paso: 'aprobadores', suplente_id: null, desde: '', hasta: ''}]}, '2026-12-31');
  assert.match(nobody.blocked, /ausentes y sin suplente/);
});

test('quién falta y qué puede hacer cada persona', () => {
  const item = {estado: 'emitido', revision_estado: 'aprobacion', revision: {revisores: [1], aprobadores: [2, 5], vistos: [1], aprobaciones: [2]}};
  assert.deepEqual(pendingPeople(item, users), ['Carla Suplente']);
  assert.equal(isLocked(item), true);
  assert.match(decisionFor(item, users[1], users[1].permisos, 'Obra A').reason, /Ya aprobaste/);
  assert.equal(decisionFor(item, users[4], users[4].permisos, 'Obra A').label, 'Aprobar');
  assert.match(decisionFor(item, users[0], users[0].permisos, 'Obra A').reason, /No estás designado/);
  assert.match(decisionFor(item, users[4], users[4].permisos, 'Obra Z').reason, /no está asignada/);
  assert.match(decisionFor(item, users[4], {[APR]: false}, 'Obra A').reason, /Tu rol/);
  assert.equal(isLocked({estado: 'emitido', revision_estado: 'comentarios'}), false);
});

test('una ausencia vale también para un cargo que ya está en la obra', () => {
  const item = {estado: 'emitido', revision_estado: 'aprobacion', revision: {revisores: [1], aprobadores: [2, 3], vistos: [1], aprobaciones: [2], actuaron: [1, 2]}};
  const day = '2026-12-31', absence = suplente_id => ({ausencias: [{usuario_id: 3, paso: 'aprobadores', suplente_id, desde: '2026-12-20', hasta: '2027-01-05'}]});
  assert.deepEqual(pendingPeople(item, users, null, day), [users[2].nombre]);
  // Con suplente: actúa el suplente por el titular, sin exigirle el permiso del rol.
  assert.deepEqual(stepActors([2, 3], 'aprobadores', absence(5), day), [{titular: 2, actor: 2}, {titular: 3, actor: 5}]);
  assert.deepEqual(pendingPeople(item, users, absence(5), day), [`Carla Suplente (suplente de ${users[2].nombre})`]);
  assert.equal(decisionFor(item, users[4], {[APR]: false}, 'Obra A', absence(5), day).can, true);
  assert.match(decisionFor(item, users[2], users[2].permisos, 'Obra A', absence(5), day).reason, /No estás designado/);
  assert.match(decisionFor(item, users[4], {[APR]: false}, 'Obra Z', absence(5), day).reason, /no está asignada/);
  // Sin suplente: no se le exige mientras dure, y vuelve a exigirse al terminar.
  assert.deepEqual(pendingPeople(item, users, absence(null), day), []);
  assert.deepEqual(waivedPeople(item, users, absence(null), day), [users[2].nombre]);
  assert.deepEqual(pendingPeople(item, users, absence(null), '2027-01-06'), [users[2].nombre]);
});

test('tablero del mes: cargos del mes y obras con equipos propios sin cargo', () => {
  assert.deepEqual(monthRange('2026-02'), {from: '2026-02-01', through: '2026-02-28'});
  assert.equal(shiftMonth('2026-12', 1), '2027-01');
  const works = [{id: 1, nombre: 'A'}, {id: 2, nombre: 'B'}, {id: 3, nombre: 'C'}];
  const equipment = [{tipo_activo: 'Propio', obra_nombre: 'A'}, {tipo_activo: 'Propio', obra_nombre: 'B'}, {tipo_activo: 'Arrendado', obra_nombre: 'C'}];
  const items = [{id: 7, obra_id: 1, obra_nombre: 'A', estado: 'emitido', revision_estado: 'comentarios', desde: '2026-12-01', hasta: '2026-12-31'},
    {id: 8, obra_id: 2, obra_nombre: 'B', estado: 'borrador', desde: '2026-12-01', hasta: '2026-12-31'}, {id: 9, obra_id: 2, obra_nombre: 'B', estado: 'emitido', desde: '2026-11-01', hasta: '2026-11-30'}];
  const board = monthBoard({works, equipment, items, month: '2026-12'});
  assert.deepEqual(board.rows.map(r => [r.workName, r.state]), [['A', 'comentarios'], ['B', 'falta'], ['B', 'borrador']]);
  assert.equal(board.counts.falta, 1);
});

test('el tablero no supone meses calendario: rangos parciales, entre dos meses y traslapados', () => {
  const works = [{id: 1, nombre: 'A'}], equipment = [{tipo_activo: 'Propio', obra_nombre: 'A'}];
  const item = (id, desde, hasta) => ({id, obra_id: 1, obra_nombre: 'A', estado: 'emitido', desde, hasta});
  // Un cargo del 21 de noviembre al 20 de diciembre aparece en los dos meses y deja sin cubrir el resto de cada uno.
  const cross = [item(1, '2026-11-21', '2026-12-20')];
  const nov = monthBoard({works, equipment, items: cross, month: '2026-11', today: '2026-12-31'});
  assert.deepEqual(nov.rows.map(r => r.state), ['falta', 'sin_enviar']);
  assert.deepEqual(nov.rows[0].gaps, [{from: '2026-11-01', through: '2026-11-20'}]); assert.equal(nov.rows[0].whole, false);
  const dec = monthBoard({works, equipment, items: cross, month: '2026-12', today: '2026-12-31'});
  assert.deepEqual(dec.rows[0].gaps, [{from: '2026-12-21', through: '2026-12-31'}]);
  // Dos cargos en el mismo mes, traslapados: los dos se muestran y no queda nada por emitir.
  const two = [item(1, '2026-12-01', '2026-12-16'), item(2, '2026-12-15', '2026-12-31')];
  assert.deepEqual(monthBoard({works, equipment, items: two, month: '2026-12', today: '2026-12-31'}).rows.map(r => r.state), ['sin_enviar', 'sin_enviar']);
  // Mes en curso: solo cuenta hasta hoy, y un hueco de puro fin de semana no se pide.
  assert.deepEqual(monthBoard({works, equipment, items: [item(1, '2026-12-01', '2026-12-04')], month: '2026-12', today: '2026-12-06'}).rows.map(r => r.state), ['sin_enviar']);
  assert.deepEqual(monthBoard({works, equipment, items: [item(1, '2026-12-01', '2026-12-04')], month: '2026-12', today: '2026-12-09'}).rows[0].gaps, [{from: '2026-12-05', through: '2026-12-09'}]);
  assert.deepEqual(uncoveredRanges([item(1, '2026-12-10', '2026-12-11')], 1, '2026-12-07', '2026-12-15'), [{from: '2026-12-07', through: '2026-12-09'}, {from: '2026-12-12', through: '2026-12-15'}]);
  // Un mes que todavía no empieza no pide nada.
  assert.deepEqual(monthBoard({works, equipment, items: [], month: '2027-02', today: '2026-12-31'}).rows, []);
});

// Las reglas que mandan están en la base: se prueban sobre la migración real.
test('base de datos: aprueban todos, se omite la revisión sin revisores y un cargo en la obra no se toca', async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create schema auth; create schema private;
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
      create table test_permisos(uid uuid, clave text);
      create function private.obraxis_actor_can_access_company(text) returns boolean language sql stable as $$ select true $$;
      create function private.obraxis_permission(p_empresa text, p_key text) returns boolean language sql stable as $$ select exists(select 1 from public.test_permisos where uid = auth.uid() and clave = p_key) $$;
      create table obras(id integer primary key, nombre text, empresa text, oficina_tecnica text, admin_contrato text);
      create table notificaciones_entregas(id bigserial primary key, empresa text, obra_nombre text, evento_codigo text, canal text, destinatario text, asunto text, estado text, payload jsonb, enviada_at timestamptz);
      create table usuarios(id integer primary key, nombre text, empresa text, auth_user_id uuid, obras text);
      insert into obras values (10, 'Obra A', 'T', 'Olga Técnica', 'Ana Admin'), (11, 'Obra B', 'T', null, null);
      insert into usuarios values (1, 'Olga Técnica', 'T', '00000000-0000-0000-0000-000000000001', 'Obra A'), (2, 'Ana Admin', 'T', '00000000-0000-0000-0000-000000000002', 'Todas'),
        (3, 'Beto Admin', 'T', '00000000-0000-0000-0000-000000000003', 'Obra A'), (5, 'Carla Suplente', 'T', '00000000-0000-0000-0000-000000000005', 'Obra A'),
        (6, 'Sin Obra', 'T', '00000000-0000-0000-0000-000000000006', 'Obra B'), (9, 'Maquinaria', 'T', '00000000-0000-0000-0000-000000000009', '');
      insert into test_permisos values ('00000000-0000-0000-0000-000000000001', 'obras.maquinaria.revisar'), ('00000000-0000-0000-0000-000000000002', 'obras.maquinaria.aprobar'),
        ('00000000-0000-0000-0000-000000000003', 'obras.maquinaria.aprobar'), ('00000000-0000-0000-0000-000000000005', 'obras.maquinaria.aprobar'),
        ('00000000-0000-0000-0000-000000000006', 'obras.maquinaria.aprobar'), ('00000000-0000-0000-0000-000000000009', 'maquinaria.asignaciones.editar');`);
    for (const file of ['20261231190000_maquinaria_cargos_obra.sql', '20261231210000_maquinaria_cargos_obra_revision.sql', '20261231220000_maquinaria_cargo_obra_aviso_rango.sql'])
      await db.exec(readFileSync(new URL(`../../../supabase/migrations/${file}`, import.meta.url), 'utf8'));
    const as = async (id, sql, params = []) => { await db.exec(`set test.uid = '00000000-0000-0000-0000-00000000000${id}'`); return (await db.query(sql, params)).rows[0]; };
    const cargo = async work => (await db.query(`insert into maquinaria_cargos_obra (empresa, obra_id, obra_nombre, desde, hasta, total, documento) values ('T', $1, 'x', '2026-12-01', '2026-12-31', 1000, '{}') returning id`, [work])).rows[0].id;
    const send = (id, note = null) => as(9, 'select * from maquinaria_cargo_obra_enviar($1, $2)', [id, note]);
    const decide = (user, id, action, note = null) => as(user, 'select * from maquinaria_cargo_obra_decidir($1, $2, $3)', [id, action, note]);

    // Ficha: revisa Oficina Técnica, aprueba el administrador.
    const a = await cargo(10);
    assert.equal((await send(a)).revision_estado, 'revision');
    await assert.rejects(db.query(`update maquinaria_cargos_obra set total = 1 where id = $1`, [a]), /Reábrelo/);
    await assert.rejects(db.query(`delete from maquinaria_cargos_obra where id = $1`, [a]), /Reábrelo/);
    await assert.rejects(decide(2, a, 'aprobar'), /No estás designado para revisar/);
    await assert.rejects(decide(1, a, 'comentar', ' '), /Escribe el comentario/);
    assert.equal((await decide(1, a, 'aprobar')).revision_estado, 'aprobacion');
    assert.equal((await decide(2, a, 'comentar', 'Revisar el día 14')).revision_estado, 'comentarios');
    // Devuelto: Maquinaria puede corregirlo, pero no tocar el estado a mano.
    await db.query(`update maquinaria_cargos_obra set total = 900 where id = $1`, [a]);
    await assert.rejects(db.query(`update maquinaria_cargos_obra set revision_estado = 'aprobado' where id = $1`, [a]), /no se cambia directamente/);
    assert.equal((await send(a, 'Corregido el 14')).revision_estado, 'revision');
    await decide(1, a, 'aprobar');
    assert.equal((await decide(2, a, 'aprobar')).revision_estado, 'aprobado');
    await assert.rejects(send(a), /ya está en la obra/);
    await assert.rejects(as(9, 'select * from maquinaria_cargo_obra_reabrir($1, $2)', [a, '']), /motivo/);
    assert.equal((await as(9, 'select * from maquinaria_cargo_obra_reabrir($1, $2)', [a, 'Faltó un equipo'])).revision_estado, 'sin_enviar');
    const types = (await db.query(`select tipo, detalle from maquinaria_cargos_obra_eventos where cargo_id = $1 order by id`, [a])).rows.map(r => r.tipo);
    assert.deepEqual(types, ['enviado', 'visto_bueno', 'comentario', 'enviado', 'visto_bueno', 'aprobado', 'reabierto']);
    // Cada cambio de manos avisa a quien le toca: revisor, aprobador y, de vuelta, a quien lo envió.
    const notices = (await db.query(`select evento_codigo, destinatario, canal, estado, payload->>'cargo_id' cargo from notificaciones_entregas order by id`)).rows;
    assert.equal((await db.query(`select asunto from notificaciones_entregas order by id limit 1`)).rows[0].asunto, 'Cargo de equipos del 01/12/2026 al 31/12/2026 para revisar');
    assert.deepEqual(notices.map(n => [n.evento_codigo.replace('maquinaria_cargo_obra_', ''), n.destinatario]),
      [['revision', '1'], ['aprobacion', '2'], ['comentarios', '9'], ['revision', '1'], ['aprobacion', '2'], ['aprobado', '9']]);
    assert.ok(notices.every(n => n.canal === 'Plataforma' && n.estado === 'Enviada' && n.cargo === String(a)));

    // Sin administrador designado no se puede enviar.
    const b = await cargo(11);
    await assert.rejects(send(b), /No hay nadie disponible para aprobar/);
    await assert.rejects(as(1, 'select * from maquinaria_cargo_obra_enviar($1, null)', [b]), /no permite enviar/);

    // Manual: sin revisores pasa directo a aprobación, y deben aprobar todos.
    await db.query(`insert into maquinaria_cargos_obra_flujo (empresa, obra_id, revisores, aprobadores) values ('T', 11, '{}', '{2,3,6}')`);
    assert.equal((await send(b)).revision_estado, 'aprobacion');
    assert.equal((await decide(2, b, 'aprobar')).revision_estado, 'aprobacion');
    await assert.rejects(decide(2, b, 'aprobar'), /Ya aprobaste/);
    await assert.rejects(decide(3, b, 'aprobar'), /no está asignada a tu usuario/);
    assert.equal((await decide(6, b, 'aprobar')).revision_estado, 'aprobacion');
    await db.query(`update usuarios set obras = 'Obra A, Obra B' where id = 3`);
    await db.query(`delete from test_permisos where uid = '00000000-0000-0000-0000-000000000003'`);
    await assert.rejects(decide(3, b, 'aprobar'), /Tu rol no tiene permiso para aprobar/);
    await db.query(`insert into test_permisos values ('00000000-0000-0000-0000-000000000003', 'obras.maquinaria.aprobar')`);
    assert.equal((await decide(3, b, 'aprobar')).revision_estado, 'aprobado');

    // Ausencia: el suplente aprueba en reemplazo del titular; sin suplente no se le exige.
    await db.query(`update maquinaria_cargos_obra_flujo set aprobadores = '{2,3}', ausencias = '[{"usuario_id":3,"paso":"aprobadores","suplente_id":5,"desde":"","hasta":""}]' where obra_id = 11`);
    const c = await cargo(11);
    const sent = await send(c);
    assert.deepEqual(sent.revision.aprobadores, [2, 3]);
    assert.deepEqual((await db.query(`select destinatario from notificaciones_entregas where payload->>'cargo_id' = $1 order by destinatario`, [String(c)])).rows.map(r => r.destinatario), ['2', '5']);
    await assert.rejects(decide(3, c, 'aprobar'), /No estás designado/);
    // Al suplente no se le exige el permiso del rol, pero sí la obra asignada.
    await db.query(`delete from test_permisos where uid = '00000000-0000-0000-0000-000000000005'`);
    await assert.rejects(decide(5, c, 'aprobar'), /no está asignada a tu usuario/);
    await db.query(`update usuarios set obras = 'Obra B' where id = 5`);
    await decide(5, c, 'aprobar', 'Conforme');
    assert.equal((await decide(2, c, 'aprobar')).revision_estado, 'aprobado');
    const note = (await db.query(`select detalle from maquinaria_cargos_obra_eventos where cargo_id = $1 and autor_nombre = 'Carla Suplente'`, [c])).rows[0].detalle;
    assert.match(note, /En reemplazo de Beto Admin/); assert.match(note, /Conforme/);
    await db.query(`update maquinaria_cargos_obra_flujo set ausencias = '[{"usuario_id":3,"paso":"aprobadores","suplente_id":null,"desde":"","hasta":""},{"usuario_id":2,"paso":"aprobadores","suplente_id":null,"desde":"2020-01-01","hasta":"2020-01-31"}]' where obra_id = 11`);
    const d = await cargo(11);
    await send(d);
    assert.equal((await decide(2, d, 'aprobar')).revision_estado, 'aprobado', 'al ausente sin suplente no se le exige');

    // Ausencia que empieza con el cargo ya en la obra: vale sin reabrirlo.
    await db.query(`update maquinaria_cargos_obra_flujo set ausencias = '[]' where obra_id = 11`);
    const f = await cargo(11);
    await send(f);
    assert.equal((await decide(2, f, 'aprobar')).revision_estado, 'aprobacion');
    await db.query(`update maquinaria_cargos_obra_flujo set ausencias = '[{"usuario_id":3,"paso":"aprobadores","suplente_id":null,"desde":"","hasta":""}]' where obra_id = 11`);
    assert.equal((await db.query(`select revision_estado from maquinaria_cargos_obra where id = $1`, [f])).rows[0].revision_estado, 'aprobado');
    // Con suplente designado después de enviar, el suplente aprueba por el titular.
    await db.query(`update maquinaria_cargos_obra_flujo set ausencias = '[]' where obra_id = 11`);
    const g = await cargo(11);
    await send(g);
    await db.query(`update maquinaria_cargos_obra_flujo set ausencias = '[{"usuario_id":3,"paso":"aprobadores","suplente_id":5,"desde":"","hasta":""}]' where obra_id = 11`);
    await assert.rejects(decide(3, g, 'aprobar'), /No estás designado/);
    assert.equal((await decide(5, g, 'aprobar')).revision_estado, 'aprobacion');
    assert.equal((await decide(2, g, 'aprobar')).revision_estado, 'aprobado');
    // Nunca queda aprobado sin que alguien apruebe: con todos ausentes sin suplente, espera.
    await db.query(`update maquinaria_cargos_obra_flujo set ausencias = '[]' where obra_id = 11`);
    const h = await cargo(11);
    await send(h);
    await db.query(`update maquinaria_cargos_obra_flujo set ausencias = '[{"usuario_id":2,"paso":"aprobadores","suplente_id":null,"desde":"","hasta":""},{"usuario_id":3,"paso":"aprobadores","suplente_id":null,"desde":"","hasta":""}]' where obra_id = 11`);
    assert.equal((await db.query(`select revision_estado from maquinaria_cargos_obra where id = $1`, [h])).rows[0].revision_estado, 'aprobacion');
    assert.equal((await as(9, 'select maquinaria_cargos_obra_reevaluar($1) n', ['T'])).n, 0);
    // Al quitar las ausencias vuelven a exigirse los dos.
    await db.query(`update maquinaria_cargos_obra_flujo set ausencias = '[]' where obra_id = 11`);
    assert.equal((await decide(2, h, 'aprobar')).revision_estado, 'aprobacion');
    assert.equal((await decide(3, h, 'aprobar')).revision_estado, 'aprobado');

    // Administrador temporal en la ficha: lo marca quien puede editar la ficha.
    await assert.rejects(as(1, 'select obra_admin_contrato_temporal($1, $2, $3)', ['T', 10, true]), /No tienes permiso/);
    await db.query(`insert into test_permisos values ('00000000-0000-0000-0000-000000000009', 'obras.ficha.editar')`);
    await as(9, 'select obra_admin_contrato_temporal($1, $2, $3)', ['T', 10, true]);
    assert.equal((await db.query(`select admin_contrato_temporal t from obras where id = 10`)).rows[0].t, true);

    // Quien revisó y también aprueba no actúa dos veces.
    await db.query(`insert into test_permisos values ('00000000-0000-0000-0000-000000000002', 'obras.maquinaria.revisar')`);
    await db.query(`update maquinaria_cargos_obra_flujo set revisores = '{2}', aprobadores = '{2}', ausencias = '[]' where obra_id = 11`);
    const e = await cargo(11);
    await send(e);
    assert.equal((await decide(2, e, 'aprobar')).revision_estado, 'aprobado');
  } finally { await db.close(); }
});
