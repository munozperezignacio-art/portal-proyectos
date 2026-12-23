import test from 'node:test';
import assert from 'node:assert/strict';
import {allocationCause,allocationInbox,monthStrip} from './allocationInbox.js';

const row=(id,worker,fecha,extra={})=>({id,trabajador_id:worker,fecha,estado:'Pendiente',origen:'Asistencia',costo_detalle:{listo:true,total:50000},...extra});
const rows=[
  row(1,1,'2026-12-01',{estado:'Aprobada',costo_total:60000}),
  row(2,1,'2026-12-02',{origen:'Sin asistencia'}),
  row(3,1,'2026-12-03',{origen:'Sin asistencia',costo_detalle:{listo:false,motivo:'Revise la ficha'}}),
  row(4,2,'2026-12-02',{costo_detalle:{listo:false,motivo:'Revise la ficha'}}),
  row(5,2,'2026-12-03',{origen:'Múltiples obras'}),
  row(6,3,'2026-12-02',{origen:'Sin asistencia',costo_detalle:{listo:true,total:90000}}),
  row(7,3,'2026-12-30',{origen:'Sin asistencia'}),
  row(8,3,'2026-12-01',{estado:'Sin cargo'}),
];

test('la causa sale del origen y, con asistencia, de la ficha',()=>{
  assert.deepEqual(rows.slice(1,5).map(allocationCause),['sin_marcaje','sin_marcaje','ficha','varias']);
  assert.equal(allocationCause(row(9,1,'2026-12-04')),'otros');
});

test('agrupa pendientes hasta hoy por causa y trabajador, con montos estimados',()=>{
  const inbox=allocationInbox(rows,{today:'2026-12-23',workerName:id=>`T${id}`});
  assert.deepEqual(inbox.charged,{days:1,amount:60000});
  assert.equal(inbox.noCharge.days,1);
  assert.equal(inbox.future,1);
  assert.deepEqual(inbox.pending,{days:5,amount:190000,unknown:2,workers:3});
  const missing=inbox.causes.sin_marcaje;
  assert.equal(missing.days,3);
  assert.deepEqual(missing.workers.map(w=>[w.name,w.days,w.amount,w.unknown,w.incomplete]),[['T3',1,90000,0,false],['T1',2,50000,1,true]]);
  assert.deepEqual(missing.workers[1].rows.map(r=>r.id),[2,3]);
  assert.equal(inbox.causes.ficha.workers[0].reason,'Revise la ficha');
  assert.equal(inbox.causes.varias.days,1);
});

test('la tira del mes marca un estado por día',()=>{
  const strip=monthStrip('2026-12',rows.filter(r=>r.trabajador_id===1),'2026-12-23');
  assert.equal(strip.length,31);
  assert.deepEqual(strip.slice(0,6).map(d=>d.state),['cargado','pendiente','pendiente','vacio','finde','finde']);
  assert.equal(strip[23].state,'futuro');
});
