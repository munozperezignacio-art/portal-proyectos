import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {allChecklistPages,FORM_SUMMARY,RESPONSE_SUMMARY,summaryResponse,historicalPreventionForm,loadChecklistDetail} from '../src/utils/checklistHistory.js';

test('history lists metadata only, with pagination and explicit load errors',async()=>{
 assert.ok(!FORM_SUMMARY.includes('*'));assert.ok(!RESPONSE_SUMMARY.includes('*'));
 assert.ok(!RESPONSE_SUMMARY.includes('firma_url'));assert.ok(!RESPONSE_SUMMARY.includes('_qr_formulario'));
 let calls=0;
 const rows=await allChecklistPages(()=>({order(){return this;},range(start){calls++;return {data:Array.from({length:start===0?50:3},(_,i)=>({id:start+i}))};}}));
 assert.equal(rows.length,53);assert.equal(calls,2);
 await assert.rejects(allChecklistPages(()=>({order(){return this;},range(){return {error:{message:'timeout'}};}})),/cargar.*timeout/);
});
test('performed machinery checklists are readable in prevention without becoming creation templates',()=>{
 assert.equal(historicalPreventionForm({categoria:'maquinaria'}),true);
 assert.equal(historicalPreventionForm({categoria:'Prevención'}),true);
 assert.equal(historicalPreventionForm({categoria:'calidad'}),false);
 const source=readFileSync(new URL('../src/components/Obras.jsx',import.meta.url),'utf8');
 assert.match(source,/!isMachineryForm\(form\)/);
 assert.match(source,/forms.filter\(historicalPreventionForm\)/);
 assert.match(source,/setPreventionLoadError\(`Procedimientos:/);
});
test('view/download loads one authorized record with original snapshot and answers',async()=>{
 const filters=[];
 const row=summaryResponse({id:33,proyecto_nombre:'Obra A',identidad:{equipo_id:36}});
 const original={id:33,respuestas:{answer:'Bueno',_qr_formulario:{titulo:'Original'}},firma_url:'signature',prevencion_formularios:{titulo:'Current'}};
 const q={select(){return this;},eq(k,v){filters.push([k,v]);return this;},single(){return {data:original};}};
 const result=await loadChecklistDetail({from:()=>q},row,'EMINSG');
 assert.deepEqual(filters,[['id',33],['prevencion_formularios.empresa','EMINSG'],['proyecto_nombre','Obra A']]);
 assert.equal(result.formulario.titulo,'Original');assert.equal(result.firma_url,'signature');assert.deepEqual(result.respuestas,original.respuestas);
 q.single=()=>({error:{message:'denied'}});
 await assert.rejects(loadChecklistDetail({from:()=>q},row,'OTHER'),/denied/);
});
test('generated equipment reference and work index preserve existing responses and handle new ones',async()=>{
 const db=new PGlite();try{
 await db.exec(`create table prevencion_respuestas(id integer,proyecto_nombre text,respuestas jsonb);
 insert into prevencion_respuestas values(33,'Asturias','{"_qr_identidad":{"equipo_id":36},"answer":"Bueno"}'),(34,'Asturias','{"_qr_identidad":{"equipo_id":149}}'),(35,'Other','{}');`);
 const before=(await db.query('select id,respuestas from prevencion_respuestas order by id')).rows;
 await db.exec(readFileSync(new URL('../../supabase/migrations/20261202154554_checklist_history_indexes.sql',import.meta.url),'utf8'));
 assert.deepEqual((await db.query('select id,respuestas from prevencion_respuestas order by id')).rows,before);
 assert.deepEqual((await db.query("select id from prevencion_respuestas where checklist_equipo_id='36'")).rows,[{id:33}]);
 await db.exec(`insert into prevencion_respuestas values(36,'Asturias','{"_qr_identidad":{"equipo_id":"36"}}');`);
 assert.equal((await db.query("select count(*)::int n from prevencion_respuestas where checklist_equipo_id='36'")).rows[0].n,2);
 }finally{await db.close();}
});
