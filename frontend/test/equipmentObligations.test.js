import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {renderEquipmentPendingEmail} from '../../supabase/functions/_shared/equipmentPendingEmail.mjs';
import {withParentMeters} from '../src/utils/equipmentParentMeter.js';
import {checklistCandidates} from '../../supabase/functions/_shared/equipmentQr.mjs';

test('SQL: obligaciones explícitas, fechas, asignaciones, supervisor, seguridad y envío único',async t=>{
 const db=new PGlite();
 try{
  await db.exec(`create schema private;create schema auth;
   create role anon;create role authenticated;create role service_role;
   create function auth.uid() returns uuid language sql as $$select null::uuid$$;
   create function private.obraxis_permission(text,text) returns boolean language sql as $$select true$$;
   create function private.obraxis_actor_can_access_company(text) returns boolean language sql as $$select true$$;
   create table auth.users(id uuid primary key,deleted_at timestamptz,banned_until timestamptz);
   create table public.roles(id int,empresa text,nombre text,archivado boolean default false);
   create table public.usuarios(id int primary key,empresa text,usuario text,nombre text,correo text,rol text,auth_user_id uuid);
   create table public.obras(id int primary key,empresa text,nombre text,fecha_termino_real date);
   create table public.prevencion_formularios(id int primary key,empresa text,campos jsonb);
   create table public.inventario_maquinaria(id int primary key,empresa text,patente text,tipo text,fecha_asig date,created_at timestamptz,obra_nombre text,horometro_inicial numeric);
   create table public.maquinaria_periodos_costo(empresa text,equipo_id int,obra_id int,desde date,hasta date);
   create table public.maquinaria_uso_diario(empresa text,equipo_id text,obra_nombre text,fecha date,horas_trabajadas numeric);
   create table public.prevencion_respuestas(formulario_id int,obra_id int,proyecto_nombre text,respuestas jsonb,created_at timestamptz);
   create function private.actualizar_ficha_obra(text,integer,text,jsonb) returns jsonb language plpgsql as $$begin
    -- 'oficina_tecnica','prevencionista','estado' / prevencionista=nueva.prevencionista,estado=
    return $4;end$$;
   insert into auth.users(id) values ('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002'),('00000000-0000-0000-0000-000000000003');
   insert into usuarios values (1,'A','maquinaria','Maquinaria','maq@example.test','Maquinarias','00000000-0000-0000-0000-000000000001'),(2,'A','supervisor','Supervisor','sup@example.test','Supervisor','00000000-0000-0000-0000-000000000002'),(3,'B','otro','Otro','other@example.test','Maquinarias','00000000-0000-0000-0000-000000000003');
   insert into roles values (1,'A','Maquinarias',false),(2,'A','Supervisor',false),(3,'B','Maquinarias',false);
   insert into obras values (1,'A','Asturias',null),(2,'A','Mercado',null),(3,'B','Ajena',null);
   insert into prevencion_formularios values(1,'A','{"items":[{"id":"machine","source":"machinery"}]}'),(2,'B','[]');
   insert into inventario_maquinaria values(1,'A','EXC-01','Excavadora','2026-11-27',now(),'Asturias',100),(2,'A','SIN-02','Excavadora','2026-11-27',now(),'Asturias',0),(3,'A','ACC-01','Accesorio','2026-11-27',now(),'Mercado',0),(4,'B','OTRO','Excavadora','2026-11-27',now(),'Ajena',0);`);
  await db.exec("alter table usuarios add column obras text,add column rol_base text;alter table roles add column rol_base text;alter table obras add column estado text default 'Activa';update usuarios set obras='Asturias' where id=2");
  await db.exec(await readFile(new URL('../../supabase/migrations/20261201014345_equipment_obligations_supervisor.sql',import.meta.url),'utf8'));
  await db.exec("alter table prevencion_formularios add column titulo text;update prevencion_formularios set titulo='Lista de verificación excavadora' where id=1");
  await db.exec(await readFile(new URL('../../supabase/migrations/20261201025330_equipment_checklist_existing_binding.sql',import.meta.url),'utf8'));
  await t.test('resolución idéntica al QR: vínculo exclusivo, compartido, empresa y sin configuración',async()=>{
   await db.exec('begin');
   const fixtures=[
    {id:10,empresa:'A',titulo:'Lista de verificación excavadora',campos:{}},
    {id:11,empresa:'A',titulo:'Excavadora LODRILL',campos:{}},
    {id:12,empresa:'A',titulo:'Excavadora IMPACT',campos:{}},
    {id:13,empresa:'A',titulo:'Compresor de aire',campos:{}},
    {id:14,empresa:'B',titulo:'Lista de verificación excavadora',campos:{}},
    {id:15,empresa:'A',titulo:'Exclusivo',campos:{control_documental:{equipo_checklist_id:1}}},
    {id:16,empresa:'A',titulo:'Otro exclusivo',campos:{control_documental:{equipo_checklist_id:1}}},
    {id:17,empresa:'A',titulo:'Ajeno',campos:{control_documental:{equipo_checklist_id:4}}}
   ];
   for(const f of fixtures)await db.query('insert into prevencion_formularios(id,empresa,titulo,campos) values($1,$2,$3,$4)',[f.id,f.empresa,f.titulo,JSON.stringify(f.campos)]);
   const forms=(await db.query('select * from prevencion_formularios')).rows;
   for(const id of [1,2,3])for(const tipo of ['Excavadora','Excavadora IMPACT','Excavadora Mast','LoDrill','Compresor','Balde excavadora','Sin configurar']){
    const actual=(await db.query('select private.equipment_checklist_candidates($1,$2,$3) id',['A',id,tipo])).rows.map(r=>r.id).sort((a,b)=>a-b);
    assert.deepEqual(actual,checklistCandidates({id,empresa:'A',tipo},forms).sort((a,b)=>a-b));
   }
   await db.exec("update inventario_maquinaria set checklist_obligatorio=true,obligaciones_desde='2026-11-30',checklist_formulario_id=null where id=1");
   assert.equal((await db.query("select count(*)::int count from private.equipment_pending_rows('2026-11-30') where equipo_id=1")).rows[0].count,1);
   await db.exec(`insert into prevencion_respuestas values(1,1,'Asturias','{"_qr_identidad":{"equipo_id":1,"fecha":"2026-11-30"}}',now())`);
   assert.equal((await db.query("select count(*)::int count from private.equipment_pending_rows('2026-11-30') where equipo_id=1")).rows[0].count,1);
   await db.exec(`insert into prevencion_respuestas values(15,1,'Asturias','{"_qr_identidad":{"equipo_id":1,"fecha":"2026-11-30"}}',now())`);
   assert.equal((await db.query("select count(*)::int count from private.equipment_pending_rows('2026-11-30') where equipo_id=1")).rows[0].count,0);
   await db.exec('rollback');
  });
  await t.test('ningún equipo es obligatorio por defecto',async()=>assert.equal((await db.query("select * from private.equipment_pending_rows('2026-11-30')")).rows.length,0));
  await t.test('sin obra o en bodega no genera pendientes nuevos; conserva solo días históricos en obra',async()=>{
   await db.exec(`insert into inventario_maquinaria(id,empresa,patente,tipo,fecha_asig,created_at,obra_nombre,reporte_obligatorio,checklist_obligatorio,obligaciones_desde,checklist_formulario_id) values
    (5,'A','SIN-OBRA','Equipo','2026-11-28',now(),null,true,true,'2026-11-28',1),
    (6,'A','BODEGA','Equipo','2026-11-28',now(),'Bodega',true,true,'2026-11-28',1);`);
   assert.equal((await db.query("select * from private.equipment_pending_rows('2026-11-30') where equipo_id in (5,6)")).rows.length,0);
   await db.exec("insert into maquinaria_periodos_costo values('A',5,1,'2026-11-28','2026-11-29')");
   const rows=(await db.query("select fecha::text fecha from private.equipment_pending_rows('2026-11-30') where equipo_id in (5,6)")).rows;
   assert.equal(rows.length,2);assert.ok(rows.every(r=>r.fecha==='2026-11-28'));
   await db.exec('delete from maquinaria_periodos_costo where equipo_id=5;delete from inventario_maquinaria where id in (5,6)');
  });
  await db.exec(`
   update inventario_maquinaria set reporte_obligatorio=true,checklist_obligatorio=true,obligaciones_desde='2026-11-28',checklist_formulario_id=1 where id=1;
   update inventario_maquinaria set checklist_obligatorio=true,obligaciones_desde='2026-11-30',checklist_formulario_id=1 where id=3;
   insert into maquinaria_periodos_costo values('A',1,1,'2026-11-27','2026-11-29'),('A',1,2,'2026-11-29',null);`);
  await t.test('hoy no exige reporte; sí checklist y atrasos; solo días asignados',async()=>{
   const rows=(await db.query("select p.*,p.fecha::text fecha from private.equipment_pending_rows('2026-11-30') p order by equipo_id,p.fecha,clase")).rows;
   assert.equal(rows.length,6);assert.equal(rows.filter(r=>r.clase==='Reporte').length,2);
   assert.ok(!rows.some(r=>r.fecha==='2026-11-30'&&r.clase==='Reporte'));
   assert.equal(rows.find(r=>r.fecha==='2026-11-28').obra_nombre,'Asturias');
   assert.ok(rows.filter(r=>r.equipo_id===1&&r.fecha>='2026-11-29').every(r=>r.obra_nombre==='Mercado'));
   assert.ok(!rows.some(r=>r.equipo_id===2));
  });
  await t.test('cero horas cumple; equipo u obra ajenos no cumplen; checklist nativo sí',async()=>{
   await db.exec(`insert into maquinaria_uso_diario values('A','1','Asturias','2026-11-28',0),('B','1','Mercado','2026-11-29',8);
    insert into prevencion_respuestas values(1,2,'Mercado','{"_qr_identidad":{"equipo_id":1,"fecha":"2026-11-28"}}',now()),(1,2,'Mercado','{"machine":{"_id":1},"qr_fecha":"2026-11-29"}',now());`);
   const rows=(await db.query("select p.*,p.fecha::text fecha from private.equipment_pending_rows('2026-11-30') p")).rows;
   assert.equal(rows.length,4);assert.ok(rows.some(r=>r.fecha==='2026-11-28'&&r.clase==='Checklist'));assert.ok(rows.some(r=>r.fecha==='2026-11-29'&&r.clase==='Reporte'));
  });
  await t.test('rechaza cruces de empresa, ciclo y asociación encadenada',async()=>{
   await assert.rejects(db.exec('update inventario_maquinaria set checklist_formulario_id=2 where id=1'),/Checklist ajeno/);
   await assert.rejects(db.exec('update inventario_maquinaria set equipo_principal_id=4 where id=1'),/equipo principal/);
   await db.exec('update inventario_maquinaria set equipo_principal_id=1 where id=3');
   await assert.rejects(db.exec('update inventario_maquinaria set equipo_principal_id=3 where id=1'),/equipo principal/);
   await assert.rejects(db.exec('update inventario_maquinaria set equipo_principal_id=2 where id=1'),/principal de otros/);
  });
  await t.test('11 Chile, resumen completo de Maquinarias y solo obra del supervisor',async()=>{
   assert.deepEqual((await db.query("select private.collect_equipment_pending_mail('2026-11-30T13:59:00Z') jobs")).rows[0].jobs,[]);
   const jobs=(await db.query("select private.collect_equipment_pending_mail('2026-11-30T14:00:00Z') jobs")).rows[0].jobs;
   assert.equal(jobs.length,2);assert.equal(jobs.find(j=>j.recipient==='maq@example.test').payload.items.length,4);
   assert.deepEqual(jobs.find(j=>j.recipient==='sup@example.test').payload.items.map(i=>i.obra),['Asturias']);
   assert.deepEqual((await db.query("select private.collect_equipment_pending_mail('2026-11-30T14:15:00Z') jobs")).rows[0].jobs,[]);
   assert.deepEqual((await db.query("select private.collect_equipment_pending_mail('2026-12-01T15:00:00Z') jobs")).rows[0].jobs,[]);
   const acl=(await db.query("select has_function_privilege('authenticated','public.collect_equipment_pending_mail()','EXECUTE') allowed")).rows[0];assert.equal(acl.allowed,false);
  });
  await t.test('dos obras, dos supervisores, alcance actual y obras inactivas excluidas',async()=>{
   await db.exec(`begin;delete from private.equipment_pending_mail;
    update usuarios set obras=' Asturias , MERCADO ' where id=2;
    insert into auth.users(id) values('00000000-0000-0000-0000-000000000004'),('00000000-0000-0000-0000-000000000005');
    insert into roles(id,empresa,nombre,rol_base) values(4,'A','Supervisor terreno','Supervisor');
    insert into usuarios(id,empresa,usuario,nombre,correo,rol,auth_user_id,obras) values
    (4,'A','sup2','Supervisor 2','sup2@example.test','Supervisor terreno','00000000-0000-0000-0000-000000000004','Asturias'),
    (5,'A','sin','Sin obras','sin@example.test','Supervisor','00000000-0000-0000-0000-000000000005','');`);
   const collect=async()=>(await db.query("select private.collect_equipment_pending_mail('2026-11-30T14:00:00Z') jobs")).rows[0].jobs;
   let jobs=await collect();assert.equal(jobs.length,3);
   assert.deepEqual([...new Set(jobs.find(j=>j.recipient==='sup@example.test').payload.items.map(i=>i.obra))].sort(),['Asturias','Mercado']);
   assert.deepEqual(jobs.find(j=>j.recipient==='sup2@example.test').payload.items.map(i=>i.obra),['Asturias']);
   for(const state of ['Terminada','Archivada','En pausa','En cierre']){
    await db.query("update obras set estado=$1 where id=1",[state]);await db.exec('delete from private.equipment_pending_mail');
    jobs=await collect();assert.equal(jobs.length,2);assert.ok(jobs.every(j=>j.payload.items.every(i=>i.obra==='Mercado')));
   }
   await db.exec("update obras set estado='Activa',fecha_termino_real='2026-11-29' where id=1;delete from private.equipment_pending_mail");
   assert.ok((await collect()).every(j=>j.payload.items.every(i=>i.obra==='Mercado')));
   await db.exec("update usuarios set obras='' where id=2;delete from private.equipment_pending_mail");
   jobs=await collect();assert.equal(jobs.length,1);assert.equal(jobs[0].recipient,'maq@example.test');
   await db.exec('rollback');
  });
  await t.test('sin obligaciones no hay correo; cambio de horario invierno sigue 11 Chile',async()=>{
   await db.exec('update inventario_maquinaria set reporte_obligatorio=false,checklist_obligatorio=false');
   assert.deepEqual((await db.query("select private.collect_equipment_pending_mail('2027-06-02T15:00:00Z') jobs")).rows[0].jobs,[]);
   await db.exec("update inventario_maquinaria set checklist_obligatorio=true,obligaciones_desde='2027-06-02' where id=3");
   assert.deepEqual((await db.query("select private.collect_equipment_pending_mail('2027-06-02T14:00:00Z') jobs")).rows[0].jobs,[]);
   assert.equal((await db.query("select private.collect_equipment_pending_mail('2027-06-02T15:00:00Z') jobs")).rows[0].jobs.length,1);
  });
 }finally{await db.close();}
});

