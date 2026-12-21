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
