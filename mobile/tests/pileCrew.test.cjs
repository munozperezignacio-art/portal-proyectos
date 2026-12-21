const test=require('node:test');
const assert=require('node:assert/strict');
const load=()=>import('../src/lib/pileCrew.mjs');
const crews=[{id:10,nombre:'Cuadrilla A'},{id:20,nombre:'Cuadrilla B'}];
test('Con una sola cuadrilla no se pide elegir y la pila nueva queda en ella',async()=>{
 const {crewChoiceNeeded,crewForNewPile,missingCrewPiles}=await load();
 assert.equal(crewChoiceNeeded([crews[0]]),false);
 assert.equal(crewForNewPile([],[crews[0]]),'10');
 assert.deepEqual(missingCrewPiles([{terminada:true}],[crews[0]]),[]);
});
test('Con dos cuadrillas la pila nueva hereda la última y las terminadas sin cuadrilla se avisan',async()=>{
 const {crewForNewPile,missingCrewPiles}=await load();
 assert.equal(crewForNewPile([],crews),'');
 assert.equal(crewForNewPile([{cuadrilla_id:20},{cuadrilla_id:''}],crews),'20');
 assert.equal(crewForNewPile([{cuadrilla_id:99}],crews),'');
 const rows=[{element_id:'a',terminada:true,cuadrilla_id:'10'},{element_id:'b',terminada:true},{element_id:'c',terminada:false}];
 assert.deepEqual(missingCrewPiles(rows,crews).map(r=>r.element_id),['b']);
});
test('Las pilas terminadas se cuentan por cuadrilla',async()=>{
 const {pilesByCrew}=await load();
 const rows=[{terminada:true,cuadrilla_id:'10'},{terminada:true,cuadrilla_id:'20'},{terminada:true,cuadrilla_id:'10'},{terminada:false,cuadrilla_id:'20'}];
 assert.deepEqual(pilesByCrew(rows,crews),[{id:'10',nombre:'Cuadrilla A',count:2},{id:'20',nombre:'Cuadrilla B',count:1}]);
 assert.deepEqual(pilesByCrew([{terminada:true}],[crews[0]]),[{id:'10',nombre:'Cuadrilla A',count:1}]);
});
test('Cada cuadrilla abre su jornada del día y una jornada compartida no convive con ellas',async()=>{
 const {findJournal,defaultJournalCrew,journalCrewKey}=await load();
 const sessions=[{id:'a',partida_id:1,fecha:'2026-12-21',estado:'abierta',cuadrilla_id:10}];
 assert.equal(findJournal(sessions,{partId:1,date:'2026-12-21',crew:'10',crews}).session.id,'a');
 assert.deepEqual(findJournal(sessions,{partId:1,date:'2026-12-21',crew:'20',crews}),{session:null,blocked:''});
 assert.match(findJournal(sessions,{partId:1,date:'2026-12-21',crew:'',crews}).blocked,/Elige tu cuadrilla/);
 const shared=[{id:'s',partida_id:1,fecha:'2026-12-21',estado:'abierta',cuadrilla_id:null}];
 assert.equal(findJournal(shared,{partId:1,date:'2026-12-21',crew:'20',crews}).session.id,'s');
 assert.match(findJournal([{...sessions[0],estado:'cerrada'}],{partId:1,date:'2026-12-21',crew:'10',crews}).blocked,/ya está registrada/);
 assert.equal(journalCrewKey({cuadrilla_id:null},[crews[0]]),'10');
 assert.equal(defaultJournalCrew([{...crews[0]},{...crews[1],mia:true}]),'20');
 assert.equal(defaultJournalCrew(crews),'');
});
test('Un avance por cantidad solo bloquea la jornada de su cuadrilla',async()=>{
 const {blockingReports,elementCrew}=await load();
 const reports=[{id:1,partida_id:1,fecha:'2026-12-21',cuadrilla_id:10},{id:2,partida_id:1,fecha:'2026-12-21',cuadrilla_id:20,specialty_session_id:'x'},{id:3,partida_id:1,fecha:'2026-12-21'}];
 assert.deepEqual(blockingReports(reports,{partId:1,date:'2026-12-21',crew:'20'}).map(r=>r.id),[3]);
 assert.deepEqual(blockingReports(reports,{partId:1,date:'2026-12-21',crew:'10'}).map(r=>r.id),[1,3]);
 const sessions=[{id:'j',cuadrilla_id:null,datos:{pilas:[{element_id:'e1',cuadrilla_id:'20'}]}},{id:'k',cuadrilla_id:10,datos:{pilas:[]}}];
 assert.equal(elementCrew({id:'e1',sesion_id:'j'},sessions,crews),'20');
 assert.equal(elementCrew({id:'e2',sesion_id:'k'},sessions,crews),'10');
 assert.equal(elementCrew({id:'e3'},sessions,crews),'');
});
