import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadWorkMaterials, filterWorkMaterials, movementDate, displayMovementDate } from '../src/utils/workMaterials.js';
import {can} from '../src/utils/permissionsCatalog.js';
import { costSupplierFields } from '../src/utils/costSupplier.js';
import { PGlite } from '@electric-sql/pglite';

test('supplier accepts formatted or unformatted RUT, requires a complete pair, and is optional', () => {
  for (const rut of ['12.345.678-5', '12345678-5', '123456785']) {
    assert.deepEqual(costSupplierFields({ proveedor_rut: rut, proveedor_nombre: ' Proveedor SpA ' }), { proveedor_rut: '12.345.678-5', proveedor_nombre: 'Proveedor SpA' });
  }
  assert.deepEqual(costSupplierFields({}), { proveedor_nombre: null, proveedor_rut: null });
  assert.throws(() => costSupplierFields({ proveedor_nombre: 'Proveedor' }));
  assert.throws(() => costSupplierFields({ proveedor_nombre: 'Proveedor', proveedor_rut: '12345678-9' }));
  const rows = [{ proveedor_rut: '12.345.678-5', proveedor_nombre: 'Áridos Sur', material: 'GRAVA', guia: '4127' }];
  for (const query of ['aridos sur', '12345678-5', '12.345.678-5', '123456785']) assert.equal(filterWorkMaterials(rows, query, '').length, 1);
});

test('supplier migration preserves historical rows and saves supplier fields', async () => {
  const db = new PGlite();
  try {
    await db.exec("create table public.inventario_materiales(id integer, cantidad numeric); insert into public.inventario_materiales values(4,16);");
    const sql = readFileSync(new URL('../../supabase/migrations/20261202143540_materials_supplier_identity.sql', import.meta.url), 'utf8');
    await db.exec(sql);
    await db.exec(sql);
    assert.deepEqual((await db.query('select * from public.inventario_materiales')).rows, [{ id: 4, cantidad: '16', proveedor_rut: null, proveedor_nombre: null }]);
    await db.query('insert into public.inventario_materiales values ($1,$2,$3,$4)', [5, 10, '12.345.678-5', 'Áridos Sur']);
    assert.equal((await db.query('select proveedor_nombre from public.inventario_materiales where id=5')).rows[0].proveedor_nombre, 'Áridos Sur');
  } finally { await db.close(); }
});

test('history is read-only, company/work scoped, newest first and loads beyond 1000', async () => {
  const calls = [];
  const client = { from(table) {
    assert.equal(table, 'inventario_materiales');
    const query = {
      select() { return this; },
      eq(...args) { calls.push(args); return this; },
      order(...args) { calls.push(args); return this; },
      async range(start) { return { data: Array.from({ length: start === 0 ? 1000 : 3 }, (_, i) => ({ id: start + i })) }; }
    };
    return query;
  } };
  const rows = await loadWorkMaterials(client, 'EMINSG', 'GP- COSTANERA MIRADOR VILLARRICA');
  assert.equal(rows.length, 1003);
  assert.equal(calls.filter(c => c[0] === 'empresa' && c[1] === 'EMINSG').length, 2);
  assert.equal(calls.filter(c => c[0] === 'obra_nombre' && c[1] === 'GP- COSTANERA MIRADOR VILLARRICA').length, 2);
  assert.deepEqual(calls.find(c => c[0] === 'fecha_movimiento'), ['fecha_movimiento', { ascending: false, nullsFirst: false }]);
  assert.deepEqual(await loadWorkMaterials(client, '', 'work'), []);
});
test('query errors are surfaced instead of showing empty history', async () => {
  const query = { select() { return this; }, eq() { return this; }, order() { return this; }, range() { return { error: new Error('denied') }; } };
  await assert.rejects(loadWorkMaterials({ from: () => query }, 'company', 'work'), /denied/);
});
test('existing gravel entries remain unchanged and searchable by guide and material', () => {
  const rows = [16, 18, 16].map((cantidad, i) => ({ id: i, material: 'GRAVA', cantidad, unidad: 'M3', guia: ['4127', '4128', '4126'][i], tipo_movimiento: 'INGRESO' }));
  const before = JSON.stringify(rows);
  assert.equal(filterWorkMaterials(rows, 'grava', '').length, 3);
  assert.equal(filterWorkMaterials(rows, '4128', 'INGRESO')[0].cantidad, 18);
  assert.equal(filterWorkMaterials(rows, '', 'SALIDA').length, 0);
  assert.equal(JSON.stringify(rows), before);
  assert.equal(rows.reduce((sum, r) => sum + r.cantidad, 0), 50);
});
test('save refreshes history and view is mounted within material permission boundary', () => {
  const source = readFileSync(new URL('../src/components/Obras.jsx', import.meta.url), 'utf8');
  const save = source.slice(source.indexOf('const submitMateriales'), source.indexOf('// Si se selecciona un trabajador'));
  assert.ok(save.indexOf('setMaterialRevision') > save.indexOf('if (error) throw error'));
  assert.match(source, /obraActiveSubmodule === 'materiales' && canObraFichaView[\s\S]*?<WorkMaterialsHistory/);
});

