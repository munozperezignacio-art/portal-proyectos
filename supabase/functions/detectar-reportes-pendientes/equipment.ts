import {renderEquipmentPendingEmail} from '../_shared/equipmentPendingEmail.mjs';
import {loadCompanyBranding} from '../_shared/companyBranding.mjs';

export async function processEquipmentPending(db:any) {
 const {data:jobs,error}=await db.rpc('collect_equipment_pending_mail');if(error)throw error;
 if(!jobs?.length)return {equipmentEmails:0};
 const {data:sender,error:senderError}=await db.from('config_empresa').select('email_sender').eq('empresa','Obraxis').maybeSingle();
 let accepted=0;
 const brandingCache=new Map();
 for(const job of jobs){
  try{
   if(senderError)throw senderError;
   const branding=await loadCompanyBranding(db,job.payload.company,'logo_url',brandingCache);
   const content=renderEquipmentPendingEmail(job.payload,branding);
   if(!content){await db.rpc('equipment_pending_mail_result',{p_id:job.id,p_state:'omitted',p_detail:'Sin pendientes'});continue;}
   const key=Deno.env.get('RESEND_API_KEY');if(!key)throw Error('Correo no configurado');
   const response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${key}`,'Content-Type':'application/json','Idempotency-Key':`equipment-pending-${job.id}`},body:JSON.stringify({from:`Obraxis <${sender?.email_sender||'notificaciones@obraxis.cl'}>`,to:[job.recipient],...content}),signal:AbortSignal.timeout(15000)});
   const result=await response.json(),ok=response.ok&&!!result.id;
   const saved=await db.rpc('equipment_pending_mail_result',{p_id:job.id,p_state:ok?'accepted':'failed',p_provider:result.id||null,p_detail:ok?'Aceptado por el proveedor; entrega no confirmada.':'El proveedor rechazó el envío. Revisar antes de reintentar.'});if(saved.error)throw saved.error;if(ok)accepted++;
  }catch{await db.rpc('equipment_pending_mail_result',{p_id:job.id,p_state:'uncertain',p_detail:'No reenviar automáticamente. Revisar el resultado con el proveedor.'});}
 }
 return {equipmentEmails:accepted};
}
