import test from 'node:test';
import assert from 'node:assert/strict';
import {buildWorkCharge,equivalentDays,reviewWorkCharge,readWorkCharge,readWorkChargeData,chargeDecisions,isBusinessDay} from './equipmentWorkCharge.js';
import {workChargeWorkbook,workChargeExcelBytes} from './equipmentWorkChargeExcel.js';
import XLSX from 'xlsx-js-style';
import JSZip from 'jszip';
const options={company:'TEST',work:{id:1,nombre:'Obra A'},from:'2026-11-01',through:'2026-11-30',equipment:[{id:1,empresa:'TEST',patente:'EXC-01',tipo:'Excavadora',costo_interno:100000,unidad_costo_interno:'$/día'}]};
const row=(id,date,hours,extra={})=>({id,fecha:date,empresa:'TEST',obra_nombre:'Obra A',equipo_id:1,horas_trabajadas:hours,...extra});
test('solo cero horas no cobra; se descartaron los tramos',()=>{
  for(const n of [.01,2,4,6,8,25])assert.equal(equivalentDays(n),1);
  assert.equal(equivalentDays(0),0);assert.throws(()=>equivalentDays(-1));
});
test('agrupa horas por equipo y fecha, filtra obra, empresa y fechas sin mutar',()=>{
  const usage=[row(1,'2026-11-01',2),row(2,'2026-11-01',3),row(3,'2026-11-30',0),row(4,'2026-12-01',8),row(5,'2026-11-02',8,{empresa:'OTRA'}),row(6,'2026-11-02',8,{obra_nombre:'Obra B'})];
  const snapshot=structuredClone(usage),r=buildWorkCharge({...options,usage});
  assert.equal(r.hours,5);assert.equal(r.equivalentDays,1);assert.equal(r.total,100000);assert.equal(r.daily.length,2);assert.deepEqual(usage,snapshot);
});
test('falla que detuvo el equipo exige decidir el descuento y permite no descontar',()=>{
  const r=buildWorkCharge({...options,usage:[row(1,'2026-11-02',2)],failures:[row(9,'2026-11-02',0,{descripcion:'Falla hidráulica',detuvo_equipo:true})]});
  assert.throws(()=>reviewWorkCharge(r,{}),/Decide el descuento/);assert.equal(chargeDecisions(r,{}).pending,1);
  assert.equal(reviewWorkCharge(r,{'1:2026-11-02':{confirmed:true}}).total,100000);
  assert.equal(reviewWorkCharge(r,{'1:2026-11-02':{confirmed:true,discount:25}}).total,75000);
  assert.equal(r.total,100000);
});
test('cero horas sigue sin cargo, cambios de tarifa requieren motivo, descuento acotado',()=>{
  const r=buildWorkCharge({...options,usage:[row(1,'2026-11-02',0)]});assert.equal(reviewWorkCharge(r,{}).total,0);
  assert.throws(()=>reviewWorkCharge(r,{'1:2026-11-02':{rate:999}}),/motivo/);
  assert.throws(()=>reviewWorkCharge(r,{'1:2026-11-02':{discount:150}}),/inválido/);
  // El porcentaje a cobrar se puede ajustar en cualquier día, no solo en los que tienen falla.
  const used=buildWorkCharge({...options,usage:[row(1,'2026-11-02',8,{tarifa_diaria_aplicada:1000})]});
  assert.equal(reviewWorkCharge(used,{'1:2026-11-02':{discount:25}}).total,750);
});
test('tarifa histórica prevalece y tarifa ausente bloquea emisión',()=>{
  const r=buildWorkCharge({...options,usage:[row(1,'2026-11-02',2,{tarifa_diaria_aplicada:123})]});assert.equal(r.total,123);
  const missing=buildWorkCharge({...options,equipment:[],usage:[row(1,'2026-11-02',2)]});assert.equal(missing.total,null);assert.throws(()=>reviewWorkCharge(missing,{}),/tarifa/);
  assert.equal(reviewWorkCharge(missing,{'1:2026-11-02':{rate:200,reason:'Tarifa revisada'}}).total,200);
});
test('horas faltantes con horómetro cero y cero explícito',()=>{
  assert.equal(buildWorkCharge({...options,usage:[row(1,'2026-11-02',null,{horometro_inicial:0,horometro_final:2})]}).hours,2);
  assert.equal(buildWorkCharge({...options,usage:[row(1,'2026-11-02',0,{horometro_inicial:0,horometro_final:2})]}).hours,0);
  assert.throws(()=>buildWorkCharge({...options,usage:[row(1,'2026-11-02',null,{reporte_datos:{unidad:'km'}})]}),/kilómetros/);
});
test('libro mantiene resumen, horas, detalles y lista con cálculo neto y sin vínculos externos',async()=>{
  const r=reviewWorkCharge(buildWorkCharge({...options,usage:[row(1,'2026-11-02',2)],failures:[row(7,'2026-11-02',0,{descripcion:'Falla'})]}),{'1:2026-11-02':{confirmed:true,discount:25}});
  const wb=workChargeWorkbook(XLSX,r);assert.deepEqual(wb.SheetNames,['CARGO A OBRA','DETALLES','HORAS','LISTA']);
  assert.equal(wb.Sheets['CARGO A OBRA'].E8.v,75000);assert.equal(wb.Sheets.DETALLES.K2.v,.25);
  assert.equal(wb.Sheets.HORAS.I6.v,2);assert.match(wb.Sheets.DETALLES.G2.f,/-L2/);
  const bytes=await workChargeExcelBytes(r);const reopened=XLSX.read(bytes,{type:'array'});assert.equal(reopened.Sheets['CARGO A OBRA'].E8.v,75000);
  await assert.rejects(workChargeExcelBytes({...r,reviewed:false}),/Revisa/);
});
test('consulta recorre más de 1000 reportes sin truncar',async()=>{
  const usage=Array.from({length:1001},(_,i)=>row(i+1,'2026-11-02',.01));
  const db={from(table){const q={select(){return q;},eq(){return q;},gte(){return q;},lte(){return q;},order(){return q;},async range(a,b){return {data:table==='maquinaria_uso_diario'?usage.slice(a,b+1):[],error:null};}};return q;}};
  const result=await readWorkCharge(db,options);assert.equal(result.reports,1001);assert.equal(result.equivalentDays,1);
});
test('falla declarada en reporte que detuvo el equipo pide decisión aunque falte el evento vinculado',()=>{
  const r=buildWorkCharge({...options,usage:[row(1,'2026-11-02',2,{reporte_datos:{hubo_falla:true,detuvo_equipo:true,descripcion:'Falla declarada'}})]});
  assert.equal(r.daily[0].comments,'Falla declarada');assert.throws(()=>reviewWorkCharge(r,{}),/Decide el descuento/);
});
test('Excel con logo mantiene XML válido, fechas numéricas y notas completas',async()=>{
  const r=reviewWorkCharge(buildWorkCharge({...options,usage:[row(1,'2026-11-02',2)]}),{});
  const zip=await JSZip.loadAsync(await workChargeExcelBytes(r,new Uint8Array([255,216,255,217])));
  const types=await zip.file('[Content_Types].xml').async('string');
  assert.equal((types.match(/Extension="jpeg"/g)||[]).length,1);
  const wb=workChargeWorkbook(XLSX,r);assert.equal(wb.Sheets.DETALLES.A2.t,'n');assert.equal(wb.Sheets.DETALLES.A2.z,'dd/mm/yyyy');
  assert.ok(wb.Sheets['CARGO A OBRA']['!merges'].some(m=>m.s.r===11&&m.s.c===1&&m.e.c===4));
});

