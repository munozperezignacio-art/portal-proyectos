import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {decisionFor, defaultFlow, flowStatus, hasWorkAssigned, isLocked, monthBoard, monthRange, pendingPeople, shiftMonth} from './equipmentWorkChargeFlow.js';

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
  assert.equal(decisionFor({estado: 'emitido', revision_estado: 'aprobacion', revision: {aprobadores: [2, 5], aprobaciones: [], reemplazos: {5: 3}}}, noRole[4], noRole[4].permisos, 'Obra A').can, true);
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
      create table usuarios(id integer primary key, nombre text, empresa text, auth_user_id uuid, obras text);
      insert into obras values (10, 'Obra A', 'T', 'Olga Técnica', 'Ana Admin'), (11, 'Obra B', 'T', null, null);
      insert into usuarios values (1, 'Olga Técnica', 'T', '00000000-0000-0000-0000-000000000001', 'Obra A'), (2, 'Ana Admin', 'T', '00000000-0000-0000-0000-000000000002', 'Todas'),
        (3, 'Beto Admin', 'T', '00000000-0000-0000-0000-000000000003', 'Obra A'), (5, 'Carla Suplente', 'T', '00000000-0000-0000-0000-000000000005', 'Obra A'),
        (6, 'Sin Obra', 'T', '00000000-0000-0000-0000-000000000006', 'Obra B'), (9, 'Maquinaria', 'T', '00000000-0000-0000-0000-000000000009', '');
      insert into test_permisos values ('00000000-0000-0000-0000-000000000001', 'obras.maquinaria.revisar'), ('00000000-0000-0000-0000-000000000002', 'obras.maquinaria.aprobar'),
        ('00000000-0000-0000-0000-000000000003', 'obras.maquinaria.aprobar'), ('00000000-0000-0000-0000-000000000005', 'obras.maquinaria.aprobar'),
        ('00000000-0000-0000-0000-000000000006', 'obras.maquinaria.aprobar'), ('00000000-0000-0000-0000-000000000009', 'maquinaria.asignaciones.editar');`);
    for (const file of ['20261231190000_maquinaria_cargos_obra.sql', '20261231210000_maquinaria_cargos_obra_revision.sql'])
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
    assert.deepEqual(sent.revision.aprobadores, [2, 5]);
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
    assert.deepEqual((await send(d)).revision.aprobadores, [2]);

    // Quien revisó y también aprueba no actúa dos veces.
    await db.query(`insert into test_permisos values ('00000000-0000-0000-0000-000000000002', 'obras.maquinaria.revisar')`);
    await db.query(`update maquinaria_cargos_obra_flujo set revisores = '{2}', aprobadores = '{2}', ausencias = '[]' where obra_id = 11`);
    const e = await cargo(11);
    await send(e);
    assert.equal((await decide(2, e, 'aprobar')).revision_estado, 'aprobado');
  } finally { await db.close(); }
});
