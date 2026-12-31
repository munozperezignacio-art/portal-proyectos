export function laborCostPreview(detail, edits, worker, parameters) {
  if (!detail?.listo) return detail || {};
  parameters=detail.parametros_aplicados || parameters;
  const round2=n=>Math.round(n*100)/100;
  const hours=Math.max(0,Number(edits?.hours ?? detail.horas_extra)||0);
  const taxable=Math.max(0,Number(edits?.taxable ?? detail.haber_imponible)||0);
  const nonTaxable=Math.max(0,Number(edits?.nonTaxable ?? detail.haber_no_imponible)||0);
  // Asignaciones de la ficha y haberes de obra: el servidor ya los entrega por día.
  const recurringTaxable=(Number(detail.asignaciones_imponibles)||0)+(Number(detail.haberes_obra_imponibles)||0);
  const recurringNonTaxable=(Number(detail.asignaciones_no_imponibles)||0)+(Number(detail.haberes_obra_no_imponibles)||0);
  const hourRate=Number(worker?.sueldo_base)*7/(30*Number(parameters.horas_semanales))*Number(parameters.factor_hora_extra);
  // Las horas que recuperan un día compensado ya están pagadas en el sueldo.
  const overtime=round2(hourRate*Math.max(0,hours-(Number(detail.horas_recuperacion)||0)));
  // Las otras horas se costean al valor de la hora extra.
  const otherHours=round2(hourRate*(Number(detail.otras_horas)||0));
  // El tope diario ya considera el reparto del mes entre días hábiles.
  const dailyCap=Number(parameters.tope_gratificacion_dia ?? Number(parameters.tope_gratificacion_mensual)/30);
  const gratification=detail.provision_referencial && worker?.gratificacion!=='Sin Gratificación'
    ? round2(Math.min((detail.base+overtime+otherHours+taxable+recurringTaxable)*.25,dailyCap)) : detail.gratificacion;
  const charges=round2((detail.base+gratification+overtime+otherHours+taxable+recurringTaxable)*Number(parameters.cargas_empleador_pct)/100);
  return {...detail,gratificacion:gratification,horas_extra:hours,monto_horas_extra:overtime,monto_otras_horas:otherHours,haber_imponible:taxable,haber_no_imponible:nonTaxable,cargas_empleador:charges,
    total:Math.round(detail.base+gratification+detail.colacion+detail.movilizacion+overtime+otherHours+taxable+nonTaxable+recurringTaxable+recurringNonTaxable+charges)};
}
