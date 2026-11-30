import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
test('servidor: asignación histórica autoriza asignaciones; separación de arriendos conserva decisiones',async()=>{
 const db=new PGlite();
 try{
 await db.exec(`create schema private;
 create table public.roles(permisos jsonb);create table public.usuarios(permisos jsonb);
 create function private.maquinaria_puede_editar_grupos(text) returns boolean language sql as 'select false';
 create function private.obraxis_permission(text,text) returns boolean language sql as $$select $2='maquinaria.asignaciones.editar' and $1='allowed'$$;
 create function private.asignar_equipos_historicos(p_empresa text,p_obra bigint,p_equipos integer[],p_inicio date,p_termino date) returns integer language plpgsql as $$begin if not private.maquinaria_puede_editar_grupos(p_empresa) then raise exception 'denied';end if;return 1;end$$;
 insert into roles values ('{"maquinaria.inventario.crear":false,"maquinaria.inventario.editar":true}');
 insert into usuarios values ('{"maquinaria.inventario.crear":true,"maquinaria.arriendos.crear":false}');`);
 await db.exec(await readFile(new URL('../../supabase/migrations/20261130204839_machinery_assignment_permission.sql',import.meta.url),'utf8'));
 assert.equal((await db.query(`select private.asignar_equipos_historicos('allowed',1,array[1],current_date,null) as n`)).rows[0].n,1);
 await assert.rejects(db.query(`select private.asignar_equipos_historicos('denied',1,array[1],current_date,null)`),/denied/);
 assert.deepEqual((await db.query('select permisos from roles')).rows[0].permisos,{'maquinaria.inventario.crear':false,'maquinaria.inventario.editar':true,'maquinaria.arriendos.crear':false,'maquinaria.arriendos.editar':true});
 assert.equal((await db.query('select permisos from usuarios')).rows[0].permisos['maquinaria.arriendos.crear'],false);
 }finally{await db.close();}
});
