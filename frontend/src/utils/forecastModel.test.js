import test from 'node:test';
import assert from 'node:assert/strict';
import { forecastModel } from './forecastModel.js';
const input={cutoff:'2026-10-15',baselineFinish:'2026-11-10',actualProgress:25,plannedProgress:40,actualCost:200000,costBudget:1000000,holidays:['2026-11-02']};

test('connecting partida forecasts does not discard the remaining personnel estimate',()=>{
 const m=forecastModel({...input,futureCosts:[{fecha:'2026-10-16',monto:20000,categoria_proyeccion:'Costos proyectados de partidas'}]});
 assert.equal(m.baseCost,800000);assert.equal(m.cashflow.reduce((s,c)=>s+c.amount,0),600000);
});
test('plazo cubre producción real pendiente y no solamente la programada',()=>{
 const r=forecastModel({...input,cutoff:'2026-10-19',baselineFinish:'2026-10-30',holidays:[],actualProgress:25,plannedProgress:50});
 assert.equal(r.duration,27); // 9 jornadas * 75% / 50% / SPI 0,5
 assert.equal(forecastModel({...input,plannedProgress:100}).finish,null);
});
test('no actual costs or loading error means unknown cost, not zero overrun',()=>{
  for(const changes of [{actualCost:0},{costError:'Falló carga'}]) {
    const m=forecastModel({...input,...changes});assert.equal(m.baseCost,null);assert.equal(m.overrun,null);assert.equal(m.cpi,null);assert.deepEqual(m.cashflow,[]);
  }
});
test('CPI and EAC use cost budget, cost records and progress; conserve remaining flow',()=>{
  const m=forecastModel(input);assert.equal(m.cpi,1.25);assert.equal(m.baseCost,800000);assert.equal(m.cashflow.reduce((s,r)=>s+r.amount,0),600000);assert.ok(m.cashflow.every(r=>/^2026-\d{2}$/.test(r.month)));assert.equal(m.scenarios.length,1);
});
test('honors holidays and no arbitrary favorable/adverse factors',()=>{
  const m=forecastModel({...input,holidays:['2026-11-20']}), other=forecastModel({...input,holidays:['2026-01-01']});assert.notEqual(m.finish,other.finish);assert.equal(m.spi,0.625);
});
test('missing schedule and expired baseline have precise reasons; incomplete calendar keeps reference date',()=>{
  assert.equal(forecastModel({...input,plannedProgress:0}).finish,null);
  assert.equal(forecastModel({...input,baselineFinish:'2026-10-01'}).finish,null);
  const m=forecastModel({...input,baselineFinish:'2027-02-01'});assert.ok(m.finish>='2027-02-01');assert.ok(m.calendarWarning.includes('2027'));assert.ok(m.cashflow.length>0);assert.ok(m.delay>0);
});
test('time forecast remains available without any monetary inputs, including a future calendar year',()=>{
 const m=forecastModel({...input,baselineFinish:'2026-12-28',actualProgress:27.7,plannedProgress:43.9,actualCost:0,costBudget:0});
 assert.ok(m.finish);assert.ok(m.delay>0);assert.equal(m.baseCost,null);assert.equal(m.overrun,null);assert.ok(m.costWarning);assert.deepEqual(m.cashflow,[]);assert.equal(m.scenarios[0].finish,m.finish);
});
test('cost extrapolation needs actual costs and progress, not a sales or cost budget substitute',()=>{
 const m=forecastModel({...input,costBudget:0});assert.equal(m.baseCost,800000);assert.equal(m.cpi,null);assert.equal(m.overrun,null);assert.equal(m.cashflow.reduce((s,r)=>s+r.amount,0),600000);
});

const scenario={cutoff:'2026-12-18',baselineFinish:'2026-12-31',actualProgress:30,plannedProgress:60,actualCost:3000000,costBudget:9000000,holidays:[],
 productionParts:[{id:1,partida:'Pilas',unidad:'UND',quantity:100,rendimiento_meta:10}],
 reports:[14,15,16,17,18].map(d=>({partida_id:1,partida:'Pilas',fecha:`2026-12-${d}`,cantidad:6})),futureCosts:[]};
test('mano de obra futura se proyecta por jornadas: menor rendimiento futuro encarece el término',()=>{
 const base=forecastModel({...scenario,laborActual:2000000,laborStart:'2026-12-14'});
 // 5 jornadas pagadas → 400.000/día; lo no laboral (1.000.000) se proyecta por avance.
 assert.equal(base.costBreakdown.laborDaily,400000);
 assert.equal(base.baseCost,Math.round(3000000+400000*base.duration+1000000*0.7/0.3));
 const slow=forecastModel({...scenario,laborActual:2000000,laborStart:'2026-12-14',rateOverrides:{1:2}});
 assert.equal(slow.duration,35);assert.ok(slow.finish>base.finish);assert.ok(slow.baseCost>base.baseCost);
 const plan=forecastModel({...scenario,laborActual:2000000,laborStart:'2026-12-14',rateMode:'plan'});
 assert.equal(plan.duration,7);assert.ok(plan.baseCost<base.baseCost);
});
test('tarifas de maquinaria faltantes avisan pero no anulan el costo; un error de carga sí',()=>{
 const gaps=forecastModel({...scenario,costGaps:'1 jornada sin tarifa',futureCosts:[{fecha:'2026-12-21',monto:null,categoria_proyeccion:'Uso diario de maquinaria'},{fecha:'2026-12-22',monto:50000,categoria_proyeccion:'Uso diario de maquinaria'}]});
 assert.ok(gaps.baseCost>0);assert.equal(gaps.costBreakdown.futureMachinery,50000);assert.equal(gaps.costNotices.length,2);
 const failed=forecastModel({...scenario,costError:'sin conexión'});
 assert.equal(failed.baseCost,null);assert.match(failed.costWarning,/sin conexión/);assert.ok(failed.finish);
});
