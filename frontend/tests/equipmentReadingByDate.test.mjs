import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {neighbourReadings,validateCorrection,canCorrectMachineryReport} from '../src/utils/machineryReportCorrection.js';

const migration=readFileSync(new URL('../../supabase/migrations/20261230150000_maquinaria_lectura_por_fecha_y_correccion.sql',import.meta.url),'utf8');
async function database(){
 const db=new PGlite();
 await db.exec(`create schema private;create schema auth;create role anon;create role authenticated;create role service_role;
 create function auth.uid() returns uuid language sql as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
 create function private.obraxis_actor_can_access_company(text) returns boolean language sql as $$select $1='TEST'$$;
 create function private.maquinaria_monto_uf(config jsonb,fecha date,horas numeric) returns numeric language sql as $$select round((config->>'valor')::numeric*horas*1000)$$;
 create table inventario_maquinaria(id int primary key,empresa text,horometro_inicial numeric,tipo text,patente text);
 create table maquinaria_uso_diario(id serial primary key,equipo_id text,equipo_patente text,empresa text,obra_nombre text,fecha date,horometro_inicial numeric,horometro_final numeric,horas_trabajadas numeric,
  created_at timestamptz default clock_timestamp(),reporte_datos jsonb,tarifa_uf jsonb,tarifa_diaria_aplicada numeric,cargo_decidido_at timestamptz);
 create table maquinaria_decisiones_costo(empresa text,equipo_id int,fecha date,tipo text);
 create table usuarios(id serial,auth_user_id uuid,empresa text,usuario text,nombre text,rol text,rol_base text,permisos jsonb);
 create table roles(empresa text,nombre text,permisos jsonb,archivado boolean);
 create table auditoria_plataforma(id serial,empresa text,obra_nombre text,modulo text,categoria text,accion text,descripcion text,entidad_tipo text,entidad_id text,actor_auth_user_id uuid,actor_usuario text,actor_nombre text,actor_rol text,actor_empresa text,origen text,resultado text,nivel text,metadatos jsonb);
 insert into inventario_maquinaria values(1,'TEST',640,'Perforadora','CZM-01');
 insert into usuarios(auth_user_id,empresa,usuario,nombre,rol) values
  ('00000000-0000-0000-0000-000000000001','TEST','admin','Admin Prueba','Administrador de empresa'),
  ('00000000-0000-0000-0000-000000000002','TEST','jefe','Jefe Prueba','Jefe de obra');
 -- Reduced copy of the production function: same variable names and the exact reading check the migration replaces.
 create function private.maquinaria_registrar_reporte(p_equipo_id integer,p_datos jsonb,p_solicitud uuid) returns jsonb language plpgsql security definer set search_path to '' as $f$
 declare eq public.inventario_maquinaria%rowtype; initial numeric; final numeric; d date; rid bigint; report_work text;
 begin
  select * into eq from public.inventario_maquinaria where id=p_equipo_id for update;
  initial:=(p_datos->>'horometro_inicial')::numeric; final:=(p_datos->>'horometro_final')::numeric; d:=(p_datos->>'fecha')::date;
  if initial is null or final is null or final<initial then raise exception 'Lecturas inválidas'; end if;
  if abs(initial-coalesce(eq.horometro_inicial,0))>.01 then raise exception 'La lectura cambió. Actualiza el formulario antes de enviar'; end if;
  insert into public.maquinaria_uso_diario(equipo_id,equipo_patente,empresa,fecha,horometro_inicial,horometro_final,horas_trabajadas,reporte_datos)
   values(eq.id::text,eq.patente,eq.empresa,d,initial,final,final-initial,'{"unidad":"h"}') returning id into rid;
  update public.inventario_maquinaria set horometro_inicial=greatest(coalesce(horometro_inicial,0),final) where id=eq.id;
  return jsonb_build_object('ok',true,'id',rid);
 end;$f$;`);
 await db.exec(migration);
 return db;
}
const report=(db,fecha,inicial,final)=>db.query(`select private.maquinaria_registrar_reporte(1,'${JSON.stringify({fecha,horometro_inicial:inicial,horometro_final:final})}','00000000-0000-0000-0000-00000000000a') r`).then(r=>r.rows[0].r);
const reading=(db,fecha)=>db.query(`select public.equipo_lectura_fecha(1,'${fecha}') r`).then(r=>r.rows[0].r);

