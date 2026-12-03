import {normalizeRut} from './equipmentQr.mjs';
import {mobileFormPermission} from './mobileForms.mjs';
export async function resolveFormActor(db:any,req:Request,empresa:string,context:any={}){
 const jwt=(req.headers.get('authorization')||'').replace(/^Bearer\s+/i,'');
 const auth=await db.auth.getUser(jwt);
 if(auth.data?.user){
  const u=await db.from('usuarios').select('id,nombre,usuario,trabajador_rut,cargo,empresa,rol,rol_base,obras,permisos').eq('auth_user_id',auth.data.user.id).eq('empresa',empresa).maybeSingle();
  if(u.error)throw u.error;
  if(!u.data)throw new Error('No tienes acceso a esta empresa.');
  const r=await db.from('roles').select('permisos').eq('empresa',empresa).eq('nombre',u.data.rol).maybeSingle();
  if(r.error)throw r.error;
  if(!mobileFormPermission({...u.data,permisos:{...r.data?.permisos,...u.data.permisos}},'crear'))throw new Error('Tu rol no permite registrar formularios.');
  return {id:u.data.id,nombre:u.data.nombre||u.data.usuario,rut:u.data.trabajador_rut,cargo:u.data.cargo,identidad:'usuario autenticado'};
 }
 if(!context?.rut)return null;
 const p=await db.rpc('formulario_persona_empresa',{p_empresa:empresa,p_rut:normalizeRut(context.rut)});
 if(p.error)throw p.error;
 if(p.data?.length!==1)throw new Error('RUT no habilitado en la nómina de esta empresa.');
 return {...p.data[0],identidad:'declarada por RUT'};
}
