import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {loadCompanyBranding,publicBranding} from "../_shared/companyBranding.mjs";
import {storeDataUrlsDeep,removeUploaded,isDataUrl} from "../_shared/storedFiles.mjs";
import { workCatalog, responsibleCatalog, personnelCatalog, removeHiddenAnswers, validateFormAnswers } from "../_shared/formFields.mjs";
import { normalizeRut, checklistCandidates } from '../_shared/equipmentQr.mjs';
import {signMobileForm,verifyMobileForm,mobileFormPermission,mobileWorkAllowed} from '../_shared/mobileForms.mjs';
import {resolveWorkQr,workQrAction} from '../_shared/workQr.ts';
import {workFormEligible,workFormAutofill,prepareWorkQrForm} from '../_shared/workForms.mjs';
import {actorField,actorAutofill} from '../_shared/formActor.mjs';
import {resolveFormActor} from '../_shared/formActor.ts';
import {markAssignedCompliance,markActorCompliance} from '../_shared/complianceMark.mjs';

const cors={"Access-Control-Allow-Origin":"https://www.obraxis.cl","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
const clean=(v:unknown,max=250)=>String(v??"").trim().slice(0,max);
const digest=async(v:string)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v)))).map(x=>x.toString(16).padStart(2,"0")).join("");

