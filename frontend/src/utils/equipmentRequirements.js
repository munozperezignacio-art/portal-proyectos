export const todayInChile=()=>new Date().toLocaleDateString('en-CA',{timeZone:'America/Santiago'});

export const requirementDraft=item=>({reporte:item.reporte_obligatorio===true,checklist:item.checklist_obligatorio===true,desde:item.obligaciones_desde||''});

// Solo los equipos cuya exigencia cambió. Sin exigencias no se guarda fecha; al activar sin fecha rige desde hoy.
export function requirementChanges(equipment,draft,today=todayInChile()) {
  const changes=[];
  for(const item of equipment){
    const next=draft[item.id];
    if(!next)continue;
    const on=next.reporte||next.checklist;
    const payload={reporte_obligatorio:!!next.reporte,checklist_obligatorio:!!next.checklist,obligaciones_desde:on?(next.desde||today):null};
    const before=requirementDraft(item);
    if(payload.reporte_obligatorio===before.reporte&&payload.checklist_obligatorio===before.checklist&&(payload.obligaciones_desde||'')===before.desde)continue;
    changes.push({id:item.id,patente:item.patente,payload});
  }
  return changes;
}
