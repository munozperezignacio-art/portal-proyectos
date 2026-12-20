// Lógica compartida entre la web y la APK. mobile/src/lib/progressShare.mjs debe ser una copia exacta.
export function productionDate(r){
 const explicit=r.fecha||r.fecha_avance;if(explicit)return String(explicit).slice(0,10);
 const t=new Date(r.created_at);return Number.isFinite(t.getTime())?new Intl.DateTimeFormat('en-CA',{timeZone:'America/Santiago',year:'numeric',month:'2-digit',day:'2-digit'}).format(t):'';
}
const toMinutes=v=>/^([01]\d|2[0-3]):[0-5]\d$/.test(v||'')?Number(v.slice(0,2))*60+Number(v.slice(3)):v==='24:00'?1440:NaN;
export function activityMinutes(row){return toMinutes(row.termino)-toMinutes(row.inicio);}
export function durationText(minutes){
 if(!(minutes>0))return '';
 const h=Math.floor(minutes/60),m=minutes%60;
 return [h?h+' h':'',m?m+' min':''].filter(Boolean).join(' ');
}
export function totalMinutes(rows){return rows.reduce((n,r)=>n+(activityMinutes(r)>0?activityMinutes(r):0),0);}
export function sortActivities(rows){return [...rows].sort((a,b)=>String(a.inicio||'').localeCompare(String(b.inicio||'')));}
// Devuelve un texto por fila: '' si está correcta o el motivo exacto del problema.
export function activityIssues(rows){
 const issues=rows.map(r=>!String(r.actividad||'').trim()?'Falta el nombre de la actividad.':Number.isNaN(activityMinutes(r))?'Completa inicio y término.':!(activityMinutes(r)>0)?'El término debe ser posterior al inicio.':'');
 const order=rows.map((_,i)=>i).filter(i=>!issues[i]).sort((a,b)=>toMinutes(rows[a].inicio)-toMinutes(rows[b].inicio));
 let last=-1;
 for(const i of order){
  if(last>=0&&toMinutes(rows[i].inicio)<toMinutes(rows[last].termino))issues[i]='Se cruza con '+rows[last].inicio+' a '+rows[last].termino+' '+String(rows[last].actividad).trim()+'.';
  if(last<0||toMinutes(rows[i].termino)>toMinutes(rows[last].termino))last=i;
 }
 return issues;
}
// Junta las actividades de todos los reportes de una misma fecha. Las repetidas idénticas se muestran una vez.
export function mergeDayActivities(states){
 const seen=new Set(),rows=[];
 for(const s of states)for(const e of s.entries||[]){
  const key=[e.inicio,e.termino,String(e.actividad||'').trim().toLocaleLowerCase()].join('|');
  if(seen.has(key))continue;seen.add(key);
  rows.push({inicio:e.inicio,termino:e.termino,actividad:e.actividad,partida_id:e.partida_id??null,report_id:s.reportId});
 }
 return sortActivities(rows);
}
// Reparte las filas del día en el reporte donde se guardan. Las nuevas van al reporte indicado.
export function activitiesByReport(rows,reportIds,target){
 const out={};for(const id of reportIds)out[id]=[];
 for(const r of sortActivities(rows)){
  const id=r.report_id!=null&&out[r.report_id]?r.report_id:target;
  (out[id]||(out[id]=[])).push({inicio:r.inicio,termino:r.termino,actividad:String(r.actividad||'').trim(),partida_id:r.partida_id??null});
 }
 return out;
}
export function sameActivities(a,b){
 const norm=rows=>JSON.stringify(sortActivities(rows||[]).map(r=>[r.inicio,r.termino,String(r.actividad||'').trim(),r.partida_id??null]));
 return norm(a)===norm(b);
}
export function activityText(rows){
 return sortActivities(rows).map(r=>r.inicio+' a '+r.termino+' · '+String(r.actividad||'').trim()+(activityMinutes(r)>0?' ('+durationText(activityMinutes(r))+')':'')).join('\n');
}
// Total de elementos por partida y estructura (frente), según el catálogo de la especialidad.
export function structureTotals(elements){
 const out={};
 for(const e of elements||[]){
  if(e.partida_id==null)continue;
  const part=out[String(e.partida_id)]||(out[String(e.partida_id)]={}),key=(String(e.frente||'').trim()||'Frente Principal').toLocaleLowerCase();
  part[key]=(part[key]||0)+1;
 }
 return out;
}
export function greeting(now=new Date()){
 const hour=Number(new Intl.DateTimeFormat('en-GB',{timeZone:'America/Santiago',hour:'2-digit',hourCycle:'h23'}).format(now));
 return hour<12?'Buenos días':hour<20?'Buenas tardes':'Buenas noches';
}
export function progressShareMessage(workName,date,activities,entries,notes,options={}){
 const rows=Array.isArray(activities)?activities:[];
 const groups=entries.map(e=>({...e,day:e.history.filter(r=>productionDate(r)===date)})).filter(e=>e.day.length);
 const fmt=n=>n.toLocaleString('es-CL',{maximumFractionDigits:2}),label=date.split('-').reverse().join('-');
 const frontName=r=>String(r.frente||'').trim()||'Frente Principal',frontKey=v=>String(v).trim().toLocaleLowerCase();
 const body=groups.map(({part,history,day})=>{
  const raw=part.cantidad??part.cantidad_presupuestada,total=raw==null||raw===''?NaN:Number(raw),unit=part.unidad||'unidades',sum=list=>list.reduce((n,r)=>n+Number(r.cantidad||0),0);
  const past=history.filter(r=>productionDate(r)&&productionDate(r)<=date),done=sum(past),now=sum(day),based=total>0;
  const head='*'+part.partida+'*: '+fmt(now)+' '+unit+' hoy'+(based?' ('+fmt(100*now/total)+' %)':'');
  const overall=based?fmt(done)+' de '+fmt(total)+' '+unit+' ('+fmt(100*done/total)+' %) · Faltan '+fmt(Math.max(0,total-done))+' '+unit:fmt(done)+' '+unit+' · Sin base presupuestada';
  // Con más de una estructura (frente) se detalla cada una donde hubo avance y luego el total del proyecto.
  const totals=(options.structures||{})[String(part.id)]||{};
  const split=[...past.map(frontName),...Object.keys(totals)].some(f=>frontKey(f)!=='frente principal');
  if(!split)return head+'\nAcumulado '+overall;
  const lines=[...new Set(day.map(frontName))].sort((a,b)=>a.localeCompare(b,'es',{numeric:true})).map(front=>{
   const same=r=>frontKey(frontName(r))===frontKey(front),nowFront=sum(day.filter(same)),doneFront=sum(past.filter(same)),totalFront=Number(totals[frontKey(front)]);
   return '- '+front+': '+fmt(nowFront)+' '+unit+' hoy · acumulado '+fmt(doneFront)+(totalFront>0?' de '+fmt(totalFront)+' '+unit+' ('+fmt(100*doneFront/totalFront)+' %)':' '+unit);
  });
  return head+'\n'+lines.join('\n')+'\nTotal proyecto: '+overall;
 }).join('\n\n');
 const original=[...new Set(groups.flatMap(g=>g.day.map(r=>String(r.observaciones||r.observacion||r.comentario||'').trim())).filter(Boolean))].join('\n');
 const total=totalMinutes(rows),sender=String(options.sender||'').trim();
 return [
  greeting(options.now)+'. Reporte de avance del *'+label+'*, obra *'+workName+'*.',
  rows.length?'*Actividades del día*'+(total?' ('+durationText(total)+')':'')+'\n'+activityText(rows):'',
  body?'*Avance*\n'+body:'',
  '*Observaciones*\n'+(String(notes??original).trim()||'Sin observaciones.'),
  sender?'Saludos, '+sender:'Saludos.'
 ].filter(Boolean).join('\n\n');
}
