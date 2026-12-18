import test from 'node:test';
import assert from 'node:assert/strict';
import {productionAdvice} from './productionAdvice.js';
const input={cutoff:'2026-10-09',baselineFinish:'2026-10-16',parts:[{id:1,partida:'Pilotes',unidad:'UND',quantity:100,start:'2026-10-01',finish:'2026-10-16',actualCost:1000}],reports:[{partida_id:1,partida:'Pilotes',fecha:'2026-10-05',cantidad:10},{partida_id:1,fecha:'2026-10-09',cantidad:10}],costs:[{fecha:'2026-10-09',tipo_costo:'Equipos',monto:1000}]};
test('actionable daily target uses quantities and working days, not mixed units',()=>{
 const a=productionAdvice(input),r=a.rows[0];assert.equal(r.remaining,80);assert.equal(r.basis,'mixto');assert.ok(r.pace>2.8&&r.pace<100/12);assert.equal(r.required,16);assert.ok(Math.abs(r.increase-(16/r.pace-1)*100)<1e-9);assert.equal(r.unitCost,50);assert.equal(r.status,'unreachable');assert.equal(a.availableDays,5);assert.equal(a.costDrivers[0].amount,1000);
});
test('future reports excluded, holiday reduces available days, no history falls back to the schedule',()=>{
 const a=productionAdvice({...input,holidays:['2026-10-12'],reports:[{partida_id:1,fecha:'2026-10-20',cantidad:100}]});
 assert.equal(a.rows[0].remaining,100);assert.equal(a.rows[0].basis,'plan');assert.equal(a.rows[0].pace,100/11);assert.equal(a.rows[0].required,25);assert.ok(a.rows[0].finishAtPace);
 const none=productionAdvice({...input,parts:[{...input.parts[0],finish:''}],baselineFinish:'',reports:[]});
 assert.equal(none.rows[0].finishAtPace,null);assert.ok(none.rows[0].issue);
});
test('cost loading failures suppress both unit costs and cost rankings',()=>{
 const a=productionAdvice({...input,costError:'missing ledger'});assert.deepEqual(a.costDrivers,[]);assert.equal(a.rows[0].unitCost,null);
});
test('own deadline is honored and reporting on non-working days counts',()=>{
 const a=productionAdvice({...input,cutoff:'2026-10-10',parts:[{...input.parts[0],finish:'2026-10-09'}],reports:[...input.reports,{partida_id:1,fecha:'2026-10-10',cantidad:5}]});
 assert.equal(a.rows[0].completed,25);assert.equal(a.rows[0].days,0);assert.equal(a.rows[0].status,'deadline');assert.ok(a.recentDates.includes('2026-10-10'));
});
test('un aumento sobre la mejor jornada y el plan se informa como plazo inalcanzable; uno alcanzable, como porcentaje',()=>{
 const hard=productionAdvice(input).rows[0];assert.equal(hard.status,'unreachable');assert.ok(hard.required>hard.bestDay);
 const easy=productionAdvice({...input,baselineFinish:'2026-10-28',parts:[{...input.parts[0],start:'2026-10-08',finish:'2026-10-28'}],reports:[{partida_id:1,fecha:'2026-10-08',cantidad:6},{partida_id:1,fecha:'2026-10-09',cantidad:6}]}).rows[0];
 assert.equal(easy.status,'accelerate');assert.ok(easy.increase>0&&easy.increase<30);
});
