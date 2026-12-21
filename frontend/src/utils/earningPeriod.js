import {workedDaysProration} from './workedDaysProration.js';
import {CHILEAN_HOLIDAYS} from './chileanHolidays.js';
const holidays=new Set(CHILEAN_HOLIDAYS);
export const periodEnd=month=>new Date(Date.UTC(+month.slice(0,4),+month.slice(5),0)).toISOString().slice(0,10);
export function earningDates(reference){
 if(reference?.includes('/'))return reference.split('/');
 if(reference?.length===7)return [reference+'-01',periodEnd(reference)];
 return [reference,reference];
}
export function earningOverlaps(reference,from,to){const [start,end]=earningDates(reference);return Boolean(start&&end&&start<=to&&end>=from);}
const rut=value=>String(value||'').replace(/[^0-9k]/gi,'').toUpperCase();
const worked=m=>/^(presente|asisti|trabaj)/i.test(m.asistencia||'');
// Lunes a viernes sin feriados: base estable que no depende de marcajes futuros ni de otras obras.
export function businessDays(start,end){
 let n=0;for(let t=Date.parse(start+'T00:00:00Z');t<=Date.parse(end+'T00:00:00Z');t+=86400000){const d=new Date(t);if(d.getUTCDay()%6&&!holidays.has(d.toISOString().slice(0,10)))n++;}
 return n;
}
// Days with a worked mark by this worker on this work, deduplicated.
export function workDaysOnWork(marks,earning,start,end){
 const key=rut(earning.worker?.rut);
 return [...new Set(marks.filter(m=>key&&rut(m.rut)===key&&String(m.obra_id)===String(earning.workId)&&m.fecha_marcacion>=start&&m.fecha_marcacion<=end&&worked(m)).map(m=>m.fecha_marcacion))];
}
// Obra earnings are never paid just for being assigned: amount × días trabajados en la obra ÷ días hábiles de la vigencia (máx. 100%).
export function workEarningShare(earning,marks,start,end,from=start,to=end){
 const days=workDaysOnWork(marks,earning,start,end),base=Math.max(1,businessDays(start,end));
 const included=Math.min(base,days.filter(d=>d>=from&&d<=to).length);
 return {included,base,amount:workedDaysProration(earning.amount,included,base)};
}
export function earningForExport(earning,marks,from,to){
 if(!earningOverlaps(earning.date,from,to))return null;
 const [start,end]=earningDates(earning.date),vigencia=`Vigencia: ${start} al ${end}`;
 if(earning.workId!=null){const {included,base,amount}=workEarningShare(earning,marks,start,end,from,to);
  return {...earning,amount,note:`${vigencia}. Proporcional a días trabajados en la obra: ${included}/${base} días hábiles; base $${earning.amount}`};}
 if(!earning.proportional)return {...earning,note:`${vigencia}. Monto completo`};
 // Base = días hábiles de la vigencia, not days marked so far: marks after the download date don't exist yet,
 // so a marked-days base made each partial month look complete (e.g. 1-20 Dec counted as 100%).
 const days=[...new Set(marks.filter(m=>rut(m.rut)&&rut(m.rut)===rut(earning.worker.rut)&&m.fecha_marcacion>=start&&m.fecha_marcacion<=end&&worked(m)).map(m=>m.fecha_marcacion))];
 const base=Math.max(1,businessDays(start,end)),included=Math.min(base,days.filter(d=>d>=from&&d<=to).length);
 return {...earning,amount:workedDaysProration(earning.amount,included,base),note:`${vigencia}. Proporcional: ${included}/${base} días hábiles trabajados; base $${earning.amount}`};
}
