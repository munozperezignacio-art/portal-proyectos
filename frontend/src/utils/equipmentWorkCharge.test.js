import test from 'node:test';
import assert from 'node:assert/strict';
import {buildWorkCharge,equivalentDays,reviewWorkCharge,readWorkCharge} from './equipmentWorkCharge.js';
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
test('falla exige confirmación explícita y permite no descontar',()=>{
  const r=buildWorkCharge({...options,usage:[row(1,'2026-11-02',2)],failures:[row(9,'2026-11-02',0,{descripcion:'Falla hidráulica'})]});
  assert.throws(()=>reviewWorkCharge(r,{}),/Confirma/);
  assert.equal(reviewWorkCharge(r,{'1:2026-11-02':{confirmed:true}}).total,100000);
  assert.equal(reviewWorkCharge(r,{'1:2026-11-02':{confirmed:true,discount:25}}).total,75000);
  assert.equal(r.total,100000);
});
test('cero horas sigue sin cargo, cambios de tarifa requieren motivo, descuento acotado',()=>{
  const r=buildWorkCharge({...options,usage:[row(1,'2026-11-02',0)]});assert.equal(reviewWorkCharge(r,{}).total,0);
  assert.throws(()=>reviewWorkCharge(r,{'1:2026-11-02':{rate:999}}),/motivo/);
  assert.throws(()=>reviewWorkCharge(r,{'1:2026-11-02':{discount:50}}),/inválido/);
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
test('falla declarada en reporte requiere confirmación aunque falte el evento vinculado',()=>{
  const r=buildWorkCharge({...options,usage:[row(1,'2026-11-02',2,{reporte_datos:{hubo_falla:true,descripcion:'Falla declarada'}})]});
  assert.equal(r.daily[0].comments,'Falla declarada');assert.throws(()=>reviewWorkCharge(r,{}),/Confirma/);
});
test('Excel con logo mantiene XML válido, fechas numéricas y notas completas',async()=>{
  const r=reviewWorkCharge(buildWorkCharge({...options,usage:[row(1,'2026-11-02',2)]}),{});
  const zip=await JSZip.loadAsync(await workChargeExcelBytes(r,new Uint8Array([255,216,255,217])));
  const types=await zip.file('[Content_Types].xml').async('string');
  assert.equal((types.match(/Extension="jpeg"/g)||[]).length,1);
  const wb=workChargeWorkbook(XLSX,r);assert.equal(wb.Sheets.DETALLES.A2.t,'n');assert.equal(wb.Sheets.DETALLES.A2.z,'dd/mm/yyyy');
  assert.ok(wb.Sheets['CARGO A OBRA']['!merges'].some(m=>m.s.r===11&&m.s.c===1&&m.e.c===4));
});
