import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createAssignmentDb,rpc,uid} from './fixtures/enexAssignmentDb.mjs';

export async function historyDb(){
 const db=await createAssignmentDb();
 await db.exec(`alter table enex_movements add column liters_milli bigint default 20500;
 alter table obras add column nombre text;
 alter table enex_assignment_audit add column actor uuid default auth.uid();
 alter table enex_assignment_audit add column happened_at timestamptz default now();`);
 await db.exec(await readFile(new URL('../../supabase/migrations/20261210173704_enex_personal_assignment_history.sql',import.meta.url),'utf8'));
 return db;
}
export async function history(db,owner,company='EMINSG',from=null,through=null,page=0){
 return db.transaction(async tx=>{
  await tx.query("select set_config('test.uid',$1,true)",[owner?uid(owner):'']);
  await tx.exec('set local role authenticated');
  return (await tx.query('select enex_my_history($1,$2,$3,$4) v',[company,from,through,page])).rows[0].v;
 });
}

test('Two responsible users see only their own completed assignments, not pending or other company',async()=>{
 const db=await historyDb();try{
  assert.equal((await history(db,1)).total,0);
  await rpc(db,1,'enex_charge_center',{p_company:'EMINSG',p_id:uid(101),p_center:1});
  await rpc(db,2,'enex_charge_center',{p_company:'EMINSG',p_id:uid(102),p_center:1});
  for(const owner of [1,2]){
   const h=await history(db,owner);assert.equal(h.total,1);assert.equal(h.rows[0].document,`TEST-DOC-${owner}`);
   assert.equal(h.rows[0].center_name,'Obra de prueba');assert.equal(h.rows[0].liters_milli,20500);assert.equal(h.rows[0].is_current,true);
   assert.equal((await rpc(db,owner,'enex_my_pending',{p_company:'EMINSG'})).rows.length,0);
  }
  assert.equal((await history(db,3)).total,0);
  await assert.rejects(history(db,1,'OTHER'),/No autorizado/);await assert.rejects(history(db,null),/No autorizado/);
  await assert.rejects(db.exec('set role anon; select enex_my_history(\'EMINSG\');'),/permission denied/);
 }finally{await db.close();}
});

test('Historical snapshot survives reassignment, shows only own destination, no mutation',async()=>{
 const db=await historyDb();try{
  await rpc(db,1,'enex_charge_center',{p_company:'EMINSG',p_id:uid(101),p_center:1});
  await db.exec(`update enex_owners set owner_id='${uid(2)}' where vehicle='TEST-01';
   insert into facturacion_centros_gestion values(4,'EMINSG','Otro destino','004',true);`);
  await db.transaction(async tx=>{
   await tx.query("select set_config('test.uid',$1,true)",[uid(2)]);
   await tx.query('update enex_assignments set centro_gestion_id=4 where movement_id=$1',[uid(101)]);
  });
  await db.exec('update facturacion_centros_gestion set activo=false where id=1');
  const before=(await db.query('select to_jsonb(a) v from enex_assignments a')).rows;
  const h=await history(db,1);assert.equal(h.total,1);assert.equal(h.rows[0].center_name,'Obra de prueba');assert.equal(h.rows[0].is_current,false);
  assert.equal((await history(db,2)).rows[0].center_name,'Otro destino');
  assert.deepEqual((await db.query('select to_jsonb(a) v from enex_assignments a')).rows,before);
 }finally{await db.close();}
});

test('Date filtering is inclusive and pagination is bounded and deterministic',async()=>{
 const db=await historyDb();try{
  await db.exec(`insert into enex_movements(id,empresa,portal,vehicle,document,occurred_local,amount_signed)
   select ('10000000-0000-0000-0000-'||lpad(n::text,12,'0'))::uuid,'EMINSG','transporte','TEST-01','PAGE-'||n,'2026-11-24 23:59:59'::timestamp,-1000 from generate_series(1,51)n;
   select set_config('test.uid','${uid(1)}',false);
   insert into enex_assignments(empresa,movement_id,centro_gestion_id) select empresa,id,1 from enex_movements where document like 'PAGE-%';`);
  const first=await history(db,1,'EMINSG','2026-11-24','2026-11-24'),last=await history(db,1,'EMINSG',null,null,1);
  assert.equal(first.total,51);assert.equal(first.rows.length,50);assert.equal(first.has_more,true);
  assert.equal(last.rows.length,1);assert.equal(last.has_more,false);
  assert.equal(new Set([...first.rows,...last.rows].map(r=>r.id)).size,51);
  assert.equal((await history(db,1,'EMINSG','2026-11-25')).total,0);
  await assert.rejects(history(db,1,'EMINSG','2026-11-25','2026-11-24'),/Revise/);
  await assert.rejects(history(db,1,'EMINSG',null,null,-1),/Revise/);
 }finally{await db.close();}
});
