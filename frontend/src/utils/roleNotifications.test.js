import test from 'node:test';import assert from 'node:assert/strict';import {PGlite} from '@electric-sql/pglite';import {readFileSync} from 'node:fs';
import {notificationRecipient} from '../../../supabase/functions/_shared/notificationRecipients.mjs';
const pref=(changes={})=>({email:false,mobile:false,web:true,works:'assigned',forms:'all',form_ids:[],equipment:'all',equipment_ids:[],...changes});
test('notification channels are independent and enforce current role/work',()=>{
 const row={empresa:'TEST',destinatario:'1',obra_nombre:'Lonco',payload:{role_notification:true,role_name:'Supervisor',works_scope:'assigned',channels:{web:true,email:false,mobile:false}}};
 const user={empresa:'TEST',id:1,rol:'Supervisor',obras:'Lonco'};
 assert.equal(notificationRecipient(row,user,'web'),true);assert.equal(notificationRecipient(row,user,'mobile'),false);assert.equal(notificationRecipient(row,user,'email'),false);
 assert.equal(notificationRecipient(row,{...user,obras:'Other'},'web'),false);assert.equal(notificationRecipient(row,{...user,rol:'Other'},'web'),false);
 row.payload.works_scope='all';assert.equal(notificationRecipient(row,{...user,obras:'Other'},'web'),true);
});
test('SQL routing: role settings, tenant/work/form filtering, dedup and email queue',async()=>{
 const db=new PGlite();try{await db.exec(`
 create role anon;create role authenticated;create role service_role;create schema private;create schema auth;
 create function auth.uid() returns uuid language sql as $$select '00000000-0000-0000-0000-000000000001'::uuid$$;
 create function private.obraxis_actor_can_manage_company(text) returns boolean language sql as $$select $1='TEST'$$;
 create function private.obraxis_actor_can_access_company(text) returns boolean language sql as $$select $1='TEST'$$;
 create table roles(id integer primary key,empresa text,nombre text,rol_base text,archivado boolean);
 create table usuarios(id integer,empresa text,rol text,rol_base text,usuario text,correo text,obras text,auth_user_id uuid);
 create table obras(id integer,empresa text,nombre text);
 create table prevencion_formularios(id integer,empresa text);
 create table inventario_maquinaria(id text,empresa text);
 create table maquinaria_uso_diario(id integer,empresa text,equipo_id text);
 create table maquinaria_mantenciones(id integer,empresa text,obra_nombre text,equipo_id text);
 create table maquinaria_fallas(id integer,empresa text,obra_nombre text,equipo_id text);
 create table inventario_materiales(id integer,empresa text,obra_nombre text);
 create table asistencia_personal(id integer,empresa text,obra_nombre text);
 create table prevencion_respuestas(id integer,formulario_id integer,obra_id integer);
 create table private.obra_notification_events(id uuid default gen_random_uuid(),empresa text,obra_id integer,event_key text,unique(empresa,obra_id,event_key));
 create table notificaciones_reglas(id uuid default gen_random_uuid(),empresa text,nombre text,evento_codigo text,modulo text,destinatarios_roles jsonb,canal_email boolean,canal_plataforma boolean,canal_push boolean,activa boolean,frecuencia text,hora_envio time,condiciones jsonb);
 create table notificaciones_entregas(id bigint generated always as identity,regla_id uuid,empresa text,evento_codigo text,obra_nombre text,canal text,destinatario text,asunto text,estado text,payload jsonb,enviada_at timestamptz);
 insert into roles values(1,'TEST','Supervisor',null,false),(2,'TEST','OT',null,false);
 insert into usuarios values(1,'TEST','Supervisor',null,'one','one@example.invalid','Lonco',null),(2,'TEST','Supervisor',null,'two','two@example.invalid','Coquimbo',null),(3,'TEST','OT',null,'three','three@example.invalid','Coquimbo',null);
 insert into obras values(1,'TEST','Lonco'),(2,'TEST','Coquimbo');
 insert into prevencion_formularios values(11,'TEST'),(12,'OTHER');
 `);
 await db.exec(readFileSync(new URL('../../../supabase/schema/role-notifications.sql',import.meta.url),'utf8'));
 await db.exec(readFileSync(new URL('../../../supabase/schema/notification-record-references.sql',import.meta.url),'utf8'));
 const save=(role,settings,expected={})=>db.query("select save_role_notifications('TEST',$1,$2,$3)",[role,JSON.stringify(settings),JSON.stringify(expected)]);
 await save(1,{obra_reporte_avance:pref({email:true})});await save(2,{obra_reporte_avance:pref({works:'all',mobile:true,web:false})});
 await db.query(`select private.emit_work_notification('TEST',1,'report:1','obra_reporte_avance','Nuevo reporte','{"reporte_ids":[5]}')`);
 let rows=(await db.query('select * from notificaciones_entregas')).rows;assert.equal(rows.length,3);assert.equal(rows.filter(r=>r.canal==='Correo').length,1);assert.deepEqual(rows.filter(r=>r.canal==='Plataforma').map(r=>r.destinatario).sort(),['1','3']);
 assert.deepEqual(rows[0].payload.reporte_ids,[5]);
 await db.query("select private.emit_work_notification('TEST',1,'report:1','obra_reporte_avance','Nuevo reporte','{}')");assert.equal((await db.query('select * from notificaciones_entregas')).rows.length,3);
 await assert.rejects(save(1,{}),/Recarga/);
 await assert.rejects(save(2,{prevencion_registro_recibido:pref({forms:'selected',form_ids:['12']})},{obra_reporte_avance:pref({works:'all',mobile:true,web:false})}),/Formulario ajeno/);
 await save(1,{prevencion_registro_recibido:pref({forms:'selected',form_ids:['11']})},{obra_reporte_avance:pref({email:true})});
 await db.exec('insert into prevencion_respuestas values(21,11,1)');rows=(await db.query("select * from notificaciones_entregas where evento_codigo='prevencion_registro_recibido'")).rows;assert.equal(rows.length,1);assert.equal(rows[0].destinatario,'1');
 await db.exec('insert into prevencion_respuestas values(22,11,null)');assert.equal((await db.query("select * from notificaciones_entregas where evento_codigo='prevencion_registro_recibido'")).rows.length,1);
 await save(1,{asistencia_registrada:pref()},{prevencion_registro_recibido:pref({forms:'selected',form_ids:['11']})});
 await db.exec("insert into asistencia_personal values(1,'TEST','Lonco'),(2,'TEST','Lonco'),(3,'TEST','Lonco')");
 assert.equal((await db.query("select * from notificaciones_entregas where evento_codigo='asistencia_registrada'")).rows.length,1);
 await db.exec("alter table prevencion_formularios add column campos jsonb; alter table prevencion_respuestas add column respuestas jsonb");
 await db.exec(readFileSync(new URL('../../../supabase/schema/form-answer-alerts.sql',import.meta.url),'utf8'));
 await db.exec(readFileSync(new URL('../../../supabase/schema/form-answer-alerts.sql',import.meta.url),'utf8'));
 const fields=[{id:'a',type:'radio',options:['Operativo','Revisar','Detener'],notifyAnswers:['Revisar','Detener']},{id:'b',type:'checkbox',options:['X','Y'],notifyAnswers:['Y']}];
 const matches=async(f,a)=>(await db.query('select private.form_has_notifiable_answer($1,$2) matched',[JSON.stringify(f),JSON.stringify(a)])).rows[0].matched;
 assert.equal(await matches(fields,{a:'Revisar'}),true);
 assert.equal(await matches(fields,{a:'Detener'}),true);
 assert.equal(await matches(fields,{a:'Operativo'}),false);
 assert.equal(await matches(fields,{b:['X','Y']}),true);
 assert.equal(await matches([{...fields[0],options:['Operativo']}],{a:'Revisar'}),false);
 assert.equal(await matches([{...fields[0],notifyAnswers:[]}],{a:'Revisar'}),false);
 assert.equal(await matches([{...fields[0],showWhen:{fieldId:'missing',equals:'Sí'}}],{a:'Revisar',missing:'Sí'}),false);
 assert.equal(await matches([{id:'group',type:'repeater',subFields:fields}],{group:[{a:'Revisar'}]}),true);
 await db.query('update prevencion_formularios set campos=$1 where id=11',[JSON.stringify(fields)]);
 await save(1,{formulario_respuesta_alerta:pref({email:true,forms:'selected',form_ids:['11']})},{asistencia_registrada:pref()});
 await db.exec("insert into prevencion_respuestas(id,formulario_id,obra_id,respuestas) values(30,11,1,'{\"a\":\"Revisar\",\"b\":[\"Y\"]}'),(31,11,2,'{\"a\":\"Detener\"}'),(32,11,1,'{\"a\":\"Operativo\"}')");
 const alerts=(await db.query("select * from notificaciones_entregas where evento_codigo='formulario_respuesta_alerta'")).rows;
 assert.equal(alerts.length,4); // each work's supervisor, two channels; not one per matching answer
 assert.deepEqual(alerts.filter(a=>a.payload.respuesta_id===30).map(a=>a.destinatario).sort(),['1','one@example.invalid']);
 assert.deepEqual(alerts.filter(a=>a.payload.respuesta_id===31).map(a=>a.destinatario).sort(),['2','two@example.invalid']);
 await db.exec("update prevencion_respuestas set respuestas='{\"a\":\"Detener\"}' where id=32");
 assert.equal((await db.query("select * from notificaciones_entregas where evento_codigo='formulario_respuesta_alerta'")).rows.length,4);
 await db.exec(`
 create table auth.users(id uuid,deleted_at timestamptz,banned_until timestamptz);
 alter table usuarios add column nombre text;
 alter table prevencion_formularios add column titulo text;
 alter table prevencion_respuestas add column created_at timestamptz default now(),add column inspector text;
 alter table inventario_maquinaria add column patente text;
 alter table inventario_maquinaria alter column id type integer using id::integer;
 insert into auth.users(id) values('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002');
 update usuarios set auth_user_id=('00000000-0000-0000-0000-00000000000'||id)::uuid where id in(1,2);
 insert into inventario_maquinaria values('7','TEST','EXC-7');
 create table private.equipment_pending_platform(empresa text,day date,usuario_id integer,obra_id integer,equipo_id integer,obra_nombre text,payload jsonb);
 create table private.equipment_pending_mail(id bigint generated always as identity,empresa text,day date,recipient text,usuario_id integer,payload jsonb,unique(empresa,day,recipient));
 create function private.equipment_pending_role_rows(date) returns table(usuario_id integer,empresa text,recipient text,name text,role_id integer,role_name text,config jsonb,obra_id integer,obra_nombre text,item jsonb) language sql as $$select 1,'TEST','one@example.invalid','One',1,'Supervisor','{"email":true,"works":"assigned"}'::jsonb,1,'Lonco','{"equipo_id":7,"clase":"Reporte"}'::jsonb$$;
 `);
 await db.exec(readFileSync(new URL('../../../supabase/schema/form-alert-digests.sql',import.meta.url),'utf8'));
 await db.exec(readFileSync(new URL('../../../supabase/schema/form-alert-digests.sql',import.meta.url),'utf8'));
 await db.exec(`insert into prevencion_respuestas(id,formulario_id,obra_id,respuestas,created_at) values
 (40,11,1,'{"a":"Revisar"}','2026-12-01T15:00:00Z'),
 (41,11,1,'{"a":"Detener","_qr_identidad":{"equipo_id":7}}','2026-12-01T16:00:00Z'),
 (42,11,2,'{"a":"Detener"}','2026-12-01T15:00:00Z'),
 (43,11,1,'{"a":"Revisar"}','2026-12-02T03:00:00Z');`);
 assert.equal((await db.query("select count(*)::int n from notificaciones_entregas where evento_codigo='formulario_respuesta_alerta' and canal='Correo'")).rows[0].n,2); // no new immediate mail
 const collect=async(fn,at)=>(await db.query('select private.'+fn+'($1::timestamptz) jobs',[at])).rows[0].jobs;
 assert.deepEqual(await collect('collect_form_alert_mail','2026-12-02T12:59:00Z'),[]);
 const morning=await collect('collect_form_alert_mail','2026-12-02T13:00:00Z');
 assert.equal(morning.length,2);
 assert.deepEqual(morning.find(j=>j.recipient==='one@example.invalid').payload.alerts.map(a=>a.response_id),[40]);
 assert.deepEqual(morning.find(j=>j.recipient==='two@example.invalid').payload.alerts.map(a=>a.response_id),[42]);
 assert.deepEqual(await collect('collect_form_alert_mail','2026-12-02T13:15:00Z'),[]);
 assert.deepEqual(await collect('collect_equipment_pending_mail','2026-12-02T13:59:00Z'),[]);
 const eleven=await collect('collect_equipment_pending_mail','2026-12-02T14:00:00Z');
 assert.equal(eleven.length,1);assert.equal(eleven[0].payload.items.length,1);assert.equal(eleven[0].payload.alerts[0].response_id,41);
 assert.deepEqual(await collect('collect_equipment_pending_mail','2026-12-02T14:15:00Z'),[]);
 assert.equal((await db.query("select private.form_alert_matches($1,$2) m",[JSON.stringify(fields),'{"a":"Revisar","b":["Y"]}'])).rows[0].m.length,2);
 // Snapshot does not change when the template is edited later.
 await db.exec("update prevencion_formularios set titulo='Título cambiado',campos='[]' where id=11");
 assert.equal((await db.query("select detail->'matches' m from private.form_alert_events where response_id=40")).rows[0].m[0].answer,'Revisar');
 await db.exec("update role_notifications set settings=jsonb_set(settings,'{formulario_respuesta_alerta,email}','false') where role_id=1");
 assert.equal((await db.query("select * from private.form_alert_mail_rows('2026-12-02',true)")).rows.length,0);
 await db.exec("update role_notifications set settings=jsonb_set(settings,'{formulario_respuesta_alerta,email}','true') where role_id=1");
 await db.exec("insert into private.form_alert_events select 60,empresa,formulario_id,obra_id,obra,equipo_id,'2027-06-01T16:00:00Z',detail from private.form_alert_events where response_id=40");
 assert.deepEqual(await collect('collect_form_alert_mail','2027-06-02T13:59:00Z'),[]);
 assert.equal((await collect('collect_form_alert_mail','2027-06-02T14:00:00Z')).length,1);
 assert.equal((await db.query("select has_function_privilege('authenticated','public.collect_form_alert_mail()','execute') allowed")).rows[0].allowed,false);
 }finally{await db.close();}
});

