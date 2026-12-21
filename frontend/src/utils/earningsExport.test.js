import test from 'node:test';import assert from 'node:assert/strict';
import X from 'xlsx-js-style';
import {earningForExport,earningOverlaps} from './earningPeriod.js';
import {loadEarningsExport} from './earningsExport.js';
import {loncoWorkbook} from './loncoWorkbook.js';
const worker={id:1,nombre:'Prueba',rut:'1-9'},from='2026-10-21',to='2026-11-20';
test('21-20 includes both full monthly allocations and overlapping ranges exactly once',()=>{
 const allocations=['2026-10','2026-11','2026-10-01/2026-12-31','2026-09'].map(date=>({date,worker,name:'Bono',amount:30000,work:'Lonco'}));
 const earnings=allocations.map(h=>earningForExport(h,[],from,to)).filter(Boolean);assert.equal(earnings.length,3);assert.equal(earnings.reduce((s,h)=>s+h.amount,0),90000);
 const book=loncoWorkbook(X,'2026-11',[worker],[],earnings,from,to);assert.equal(book.Sheets.RESUMEN.H6.v,90000);assert.match(book.Sheets.RESUMEN.I6.v,/2026-10-01/);
 const reopened=X.read(X.write(book,{type:'buffer',bookType:'xlsx'}),{type:'buffer'});assert.equal(reopened.Sheets.RESUMEN.H6.v,90000);
 assert.equal(earningOverlaps('2026-11-21',from,to),false);
});
test('obra earnings pay only days worked on that work: unique PRESENT days ÷ business days of the vigencia',()=>{
 const marks=[['2026-11-23','PRESENTE',32],['2026-11-24','PRESENTE',32],['2026-11-24','PRESENTE',32],['2026-11-25','AUSENTE',32],['2026-11-26','PRESENTE',84]].map(([fecha_marcacion,asistencia,obra_id])=>({fecha_marcacion,asistencia,obra_id,rut:'19'}));
 const h={date:'2026-11-23/2026-11-27',worker,name:'Bono',amount:50000,workId:32};
 const out=earningForExport(h,marks,'2026-11-21','2026-12-20');
 assert.equal(out.amount,20000);assert.match(out.note,/2\/5 días hábiles/);
 assert.equal(earningForExport({...h,proportional:false},marks,'2026-11-21','2026-12-20').amount,20000,'being assigned is not enough');
 assert.equal(earningForExport(h,[],'2026-11-21','2026-12-20').amount,0);
});
test('a bono assigned to one work pays nothing when every day was worked on another work',()=>{
 const days=['2026-11-23','2026-11-24','2026-11-25','2026-11-26','2026-11-27','2026-11-30','2026-12-01','2026-12-02','2026-12-03','2026-12-04'];
 const marks=days.map(fecha_marcacion=>({fecha_marcacion,asistencia:'PRESENTE',obra_id:2,rut:'1-9'}));
 const h={date:'2026-11-21/2026-12-28',worker,name:'Bono Meta',amount:180000,workId:1};
 assert.equal(earningForExport(h,marks,'2026-11-21','2026-12-20').amount,0);
 // 24 business days (Dec 8 and Dec 25 are holidays); 10 worked on work 2 → 180000 × 10/24.
 assert.equal(earningForExport({...h,workId:2},marks,'2026-11-21','2026-12-20').amount,75000);
 assert.match(earningForExport({...h,workId:2},marks,'2026-11-21','2026-12-20').note,/10\/24/);
});
test('split downloads add up to the share earned in the whole vigencia and never exceed the amount',()=>{
 const marks=['2026-11-23','2026-11-24','2026-11-25','2026-11-26','2026-11-27','2026-11-28'].map(fecha_marcacion=>({fecha_marcacion,asistencia:'PRESENTE',obra_id:32,rut:'19'}));
 const h={date:'2026-11-23/2026-11-27',worker,name:'Bono',amount:50000,workId:32};
 assert.equal(earningForExport(h,marks,'2026-11-21','2026-11-25').amount+earningForExport(h,marks,'2026-11-26','2026-12-20').amount,50000);
 assert.equal(earningForExport({...h,date:'2026-11-23/2026-11-28'},marks,'2026-11-01','2026-11-30').amount,50000,'Saturday work cannot exceed 100%');
});
test('loader keeps long overlapping assignments and scopes works/workers before export',async()=>{
 const rows=[{obra_id:32,trabajador_id:1,periodo:'2026-12',referencia:'2026-10-01/2026-12-31',monto:100,concepto:'Largo',maestro_personal:worker,obras:{nombre:'Lonco'}},{obra_id:84,trabajador_id:2,periodo:'2026-11',referencia:'2026-11',monto:900,concepto:'Otro'}];
 const db={from(table){let filters=[];const q={select:()=>q,eq:(k,v)=>{if(k!=='empresa')filters.push(r=>String(r[k])===String(v));return q;},gte:(k,v)=>{filters.push(r=>r[k]>=v);return q;},lte:(k,v)=>{filters.push(r=>r[k]<=v);return q;},in:(k,v)=>{filters.push(r=>v.map(String).includes(String(r[k])));return q;},order:()=>q,range:async(a,b)=>({data:(table==='rrhh_haberes_obra'?rows:[]).filter(r=>filters.every(f=>f(r))).slice(a,b+1)})};return q;}};
 const result=await loadEarningsExport(db,{empresa:'TEST',workers:[worker],workIds:['32'],workerIds:['1'],from,to});assert.equal(result.earnings.length,1);assert.equal(result.earnings[0].amount,0,'no marks on the work, no payment');assert.match(result.earnings[0].note,/0\/\d+ días hábiles/);
});
test('configured personal monthly allocations export full or worked days over business days, one per month',async()=>{
 const allocations=[{nombre:'Fijo',monto:200000,desde:'2026-10',calculo:'completo'},{nombre:'Variable',monto:300000,desde:'2026-10',calculo:'marcajes'}];
 const marks=['2026-10-10','2026-10-22','2026-10-22','2026-11-02','2026-11-21','2026-11-22'].map(fecha_marcacion=>({id:1,rut:'19',asistencia:'PRESENTE',fecha_marcacion}));
 const bounds={};
 const db={from(table){const q={select:()=>q,eq:()=>q,in:()=>q,gte:(key,value)=>{if(table==='asistencia_personal')bounds.from=value;return q;},lte:(key,value)=>{if(table==='asistencia_personal')bounds.to=value;return q;},order:()=>q,range:async()=>({data:table==='maestro_personal_asignaciones'?[{id:1,otras_asignaciones:allocations}]:table==='asistencia_personal'?marks:[]})};return q;}};
 const result=await loadEarningsExport(db,{empresa:'TEST',workers:[worker],workIds:['32'],workerIds:['1'],from,to});
 assert.deepEqual(bounds,{from:'2026-10-21',to:'2026-11-20'});
 // 21/10–20/11 is one payroll month: 23 business days, 2 worked (22/10 and 02/11).
 assert.equal(result.earnings.length,2);assert.equal(result.earnings.reduce((s,h)=>s+h.amount,0),226087);
 assert.deepEqual(result.earnings.filter(h=>h.proportional).map(h=>h.amount),[26087]);
 assert.match(result.earnings.find(h=>h.proportional).note,/2\/23 días hábiles/);
 const book=loncoWorkbook(X,'2026-11',[worker],result.marks,result.earnings,from,to);
 const reopened=X.read(X.write(book,{type:'buffer',bookType:'xlsx'}),{type:'buffer'});
 assert.equal(reopened.Sheets.RESUMEN.H6.v,226087);
 assert.equal(earningForExport({worker,date:'2026-11',name:'Vacío',amount:300000,proportional:true,calculation:'monthly_marks'},[],from,to).amount,0);
});
test('a 21-to-20 download is one payroll month: full attendance pays the monthly amount once',async()=>{
 const days=['23','24','25','26','27','30'].map(d=>'2026-11-'+d).concat(['01','02','03','04','07','09','10','11','14','15','16','17','18'].map(d=>'2026-12-'+d));
 const marks=days.map(fecha_marcacion=>({id:1,rut:'19',asistencia:'PRESENTE',fecha_marcacion}));
 const db={from(table){const q={select:()=>q,eq:()=>q,in:()=>q,gte:()=>q,lte:()=>q,order:()=>q,range:async()=>({data:table==='maestro_personal_asignaciones'?[{id:1,otras_asignaciones:[{nombre:'Bono trato',monto:200000,desde:'2026-06',calculo:'marcajes'}]}]:table==='asistencia_personal'?marks:[]})};return q;}};
 const {earnings}=await loadEarningsExport(db,{empresa:'TEST',workers:[worker],workIds:['32'],workerIds:['1'],from:'2026-11-21',to:'2026-12-20'});
 assert.equal(earnings.length,1);assert.equal(earnings[0].amount,200000);assert.match(earnings[0].note,/19\/19 días hábiles/);
 const half=await loadEarningsExport(db,{empresa:'TEST',workers:[worker],workIds:['32'],workerIds:['1'],from:'2026-11-21',to:'2026-12-04'});
 assert.equal(half.earnings[0].amount,Math.round(200000*10/19),'a shorter download pays only its days of the payroll month');
});
test('monthly marks use business days of the month, capped at the full amount',()=>{
 const h={worker,date:'2026-10',name:'Mensual',amount:310000,proportional:true,calculation:'monthly_marks'};
 const marks=Array.from({length:31},(_,i)=>({rut:'19',asistencia:'PRESENTE',fecha_marcacion:`2026-10-${String(i+1).padStart(2,'0')}`}));
 assert.equal(earningForExport(h,marks,'2026-10-01','2026-10-31').amount,310000);
 assert.equal(earningForExport(h,marks,'2026-10-21','2026-10-31').amount,162381);
 assert.match(earningForExport(h,marks,'2026-10-21','2026-10-31').note,/11\/21/);
 assert.equal(earningForExport(h,marks.slice(0,2),'2026-10-21','2026-10-31').amount,0);
});
