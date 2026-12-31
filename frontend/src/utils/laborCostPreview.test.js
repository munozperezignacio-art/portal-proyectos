import test from 'node:test';
import assert from 'node:assert/strict';
import { laborCostPreview } from './laborCostPreview.js';
test('preview agrees with SQL fixture including approved extra hours and allowances',()=>{
 const p=laborCostPreview({listo:true,base:20000,gratificacion:3333.33,colacion:0,movilizacion:0,horas_extra:2},{taxable:5000,nonTaxable:2000},{sueldo_base:600000},{horas_semanales:42,factor_hora_extra:1.5,cargas_empleador_pct:10});
 assert.equal(p.total,44167);assert.equal(p.monto_horas_extra,10000);assert.equal(p.cargas_empleador,3833.33);
});
test('preview suma otras horas al valor de hora extra, haberes de obra y usa el tope diario del servidor',()=>{
 const p=laborCostPreview({listo:true,provision_referencial:true,base:30000,gratificacion:0,colacion:0,movilizacion:0,horas_extra:1,otras_horas:2,haberes_obra_imponibles:1000,haberes_obra_no_imponibles:500,
  parametros_aplicados:{horas_semanales:42,factor_hora_extra:1.5,cargas_empleador_pct:10,tope_gratificacion_mensual:210000,tope_gratificacion_dia:10000}},{},{sueldo_base:600000},{});
 assert.equal(p.monto_horas_extra,5000);assert.equal(p.monto_otras_horas,10000);assert.equal(p.gratificacion,10000);
 assert.equal(p.cargas_empleador,5600);assert.equal(p.total,62100);
});
test('preview no cobra como extra las horas que recuperan un día compensado',()=>{
 const p=laborCostPreview({listo:true,base:20000,gratificacion:0,colacion:0,movilizacion:0,horas_extra:2,horas_recuperacion:1},{},{sueldo_base:600000},{horas_semanales:42,factor_hora_extra:1.5,cargas_empleador_pct:10});
 assert.equal(p.monto_horas_extra,5000);assert.equal(p.total,27500);
});
