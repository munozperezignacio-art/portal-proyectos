import test from 'node:test';
import assert from 'node:assert/strict';
import {actualCostAt} from '../supabase/functions/sincronizar-trello/costSource.mjs';
import {calculatePilotSnapshot} from '../supabase/functions/sincronizar-trello/source.mjs';
import {readFileSync} from 'node:fs';
test('server calculation stays identical to Statistics helpers',()=>{
 for(const file of ['costControl','budgetMargin'])assert.equal(readFileSync(`frontend/src/utils/${file}.js`,'utf8'),readFileSync(`supabase/functions/sincronizar-trello/${file}.mjs`,'utf8'));
});
test('costs include invoices, reconciled payroll, maintenance and machinery once at cutoff',()=>{
 const data={costs:[{monto:100,fecha:'2026-11-01'},{monto:999,factura_documento_id:1},{monto:900,fecha_costo:'2026-12-01'}],invoices:[{monto_neto:200,fecha_emision:'2026-11-01'}],payroll:[{nomina_item_id:1,monto_real:999},{monto_real:50,fecha:'2026-11-01'}],labor:[{nomina_item_id:1,monto_real:300,fecha:'2026-11-01'}],maintenance:[{costo:20,fecha:'2026-11-01'}],charges:[{monto:30,fecha:'2026-11-01'},{monto:999,fecha:'2026-11-01',pendiente_obra:true}]};
 assert.equal(actualCostAt(data,'2026-11-06'),700);
 assert.throws(()=>actualCostAt({...data,charges:[{fecha:'2026-11-01',monto:null}]},'2026-11-06'),/tarifas/);
});
test('CPI uses earned cost with budget margin, not sale divided by cost',()=>{
 const work={id:32,empresa:'EMINSG',nombre:'Test',fecha_inicio_real:'2026-11-02',margen_presupuestado_pct:20};
 const parts=[{partida:'A',cantidad_presupuestada:100,costo_por_dia:10,rendimiento_meta:10}];
 const reports=[{partida:'A',cantidad:50,created_at:'2026-11-03'}];
 assert.equal(calculatePilotSnapshot(work,parts,reports,'2026-11-06',400).cpi,1);
 assert.equal(calculatePilotSnapshot(work,parts,reports,'2026-11-06',0).cpi,null);
 assert.equal(calculatePilotSnapshot({...work,margen_presupuestado_pct:null},parts,reports,'2026-11-06',400).cpi,null);
});
