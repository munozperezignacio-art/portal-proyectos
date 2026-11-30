const number = value => value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value)) ? Number(value) : null;
export const chargeDay = value => String(value || '').slice(0, 10);
export function equivalentDays(hours) {
  if (!Number.isFinite(hours) || hours < 0) throw Error('Las horas deben ser un número mayor o igual a cero.');
  return hours === 0 ? 0 : 1;
}
export function validateChargeRange(from, through) {
  const valid = value => /^\d{4}-\d{2}-\d{2}$/.test(value || '') && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
  if (!valid(from) || !valid(through) || from > through) throw Error('Selecciona un rango de fechas válido.');
}
export function reportHours(report) {
  const reported = number(report.horas_trabajadas);
  if (reported !== null) { if (reported < 0) throw Error(`Horas negativas en reporte ${report.id}.`); return reported; }
  if (report.reporte_datos?.unidad === 'km') throw Error(`El reporte ${report.id} tiene kilómetros, pero no horas trabajadas.`);
  const start = number(report.horometro_inicial), end = number(report.horometro_final);
  if (start === null || end === null || end < start) throw Error(`Faltan horas válidas en reporte ${report.id}.`);
  return end - start;
}
export function buildWorkCharge({ company, work, from, through, equipment = [], usage = [], failures = [] }) {
  validateChargeRange(from, through);
  if (!company || !work?.nombre) throw Error('Selecciona una obra.');
  const inScope = row => row.empresa === company && row.obra_nombre === work.nombre && chargeDay(row.fecha) >= from && chargeDay(row.fecha) <= through;
  const inventory = new Map(equipment.filter(e => !e.empresa || e.empresa === company).map(e => [String(e.id), e]));
  const days = new Map(), seen = new Set();
  for (const report of usage.filter(inScope)) {
    if (seen.has(String(report.id))) throw Error('Hay reportes repetidos en la consulta. Vuelve a consultar.');
    seen.add(String(report.id));
    const key = `${report.equipo_id}:${chargeDay(report.fecha)}`;
    const item = days.get(key) || { equipmentId: String(report.equipo_id), date: chargeDay(report.fecha), reports: [], hours: 0 };
    item.reports.push(report); item.hours += reportHours(report); days.set(key, item);
  }
  const daily = [...days.values()].sort((a, b) => a.date.localeCompare(b.date) || a.equipmentId.localeCompare(b.equipmentId)).map(item => {
    const eq = inventory.get(item.equipmentId) || {}, first = item.reports[0];
    const snapshots = [...new Set(item.reports.map(r => number(r.tarifa_diaria_aplicada)).filter(v => v !== null))];
    const uf = item.reports.find(r => r.tarifa_uf)?.tarifa_uf;
    let rate = null, rateSource = '', warning = '';
    if (snapshots.length > 1) warning = 'Tarifas históricas diferentes en la misma fecha';
    else if (uf && !['UF/día', 'UF/dia'].includes(uf.unidad)) warning = 'La tarifa histórica no es diaria; requiere revisión';
    else if (snapshots.length === 1) { rate = snapshots[0]; rateSource = 'Tarifa guardada en reporte'; }
    else if (['$/día', '$/dia'].includes(eq.unidad_costo_interno) && number(eq.costo_interno) !== null) {
      rate = number(eq.costo_interno); rateSource = 'Tarifa diaria actual'; warning = 'Sin tarifa histórica: se usa la tarifa diaria actual';
    } else warning = 'Falta tarifa diaria en CLP';
    if (rate !== null && rate < 0) { rate = null; warning = 'Tarifa diaria inválida'; }
    const fraction = equivalentDays(item.hours);
    const events = failures.filter(f => inScope(f) && String(f.equipo_id) === item.equipmentId && chargeDay(f.fecha) === item.date);
    const declaredFailures = item.reports.filter(r => r.reporte_datos?.hubo_falla === true);
    const failureDetails = events.length ? events : declaredFailures.map(r => r.reporte_datos);
    const hasFailure = events.length > 0 || declaredFailures.length > 0;
    return { ...item, code: first.equipo_patente || eq.patente || item.equipmentId, description: first.equipo_tipo || eq.tipo || 'Equipo',
      rate, rateSource, warning, fraction, hasFailure, discount:0, discountConfirmed:!hasFailure, amount: fraction === 0 ? 0 : rate === null ? null : Math.round(rate * fraction),
      comments: failureDetails.map(f => [f.descripcion || 'Falla declarada en reporte', f.causa && `Causa: ${f.causa}`, number(f.horas_fuera_servicio) !== null && `Detención: ${Number(f.horas_fuera_servicio)} h`].filter(Boolean).join(' · ')).join('\n') };
  });
  const grouped = new Map();
  for (const day of daily) {
    const key = `${day.equipmentId}:${day.rate}`;
    const row = grouped.get(key) || { equipmentId: day.equipmentId, code: day.code, description: day.description, rate: day.rate, days: 0, hours: 0, amount: 0, warnings: new Set() };
    row.days += day.fraction; row.hours += day.hours;
    row.amount = row.amount === null || day.amount === null ? null : row.amount + day.amount;
    if (day.warning) row.warnings.add(day.warning);
    grouped.set(key, row);
  }
  const rows = [...grouped.values()].sort((a,b) => a.code.localeCompare(b.code, 'es', {numeric:true})).map(r => ({...r, warnings:[...r.warnings]}));
  return { company, work, from, through, rows, daily, failures: failures.filter(inScope),
    total: rows.some(r => r.amount === null) ? null : rows.reduce((sum,r) => sum + r.amount, 0),
    hours: daily.reduce((sum,r) => sum+r.hours,0), equivalentDays: daily.reduce((sum,r)=>sum+r.fraction,0), reports: seen.size };
}
export function reviewWorkCharge(report, edits) {
  const daily=report.daily.map(day=>{
    const edit=edits[`${day.equipmentId}:${day.date}`]||{};
    const rate=number(edit.rate === undefined ? day.rate : edit.rate);
    const discount=number(edit.discount ?? 0);
    if(day.fraction>0 && (rate===null||rate<0))throw Error(`Revisa la tarifa de ${day.code} del ${day.date}.`);
    if(discount===null||discount<0||discount>100||(!day.hasFailure&&discount!==0))throw Error(`Descuento inválido para ${day.code}.`);
    if(day.hasFailure&&!edit.confirmed)throw Error(`Confirma si corresponde descuento por la falla de ${day.code} del ${day.date}.`);
    if(rate!==day.rate&&!String(edit.reason||'').trim())throw Error(`Indica el motivo del cambio de tarifa de ${day.code}.`);
    const gross=day.fraction===0?0:Math.round(rate);
    const discountAmount=Math.round(gross*discount/100);
    return {...day,rate,discount,discountConfirmed:true,discountAmount,gross,amount:gross-discountAmount,comments:edit.comments??day.comments,adjustmentReason:String(edit.reason||'').trim()};
  });
  const groups=new Map();
  for(const d of daily){
    const key=`${d.equipmentId}:${d.rate}`;
    const row=groups.get(key)||{equipmentId:d.equipmentId,code:d.code,description:d.description,rate:d.rate,days:0,hours:0,amount:0,discountAmount:0,warnings:[]};
    row.days+=d.fraction;row.hours+=d.hours;row.amount+=d.amount;row.discountAmount+=d.discountAmount;
    if(d.warning&&!row.warnings.includes(d.warning))row.warnings.push(d.warning);groups.set(key,row);
  }
  return {...report,daily,rows:[...groups.values()],total:daily.reduce((sum,d)=>sum+d.amount,0),reviewed:true};
}
export async function readWorkCharge(db, options) {
  validateChargeRange(options.from, options.through);
  const read = async table => {
    const all = [];
    for (let offset=0; offset<100000; offset+=500) {
      const {data,error}=await db.from(table).select('*').eq('empresa',options.company).eq('obra_nombre',options.work.nombre)
        .gte('fecha',options.from).lte('fecha',options.through).order('id').range(offset,offset+499);
      if(error) throw Error(`No se pudo consultar ${table}: ${error.message}`);
      all.push(...(data||[])); if((data||[]).length<500) return all;
    }
    throw Error('Reduce el período: no se generará una descarga incompleta.');
  };
  const [usage,failures]=await Promise.all([read('maquinaria_uso_diario'),read('maquinaria_fallas')]);
  return buildWorkCharge({...options,usage,failures});
}
