import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {actorAutofill} from '../../supabase/functions/_shared/formActor.mjs';
test('automatic actor only fills opted-in fields, never signatures or manual responsible',()=>{
 const result=actorAutofill([{id:'who',type:'data_lookup',source:'actor',selectorKey:'nombre',autofillKeys:['rut','cargo']},{id:'name',type:'text',autoSource:'actor.nombre'},{id:'signature',type:'signature'},{id:'boss',type:'data_lookup',source:'responsibles'}],{id:1,nombre:'Prueba',rut:'12345678-5',cargo:'Operador'});
 assert.deepEqual(result.locked,['who','name']);assert.equal(result.answers.who.rut,'12345678-5');assert.equal(result.answers.name,'Prueba');assert.equal(result.answers.boss,undefined);assert.equal(result.answers.signature,undefined);
});
test('roster RPC isolates company and active contract, normalizes RUT, is private',async()=>{
 const db=new PGlite();try{
 await db.exec("create role anon;create role authenticated;create role service_role;create table maestro_personal(id bigint,empresa text,nombre text,rut text,cargo text,estado text,fecha_inicio_contrato date,fecha_vencimiento_contrato date);insert into maestro_personal values(1,'A','Persona','12.345.678-5','Operador','Activo',null,null);");
 await db.exec(await readFile(new URL('../../supabase/migrations/20261203200658_form_actor_identity.sql',import.meta.url),'utf8'));
 for(const rut of ['12.345.678-5','12345678-5','123456785'])assert.equal((await db.query('select * from formulario_persona_empresa($1,$2)',['A',rut])).rows.length,1);
 assert.equal((await db.query("select * from formulario_persona_empresa('B','123456785')")).rows.length,0);
 assert.equal((await db.query("select has_function_privilege('anon','formulario_persona_empresa(text,text)','execute') as allowed")).rows[0].allowed,false);
 await db.exec("update maestro_personal set estado='Finiquitado'");
 assert.equal((await db.query("select * from formulario_persona_empresa('A','123456785')")).rows.length,0);
 }finally{await db.close();}
});
