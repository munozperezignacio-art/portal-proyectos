import {renderFormAlertEmail} from '../_shared/formAlertEmail.mjs';

export async function processFormAlerts(db:any) {
 const {data:jobs,error}=await db.rpc('collect_form_alert_mail');if(error)throw error;
 if(!jobs?.length)return {formAlertEmails:0};
 const {data:sender,error:senderError}=await db.from('config_empresa').select('email_sender').eq('empresa','Obraxis').maybeSingle();
 let accepted=0;
 for(const job of jobs){
  try{
   if(senderError)throw senderError;
   const {data:branding,error:brandError}=await db.from('config_empresa').select('logo_base64').eq('empresa',job.payload.company).maybeSingle();if(brandError)throw brandError;
   const content=renderFormAlertEmail(job.payload,branding);
   if(!content){await db.rpc('form_alert_mail_result',{p_id:job.id,p_state:'omitted',p_detail:'Sin alertas'});continue;}
   const key=Deno.env.get('RESEND_API_KEY');if(!key)throw Error('Correo no configurado');
   const response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${key}`,'Content-Type':'application/json','Idempotency-Key':`form-alert-digest-${job.id}`},body:JSON.stringify({from:`Obraxis <${sender?.email_sender||'notificaciones@obraxis.cl'}>`,to:[job.recipient],...content}),signal:AbortSignal.timeout(15000)});
   const result=await response.json(),ok=response.ok&&!!result.id;
   const saved=await db.rpc('form_alert_mail_result',{p_id:job.id,p_state:ok?'accepted':'failed',p_provider:result.id||null,p_detail:ok?'Aceptado por el proveedor; entrega no confirmada.':'Proveedor rechazó el envío. Revisar antes de reintentar.'});
   if(saved.error)throw saved.error;if(ok)accepted++;
  }catch{await db.rpc('form_alert_mail_result',{p_id:job.id,p_state:'uncertain',p_detail:'No reenviar automáticamente. Revisar con el proveedor.'});}
 }
 return {formAlertEmails:accepted};
}