// --- Reglas nuevas: fallas que no detienen, arrendados con mínimo y equipos sin reporte ---
const fleet=[
  {id:1,empresa:'TEST',patente:'EXC-01',tipo:'Excavadora',tipo_activo:'Propio',costo_interno:100000,unidad_costo_interno:'$/día'},
  {id:2,empresa:'TEST',patente:'MAN-01',tipo:'Manipulador',tipo_activo:'Arrendado',tipo_condicion_minima:'horas_mes',cantidad_minima:180},
  {id:3,empresa:'TEST',patente:'MV-01',tipo:'Martillo',tipo_activo:'Propio',equipo_principal_id:1},
  {id:4,empresa:'TEST',patente:'BU-01',tipo:'Buzón',tipo_activo:'Propio'},
  {id:5,empresa:'TEST',patente:'ROT-01',tipo:'Rotaria',tipo_activo:'Propio'}];
const period=(id,equipo,tarifa,extra={})=>({id,empresa:'TEST',obra_id:1,equipo_id:equipo,desde:'2026-11-01',hasta:null,tarifa,...extra});
const use=(id,equipo,date,hours,extra={})=>row(id,date,hours,{equipo_id:equipo,tarifa_diaria_aplicada:equipo===1?100000:50000,...extra});
// Semana del lunes 2 al viernes 6 de noviembre de 2026.
const week={...options,equipment:fleet,from:'2026-11-02',through:'2026-11-08',today:'2026-11-30'};
test('día hábil excluye fines de semana y feriados nacionales',()=>{
  assert.equal(isBusinessDay('2026-12-07'),true);assert.equal(isBusinessDay('2026-12-08'),false);assert.equal(isBusinessDay('2026-12-05'),false);assert.equal(isBusinessDay('2026-12-25'),false);
});
test('falla que no detuvo el equipo se carga sola y aún admite un descuento voluntario',()=>{
  const r=buildWorkCharge({...week,usage:[use(1,1,'2026-11-02',8)],failures:[row(9,'2026-11-02',0,{equipo_id:1,descripcion:'Correas con sonido',detuvo_equipo:false,horas_fuera_servicio:0})]});
  assert.equal(r.daily[0].hasFailure,true);assert.equal(r.daily[0].failureDecision,false);assert.match(r.daily[0].failureNote,/No detuvo/);
  assert.equal(chargeDecisions(r,{}).pending,0);assert.equal(reviewWorkCharge(r,{}).total,100000);
  assert.equal(reviewWorkCharge(r,{'1:2026-11-02':{discount:10}}).total,90000);
});
test('arrendado: queda fuera del documento, del total y de las fallas, pero sirve de equipo principal',()=>{
  const r=buildWorkCharge({...week,periods:[period(1,2,50000),period(2,4,30000)],usage:[use(1,2,'2026-11-02',8),use(2,2,'2026-11-03',0),use(3,2,'2026-11-07',4),use(4,1,'2026-11-02',8)],
    failures:[row(9,'2026-11-02',0,{equipo_id:2,descripcion:'Neumático',horas_fuera_servicio:2})],dependencies:[{equipo_id:4,modo:'depende',equipo_principal_id:2}]});
  assert.deepEqual([...new Set(r.daily.map(d=>d.code))].sort(),['BU-01','EXC-01']);assert.equal(chargeDecisions(r,{}).pending,0);
  assert.deepEqual(r.excludedRented.map(e=>e.code),['MAN-01']);assert.equal(r.failures.length,0);assert.equal(r.reports,1);assert.equal(r.hours,8);
  // BU-01 hereda los días en que el arrendado trabajó (lunes y sábado), no el de 0 horas.
  assert.deepEqual(r.daily.filter(d=>d.code==='BU-01').map(d=>d.date.slice(8)),['02','07']);
  assert.deepEqual(r.principalOptions.map(o=>[o.code,o.rented,o.days]),[['EXC-01',false,1],['MAN-01',true,2]]);
  assert.equal(reviewWorkCharge(r,{}).total,100000+2*30000);assert.equal(r.skipped.every(x=>x.code!=='MAN-01'),true);
});
test('equipo propio con reportes no cobra sus días hábiles sin reporte, pero los informa',()=>{
  const r=buildWorkCharge({...week,periods:[period(1,1,100000)],usage:[use(1,1,'2026-11-02',8),use(2,1,'2026-11-04',8)]});
  assert.equal(r.daily.length,2);assert.deepEqual(r.skipped[0].dates,['2026-11-03','2026-11-05','2026-11-06']);assert.equal(r.unreported.length,0);
});
test('no se cobran días sin reporte posteriores a hoy',()=>{
  const r=buildWorkCharge({...week,today:'2026-11-04',periods:[period(1,5,40000)],dependencies:[{equipo_id:5,modo:'habiles'}]});
  assert.deepEqual(r.daily.map(d=>d.date),['2026-11-02','2026-11-03','2026-11-04']);
});
test('aditamento sin reporte hereda los días de su equipo principal y bloquea la emisión hasta definirse',()=>{
  const base={...week,periods:[period(1,1,100000),period(2,3,20000),period(3,4,30000,{desde:'2026-11-04'}),period(4,5,40000)],usage:[use(1,1,'2026-11-02',8),use(2,1,'2026-11-05',8),use(3,1,'2026-11-07',5)]};
  const r=buildWorkCharge(base);
  const byCode=Object.fromEntries(r.unreported.map(u=>[u.code,u]));
  // MV-01 ya estaba enlazado por horómetro a EXC-01: queda definido sin preguntar, con los 3 días (incluye el sábado).
  assert.equal(byCode['MV-01'].config.source,'horometro');assert.equal(byCode['MV-01'].chargedDays,3);
  assert.equal(byCode['BU-01'].config,null);assert.equal(byCode['BU-01'].businessDays,3);assert.equal(byCode['ROT-01'].businessDays,5);
  assert.deepEqual(r.principalOptions.map(o=>[o.code,o.days]),[['EXC-01',3]]);
  assert.throws(()=>reviewWorkCharge(r,{}),/Define cómo se cobra BU-01 y 1 equipo/);
  const set=buildWorkCharge({...base,dependencies:[{equipo_id:4,modo:'depende',equipo_principal_id:1},{equipo_id:5,modo:'habiles'},{equipo_id:3,modo:'no_cobrar'}]});
  const days=code=>set.daily.filter(d=>d.code===code).map(d=>d.date.slice(8));
  // BU-01 llegó a la obra el 4: solo hereda los días del principal desde entonces.
  assert.deepEqual(days('BU-01'),['05','07']);assert.deepEqual(days('ROT-01'),['02','03','04','05','06']);assert.deepEqual(days('MV-01'),[]);
  const reviewed=reviewWorkCharge(set,{});
  assert.equal(reviewed.total,3*100000+2*30000+5*40000);
  assert.match(set.daily.find(d=>d.code==='BU-01').comments,/se cobra los días de EXC-01/);
});
test('equipo sin reporte y sin tarifa en CLP pide una sola tarifa para todos sus días',()=>{
  const r=buildWorkCharge({...week,periods:[period(1,5,null,{tarifa_uf:{valor:1,unidad:'UF/día'}})],dependencies:[{equipo_id:5,modo:'habiles'}]});
  const d=chargeDecisions(r,{});assert.equal(d.rates.length,1);assert.equal(d.rates[0].days.length,5);assert.equal(d.pending,1);
  const edits=Object.fromEntries(d.rates[0].days.map(day=>[`${day.equipmentId}:${day.date}`,{rate:'1000',reason:'Tarifa indicada al emitir'}]));
  assert.equal(chargeDecisions(r,edits).pending,0);assert.equal(reviewWorkCharge(r,edits).total,5000);
});
test('equipo asignado también a otra obra se avisa; un arrendado sin reportes no se pregunta',()=>{
  const r=buildWorkCharge({...week,periods:[period(1,2,50000),period(2,4,30000),{...period(3,4,30000),obra_id:2},{...period(4,5,1),empresa:'OTRA'}]});
  assert.deepEqual(r.unreported.map(u=>u.code),['BU-01']);assert.deepEqual(r.unreported[0].sharedWorkIds,['2']);
  assert.deepEqual(r.excludedRented.map(e=>e.code),['MAN-01']);assert.equal(r.daily.length,0);
});
test('tarifas distintas en un mismo día quedan como decisión con las opciones guardadas',()=>{
  const r=buildWorkCharge({...week,usage:[use(1,1,'2026-11-02',4,{tarifa_diaria_aplicada:100}),use(2,1,'2026-11-02',4,{tarifa_diaria_aplicada:200})]});
  const d=chargeDecisions(r,{});assert.deepEqual(d.conflicts[0].day.rateOptions,[100,200]);assert.equal(d.pending,1);
  assert.equal(reviewWorkCharge(r,{'1:2026-11-02':{rate:200,reason:'Tarifa elegida entre los reportes del día'}}).total,200);
});
test('Excel: un día cobrado sin horas propias conserva su día y su monto',()=>{
  const r=reviewWorkCharge(buildWorkCharge({...week,periods:[period(1,5,40000)],dependencies:[{equipo_id:5,modo:'habiles'}]}),{});
  const wb=workChargeWorkbook(XLSX,r);assert.equal(wb.Sheets.DETALLES.E2.v,1);assert.equal(wb.Sheets.DETALLES.E2.f,undefined);
  assert.equal(wb.Sheets['CARGO A OBRA'].E8.v,200000);assert.equal(wb.Sheets['CARGO A OBRA'].D8.v,5);
});
test('lectura: trae períodos y dependencias, y sigue funcionando si la tabla de dependencias no existe',async()=>{
  const make=depError=>({from(table){const q={select(){return q;},eq(){return q;},gte(){return q;},lte(){return q;},order(){return q;},async range(){
    if(table==='maquinaria_dependencias_cobro')return depError?{data:null,error:{message:'no existe'}}:{data:[{equipo_id:5,modo:'habiles'}],error:null};
    return {data:table==='maquinaria_periodos_costo'?[period(1,5,40000)]:[],error:null};}};return q;}});
  const ok=await readWorkChargeData(make(false),week);assert.equal(ok.dependenciesAvailable,true);assert.equal(buildWorkCharge(ok).unreported[0].config.mode,'habiles');
  const missing=await readWorkChargeData(make(true),week);assert.equal(missing.dependenciesAvailable,false);assert.equal(buildWorkCharge(missing).unreported[0].config,null);
});