test('correo conserva plantilla, escapa datos y no genera correo vacío',()=>{
 assert.equal(renderEquipmentPendingEmail({items:[]}),null);
 const result=renderEquipmentPendingEmail({company:'EMINSG',name:'<script>x</script>',day:'2026-11-30',scope:'supervisor',items:[{obra_id:1,obra:'Asturias',equipo_id:1,codigo:'EXC-01',equipo:'Excavadora',clase:'Reporte',fecha:'2026-11-29'}]});
 assert.ok(result.html.includes('Reportes y checklists pendientes'));assert.ok(result.html.includes('11:00'));assert.ok(!result.html.includes('<script>'));assert.ok(!result.html.includes('cargas pendientes'));assert.ok(result.html.includes('solo')||result.html.includes('Solo'));
});
test('horómetro heredado sin mutar datos, reportes ni costos',()=>{
 const list=[{id:1,empresa:'A',patente:'EXC-01',horometro_inicial:1500},{id:2,empresa:'A',equipo_principal_id:1,horometro_inicial:7,costo_interno:100}];
 const next=withParentMeters(list);assert.equal(next[1].horometro_inicial,1500);assert.equal(next[1].horometro_propio,7);assert.equal(list[1].horometro_inicial,7);assert.equal(next[1].costo_interno,100);
});
