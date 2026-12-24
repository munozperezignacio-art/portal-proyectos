import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {stripTypeScriptTypes} from 'node:module';
import assert from 'node:assert/strict';

// Ejecuta el endpoint real con una base simulada: el cruce con la obra y la
// exclusión de datos privados deben cumplirse en el servidor.
const fields=[
 {id:'obra',type:'data_lookup',source:'works',label:'Obra',selectorKey:'nombre',required:true},
 {id:'persona',type:'data_lookup',source:'personnel',label:'Trabajador',selectorKey:'nombre',autofillKeys:['cargo','fecha_ingreso_obra','rut','sueldo_base']}
];
const form={id:1,empresa:'TEST',publico_token:'published-token',titulo:'Inducción',campos:{items:fields,control_documental:{}}};
const people=[
 {id:1,nombre:'Ana',cargo:'Jornal',area:'Obra',centro_gestion_id:10,fecha_asig:'2026-03-05',rut:'1-9',sueldo_base:1,banco:'X',fono:'9',email:'a@x.cl'},
 {id:2,nombre:'Beto',cargo:'Capataz',centro_gestion_id:20,rut:'2-7',sueldo_base:2}
];
const centers=[{id:10,obra_id:1,obra_nombre:'Mercado'},{id:20,obra_id:2,obra_nombre:'Puente'}];
const works=[{id:1,nombre:'Mercado',centro_gestion_id:10},{id:2,nombre:'Puente',centro_gestion_id:20}];
const stored=[],selected={};
const result=async(table,filters,insert,columns)=>{
 if(columns)selected[table]=columns;
 if(table==='formulario_publico_intentos')return {count:0,data:[]};
 if(table==='prevencion_formularios')return {data:structuredClone(form)};
 if(table==='maestro_personal')return {data:people};
 if(table==='rrhh_personal_centros')return {data:[]};
 if(table==='obras')return filters.id?{data:works.find(w=>w.id===filters.id)||null}:{data:works};
 if(table==='prevencion_respuestas'&&insert){stored.push(structuredClone(insert));return {data:{id:stored.length}};}
 return {data:null};
};
globalThis.__personnelTestDb={auth:{getUser:async()=>({data:{user:null},error:{message:'none'}})},rpc:async name=>name==='formulario_centros_gestion'?{data:centers}:{data:[]},from:table=>{const filters={};let insert,columns;const run=()=>result(table,filters,insert,columns);const q={select:c=>{if(!insert)columns=c;return q},eq:(k,v)=>{filters[k]=v;return q},in:()=>q,gte:()=>q,order:()=>q,range:()=>q,insert:v=>{insert=v;return q},maybeSingle:run,single:run,then:(resolve,reject)=>run().then(resolve,reject)};return q;}};
let handler;globalThis.Deno={env:{get:k=>k==='SUPABASE_URL'?'https://example.test':'secret'},serve:fn=>{handler=fn}};
let source=await readFile(new URL('../../supabase/functions/formulario-publico/index.ts',import.meta.url),'utf8');
source=source.replace(/import "jsr:[^\n]+\n/,'').replace(/import \{ createClient \} from "https:[^\n]+\n/,'const createClient=()=>globalThis.__personnelTestDb;\n').replace(/(['"])\.\.\/_shared\/([^'"]+)\1/g,(_,quote,file)=>quote+new URL('../../supabase/functions/_shared/'+file,import.meta.url).href+quote);
await import('data:text/javascript;base64,'+Buffer.from(stripTypeScriptTypes(source)).toString('base64'));
const call=async body=>{const response=await handler(new Request('https://example.test',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:form.publico_token,...body})}));return {status:response.status,data:await response.json()};};
const privateKeys=['rut','sueldo_base','banco','fono','email'];

test('el enlace abierto no entrega la nómina al cargar el formulario', async()=>{
 const {status,data}=await call({action:'cargar'});
 assert.equal(status,200,JSON.stringify(data));
 assert.equal(data.catalogos.persona,undefined);
 assert.equal(data.catalogos.obra.length,2);
});
test('al elegir la obra sólo llega su personal, sin RUT ni sueldo', async()=>{
 const {status,data}=await call({action:'personal_centro',centro_gestion_id:10});
 assert.equal(status,200,JSON.stringify(data));
 assert.deepEqual(data.catalogos.persona,[{_id:'1:10',_display:'Ana · Jornal',centro_gestion_id:10,nombre:'Ana',cargo:'Jornal',fecha_ingreso_obra:'05-03-2026'}]);
 for(const key of privateKeys)assert.ok(!selected.maestro_personal.split(',').includes(key),key);
 assert.equal((await call({action:'personal_centro',centro_gestion_id:99})).status,403);
});
test('el envío rechaza a personal de otra obra y guarda sólo datos permitidos', async()=>{
 const base={action:'enviar',obra_id:1,centro_gestion_id:10,inspector:'Quien llena'};
 const obra={_id:'1',nombre:'Mercado'};
 const other=await call({...base,respuestas:{obra,persona:{_id:'2:20',nombre:'Beto'}}});
 assert.equal(other.status,403,JSON.stringify(other.data));
 const forged=await call({...base,respuestas:{obra,persona:{_id:'1:10',nombre:'Otro nombre',rut:'1-9',sueldo_base:999}}});
 assert.equal(forged.status,200,JSON.stringify(forged.data));
 assert.deepEqual(stored[0].respuestas.persona,{_id:'1:10',_display:'Ana · Jornal',nombre:'Ana',cargo:'Jornal',fecha_ingreso_obra:'05-03-2026'});
 assert.equal(stored[0].inspector,'Quien llena');
});
