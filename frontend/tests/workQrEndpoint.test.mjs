import {readFile} from 'node:fs/promises';import {stripTypeScriptTypes} from 'node:module';import assert from 'node:assert/strict';
let saved,handler,active=true,member=true;
const form={id:1,empresa:'TEST',titulo:'Registro',publico_token:'form-token-1',campos:{items:[{id:'work',type:'text',label:'Obra'},{id:'name',type:'text',label:'Informante',autoSource:'actor.nombre'},{id:'day',type:'date',label:'Fecha',required:true}],control_documental:{todas_las_obras:true}}};
const work={id:2,nombre:'Asturias III',empresa:'TEST',estado:'Activa',centro_gestion_id:20};
globalThis.__workQrDb={auth:{getUser:async()=>({data:{user:null}})},rpc:async name=>({data:name==='obra_formulario_actor'?(member?[{id:7,nombre:'Persona autorizada',rut:'12345678-5',cargo:'Trabajador'}]:[]):[{id:20,obra_id:2,obra_nombre:work.nombre}]}),from:table=>{
 let insert;const filters={};const q={select(){return q;},eq(k,v){filters[k]=v;return q;},gte(){return q;},order(){return q;},range(){return q;},single(){return q;},maybeSingle(){return q;},insert(value){insert=value;return q;},then(a,b){let result={data:null,count:0};
 if(table==='obra_formularios_qr')result.data={obra_id:2,activo:active};
 if(table==='obras')result.data=work;
 if(table==='prevencion_formularios')result.data=structuredClone(form);
 if(table==='prevencion_respuestas'){saved=insert;result.data={id:99};}
 return Promise.resolve(result).then(a,b);}};return q;
}};
globalThis.Deno={env:{get:()=> 'test'},serve:fn=>{handler=fn;}};
let source=await readFile(new URL('../../supabase/functions/formulario-publico/index.ts',import.meta.url),'utf8');
source=source.replace(/import "jsr:[^\n]+\n/,'').replace(/import \{ createClient \} from "https:[^\n]+\n/,'const createClient=()=>globalThis.__workQrDb;\n').replace(/(['"])\.\.\/_shared\/([^'"]+)\1/g,(_,quote,file)=>quote+new URL('../../supabase/functions/_shared/'+file,import.meta.url).href+quote);
await import('data:text/javascript;base64,'+Buffer.from(stripTypeScriptTypes(source)).toString('base64'));
const context={token:'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',rut:'12.345.678-5'};
const request=body=>handler(new Request('https://test',{method:'POST',body:JSON.stringify({token:form.publico_token,workQrContext:context,...body})}));
let response=await request({action:'cargar'});assert.equal(response.status,200,await response.clone().text());const loaded=await response.json();assert.equal(loaded.initialAnswers.work,'Asturias III');assert.equal(loaded.initialAnswers.name,'Persona autorizada');assert(loaded.lockedFields.includes('work'));
response=await request({action:'enviar',obra_id:999,proyecto_nombre:'Otra',inspector:'Falso',respuestas:{work:'Otra',name:'Falso',day:'2026-12-02'}});assert.equal(response.status,200,await response.clone().text());assert.equal(saved.proyecto_nombre,'Asturias III');assert.equal(saved.inspector,'Persona autorizada');assert.equal(saved.respuestas.work,'Asturias III');assert.equal(saved.respuestas.name,'Persona autorizada');
response=await request({action:'enviar',respuestas:{}});assert.equal(response.status,400);
work.estado=null;assert.equal((await request({action:'cargar'})).status,200);
response=await request({action:'enviar',workQrContext:null,inspector:'Persona sin obra',respuestas:{day:'2026-12-03'}});assert.equal(response.status,200,await response.clone().text());assert.equal(saved.formulario_id,form.id);assert.equal(saved.obra_id,null);assert.equal(saved.centro_gestion_id,null);assert.equal(saved.proyecto_nombre,null);
work.estado='Terminada';assert.equal((await request({action:'cargar'})).status,403);work.estado='Activa';
member=false;assert.equal((await request({action:'cargar'})).status,403);member=true;active=false;assert.equal((await request({action:'cargar'})).status,403);
console.log('PASS actual endpoint: trusted work/person, tamper rejection, required date, nonmember and disabled QR');
