import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { specialtySupplies, supplyDrafts, supplyDraft, belongsToSupply, workSupplies, supplyMovement, supplyStats, isMissingSupplyColumn } from '../src/utils/specialtyMaterials.js';
import { loadWorkMaterials } from '../src/utils/workMaterials.js';

const fixed = { volumen_cuchara: '0,5', diametro: '0.8', insumos: [{ nombre: 'Grava', unidad: 'M3', nombres_previos: ['GRAVA 3/4'] }] };
const grava = specialtySupplies(fixed)[0];

test('a supply needs a name and a unit from the fixed list; invalid ones are ignored', () => {
  assert.deepEqual(specialtySupplies({ insumos: [{ nombre: ' Grava ', unidad: 'M3' }, { nombre: '', unidad: 'M3' }, { nombre: 'Arena', unidad: 'BALDE' }] }),
    [{ nombre: 'Grava', unidad: 'M3', m3_por_unidad: 1, nombres_previos: [] }]);
  assert.deepEqual(specialtySupplies(null), []);
  assert.equal(specialtySupplies({ insumos: [{ nombre: 'Grava', unidad: 'TON', m3_por_unidad: '0,625' }] })[0].m3_por_unidad, 0.625);
  assert.equal(specialtySupplies({ insumos: [{ nombre: 'Grava', unidad: 'TON' }] })[0].m3_por_unidad, null);
});

test('saving supplies validates them and a rename keeps reading the former name', () => {
  assert.throws(() => supplyDrafts([{ nombre: '', unidad: 'M3' }]), /nombre/);
  assert.throws(() => supplyDrafts([{ nombre: 'Grava', unidad: '' }]), /unidad/);
  assert.throws(() => supplyDrafts([{ nombre: 'Grava', unidad: 'M3' }, { nombre: 'grava', unidad: 'TON' }]), /repetido/);
  assert.throws(() => supplyDrafts([{ nombre: 'Grava', unidad: 'TON', m3_por_unidad: '-1' }]), /mayor que cero/);
  assert.deepEqual(supplyDrafts([{ nombre: 'Grava para pilas', unidad: 'M3', m3_por_unidad: '3', nombres_previos: 'GRAVA 3/4, grava 3/4' }], [grava]),
    [{ nombre: 'Grava para pilas', unidad: 'M3', nombres_previos: ['grava 3/4', 'Grava'] }]);
  assert.deepEqual(supplyDraft(grava), { nombre: 'Grava', unidad: 'M3', m3_por_unidad: '', nombres_previos: 'GRAVA 3/4' });
});

test('entries link by the selected supply; older free-text entries only through the listed names', () => {
  assert.equal(belongsToSupply({ insumo: 'grava', material: 'Chancada 1"' }, grava), true);
  assert.equal(belongsToSupply({ insumo: null, material: 'Grava 3/4' }, grava), true);
  assert.equal(belongsToSupply({ insumo: null, material: 'Grava' }, grava), false);
  assert.equal(belongsToSupply({ insumo: 'Cemento', material: 'GRAVA 3/4' }, grava), false);
});

test('the material form takes the unit from the supply, never from the user', () => {
  const supplies = workSupplies([{ partida_id: 7, datos_fijos: fixed }, { partida_id: 8, datos_fijos: fixed }], [{ id: 7, partida: 'Pilas de grava' }]);
  assert.equal(supplies.length, 1);
  assert.equal(supplies[0].partida, 'Pilas de grava');
  assert.deepEqual(supplyMovement({ insumo: 'Grava', unidad: 'KG' }, supplies), { insumo: 'Grava', unidad: 'M3' });
  assert.deepEqual(supplyMovement({ insumo: '' }, supplies), { insumo: null });
  assert.throws(() => supplyMovement({ insumo: 'Arena' }, supplies), /ya no está configurado/);
});

