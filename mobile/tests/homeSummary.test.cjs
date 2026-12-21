const test=require('node:test');
const assert=require('node:assert/strict');
const load=()=>import('../src/lib/homeSummary.mjs');
test('Inicio recuerda la obra elegida y cae en la primera si ya no está disponible',async()=>{
 const {pickActiveWork}=await load();
 const works=[{id:3,nombre:'A'},{id:7,nombre:'B'}];
 assert.equal(pickActiveWork(works,'7').nombre,'B');
 assert.equal(pickActiveWork(works,99).nombre,'A');
 assert.equal(pickActiveWork(works,null).nombre,'A');
 assert.equal(pickActiveWork([],7),null);
 assert.equal(pickActiveWork(null,7),null);
});
test('El resumen del día cuenta reportes, presentes y equipos sin reporte solo de hoy',async()=>{
 const {daySummary}=await load();
 const data={adv:[{created_at:'2026-12-20T15:00:00Z'},{fecha:'2026-12-19'}],
  attendance:[{rut:'1-9',asistencia:'Presente',fecha_marcacion:'2026-12-20',created_at:'2026-12-20T10:00:00Z'},{rut:'1.9',asistencia:'Ausente',fecha_marcacion:'2026-12-20',created_at:'2026-12-20T12:00:00Z'},{rut:'2-7',asistencia:'Presente',fecha_marcacion:'2026-12-20'},{rut:'3-5',asistencia:'Presente',fecha_marcacion:'2026-12-19'}],
  workers:[{},{},{}],equip:[{id:1},{id:2},{id:3,estado_equipo:'De baja'}],usage:[{equipo_id:'1',fecha:'2026-12-20'},{equipo_id:2,fecha:'2026-12-19'}]};
 const s=daySummary(data,{progress:37,planned:41,detail:[{partida:'X',pct:10,planned:30},{partida:'Y',pct:100,planned:100}]},'2026-12-20');
 assert.equal(s.reports,1);assert.equal(s.present,1);assert.equal(s.marked,2);assert.equal(s.workers,3);
 assert.equal(s.equipment,2);assert.equal(s.withoutReport,1);assert.equal(s.gap,-4);assert.equal(s.late.length,1);
 const empty=daySummary(null,null,'2026-12-20');assert.equal(empty.reports,0);assert.equal(empty.late.length,0);
});
test('La lista de atención respeta los permisos y no inventa avisos',async()=>{
 const {attentionItems,daySummary}=await load();
 const quiet=daySummary({adv:[{fecha:'2026-12-20'}],attendance:[{rut:'1',asistencia:'Presente',fecha_marcacion:'2026-12-20'}],workers:[{}]},{progress:50,planned:50,detail:[]},'2026-12-20');
 assert.deepEqual(attentionItems(quiet,[]),[]);
 const busy=daySummary({workers:[{},{}],equip:[{id:1}]},{detail:[{partida:'Excavación',pct:0,planned:20}]},'2026-12-20');
 const up=[{remaining:-3,item:{tipo:'Excavadora',patente:'AB12'}},{remaining:40,item:{}}];
 assert.deepEqual(attentionItems(busy,up).map(i=>i.key),['mantencion','uso','atraso','avance','asistencia']);
 assert.deepEqual(attentionItems(busy,up,{equipos:false,avance:false}).map(i=>i.key),['asistencia']);
});
test('La brecha frente al plan se dice en puntos',async()=>{
 const {gapLabel}=await load();
 assert.equal(gapLabel(37,41),'4 puntos bajo el plan');
 assert.equal(gapLabel(42,41),'1 punto sobre el plan');
 assert.equal(gapLabel(41.2,41),'Según el plan');
 assert.equal(gapLabel(10,0,false),'Sin plan cargado');
});
test('Los avisos se agrupan por día y por asunto',async()=>{
 const {groupNotifications}=await load();
 const at=(d,h)=>new Date(`${d}T${h}:00`).toISOString();
 const items=[{id:1,asunto:'Falta reporte',obra_nombre:'A',created_at:at('2026-12-20','08:00'),leida_at:null},{id:2,asunto:'Falta reporte',obra_nombre:'A',created_at:at('2026-12-20','09:00'),leida_at:'x'},{id:3,asunto:'Falta reporte',obra_nombre:'B',created_at:at('2026-12-20','10:00')},{id:4,asunto:'Otro',created_at:at('2026-12-19','10:00')},{id:5,asunto:'Viejo',created_at:at('2026-12-01','10:00')}];
 const out=groupNotifications(items,'2026-12-20');
 assert.deepEqual(out.map(s=>s.label),['Hoy','Ayer','01/12/2026']);
 assert.equal(out[0].groups.length,2);
 const a=out[0].groups.find(g=>g.work==='A');assert.equal(a.items.length,2);assert.equal(a.unread,1);assert.equal(a.items[0].id,2);
 assert.equal(out[1].groups[0].work,'Nivel empresa');
});
