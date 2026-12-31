import test from 'node:test';import assert from 'node:assert/strict';
import {machineryCostControl,costState,costTotals} from './costControl.js';
import {forecastModel} from './forecastModel.js';
const period={id:1,equipo_id:1,obra_id:10,desde:'2026-10-09',tarifa:100};
const input={periods:[period],obraId:10,obraName:'A',end:'2026-10-14',cutoff:'2026-10-13',holidays:['2026-10-12']};
test('workdays automatically accrue; weekends and holidays require a report; never duplicate a day',()=>{
 const rows=machineryCostControl({...input,reports:[{id:1,equipo_id:1,fecha:'2026-10-10',obra_nombre:'A',monto:100},{id:2,equipo_id:1,fecha:'2026-10-13',obra_nombre:'A',monto:100}]});
 assert.deepEqual(rows.map(r=>r.fecha),['2026-10-14','2026-10-13','2026-10-10','2026-10-09']);
 assert.equal(costTotals(rows,input.cutoff).incurrido,300);assert.equal(costTotals(rows,input.cutoff).proyectado,100);
});
test('confirmation replaces amount and state, no use removes only selected work, retirement affects its own period',()=>{
 const rows=machineryCostControl({...input,decisions:[{equipo_id:1,obra_id:10,fecha:'2026-10-09',tipo:'confirmar',monto:80},{equipo_id:1,obra_id:10,fecha:'2026-10-13',tipo:'no_uso'},{equipo_id:1,obra_id:10,periodo_id:1,fecha:'2026-10-14',tipo:'retiro'}]});
 assert.equal(rows.length,1);assert.equal(rows[0].monto,80);assert.equal(rows[0].estado_costo,'confirmado');
 const restored=machineryCostControl({...input,decisions:[{equipo_id:1,obra_id:10,periodo_id:1,fecha:'2026-10-14',tipo:'restablecer'}]});assert.equal(restored.length,3);
});
test('report charge in another work replaces the default assignment, not both; report after retirement is evidence',()=>{
 const reports=[{equipo_id:1,fecha:'2026-10-13',obra_nombre:'B',monto:100}];
 assert.equal(machineryCostControl({...input,reports}).some(r=>r.fecha==='2026-10-13'),false);
 const b=machineryCostControl({...input,reports,obraId:20,obraName:'B',decisions:[{equipo_id:1,obra_id:10,fecha:'2026-10-13',tipo:'no_uso'}]});assert.equal(b.length,1);
 const retired=machineryCostControl({...input,reports:[{equipo_id:1,obra_nombre:'A',fecha:'2026-10-13',monto:100}],decisions:[{equipo_id:1,obra_id:10,periodo_id:1,fecha:'2026-10-13',tipo:'retiro'}]});assert.ok(retired.some(r=>r.fecha==='2026-10-13'));
});
test('future cost becomes pending at its date, and confirming never adds a second entry',()=>{
 const c={fecha_costo:'2026-10-14',monto:150,estado_costo:'proyectado'};assert.equal(costState(c,'2026-10-13'),'proyectado');assert.equal(costState(c,'2026-10-14'),'pendiente');
 assert.equal(costTotals([{...c,estado_costo:'confirmado'}],'2026-10-14').incurrido,150);
});
test('a tariff change does not restart retired equipment but a new assignment can restart it',()=>{
 const periods=[{...period,asignacion_id:1,hasta:'2026-10-13'},{...period,id:2,asignacion_id:1,desde:'2026-10-13',tarifa:200},{...period,id:3,asignacion_id:3,desde:'2026-10-14',tarifa:300}];
 const rows=machineryCostControl({...input,periods,decisions:[{equipo_id:1,obra_id:10,periodo_id:1,fecha:'2026-10-13',tipo:'retiro'}]});
 assert.equal(rows.some(r=>r.fecha==='2026-10-13'),false);assert.equal(rows.find(r=>r.fecha==='2026-10-14').monto,300);
});
test('equipment future replaces proportional equipment extrapolation',()=>{
 const r=forecastModel({cutoff:'2026-10-09',baselineFinish:'2026-10-16',actualProgress:50,plannedProgress:50,actualCost:300,machineryActual:100,futureCosts:[{fecha:'2026-10-12',categoria_proyeccion:'Uso diario de maquinaria',monto:50}],productionParts:[{id:1,partida:'A',quantity:100,start:'2026-10-01'}],reports:[{partida_id:1,fecha:'2026-10-09',cantidad:50}]});
 assert.equal(r.baseCost,550); // 300 accrued + 200 other remaining + 50 equipment, not 600+50
});

