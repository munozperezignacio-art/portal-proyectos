import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';

const schema = readFileSync(new URL('../../../supabase/schema/pts-versiones.sql', import.meta.url), 'utf8');

async function database() {
  const db = new PGlite();
  await db.exec(`create schema private; create role anon; create role authenticated;
    create table public.prevencion_procedimientos (
      id bigint generated always as identity primary key, empresa text not null, codigo text not null,
      nombre text not null, area text, version text, obra_nombre text, archivo_nombre text,
      archivo_base64 text, archivo_tamano text, fecha date,
      created_at timestamptz default now(), updated_at timestamptz default now(), unique (empresa, codigo));
    alter table public.prevencion_procedimientos enable row level security;
    create policy empresa on public.prevencion_procedimientos for all to authenticated
      using (empresa = current_setting('test.empresa', true)) with check (empresa = current_setting('test.empresa', true));
    grant select, insert, update, delete on public.prevencion_procedimientos to authenticated;
    insert into public.prevencion_procedimientos (empresa, codigo, nombre, version, archivo_nombre, archivo_base64)
    values ('EMINSG', 'PTS-001', 'Excavación', 'v1.0', 'v1.pdf', 'data:v1'), ('OTRA', 'PTS-001', 'Izaje', 'v1.0', 'otra.pdf', 'data:otra');`);
  await db.exec(schema);
  return db;
}

test('PTS: editar datos no crea versión ni toca el documento', async () => {
  const db = await database();
  try {
    const before = (await db.query('select updated_at from public.prevencion_procedimientos where id = 1')).rows[0].updated_at;
    await db.exec("update public.prevencion_procedimientos set nombre = 'Excavación manual', area = 'Obras civiles' where id = 1");
    const row = (await db.query('select nombre, version, archivo_base64, updated_at from public.prevencion_procedimientos where id = 1')).rows[0];
    assert.equal(row.nombre, 'Excavación manual');
    assert.equal(row.version, 'v1.0');
    assert.equal(row.archivo_base64, 'data:v1');
    assert.ok(row.updated_at > before, 'updated_at avanza para el control de edición simultánea');
    assert.equal((await db.query('select count(*)::int n from public.pts_versiones')).rows[0].n, 0);
  } finally { await db.close(); }
});

test('PTS: nueva versión archiva la anterior con su documento', async () => {
  const db = await database();
  try {
    await db.exec("update public.prevencion_procedimientos set version = 'v1.1', archivo_nombre = 'v2.pdf', archivo_base64 = 'data:v2' where id = 1");
    await db.exec("update public.prevencion_procedimientos set version = 'v1.2', archivo_nombre = 'v3.pdf', archivo_base64 = 'data:v3' where id = 1");
    const history = (await db.query('select version, archivo_nombre, archivo_base64, datos from public.pts_versiones where procedimiento_id = 1 order by id')).rows;
    assert.deepEqual(history.map(h => [h.version, h.archivo_nombre, h.archivo_base64]), [['v1.0', 'v1.pdf', 'data:v1'], ['v1.1', 'v2.pdf', 'data:v2']]);
    assert.equal(history[0].datos.nombre, 'Excavación');
    assert.equal('archivo_base64' in history[0].datos, false, 'el documento no se duplica dentro de datos');
    assert.equal((await db.query('select archivo_base64 from public.prevencion_procedimientos where id = 1')).rows[0].archivo_base64, 'data:v3');
  } finally { await db.close(); }
});

test('PTS: rechaza cambios que perderían o repetirían una versión', async () => {
  const db = await database();
  try {
    await assert.rejects(db.exec("update public.prevencion_procedimientos set archivo_base64 = 'data:otro' where id = 1"), /Usa Nueva versión/);
    await assert.rejects(db.exec("update public.prevencion_procedimientos set version = 'v1.1', archivo_base64 = '' where id = 1"), /Falta versión o archivo/);
    await assert.rejects(db.exec("update public.prevencion_procedimientos set version = ' ' where id = 1"), /Falta versión o archivo/);
    await assert.rejects(db.exec("update public.prevencion_procedimientos set empresa = 'OTRA', codigo = 'PTS-009' where id = 1"), /Identidad no modificable/);
    await db.exec("update public.prevencion_procedimientos set version = 'v1.1', archivo_base64 = 'data:v2' where id = 1");
    await assert.rejects(db.exec("update public.prevencion_procedimientos set version = ' V1.0 ', archivo_base64 = 'data:v1b' where id = 1"), error => error.code === '23505');
    const row = (await db.query('select version, archivo_base64 from public.prevencion_procedimientos where id = 1')).rows[0];
    assert.deepEqual([row.version, row.archivo_base64], ['v1.1', 'data:v2'], 'un rechazo no deja cambios a medias');
    assert.equal((await db.query('select count(*)::int n from public.pts_versiones')).rows[0].n, 1);
  } finally { await db.close(); }
});

test('PTS: el historial solo se lee dentro de la propia empresa y no se escribe desde el cliente', async () => {
  const db = await database();
  try {
    await db.exec("update public.prevencion_procedimientos set version = 'v1.1', archivo_base64 = 'data:v2' where id = 1");
    await db.exec("update public.prevencion_procedimientos set version = 'v1.1', archivo_base64 = 'data:otra2' where id = 2");
    await db.exec("set role authenticated; set test.empresa = 'EMINSG'");
    assert.deepEqual((await db.query('select empresa, version from public.pts_versiones')).rows, [{empresa: 'EMINSG', version: 'v1.0'}]);
    await assert.rejects(db.exec("insert into public.pts_versiones (procedimiento_id, empresa, version, datos) values (1, 'EMINSG', 'v0', '{}')"), /permission denied/);
    await assert.rejects(db.exec('delete from public.pts_versiones'), /permission denied/);
    await db.exec("update public.prevencion_procedimientos set version = 'v1.2', archivo_base64 = 'data:v3' where id = 1");
    assert.equal((await db.query('select count(*)::int n from public.pts_versiones')).rows[0].n, 2, 'el trigger archiva aunque el cliente no pueda insertar');
    await db.exec("set test.empresa = 'OTRA'");
    assert.deepEqual((await db.query('select empresa from public.pts_versiones')).rows, [{empresa: 'OTRA'}]);
    await db.exec('reset role');
    assert.equal((await db.query("select has_table_privilege('anon', 'public.pts_versiones', 'select') ok")).rows[0].ok, false);
  } finally { await db.close(); }
});