test('movement day is mandatory, valid and never falls back to registration timestamp', () => {
  for(const value of ['',null,'2026-02-30','02/12/2026']) assert.throws(()=>movementDate(value));
  assert.equal(movementDate('2026-12-02'),'2026-12-02');
  assert.equal(displayMovementDate('2026-12-02'),'02-12-2026');
  assert.equal(displayMovementDate(null),'Por completar');
  const user={empresa:'EMINSG',rol:'Supervisor',rol_base:'Personalizado'};
  assert.equal(can(user,{'obras.materiales.editar':true},'obras.materiales.editar'),true);
  assert.equal(can(user,{'obras.materiales.editar':false},'obras.materiales.editar'),false);
});

test('database denies unauthorized edits, requires day, preserves registration and detects stale revision', async()=>{
  const db=new PGlite();
  try{
    await db.exec(`create schema private; create schema auth; create role anon; create role authenticated;
      create function auth.uid() returns uuid language sql as $$select '11111111-1111-1111-1111-111111111111'::uuid$$;
      create function private.obraxis_permission(text,text) returns boolean language sql as $$select current_setting('test.permission',true)='true'$$;
      create function private.rrhh_partidas_permiso(text,integer,text) returns boolean language sql as $$select current_setting('test.work',true)='true'$$;
      create table public.obras(id integer,empresa text,nombre text);
      insert into public.obras values(1,'EMINSG','Obra');
      create table public.inventario_materiales(id integer,empresa text,obra_nombre text,created_at timestamptz,cantidad numeric);
      insert into public.inventario_materiales values(1,'EMINSG','Obra','2026-11-24T13:34:00Z',16);`);
    await db.exec(readFileSync(new URL('../../supabase/migrations/20261202145107_materials_movement_date_edit.sql',import.meta.url),'utf8'));
    assert.equal((await db.query('select fecha_movimiento from public.inventario_materiales')).rows[0].fecha_movimiento,null);
    await db.exec("set test.permission='false'; set test.work='true'");
    await assert.rejects(db.exec("update public.inventario_materiales set fecha_movimiento='2026-11-23' where id=1"),/permiso/);
    await db.exec("set test.permission='true'; set test.work='false'");
    await assert.rejects(db.exec("update public.inventario_materiales set fecha_movimiento='2026-11-23' where id=1"),/acceso/);
    await db.exec("set test.work='true'");
    await assert.rejects(db.exec('update public.inventario_materiales set cantidad=17 where id=1'),/fecha/);
    await db.exec("update public.inventario_materiales set fecha_movimiento='2026-11-23',created_at=now() where id=1 and revision=0");
    const result=(await db.query("select fecha_movimiento::text,created_at::text,revision,cantidad from public.inventario_materiales")).rows[0];
    assert.equal(result.fecha_movimiento,'2026-11-23');assert.equal(result.revision,1);assert.equal(result.cantidad,'16');assert.match(result.created_at,/2026-11-24 13:34:00/);
    assert.equal((await db.query('update public.inventario_materiales set cantidad=20 where id=1 and revision=0 returning id')).rows.length,0);
    await assert.rejects(db.exec("insert into public.inventario_materiales(id,empresa,obra_nombre) values(2,'EMINSG','Obra')"),/fecha/);
  }finally{await db.close();}
});
