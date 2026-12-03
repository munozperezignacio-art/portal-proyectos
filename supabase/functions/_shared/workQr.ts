import {mobileFormPermission,mobileWorkAllowed} from './mobileForms.mjs';
import {normalizeRut} from './equipmentQr.mjs';
import {workFormEligible} from './workForms.mjs';
import {resolveFormActor} from './formActor.ts';
export async function resolveWorkQr(db:any,req:Request,context:any) {
 if(!/^[0-9a-f-]{36}$/i.test(context?.token||''))throw new Error('QR de obra inválido.');
 const qr=await db.from('obra_formularios_qr').select('obra_id,activo').eq('token',context.token).maybeSingle();
 if(qr.error)throw qr.error;
 if(!qr.data?.activo)throw new Error('QR de obra no disponible.');
 const result=await db.from('obras').select('id,nombre,empresa,estado,centro_gestion_id,ubicacion,cliente,administrador,admin_contrato,oficina_tecnica,prevencionista').eq('id',qr.data.obra_id).single();
 if(result.error)throw result.error;
 const work=result.data;
 if((work.estado||'Activa')!=='Activa')throw new Error('Esta obra no está activa para nuevos registros.');
 let actor:any=null;
 const jwt=(req.headers.get('authorization')||'').replace(/^Bearer\s+/i,'');
 const auth=await db.auth.getUser(jwt);
 if(auth.data?.user){
  const u=await db.from('usuarios').select('id,nombre,usuario,trabajador_rut,cargo,empresa,rol,rol_base,obras,permisos').eq('auth_user_id',auth.data.user.id).eq('empresa',work.empresa).maybeSingle();
  if(u.error)throw u.error;
  if(!u.data)throw new Error('No tienes acceso a esta obra.');
  const r=await db.from('roles').select('permisos').eq('empresa',work.empresa).eq('nombre',u.data.rol).maybeSingle();
  if(r.error)throw r.error;
  const profile={...u.data,permisos:{...r.data?.permisos,...u.data.permisos}};
  if(!mobileWorkAllowed(profile,work.nombre)||!mobileFormPermission(profile,'crear'))throw new Error('Tu rol no permite registrar formularios en esta obra.');
  actor={id:u.data.id,nombre:u.data.nombre||u.data.usuario,rut:u.data.trabajador_rut,cargo:u.data.cargo,identidad:'usuario autenticado'};
 }else if(context.rut){
  const p=await db.rpc('obra_formulario_actor',{p_obra:work.id,p_rut:normalizeRut(context.rut)});
  if(p.error)throw p.error;
  if(p.data?.length===1)actor={...p.data[0],identidad:'declarada por RUT',asignado_obra:true};
  else {
   actor=await resolveFormActor(db,req,work.empresa,context);
   if(!actor)throw new Error('RUT no habilitado en la nómina de esta empresa.');
   if(context.continuar_sin_asignacion!==true)return {work,actor:null,confirmacion_requerida:true};
   actor={...actor,asignado_obra:false,continuo_sin_asignacion:true};
  }
 }
 return {work,actor};
}
export async function workQrAction(db:any,req:Request,body:any) {
 if(body.action==='obra_qr_admin'){
  const auth=await db.auth.getUser((req.headers.get('authorization')||'').replace(/^Bearer\s+/i,''));
  if(!auth.data?.user)throw new Error('Inicia sesión.');
  const u=await db.from('usuarios').select('empresa,rol,rol_base,obras,permisos').eq('auth_user_id',auth.data.user.id).single();
  if(u.error)throw u.error;
  const w=await db.from('obras').select('id,nombre,empresa').eq('id',body.obra_id).eq('empresa',u.data.empresa).single();
  if(w.error)throw w.error;
  const r=await db.from('roles').select('permisos').eq('empresa',u.data.empresa).eq('nombre',u.data.rol).maybeSingle();
  if(r.error)throw r.error;
  const actor={...u.data,permisos:{...r.data?.permisos,...u.data.permisos}};
  if(!mobileWorkAllowed(actor,w.data.nombre)||!mobileFormPermission(actor,'configurar'))throw new Error('Necesitas permiso para configurar formularios de esta obra.');
  const inserted=await db.from('obra_formularios_qr').upsert({obra_id:w.data.id},{onConflict:'obra_id',ignoreDuplicates:true});
  if(inserted.error)throw inserted.error;
  const qr=await db.from('obra_formularios_qr').select('token,activo').eq('obra_id',w.data.id).single();
  if(qr.error)throw qr.error;
  return {...qr.data,obra:w.data.nombre};
 }
 const {work,actor,confirmacion_requerida}=await resolveWorkQr(db,req,{token:body.token,rut:body.rut,continuar_sin_asignacion:body.continuar_sin_asignacion});
 if(confirmacion_requerida)return {obra:work.nombre,confirmacion_requerida:true};
 if(!actor)return {obra:work.nombre,identificacion_requerida:true};
 const forms=[];
 for(let offset=0;;offset+=100){
  const page=await db.from('prevencion_formularios').select('id,titulo,codigo,campos,publico_token').eq('empresa',work.empresa).order('id').range(offset,offset+99);
  if(page.error)throw page.error;
  forms.push(...(page.data||[]).filter((f:any)=>workFormEligible(f,work)).map((f:any)=>({id:f.id,titulo:f.titulo,codigo:f.codigo,token:f.publico_token})));
  if((page.data||[]).length<100)break;
 }
 return {obra:work.nombre,actor:{nombre:actor.nombre,cargo:actor.cargo},formularios:forms};
}