test('a day registered before an existing later report keeps the readings continuous',async()=>{
 const db=await database();try{
  await report(db,'2026-12-21',640,650);
  // After midnight the operator dates the shift as the 23rd, then fills in the 22nd.
  await report(db,'2026-12-23',650,653);
  assert.deepEqual(await reading(db,'2026-12-22'),{inicial:650,maxima:650,fecha_siguiente:'2026-12-23'});
  await assert.rejects(report(db,'2026-12-22',653,653),/Ya existe un reporte posterior \(23\/12\/2026\).*inicial es 650.*no puede superar 650/);
  await assert.rejects(report(db,'2026-12-22',650,652),/Ya existe un reporte posterior/);
  await report(db,'2026-12-22',650,650);
  const rows=(await db.query('select fecha::text,horometro_inicial::float i,horometro_final::float f from maquinaria_uso_diario order by fecha')).rows;
  for(let n=1;n<rows.length;n++)assert.equal(rows[n].i,rows[n-1].f,`continuidad al ${rows[n].fecha}`);
  // A new day after the last report still starts at the equipment's current reading.
  assert.deepEqual(await reading(db,'2026-12-24'),{inicial:653,maxima:null,fecha_siguiente:null});
  await assert.rejects(report(db,'2026-12-24',650,660),/La lectura cambió/);
  await report(db,'2026-12-24',653,668);
  assert.equal((await db.query('select horometro_inicial::float v from inventario_maquinaria')).rows[0].v,668);
 }finally{await db.close();}
});

test('manual correction: permission, validation, audit trail, warnings and equipment reading',async()=>{
 const db=await database();try{
  await db.exec(`insert into maquinaria_uso_diario(equipo_id,equipo_patente,empresa,fecha,horometro_inicial,horometro_final,horas_trabajadas,reporte_datos,created_at) values
   ('1','CZM-01','TEST','2026-12-21',640,650,10,'{"unidad":"h"}','2026-12-22 02:53+00'),
   ('1','CZM-01','TEST','2026-12-23',650,653,3,'{"unidad":"h"}','2026-12-23 03:41+00'),
   ('1','CZM-01','TEST','2026-12-22',653,653,0,'{"unidad":"h"}','2026-12-23 10:49+00');
   update inventario_maquinaria set horometro_inicial=653;`);
  const fix=(id,data)=>db.query(`select public.corregir_reporte_maquinaria(${id},'${JSON.stringify(data)}') r`).then(r=>r.rows[0].r);
  await assert.rejects(fix(3,{horometro_inicial:650,horometro_final:653,motivo:'Fechas cruzadas'}),/Sesión requerida/);
  await db.exec(`set test.uid='00000000-0000-0000-0000-000000000002';`);
  await assert.rejects(fix(3,{horometro_inicial:650,horometro_final:653,motivo:'Fechas cruzadas'}),/No tienes permiso/);
  await db.exec(`set test.uid='00000000-0000-0000-0000-000000000001';`);
  await assert.rejects(fix(3,{horometro_inicial:650,horometro_final:649,motivo:'Fechas cruzadas'}),/Lecturas inválidas/);
  await assert.rejects(fix(3,{horometro_inicial:650,horometro_final:680,motivo:'Fechas cruzadas'}),/entre 0 y 24/);
  await assert.rejects(fix(3,{horometro_inicial:650,horometro_final:653,motivo:'x'}),/motivo/);
  await assert.rejects(fix(3,{horometro_inicial:653,horometro_final:653,motivo:'Sin cambios'}),/No hay cambios/);
  await assert.rejects(fix(3,{horometro_inicial:650,horometro_final:653,motivo:'Fechas cruzadas',anterior_inicial:1,anterior_final:2}),/cambió mientras/);
  // Step 1 leaves the 23rd still inconsistent: saved, with a warning.
  const first=await fix(3,{horometro_inicial:650,horometro_final:653,motivo:'Fechas cruzadas',anterior_inicial:653,anterior_final:653});
  assert.equal(first.horas_trabajadas,3);assert.equal(first.avisos.length,1);assert.match(first.avisos[0],/reporte siguiente \(23\/12\/2026\), que empieza en 650/);
  const second=await fix(2,{horometro_inicial:653,horometro_final:653,motivo:'Fechas cruzadas'});
  assert.deepEqual(second.avisos,[]);
  const rows=(await db.query('select horometro_inicial::float i,horometro_final::float f,horas_trabajadas::float h,reporte_datos from maquinaria_uso_diario order by fecha')).rows;
  assert.deepEqual(rows.map(r=>[r.i,r.f,r.h]),[[640,650,10],[650,653,3],[653,653,0]]);
  const trail=rows[1].reporte_datos.correcciones;
  assert.equal(trail.length,1);assert.equal(trail[0].por,'Admin Prueba');assert.equal(trail[0].antes.horometro_inicial,653);assert.equal(trail[0].despues.horometro_inicial,650);
  assert.equal(rows[1].reporte_datos.unidad,'h');
  assert.equal((await db.query(`select count(*)::int n from auditoria_plataforma where accion='corregir_reporte_maquinaria' and actor_nombre='Admin Prueba'`)).rows[0].n,2);
  assert.equal((await db.query('select horometro_inicial::float v from inventario_maquinaria')).rows[0].v,653);
  // Fixing a typo in the latest report moves the equipment reading with it.
  await db.exec(`insert into maquinaria_uso_diario(equipo_id,equipo_patente,empresa,fecha,horometro_inicial,horometro_final,horas_trabajadas,reporte_datos) values('1','CZM-01','TEST','2026-12-24',653,673,20,'{"unidad":"h"}');update inventario_maquinaria set horometro_inicial=673;`);
  await fix(4,{horometro_inicial:653,horometro_final:663,motivo:'Error de digitación'});
  assert.equal((await db.query('select horometro_inicial::float v from inventario_maquinaria')).rows[0].v,663);
  // An explicit permission enables another role; an explicit false revokes the admin.
  await db.exec(`update usuarios set permisos='{"maquinaria.reportes.corregir":true}' where usuario='jefe';update usuarios set permisos='{"maquinaria.reportes.corregir":false}' where usuario='admin';`);
  await assert.rejects(fix(4,{horometro_inicial:653,horometro_final:664,motivo:'Sin permiso ahora'}),/No tienes permiso/);
  await db.exec(`set test.uid='00000000-0000-0000-0000-000000000002';`);
  await fix(4,{horometro_inicial:653,horometro_final:664,motivo:'Permiso explícito'});
 }finally{await db.close();}
});