test('la maquinaria en UF posterior al último valor cargado se estima con ese último valor',()=>{
 const rows=machineryCostControl({periods:[{id:1,equipo_id:7,obra_id:10,desde:'2026-12-17',tarifa_uf:{valor:1,unidad:'UF/día',modalidad:'laborales'}}],reports:[],decisions:[],holidays:[],end:'2026-12-22',cutoff:'2026-12-18',obraId:10,obraName:'A',ufValues:[{fecha:'2026-12-17',valor:40000},{fecha:'2026-12-18',valor:40100}]});
 const by=Object.fromEntries(rows.map(r=>[r.fecha,r.monto]));
 assert.equal(by['2026-12-18'],40100);assert.equal(by['2026-12-21'],40100);assert.equal(by['2026-12-22'],40100);
});
test('equipment follows its crew: the newest assignment already in force wins, and its day reports weight the charge',async()=>{
 const {equipmentCrewOn,crewMachineryAllocations,applyMachineryAllocations,pendingMachineryAllocations}=await import('./costControl.js');
 const links=[{id:1,equipo_id:10,cuadrilla_id:4,desde:'2026-10-01'},{id:2,equipo_id:10,cuadrilla_id:5,desde:'2026-10-20'},{id:3,equipo_id:10,cuadrilla_id:null,desde:'2026-10-25'},{id:4,equipo_id:10,cuadrilla_id:4,desde:'2026-10-10'}];
 assert.equal(equipmentCrewOn(links,10,'2026-09-30'),null);assert.equal(equipmentCrewOn(links,10,'2026-10-05'),4);
 // La asignación 4 es la más reciente: desde el 10 rige sobre las anteriores.
 assert.equal(equipmentCrewOn(links,10,'2026-10-22'),4);assert.equal(equipmentCrewOn(links,11,'2026-10-22'),null);
 const parts=[{id:1,partida:'Pilas',cantidad_presupuestada:3,costo_por_dia:100},{id:2,partida:'Vigas',cantidad_presupuestada:1,costo_por_dia:100},{id:3,partida:'Sin precio',cantidad_presupuestada:0,costo_por_dia:0},{id:9,partida:'Título',es_titulo:true}];
 const reports=[{cuadrilla_id:4,partida_id:1,cantidad:2,created_at:'2026-10-21T15:00:00Z'},{cuadrilla_id:4,partida_id:null,partida:' vigas ',cantidad:1,created_at:'2026-10-22T02:30:00Z'},{cuadrilla_id:4,partida_id:1,cantidad:0,created_at:'2026-10-23T15:00:00Z'},{cuadrilla_id:4,partida_id:null,partida:'No existe',cantidad:1,created_at:'2026-10-26T15:00:00Z'},{cuadrilla_id:4,partida_id:1,cantidad:1,created_at:'2026-10-27T15:00:00Z'},{cuadrilla_id:4,partida_id:3,cantidad:1,created_at:'2026-10-27T15:00:00Z'},{cuadrilla_id:4,partida_id:3,cantidad:1,created_at:'2026-10-28T15:00:00Z'}];
 const rows=['21','23','26','27','28'].map(d=>({equipo_id:20,fecha:`2026-10-${d}`,monto:100001})).concat({equipo_id:21,fecha:'2026-10-21',monto:500});
 const auto=crewMachineryAllocations({rows,links:[{id:1,equipo_id:20,cuadrilla_id:4,desde:'2026-10-01'}],reports,parts});
 // El reporte de las 02:30 UTC del 22 es del 21 en Chile: ese día hay Pilas y Vigas.
 assert.deepEqual(auto.get('20:2026-10-21').distribucion,[{partida_id:1,partida:'Pilas',porcentaje:75},{partida_id:2,partida:'Vigas',porcentaje:25}]);
 assert.match(auto.get('20:2026-10-23').motivo,/no reportó avance/);assert.match(auto.get('20:2026-10-26').motivo,/sin vínculo único/);
 assert.match(auto.get('20:2026-10-27').motivo,/cantidad o precio/);assert.deepEqual(auto.get('20:2026-10-28').distribucion,[{partida_id:3,partida:'Sin precio',porcentaje:100}]);
 assert.match(auto.get('21:2026-10-21').motivo,/sin cuadrilla asignada/);
 const applied=applyMachineryAllocations(rows,[{equipo_id:20,fecha:'2026-10-28',version:2,distribucion:[{partida_id:2,partida:'Vigas',porcentaje:100}]}],auto);
 const day=applied.find(r=>r.fecha==='2026-10-21'&&r.equipo_id===20);
 assert.deepEqual(day.obra_liquidaciones_partidas.map(p=>p.monto_imputado),[75000.75,25000.25]);assert.equal(day.reparto_automatico,true);assert.equal(day.version_imputacion,0);
 const manual=applied.find(r=>r.fecha==='2026-10-28');assert.equal(manual.reparto_automatico,false);assert.equal(manual.obra_liquidaciones_partidas[0].partida,'Vigas');assert.equal(manual.version_imputacion,2);
 assert.deepEqual(pendingMachineryAllocations(applied,'2026-10-31').map(r=>`${r.equipo_id}:${r.fecha}`).sort(),['20:2026-10-23','20:2026-10-26','20:2026-10-27','21:2026-10-21']);
 assert.deepEqual(applyMachineryAllocations(rows,[]).map(r=>r.obra_liquidaciones_partidas.length),[0,0,0,0,0,0]);
 // Cruce con el reporte diario de maquinaria: 0 horas no trabajó; sin reporte solo frena a los equipos con reporte obligatorio.
 const link=[{id:1,equipo_id:20,cuadrilla_id:4,desde:'2026-10-01'}],dayRows=rows.filter(r=>r.equipo_id===20&&r.fecha==='2026-10-21');
 const cross=extra=>crewMachineryAllocations({rows:dayRows,links:link,reports,parts,...extra}).get('20:2026-10-21');
 assert.match(cross({usage:[{equipo_id:'20',fecha:'2026-10-21',horas_trabajadas:0}]}).motivo,/0 horas/);
 assert.ok(cross({usage:[{equipo_id:'20',fecha:'2026-10-21',horas_trabajadas:0},{equipo_id:20,fecha:'2026-10-21',horas_trabajadas:6}]}).distribucion);
 assert.ok(cross({usage:[{equipo_id:20,fecha:'2026-10-21',horas_trabajadas:null}],required:[20]}).distribucion);
 assert.match(cross({required:[20]}).motivo,/sin reporte de maquinaria/);
 assert.ok(cross({required:[21]}).distribucion);assert.ok(cross({usage:[{equipo_id:20,fecha:'2026-10-20',horas_trabajadas:0}]}).distribucion);
});
test('equipo con falla no se reparte solo y el cargo parcial conserva la tarifa completa',async()=>{
 const {holdFailedDays,applyMachineryAllocations}=await import('./costControl.js');
 const rows=[{equipo_id:20,fecha:'2026-10-13',monto:100},{equipo_id:20,fecha:'2026-10-14',monto:100},{equipo_id:21,fecha:'2026-10-13',monto:50}];
 const auto=new Map([['20:2026-10-13',{cuadrilla_id:4,distribucion:[{partida_id:1,partida:'Pilas',porcentaje:100}]}],['20:2026-10-14',{cuadrilla_id:4,distribucion:[{partida_id:1,partida:'Pilas',porcentaje:100}]}]]);
 const held=holdFailedDays(auto,rows,[{equipo_id:20,fecha:'2026-10-13'},{equipo_id:21,fecha:'2026-10-13T00:00:00'}]);
 assert.deepEqual(held.get('20:2026-10-13'),{cuadrilla_id:4,motivo:'presentó falla ese día'});
 assert.deepEqual(held.get('21:2026-10-13'),{motivo:'presentó falla ese día'});
 assert.ok(held.get('20:2026-10-14').distribucion);
 assert.ok(auto.get('20:2026-10-13').distribucion,'no modifica el mapa original');
 const {rentedWithMinimum}=await import('./costControl.js');
 // Una falla que no detuvo el equipo no retiene el cargo; con horas fuera de servicio sí.
 const light=holdFailedDays(auto,rows,[{equipo_id:20,fecha:'2026-10-13',detuvo_equipo:false,horas_fuera_servicio:0},{equipo_id:20,fecha:'2026-10-14',detuvo_equipo:false,horas_fuera_servicio:2}]);
 assert.ok(light.get('20:2026-10-13').distribucion);assert.equal(light.get('20:2026-10-14').motivo,'presentó falla ese día');
 // Un equipo arrendado con mínimo se carga solo aunque tenga falla o mantenimiento.
 const rented=holdFailedDays(auto,rows,[{equipo_id:20,fecha:'2026-10-13'},{equipo_id:21,fecha:'2026-10-13'}],[{equipo_id:20,fecha:'2026-10-14'}],[20]);
 assert.ok(rented.get('20:2026-10-13').distribucion);assert.ok(rented.get('20:2026-10-14').distribucion);assert.equal(rented.get('21:2026-10-13').motivo,'presentó falla ese día');
 assert.equal(rentedWithMinimum({tipo_activo:'Arrendado',tipo_condicion_minima:'horas_mes',cantidad_minima:180}),true);
 assert.equal(rentedWithMinimum({tipo_activo:'Arrendado',tipo_condicion_minima:'sin_minimo',cantidad_minima:0}),false);
 assert.equal(rentedWithMinimum({tipo_activo:'Propio',tipo_condicion_minima:'horas_mes',cantidad_minima:180}),false);
 const serviced=holdFailedDays(auto,rows,[{equipo_id:20,fecha:'2026-10-13'}],[{equipo_id:20,fecha:'2026-10-13'},{equipo_id:20,fecha:'2026-10-14'}]);
 assert.equal(serviced.get('20:2026-10-13').motivo,'presentó falla ese día','con ambos manda la falla');
 assert.deepEqual(serviced.get('20:2026-10-14'),{cuadrilla_id:4,motivo:'tuvo mantenimiento ese día'});
 const applied=applyMachineryAllocations(rows,[{equipo_id:21,fecha:'2026-10-13',version:1,distribucion:[{partida_id:2,partida:'B',porcentaje:100}]}],held);
 assert.equal(applied[0].motivo_pendiente,'presentó falla ese día');assert.equal(applied[0].reparto_automatico,false);
 assert.equal(applied[1].reparto_automatico,true);
 assert.equal(applied[2].version_imputacion,1,'la decisión manual gana sobre la falla');
 // Cargo parcial: la confirmación reduce el monto y monto_base guarda la tarifa del día.
 const partial=machineryCostControl({...input,decisions:[{tipo:'confirmar',fecha:'2026-10-13',equipo_id:1,obra_id:10,periodo_id:1,monto:60}]}).find(r=>r.fecha==='2026-10-13');
 assert.equal(partial.monto,60);assert.equal(partial.monto_base,100);
});
