import {ufCost} from './equipmentUf.js';
export const costDate=c=>String(c.fecha_costo||c.fecha||c.created_at||'').slice(0,10);
export const costState=(c,cutoff)=>costDate(c)>cutoff?'proyectado':['pendiente','proyectado'].includes(c.estado_costo)?'pendiente':'confirmado';
export const costStateLabel={confirmado:'Confirmado',pendiente:'Incurrido · pendiente de confirmar',proyectado:'Futuro proyectado'};
// La cuadrilla vigente de un equipo en una fecha: rige la asignación más reciente
// cuya fecha de inicio ya llegó. null = sin cuadrilla.
export function equipmentCrewOn(links,equipoId,date){
 let best=null;
 for(const l of links||[])if(String(l.equipo_id)===String(equipoId)&&l.desde<=date&&(!best||Number(l.id)>Number(best.id)))best=l;
 return best?.cuadrilla_id??null;
}
const santiagoDay=value=>new Date(value).toLocaleDateString('en-CA',{timeZone:'America/Santiago'});
// Reparto automático de maquinaria: el cargo del día de un equipo va a las partidas
// donde su cuadrilla reportó avance ese día, ponderadas por presupuesto (igual que el
// personal), siempre que su reporte de maquinaria no diga que ese día no trabajó. Devuelve por cargo la distribución o el motivo por el que queda pendiente.
export function crewMachineryAllocations({rows=[],links=[],reports=[],parts=[],usage=[],required=[]}) {
 const usable=parts.filter(p=>p.id&&!p.es_titulo&&!['TITULO','GRUPO'].includes(p.unidad||''));
 const norm=text=>String(text||'').trim().toLowerCase();
 const byDay=new Map(),out=new Map(),must=new Set(required.map(String)),used=new Map();
 // Reporte diario de maquinaria: el equipo no trabajó si todos sus reportes del día marcan 0 horas.
 for(const u of usage){const k=`${u.equipo_id}:${u.fecha}`,zero=u.horas_trabajadas!=null&&Number(u.horas_trabajadas)===0;used.set(k,used.has(k)?used.get(k)&&zero:zero);}
 for(const r of reports){
  if(r.cuadrilla_id==null||!(Number(r.cantidad)>0)||!r.created_at)continue;
  const k=`${r.cuadrilla_id}:${santiagoDay(r.created_at)}`;if(!byDay.has(k))byDay.set(k,[]);byDay.get(k).push(r);
 }
 for(const row of rows){
  const k=`${row.equipo_id}:${row.fecha}`,crew=equipmentCrewOn(links,row.equipo_id,row.fecha);
  if(crew==null){out.set(k,{motivo:'sin cuadrilla asignada'});continue;}
  // Con reporte de 0 horas no trabajó. Sin reporte, solo se exige a los equipos con reporte obligatorio;
  // el resto (brocas, martillos, accesorios) sigue a su cuadrilla.
  if(used.has(k)?used.get(k):must.has(String(row.equipo_id))){out.set(k,{cuadrilla_id:crew,motivo:used.has(k)?'su reporte de maquinaria indica 0 horas ese día':'sin reporte de maquinaria ese día'});continue;}
  const list=byDay.get(`${crew}:${row.fecha}`);
  if(!list){out.set(k,{cuadrilla_id:crew,motivo:'su cuadrilla no reportó avance ese día'});continue;}
  const found=list.map(r=>{
   if(r.partida_id!=null)return usable.find(p=>String(p.id)===String(r.partida_id));
   const same=usable.filter(p=>norm(p.partida)===norm(r.partida));return same.length===1?same[0]:undefined;
  });
  if(found.some(p=>!p)){out.set(k,{cuadrilla_id:crew,motivo:'partida del reporte sin vínculo único con las partidas de la obra'});continue;}
  const unique=[...new Map(found.map(p=>[String(p.id),p])).values()].sort((a,b)=>Number(a.id)-Number(b.id));
  const weights=unique.map(p=>Number(p.cantidad_presupuestada ?? p.cantidad)*Number(p.costo_por_dia ?? p.pu));
  if(unique.length>1&&weights.some(w=>!(w>0))){out.set(k,{cuadrilla_id:crew,motivo:'falta cantidad o precio positivo para distribuir entre partidas'});continue;}
  const sum=weights.reduce((a,b)=>a+b,0);let assigned=0;
  out.set(k,{cuadrilla_id:crew,distribucion:unique.map((p,i)=>{const porcentaje=i===unique.length-1?Math.round((100-assigned)*100)/100:Math.round(weights[i]/sum*10000)/100;assigned+=porcentaje;return {partida_id:p.id,partida:p.partida,porcentaje};})});
 }
 return out;
}
// Un equipo con falla registrada ese día no se reparte solo: su cargo queda por repartir
// para decidir cuánto se carga a la obra. Una decisión manual sigue ganando.
// Lo mismo vale para un día con mantenimiento registrado; si hubo ambos, manda la falla.
// No retienen el cargo: una falla que no detuvo el equipo, ni los equipos arrendados con mínimo
// contratado (exempt), que se pagan igual aunque estén detenidos.
export function holdFailedDays(auto=new Map(),rows=[],failures=[],maintenances=[],exempt=[]) {
 const days=list=>new Set(list.map(f=>`${f.equipo_id}:${String(f.fecha||'').slice(0,10)}`));
 const failed=days(failures.filter(f=>f.detuvo_equipo!==false||Number(f.horas_fuera_servicio)>0)),serviced=days(maintenances),free=new Set(exempt.map(String)),out=new Map(auto);
 for(const row of rows){const k=`${row.equipo_id}:${row.fecha}`;if(free.has(String(row.equipo_id))||(!failed.has(k)&&!serviced.has(k)))continue;const crew=auto.get(k)?.cuadrilla_id;out.set(k,{...(crew!=null?{cuadrilla_id:crew}:{}),motivo:failed.has(k)?'presentó falla ese día':'tuvo mantenimiento ese día'});}
 return out;
}
// Equipo arrendado con mínimo contratado: se paga aunque esté detenido.
export const rentedWithMinimum=e=>e?.tipo_activo==='Arrendado'&&Boolean(e.tipo_condicion_minima)&&e.tipo_condicion_minima!=='sin_minimo'&&Number(e.cantidad_minima)>0;
// Una imputación aprobada a mano siempre gana; sin ella rige el reparto automático
// por cuadrilla, y si tampoco hay, el cargo queda pendiente con su motivo.
export function applyMachineryAllocations(rows, decisions, auto=new Map()) {
 const index=new Map(decisions.map(d=>[`${d.equipo_id}:${d.fecha}`,d]));
 return rows.map(row=>{
  const d=index.get(`${row.equipo_id}:${row.fecha}`),a=d?null:auto.get(`${row.equipo_id}:${row.fecha}`);
  const distribution=d?.distribucion||a?.distribucion||[];
  let accumulated=0,assigned=0;
  const links=distribution.map((p,i,list)=>{
   accumulated+=Number(p.porcentaje)/100;
   const end=i===list.length-1?Number(row.monto):Math.round(Number(row.monto)*accumulated*100)/100;
   const amount=end-assigned;assigned=end;
   return {...p,factor:Number(p.porcentaje)/100,monto_imputado:amount,criterio:d?'Imputación de maquinaria aprobada':'Cuadrilla del equipo: avances del día'};
  });
  return {...row,imputaciones:distribution,obra_liquidaciones_partidas:links,version_imputacion:d?.version||0,historial_imputacion:d?.historial||[],reparto_automatico:Boolean(a?.distribucion),motivo_pendiente:d?undefined:a?.motivo};
 });
}
// Cost confirmation and assignment to budget items are independent states.
export function pendingMachineryAllocations(rows, cutoff) {
 return rows.filter(r=>r.fecha<=cutoff).map(r=>{
  const amount=r.monto==null?null:Number(r.monto);
  const percent=(r.imputaciones||[]).reduce((sum,p)=>sum+(Number(p.porcentaje)||0),0);
  return {...r,monto_sin_imputar:amount==null?null:Math.max(0,amount*(1-Math.min(100,percent)/100))};
 }).filter(r=>r.monto_sin_imputar==null||r.monto_sin_imputar>0.01);
}
export const outsideChargePeriod=(date,period={})=>Boolean((period?.desde&&date<period.desde)||(period?.hasta&&date>period.hasta));
export function machineryCostControl({periods=[],reports=[],decisions=[],holidays=[],end,cutoff,obraId,obraName,chargePeriod={},ufValues=[]}) {
 const ufKnown=new Map(ufValues.map(r=>[r.fecha,r]));
 // La UF futura aún no existe: los días posteriores al corte y al último valor
 // cargado se estiman con ese último valor (un día ya transcurrido sin UF sigue
 // siendo un dato faltante), para que la maquinaria en UF tenga costo proyectado.
 const lastUf=[...ufKnown.keys()].sort().at(-1);
 const uf={get:date=>ufKnown.get(date)??(lastUf&&date>lastUf&&cutoff&&date>cutoff?ufKnown.get(lastUf):undefined)};
 const amount=(p,date,hours=null)=>p?.tarifa_uf?ufCost(p.tarifa_uf,date,uf,hours):p?.tarifa??null;
 const result=new Map(),holidaySet=new Set(holidays),candidates=new Map(),reported=new Map();
 const key=(id,date)=>`${id}:${date}`;
 const working=date=>![0,6].includes(new Date(`${date}T12:00:00Z`).getUTCDay())&&!holidaySet.has(date);
 const retirements=decisions.filter(d=>d.tipo==='retiro');
 for(const p of [...periods].sort((a,b)=>a.desde.localeCompare(b.desde)||a.id-b.id)) {
   const retiro=retirements.filter(d=>{const origin=periods.find(old=>String(old.id)===String(d.periodo_id));return String(origin?.asignacion_id||origin?.id)===String(p.asignacion_id||p.id);}).map(d=>d.fecha).sort()[0];
   const stop=[p.hasta,retiro].filter(Boolean).sort()[0];
   for(let time=Date.parse(`${p.desde}T12:00:00Z`),last=Date.parse(`${end}T12:00:00Z`);time<=last;time+=86400000) {
     const date=new Date(time).toISOString().slice(0,10);
     if(stop&&date>=stop)break;
     if(outsideChargePeriod(date,chargePeriod)&&!decisions.some(d=>String(d.equipo_id)===String(p.equipo_id)&&d.fecha===date&&d.tipo==='confirmar'))continue;
     if(p.tarifa_uf?.modalidad!=='calendario'&&!working(date))continue;
     const k=key(p.equipo_id,date);if(!candidates.has(k))candidates.set(k,new Map());candidates.get(k).set(String(p.obra_id),p);
     result.set(key(p.equipo_id,date),{...p,periodo_id:p.id,equipo_id:String(p.equipo_id),fecha:date,monto:amount(p,date),estado_costo:'pendiente',origen_costo:'Asignación vigente',reporte_id:key(p.equipo_id,date)});
   }
 }
 // Resolve company-wide reports before filtering a work: a report in another
 // work replaces that day's default assignment charge, never adds to it.
 for(const r of [...reports].sort((a,b)=>String(a.cargo_decidido_at||a.created_at||'').localeCompare(String(b.cargo_decidido_at||b.created_at||''))||Number(a.id||0)-Number(b.id||0)))if(r.fecha<=end){
   const k=key(r.equipo_id,r.fecha);if(!reported.has(k))reported.set(k,new Set());reported.get(k).add(r.obra_cargo_diario||r.obra_nombre||String(r.cargo_obra_id));
   const p=periods.find(p=>String(p.equipo_id)===String(r.equipo_id)&&p.desde<=r.fecha&&(!p.hasta||r.fecha<p.hasta)&&(!r.cargo_obra_id||String(p.obra_id)===String(r.cargo_obra_id)));
   result.set(key(r.equipo_id,r.fecha),{...r,obra_id:r.cargo_obra_id||null,obra_nombre:r.obra_cargo_diario||r.obra_nombre,monto:r.tarifa_diaria_aplicada??r.monto??(r.tarifa_uf?ufCost(r.tarifa_uf,r.fecha,uf,r.tarifa_uf.horas):amount(p,r.fecha)),estado_costo:'pendiente',origen_costo:'Reporte de uso'});
 }
 const confirmed=new Map(decisions.filter(d=>d.tipo==='confirmar').map(d=>[key(d.equipo_id,d.fecha),d]));
 for(const [k,choices] of candidates){
   if(choices.size<2)continue;
   const d=confirmed.get(k),here=choices.get(String(obraId));
   if(d){const winner=choices.get(String(d.obra_id));if(winner)result.set(k,{...winner,fecha:d.fecha,periodo_id:winner.id,monto:d.monto,origen_costo:'Confirmación de obra'});continue;}
   if(reported.get(k)?.size===1)continue;
   if(!here){result.delete(k);continue;}
   result.set(k,{...here,periodo_id:here.id,fecha:k.split(':')[1],monto:0,monto_candidato:amount(here,k.split(':')[1]),pendiente_obra:true,opciones:[...choices].map(([obra_id,c])=>({obra_id,periodo_id:c.id,monto:amount(c,k.split(':')[1])})),origen_costo:'Pendiente de elegir obra'});
 }
 for(const d of decisions){
   const k=key(d.equipo_id,d.fecha),row=result.get(k);
   if(d.tipo==='no_uso'&&row&&(String(row.obra_id)===String(d.obra_id)||(!row.obra_id&&row.obra_nombre===obraName&&String(d.obra_id)===String(obraId))))result.delete(k);
   if(d.tipo==='confirmar'&&d.fecha<=end){
     const p=periods.find(p=>String(p.id)===String(d.periodo_id));
     result.set(k,{...row,...p,obra_id:d.obra_id,equipo_id:d.equipo_id,fecha:d.fecha,pendiente_obra:false,monto:d.monto,monto_base:row&&row.origen_costo!=='Confirmación de obra'?row.monto:amount(p,d.fecha),estado_costo:'confirmado',origen_costo:'Confirmación de obra',confirmado_at:d.actualizado_at});
   }
 }
 return [...result.values()].filter(r=>r.obra_id?String(r.obra_id)===String(obraId):r.obra_nombre===obraName).map(r=>({...r,estado_costo:costState(r,cutoff)})).sort((a,b)=>b.fecha.localeCompare(a.fecha)||String(a.equipo_id).localeCompare(String(b.equipo_id)));
}
export function costTotals(rows,cutoff){const totals={confirmado:0,pendiente:0,proyectado:0};for(const r of rows)totals[costState(r,cutoff)]+=Number(r.monto??r.monto_real)||0;return {...totals,incurrido:totals.confirmado+totals.pendiente};}
