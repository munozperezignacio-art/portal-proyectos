const test=require('node:test'),assert=require('node:assert/strict');
test('Topology matches UUID independent of execution order and preserves quality controls',async()=>{
 const {topographyPayload,configuredPileParts}=await import('../src/lib/topographyJournal.mjs');
 const elements=[{id:'uuid-A',partida_id:1,numero:'1',etapa:'A',revision_topografia:3,topografia:{tipo_control:'BST',deformacion:.2,observaciones:'Conservar'}},{id:'uuid-B',partida_id:1,numero:'1',etapa:'B',revision_topografia:0,topografia:{}}];
 const payloads=[...elements].reverse().map(e=>topographyPayload(e,{cota_inicial:'99,48',cota_final:'80'},'2026-11-28'));
 assert.deepEqual(payloads.map(p=>p.element_id),['uuid-B','uuid-A']);
 assert.equal(payloads[1].datos.tipo_control,'BST');assert.equal(payloads[1].datos.observaciones,'Conservar');assert.equal(payloads[1].revision,3);
 assert.equal(topographyPayload({...elements[0],revision_topografia:4},{cota_inicial:100,cota_final:90,baseRevision:3},'2026-11-28').revision,3,'Never silently adopt a concurrent revision');
 assert.equal(payloads[0].datos.cota_inicial,'99.48');assert.equal(payloads[0].datos.fecha_medicion,'2026-11-28');
 assert.throws(()=>topographyPayload(elements[0],{cota_inicial:'',cota_final:0},'2026-11-28'),/Completa/);
 assert.throws(()=>topographyPayload(elements[0],{cota_inicial:'NaN',cota_final:0},'2026-11-28'),/numérico/);
 assert.equal(topographyPayload(elements[0],{cota_inicial:0,cota_final:-5},'2026-11-28').datos.cota_inicial,'0');
 assert.deepEqual(configuredPileParts([],[{id:1}]),[]);assert.deepEqual(configuredPileParts([{partida_id:2}],[{id:1}]),[]);
 assert.equal(configuredPileParts([{partida_id:1}],[{id:1}]).length,1);
});
require('node:test')('Topografía envía BST/CST y comentario por pila sin borrar lo existente',async()=>{
 const assert=require('node:assert/strict');
 const {topographyPayload}=await import('../src/lib/topographyJournal.mjs');
 const element={id:'A',numero:'7',partida_id:1,revision_topografia:2,topografia:{cota_diseno:88,observaciones:'Previo',tipo_control:'BST'}};
 const base={cota_inicial:'10',cota_final:'4'};
 const untouched=topographyPayload(element,base,'2026-12-21').datos;
 assert.equal(untouched.observaciones,'Previo');assert.equal(untouched.tipo_control,'BST','Legacy incomplete control must not block saving levels');assert.equal(untouched.cota_diseno,88);
 const edited=topographyPayload(element,{...base,tipo_control:'CST',deformacion:'0,2',profundidad_control:'1.5',observaciones:'Roca a 3 m'},'2026-12-21').datos;
 assert.deepEqual([edited.tipo_control,edited.deformacion,edited.profundidad_control,edited.observaciones],['CST','0.2','1.5','Roca a 3 m']);
 assert.throws(()=>topographyPayload(element,{...base,deformacion:'0.2'},'2026-12-21'),/profundidad/);
 assert.throws(()=>topographyPayload(element,{...base,tipo_control:'CST',deformacion:'x',profundidad_control:'1'},'2026-12-21'),/numérico/);
 assert.equal(topographyPayload(element,{...base,tipo_control:'',deformacion:'',profundidad_control:'',observaciones:''},'2026-12-21').datos.tipo_control,'','Clearing the control is allowed');
});
require('node:test')('Topografía propone primero las pilas ejecutadas sin mediciones',async()=>{
 const assert=require('node:assert/strict');
 const {pendingTopography}=await import('../src/lib/topographyJournal.mjs');
 const elements=[{id:'a',numero:'1',partida_id:1,sesion_id:'s1'},{id:'b',numero:'2',partida_id:1,sesion_id:'s1',topografia:{cota_inicial:10}},{id:'c',numero:'10',partida_id:1},{id:'d',numero:'3',partida_id:1},{id:'e',numero:'4',partida_id:2,sesion_id:'s9'},{id:'f',numero:'5',partida_id:1,sesion_id:'s0'}];
 const sessions=[{id:'s1',partida_id:1,fecha:'2026-12-18',estado:'cerrada'},{id:'s0',partida_id:1,fecha:'2026-12-10',estado:'historica'},{id:'s2',partida_id:1,fecha:'2026-12-21',estado:'abierta',datos:{pilas:[{element_id:'c'}]}},{id:'s9',partida_id:2,fecha:'2026-12-21',estado:'cerrada'}];
 const out=pendingTopography(elements,sessions,1);
 assert.deepEqual(out.map(x=>x.element.id),['c','a','f'],'Open journal of today first, then closed ones by date; measured, never executed and other parts excluded');
 assert.equal(out[0].fecha,'2026-12-21');
 assert.deepEqual(pendingTopography(elements,sessions,1,['c']).map(x=>x.element.id),['a','f']);
 assert.deepEqual(pendingTopography([],undefined,1),[]);
});
