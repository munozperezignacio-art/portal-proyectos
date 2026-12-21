// Cuadrilla de cada pila en la jornada de ejecución (web y app usan las mismas reglas).
// Con una sola cuadrilla en la obra no hace falta elegir: el cierre la asigna sola.
// Con dos o más, cada pila terminada debe indicar la cuadrilla que la ejecutó.
const id=value=>value===undefined||value===null||String(value).trim()===''?'':String(value);
export const crewChoiceNeeded=(crews=[])=>crews.length>1;
// Una pila nueva hereda la cuadrilla de la última pila agregada, para no repetir la elección.
export function crewForNewPile(rows=[],crews=[]){
 if(crews.length===1)return String(crews[0].id);
 for(let i=rows.length-1;i>=0;i--){const crew=id(rows[i]?.cuadrilla_id);if(crew&&crews.some(c=>String(c.id)===crew))return crew;}
 return '';
}
export const missingCrewPiles=(rows=[],crews=[])=>crewChoiceNeeded(crews)?rows.filter(r=>r?.terminada&&!id(r.cuadrilla_id)):[];
export const crewName=(crews=[],crewId)=>crews.find(c=>String(c.id)===id(crewId))?.nombre||'';
// Pilas terminadas por cuadrilla, en el orden en que aparecen las cuadrillas.
export function pilesByCrew(rows=[],crews=[]){
 const done=rows.filter(r=>r?.terminada),sole=crews.length===1?String(crews[0].id):'';
 const counts=new Map();
 for(const r of done){const crew=id(r.cuadrilla_id)||sole;counts.set(crew,(counts.get(crew)||0)+1);}
 return [...counts].map(([crew,count])=>({id:crew,nombre:crew?crewName(crews,crew)||`Cuadrilla ${crew}`:'Sin cuadrilla',count}));
}

// --- Jornada por cuadrilla ---
// Clave de la cuadrilla de una jornada. Las jornadas antiguas sin cuadrilla de una obra
// con una sola cuadrilla se cuentan en ella; si no, '' es "todas las cuadrillas".
export const journalCrewKey=(session,crews=[])=>id(session?.cuadrilla_id)||(crews.length===1?String(crews[0].id):'');
// Cuadrilla propuesta al iniciar una jornada: la única de la obra, o la del usuario si tiene una sola.
export function defaultJournalCrew(crews=[]){
 if(crews.length===1)return String(crews[0].id);
 const mine=crews.filter(c=>c.mia);
 return mine.length===1?String(mine[0].id):'';
}
// Busca la jornada que corresponde a la partida, el día y la cuadrilla elegida.
// Devuelve la jornada a continuar, o el motivo por el que no se puede abrir otra.
export function findJournal(sessions=[],{partId,date,crew='',crews=[]}){
 const day=sessions.filter(s=>String(s.partida_id)===String(partId)&&s.fecha===date);
 const exact=day.find(s=>journalCrewKey(s,crews)===crew);
 if(exact)return {session:exact,blocked:exact.estado==='abierta'?'':'Esta jornada ya está registrada. Consulta el historial de reportes.'};
 const shared=day.find(s=>journalCrewKey(s,crews)==='');
 if(shared)return {session:shared,blocked:shared.estado==='abierta'?'':'Ese día ya tiene una jornada para todas las cuadrillas. Consulta el historial de reportes.',shared:true};
 if(!crew&&day.length)return {session:null,blocked:'Ese día ya hay jornadas por cuadrilla. Elige tu cuadrilla para continuar la tuya.'};
 return {session:null,blocked:''};
}
// Un avance por cantidad del mismo día impide abrir la jornada si es de la misma cuadrilla o no tiene cuadrilla.
export const blockingReports=(reports=[],{partId,date,crew=''})=>reports.filter(r=>String(r.partida_id)===String(partId)&&r.fecha===date&&!r.specialty_session_id&&(!crew||!id(r.cuadrilla_id)||id(r.cuadrilla_id)===crew));
// Cuadrilla que ejecutó una pila: la de su jornada, o la elegida en la pila.
export function elementCrew(element,sessions=[],crews=[]){
 const session=sessions.find(s=>s.id===element?.sesion_id);
 if(!session)return '';
 return id(session.cuadrilla_id)||id((session.datos?.pilas||[]).find(p=>p.element_id===element.id)?.cuadrilla_id)||(crews.length===1?String(crews[0].id):'');
}
