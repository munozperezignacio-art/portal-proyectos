import { costDate, machineryCostControl } from './costControl.mjs';
import { CHILEAN_HOLIDAYS } from './schedule.mjs';

// Mirrors the GLOBAL statistics sources in Obras.jsx; never publish partial costs.
export function actualCostAt({costs, invoices, payroll, labor, maintenance, charges},cutoff) {
  const reconciled=new Set(labor.filter(r=>r.nomina_item_id).map(r=>String(r.nomina_item_id)));
  const wages=[...payroll.filter(r=>!reconciled.has(String(r.nomina_item_id))),...labor];
  const expenses=invoices.length ? [...costs.filter(r=>!r.factura_documento_id),...invoices.map(r=>({fecha:r.fecha_emision,monto:Number(r.monto_neto)>0?Number(r.monto_neto):Number(r.monto_total)||0}))] : costs;
  const days=charges.filter(r=>r.fecha<=cutoff&&!r.pendiente_obra);
  if(days.some(r=>r.monto==null))throw new Error('Faltan tarifas de maquinaria: no se puede sincronizar un CPI con costos incompletos.');
  return expenses.filter(r=>costDate(r)<=cutoff).reduce((s,r)=>s+(Number(r.monto)||0),0)
    +wages.filter(r=>(r.fecha||String(r.created_at||'').slice(0,10))<=cutoff).reduce((s,r)=>s+(Number(r.monto_real)||0),0)
    +maintenance.filter(r=>r.fecha<=cutoff).reduce((s,r)=>s+(Number(r.costo)||0),0)
    +days.reduce((s,r)=>s+(Number(r.monto)||0),0);
}
export async function loadActualCost(db,work,cutoff) {
  async function all(table,byWork=true,order='id',configure=q=>q) {
    const rows=[];
    for(let from=0;from<100000;from+=1000){
      let q=db.from(table).select('*').eq('empresa',work.empresa);
      if(byWork)q=q.eq('obra_nombre',work.nombre);
      const {data,error}=await configure(q).order(order).range(from,from+999);
      if(error)throw new Error(`No se pudieron cargar los costos de ${table}.`);
      rows.push(...data);if(data.length<1000)return rows;
    }
    throw new Error('Demasiados registros de costos.');
  }
  const [costs,invoices,payroll,labor,maintenance,equipment,reports,periods,decisions,chargePeriods]=await Promise.all([
    all('costos_reales_obra'),
    all('facturacion_documentos',true,'id',q=>q.eq('direccion_flujo','Compra').neq('estado_acuse','Reclamado').neq('estado_sii','Rechazado')),
    all('obra_liquidaciones'),all('rrhh_costos_personal_vigentes'),all('maquinaria_mantenciones'),all('inventario_maquinaria',false),
    all('maquinaria_uso_diario',false),all('maquinaria_periodos_costo',false),all('maquinaria_decisiones_costo',false,'fecha'),all('obra_periodo_cargos',false,'obra_id')
  ]);
  const normalized=v=>String(v||'').trim().toLowerCase().replace(/[^a-z0-9]/g,'').replace(/^(obra|proyecto)/,'');
  const name=normalized(work.nombre);
  const ids=new Set(equipment.filter(e=>{const n=normalized(e.obra_nombre);return n&&name&&(n.includes(name)||name.includes(n));}).map(e=>String(e.id)));
  const charges=machineryCostControl({periods,reports,decisions,holidays:CHILEAN_HOLIDAYS,end:cutoff,cutoff,obraId:work.id,obraName:work.nombre,chargePeriod:chargePeriods.find(p=>String(p.obra_id)===String(work.id))||{}});
  return actualCostAt({costs,invoices,payroll,labor,maintenance:maintenance.filter(r=>ids.has(String(r.equipo_id))),charges},cutoff);
}