test('hourly UF charge follows corrected hours unless the charge is already confirmed',async()=>{
 const db=await database();try{
  await db.exec(`insert into maquinaria_uso_diario(equipo_id,equipo_patente,empresa,fecha,horometro_inicial,horometro_final,horas_trabajadas,reporte_datos,tarifa_uf,tarifa_diaria_aplicada,cargo_decidido_at) values
   ('1','EXC-01','TEST','2026-12-10',100,108,8,'{"unidad":"h"}','{"unidad":"UF/hr","valor":2,"horas":8}',16000,now()),
   ('1','EXC-01','TEST','2026-12-11',108,116,8,'{"unidad":"h"}','{"unidad":"UF/hr","valor":2,"horas":8}',16000,now());
   insert into maquinaria_decisiones_costo values('TEST',1,'2026-12-11','confirmar');set test.uid='00000000-0000-0000-0000-000000000001';`);
  await db.query(`select public.corregir_reporte_maquinaria(1,'{"horometro_inicial":100,"horometro_final":105,"motivo":"Lectura mal tomada"}')`);
  const row=(await db.query('select tarifa_uf,tarifa_diaria_aplicada::float monto from maquinaria_uso_diario where id=1')).rows[0];
  assert.equal(row.tarifa_uf.horas,5);assert.equal(row.monto,10000);
  await assert.rejects(db.query(`select public.corregir_reporte_maquinaria(2,'{"horometro_inicial":108,"horometro_final":112,"motivo":"Lectura mal tomada"}')`),/ya fue confirmado/);
 }finally{await db.close();}
});

test('correction helpers: neighbours by date, validation and admin-only default',()=>{
 const reports=[{id:225,equipo_id:'69',fecha:'2026-12-21',created_at:'2026-12-22T02:53',horometro_final:650},{id:237,equipo_id:'69',fecha:'2026-12-23',created_at:'2026-12-23T03:41',horometro_inicial:650},{id:9,equipo_id:'70',fecha:'2026-12-22',created_at:'x',horometro_final:1}];
 const target={id:238,equipo_id:'69',fecha:'2026-12-22',created_at:'2026-12-23T10:49',horometro_inicial:653,horometro_final:653,horas_trabajadas:0,empresa:'TEST'};
 const near=neighbourReadings(target,reports);
 assert.equal(near.previous.id,225);assert.equal(near.next.id,237);
 assert.deepEqual(validateCorrection(target,{horometro_inicial:'650',horometro_final:'653',motivo:'Fechas cruzadas'}),{initial:650,final:653,hours:3,reason:'Fechas cruzadas'});
 assert.match(validateCorrection(target,{horometro_inicial:'653',horometro_final:'650',motivo:'Fechas cruzadas'}).error,/menor/);
 assert.match(validateCorrection(target,{horometro_inicial:'653',horometro_final:'653',motivo:'Fechas cruzadas'}).error,/No hay cambios/);
 assert.equal(canCorrectMachineryReport({empresa:'TEST',rol:'Administrador de empresa'},target,{}),true);
 assert.equal(canCorrectMachineryReport({empresa:'TEST',rol:'Jefe de obra'},target,{}),false);
 assert.equal(canCorrectMachineryReport({empresa:'TEST',rol:'Jefe de obra'},target,{'maquinaria.reportes.corregir':true}),true);
 assert.equal(canCorrectMachineryReport({empresa:'OTRA',rol:'Administrador de empresa'},target,{}),false);
});
