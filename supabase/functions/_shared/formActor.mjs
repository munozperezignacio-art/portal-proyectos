export const ACTOR_COLUMNS=[{key:'nombre',label:'Nombre de quien realiza'},{key:'rut',label:'RUT'},{key:'cargo',label:'Cargo'}];
export const actorField=f=>f.type==='data_lookup'&&f.source==='actor'||['text','email','tel'].includes(f.type)&&['actor.nombre','actor.rut','actor.cargo'].includes(f.autoSource);
export function actorAutofill(fields,actor){
 const answers={},locked=[];
 for(const f of fields.filter(actorField)){
  if(f.type==='data_lookup'){
   const keys=[f.selectorKey||'nombre',...(f.autofillKeys||[])].filter(k=>['nombre','rut','cargo'].includes(k));
   answers[f.id]={_id:String(actor.id),_display:actor.nombre,...Object.fromEntries(keys.map(k=>[k,actor[k]||'Sin informar']))};
  }else answers[f.id]=actor[f.autoSource.slice(6)]||'Sin informar';
  locked.push(f.id);
 }
 return {answers,locked};
}
