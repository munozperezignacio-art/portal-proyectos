import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
test('fuel audit: history, future changes, idempotency, original date and company isolation',async()=>{
 const db=new PGlite();
 try{
 await db.exec(`create role anon;create role authenticated;create schema private;create schema auth;
 create function auth.uid() returns uuid language sql as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 create table enex_assignment_audit(id bigint primary key,empresa text,movement_id uuid,actor uuid,happened_at timestamptz,previous_assignment jsonb,new_assignment jsonb);
 create table enex_movements(id uuid,empresa text,vehicle text,document text,liters_milli bigint,amount_signed bigint,currency text);
 create table usuarios(id int,empresa text,auth_user_id uuid,usuario text,nombre text,rol text);
 create table obras(id int,empresa text,nombre text);
 create table facturacion_centros_gestion(id int,empresa text,nombre text);
 create table auditoria_plataforma(id bigint generated always as identity,empresa text,obra_nombre text,modulo text,categoria text,accion text,descripcion text,entidad_tipo text,entidad_id text,actor_auth_user_id uuid,actor_usuario text,actor_nombre text,actor_rol text,actor_empresa text,origen text,resultado text,metadatos jsonb,source_table text,source_id text,created_at timestamptz);
 create unique index audit_source on auditoria_plataforma(source_table,source_id) where source_table is not null and source_id is not null;
 insert into usuarios values(1,'A','10000000-0000-0000-0000-000000000001','franco','Franco Erices','Supervisor');
 insert into obras values(98,'A','Mercado');
 insert into facturacion_centros_gestion values(64,'A','Centro A'),(65,'B','Centro ajeno');
 insert into enex_movements values('20000000-0000-0000-0000-000000000001','A','ABC123','DOC1',10000,10000,'CLP');
 insert into enex_assignment_audit values(1,'A','20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','2026-11-26T13:58:22Z',null,'{"centro_gestion_id":64}');
 `);
 const sql=await readFile(new URL('../../supabase/migrations/20261201180126_enex_platform_audit.sql',import.meta.url),'utf8');
 await db.exec(sql);
 let row=(await db.query('select * from auditoria_plataforma')).rows[0];
 assert.equal(row.actor_nombre,'Franco Erices');assert.equal(row.accion,'asignar_combustible');
 assert.equal(row.created_at.toISOString(),'2026-11-26T13:58:22.000Z');assert.equal(row.metadatos.destino_nuevo,'Centro A');
 await db.exec(sql.slice(sql.indexOf('-- Historical events')));
 assert.equal((await db.query('select count(*)::int as n from auditoria_plataforma')).rows[0].n,1);
 await db.exec(`insert into enex_assignment_audit values(2,'A','20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001',now(),'{"centro_gestion_id":64}','{"obra_id":98}'),(3,'A','20000000-0000-0000-0000-000000000001',null,now(),'{"obra_id":98}','{"centro_gestion_id":65}')`);
 row=(await db.query("select * from auditoria_plataforma where source_id='2'")).rows[0];
 assert.equal(row.accion,'modificar_asignacion_combustible');assert.equal(row.obra_nombre,'Mercado');assert.equal(row.metadatos.destino_anterior,'Centro A');
 row=(await db.query("select * from auditoria_plataforma where source_id='3'")).rows[0];assert.equal(row.metadatos.destino_nuevo,null);
 assert.equal((await db.query('select amount_signed from enex_movements')).rows[0].amount_signed,10000);
 assert.equal((await db.query("select has_function_privilege('authenticated','private.enex_platform_audit()','execute') as allowed")).rows[0].allowed,false);
 }finally{await db.close();}
});
