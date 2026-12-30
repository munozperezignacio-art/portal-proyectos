import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { securityDatabase, asUser, actorId } from './security-db.mjs';
import { PERMISSIONS_CATALOG, can, mergePermissions } from '../src/utils/permissionsCatalog.js';

// La base debe decidir igual que la aplicación: private.obraxis_tiene_permiso
// es la versión SQL de can() y la usan las reglas de acceso de cada tabla.
const migration = new URL('../../supabase/migrations/20261220000527_cerrar_acceso_directo_reglas.sql', import.meta.url);
const SPECIAL = ['maquinaria.reportes.eliminar', 'maquinaria.reportes.corregir']; // tienen su propia regla en la base
const KEYS = PERMISSIONS_CATALOG.flatMap(module => module.menus.flatMap(menu => menu.actions.map(action => `${module.id}.${menu.id}.${action}`))).filter(key => !SPECIAL.includes(key));
const ALL_MODULES = PERMISSIONS_CATALOG.map(module => module.id).join(',');

async function database() {
  const db = await securityDatabase({ hardened: false });
  const sql = await readFile(migration, 'utf8');
  const helper = sql.slice(sql.indexOf('-- >>> obraxis_tiene_permiso'), sql.indexOf('-- <<< obraxis_tiene_permiso'));
  assert.match(helper, /create or replace function private\.obraxis_tiene_permiso/);
  await db.exec(`
    create or replace function private.obraxis_session_enabled() returns boolean language sql stable as $$select true$$;
    create table if not exists public.config_empresa(empresa text primary key, modulos_activos text);
    alter table public.roles add column if not exists archivado boolean default false;
    ${helper}`);
  return db;
}

async function setActor(db, { empresa = 'TEST A', rol, rolBase, rolePerms = {}, roleBase = rolBase, userPerms = {}, modulos = ALL_MODULES, contratados = '', archivado = false }) {
  await db.query('delete from public.config_empresa');
  await db.query('insert into public.config_empresa(empresa,modulos_activos) values($1,$2)', [empresa, contratados]);
  await db.query('update public.roles set nombre=$1, empresa=$2, rol_base=$3, permisos=$4, archivado=$5 where id=1', [rol, empresa, roleBase, JSON.stringify(rolePerms), archivado]);
  await db.query('update public.usuarios set empresa=$1, rol=$2, rol_base=$3, permisos=$4, modulos=$5 where id=1', [empresa, rol, rolBase, JSON.stringify(userPerms), modulos]);
}

const allowed = async (db, keys) => (await asUser(db, 'select private.obraxis_tiene_permiso($1::text[]) as ok', [keys])).rows[0].ok;

const matrix = seed => Object.fromEntries(KEYS.filter((_, index) => (index * 7 + seed) % 3 === 0).map((key, index) => [key, (index + seed) % 2 === 0]));

test('la base decide cada permiso igual que la aplicación', async () => {
  const db = await database();
  const cases = [
    { rol: 'Administrador de Empresa', rolBase: 'Administrador Empresa' },
    { rol: 'Administrador de Contratos', rolBase: 'Personalizado', rolePerms: matrix(1) },
    { rol: 'Gerencia', rolBase: 'Gerencia', rolePerms: matrix(2) },
    { rol: 'Jefe de terreno', rolBase: 'Jefe de Obra' },
    { rol: 'Supervisor', rolBase: 'Supervisor', rolePerms: matrix(3), userPerms: matrix(4) },
    { rol: 'Oficina Técnica', rolBase: 'Personalizado', rolePerms: matrix(5), userPerms: { 'obras.sueldos.ver': true } },
    { rol: 'Inspector', rolBase: 'Inspector' },
    { empresa: 'Obraxis', rol: 'Superusuario', rolBase: 'Superusuario' },
    { empresa: 'Obraxis', rol: 'Prueba', rolBase: 'Personalizado' },
  ];
  for (const item of cases) {
    await setActor(db, item);
    const user = { empresa: item.empresa || 'TEST A', rol: item.rol, rol_base: item.rolBase };
    const permissions = mergePermissions(item.rolePerms, item.userPerms);
    const { rows } = await asUser(db, 'select k, private.obraxis_tiene_permiso(array[k]) as ok from unnest($1::text[]) k', [KEYS]);
    const differences = rows.filter(row => row.ok !== can(user, permissions, row.k)).map(row => row.k);
    assert.deepEqual(differences, [], `${item.rol}: la base y la aplicación difieren`);
  }
  await db.close();
});

