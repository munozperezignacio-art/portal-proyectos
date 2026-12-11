import { plannedValueAt, dailyBudgetRate, plannedCurveFinish } from './plannedProgress.mjs';
import { countChileanBusinessDays, scheduledStart, addChileanBusinessDays } from './schedule.mjs';
import { loadActualCost } from './costSource.mjs';
import { marginIndicators } from './budgetMargin.mjs';

const number = value => Number(value) || 0;
const match = (a,b) => {
  const x=String(a||'').trim().toLowerCase(),y=String(b||'').trim().toLowerCase();
  if(x===y)return true;
  const n=x.replace(/[^a-z0-9]/g,''),m=y.replace(/[^a-z0-9]/g,'');
  return Boolean(n&&m&&(n===m||n.includes(m)||m.includes(n)));
};
export function calculatePilotSnapshot(work, rows, reports, cutoff, actualCost=null) {
  if(!rows.length)throw new Error('La obra no tiene presupuesto.');
  // This pilot supports the work budget saved directly in CLP, including the
  // historical conversions already persisted by Obraxis.
  const parts=rows.map(p=>({...p,cantidad:number(p.cantidad_presupuestada),pu:number(p.costo_por_dia),
    es_titulo:p.es_titulo||['TITULO','GRUPO'].includes(p.unidad)||/^[0-9]\./.test(String(p.partida).trim()),
    fecha_inicio:p.fecha_inicio||work.fecha_inicio_real||cutoff}));
  const executable=parts.filter(p=>!p.es_titulo);
  const budget=executable.reduce((s,p)=>s+Math.round(p.cantidad*p.pu),0);
  const net=executable.reduce((s,p)=>s+p.cantidad*p.pu,0);
  const earned=executable.reduce((s,p)=>s+Math.round(Math.min(p.cantidad,reports.filter(r=>String(r.created_at).slice(0,10)<=cutoff&&match(r.partida,p.partida)).reduce((v,r)=>v+number(r.cantidad),0))*p.pu),0);
  const plannedItems=executable.map(p=>({quantity:p.cantidad,unitPrice:p.pu,dailyRate:dailyBudgetRate(p),
    duration:Math.max(1,Math.ceil(p.cantidad/(number(p.rendimiento_meta)||10))),
    start:scheduledStart(p,parts,work.fecha_inicio_real||cutoff)}));
  const planned=plannedValueAt(plannedItems,cutoff,countChileanBusinessDays);
  const start=[work.fecha_inicio_real,...plannedItems.map(p=>p.start),cutoff].filter(Boolean).sort()[0];
  const finish=plannedCurveFinish(plannedItems,cutoff,addChileanBusinessDays);
  const curve=[];
  const first=Date.parse(`${start}T00:00:00Z`),last=Date.parse(`${finish}T00:00:00Z`);
  if(!Number.isFinite(first)||!Number.isFinite(last)||(last-first)/86400000>3660)throw new Error('Horizonte de curva S inválido.');
  for(let time=first;time<=last;time+=86400000){
    const date=new Date(time).toISOString().slice(0,10);
    const real=executable.reduce((s,p)=>s+Math.round(Math.min(p.cantidad,reports.filter(r=>String(r.created_at).slice(0,10)<=date&&match(r.partida,p.partida)).reduce((v,r)=>v+number(r.cantidad),0))*p.pu),0);
    curve.push({date,planned:budget>0?Math.round(plannedValueAt(plannedItems,date,countChileanBusinessDays)/budget*1000)/10:null,
      real:date<=cutoff&&budget>0?Math.round(real/budget*1000)/10:null});
  }
  return {company:work.empresa,workId:work.id,currency:'CLP',taxIncluded:false,scope:'GLOBAL',
    netBudgetClp:net,progressPercent:budget>0?Number((earned/budget*100).toFixed(1)):null,
    spi:planned>0?earned/planned:null,cpi:marginIndicators({margin:work.margen_presupuestado_pct,sale:budget,earnedSale:earned,actualCost}).cpi,cutoff,workName:work.nombre,curve};
}

export async function loadPilotSnapshot(db, cutoff, workId=32, company='EMINSG') {
  const {data:work,error}=await db.from('obras').select('id,nombre,empresa,fecha_inicio_real,presupuesto_costo_control,margen_presupuestado_pct').eq('id',workId).eq('empresa',company).single();
  if(error||!work)throw new Error('No se pudo cargar la obra de prueba.');
  const {data:links,error:linkError}=await db.from('obra_presupuestos').select('presupuesto_id').eq('empresa',work.empresa).eq('obra_nombre',work.nombre);
  if(linkError)throw new Error('No se pudo verificar el presupuesto vinculado.');
  // Fail closed if the pilot's source model changes: never silently compute a
  // different budget or CPI from incomplete cost data.
  if(links.length)throw new Error('La obra tiene un presupuesto maestro nuevo: revisar el origen de la sincronización.');
  async function all(table){
    const rows=[];
    for(let from=0;from<100000;from+=1000){
      const {data,error}=await db.from(table).select('*').eq('obra_id',work.id).eq('empresa',work.empresa).order('id').range(from,from+999);
      if(error)throw new Error(`No se pudo cargar ${table}.`);
      rows.push(...data); if(data.length<1000)return rows;
    }
    throw new Error('La consulta excede el límite de registros del piloto.');
  }
  const [parts,reports]=await Promise.all([all('partidas_obra'),all('avances_produccion_partidas')]);
  const actualCost=await loadActualCost(db,work,cutoff);
  return calculatePilotSnapshot(work,parts,reports,cutoff,actualCost);
}
