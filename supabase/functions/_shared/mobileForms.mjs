const bytes=new TextEncoder();
const key=secret=>crypto.subtle.importKey('raw',bytes.encode(`obraxis-mobile-form-v1:${secret}`),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
export async function signMobileForm(form,userId,secret){
 const payload=JSON.stringify({userId,form});
 const signature=Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',await key(secret),bytes.encode(payload))),b=>b.toString(16).padStart(2,'0')).join('');
 return {payload,signature};
}
export async function verifyMobileForm(snapshot,userId,form,secret){
 if(typeof snapshot?.payload!=='string'||snapshot.payload.length>2*1024*1024||!/^([a-f0-9]{64})$/.test(snapshot?.signature||''))throw new Error('Descarga nuevamente el formulario antes de crear otro registro.');
 const signature=Uint8Array.from(snapshot.signature.match(/../g),s=>parseInt(s,16));
 if(!await crypto.subtle.verify('HMAC',await key(secret),signature,bytes.encode(snapshot.payload)))throw new Error('La versión del formulario no es válida.');
 const saved=JSON.parse(snapshot.payload);
 if(saved.userId!==userId||saved.form.id!==form.id||saved.form.empresa!==form.empresa)throw new Error('La versión no pertenece al usuario y formulario.');
 return saved.form;
}
export function mobileFormPermission(profile,action){
 const role=`${profile.rol_base||''} ${profile.rol||''}`.toLowerCase();
 if(/superusuario|superadmin/.test(role)||(profile.empresa==='Obraxis'&&role.includes('admin')))return true;
 return [`formularios.formularios.${action}`,`prevencion.registros.${action}`].some(key=>{
  if(Object.hasOwn(profile.permisos||{},key))return profile.permisos[key]===true;
  if(/admin|gerencia|jefe|profesional|creador/.test(role))return true;
  if(/revisor|supervisor/.test(role))return action==='ver';
  return ['ver','crear'].includes(action);
 });
}
export function mobileWorkAllowed(profile,name){
 if(/superusuario|superadmin/i.test(`${profile.rol_base||''} ${profile.rol||''}`))return true;
 const works=(Array.isArray(profile.obras)?profile.obras:String(profile.obras||'').split(',')).map(s=>s.trim().toLocaleLowerCase('es-CL'));
 return works.includes('todas')||works.includes(String(name||'').trim().toLocaleLowerCase('es-CL'));
}
