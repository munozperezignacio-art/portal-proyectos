import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs/promises';import {PGlite} from '@electric-sql/pglite';
test('QR migration keeps table private, stable token and normalized work membership',async()=>{
 const db=new PGlite();try{
 await db.exec(`create role anon;create role authenticated;create role service_role;create table obras(id bigint primary key,empresa text,centro_gestion_id bigint,nombre text);create table maestro_personal(id bigint,empresa text,nombre text,rut text,cargo text,estado text,fecha_inicio_contrato date,fecha_vencimiento_contrato date,fecha_asig date,centro_gestion_id bigint,obra_nombre text);create table rrhh_personal_centros(trabajador_id bigint,centro_gestion_id bigint,fecha_inicio date,fecha_termino date);`);
 await db.exec(await fs.readFile(new URL('../../supabase/migrations/20261202211641_work_forms_qr.sql',import.meta.url),'utf8'));
 await db.exec(`insert into obras values(1,'A',10,'Obra A'),(2,'A',20,'Obra B'),(3,'B',30,'Obra C');insert into maestro_personal values(1,'A','Mario','12.345.678-5','Supervisor','Activo',null,null,null,10,'Obra A');insert into obra_formularios_qr(obra_id) values(1);`);
 for(const rut of ['12.345.678-5','123456785','12345678-5'])assert.equal((await db.query('select * from obra_formulario_actor(1,$1)',[rut])).rows.length,1);
 for(const id of [2,3])assert.equal((await db.query('select * from obra_formulario_actor($1,$2)',[id,'123456785'])).rows.length,0);
 const access=(await db.query(`select has_table_privilege('anon','obra_formularios_qr','select') as anon,has_function_privilege('authenticated','obra_formulario_actor(bigint,text)','execute') as rpc`)).rows[0];assert.deepEqual(access,{anon:false,rpc:false});
 }finally{await db.close();}
});
