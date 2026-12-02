import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { canDeleteMachineryReport, deleteMachineryReport } from '../src/utils/machineryReportDeletion.js';

const report = { id: 70, empresa: 'A' };
const admin = { empresa: 'A', rol: 'Administrador de Empresa', rol_base: 'Personalizado' };

test('only the exact company administrator role may delete its own reports', () => {
  assert.equal(canDeleteMachineryReport(admin, report), true);
  assert.equal(canDeleteMachineryReport({ empresa: 'A', rol_base: 'Administrador Empresa' }, report), true);
  for (const rol of ['Administrador de Contratos', 'Gerencia', 'Supervisor', 'Maquinarias', 'Superusuario', 'Admin']) {
    assert.equal(canDeleteMachineryReport({ empresa: 'A', rol, nivel: 1 }, report), false);
  }
  assert.equal(canDeleteMachineryReport({ ...admin, empresa: 'B' }, report), false);
  assert.equal(canDeleteMachineryReport(null, report), false);
});

test('deletion scopes by company and ID and rejects zero rows and linked failures', async () => {
  const calls = [];
  const query = { delete() { return this; }, eq(...args) { calls.push(args); return this; }, select() { return { data: [{ id: 70 }], error: null }; } };
  const client = { from(table) { assert.equal(table, 'maquinaria_uso_diario'); return query; } };
  assert.equal(await deleteMachineryReport(client, admin, report), 70);
  assert.deepEqual(calls, [['id', 70], ['empresa', 'A']]);
  await assert.rejects(deleteMachineryReport(client, { ...admin, empresa: 'B' }, report), /No tienes permiso/);
  query.select = () => ({ data: [] });
  await assert.rejects(deleteMachineryReport(client, admin, report), /No se eliminó/);
  query.select = () => ({ error: { code: '23503' } });
  await assert.rejects(deleteMachineryReport(client, admin, report), /falla vinculada/);
});

test('Postgres blocks API deletion for other roles, cross-company administrators and anonymous access', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role authenticated; create role anon;
      create schema auth;
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
      grant usage on schema auth to authenticated;
      create table public.usuarios(auth_user_id uuid, empresa text, rol text, rol_base text, permisos jsonb);
      create table public.roles(empresa text, nombre text, permisos jsonb, archivado boolean default false);
      grant select on public.roles to authenticated;
      create table public.maquinaria_uso_diario(id bigint primary key, empresa text);
      grant select on public.usuarios to authenticated;
      grant select,delete on public.maquinaria_uso_diario to authenticated;
      alter table public.maquinaria_uso_diario enable row level security;
      -- Deliberately broad existing policy: the restrictive policy must still block deletion.
      create policy existing_all on public.maquinaria_uso_diario for all to authenticated using (true);
      insert into public.usuarios values ('10000000-0000-0000-0000-000000000001','A','Supervisor','Personalizado', '{}'::jsonb);
      insert into public.maquinaria_uso_diario values (70,'A'),(71,'B');
      select set_config('test.uid','10000000-0000-0000-0000-000000000001',false);
    `);
    await db.exec(await readFile(new URL('../../supabase/migrations/20261202012044_machinery_report_delete_company_admin.sql', import.meta.url), 'utf8'));
    await db.exec(await readFile(new URL('../../supabase/migrations/20261202110911_machinery_report_delete_permission.sql', import.meta.url), 'utf8'));
    const remove = async () => db.transaction(async tx => {
      await tx.exec('set local role authenticated');
      return (await tx.query('delete from public.maquinaria_uso_diario returning id')).rows;
    });
    for (const role of ['Supervisor', 'Administrador de Contratos', 'Gerencia', 'Maquinarias', 'Superusuario']) {
      await db.query('update public.usuarios set rol=$1', [role]);
      assert.deepEqual(await remove(), [], role);
    }

    await db.exec(`update public.usuarios set rol='Maquinarias';
      insert into public.roles(empresa,nombre,permisos) values('A','Maquinarias','{"maquinaria.uso.eliminar":true}');`);
    assert.deepEqual(await remove(), [], 'legacy grant does not authorize report deletion');
    await db.exec(`update public.roles set permisos='{"maquinaria.reportes.eliminar":true}';`);
    assert.deepEqual(await remove(), [{id:70}], 'explicit role grant');
    await db.exec(`insert into public.maquinaria_uso_diario values(70,'A');
      update public.usuarios set permisos='{"maquinaria.reportes.eliminar":false}';`);
    assert.deepEqual(await remove(), [], 'user denial overrides role grant');
    await db.exec(`update public.roles set permisos='{"maquinaria.reportes.eliminar":false}';
      update public.usuarios set permisos='{"maquinaria.reportes.eliminar":true}';`);
    assert.deepEqual(await remove(), [{id:70}], 'user grant overrides role denial');
    await db.exec(`insert into public.maquinaria_uso_diario values(70,'A');
      update public.roles set archivado=true;`);
    assert.deepEqual(await remove(), [], 'archived roles cannot delete');
    await db.exec(`update public.usuarios set rol='Administrador de Empresa',permisos='{"maquinaria.reportes.eliminar":false}';`);
    assert.deepEqual(await remove(), [], 'explicit denial revokes administrator default');
    await db.exec("update public.usuarios set permisos='{}'");

    assert.deepEqual(await remove(), [{ id: 70 }]);
    assert.deepEqual((await db.query('select id from public.maquinaria_uso_diario')).rows, [{ id: 71 }]);
    await assert.rejects(db.transaction(async tx => {
      await tx.exec('set local role anon');
      await tx.exec('delete from public.maquinaria_uso_diario');
    }), /permission denied/);
  } finally { await db.close(); }
});



test('dedicated permission can be granted and revoked without widening defaults', () => {
  const key='maquinaria.reportes.eliminar';
  const operator={empresa:'A',rol:'Maquinarias'};
  assert.equal(canDeleteMachineryReport(operator,report,{[key]:true}),true);
  assert.equal(canDeleteMachineryReport(admin,report,{[key]:false}),false);
  assert.equal(canDeleteMachineryReport(operator,report,{'maquinaria.uso.eliminar':true}),false);
  assert.equal(canDeleteMachineryReport({...operator,_rolePreview:true},report,{[key]:true}),false);
  assert.equal(canDeleteMachineryReport({...operator,empresa:'B'},report,{[key]:true}),false);
  assert.equal(canDeleteMachineryReport(operator,report,{[key]:'true'}),false);
});

