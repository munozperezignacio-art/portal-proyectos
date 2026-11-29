// Shared with the web; the APK archives the complete mobile tree.
export function specialtyOptions(parts,settings=[],types=[],permissions={}){
 return parts.filter(p=>!p.es_titulo).map(part=>{
  const pile=settings.some(s=>String(s.partida_id)===String(part.id))&&(!Array.isArray(permissions.elements)||permissions.elements.some(e=>String(e.partida_id)===String(part.id)));
  const actions=[...(pile?[
   ...(permissions.can_execute?[{id:'execution',name:'Ejecución',specialty:'Pilas de grava',mode:'journal'}]:[]),
   ...(permissions.can_topography?[{id:'topography',name:'Topografía',specialty:'Pilas de grava',mode:'topography'}]:[])
  ]:[]),...types.filter(t=>t.activo!==false&&t.allowed===true&&(t.part_ids||[]).some(id=>String(id)===String(part.id))).map(t=>({id:t.id,name:t.nombre,specialty:t.especialidad,mode:'form',formId:t.formulario_id,token:t.token}))];
  return {...part,actions};
 }).filter(p=>p.actions.length).sort((a,b)=>a.partida.localeCompare(b.partida,'es',{numeric:true}));
}
