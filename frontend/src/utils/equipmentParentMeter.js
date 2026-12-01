// Display-only inheritance: never creates usage rows or copies costs/history.
export function withParentMeters(equipment) {
 const byId=new Map(equipment.map(e=>[String(e.id),e]));
 return equipment.map(e=>{const p=byId.get(String(e.equipo_principal_id));
  if(!p||p.empresa!==e.empresa||p.equipo_principal_id)return e;
  return {...e,horometro_propio:e.horometro_inicial,horometro_inicial:p.horometro_inicial,horometro_origen:p.patente||p.tipo};
 });
}
