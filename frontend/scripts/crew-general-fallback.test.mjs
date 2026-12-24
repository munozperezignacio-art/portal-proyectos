import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
const sql=name=>readFile(new URL(name,import.meta.url),'utf8');
test('quien no integra la cuadrilla del día se reparte entre las partidas con avance',async()=>{
 const db=new PGlite();try{
  await db.exec(await sql('./crew-effective-fixture.sql'));
  await db.exec(`insert into obras(id,empresa,nombre,centro_gestion_id) values(32,'TEST','Lonco',1);
   insert into obra_cuadrillas(id,empresa,obra_id,nombre,miembros) values(4,'TEST',32,'IMPACT','["Gerardo"]'),(5,'TEST',32,'VIGAS','["Franco"]');
   insert into maestro_personal(id,empresa,nombre) values(1,'TEST','Gerardo'),(2,'TEST','Franco'),(3,'TEST','Boris'),(4,'TEST','Leonel');
   insert into partidas_obra(id,empresa,obra_id,partida,unidad,cantidad_presupuestada,costo_por_dia) values(160,'TEST',32,'Pilas','UND',100,1000),(161,'TEST',32,'Vigas','UND',100,3000);
   insert into avances_produccion_partidas(id,empresa,obra_id,partida_id,partida,cantidad,created_at,cuadrilla_id,cuadrilla_miembros) values
    (123,'TEST',32,160,'Pilas',5,'2020-11-13 12:00:00+00',4,'["Gerardo"]'),(124,'TEST',32,161,'Vigas',2,'2020-11-13 12:00:00+00',5,'["Franco"]');
   insert into rrhh_imputaciones_diarias(id,empresa,trabajador_id,fecha,centro_aprobado_id,estado,costo_total) select id,'TEST',id,'2020-11-13',1,'Aprobada',10000 from maestro_personal;
   insert into rrhh_imputaciones_diarias(id,empresa,trabajador_id,fecha,centro_aprobado_id,estado,costo_total) values(90,'TEST',3,'2020-11-14',1,'Aprobada',10000);`);
  await db.exec(await sql('../../supabase/schema/crew-effective-members.sql'));
  const before=(await db.query(`select trabajador,estado_imputacion_partidas e from rrhh_costos_personal_automaticos where fecha='2020-11-13' order by trabajador`)).rows;
  assert.deepEqual(before.map(r=>r.e),['No incluido en la cuadrilla del reporte','Distribuida','Distribuida','No incluido en la cuadrilla del reporte']);
  await db.exec(await sql('../../supabase/schema/crew-general-fallback.sql'));
  await db.exec(await sql('./crew-effective-manual-view.sql'));
  const rows=(await db.query(`select trabajador,fecha::text,monto_real,estado_imputacion_partidas e,obra_liquidaciones_partidas p from rrhh_costos_personal_automaticos order by fecha,trabajador`)).rows;
  const day=rows.filter(r=>r.fecha==='2020-11-13'),parts=name=>day.find(r=>r.trabajador===name).p.map(p=>[p.partida,Number(p.monto_imputado),p.criterio]);
  assert.deepEqual(day.map(r=>r.e),['Distribuida','Distribuida','Distribuida','Distribuida']);
  assert.deepEqual(parts('Gerardo'),[['Pilas',10000,'Integrante de cuadrilla reportada']]);
  assert.deepEqual(parts('Franco'),[['Vigas',10000,'Integrante de cuadrilla reportada']]);
  for(const name of ['Boris','Leonel'])assert.deepEqual(parts(name),[['Pilas',2500,'Dotación de obra: no integra la cuadrilla del reporte'],['Vigas',7500,'Dotación de obra: no integra la cuadrilla del reporte']]);
  assert.equal(rows.find(r=>r.fecha==='2020-11-14').e,'Pendiente de aprobación: sin reporte de avance');
  assert.equal(rows.reduce((s,r)=>s+Number(r.monto_real),0),50000);
  await db.exec(`insert into rrhh_partidas_decisiones(empresa,obra_id,trabajador_id,fecha,version,distribucion) values('TEST',32,3,'2020-11-13',1,'[{"partida_id":160,"partida":"Pilas","porcentaje":100}]');`);
  const manual=(await db.query(`select * from rrhh_costos_personal_vigentes where trabajador_id=3 and fecha='2020-11-13'`)).rows[0];
  assert.equal(manual.estado_imputacion_partidas,'Aprobada manualmente');assert.equal(manual.obra_liquidaciones_partidas.length,1);
 }finally{await db.close();}
});
