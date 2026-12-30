const test=require('node:test');
const assert=require('node:assert/strict');
const load=()=>import('../src/lib/workStoppage.mjs');
const base={fecha:'2026-12-17',fecha_hasta:'2026-12-17',hora_desde:'08:00',hora_hasta:'12:30',alcance:'obra',responsable:'Mandante',motivo:'Interferencia no informada',detalle:' Ducto en eje C ',se_cobra:true,monto_hora:'185000',moneda:'CLP',da_plazo:true};
const weekly=date=>{const d=new Date(`${date}T12:00:00Z`).getUTCDay();return d===0?{active:false}:d===6?{active:true,start:'08:00',end:'13:00'}:{active:true,start:'08:00',end:'18:00',breakStart:'13:00',breakEnd:'14:00'};};
test('Un tramo dentro del día cuenta solo las horas de la jornada y calcula el monto',async()=>{
 const {stoppageDuration,stoppageAmount,stoppageDurationText,stoppageDaysText,stoppageMoney,workWindowFor,workWindowLabel}=await load();
 const win=workWindowFor(weekly),d=stoppageDuration(base,win);
 assert.deepEqual({m:d.modalidad,h:d.horas,j:d.horas_jornada,dias:d.dias},{m:'horas',h:4.5,j:9,dias:.5});
 assert.equal(stoppageAmount(d.horas,base.monto_hora),832500);
 assert.equal(stoppageMoney(832500),'$832.500');
 assert.equal(stoppageDurationText(d),'4,5 horas de jornada, equivalen a 0,5 día');
 assert.equal(stoppageDaysText(d),'0,5 día');
 assert.equal(workWindowLabel(win('2026-12-17')),'08:00 a 18:00, colación 13:00 a 14:00');
 // La colación y las horas fuera de jornada no se cuentan.
 assert.equal(stoppageDuration({...base,hora_desde:'12:00',hora_hasta:'15:00'},win).horas,2);
 assert.equal(stoppageDuration({...base,hora_desde:'06:00',hora_hasta:'22:00'},win).horas,9);
});
test('Un tramo de varios días suma la jornada de cada día que la obra trabaja',async()=>{
 const {stoppageDuration,stoppageDurationText,workWindowFor}=await load();
 // Jueves 24 desde las 15:00 al lunes 28 a las 12:00: el 25 es feriado y sin horario semanal el fin de semana no cuenta.
 const d=stoppageDuration({fecha:'2026-12-24',hora_desde:'15:00',fecha_hasta:'2026-12-28',hora_hasta:'12:00'});
 assert.deepEqual({m:d.modalidad,h:d.horas,dias:d.dias,j:d.horas_jornada,n:d.jornadas,a:d.hora_desde,b:d.hora_hasta},{m:'dias',h:7,dias:.78,j:9,n:2,a:'15:00',b:'12:00'});
 assert.equal(stoppageDurationText(d),'7 horas de jornada en 2 días de trabajo, equivalen a 0,78 día');
 // Con horario semanal, el sábado de medio día también cuenta.
 const full=stoppageDuration({fecha:'2026-12-24',hora_desde:'08:00',fecha_hasta:'2026-12-28',hora_hasta:'18:00'},workWindowFor(weekly));
 assert.deepEqual([full.horas,full.dias,full.jornadas],[23,3,3]);
 assert.throws(()=>stoppageDuration({fecha:'2026-12-26',hora_desde:'08:00',fecha_hasta:'2026-12-27',hora_hasta:'18:00'}),/fuera de la jornada/);
});
test('Avisa lo que falta en fechas y horas',async()=>{
 const {stoppageDuration}=await load();
 assert.throws(()=>stoppageDuration({...base,fecha:''}),/fecha de inicio/);
 assert.throws(()=>stoppageDuration({...base,hora_hasta:'8'}),/hora de inicio y de término/);
 assert.throws(()=>stoppageDuration({...base,hora_hasta:'07:00'}),/posterior/);
 assert.throws(()=>stoppageDuration({...base,fecha_hasta:'2026-12-10'}),/posterior/);
 assert.throws(()=>stoppageDuration({...base,hora_desde:'19:00',hora_hasta:'21:00'}),/fuera de la jornada/);
});
test('La hora se escribe solo con números',async()=>{
 const {timeInput,normalizeTime}=await load();
 assert.equal(timeInput('830'),'8:30');assert.equal(timeInput('0830'),'08:30');assert.equal(timeInput('8'),'8');
 assert.equal(normalizeTime('8'),'08:00');assert.equal(normalizeTime('8:30'),'08:30');assert.equal(normalizeTime('1230'),'12:30');
 assert.equal(normalizeTime('25:00'),'');assert.equal(normalizeTime('abc'),'');
});
test('La fila queda registrada desde la app y respeta las reglas de la tabla',async()=>{
 const {stoppageDuration,stoppagePayload}=await load();
 const d=stoppageDuration(base);
 const row=stoppagePayload({form:base,duration:d,empresa:'ACME',workId:'7',author:'Ana'});
 assert.deepEqual(row,{empresa:'ACME',obra_id:7,modalidad:'horas',fecha:'2026-12-17',fecha_hasta:'2026-12-17',hora_desde:'08:00',hora_hasta:'12:30',horas:4.5,horas_jornada:9,alcance:'obra',partida_id:null,alcance_detalle:null,responsable:'Mandante',motivo:'Interferencia no informada',detalle:'Ducto en eje C',se_cobra:true,monto_hora:185000,moneda:'CLP',da_plazo:true,estado:'Registrada',origen:'app',creado_por_nombre:'Ana'});
 const part=stoppagePayload({form:{...base,alcance:'partida',partida_id:'12'},duration:d,empresa:'ACME',workId:7,parts:[{id:12,partida:'Pilotes'}]});
 assert.deepEqual([part.partida_id,part.alcance_detalle],[12,'Pilotes']);
 // Solo se cobra lo que es responsabilidad del mandante.
 const own=stoppagePayload({form:{...base,responsable:'Propio'},duration:d,empresa:'ACME',workId:7});
 assert.deepEqual([own.se_cobra,own.monto_hora],[false,0]);
 const span={...base,fecha_hasta:'2026-12-18',hora_hasta:'18:00'};
 const days=stoppagePayload({form:span,duration:stoppageDuration(span),empresa:'ACME',workId:7});
 assert.deepEqual([days.modalidad,days.fecha_hasta,days.hora_desde,days.hora_hasta,days.horas,days.horas_jornada],['dias','2026-12-18','08:00','18:00',18,9]);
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
