// Delete exactly one obra earning by its primary key; zero rows means it changed or permission is missing.
export async function deleteWorkEarning(db,row){
 const {data,error}=await db.from('rrhh_haberes_obra').delete().eq('empresa',row.empresa).eq('obra_id',row.obra_id).eq('trabajador_id',row.trabajador_id).eq('referencia',row.referencia).eq('tipo',row.tipo).eq('clave',row.clave).select('trabajador_id');
 if(error)throw new Error(/no está abierta/.test(error.message)?'No se puede eliminar: la nómina de ese mes ya está cerrada.':error.message);
 if(data?.length!==1)throw new Error('No se eliminó: el haber cambió o no tienes permiso para eliminar haberes de esta obra. Actualiza el listado.');
}
const normal=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
// "Asignación Teléfono", "Bono teléfono" and "telefono" compare equal; the generic words carry no meaning here.
export const conceptKey=s=>normal(s).split(' ').filter(w=>w&&!['asignacion','asignaciones','bono','bonos','de','del','la','el','por','mensual'].includes(w)).join(' ')||normal(s);
// One row per worker with their RRHH (ficha) and obra earnings in a payroll month, flagging concepts that appear more than once.
export function assignmentOverview(workers,obraRows,month){
 const byWorker=new Map();
 const entry=(id,worker)=>{const k=String(id);if(!byWorker.has(k))byWorker.set(k,{id:k,worker,items:[]});return byWorker.get(k);};
 for(const w of workers){
  const rows=(w.otras_asignaciones||[]).filter(a=>a.desde<=month&&(!a.hasta||a.hasta>=month));
  const fixed=[['Colación',w.colacion],['Movilización',w.movilizacion]].filter(([,m])=>Number(m)>0).map(([nombre,monto])=>({nombre,monto,tipo:'no_imponible',desde:null,hasta:null,fija:true}));
  for(const a of [...fixed,...rows])entry(w.id,w).items.push({source:'rrhh',origin:a.fija?'Ficha RRHH (fija)':'Ficha RRHH',name:a.nombre,amount:Number(a.monto),type:a.tipo==='imponible'?'Imponible':'No imponible',period:a.fija?'Todos los meses':`${a.desde}${a.hasta?' a '+a.hasta:' en adelante'}`,calc:a.fija?'Mensual':a.calculo==='marcajes'?'Proporcional a marcajes':a.calculo==='completo'?'Monto completo':'Por días pagados'});
 }
 const people=new Map(workers.map(w=>[String(w.id),w]));
 for(const r of obraRows.filter(r=>r.periodo===month)){
  const w=people.get(String(r.trabajador_id))||{id:r.trabajador_id,nombre:r.maestro_personal?.nombre||'Trabajador #'+r.trabajador_id,rut:r.maestro_personal?.rut};
  entry(r.trabajador_id,w).items.push({source:'obra',origin:r.obras?.nombre||'Obra '+r.obra_id,name:r.concepto,amount:Number(r.monto),type:r.tipo,period:r.referencia.length===7?'Mes '+r.referencia:r.referencia.split('/').map(d=>d.split('-').reverse().join('-')).join(' al '),calc:'Proporcional a días en la obra',row:r});}
 const list=[...byWorker.values()].filter(p=>p.items.length);
 for(const p of list){const seen=new Map();for(const i of p.items){const k=conceptKey(i.name);seen.set(k,(seen.get(k)||0)+1);}
  for(const i of p.items)i.repeated=seen.get(conceptKey(i.name))>1;
  p.repeated=p.items.filter(i=>i.repeated).length;p.mixed=p.items.some(i=>i.source==='rrhh')&&p.items.some(i=>i.source==='obra');}
 return list.sort((a,b)=>(b.repeated>0)-(a.repeated>0)||String(a.worker.nombre).localeCompare(String(b.worker.nombre),'es'));
}
