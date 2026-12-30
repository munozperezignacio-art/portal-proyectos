import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';

// Editing a conciliation corrects its piles without touching the reports it is linked to.
test('editar conciliación: corrige datos y pilas, conserva cantidad y frentes, deja auditoría',async()=>{
 const db=new PGlite();
 const base=await readFile(new URL('./specialty-reporting.test.mjs',import.meta.url),'utf8');
 await db.exec(base.match(/await db.exec\(`([\s\S]*?)`\);/)[1]);
 await db.exec(await readFile(new URL('../../supabase/schema/specialty-reporting.sql',import.meta.url),'utf8'));
 // Columns and tables that later migrations added in production.
 await db.exec(`alter table private.specialty_elements add column frente text;
 alter table avances_produccion_partidas add column frente text;
 create table obra_cuadrillas(id bigint primary key,obra_id integer,empresa text,nombre text);
 set test.can_create='yes';`);
 await db.exec(await readFile(new URL('../../supabase/migrations/20261230172000_editar_conciliacion_pilas.sql',import.meta.url),'utf8'));
 const call=async(action,data,work=1)=>(await db.query('select public.specialty_api($1,$2,$3) as r',[work,action,JSON.stringify(data)])).rows[0].r;
 await call('configure',{partida_id:1,activa_desde:'2026-01-01'});
 await call('catalog',{partida_id:1,rows:[1,2,3,4].map(n=>({etapa:'1',numero:String(n),norte:n,este:2,longitud_diseno:6}))});
 await db.exec("update private.specialty_elements set frente=case when numero='4' then 'S2' else 'S3' end");
 await db.exec("insert into avances_produccion_partidas(obra_id,partida_id,partida,created_at,cantidad,frente) values(1,1,'Pilas','2025-12-01T12:00:00Z',2,'S3'),(1,1,'Pilas','2025-12-02T12:00:00Z',1,'S3')");
 const pile=Object.fromEntries((await call('state',{})).elements.map(e=>[e.numero,e.id]));
 const reports=(await db.query('select id from avances_produccion_partidas order by id')).rows.map(r=>r.id);
 const row=(n,extra={})=>({element_id:pile[n],terminada:true,paladas:6,volumen:5.4,longitud:6.67,...extra});
 const day={id:'10000000-0000-4000-8000-000000000010',partida_id:1,fecha:'2025-12-01',revision:0,report_ids:[reports[0]],datos:{pilas:[row(1,{paladas_planilla:6,equipo:'IMPACT 460'}),row(2)],observaciones:'Carga histórica'}};
 const other={id:'10000000-0000-4000-8000-000000000011',partida_id:1,fecha:'2025-12-02',revision:0,report_ids:[reports[1]],datos:{pilas:[row(3)]}};
 const saved=await call('reconcile',day);await call('reconcile',other);
 const edit=(pilas,extra={})=>call('edit_reconcile',{id:day.id,partida_id:1,revision:saved.revision,datos:{pilas},...extra});

 // Rules: same quantity as the reports, same fronts, no piles of another day, complete data.
 await assert.rejects(edit([row(1)]),/conservar las 2 pilas/);
 await assert.rejects(edit([row(1),row(3)]),/ya ejecutada en otra jornada/);
 await assert.rejects(edit([row(1),row(4)]),/frentes y cantidades/);
 await assert.rejects(edit([row(1),row(2,{longitud:''})]),/Completa paladas, volumen y longitud de la pila 2/);
 await assert.rejects(edit([row(1),row(1)]),/Pila repetida/);
 await assert.rejects(edit([row(1),row(2,{terminada:false})]),/terminadas/);
 await assert.rejects(call('edit_reconcile',{id:day.id,partida_id:1,revision:99,datos:{pilas:[row(1),row(2)]}}),/cambió/);
 await assert.rejects(call('edit_reconcile',{id:day.id,partida_id:1,revision:saved.revision,datos:{pilas:[row(1),row(2)]}},2),/No autorizado/);
 await db.exec("set test.can_create='no'");
 await assert.rejects(edit([row(1),row(2)]),/Falta el permiso Configurar/);
 await db.exec("set test.can_create='yes'");
 assert.deepEqual((await db.query('select datos,revision from private.specialty_sessions where id=$1',[day.id])).rows[0],{datos:day.datos,revision:saved.revision},'rejected edits change nothing');

 // Correcting one value keeps every other field of the pile and the notes of the day.
 const fixed=await edit([row(1,{paladas_planilla:6,equipo:'IMPACT 460',longitud:4.67}),row(2)],{request_id:'20000000-0000-4000-8000-000000000010'});
 assert.equal(fixed.revision,saved.revision+1);
 assert.equal(fixed.estado,'historica');
 assert.deepEqual(fixed.datos.pilas[0],{element_id:pile[1],terminada:true,paladas:6,volumen:5.4,longitud:4.67,paladas_planilla:6,equipo:'IMPACT 460'});
 assert.equal(fixed.datos.observaciones,'Carga histórica');
 assert.deepEqual(fixed.report_ids,[reports[0]]);
 // A repeated request returns the saved answer instead of editing twice.
 assert.equal((await edit([row(1,{paladas_planilla:6,equipo:'IMPACT 460',longitud:4.67}),row(2)],{request_id:'20000000-0000-4000-8000-000000000010'})).revision,fixed.revision);

 // Swapping a pile frees the one taken out. Day two is undone first so that pile 3 is available.
 await call('undo_reconcile',{id:other.id,partida_id:1,revision:1});
 const swapped=await call('edit_reconcile',{id:day.id,partida_id:1,revision:fixed.revision,datos:{pilas:[fixed.datos.pilas[0],row(3)]}});
 assert.deepEqual(swapped.datos.pilas.map(p=>p.element_id),[pile[1],pile[3]]);
 const linked=Object.fromEntries((await db.query('select numero,sesion_id from private.specialty_elements')).rows.map(r=>[r.numero,r.sesion_id]));
 assert.deepEqual(linked,{1:day.id,2:null,3:day.id,4:null});

 // Progress is untouched and every edit leaves the previous state in the audit trail.
 assert.deepEqual((await db.query('select count(*)::int n,sum(cantidad)::int total from avances_produccion_partidas')).rows[0],{n:2,total:3});
 const audit=(await db.query("select referencia from private.specialty_audit where accion='edit_reconcile' order by id")).rows.map(r=>JSON.parse(r.referencia));
 assert.equal(audit.length,2);
 assert.equal(audit[0].datos.pilas[0].longitud,6.67,'the first audit row keeps the value before the correction');

 // A day with protocols stays protected, as it is for undoing.
 await db.exec(`insert into private.specialty_protocols(id,obra_id,sesion_id,tipo,fecha,correlativo,estado,snapshot,autor) values('30000000-0000-4000-8000-000000000010',1,'${day.id}','ejecucion','2025-12-01','QA-1','borrador','{}','00000000-0000-4000-8000-000000000001')`);
 await assert.rejects(call('edit_reconcile',{id:day.id,partida_id:1,revision:swapped.revision,datos:{pilas:swapped.datos.pilas}}),/protocolos vinculados/);
});
