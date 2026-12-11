import {createClient} from 'https://esm.sh/@supabase/supabase-js@2.110.6';
import {syncTrelloSnapshot} from '../_shared/trelloSync.mjs';
import {loadPilotSnapshot} from './source.mjs';
import {syncCurveCover} from './cover.mjs';
import {renderCurve} from './renderCurve.mjs';
import {linkTarget,validateCardLink} from './links.mjs';

const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,apikey,content-type,x-client-info','Access-Control-Allow-Methods':'POST,OPTIONS'};
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:cors});
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:cors});
 if(req.method!=='POST')return reply({error:'Método no permitido'},405);
 const db=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false}});
 const key=Deno.env.get('TRELLO_API_KEY'),token=Deno.env.get('TRELLO_TOKEN');
 try{
  const body=await req.json();
  const {data:cron,error:cronError}=await db.rpc('verify_internal_cron_secret',{p_secret:req.headers.get('x-cron-secret')||''});
  const internal=!cronError&&cron===true;
  if(!internal){
   if(!Number.isSafeInteger(body.obra_id)||body.obra_id<=0)return reply({error:'Selecciona una obra válida.'},400);
   const auth=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_ANON_KEY')!,{global:{headers:{Authorization:req.headers.get('Authorization')||''}},auth:{persistSession:false}});
   const {data:{user},error}=await auth.auth.getUser();
   if(error||!user)return reply({error:'Sesión no válida.'},401);
   const {data:allowed,error:permissionError}=await auth.rpc('puede_configurar_trello',{p_obra:body.obra_id});
   if(permissionError||allowed!==true)return reply({error:'No tienes permiso para editar la ficha de esta obra.'},403);
   if(!['save','sync'].includes(body.action))return reply({error:'Acción inválida.'},400);
   const {data:work,error:workError}=await db.from('obras').select('id,empresa').eq('id',body.obra_id).single();
   if(workError||work?.empresa!=='EMINSG')return reply({error:'Este tablero de pruebas está configurado solo para EMINSG.'},403);
   if(body.action==='save'){
    if(typeof body.url!=='string'||body.url.length>500)return reply({error:'Enlace inválido.'},400);
    if(!body.url.trim()){
     const {error}=await db.from('obra_trello_vinculos').delete().eq('obra_id',work.id).eq('empresa',work.empresa);
     if(error)throw new Error('No se pudo desvincular la tarjeta.');
     return reply({success:true,link:null});
    }
    const card=await validateCardLink(body.url,key,token);
    const {data:previous}=await db.from('obra_trello_vinculos').select('*').eq('obra_id',work.id).maybeSingle();
    const same=previous?.tarjeta_id===card.tarjeta_id;
    const {data:link,error}=await db.from('obra_trello_vinculos').upsert({obra_id:work.id,empresa:work.empresa,...card,activa:body.active!==false,
     estado:same?previous.estado:'Pendiente',ultimo_error:same?previous.ultimo_error:null,ultima_sincronizacion:same?previous.ultima_sincronizacion:null,updated_at:new Date().toISOString()}).select().single();
    if(error)throw new Error(error.code==='23505'?'Esta tarjeta ya está vinculada a otra obra.':'No se pudo guardar el enlace.');
    return reply({success:true,link});
   }
  }
  const cutoff=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Santiago',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  let query=db.from('obra_trello_vinculos').select('*').eq('empresa','EMINSG');
  query=internal?query.eq('activa',true):query.eq('obra_id',body.obra_id);
  const {data:links,error}=await query.order('obra_id');
  if(error)throw new Error('No se pudieron cargar los vínculos de Trello.');
  if(!internal&&!links?.length)return reply({error:'Guarda primero el enlace de la tarjeta.'},409);
  const results=[];
  for(const link of links||[]){
   const apply=internal?body.apply===true:true;
   try{
    const snapshot=await loadPilotSnapshot(db,cutoff,link.obra_id,link.empresa);
    const target=linkTarget(link);
    const result=await syncTrelloSnapshot({snapshot,key,token,target,dryRun:!apply});
    const cover=await syncCurveCover({snapshot,key,token,target,dryRun:!apply,render:renderCurve});
    const {curve,...summary}=snapshot;
    if(apply){const {error:saveError}=await db.from('obra_trello_vinculos').update({estado:'Sincronizado',ultimo_error:null,ultima_sincronizacion:new Date().toISOString()}).eq('obra_id',link.obra_id).eq('tarjeta_id',link.tarjeta_id);if(saveError)throw new Error('Trello actualizado; no se pudo guardar el estado.');}
    results.push({obra_id:link.obra_id,snapshot:summary,...result,cover});
   }catch(error){
    const message=error instanceof Error?error.message:'Error de sincronización';
    if(apply)await db.from('obra_trello_vinculos').update({estado:'Revisar',ultimo_error:message}).eq('obra_id',link.obra_id).eq('tarjeta_id',link.tarjeta_id);
    results.push({obra_id:link.obra_id,error:message});
   }
  }
  return reply({success:results.every(r=>!r.error),results});
 }catch(error){return reply({error:error instanceof Error?error.message:'Error de sincronización'},400);}
});
