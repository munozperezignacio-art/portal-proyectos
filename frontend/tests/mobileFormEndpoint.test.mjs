import {readFile} from 'node:fs/promises';
import {stripTypeScriptTypes} from 'node:module';
import assert from 'node:assert/strict';
import {signMobileForm} from '../../supabase/functions/_shared/mobileForms.mjs';
const stored=[],form={id:1,empresa:'TEST',publico_token:'published-token',titulo:'Checklist',campos:[{id:'a',label:'Pregunta nueva',type:'text',required:true}],revision:2};
let validUser=true,permission=true,workAllowed=true,specialtyAllowed=true;
const result=async(table,filters,insert)=>{
 if(table==='formulario_publico_intentos')return {count:0,data:[]};
 if(table==='prevencion_formularios')return {data:structuredClone(form)};
 if(table==='usuarios')return {data:{id:1,auth_user_id:'user',empresa:'TEST',nombre:'Inspector',rol:'Operador',obras:workAllowed?['Mercado']:['Otra'],permisos:{'formularios.formularios.crear':permission,'prevencion.registros.crear':permission}}};
 if(table==='roles')return {data:{permisos:{}}};
 if(table==='obras')return {data:{id:1,nombre:'Mercado',centro_gestion_id:10}};
 if(table==='prevencion_respuestas'){
  if(insert){const row={...structuredClone(insert),id:stored.length+1};stored.push(row);return {data:{id:row.id}};}
  const row=stored.find(r=>r.respuestas._mobile.request_id===filters['respuestas->_mobile->>request_id']&&r.respuestas._mobile.user_id===filters['respuestas->_mobile->>user_id']);return {data:row?{id:row.id}:null};
 }
 return {data:null};
};
globalThis.__mobileTestDb={auth:{getUser:async()=>({data:{user:validUser?{id:'user'}:null},error:validUser?null:{message:'expired'}})},rpc:async(name)=>name==='specialty_registration_api'?(specialtyAllowed?{data:{obra_id:1,obra:'Mercado',partida_id:2,tipo:'Recepción',suma_avance:false}}:{error:{message:'Sin permiso de especialidad'}}):({data:[{id:10,obra_id:1,obra_nombre:'Mercado'}]}),from:table=>{const filters={};let insert;const q={select:()=>q,eq:(k,v)=>{filters[k]=v;return q},gte:()=>q,insert:v=>{insert=v;return q},maybeSingle:()=>result(table,filters,insert),single:()=>result(table,filters,insert),then:(resolve,reject)=>result(table,filters,insert).then(resolve,reject)};return q;}};
let handler;globalThis.Deno={env:{get:k=>k==='SUPABASE_URL'?'https://example.test':'secret'},serve:fn=>{handler=fn}};
let source=await readFile(new URL('../../supabase/functions/formulario-publico/index.ts',import.meta.url),'utf8');
source=source.replace(/import "jsr:[^\n]+\n/,'').replace(/import \{ createClient \} from "https:[^\n]+\n/,'const createClient=()=>globalThis.__mobileTestDb;\n').replace(/(['"])\.\.\/_shared\/([^'"]+)\1/g,(_,quote,file)=>quote+new URL('../../supabase/functions/_shared/'+file,import.meta.url).href+quote);
const code=stripTypeScriptTypes(source);await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
const original={...form,revision:1,campos:[{id:'old',label:'Pregunta original',type:'text',required:true}]};
const body={action:'enviar',token:form.publico_token,mobile_request_id:'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',mobile_snapshot:await signMobileForm(original,'user','secret'),obra_id:1,centro_gestion_id:10,respuestas:{old:'Respuesta original'}};
const call=()=>handler(new Request('https://example.test',{method:'POST',headers:{authorization:'Bearer test','Content-Type':'application/json'},body:JSON.stringify(body)}));
validUser=false;assert.equal((await call()).status,401);validUser=true;
permission=false;assert.equal((await call()).status,403);permission=true;
workAllowed=false;assert.equal((await call()).status,403);workAllowed=true;
let response=await call();assert.equal(response.status,200,await response.clone().text());assert.equal((await response.json()).id,1);
response=await call();assert.equal((await response.json()).replayed,true);assert.equal(stored.length,1);
assert.equal(stored[0].respuestas.old,'Respuesta original');assert.equal(stored[0].respuestas._qr_formulario.revision,1);assert.equal(form.revision,2);
body.mobile_request_id='bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb';body.specialty_context={workId:1,partida_id:2,tipo_id:'test'};body.respuestas._especialidad={partida_id:999,suma_avance:true};
specialtyAllowed=false;assert.equal((await call()).status,403);specialtyAllowed=true;
response=await call();assert.equal(response.status,200,await response.clone().text());assert.equal(stored[1].respuestas._especialidad.partida_id,2);assert.equal(stored[1].respuestas._especialidad.suma_avance,false);
response=await call();assert.equal((await response.json()).replayed,true);assert.equal(stored.length,2);
console.log('PASS actual endpoint: JWT, permissions, work scope, signed older version, response replay, current form untouched');
