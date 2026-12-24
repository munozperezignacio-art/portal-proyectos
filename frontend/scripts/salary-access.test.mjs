import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { securityDatabase, asUser } from './security-db.mjs';

// Sueldo, asignaciones y datos bancarios viven en la misma fila que los datos de
// identificación del trabajador. Sólo debe leerlos quien los ve en pantalla.
const read = name => readFile(new URL(`../../supabase/${name}`, import.meta.url), 'utf8');
const slice = (sql, name) => sql.slice(sql.indexOf(`-- >>> ${name}`), sql.indexOf(`-- <<< ${name}`));
const RESERVED = ['sueldo_base', 'colacion', 'movilizacion', 'gratificacion', 'otras_asignaciones', 'banco', 'tipo_cuenta', 'numero_cuenta'];

async function database() {
  const db = await securityDatabase({ hardened: false });
  await db.exec(`
    create or replace function private.obraxis_session_enabled() returns boolean language sql stable as $$select true$$;
    create table if not exists public.config_empresa(empresa text primary key, modulos_activos text);
    alter table public.roles add column if not exists archivado boolean default false;
    ${slice(await read('migrations/20261220000527_cerrar_acceso_directo_reglas.sql'), 'obraxis_tiene_permiso')}
    ${slice(await read('migrations/20261220021832_alcance_por_obra.sql'), 'alcance por obra: funciones')}
    create table public.maestro_personal(id integer primary key, obra_nombre text, nombre text, rut text, cargo text, inicio text,
      termino text, colacion numeric, movilizacion numeric, created_at timestamptz default now(), empresa text, fono text, email text,
      centro_trabajo text, area text, sueldo_base numeric, tipo_contrato text, fecha_inicio_contrato date,
      fecha_vencimiento_contrato date, banco text, tipo_cuenta text, numero_cuenta text, afp text, prevision_salud text,
      centro_trabajo_id bigint, centro_gestion_id integer, fecha_asig date, gratificacion text, centro_gestion_defecto_id integer,
      horas_semanales numeric, causal_termino_contrato text, otras_asignaciones jsonb, estado text);
    alter table public.maestro_personal enable row level security;
    create policy personal_empresa on public.maestro_personal for all to authenticated
      using (private.obraxis_actor_can_access_company(empresa)) with check (private.obraxis_actor_can_access_company(empresa));
    grant select, insert, update, delete on public.maestro_personal to authenticated;
    insert into public.maestro_personal(id, empresa, obra_nombre, nombre, sueldo_base, numero_cuenta, otras_asignaciones) values
      (1,'TEST A','Obra A','Propia',900000,'111','[{"nombre":"Bono"}]'),(2,'TEST A','Obra B','Ajena',800000,'222','[]'),
      (3,'TEST A',null,'Sin obra',700000,'333','[]'),(4,'TEST B','Obra ajena','Otra empresa',600000,'444','[]');`);
  await db.exec(await read('migrations/20261220021914_remuneraciones_lectura_autorizada.sql'));
  return db;
}

async function setActor(db, { obras = 'Obra A', modulos = 'obras', perms = {} } = {}) {
  await db.query("update public.roles set nombre='Rol de prueba', empresa='TEST A', rol_base='Personalizado', permisos=$1 where id=1", [JSON.stringify(perms)]);
  await db.query("update public.usuarios set empresa='TEST A', rol='Rol de prueba', rol_base='Personalizado', obras=$1, modulos=$2, permisos='{}' where id=1", [obras, modulos]);
}
const names = async (db, view) => (await asUser(db, `select m.nombre from public.maestro_personal m join public.${view} v using (id) order by m.id`)).rows.map(row => row.nombre);

test('las vistas entregan remuneraciones sólo a quien las ve en pantalla', async () => {
  const db = await database();
  await setActor(db, { perms: { 'obras.personal.ver': true, 'obras.sueldos.ver': false } });
  assert.deepEqual(await names(db, 'maestro_personal_completo'), []);
  assert.deepEqual(await names(db, 'maestro_personal_asignaciones'), []);
  await setActor(db, { perms: { 'obras.sueldos.ver': true } });
  assert.deepEqual(await names(db, 'maestro_personal_completo'), ['Propia', 'Sin obra'], 'sueldos de su obra, no de la ajena');
  await setActor(db, { obras: 'todas', perms: { 'obras.sueldos.ver': true } });
  assert.deepEqual(await names(db, 'maestro_personal_completo'), ['Propia', 'Ajena', 'Sin obra']);
  await setActor(db, { perms: { 'obras.haberes.descargar': true, 'obras.sueldos.ver': false } });
  assert.deepEqual(await names(db, 'maestro_personal_completo'), [], 'exportar haberes no abre sueldos ni cuentas');
  assert.deepEqual(await names(db, 'maestro_personal_asignaciones'), ['Propia', 'Sin obra']);
  assert.deepEqual(Object.keys((await asUser(db, 'select * from public.maestro_personal_asignaciones limit 1')).rows[0]).sort(), ['empresa', 'id', 'otras_asignaciones']);
  await setActor(db, { modulos: 'obras,rrhh', perms: { 'rrhh.personal.ver': true } });
  assert.deepEqual(await names(db, 'maestro_personal_completo'), ['Propia', 'Ajena', 'Sin obra'], 'RRHH ve toda su empresa y nada de otra');
  await setActor(db, { modulos: 'obras', perms: { 'rrhh.personal.ver': true } });
  assert.deepEqual(await names(db, 'maestro_personal_completo'), [], 'un permiso de un módulo no asignado no cuenta');
  await db.close();
});

test('el segundo paso cierra las columnas en la tabla sin romper lo demás', async () => {
  const db = await database();
  await setActor(db, { perms: { 'obras.personal.ver': true, 'obras.sueldos.ver': false } });
  assert.equal(Number((await asUser(db, 'select sueldo_base from public.maestro_personal where id=1')).rows[0].sueldo_base), 900000, 'antes del segundo paso la tabla lo entrega');
  await db.exec(await read('migrations/20261224131632_ocultar_remuneraciones_columna.sql'));
  const denied = promise => assert.rejects(promise, error => error.code === '42501');
  for (const column of RESERVED) await denied(asUser(db, `select ${column} from public.maestro_personal`));
  await denied(asUser(db, 'select * from public.maestro_personal'));
  const safe = await asUser(db, 'select id, nombre, rut, cargo, obra_nombre, estado, afp, prevision_salud, tipo_contrato from public.maestro_personal order by id');
  assert.equal(safe.rows.length, 3);
  // Guardar no necesita leer: la ficha se sigue actualizando y creando.
  assert.equal((await asUser(db, "update public.maestro_personal set sueldo_base=950000, cargo='Maestro' where id=1 returning id")).rows[0].id, 1);
  assert.equal((await asUser(db, "insert into public.maestro_personal(id, empresa, nombre, sueldo_base) values (5,'TEST A','Nuevo',500000) returning id, created_at")).rows[0].id, 5);
  assert.equal((await asUser(db, "delete from public.maestro_personal where obra_nombre='Obra A' and nombre='Propia'")).affectedRows, 1);
  await setActor(db, { modulos: 'obras,rrhh', perms: { 'rrhh.personal.ver': true } });
  const full = (await asUser(db, 'select * from public.maestro_personal_completo order by id')).rows;
  assert.deepEqual(full.map(row => Number(row.sueldo_base)), [800000, 700000, 500000]);
  for (const column of RESERVED) assert.ok(column in full[0], column);
  await db.close();
});
