// Bandeja de pendientes de personal: agrupa los días por la causa que impide
// cargarlos y por trabajador, para resolverlos juntos en vez de día a día.
export const inboxCauses={
  sin_marcaje:{title:'Sin marcaje y sin regla',help:'No hay asistencia ni regla de respaldo. Por defecto quedan sin cargo; también puedes cargarlos a un centro o crear la regla.'},
  ficha:{title:'Ficha incompleta',help:'Asistieron, pero la ficha no permite calcular el costo. Al completarla, sus días se cargan solos.'},
  varias:{title:'Marcó en varias obras',help:'El mismo día tiene marcajes en más de una obra. Elige a cuál se carga.'},
  otros:{title:'Otros por revisar',help:'Días con asistencia que requieren una decisión manual.'},
};
export const allocationCause=row=>row.origen==='Múltiples obras'?'varias':row.origen==='Sin asistencia'?'sin_marcaje':row.costo_detalle?.listo===false?'ficha':'otros';
const defaultEstimate=row=>row.costo_detalle?.listo?Number(row.costo_detalle.total):null;

export function allocationInbox(rows,{today,estimate=defaultEstimate,workerName=id=>`Trabajador ${id}`}={}) {
  const result={charged:{days:0,amount:0},noCharge:{days:0},pending:{days:0,amount:0,unknown:0,workers:0},future:0,
    causes:Object.fromEntries(Object.keys(inboxCauses).map(key=>[key,{days:0,amount:0,unknown:0,workers:[]}]))};
  const groups=new Map(),people=new Set();
  for(const row of rows){
    if(row.estado==='Aprobada'){result.charged.days++;result.charged.amount+=Number(row.costo_total)||0;continue;}
    if(row.estado==='Sin cargo'){result.noCharge.days++;continue;}
    if(row.estado!=='Pendiente')continue;
    if(row.fecha>today){result.future++;continue;}
    const cause=allocationCause(row),key=`${cause}:${row.trabajador_id}`;
    if(!groups.has(key)){
      const group={id:row.trabajador_id,name:workerName(row.trabajador_id),rows:[],days:0,amount:0,unknown:0,incomplete:false,reason:''};
      groups.set(key,group);result.causes[cause].workers.push(group);
    }
    const group=groups.get(key),value=estimate(row),known=Number.isFinite(value)&&value!==null;
    group.rows.push(row);group.days++;
    if(known)group.amount+=value;else group.unknown++;
    if(row.costo_detalle?.listo===false){group.incomplete=true;group.reason||=row.costo_detalle.motivo||'Falta información para calcular el costo';}
    const total=result.causes[cause];
    total.days++;if(known)total.amount+=value;else total.unknown++;
    result.pending.days++;if(known)result.pending.amount+=value;else result.pending.unknown++;
    people.add(row.trabajador_id);
  }
  result.pending.workers=people.size;
  for(const cause of Object.values(result.causes)){
    cause.workers.sort((a,b)=>b.amount-a.amount||b.days-a.days||a.name.localeCompare(b.name,'es'));
    for(const worker of cause.workers)worker.rows.sort((a,b)=>a.fecha.localeCompare(b.fecha)||a.id-b.id);
  }
  return result;
}

// Un estado por día del mes para dibujar la tira del trabajador.
export function monthStrip(period,rows,today) {
  const [year,month]=period.split('-').map(Number),last=new Date(Date.UTC(year,month,0)).getUTCDate();
  const byDate=new Map();
  for(const row of rows)if(!byDate.has(row.fecha)||row.estado==='Pendiente')byDate.set(row.fecha,row);
  return Array.from({length:last},(_,index)=>{
    const date=`${period}-${String(index+1).padStart(2,'0')}`,row=byDate.get(date);
    const weekend=[0,6].includes(new Date(`${date}T12:00:00Z`).getUTCDay());
    const state=date>today?'futuro':row?.estado==='Pendiente'?'pendiente':row?.estado==='Aprobada'?'cargado':row?.estado==='Sin cargo'?'sin_cargo':weekend?'finde':'vacio';
    return {date,state};
  });
}
