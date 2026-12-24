import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
const sql=name=>readFile(new URL(name,import.meta.url),'utf8');
test('equipos se asignan a una cuadrilla de la obra con fecha, motivo e historial',async()=>{
 const db=new PGlite();try{
  await db.exec(await sql('./crew-effective-fixture.sql'));
  await db.exec(`create table public.maquinaria_periodos_costo(id bigint,empresa text,equipo_id integer,obra_id bigint,desde date,hasta date);
   insert into obras(id,empresa,nombre) values(32,'TEST','Lonco'),(33,'TEST','Otra');
   insert into obra_cuadrillas(id,empresa,obra_id,nombre,miembros) values(4,'TEST',32,'IMPACT','[]'),(5,'TEST',32,'VIGAS','[]'),(9,'TEST',33,'AJENA','[]');
   insert into maquinaria_periodos_costo values(1,'TEST',10,32,'2020-01-01',null),(2,'TEST',11,32,'2020-01-01',null),(3,'TEST',12,33,'2020-01-01',null);`);
  await db.exec(await sql('../../supabase/schema/crew-equipment.sql'));
  const call=(equipos,crew,desde,motivo='Equipos de la cuadrilla')=>db.query('select public.asignar_equipos_cuadrilla($1,32,$2::integer[],$3,$4::date,$5) n',['TEST',equipos,crew,desde,motivo]);
  assert.equal((await call([10,11,10],4,'2020-11-01')).rows[0].n,2);
  assert.equal((await call([11],5,'2020-11-10')).rows[0].n,1);
  assert.equal((await call([10],null,'2020-11-20','Equipo retirado de la cuadrilla')).rows[0].n,1);
  const rows=(await db.query('select equipo_id,cuadrilla_id,desde::text,motivo from obra_equipos_cuadrilla order by id')).rows;
  assert.deepEqual(rows.map(r=>[r.equipo_id,r.cuadrilla_id==null?null:Number(r.cuadrilla_id),r.desde]),[[10,4,'2020-11-01'],[11,4,'2020-11-01'],[11,5,'2020-11-10'],[10,null,'2020-11-20']]);
  await assert.rejects(call([12],4,'2020-11-01'),/no han estado asignados/);
  await assert.rejects(call([10],9,'2020-11-01'),/no pertenece a esta obra/);
  await assert.rejects(call([10],4,'2999-01-01'),/hasta hoy/);
  await assert.rejects(call([10],4,'2020-11-01','no'),/motivo/);
  await assert.rejects(call([],4,'2020-11-01'),/entre 1 y 200/);
  await db.exec(`set test.deny='yes'`);
  await assert.rejects(call([10],4,'2020-11-01'),/No tienes permiso/);
  assert.equal(Number((await db.query('select count(*) n from obra_equipos_cuadrilla')).rows[0].n),4);
 }finally{await db.close();}
});
