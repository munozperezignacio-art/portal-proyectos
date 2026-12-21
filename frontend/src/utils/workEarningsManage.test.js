import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {assignmentOverview,conceptKey,deleteWorkEarning} from './workEarningsManage.js';
test('overview groups RRHH and obra earnings per worker and flags repeated concepts',()=>{
 const workers=[{id:1,nombre:'Ana',colacion:0,otras_asignaciones:[{nombre:'Asignación Teléfono',monto:15000,tipo:'no_imponible',desde:'2026-10',calculo:'marcajes'},{nombre:'Viejo',monto:1,tipo:'imponible',desde:'2026-01',hasta:'2026-06'}]},{id:2,nombre:'Beto',otras_asignaciones:[]}];
 const rows=[{empresa:'T',obra_id:7,trabajador_id:1,periodo:'2026-12',referencia:'2026-11-23/2026-12-18',tipo:'Imponible',concepto:'BONO TELEFONO',monto:20000,obras:{nombre:'Lonco'}},{empresa:'T',obra_id:7,trabajador_id:2,periodo:'2026-12',referencia:'2026-12',tipo:'Imponible',concepto:'Bono trato',monto:5},{empresa:'T',obra_id:7,trabajador_id:2,periodo:'2026-11',referencia:'2026-11',tipo:'Imponible',concepto:'Otro mes',monto:5}];
 const [ana,beto]=assignmentOverview(workers,rows,'2026-12');
 assert.equal(ana.worker.nombre,'Ana');assert.equal(ana.items.length,2);assert.equal(ana.repeated,2);assert.ok(ana.mixed);
 assert.deepEqual(ana.items.map(i=>i.source),['rrhh','obra']);
 assert.equal(beto.items.length,1);assert.equal(beto.repeated,0);
 assert.equal(conceptKey('Asignación Teléfono'),conceptKey('bono telefono'));
});
test('delete reports a closed payroll or a missing row instead of pretending success',async()=>{
 const db=r=>({from:()=>{const q={delete:()=>q,eq:()=>q,select:async()=>r};return q;}});
 await deleteWorkEarning(db({data:[{trabajador_id:1}],error:null}),{});
 await assert.rejects(deleteWorkEarning(db({data:[],error:null}),{}),/No se eliminó/);
 await assert.rejects(deleteWorkEarning(db({data:null,error:{message:'Esta nómina no está abierta'}}),{}),/nómina de ese mes ya está cerrada/);
});
test('database lets only obras.haberes.editar delete, and never from a closed payroll',async()=>{
 const db=new PGlite();try{await db.exec(`create role authenticated;create role anon;create schema auth;create schema private;
 create function auth.uid() returns uuid language sql as $$select '00000000-0000-0000-0000-000000000001'::uuid$$;
 create function private.rrhh_partidas_permiso(text,integer,text) returns boolean language sql as $$select $1='TEST' and $2=1$$;
 create table usuarios(empresa text,auth_user_id uuid,rol text,rol_base text,permisos jsonb);create table roles(empresa text,nombre text,permisos jsonb);
 insert into usuarios values('TEST',auth.uid(),'Supervisor',null,'{}');insert into roles values('TEST','Supervisor','{}');
 create table rrhh_nominas_mensuales(empresa text,periodo text,estado text);insert into rrhh_nominas_mensuales values('TEST','2026-11','Cerrada');
 create table rrhh_haberes_obra(empresa text,obra_id int,periodo text,monto int);
 insert into rrhh_haberes_obra values('TEST',1,'2026-12',1),('TEST',1,'2026-11',2),('OTHER',1,'2026-12',3);
 alter table rrhh_haberes_obra enable row level security;
 create policy lectura on rrhh_haberes_obra for select to authenticated using(true);
 create policy alta on rrhh_haberes_obra for insert to authenticated with check(false);
 create policy cambio on rrhh_haberes_obra for update to authenticated using(false);
 grant usage on schema public,private,auth to authenticated;grant select on usuarios,roles,rrhh_nominas_mensuales to authenticated;grant select on rrhh_haberes_obra to authenticated;`);
 await db.exec(readFileSync(new URL('../../../supabase/schema/obra-haberes-permisos.sql',import.meta.url),'utf8').replace(/alter policy lectura[\s\S]*?;\n/,''));
 await db.exec(readFileSync(new URL('../../../supabase/migrations/20261221173000_eliminar_haberes_obra.sql',import.meta.url),'utf8'));
 await db.exec(`update roles set permisos='{"obras.haberes.crear":true}';set role authenticated;`);
 assert.equal((await db.query("delete from rrhh_haberes_obra where periodo='2026-12' returning *")).rows.length,0);
 await db.exec(`reset role;update roles set permisos='{"obras.haberes.editar":true}';set role authenticated;`);
 assert.equal((await db.query("delete from rrhh_haberes_obra where periodo='2026-12' returning monto")).rows.length,1,'own company only');
 await assert.rejects(db.query("delete from rrhh_haberes_obra where periodo='2026-11'"),/no está abierta/);
 }finally{await db.close();}
});
