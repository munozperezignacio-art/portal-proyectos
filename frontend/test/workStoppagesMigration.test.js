import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const migration = readFileSync(new URL('../../supabase/migrations/20261229120000_obra_paralizaciones.sql', import.meta.url), 'utf8');
const USER = '11111111-1111-1111-1111-111111111111';
const base = `
  create role anon; create role authenticated;
  create schema auth; create schema private;
  create table auth.users(id uuid primary key);
  insert into auth.users values ('${USER}');
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  create function private.obraxis_tiene_permiso(p text[]) returns boolean language sql stable as $$ select coalesce(current_setting('test.permisos', true), '') <> '' and string_to_array(current_setting('test.permisos', true), ',') && p $$;
  create function private.obraxis_actor_can_access_company(p text) returns boolean language sql stable as $$ select p = current_setting('test.empresa', true) $$;
  create function private.obraxis_obras_ajenas_ids() returns bigint[] language sql stable as $$ select coalesce(string_to_array(nullif(current_setting('test.ajenas', true), ''), ',')::bigint[], '{}'::bigint[]) $$;
  create table public.obras(id integer primary key, empresa text, nombre text, fecha_termino_estimada date);
  create table public.partidas_obra(id integer primary key, obra_id integer, partida text);
  insert into public.obras values (1,'EMIN','MTV','2027-01-15'),(2,'EMIN','Otra',null),(3,'OTRA','Ajena',null);
  insert into public.partidas_obra values (10,1,'Pilotes'),(20,2,'Muros');
  grant usage on schema public, private, auth to authenticated;
  grant select on public.obras, public.partidas_obra to authenticated;
  grant execute on all functions in schema private to authenticated;
`;
const cols = '(empresa,obra_id,modalidad,fecha,fecha_hasta,hora_desde,hora_hasta,horas,horas_jornada,alcance,partida_id,alcance_detalle,responsable,motivo,se_cobra,monto_hora,da_plazo,estado)';
const hourly = (extra = {}) => { const r = { empresa: 'EMIN', obra_id: 1, estado: 'Registrada', partida_id: 'null', alcance: 'obra', ...extra }; return `insert into public.obra_paralizaciones ${cols} values ('${r.empresa}',${r.obra_id},'horas','2026-12-17','2026-12-17','08:00','12:30',4.5,9,'${r.alcance}',${r.partida_id},null,'Mandante','Interferencia no informada',true,185000,true,'${r.estado}') returning id`; };
async function setup() {
  const db = new PGlite();
  await db.exec(base); await db.exec(migration); await db.exec(migration);
  const as = async (permisos, fn, { empresa = 'EMIN', ajenas = '' } = {}) => {
    await db.exec(`set test.uid='${USER}'; set test.permisos='${permisos}'; set test.empresa='${empresa}'; set test.ajenas='${ajenas}'; set role authenticated;`);
    try { return await fn(); } finally { await db.exec("reset role; set test.uid=''; set test.permisos='';"); }
  };
  return { db, as };
}

test('stoppage stores computed days and amount and the work keeps its hourly rate', async () => {
  const { db, as } = await setup();
  try {
    const id = await as('obras.avances.crear', async () => (await db.query(hourly())).rows[0].id);
    const saved = (await db.query('select dias_equivalentes, monto, estado, creado_por, resuelto_el from public.obra_paralizaciones where id=$1', [id])).rows[0];
    assert.deepEqual(saved, { dias_equivalentes: '0.50', monto: '832500.00', estado: 'Registrada', creado_por: USER, resuelto_el: null });
    await db.exec("update public.obras set tarifa_paralizacion_hora=185000 where id=1");
    assert.deepEqual((await db.query('select tarifa_paralizacion_hora, tarifa_paralizacion_moneda from public.obras where id=1')).rows[0], { tarifa_paralizacion_hora: '185000.00', tarifa_paralizacion_moneda: 'CLP' });
    await assert.rejects(db.exec("update public.obras set tarifa_paralizacion_moneda='USD' where id=1"));
    await assert.rejects(db.exec(`insert into public.obra_paralizaciones ${cols} values ('EMIN',1,'horas','2026-12-17','2026-12-17','12:00','08:00',4,9,'obra',null,null,'Mandante','x',false,0,false,'Registrada')`), /check/);
    await assert.rejects(db.exec(`insert into public.obra_paralizaciones ${cols} values ('EMIN',1,'dias','2026-12-17','2026-12-16',null,null,9,9,'obra',null,null,'Mandante','x',false,0,false,'Registrada')`), /check/);
    await assert.rejects(db.exec(`insert into public.obra_paralizaciones ${cols} values ('EMIN',1,'dias','2026-12-17','2026-12-17',null,null,9,9,'obra',null,null,'Mandante','x',true,0,false,'Registrada')`), /check/);
  } finally { await db.close(); }
});