Deno.serve(async(req)=>{
  if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
  if(req.method!=="POST")return json({error:"Método no permitido"},405);
  const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if(!url||!key)return json({error:"Servicio no configurado"},500);
  const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  try{
    const body=await req.json();
    const action=clean(body?.action,20),token=clean(body?.token,160);
    if(token.length<8)return json({error:"Enlace inválido"},404);
    const ip=clean(req.headers.get("x-forwarded-for")?.split(",")[0]||"unknown",80);
    const [tokenHash,ipHash]=await Promise.all([digest(token),digest(ip)]);
    const since=new Date(Date.now()-15*60*1000).toISOString();
    const {count}=await db.from("formulario_publico_intentos").select("id",{count:"exact",head:true}).eq("token_hash",tokenHash).eq("ip_hash",ipHash).eq("accion",action).gte("created_at",since);
    const limit=action==="enviar"?12:80;
    if((count||0)>=limit)return json({error:"Demasiados intentos. Intenta nuevamente más tarde."},429);
    const log=async(exitoso:boolean)=>{await db.from("formulario_publico_intentos").insert({token_hash:tokenHash,ip_hash:ipHash,accion:action,exitoso});};
    if(['obra_qr','obra_qr_admin'].includes(action)){
      await log(false);
      try{return json(await workQrAction(db,req,body));}catch(error){return json({error:error.message||'No se pudo abrir el QR de obra.'},403);}
    }
    const {data:form,error:formError}=await db.from("prevencion_formularios").select("id,titulo,descripcion,categoria,campos,publico_token,codigo,revision,fecha_revision,empresa,cargos_obligados").eq("publico_token",token).maybeSingle();
    if(formError||!form){await log(false);return json({error:"Formulario no disponible"},404);}
    let workQr:any=null;
    if(body.workQrContext){
      await log(false);
      try{workQr=await resolveWorkQr(db,req,body.workQrContext);}catch(error){return json({error:error.message},403);}
      if(!workQr.actor||workQr.work.empresa!==form.empresa||!workFormEligible(form,workQr.work))return json({error:'Formulario no disponible para esta obra o persona.'},403);
      if(body.qrContext||body.specialty_context||body.mobile_catalog||body.mobile_request_id)return json({error:'Contextos incompatibles.'},400);
      form.campos=prepareWorkQrForm(form).campos;
      body.obra_id=workQr.work.id;body.centro_gestion_id=workQr.work.centro_gestion_id;body.proyecto_nombre=workQr.work.nombre;body.inspector=workQr.actor.nombre;
    }
    const mobile=body.mobile_catalog===true||Boolean(body.mobile_request_id);
    let mobileActor:any=null,mobileSnapshot:any=null;
    if(mobile){
      const jwt=(req.headers.get('authorization')||'').replace(/^Bearer\s+/i,'');
      const {data:identity,error:identityError}=await db.auth.getUser(jwt);
      if(identityError||!identity.user)return json({error:'Inicia sesión para sincronizar tus formularios.'},401);
      const actor=await db.from('usuarios').select('id,auth_user_id,empresa,nombre,usuario,rol,rol_base,obras,permisos').eq('auth_user_id',identity.user.id).eq('empresa',form.empresa).maybeSingle();
      if(actor.error||!actor.data)return json({error:'No tienes acceso a esta empresa.'},403);
      const role=await db.from('roles').select('permisos').eq('empresa',form.empresa).eq('nombre',actor.data.rol||actor.data.rol_base||'').maybeSingle();
      if(role.error)throw role.error;
      mobileActor={...actor.data,permisos:{...(role.data?.permisos||{}),...(actor.data.permisos||{})}};
      if(!mobileFormPermission(mobileActor,action==='enviar'?'crear':'ver'))return json({error:'Tu rol no permite esta acción sobre formularios.'},403);
      if(action==='enviar'){
        if(!/^[0-9a-f-]{36}$/i.test(body.mobile_request_id))return json({error:'Identificador de registro inválido.'},400);
        const work=await db.from('obras').select('nombre').eq('id',Number(body.obra_id)).eq('empresa',form.empresa).maybeSingle();
        if(work.error||!work.data||!mobileWorkAllowed(mobileActor,work.data.nombre))return json({error:'No tienes acceso a esta obra.'},403);
        const previous=await db.from('prevencion_respuestas').select('id').eq('formulario_id',form.id).eq('respuestas->_mobile->>request_id',body.mobile_request_id).eq('respuestas->_mobile->>user_id',identity.user.id).maybeSingle();
        if(previous.error)throw previous.error;
        if(previous.data)return json({id:previous.data.id,replayed:true});
        mobileSnapshot=await verifyMobileForm(body.mobile_snapshot,identity.user.id,form,key);
        // Keep current access restrictions; use the signed question version only.
        const items=Array.isArray(mobileSnapshot.campos)?mobileSnapshot.campos:mobileSnapshot.campos?.items||[];
        form.campos={...(Array.isArray(form.campos)?{}:form.campos),items};
        body.inspector=mobileActor.nombre||mobileActor.usuario;
      }
    }
    let specialtyContext:any=null;
    if(body.specialty_context){
      const caller=createClient(url,Deno.env.get('SUPABASE_ANON_KEY')||key,{global:{headers:{Authorization:req.headers.get('authorization')||''}},auth:{persistSession:false,autoRefreshToken:false}});
      const resolved=await caller.rpc('specialty_registration_api',{p_work:Number(body.specialty_context.workId),p_action:'resolve',p_data:{tipo_id:body.specialty_context.tipo_id,partida_id:body.specialty_context.partida_id,formulario_id:form.id}});
      if(resolved.error||!resolved.data)return json({error:resolved.error?.message||'Registro de especialidad no autorizado'},403);
      specialtyContext=resolved.data;
      body.obra_id=specialtyContext.obra_id;body.proyecto_nombre=specialtyContext.obra;
    }
    let qrEquipment:any=null,qrActor:any=null,qrWork:any=null,qrDate='';
    if(body.qrContext){
      const qrToken=clean(body.qrContext.token,100),rut=normalizeRut(body.qrContext.rut);
      if(!/^[a-f0-9]{48}$/.test(qrToken)||!rut)return json({error:'Identificación QR inválida'},403);
      const eq=await db.from('inventario_maquinaria').select('id,empresa,tipo,patente,marca,obra_nombre,horometro_inicial').eq('publico_token',qrToken).eq('empresa',form.empresa).maybeSingle();
      if(eq.error||!eq.data||!checklistCandidates(eq.data,[form]).includes(form.id))return json({error:'El formulario no corresponde al equipo del QR'},403);
      const config=await db.from('maquinaria_reporte_equipo').select('qr_activo').eq('equipo_id',eq.data.id).maybeSingle();
      if(config.error||config.data?.qr_activo===false)return json({error:'QR no disponible'},403);
      qrDate=clean(body.qrContext.fecha,10)||new Intl.DateTimeFormat('en-CA',{timeZone:'America/Santiago'}).format(new Date());
      const person=await db.rpc('equipo_qr_actor',{p_empresa:form.empresa,p_rut:rut,p_equipo:eq.data.id,p_fecha:qrDate});
      if(person.error||person.data?.length!==1)return json({error:'RUT no habilitado para este equipo y fecha. Revisa personal o la autorización del operador externo.'},403);
      qrEquipment=eq.data;qrActor={...person.data[0],rut};
      qrDate=clean(body.qrContext.fecha,10)||new Intl.DateTimeFormat('en-CA',{timeZone:'America/Santiago'}).format(new Date());
      const selectedWork=await db.rpc('equipo_obra_registro',{p_equipo:eq.data.id,p_fecha:qrDate,p_obra:Number(body.qrContext.obra_id)||null});
      if(selectedWork.error)return json({error:'Revisa la obra asignada al equipo para la fecha del checklist.'},409);
      qrWork=selectedWork.data;
      qrEquipment.obra_nombre=qrWork?.nombre||'';
    }
    if(form.campos?.control_documental?.equipo_checklist_id&&!qrEquipment)return json({error:'Abre este checklist desde el QR del equipo para identificarte.'},403);
    const fields=Array.isArray(form.campos)?form.campos:(form.campos?.items||[]);
    let formActor:any=workQr?.actor||qrActor||null;
    if(fields.some(actorField)&&!formActor){
      await log(false);
      try{formActor=await resolveFormActor(db,req,form.empresa,body.actorContext);}catch(error){return json({error:error.message},403);}
      if(!formActor){
        if(action==='cargar')return json({identificacion_requerida:true,titulo:form.titulo});
        return json({error:'Identifica quién realiza el formulario antes de enviarlo.'},403);
      }
    }
    const coreAnswers=qrEquipment?{qr_equipo:[qrEquipment.tipo,qrEquipment.patente].filter(Boolean).join(' · '),qr_rut:qrActor.rut,qr_nombre:qrActor.nombre,qr_cargo:qrActor.cargo||'Sin cargo informado',qr_fecha:qrDate}:{};
    const usage=form.campos?.control_documental?.tipo_registro==="maquinaria_uso";
    const usageField={source:"machinery",selectorKey:"patente",autofillKeys:["marca","tipo","horometro_inicial"]};
    const catalogFor=async(field:any,centers:any[])=>{
      if(field.source==='actor')return [];
      if(field.source==="machinery"){
        const results:any[]=[];
        const control=form.campos?.control_documental||{};
        const restricted=control.todas_las_obras!==true && Array.isArray(control.centros_gestion_ids) && control.centros_gestion_ids.length>0;
        const norm=(s:any)=>String(s||"").trim().toLowerCase();
        for(let offset=0;;offset+=500){
          const {data,error}=await db.from("inventario_maquinaria").select("id,tipo,patente,obra_nombre,marca,estado_equipo,horometro_inicial").eq("empresa",form.empresa).order("id").range(offset,offset+499);
          if(error)throw error;
          for(const eq of data||[]){
            const work=qrEquipment&&String(eq.id)===String(qrEquipment.id)?centers.find(c=>Number(c.obra_id)===Number(qrWork?.id)):centers.find(c=>c.obra_id && norm(c.obra_nombre)===norm(eq.obra_nombre));
            if(restricted&&!work)continue;
            const display=[eq.tipo,eq.patente].filter(Boolean).join(" · ")||"Equipo "+eq.id;
            const safe:any={equipo:display,tipo:eq.tipo,marca:eq.marca,patente:eq.patente,estado_equipo:eq.estado_equipo,horometro_inicial:eq.horometro_inicial};
            results.push({_id:String(eq.id),_display:display,obra_id:work?.obra_id||null,...Object.fromEntries([field.selectorKey,...(field.autofillKeys||[])].filter(k=>Object.hasOwn(safe,k)).map(k=>[k,safe[k]]))});
          }
          if(!data||data.length<500)return results;
        }
      }
      if(field.source==="responsibles"){
        if(!Array.isArray(field.cargos)||!field.cargos.length)return [];
        const today=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Santiago"}).format(new Date());
        const readAll=async(table:string,columns:string)=>{
          const rows:any[]=[];
          for(let offset=0;;offset+=1000){
            const {data,error}=await db.from(table).select(columns).eq("empresa",form.empresa).order("id").range(offset,offset+999);
            if(error)throw error;
            rows.push(...(data||[]));if(!data||data.length<1000)return rows;
          }
        };
        const [people,assignments]=await Promise.all([
          readAll("maestro_personal","id,nombre,cargo,centro_gestion_id,obra_nombre,fecha_asig,fecha_inicio_contrato,fecha_vencimiento_contrato"),
          readAll("rrhh_personal_centros","id,trabajador_id,centro_gestion_id,fecha_inicio,fecha_termino")
        ]);
        return responsibleCatalog(field,people,assignments,centers,today);
      }
      if(field.source==="personnel"){
        // La app sólo recibe personal de las obras a las que el usuario tiene acceso.
        const scope=mobileActor?centers.filter((center:any)=>!center.obra_nombre||mobileWorkAllowed(mobileActor,center.obra_nombre)):centers;
        if(!scope.length)return [];
        const today=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Santiago"}).format(new Date());
        const readAll=async(table:string,columns:string)=>{
          const rows:any[]=[];
          for(let offset=0;;offset+=1000){
            const {data,error}=await db.from(table).select(columns).eq("empresa",form.empresa).order("id").range(offset,offset+999);
            if(error)throw error;
            rows.push(...(data||[]));if(!data||data.length<1000)return rows;
          }
        };
        // Columnas explícitas: nunca RUT, remuneraciones, previsión, banco ni contacto.
        const [people,assignments]=await Promise.all([
          readAll("maestro_personal","id,nombre,cargo,area,centro_gestion_id,obra_nombre,fecha_asig,fecha_inicio_contrato,fecha_vencimiento_contrato"),
          readAll("rrhh_personal_centros","id,trabajador_id,centro_gestion_id,fecha_inicio,fecha_termino")
        ]);
        return personnelCatalog(field,people,assignments,scope,today);
      }
      if(field.source==="works"){
        const ids=centers.map((center:any)=>center.id);
        if(!ids.length)return [];
        const {data,error}=await db.from("obras").select("id,nombre,centro_gestion_id,admin_contrato,ubicacion,oficina_tecnica,cliente,prevencionista,tipo").eq("empresa",form.empresa).in("centro_gestion_id",ids).order("nombre");
        if(error)throw error;
        return workCatalog(field,data||[]);
      }
      const {data,error}=await db.rpc("formulario_catalogo_vinculado",{p_token:token,p_campo_id:String(field.id)});
      if(error)throw error;
      return Array.isArray(data)?data:[];
    };

    if(action==="personal_centro"){
      const byCenter=form.campos?.control_documental?.personal_por_centro===true;
      const peopleFields=fields.filter((f:any)=>f.type==="data_lookup"&&(f.source==="personnel"||(byCenter&&f.source==="responsibles")));
      if(!peopleFields.length)return json({error:"Acción no habilitada"},400);
      const {data:centers,error}=await db.rpc("formulario_centros_gestion",{p_token:token});
      if(error)throw error;
      const center=(centers||[]).find((c:any)=>Number(c.id)===Number(body.centro_gestion_id));
      if(workQr&&Number(center?.obra_id)!==Number(workQr.work.id))return json({error:'Centro no autorizado para este QR.'},403);
      if(!center){await log(false);return json({error:"Centro no autorizado"},403);}
      const entries=await Promise.all(peopleFields.map(async(f:any)=>[String(f.id),await catalogFor(f,[center])]));
      await log(true);return json({catalogos:Object.fromEntries(entries)});
    }
    if(action==="cargar"){
      const branding=publicBranding(await loadCompanyBranding(db,form.empresa,"logo_url,color_primario,color_secundario").catch(()=>null));
      const {data:allCenters,error:centerError}=await db.rpc("formulario_centros_gestion",{p_token:token});
      if(centerError)throw centerError;
      const centers=workQr?(allCenters||[]).filter((c:any)=>Number(c.obra_id)===Number(workQr.work.id)):allCenters;
      if(workQr&&!centers?.length)return json({error:'El formulario no está habilitado para esta obra.'},403);
      const storedFields:any=form.campos;
      const fields=Array.isArray(storedFields)?storedFields:(storedFields?.items||[]);
      const linkedFields=fields.filter((field:any)=>field?.type==="data_lookup"&&field?.id&&(workQr||!(storedFields?.control_documental?.personal_por_centro===true&&field.source==="responsibles"))
        // En el enlace abierto el personal se entrega sólo al elegir la obra o centro, nunca la nómina completa.
        &&(workQr||mobile||field.source!=="personnel"));
      const catalogEntries=await Promise.all(linkedFields.map(async(field:any)=>{
        return[String(field.id),await catalogFor(field,Array.isArray(centers)?centers:[])];
      }));
      if(usage)catalogEntries.push(["__usage_equipment",await catalogFor(usageField,centers||[])]);
      const initialAnswers:any={},initialMetadata:any={};
      let lockedFields:string[]=[];
      if(workQr){
        const automatic=workFormAutofill(form,workQr.work,workQr.actor,Object.fromEntries(catalogEntries));
        Object.assign(initialAnswers,automatic.answers);lockedFields=automatic.locked;
        Object.assign(initialMetadata,{obra_id:workQr.work.id,proyecto_nombre:workQr.work.nombre,centro_gestion_id:workQr.work.centro_gestion_id,inspector:workQr.actor.nombre});
      }
      if(specialtyContext){
        const center=(centers||[]).find((c:any)=>Number(c.obra_id)===Number(specialtyContext.obra_id));
        if(!center)return json({error:'El formulario no está disponible para esta obra.'},403);
        Object.assign(initialMetadata,{proyecto_nombre:specialtyContext.obra,obra_id:specialtyContext.obra_id,centro_gestion_id:center.id});
      }
      if(qrEquipment){
        Object.assign(initialAnswers,Object.fromEntries(Object.entries(coreAnswers).filter(([id])=>fields.some((f:any)=>f.id===id))));
        if(fields.some((f:any)=>f.id==='qr_horometro'))initialAnswers.qr_horometro=qrEquipment.horometro_inicial??0;
        // Resolve the selected work from trusted assignments, never from editable answers.
        const center=(centers||[]).find((c:any)=>c.obra_nombre===qrEquipment.obra_nombre);
        Object.assign(initialMetadata,{proyecto_nombre:qrEquipment.obra_nombre||'',obra_id:qrWork?.id||'',centro_gestion_id:center?.id||'',inspector:qrActor.nombre});
        for(const f of fields){
          if(f.source==='machinery')initialAnswers[f.id]=(catalogEntries.find(([id]:any)=>id===String(f.id))?.[1]||[]).find((r:any)=>String(r._id)===String(qrEquipment.id));
          if(f.type==='text'&&/^obra(?:\s|$)/i.test(f.label))initialAnswers[f.id]=qrEquipment.obra_nombre||'Bodega / sin asignar';
          if(f.type==='text'&&/patente$/i.test(f.label))initialAnswers[f.id]=qrEquipment.patente;
          if(f.source==='works')initialAnswers[f.id]=(catalogEntries.find(([id]:any)=>id===String(f.id))?.[1]||[]).find((r:any)=>Number(r.obra_id)===Number(qrWork?.id));
        }
      }
      if(formActor&&fields.some(actorField)){
        const automatic=actorAutofill(fields,formActor);Object.assign(initialAnswers,automatic.answers);lockedFields=[...new Set([...lockedFields,...automatic.locked])];
        initialMetadata.inspector=formActor.nombre;
      }
      const mobileReady=!usage&&!form.campos?.control_documental?.equipo_checklist_id;
      const mobile_snapshot=mobileActor&&mobileReady?await signMobileForm(form,mobileActor.auth_user_id,key):null;
      await log(true); return json({form,branding:branding||null,centros:Array.isArray(centers)?centers:[],catalogos:Object.fromEntries(catalogEntries),initialAnswers,initialMetadata,lockedFields,mobile_snapshot,actor:fields.some(actorField)?formActor:null});
    }
    if(action!=="enviar")return json({error:"Acción inválida"},400);
    const answers=body?.respuestas;
    if(!answers||typeof answers!=="object"||Array.isArray(answers))return json({error:"Respuestas inválidas"},400);
    delete answers._mobile;
    delete answers._especialidad;
    delete answers._obra_qr;
    delete answers._quien_realiza;
    if(mobile&&usage)return json({error:'Los reportes de uso de maquinaria deben completarse en su módulo específico.'},400);
    if(qrEquipment){
      Object.assign(answers,Object.fromEntries(Object.entries(coreAnswers).filter(([id])=>fields.some((f:any)=>f.id===id))));
      if(fields.some((f:any)=>f.id==='qr_horometro')&&(!Number.isFinite(Number(answers.qr_horometro))||Number(answers.qr_horometro)<0))return json({error:'Ingresa un horómetro válido.'},400);
      body.obra_id=qrWork?.id||null;body.centro_gestion_id=qrWork?.centro_gestion_id||null;body.proyecto_nombre=qrWork?.nombre||null;
      for(const field of fields){
        if(field.source==='machinery'&&String(answers[field.id]?._id)!==String(qrEquipment.id))return json({error:'El checklist debe corresponder al equipo del QR.'},400);
        if(field.type==='text'&&/patente$/i.test(field.label))answers[field.id]=qrEquipment.patente;
        if(field.type==='text'&&/^obra(?:\s|$)/i.test(field.label))answers[field.id]=qrWork?.nombre||'Bodega / Sin asignar';
      }
      answers._qr_identidad={equipo_id:qrEquipment.id,patente:qrEquipment.patente,obra_id:qrWork?.id||null,obra_nombre:qrWork?.nombre||null,fecha:qrDate,rut:qrActor.rut,nombre:qrActor.nombre,cargo:qrActor.cargo,identidad:'declarada, RUT coincidente con personal'};
      answers._qr_formulario={id:form.id,titulo:form.titulo,campos:form.campos,codigo:form.codigo,revision:form.revision,fecha_revision:form.fecha_revision,empresa:form.empresa};
    }
    if(new TextEncoder().encode(JSON.stringify(answers)).length>10*1024*1024)return json({error:"El formulario supera el tamaño permitido"},413);
    const centerId=Number(body?.centro_gestion_id)||null,workId=Number(body?.obra_id)||null;
    let workName=clean(body?.proyecto_nombre,250)||null;
    const stored:any=form.campos,control=stored&&!Array.isArray(stored)?stored.control_documental||{}:{};
    const {data:authorizedCenters,error:scopeError}=await db.rpc("formulario_centros_gestion",{p_token:token});
    if(scopeError)throw scopeError;
    const centers=Array.isArray(authorizedCenters)?authorizedCenters:[];
    if((!qrEquipment&&!centerId&&workId)||(centerId&&!centers.some((center:any)=>Number(center.id)===centerId)))return json({error:"Centro de gestión no autorizado"},403);
    if(workId){const {data:work}=await db.from("obras").select("id,nombre,centro_gestion_id").eq("id",workId).eq("empresa",form.empresa).maybeSingle();if(!work||(Number(work.centro_gestion_id)||null)!==centerId)return json({error:"Obra no autorizada"},403);workName=work.nombre;}
    if(workQr){
      const scoped=centers.filter((c:any)=>Number(c.obra_id)===workQr.work.id);
      const catalogs=Object.fromEntries(await Promise.all(fields.filter((f:any)=>f.type==='data_lookup').map(async(f:any)=>[f.id,await catalogFor(f,scoped)])));
      Object.assign(answers,workFormAutofill(form,workQr.work,workQr.actor,catalogs).answers);
      answers._obra_qr={obra_id:workQr.work.id,obra_nombre:workQr.work.nombre,persona_id:workQr.actor.id,nombre:workQr.actor.nombre,rut:workQr.actor.rut,cargo:workQr.actor.cargo,identidad:workQr.actor.identidad,continuo_sin_asignacion:workQr.actor.continuo_sin_asignacion===true};
      answers._qr_formulario={id:form.id,titulo:form.titulo,campos:form.campos,codigo:form.codigo,revision:form.revision,fecha_revision:form.fecha_revision,empresa:form.empresa};
    }
    if(formActor&&fields.some(actorField)){
      Object.assign(answers,actorAutofill(fields,formActor).answers);
      answers._quien_realiza={...formActor,obra_id:workQr?.work.id||null};
    }
    removeHiddenAnswers(fields,answers);
    const validationErrors=validateFormAnswers(fields,answers);
    if(validationErrors.length)return json({error:validationErrors.join("\n")},400);
    for(const field of fields.filter((field:any)=>field.type==="data_lookup")){
      if(actorField(field))continue;
      const value=answers[field.id];
      if(!value)continue;
      if(value._id==="manual"&&!centerId&&!workId&&["works","responsibles"].includes(field.source)){
        const nombre=clean(value.nombre,field.source==="works"?250:200);
        if(!nombre)return json({error:`${field.label}: escribe un nombre.`},400);
        answers[field.id]={_id:"manual",_display:nombre,nombre};
        if(field.source==="works")workName=nombre;
        continue;
      }
      const catalog=await catalogFor(field,centers);
      const record=catalog.find((item:any)=>String(item._id)===String(value._id));
      if(!record||(field.source==="machinery"&&workId&&Number(record.obra_id)!==workId)||(record.centro_gestion_id&&Number(record.centro_gestion_id)!==centerId)||(field.source==="works"&&Number(record.obra_id)!==workId))return json({error:`${field.label}: registro no autorizado para esta obra.`},403);
      const keys=field.source==="works"?["nombre",...(field.autofillKeys||[])]:[field.selectorKey,...(field.autofillKeys||[])];
      answers[field.id]={_id:record._id,_display:record._display,...Object.fromEntries(keys.filter((key:string)=>Object.hasOwn(record,key)&&!key.startsWith("_")).map((key:string)=>[key,record[key]]))};
    }
    const responsibleField=fields.find((field:any)=>field.type==="data_lookup"&&field.source==="responsibles");
    const inspector=formActor?formActor.nombre:workQr?workQr.actor.nombre:qrActor?`${qrActor.nombre} · ${qrActor.cargo||''}`:clean(responsibleField?answers[responsibleField.id]?.nombre:body?.inspector,200)||"Trabajador Terreno",signature=clean(body?.firma_url,4*1024*1024)||null;
    if(usage){
      const selected=answers.equipo_patente;
      const equipment=(await catalogFor(usageField,centers)).find((r:any)=>r.patente && String(r.patente).toUpperCase()===String(selected?.patente||selected).toUpperCase() && (!workId||Number(r.obra_id)===workId));
      if(!equipment)return json({error:"Selecciona un equipo del inventario autorizado."},400);
    }
    if(mobileActor&&mobileSnapshot){answers._mobile={request_id:body.mobile_request_id,user_id:mobileActor.auth_user_id};answers._qr_formulario=mobileSnapshot;}
    if(specialtyContext)answers._especialidad=specialtyContext;
    // Fotos, firmas y adjuntos van a Storage; la fila guarda sólo la referencia.
    const uploaded:string[]=[],fileOptions={empresa:form.empresa,modulo:"checklists",cache:new Map()};
    let storedAnswers:any,storedSignature:any;
    try{storedAnswers=await storeDataUrlsDeep(db,fileOptions,answers,uploaded);storedSignature=isDataUrl(signature)?await storeDataUrlsDeep(db,fileOptions,signature,uploaded):signature;}
    catch(error){await removeUploaded(db,uploaded);await log(false);throw error;}
    const {data:saved,error:saveError}=await db.from("prevencion_respuestas").insert({formulario_id:form.id,centro_gestion_id:centerId,obra_id:workId,proyecto_nombre:workName,inspector,respuestas:storedAnswers,firma_url:storedSignature}).select("id").single();
    if(saveError)await removeUploaded(db,uploaded);
    if(saveError?.code==='23505'&&mobileActor){const previous=await db.from('prevencion_respuestas').select('id').eq('formulario_id',form.id).eq('respuestas->_mobile->>request_id',body.mobile_request_id).eq('respuestas->_mobile->>user_id',mobileActor.auth_user_id).maybeSingle();if(previous.data)return json({id:previous.data.id,replayed:true});}
    if(saveError){await log(false);throw saveError;}
    if(control.tipo_registro==="maquinaria_uso"){
      const patent=clean(((answers as any).equipo_patente?.patente || (answers as any).equipo_patente),40).toUpperCase();
      const initial=Number((answers as any).horometro_inicial),final=Number((answers as any).horometro_final);
      const{data:equipment}=await db.from("inventario_maquinaria").select("id,tipo,patente,obra_nombre,horometro_inicial,empresa").eq("empresa",form.empresa).ilike("patente",patent).maybeSingle();
      if(!equipment||!Number.isFinite(initial)||!Number.isFinite(final)||final<initial)throw new Error("Lecturas de maquinaria inválidas");
      const isMileage=(answers as any).unidad_medicion==="Kilometraje (km)";
      const{error:usageError}=await db.from("maquinaria_uso_diario").insert({equipo_id:String(equipment.id),equipo_tipo:equipment.tipo,equipo_patente:equipment.patente,obra_nombre:workName||equipment.obra_nombre||"Sin asignar",fecha:new Date().toISOString().slice(0,10),horometro_inicial:initial,horometro_final:final,horas_trabajadas:isMileage?0:Math.max(0,final-initial),combustible_cargado:Math.max(0,Number((answers as any).combustible)||0),operador:inspector,observaciones:clean((answers as any).observaciones,2000),empresa:form.empresa});
      if(usageError)throw usageError;
      await db.from("inventario_maquinaria").update({horometro_inicial:final}).eq("id",equipment.id).eq("empresa",form.empresa);
    }
    // Formulario abierto desde un cumplimiento asignado: queda marcado en el mismo envío.
    const cumplimiento=body?.asignacion_id?await markAssignedCompliance(db,{jwt:(req.headers.get('authorization')||'').replace(/^Bearer\s+/i,''),form,assignmentId:body.asignacion_id,date:body.fecha_cumplimiento,responseId:saved.id}):false;
    // Enviado por otra vía (QR de la obra o del equipo, o la lista de formularios): también cuenta para quien lo tiene asignado.
    const complianceActor=mobileActor?{userId:mobileActor.id,nombre:mobileActor.nombre||mobileActor.usuario}:formActor?(formActor.identidad==='usuario autenticado'?{userId:formActor.id,nombre:formActor.nombre}:{rut:formActor.rut,nombre:formActor.nombre}):null;
    const cumplimientoPorPersona=!cumplimiento&&complianceActor?await markActorCompliance(db,{form,actor:complianceActor,responseId:saved.id})>0:false;
    await log(true);return json({id:saved.id,cumplimiento:cumplimiento||cumplimientoPorPersona});
  }catch(error){console.error(error);return json({error:error instanceof Error?error.message:"Error inesperado"},500);}
});
