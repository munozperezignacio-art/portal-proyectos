const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const load=()=>import('../src/lib/compliance.mjs');
const at=(day,time='10:00')=>new Date(`${day}T${time}:00`);
const daily={id:1,formulario_id:9,frecuencia:'Diario',hora_limite:'17:00:00',trabajador_nombre:'Ana Soto'};
const weekly={id:2,formulario_id:34,frecuencia:'Semanal',hora_limite:'17:00:00',dia_semana:4,trabajador_nombre:'Ana Soto'};
test('Mis cumplimientos: pendiente, atrasado, opcional y completado',async()=>{
 const {complianceStatus}=await load();
 assert.equal(complianceStatus(daily,[],[],at('2026-12-17','16:59')),'pendiente');
 assert.equal(complianceStatus(daily,[],[],at('2026-12-17','17:00')),'atrasado');
 assert.equal(complianceStatus(daily,[],[],at('2026-12-19')),'opcional');
 assert.equal(complianceStatus(daily,[{asignacion_id:1,estado:'Cumple',fecha_cumplimiento:'2026-12-17'}],[],at('2026-12-17','18:00')),'completado');
 assert.equal(complianceStatus(weekly,[],[{formulario_id:34,inspector:'ana soto',created_at:at('2026-12-15').toISOString()}],at('2026-12-18')),'completado');
 assert.equal(complianceStatus(weekly,[],[],at('2026-12-18')),'atrasado');
});
test('Mis cumplimientos: primero lo que falta y solo cuenta lo obligatorio',async()=>{
 const {complianceSummary}=await load();
 const summary=complianceSummary([{...daily,id:4,hora_limite:'19:00'},weekly],[],[],[{id:34,titulo:'Charla semanal',publico_token:'abc'}],at('2026-12-17','18:00'));
 assert.deepEqual(summary.items.map(item=>item.status),['atrasado','pendiente']);
 assert.equal(summary.items[0].title,'Charla semanal');assert.equal(summary.todo,2);
});
test('La regla de cumplimiento es la misma en la web y en la app',()=>{
 const body=file=>fs.readFileSync(path.join(__dirname,file),'utf8').split('\n').filter(line=>!line.startsWith('// La misma regla')).join('\n');
 assert.equal(body('../src/lib/compliance.mjs'),body('../../frontend/src/utils/myCompliance.js'));
});
test('Mis cumplimientos: no se exige antes de asignarlo ni sin obra en ejecución',async()=>{
 const {complianceStatus,complianceSummary,assigneeWorks}=await load();
 const created={...daily,created_at:at('2026-12-21','10:20').toISOString()};
 assert.equal(complianceStatus({...weekly,created_at:created.created_at},[],[],at('2026-12-21')),'pendiente');
 assert.equal(complianceStatus({...weekly,created_at:at('2026-12-17').toISOString()},[],[],at('2026-12-18','18:00')),'atrasado');
 assert.equal(complianceStatus({...weekly,created_at:at('2026-12-19').toISOString()},[],[],at('2026-12-19')),'opcional');
 const works=assigneeWorks([{id:23,obras:'IP- CAM Coquimbo, Obra Nueva'},{id:24,obras:''},{id:25,obras:'Todas'}],[{nombre:'IP- CAM Coquimbo',estado:'Terminada',fecha_inicio_real:'2026-10-26',fecha_termino_real:'2026-10-30'},{nombre:'IP- ASTURIAS III',estado:'Activa'}]);
 assert.deepEqual(works.get(23).map(w=>w.obra),['IP- CAM Coquimbo','Obra Nueva']);
 assert.deepEqual(works.get(24),[]);assert.equal(works.get(25).length,2);
 const coquimbo=[works.get(23)[0]];
 assert.equal(complianceSummary([created],[],[],[],at('2026-12-21','18:00'),coquimbo).items.length,0);
 assert.equal(complianceSummary([created],[],[],[],at('2026-12-21','18:00'),[]).items.length,0);
 assert.equal(complianceSummary([created],[],[],[],at('2026-12-21','18:00'),works.get(23)).items[0].status,'atrasado');
 assert.equal(complianceSummary([created],[],[],[],at('2026-12-21','18:00')).items.length,1);
});