test('statistics compare delivered guides against the volume placed on closed days', () => {
  const materials = [
    { tipo_movimiento: 'INGRESO', insumo: 'Grava', material: 'Grava chancada', cantidad: 16, unidad: 'M3', guia: '4127', fecha_movimiento: '2026-12-01' },
    { tipo_movimiento: 'INGRESO', insumo: 'Grava', material: 'Grava chancada', cantidad: 18, unidad: 'M3', guia: '4128', fecha_movimiento: '2026-12-09' },
    { tipo_movimiento: 'INGRESO', insumo: null, material: 'GRAVA 3/4', cantidad: 6, unidad: 'M3', guia: 'N/A', fecha_movimiento: '2026-12-09' },
    { tipo_movimiento: 'INGRESO', insumo: 'Grava', material: 'Grava', cantidad: 20, unidad: 'TON', guia: '4130', fecha_movimiento: '2026-12-09' },
    { tipo_movimiento: 'USO', insumo: 'Grava', material: 'Grava', cantidad: 5, unidad: 'M3', guia: '1', fecha_movimiento: '2026-12-09' },
    { tipo_movimiento: 'INGRESO', insumo: null, material: 'Cemento', cantidad: 99, unidad: 'M3', guia: '9', fecha_movimiento: '2026-12-09' },
  ];
  const sessions = [
    { id: 'a', partida_id: 7, estado: 'cerrada', fecha: '2026-12-02', datos: { pilas: [{ element_id: 'p1', paladas: '20', volumen: 10, longitud: '10', terminada: true }, { element_id: 'p2', paladas: '12', longitud: '10', terminada: true }] } },
    { id: 'b', partida_id: 7, estado: 'historica', fecha: '2026-12-10', datos: { pilas: [{ element_id: 'p3', terminada: true }] } },
    { id: 'c', partida_id: 7, estado: 'abierta', fecha: '2026-12-11', datos: { pilas: [{ element_id: 'p4', paladas: '50', volumen: 25, terminada: true }] } },
    { id: 'd', partida_id: 9, estado: 'cerrada', fecha: '2026-12-11', datos: { pilas: [{ element_id: 'x', volumen: 100, terminada: true }] } },
  ];
  const stats = supplyStats({ supply: grava, materials, sessions, elements: [], fixed, partId: 7 });
  assert.equal(stats.ingresado, 40);
  assert.equal(stats.movimientos, 3);
  assert.equal(stats.guias, 2);
  assert.equal(stats.otherUnit, 1);
  assert.equal(stats.colocado, 16);
  assert.equal(stats.pilas, 2);
  assert.equal(stats.pilasSinVolumen, 1);
  assert.equal(stats.saldo, 24);
  assert.equal(stats.pilasQueAlcanza, 3);
  assert.ok(Math.abs(stats.sobreDiseno - (16 / (2 * Math.PI * 0.16 * 10) - 1)) < 1e-9);
  assert.deepEqual(stats.byMaterial.map(m => [m.material, m.cantidad]), [['Grava chancada', 34], ['GRAVA 3/4', 6]]);
  assert.deepEqual(stats.series, [{ semana: '2026-11-30', ingresado: 16, colocado: 16 }, { semana: '2026-12-07', ingresado: 40, colocado: 16 }]);
  const tons = supplyStats({ supply: specialtySupplies({ insumos: [{ nombre: 'Grava', unidad: 'TON' }] })[0], materials, sessions, fixed, partId: 7 });
  assert.equal(tons.ingresado, 20);
  assert.equal(tons.saldo, null);
});

test('the history keeps loading while the supply column has not been published yet', async () => {
  const selects = [];
  const client = { from() { let columns = ''; return { select(c) { columns = c; selects.push(c); return this; }, eq() { return this; }, order() { return this; },
    async range() { return columns.includes('insumo') ? { error: { code: '42703', message: 'column inventario_materiales.insumo does not exist' } } : { data: [{ id: 1 }] }; } }; } };
  assert.deepEqual(await loadWorkMaterials(client, 'EMPRESA', 'OBRA'), [{ id: 1 }]);
  assert.equal(selects.length, 2);
  assert.equal(isMissingSupplyColumn({ code: 'PGRST204', message: "Could not find the 'insumo' column of 'inventario_materiales' in the schema cache" }), true);
  assert.equal(isMissingSupplyColumn({ code: '42501', message: 'No tienes permiso' }), false);
});

test('migration adds the optional supply without touching existing movements', async () => {
  const db = new PGlite();
  try {
    await db.exec("create table public.inventario_materiales(id integer, empresa text, obra_nombre text, material text); insert into public.inventario_materiales values(4,'E','O','GRAVA');");
    const sql = readFileSync(new URL('../../supabase/migrations/20261218192102_materiales_insumo_especialidad.sql', import.meta.url), 'utf8');
    await db.exec(sql);
    await db.exec(sql);
    assert.deepEqual((await db.query('select id,material,insumo from public.inventario_materiales')).rows, [{ id: 4, material: 'GRAVA', insumo: null }]);
    await db.query("insert into public.inventario_materiales values(5,'E','O','Grava chancada','Grava')");
    await assert.rejects(db.query("insert into public.inventario_materiales values(6,'E','O','x','   ')"));
  } finally { await db.close(); }
});
