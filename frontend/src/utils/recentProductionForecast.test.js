import test from 'node:test';
import assert from 'node:assert/strict';
import {recentProductionForecast,forecastBacktest,forecastEvolution} from './recentProductionForecast.js';
import {forecastModel} from './forecastModel.js';
const part={id:1,partida:'A',unidad:'UND',quantity:100,start:'2026-10-01'};
const input={cutoff:'2026-10-09',parts:[part],reports:[{partida_id:1,fecha:'2026-10-05',cantidad:10},{partida_id:1,fecha:'2026-10-09',cantidad:10}]};
test('accumulated reports are spread over the days they cover; 5-day pace stays informative',()=>{
 const r=recentProductionForecast(input),row=r.rows[0];
 assert.equal(row.pace,4);assert.equal(row.remaining,80);
 // 10 u. cubren 01, 02 y 05/10; 10 u. cubren 06 a 09/10 → 7 jornadas con evidencia.
 assert.equal(row.historyDays,7);assert.ok(row.historyRate>2.5&&row.historyRate<3.34);
 assert.equal(row.basis,'historial-corto');assert.equal(row.rate,row.historyRate);
 const global=forecastModel({...input,productionParts:input.parts,actualProgress:20,plannedProgress:50,baselineFinish:'2026-10-16'});assert.equal(global.finish,r.finish);
});
test('the forecast range brackets the likely finish',()=>{
 const {finishRange}=recentProductionForecast(input);
 assert.ok(finishRange.optimistic<finishRange.likely&&finishRange.likely<finishRange.pessimistic);
});
test('plan rate is blended by evidence and dominates with no history',()=>{
 const planned={...part,finish:'2026-10-16',rendimiento:10};
 const blended=recentProductionForecast({...input,parts:[planned]}).rows[0];
 assert.equal(blended.basis,'mixto');assert.ok(blended.rate>blended.historyRate&&blended.rate<10);
 const none=recentProductionForecast({...input,reports:[],parts:[planned]}).rows[0];
 assert.equal(none.basis,'plan');assert.equal(none.rate,10);
});
test('weekend reports from another activity do not alter denominator',()=>{
 const r=recentProductionForecast({...input,cutoff:'2026-10-10',reports:[...input.reports,{partida_id:2,fecha:'2026-10-10',cantidad:500}]});assert.equal(r.rows[0].pace,4);
});
test('missing production never blocks the global finish',()=>{
 const r=recentProductionForecast({...input,parts:[part,{...part,id:2,partida:'B'}]});
 assert.ok(r.finish);assert.equal(r.unresolved.length,1);assert.equal(r.unresolved[0].name,'B');
 const assumed=recentProductionForecast({...input,baselineFinish:'2026-10-30',parts:[part,{...part,id:2,partida:'B'}]});
 assert.equal(assumed.rows[1].basis,'supuesto');assert.equal(assumed.rows[1].finish,'2026-10-30');assert.equal(assumed.unresolved.length,0);assert.equal(assumed.confidence,'baja');
});
test('future activities use explicit daily plan and respect start, FS predecessor and holiday',()=>{
 const r=recentProductionForecast({...input,parts:[part,{id:2,partida:'B',quantity:20,start:'2026-10-12',rendimiento:10,predecesora:'A'}],holidays:['2026-11-09']});
 assert.equal(r.rows[1].basis,'plan');assert.equal(r.rows[1].forecastStart,shiftDay(r.rows[0].finish));assert.equal(r.finish,r.rows[1].finish);
});
function shiftDay(date){let d=new Date(`${date}T12:00:00Z`);do{d=new Date(d.getTime()+86400000);}while([0,6].includes(d.getUTCDay())||d.toISOString().slice(0,10)==='2026-11-09');return d.toISOString().slice(0,10);}
test('circular and missing dependencies are ignored with a warning instead of blocking',()=>{
 for(const predecessor of ['Missing','A']){const r=recentProductionForecast({...input,parts:[{...part,predecesora:predecessor}]});assert.ok(r.finish);assert.equal(r.warnings.length,1);}
});
test('partial windows expose sample count and exclude future reports',()=>{
 const r=recentProductionForecast({...input,parts:[{...part,start:'2026-10-08'}],reports:[{partida_id:1,fecha:'2026-10-09',cantidad:10},{partida_id:1,fecha:'2026-10-20',cantidad:90}]});assert.equal(r.rows[0].recentDates.length,2);assert.equal(r.rows[0].pace,5);assert.equal(r.rows[0].completed,10);
});
test('SS uses actual predecessor start; invalid quantities are excluded, not blocking',()=>{
 const r=recentProductionForecast({...input,parts:[part,{id:2,partida:'B',quantity:10,start:'2026-10-12',rendimiento:10,predecesora:'A',tipo_relacion:'SS',desfase_dias:2}]});
 assert.equal(r.rows[1].forecastStart,'2026-10-12');
 const z=recentProductionForecast({...input,parts:[part,{...part,id:3,partida:'Z',quantity:0}]});
 assert.ok(z.finish);assert.deepEqual(z.excluded.map(x=>x.name),['Z']);
 assert.equal(recentProductionForecast({...input,parts:[{...part,quantity:0}]}).finish,null);
});
test('days without work are excluded from history and future',()=>{
 const base=recentProductionForecast(input).rows[0];
 const idle=recentProductionForecast({...input,idleDays:[{fecha:'2026-10-07'},{fecha:'2026-10-08',partida_id:1},{fecha:'2026-10-06',partida_id:99}]}).rows[0];
 assert.ok(idle.historyRate>base.historyRate);assert.equal(idle.historyDays,5);
});
test('partidas in progress without recent reports are flagged',()=>{
 const r=recentProductionForecast({...input,cutoff:'2026-10-30'});
 assert.equal(r.rows[0].staleDays,15);assert.equal(r.stale.length,1);assert.equal(r.rows[0].confidence,'baja');
});
const longReports=[];for(let i=0;i<60;i++){const d=new Date(Date.UTC(2026,8,1)+i*86400000).toISOString().slice(0,10);const wd=new Date(`${d}T12:00:00Z`).getUTCDay();if(wd%6&&i%3===0)longReports.push({partida_id:1,fecha:d,cantidad:3});}
test('backtest compares the new and the previous method against actual progress',()=>{
 const b=forecastBacktest({parts:[{...part,quantity:500,start:'2026-09-01'}],reports:longReports,cutoff:'2026-10-30',weeksBack:[2,4,52]});
 assert.equal(b.length,2);
 for(const item of b){assert.equal(item.actualPct,longReports.reduce((s,r)=>s+r.cantidad,0)/5);assert.ok(item.errorPts<=item.legacyErrorPts);}
});
test('evolution recomputes the forecast at weekly cutoffs with past data only',()=>{
 const e=forecastEvolution({parts:[{...part,quantity:500,start:'2026-09-01'}],reports:longReports,cutoff:'2026-10-30',weeks:4});
 assert.deepEqual(e.map(p=>p.cutoff),['2026-10-02','2026-10-09','2026-10-16','2026-10-23','2026-10-30']);
 assert.ok(e.every(p=>p.finish&&p.optimistic<=p.finish&&p.finish<=p.pessimistic));
});
