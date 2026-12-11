import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import X from 'xlsx-js-style';
import {createAssignmentDb,uid} from './fixtures/enexAssignmentDb.mjs';
import {readAssignmentsExport,buildAssignmentsWorkbook} from '../src/utils/enexAssignmentsExport.js';

export async function exportDb(){
 const db=await createAssignmentDb();
 await db.exec(`
 alter table usuarios add nombre text,add usuario text;
 update usuarios set nombre=case id when 1 then 'Responsable Uno' when 2 then 'Quien Asignó' end,usuario='login-'||id;
 alter table enex_movements add liters_milli bigint default 20500;
 update enex_movements set document=case portal when 'transporte' then '000101' else '000102' end;
 alter table obras add nombre text;
 insert into obras values(1,'EMINSG',3,'Obra de prueba');
 create function private.enex_allowed(company text,action text) returns boolean language sql stable as $$select company='EMINSG' and action='ver' and auth.uid()='${uid(1)}'::uuid$$;
 alter table enex_assignments disable trigger all;
 insert into enex_assignments(movement_id,empresa,obra_id,centro_gestion_id,note,actor,updated_at) values('${uid(101)}','EMINSG',null,1,'=HYPERLINK("test")','${uid(2)}','2026-11-25 15:30Z');
 alter table enex_assignments enable trigger all;
 insert into enex_movements(id,empresa,portal,vehicle,document,occurred_local,amount_signed) values('${uid(103)}','OTHER','empresa','TEST-01','OTHER','2026-11-24',-500);
 `);
 await db.exec(await readFile(new URL('../../supabase/migrations/20261211134546_enex_assignments_export.sql',import.meta.url),'utf8'));
 return db;
}
export async function snapshot(db,actor=1,company='EMINSG',ids=[uid(101),uid(102)]){
 return db.transaction(async tx=>{
  await tx.query("select set_config('test.uid',$1,true)",[actor?uid(actor):'']);
  await tx.exec('set local role authenticated');
  return (await tx.query('select public.enex_assignments_export($1,$2::uuid[]) result',[company,ids])).rows[0].result;
 });
}
test('read-only export: company, permission, owner vs actor, portal, inactive center and work fallback',async()=>{
 const db=await exportDb();try{
  const before=await db.query('select * from enex_assignments');
  let result=await snapshot(db),assigned=result.rows.find(r=>r.assigned);
  assert.equal(result.rows.length,2);assert.equal(assigned.owner_name,'Responsable Uno');assert.equal(assigned.assigned_by_name,'Quien Asignó');
  assert.equal(assigned.assigned_at,'2026-11-25 12:30:00');assert.equal(assigned.center_code,'001');
  assert.equal(result.rows.find(r=>!r.assigned).owner_name,'Quien Asignó');
  for(const args of [[2],[null],[1,'OTHER'],[1,'EMINSG',[uid(103)]],[1,'EMINSG',[uid(101),uid(999)]]])await assert.rejects(()=>snapshot(db,...args),/permiso|pertenecen/);
  for(const ids of [null,[],[uid(101),uid(101)],[null],Array(10001).fill(uid(101))])await assert.rejects(()=>snapshot(db,1,'EMINSG',ids),/Seleccione/);
  await assert.rejects(()=>db.transaction(async tx=>{await tx.exec('set local role anon');await tx.query('select public.enex_assignments_export($1,$2::uuid[])',['EMINSG',[uid(101)]]);}),/permission denied/);
  assert.deepEqual((await db.query('select * from enex_assignments')).rows,before.rows);
  await db.exec(`alter table enex_assignments disable trigger all;update enex_assignments set obra_id=1,centro_gestion_id=null;alter table enex_assignments enable trigger all;update enex_movements set vehicle='TEST-01' where id='${uid(102)}';`);
  result=await snapshot(db);assigned=result.rows.find(r=>r.assigned);
  assert.equal(assigned.work_name,'Obra de prueba');assert.equal(assigned.center_code,'003');assert.equal(assigned.center_name,'Inactivo');
  assert.equal(result.rows.find(r=>!r.assigned).owner_id,null,'same plate in another portal does not inherit owner');
 }finally{await db.close();}
});
test('Excel round-trip preserves totals, decimals, signs, identifiers and literal user text',async()=>{
 const db=await exportDb();try{
  const result=await snapshot(db);
  result.rows[0].document='000123';result.rows[0].liters_milli=1234;result.rows[0].amount_signed=123;
  const workbook=buildAssignmentsWorkbook(X,{company:'EMINSG',...result,filterLabels:[['Estado','Todos']]});
  const round=X.read(X.write(workbook,{type:'buffer',bookType:'xlsx'}),{type:'buffer',cellStyles:true});
  assert.deepEqual(round.SheetNames,['Resumen','Movimientos']);
  const d=round.Sheets.Movimientos,s=round.Sheets.Resumen;
  assert.equal(d.E2.v,'000123');assert.equal(d.E2.t,'s');assert.equal(d.F2.v,1.234);assert.equal(d.G2.v,123);
  assert.equal(d.B2.t,'n');assert.equal(d.P3.t,'s');assert.equal(d.P3.f,undefined);assert.match(d.P3.v,/HYPERLINK/);
  assert.equal(s.B9.v,1);assert.equal(s.B10.v,1);assert.equal(s.B11.v,2);assert.equal(s.C11.v,21.734);assert.equal(s.D11.v,-9877);
  assert.equal(d['!autofilter'].ref,'A1:Q3');
 }finally{await db.close();}
});
test('client validates completeness and rechecks current assignment filters',async()=>{
 const db=await exportDb();try{
  const result=await snapshot(db),ids=[uid(101),uid(102)],client={rpc:async()=>({data:result})};
  assert.equal((await readAssignmentsExport(client,'EMINSG',ids,{status:'assigned'})).rows.length,1);
  assert.equal((await readAssignmentsExport(client,'EMINSG',ids,{status:'pending'})).rows.length,1);
  assert.equal((await readAssignmentsExport(client,'EMINSG',ids,{from:'2026-11-25'})).rows.length,0);
  await assert.rejects(()=>readAssignmentsExport(client,'OTHER',ids),/verificar/);
  await assert.rejects(()=>readAssignmentsExport({rpc:async()=>({data:{rows:[result.rows[0]]}})},'EMINSG',ids),/incompleta/);
  await assert.rejects(()=>readAssignmentsExport({rpc:async()=>({error:{message:'Sin permiso'}})},'EMINSG',ids),/Sin permiso/);
 }finally{await db.close();}
});
