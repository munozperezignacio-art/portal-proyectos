const test=require('node:test');
const assert=require('node:assert/strict');
const load=()=>import('../src/lib/workStoppage.mjs');
const base={modalidad:'horas',fecha:'2026-12-17',fecha_hasta:'2026-12-17',hora_desde:'08:00',hora_hasta:'12:30',alcance:'obra',responsable:'Mandante',motivo:'Interferencia no informada',detalle:' Ducto en eje C ',se_cobra:true,monto_hora:'185000',moneda:'CLP',da_plazo:true};
test('Por horas calcula horas, fracción de jornada y monto a cobrar',async()=>{
 const {stoppageDuration,stoppageAmount,stoppageDurationText,stoppageDaysText,stoppageMoney}=await load();
 const d=stoppageDuration(base,()=>9);
 assert.deepEqual({h:d.horas,j:d.horas_jornada,dias:d.dias},{h:4.5,j:9,dias:.5});
 assert.equal(stoppageAmount(d.horas,base.monto_hora),832500);
 assert.equal(stoppageMoney(832500),'$832.500');
 assert.equal(stoppageDurationText(d,'horas'),'4,5 horas · 0,5 día de la jornada');
 assert.equal(stoppageDaysText(d),'0,5 día');
});
test('Por días cuenta solo días hábiles y usa la jornada de cada día',async()=>{
 const {stoppageDuration,stoppageDurationText}=await load();
 // Jueves 24 a lunes 28 de diciembre de 2026: el 25 es feriado y hay un fin de semana.
 const d=stoppageDuration({modalidad:'dias',fecha:'2026-12-24',fecha_hasta:'2026-12-28'},date=>date==='2026-12-24'?8:9);
 assert.deepEqual({h:d.horas,dias:d.dias,j:d.horas_jornada},{h:17,dias:2,j:8.5});
 assert.equal(stoppageDurationText(d,'dias'),'2 días hábiles · 17 horas');
 assert.throws(()=>stoppageDuration({modalidad:'dias',fecha:'2026-12-26',fecha_hasta:'2026-12-27'}),/días hábiles/);
});
test('Avisa lo que falta en fechas y horas',async()=>{
 const {stoppageDuration}=await load();
 assert.throws(()=>stoppageDuration({...base,fecha:''}),/fecha/);
 assert.throws(()=>stoppageDuration({...base,hora_hasta:'8'}),/hora de inicio y de término/);
 assert.throws(()=>stoppageDuration({...base,hora_hasta:'07:00'}),/posterior/);
 assert.throws(()=>stoppageDuration({modalidad:'dias',fecha:'2026-12-17',fecha_hasta:'2026-12-10'}),/igual o posterior/);
});
test('La hora se escribe solo con números',async()=>{
 const {timeInput,normalizeTime}=await load();
 assert.equal(timeInput('830'),'8:30');assert.equal(timeInput('0830'),'08:30');assert.equal(timeInput('8'),'8');
 assert.equal(normalizeTime('8'),'08:00');assert.equal(normalizeTime('8:30'),'08:30');assert.equal(normalizeTime('1230'),'12:30');
 assert.equal(normalizeTime('25:00'),'');assert.equal(normalizeTime('abc'),'');
});
test('La fila queda registrada desde la app y respeta las reglas de la tabla',async()=>{
 const {stoppageDuration,stoppagePayload}=await load();
 const d=stoppageDuration(base,()=>9);
 const row=stoppagePayload({form:base,duration:d,empresa:'ACME',workId:'7',author:'Ana'});
 assert.deepEqual(row,{empresa:'ACME',obra_id:7,modalidad:'horas',fecha:'2026-12-17',fecha_hasta:'2026-12-17',hora_desde:'08:00',hora_hasta:'12:30',horas:4.5,horas_jornada:9,alcance:'obra',partida_id:null,alcance_detalle:null,responsable:'Mandante',motivo:'Interferencia no informada',detalle:'Ducto en eje C',se_cobra:true,monto_hora:185000,moneda:'CLP',da_plazo:true,estado:'Registrada',origen:'app',creado_por_nombre:'Ana'});
 const part=stoppagePayload({form:{...base,alcance:'partida',partida_id:'12'},duration:d,empresa:'ACME',workId:7,parts:[{id:12,partida:'Pilotes'}]});
 assert.deepEqual([part.partida_id,part.alcance_detalle],[12,'Pilotes']);
 // Solo se cobra lo que es responsabilidad del mandante.
 const own=stoppagePayload({form:{...base,responsable:'Propio'},duration:d,empresa:'ACME',workId:7});
 assert.deepEqual([own.se_cobra,own.monto_hora],[false,0]);
 const days=stoppagePayload({form:{...base,modalidad:'dias'},duration:stoppageDuration({...base,modalidad:'dias'}),empresa:'ACME',workId:7});
 assert.deepEqual([days.hora_desde,days.hora_hasta,days.horas],[null,null,9]);
});
test('No deja guardar sin motivo, partida, equipo o monto',async()=>{
 const {stoppageDuration,stoppagePayload}=await load();
 const d=stoppageDuration(base),make=form=>()=>stoppagePayload({form:{...base,...form},duration:d,empresa:'ACME',workId:7,parts:[{id:12,partida:'Pilotes'}]});
 assert.throws(make({motivo:'Otro',motivo_otro:' '}),/motivo/);
 assert.throws(make({alcance:'partida',partida_id:'99'}),/partida/);
 assert.throws(make({alcance:'equipo',alcance_detalle:''}),/equipo/);
 assert.throws(make({alcance:'cuadrilla'}),/cuadrilla/);
 assert.throws(make({monto_hora:''}),/monto por hora/);
});
