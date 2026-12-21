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
