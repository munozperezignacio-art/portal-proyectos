import {workQuestion,workCatalog} from './formFields.mjs';
const norm=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
export const formItems=form=>Array.isArray(form.campos)?form.campos:form.campos?.items||[];
export function workContextField(field){
 if(workQuestion(field))return true;
 const label=norm(String(field.label||'').split('·').pop()).replace(/\s*\/\s*/g,'/');
 return ['text','radio','select'].includes(field.type)&&/^(obra y ciudad|proyecto\/centro de trabajo\/obra|obra\/centro(?: de trabajo)?|obra o (?:faena|centro de trabajo|lugar)|obra, (?:faena|fanea) o centro de trabajo)$/.test(label);
}
export function prepareWorkQrForm(form){
 const fields=formItems(form),workIds=new Set(fields.filter(workContextField).map(f=>String(f.id)));
 const items=fields.filter(f=>!(String(f.id).endsWith('_otro')&&workIds.has(String(f.id).slice(0,-5)))).map(f=>workContextField(f)&&f.type!=='data_lookup'?{...f,type:'text',autoSource:'work.nombre',showWhen:undefined}:f);
 return {...form,campos:Array.isArray(form.campos)?items:{...form.campos,items}};
}
export function workFormEligible(form, work) {
  const control=form.campos?.control_documental||{};
  if(!form.publico_token || control.equipo_checklist_id || control.tipo_registro==='maquinaria_uso' || control.qr_obra===false)return false;
  const allowed=control.centros_gestion_ids||[];
  if(control.todas_las_obras!==true && allowed.length && !allowed.some(id=>String(id)===String(work.centro_gestion_id)))return false;
  return formItems(form).some(workContextField);
}
// Only explicit semantic bindings and existing work fields are automatic.
// Never infer an accident victim, a signer or an approver from who submits.
export function workFormAutofill(form,work,actor,catalogs={}) {
  const answers={},locked=[];
  for(const field of formItems(form)) {
    let value;
    if(workContextField(field))value=field.type==='data_lookup'?workCatalog(field,[work])[0]:norm(field.label.split('·').pop())==='obra y ciudad'?[work.nombre,work.ubicacion].filter(Boolean).join(' · '):work.nombre;
    else if(field.autoSource?.startsWith('actor.') && ['text','email','tel'].includes(field.type)) {
      const key=field.autoSource.slice(6);if(['nombre','rut','cargo'].includes(key))value=actor[key];
    } else if(field.autoSource?.startsWith('work.') && field.type==='text') {
      const key=field.autoSource.slice(5);if(['ubicacion','cliente','administrador','admin_contrato','oficina_tecnica','prevencionista'].includes(key))value=work[key];
    } else if(field.type==='data_lookup' && field.source==='responsibles') {
      const label=norm(field.label.split('·').pop());
      const source=/^administrador(?: de obra| de obra\/centro)?$/.test(label)?'administrador':/^encargado de oficina tecnica$|^oficina tecnica$/.test(label)?'oficina_tecnica':/^prevencionista(?: de riesgos)?$/.test(label)?'prevencionista':null;
      const name=source?work[source]:null;
      const matches=name?(catalogs[field.id]||[]).filter(p=>norm(p.nombre)===norm(name)):[];
      if(matches.length===1)value=matches[0];
    }
    if(value!==undefined && value!==null && value!==''){answers[field.id]=value;locked.push(field.id);}
  }
  return {answers,locked};
}