test('only work administrators approve, reject or change a resolved stoppage', async () => {
  const { db, as } = await setup();
  try {
    const id = await as('obras.avances.crear', async () => (await db.query(hourly())).rows[0].id);
    await assert.rejects(as('obras.avances.crear', () => db.query(hourly({ estado: 'Aprobada' }))), /administra la obra/);
    await assert.rejects(as('obras.avances.editar', () => db.query("update public.obra_paralizaciones set estado='Aprobada' where id=$1", [id])), /administra la obra/);
    await as('obras.avances.editar', () => db.query("update public.obra_paralizaciones set estado='Presentada', horas=5 where id=$1", [id]));
    await as('obras.ficha.editar', () => db.query("update public.obra_paralizaciones set estado='Aprobada', resuelto_por_nombre='Jefa de obra' where id=$1", [id]));
    const approved = (await db.query('select estado, resuelto_por, resuelto_por_nombre, resuelto_el is not null as fechado, monto from public.obra_paralizaciones where id=$1', [id])).rows[0];
    assert.deepEqual(approved, { estado: 'Aprobada', resuelto_por: USER, resuelto_por_nombre: 'Jefa de obra', fechado: true, monto: '925000.00' });
    await assert.rejects(as('obras.avances.editar', () => db.query('update public.obra_paralizaciones set horas=1 where id=$1', [id])), /administra la obra/);
    await assert.rejects(as('obras.avances.editar', () => db.query('delete from public.obra_paralizaciones where id=$1', [id])), /administra la obra/);
    await assert.rejects(as('obras.ficha.editar', () => db.query('update public.obra_paralizaciones set obra_id=2 where id=$1', [id])), /otra obra/);
    await as('obras.gestion.editar', () => db.query("update public.obra_paralizaciones set estado='Presentada' where id=$1", [id]));
    assert.deepEqual((await db.query('select resuelto_por, resuelto_el from public.obra_paralizaciones where id=$1', [id])).rows[0], { resuelto_por: null, resuelto_el: null });
    await as('obras.avances.editar', () => db.query('delete from public.obra_paralizaciones where id=$1', [id]));
    assert.equal((await db.query('select count(*)::int n from public.obra_paralizaciones')).rows[0].n, 0);
  } finally { await db.close(); }
});

test('rows are limited by company, role permission and assigned work', async () => {
  const { db, as } = await setup();
  try {
    await as('obras.ficha.crear', () => db.query(hourly()));
    const count = () => db.query('select count(*)::int n from public.obra_paralizaciones').then(r => r.rows[0].n);
    assert.equal(await as('obras.ficha.ver', count), 1);
    assert.equal(await as('obras.personal.ver', count), 0);
    assert.equal(await as('obras.ficha.ver', count, { empresa: 'OTRA' }), 0);
    assert.equal(await as('obras.ficha.ver', count, { ajenas: '1' }), 0);
    assert.equal(await as('obras.ficha.ver,admin.usuarios.ver', count, { ajenas: '1' }), 1);
    await assert.rejects(as('obras.ficha.ver', () => db.query(hourly())), /row-level security/);
    await assert.rejects(as('obras.ficha.crear', () => db.query(hourly({ empresa: 'OTRA', obra_id: 3 }))), /row-level security/);
    await assert.rejects(as('obras.ficha.crear', () => db.query(hourly({ obra_id: 3 }))), /row-level security/);
    await assert.rejects(as('obras.ficha.crear', () => db.query(hourly()), { ajenas: '1' }), /row-level security/);
    await assert.rejects(as('obras.ficha.crear', () => db.query(hourly({ alcance: 'partida', partida_id: 20 }))), /row-level security/);
    await as('obras.ficha.crear', () => db.query(hourly({ alcance: 'partida', partida_id: 10 })));
    const anon = await db.query("select has_table_privilege('anon','public.obra_paralizaciones','select') as ok");
    assert.equal(anon.rows[0].ok, false);
  } finally { await db.close(); }
});