test('días sin reporte de un equipo que reporta: sugerencia de no cobrar, con motivo, y se pueden cobrar algunos',()=>{
  const base={...week,today:'2026-11-06',periods:[period(1,1,100000),period(2,3,20000)],usage:[use(1,1,'2026-11-02',8),use(2,1,'2026-11-04',8)],
    noUse:[{equipo_id:1,obra_id:1,fecha:'2026-11-03',tipo:'no_uso',motivo:'Interferiado recuperado'},{equipo_id:1,obra_id:2,fecha:'2026-11-05',tipo:'no_uso',motivo:'Otra obra'}]};
  const r=buildWorkCharge(base),item=r.skipped[0];
  assert.deepEqual(item.dates,['2026-11-03','2026-11-05','2026-11-06']);assert.equal(item.settled,false);assert.deepEqual(item.charged,[]);
  assert.deepEqual(item.notes,{'2026-11-03':'Marcado sin uso en Costos de la obra: Interferiado recuperado','2026-11-06':'Es hoy: el reporte puede llegar todavía'});
  assert.equal(reviewWorkCharge(r,{}).total,2*100000+2*20000);
  // Al cobrar el jueves 5, el martillo que depende de la excavadora también lo hereda.
  const charged=buildWorkCharge({...base,chargedSkipped:{1:['2026-11-05']}});
  assert.deepEqual(charged.skipped[0].charged,['2026-11-05']);assert.equal(charged.daily.find(d=>d.code==='EXC-01'&&d.date==='2026-11-05').source,'sin_reporte');
  assert.equal(reviewWorkCharge(charged,{}).total,3*100000+3*20000);
  const settled=buildWorkCharge({...base,through:'2026-11-03',usage:[use(1,1,'2026-11-02',8)]});assert.equal(settled.skipped[0].settled,true);
});
test('un equipo que depende de otro se cobra en el mismo porcentaje que el día de su principal',()=>{
  const eq=[{id:1,empresa:'TEST',patente:'A',tipo:'Principal',costo_interno:1000,unidad_costo_interno:'$/día'},{id:2,empresa:'TEST',patente:'B',tipo:'Aditamento',costo_interno:400,unidad_costo_interno:'$/día'}];
  const periods=[1,2].map(id=>({id,empresa:options.company,obra_id:options.work.id,equipo_id:id,desde:'2026-11-02',hasta:'2026-11-07',tarifa:id===1?1000:400}));
  const r=buildWorkCharge({...options,equipment:eq,periods,usage:[row(1,'2026-11-02',8),row(2,'2026-11-03',8)],dependencies:[{equipo_id:2,modo:'depende',equipo_principal_id:1}],today:'2026-11-30'});
  assert.equal(r.daily.find(d=>d.equipmentId==='2').principalId,'1');
  assert.equal(reviewWorkCharge(r,{}).total,2800);
  assert.equal(reviewWorkCharge(r,{'1:2026-11-02':{discount:50}}).total,2800-500-200);
});
test('un cargo emitido se guarda congelado y avisa de otro de la misma obra y período',async()=>{
  const {issuedChargeRow,overlappingCharges}=await import('./equipmentWorkChargeStore.js');
  const r=reviewWorkCharge(buildWorkCharge({...options,usage:[row(1,'2026-11-02',8,{tarifa_diaria_aplicada:1000})]}),{'1:2026-11-02':{discount:25}});
  const saved=issuedChargeRow({company:'TEST',reviewed:r,adjustments:{edits:{'1:2026-11-02':{discount:25}}}});
  assert.deepEqual([saved.obra_id,saved.obra_nombre,saved.desde,saved.hasta,saved.total],[1,'Obra A','2026-11-01','2026-11-30',750]);
  r.daily[0].amount=1;assert.equal(saved.documento.daily[0].amount,750);
  assert.deepEqual(saved.documento.rows.map(x=>x.amount),[750]);
  assert.throws(()=>issuedChargeRow({company:'TEST',reviewed:buildWorkCharge({...options,usage:[]})}),/revisado/);
  const items=[{id:1,obra_id:1,desde:'2026-11-01',hasta:'2026-11-30'},{id:2,obra_id:1,desde:'2026-10-01',hasta:'2026-10-31'},{id:3,obra_id:2,desde:'2026-11-01',hasta:'2026-11-30'}];
  assert.deepEqual(overlappingCharges(items,1,'2026-11-15','2026-12-15').map(x=>x.id),[1]);
  assert.deepEqual(overlappingCharges(items,1,'2026-11-15','2026-12-15',1),[]);
});
test('el historial distingue borrador, emisión y edición con el cambio de total',async()=>{
  const {addChargeEvent,draftChargeRow}=await import('./equipmentWorkChargeStore.js');
  const rows=[],db={from:()=>({insert:async r=>{rows.push(r);return {error:null}}})};
  assert.equal(draftChargeRow({company:'TEST',work:{id:1,nombre:'Obra A'},from:'2026-11-01',through:'2026-11-30',total:10,adjustments:{}}).documento,null);
  assert.equal((await addChargeEvent(db,{item:{id:1,empresa:'TEST',estado:'borrador',total:10}})).tipo,'borrador');
  assert.equal((await addChargeEvent(db,{item:{id:1,empresa:'TEST',estado:'emitido',total:1000},previous:{estado:'borrador',total:10}})).tipo,'emitido');
  const edited=await addChargeEvent(db,{item:{id:1,empresa:'TEST',estado:'emitido',total:750},previous:{estado:'emitido',total:1000},user:{name:'Ana'}});
  assert.deepEqual([edited.tipo,edited.detalle,rows[2].autor_nombre],['editado','Total: $1.000 → $750','Ana']);
});
