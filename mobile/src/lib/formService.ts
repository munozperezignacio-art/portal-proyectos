import NetInfo from '@react-native-community/netinfo';
import {randomUUID} from 'expo-crypto';
import {supabase} from './supabase';
import {can,canAccessWork,type Profile} from './types';
import {formStorage} from './formStorage';
import {createFormStore,createDailyRefresh,downloadCatalog,fieldsOf} from './offlineForms.mjs';
const stores=new Map<string,ReturnType<typeof createFormStore>>();
const downloads=new Map<string,ReturnType<typeof createDailyRefresh>>();
async function responseError(result:any){if(result.data?.error)return result.data.error;try{const body=await result.error?.context?.json();if(body?.error)return body.error;}catch{}return result.error?.message||'No fue posible sincronizar';}
export const canReadForms=(p:Profile|null)=>can(p,'formularios.formularios.ver')||can(p,'prevencion.registros.ver');
export const canFillForms=(p:Profile|null)=>can(p,'formularios.formularios.crear')||can(p,'prevencion.registros.crear');
export async function online(){const n=await NetInfo.fetch();return n.isConnected===true&&n.isInternetReachable!==false;}
export function formsFor(p:Profile){
 const scope=`${p.empresa}:${p.auth_user_id||p.id}`;
 if(!stores.has(scope))stores.set(scope,createFormStore({storage:formStorage,scope,uuid:randomUUID,send:async(record:any)=>{
  if(!await online())throw new Error('Sin conexión. Guardado en este teléfono.');
  const {data:session}=await supabase.auth.getSession();
  if(!session.session||session.session.user.id!==p.auth_user_id)throw new Error('Vuelve a iniciar sesión con el usuario que creó este registro.');
  if(!canFillForms(p)||record.context.workName&&!canAccessWork(p,record.context.workName))throw new Error('No tienes permiso para enviar este registro.');
  const {data,error}=await supabase.functions.invoke('formulario-publico',{body:{action:'enviar',token:record.bundle.form.publico_token,mobile_request_id:record.id,mobile_snapshot:record.bundle.mobile_snapshot,specialty_context:record.context.specialtyContext||null,centro_gestion_id:record.context.centerId||null,obra_id:record.context.workId||null,proyecto_nombre:record.context.workName||'Nivel empresa',inspector:p.nombre||p.usuario,respuestas:record.answers}});
  if(error||data?.error)throw new Error(await responseError({data,error}));
  return data;
 }}));
 return stores.get(scope)!;
}
type Progress={done:number;total:number}|null;
const progressListeners=new Set<(value:Progress)=>void>();
const announce=(value:Progress)=>progressListeners.forEach(listener=>listener(value));
/** Lets a screen show "Descargando 12 de 52" while the catalogue downloads. */
export function onFormDownloadProgress(listener:(value:Progress)=>void){progressListeners.add(listener);return()=>{progressListeners.delete(listener);};}
export async function downloadForms(p:Profile,force=false){
 if(!canReadForms(p))throw new Error('No tienes permiso para consultar formularios.');
 const scope=`${p.empresa}:${p.auth_user_id||p.id}`;
 if(!downloads.has(scope))downloads.set(scope,createDailyRefresh({storage:formStorage,key:`obraxis:forms:refresh:${scope}`,read:()=>formsFor(p).read(),refresh:()=>fetchFormCatalog(p),online}));
 return downloads.get(scope)!(force);
}
async function fetchFormCatalog(p:Profile){
 if(!canReadForms(p))throw new Error('No tienes permiso para consultar formularios.');
 const store=formsFor(p);if(!await online())return store.read();
 const list:any[]=[];
 for(let offset=0;;offset+=100){const {data,error}=await supabase.from('prevencion_formularios').select('id,publico_token,campos').eq('empresa',p.empresa).order('id').range(offset,offset+99);if(error)throw error;list.push(...data||[]);if((data||[]).length<100)break;}
 const previous=(await store.read()).catalog||[];
 // Equipment-QR identity and machinery usage keep their dedicated workflows.
 const forms=list.filter(f=>f.publico_token&&!f.campos?.control_documental?.equipo_checklist_id&&f.campos?.control_documental?.tipo_registro!=='maquinaria_uso');
 announce({done:0,total:forms.length});
 const {failed}=await downloadCatalog({forms,previous,progress:(done,total)=>announce({done,total}),save:(catalog,partial)=>store.catalog(catalog,partial),load:async form=>{
  const {data,error}=await supabase.functions.invoke('formulario-publico',{body:{action:'cargar',token:form.publico_token,mobile_catalog:true}});
  if(error||data?.error||!data?.form)throw new Error(data?.error||error?.message||'Respuesta incompleta');
  const centers=(data.centros||[]).filter((c:any)=>!c.obra_nombre||canAccessWork(p,c.obra_nombre));
  // Personnel by centre is only requested when the form really has a responsible-person field.
  if(data.form.campos?.control_documental?.personal_por_centro&&fieldsOf(data.form).some((f:any)=>f?.type==='data_lookup'&&f?.source==='responsibles')){
   const results=await Promise.all(centers.map((center:any)=>supabase.functions.invoke('formulario-publico',{body:{action:'personal_centro',token:form.publico_token,centro_gestion_id:center.id}})));
   for(const result of results){if(result.error||result.data?.error)throw new Error('No se pudo descargar el personal del formulario.');for(const [id,items] of Object.entries(result.data.catalogos||{}))data.catalogos[id]=[...(data.catalogos[id]||[]),...(items as any[])];}
  }
  return {...data,centros:centers};
 }}).finally(()=>announce(null));
 if(failed.length)throw new Error(`Se descargaron ${forms.length-failed.length} de ${forms.length} formularios. Revisa la conexión y toca «Actualizar ahora» para completar. ${failed[0].message}`);
 return store.read();
}
