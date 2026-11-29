import NetInfo from '@react-native-community/netinfo';
import {randomUUID} from 'expo-crypto';
import {supabase} from './supabase';
import {can,canAccessWork,type Profile} from './types';
import {formStorage} from './formStorage';
import {createFormStore,createDailyRefresh} from './offlineForms.mjs';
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
 const catalog:any[]=[];
 // Equipment-QR identity and machinery usage keep their dedicated workflows.
 for(const form of list.filter(f=>f.publico_token&&!f.campos?.control_documental?.equipo_checklist_id&&f.campos?.control_documental?.tipo_registro!=='maquinaria_uso')){
  const {data,error}=await supabase.functions.invoke('formulario-publico',{body:{action:'cargar',token:form.publico_token,mobile_catalog:true}});
  if(error||data?.error)throw new Error(`No se completó la descarga de formularios. ${data?.error||error?.message||''}`);
  const centers=(data.centros||[]).filter((c:any)=>!c.obra_nombre||canAccessWork(p,c.obra_nombre));
  if(data.form.campos?.control_documental?.personal_por_centro){
   for(const center of centers){const result=await supabase.functions.invoke('formulario-publico',{body:{action:'personal_centro',token:form.publico_token,centro_gestion_id:center.id}});if(result.error||result.data?.error)throw new Error('No se pudo descargar el personal del formulario.');for(const [id,items] of Object.entries(result.data.catalogos||{}))data.catalogos[id]=[...(data.catalogos[id]||[]),...(items as any[])];}
  }
  catalog.push({...data,centros:centers});
 }
 await store.catalog(catalog);return store.read();
}
