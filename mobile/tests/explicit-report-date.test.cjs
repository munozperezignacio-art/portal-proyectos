const test=require('node:test'),assert=require('node:assert/strict');
test('forms require their selected date and preserve answers through offline restart',async()=>{
 const {validateFormAnswers}=await import('../src/lib/formRules.mjs');
 const {createFormStore}=await import('../src/lib/offlineForms.mjs');
 const fields=[{id:'fecha',type:'date',label:'Fecha',required:true}];
 assert.ok(validateFormAnswers(fields,{}).length);
 assert.ok(validateFormAnswers(fields,{fecha:''}).length);
 assert.deepEqual(validateFormAnswers(fields,{fecha:'2026-11-24'}),[]);
 const memory=new Map(),storage={getItem:async k=>memory.get(k)||null,setItem:async(k,v)=>memory.set(k,v)};
 const make=()=>createFormStore({storage,scope:'date-test',uuid:()=> 'one',send:async r=>{assert.equal(r.answers.fecha,'2026-11-24');return {id:4};}});
 const record=await make().start({form:{campos:fields}},{});
 assert.equal(record.answers.fecha,undefined);
 await make().edit(record.id,{fecha:'2026-11-24'});
 assert.equal((await make().read()).records[0].answers.fecha,'2026-11-24');
 await make().finalize(record.id);await make().sync();
 assert.equal((await make().read()).records[0].answers.fecha,'2026-11-24');
});
test('topography refuses blank date and never replaces the chosen historical date',async()=>{
 const {topographyPayload}=await import('../src/lib/topographyJournal.mjs');
 const element={id:'pile',partida_id:1,topografia:{fecha_medicion:'2026-11-20'}};
 assert.throws(()=>topographyPayload(element,{cota_inicial:10,cota_final:4},''),/fecha/);
 assert.equal(topographyPayload(element,{cota_inicial:10,cota_final:4},'2026-11-24').datos.fecha_medicion,'2026-11-24');
 assert.equal(element.topografia.fecha_medicion,'2026-11-20');
});