test('basta con uno de los permisos pedidos y una lista vacía no concede nada', async () => {
  const db = await database();
  await setActor(db, { rol: 'Lectura', rolBase: 'Personalizado', rolePerms: { 'obras.personal.ver': true, 'obras.personal.editar': false, 'rrhh.personal.editar': false } });
  assert.equal(await allowed(db, ['obras.personal.editar', 'rrhh.personal.editar']), false);
  assert.equal(await allowed(db, ['obras.personal.editar', 'obras.personal.ver']), true);
  assert.equal(await allowed(db, []), false);
  await db.close();
});

test('el permiso propio del usuario manda sobre el del rol', async () => {
  const db = await database();
  await setActor(db, { rol: 'Gerencia', rolBase: 'Gerencia', rolePerms: { 'gastos.rendiciones.aprobar': true }, userPerms: { 'gastos.rendiciones.aprobar': false } });
  assert.equal(await allowed(db, ['gastos.rendiciones.aprobar']), false);
  await db.close();
});

test('un módulo no contratado por la empresa no concede permisos, salvo a Obraxis', async () => {
  const db = await database();
  await setActor(db, { rol: 'Administrador de Empresa', rolBase: 'Administrador Empresa', contratados: 'admin,obras,formularios_capacitaciones' });
  assert.equal(await allowed(db, ['facturacion.documentos.ver']), false);
  assert.equal(await allowed(db, ['obras.ficha.editar']), true);
  assert.equal(await allowed(db, ['formularios.formularios.ver']), true);
  assert.equal(await allowed(db, ['admin.usuarios.editar']), true);
  await setActor(db, { empresa: 'Obraxis', rol: 'Prueba', rolBase: 'Personalizado', contratados: 'obras' });
  assert.equal(await allowed(db, ['facturacion.documentos.ver']), true);
  await db.close();
});

test('con accesos propios sólo cuentan los módulos asignados al usuario', async () => {
  const db = await database();
  const actor = { rol: 'Administrador de Empresa', rolBase: 'Administrador Empresa', modulos: 'obras, maquinaria' };
  await setActor(db, actor);
  assert.equal(await allowed(db, ['rrhh.personal.ver']), false);
  assert.equal(await allowed(db, ['maquinaria.inventario.editar']), true);
  // Quien hereda los accesos del rol no depende de la lista guardada en el usuario.
  await setActor(db, { ...actor, userPerms: { 'accesos.heredar_rol': true } });
  assert.equal(await allowed(db, ['rrhh.personal.ver']), true);
  await db.close();
});

test('sin sesión, con rol archivado o sin usuario no hay permisos', async () => {
  const db = await database();
  await setActor(db, { rol: 'Administrador de Empresa', rolBase: 'Administrador Empresa', archivado: true });
  assert.equal(await allowed(db, ['obras.ficha.ver']), false);
  await setActor(db, { rol: 'Administrador de Empresa', rolBase: 'Administrador Empresa' });
  assert.equal(await allowed(db, ['obras.ficha.ver']), true);
  await db.exec(`select set_config('request.jwt.claim.sub','',false)`);
  assert.equal(await allowed(db, ['obras.ficha.ver']), false);
  await db.exec(`select set_config('request.jwt.claim.sub','20000000-0000-0000-0000-000000000002',false)`);
  assert.equal(await allowed(db, ['obras.ficha.ver']), false);
  await db.exec(`select set_config('request.jwt.claim.sub','${actorId}',false)`);
  await db.close();
});
