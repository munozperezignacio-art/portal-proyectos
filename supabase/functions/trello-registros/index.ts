import {createClient} from 'https://esm.sh/@supabase/supabase-js@2.110.6';
import {jsPDF} from 'npm:jspdf@4.2.1';
import {BOARD,COMPANY,recordModel,machineryModel,webForm,WEB_PDF_VERSION} from './model.mjs';
import {trelloClient,ensureFields,syncRecord} from './trello.mjs';
import {generateFormPdf} from './pdf.mjs';
import {readMachineryExport,createMachineryPdf} from './machinery.mjs';

const json=(body:unknown,status=200)=>Response.json(body,{status});
Deno.serve(async(req)=>{
 if(req.method!=='POST')return json({error:'Método no permitido'},405);
 const db=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false}});
 const owner=crypto.randomUUID();let locked=false;
 const checked=async(query:any)=>{const result=await query;if(result.error)throw new Error('No se pudo completar la operación de registros en Obraxis.');return result.data;};
 const all=async(factory:any)=>{const result=[];for(let from=0;from<100000;from+=500){const data=await checked(factory().range(from,from+499));result.push(...data);if(data.length<500)return result;}throw new Error('Se requiere ampliar la paginación de registros.');};
 // Las fotos y firmas se guardan en Storage como referencias storage://; jsPDF necesita el contenido.
 const inline=async(value:any):Promise<any>=>{
  if(typeof value==='string'&&value.startsWith('storage://')){
   const prefix=`storage://archivos-empresa/${COMPANY}/`;
   if(!value.startsWith(prefix)||value.includes('..')||value.length>1024)throw new Error('El registro referencia un archivo fuera de EMINSG.');
   const {data,error}=await db.storage.from('archivos-empresa').download(value.slice('storage://archivos-empresa/'.length));
   if(error||!data)throw new Error('No se pudo leer un archivo adjunto del registro.');
   const bytes=new Uint8Array(await data.arrayBuffer());let binary='';
   for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));
   return `data:${data.type||'application/octet-stream'};base64,${btoa(binary)}`;
  }
  if(Array.isArray(value)){const out=[];for(const item of value)out.push(await inline(item));return out;}
  if(value&&typeof value==='object'){const out:any={};for(const [key,item] of Object.entries(value))out[key]=await inline(item);return out;}
  return value;
 };
 const updateJob=(job:any,values:any)=>checked(db.from('trello_registros_envios').update(values).eq('fuente',job.fuente).eq('respuesta_id',job.respuesta_id));
 try{
  const {data:authorized,error}=await db.rpc('verify_internal_cron_secret',{p_secret:req.headers.get('x-cron-secret')||''});
  if(error||authorized!==true)return json({error:'Acceso interno requerido'},401);
  const body=await req.json().catch(()=>({}));
  const acquired=await checked(db.rpc('trello_registros_lock',{p_owner:owner}));
  if(!acquired)return json({busy:true});locked=true;
  const started=Date.now();
  const api=trelloClient(Deno.env.get('TRELLO_API_KEY'),Deno.env.get('TRELLO_TOKEN'));
  const board=await api(`boards/${BOARD}?fields=id,name,closed`);
  if(board.id!==BOARD||board.closed)throw new Error('El tablero de registros está cerrado o no coincide.');
  const forms=await all(()=>db.from('prevencion_formularios').select('id,titulo').eq('empresa',COMPANY).order('id'));
  forms.push({id:-1,titulo:'Reporte de maquinaria'});
  const mappings=await checked(db.from('trello_registros_listas').select('*'));
  const lists=await api(`boards/${BOARD}/lists?filter=all&fields=id,name,closed,idBoard`);
  let createdLists=0;
  for(const form of forms){
   const mapping=mappings.find((m:any)=>m.formulario_id===form.id);
   if(mapping)continue;
   if(Date.now()-started>35000)break;
   const duplicateTitle=forms.filter((f:any)=>f.titulo===form.titulo).length>1;
   const name=duplicateTitle?`${form.titulo} · Formulario ${form.id}`:form.titulo;
   const matches=lists.filter((l:any)=>l.name===name);
   if(matches.length>1||matches[0]?.closed)throw new Error(`Revisar columna ${name}: está repetida o archivada.`);
   const list=matches[0]||await api('lists','POST',{name,idBoard:BOARD,pos:'bottom'});
   await checked(db.from('trello_registros_listas').insert({formulario_id:form.id,lista_id:list.id,nombre:name}));
   mappings.push({formulario_id:form.id,lista_id:list.id,nombre:name});lists.push(list);createdLists++;
  }
  const fields=await ensureFields(api);
  const jobs=await checked(db.from('trello_registros_envios').select('*').neq('estado','Sincronizado').lte('siguiente_intento',new Date().toISOString()).order('respuesta_id').order('fuente').limit(15));
  if(!jobs.length){
   await checked(db.from('trello_registros_config').update({ultimo_error:null,actualizado_at:new Date().toISOString()}).eq('empresa',COMPANY));
   return json({success:true,createdLists,configuredLists:mappings.length,totalForms:forms.length,results:[]});
  }
  const equipment=await all(()=>db.from('inventario_maquinaria').select('id,empresa,tipo,marca,patente').eq('empresa',COMPANY).order('id'));
  const branding=await checked(db.from('config_empresa').select('logo_base64').eq('empresa',COMPANY).maybeSingle());
  const logo=branding?.logo_base64;
  const results=[];
  for(const job of jobs){
   // Un PDF con fotos consume mucha CPU: si la plataforma corta la ejecución, el bloqueo queda tomado
   // 10 minutos. Por eso cada vuelta termina sola tras pocos registros y el cron corre cada minuto.
   if(Date.now()-started>16000)break;
   try{
    // Renew ownership before every record; never continue after losing the lease.
    if(!await checked(db.rpc('trello_registros_lock',{p_owner:owner})))throw new Error('La ejecución perdió su bloqueo.');
    let model,pdf;
    if(job.fuente==='maquinaria'){
     const report=await checked(db.from('maquinaria_uso_diario').select('id,equipo_id,empresa').eq('id',job.respuesta_id).eq('empresa',COMPANY).single());
     const data=await readMachineryExport(db,{company:COMPANY,equipmentId:report.equipo_id,reportId:report.id});
     model=machineryModel(data.usage[0],equipment);
     const doc=await createMachineryPdf({...data,companyLogo:logo,jsPDF});
     pdf=new Uint8Array(doc.output('arraybuffer'));
    }else{
     const response=await checked(db.from('prevencion_respuestas').select('*').eq('id',job.respuesta_id).eq('formulario_id',job.formulario_id).single());
     const current=await checked(db.from('prevencion_formularios').select('id,empresa,titulo,campos,codigo,revision,fecha_revision').eq('id',job.formulario_id).eq('empresa',COMPANY).single());
     if(!current)throw new Error('El formulario ya no pertenece a EMINSG.');
     model=recordModel(response,job.formulario,equipment);
     const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Santiago',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
     const base64=await generateFormPdf({form:webForm(current,response),metadata:{inspector:response.inspector||'',proyecto_nombre:response.proyecto_nombre||'',fecha:today},answers:await inline(response.respuestas||{}),mainSignature:await inline(response.firma_url),companyLogo:logo,jsPDF});
     pdf=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
    }
    model.pdfName=model.pdfName.replace(/\.pdf$/,`-${WEB_PDF_VERSION}.pdf`);
    if(pdf.length>10*1024*1024)throw new Error('El PDF supera 10 MB. Revisar tamaño antes de enviarlo.');
    const mapping=mappings.find((m:any)=>m.formulario_id===job.formulario_id);
    if(!mapping)continue;
    const list=lists.find((l:any)=>l.id===mapping.lista_id);
    if(!list||list.closed)throw new Error('La columna fue archivada o movida.');
    if(body.preview===true){results.push({fuente:job.fuente,id:job.respuesta_id,title:model.title,values:model.values,pdfBytes:pdf.length});continue;}
    const synced=await syncRecord({api,model,listId:mapping.lista_id,cardId:job.tarjeta_id,fields,pdf,obsoleteAttachmentId:job.adjunto_id,replacePdf:job.reemplazar_pdf===true,onCard:async(card:any)=>updateJob(job,{tarjeta_id:card.id,tarjeta_url:card.shortUrl})});
    await updateJob(job,{estado:'Sincronizado',reemplazar_pdf:false,adjunto_id:synced.attachmentId,tarjeta_url:synced.url,ultimo_error:null,sincronizado_at:new Date().toISOString()});
    results.push({fuente:job.fuente,id:job.respuesta_id,...synced});
   }catch(error){
    const message=error instanceof Error?error.message:'Error al enviar el registro';
    await updateJob(job,{estado:'Reintentar',intentos:job.intentos+1,ultimo_error:message,siguiente_intento:new Date(Date.now()+Math.min(3600,60*2**Math.min(job.intentos,6))*1000).toISOString()});
    results.push({fuente:job.fuente,id:job.respuesta_id,error:message});
   }
  }
  await checked(db.from('trello_registros_config').update({ultimo_error:null,actualizado_at:new Date().toISOString()}).eq('empresa',COMPANY));
  return json({success:results.every(r=>!r.error),createdLists,configuredLists:mappings.length,totalForms:forms.length,results});
 }catch(error){
  const message=error instanceof Error?error.message:'Error de sincronización';
  if(locked)await db.from('trello_registros_config').update({ultimo_error:message,actualizado_at:new Date().toISOString()}).eq('empresa',COMPANY);
  return json({error:message},500);
 }finally{if(locked)await db.rpc('trello_registros_lock',{p_owner:owner,p_release:true});}
});
