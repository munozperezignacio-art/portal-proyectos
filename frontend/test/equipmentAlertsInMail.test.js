import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {renderEquipmentPendingEmail} from '../../supabase/functions/_shared/equipmentPendingEmail.mjs';

const dir=new URL('../../supabase/migrations/',import.meta.url);
const load=suffix=>readFileSync(new URL(readdirSync(dir).find(name=>name.endsWith(suffix)),dir),'utf8');

test('SQL: respuestas marcadas del último checklist llegan a quienes reciben el correo de las 11:00',async t=>{
 const db=new PGlite();
 try{
  await db.exec(`create schema private;create schema auth;create table auth.users(id uuid primary key,deleted_at timestamptz,banned_until timestamptz);create role anon;create role authenticated;create role service_role;
   create table obras(id int primary key,empresa text,nombre text);
   create table roles(id int primary key,empresa text,nombre text,archivado boolean default false);
   create table usuarios(id int primary key,empresa text,usuario text,rol text,obras text,auth_user_id uuid,correo text,nombre text);
   create table role_notifications(empresa text,role_id int,settings jsonb,primary key(empresa,role_id));
   create table inventario_maquinaria(id int primary key,empresa text,patente text,tipo text);
   create table prevencion_formularios(id int primary key,empresa text,titulo text,campos jsonb);
   create table prevencion_respuestas(id int primary key,formulario_id int,obra_id int,respuestas jsonb,created_at timestamptz);
   create table private.form_alert_events(response_id bigint primary key,empresa text,formulario_id int,obra_id int,obra text,equipo_id int,received_at timestamptz,detail jsonb);
   create table private.equipment_pending_platform(empresa text,day date,usuario_id int,obra_id int,equipo_id int,obra_nombre text,payload jsonb,primary key(empresa,day,usuario_id,obra_id,equipo_id));
   create table private.equipment_pending_mail(id bigint generated always as identity,empresa text,day date,recipient text,usuario_id int,payload jsonb,unique(empresa,day,recipient));
   create function private.equipment_notice_workday(text,integer,date) returns boolean language sql stable as $$select extract(isodow from $3) between 1 and 5$$;
   create function private.equipment_pending_detail(text,date[]) returns text language sql as $$select $1$$;
   create function private.equipment_pending_role_rows(p_day date) returns table(usuario_id integer,empresa text,recipient text,name text,role_id integer,role_name text,config jsonb,obra_id integer,obra_nombre text,item jsonb) language sql stable as $$select null::int,null::text,null::text,null::text,null::int,null::text,null::jsonb,null::int,null::text,null::jsonb where false$$;
   create function private.equipment_pending_role_rows_lagged(p_day date,a integer,b integer) returns table(usuario_id integer,empresa text,recipient text,name text,role_id integer,role_name text,config jsonb,obra_id integer,obra_nombre text,item jsonb) language sql stable as $$select * from private.equipment_pending_role_rows(p_day)$$;
   insert into obras values(1,'A','Asturias'),(2,'A','Libertad'),(3,'B','Ajena');
   insert into roles values(1,'A','Maquinarias'),(2,'A','Supervisor'),(3,'A','Bodega'),(4,'B','Maquinarias');
   insert into auth.users(id) select ('00000000-0000-0000-0000-00000000000'||n)::uuid from generate_series(1,4) n;
   insert into usuarios values(1,'A','maq','Maquinarias','todas','00000000-0000-0000-0000-000000000001','Maq@Example.test','Maq'),
    (2,'A','sup','Supervisor','Libertad','00000000-0000-0000-0000-000000000002','sup@example.test','Sup'),
    (3,'A','bod','Bodega','todas','00000000-0000-0000-0000-000000000003','bod@example.test','Bod'),
    (4,'B','otro','Maquinarias','todas','00000000-0000-0000-0000-000000000004','otro@example.test','Otro');
   insert into role_notifications values('A',1,'{"maquinaria_reporte_pendiente":{"email":true,"works":"all","equipment":"all","forms":"all"}}'),
    ('A',2,'{"maquinaria_reporte_pendiente":{"email":true,"works":"assigned","equipment":"all"}}'),
    ('A',3,'{"maquinaria_reporte_pendiente":{"email":false,"web":true,"works":"all","equipment":"all"}}'),
    ('B',4,'{"maquinaria_reporte_pendiente":{"email":true,"works":"all","equipment":"all"}}');
   insert into inventario_maquinaria values(1,'A','PIL-01','LRB 255'),(2,'A','EXC-01','Linkbelt'),(3,'A','EXC-02','Linkbelt'),(4,'B','X-01','Ajena');
   insert into prevencion_formularios values(10,'A','Checklist','[]'),(20,'B','Checklist','[]');`);
  await db.exec(load('_respuestas_marcadas_correo_maquinaria.sql'));
  const answer=(id,work,equipment,day,flag,form=10)=>db.exec(`insert into prevencion_respuestas values(${id},${form},${work},'{"_qr_identidad":{"equipo_id":"${equipment}","fecha":"${day}"}}','${day}T12:00:00Z');`+
   (flag?`insert into private.form_alert_events values(${id},'${form===10?'A':'B'}',${form},${work},(select nombre from obras where id=${work}),${equipment},'${day}T12:00:00Z','{"response_id":${id},"obra":"x","equipment":"E${equipment}","matches":[{"question":"Limpia parabrisas","answer":"${flag}"}]}');`:''));
  // Miércoles 30-12-2026.
  await answer(1,1,1,'2026-12-30','Malo');          // PIL-01: checklist de hoy con marca
  await answer(2,2,2,'2026-12-28','Malo');          // EXC-01: marcó el lunes...
  await answer(3,2,2,'2026-12-29',null);            // ...y el martes ya salió limpio: no se informa
  await answer(4,2,3,'2026-12-29','Regular');       // EXC-02: sin checklist hoy, se usa el último
  await answer(5,1,1,'2026-12-18','Malo');          // fuera de los 7 días
  await answer(6,3,4,'2026-12-30','Malo',20);       // otra empresa
  const rows=async day=>(await db.query("select equipo_id,item->>'day' as day,item->>'equipment_type' as tipo from private.equipment_latest_alert_rows($1) where empresa='A' order by 1",[day])).rows;

  await t.test('checklist del día; si no hay, el último; uno posterior sin marcas lo apaga',async()=>{
   assert.deepEqual(await rows('2026-12-30'),[{equipo_id:1,day:'2026-12-30',tipo:'LRB 255'},{equipo_id:3,day:'2026-12-29',tipo:'Linkbelt'}]);
   assert.deepEqual((await rows('2026-12-28')).map(r=>r.equipo_id),[2]);
   // Un checklist antiguo se informa solo hasta 7 días.
   assert.deepEqual((await rows('2026-12-25')).map(r=>r.equipo_id),[1]);assert.deepEqual(await rows('2026-12-26'),[]);
  });
  await t.test('una fecha mal escrita en la respuesta no interrumpe el correo',async()=>{
   await db.exec(`begin;insert into prevencion_respuestas values(9,10,1,'{"_qr_identidad":{"equipo_id":"2","fecha":"no-es-fecha"}}','2026-12-30T12:00:00Z');`);
   assert.equal((await rows('2026-12-30')).length,2);await db.exec('rollback');
  });
  await t.test('destinatarios del correo de pendientes, con su alcance de obras y sin otras empresas',async()=>{
   const jobs=(await db.query("select private.collect_equipment_pending_mail('2026-12-30T14:00:00Z') jobs")).rows[0].jobs;
   const by=Object.fromEntries(jobs.map(j=>[j.recipient,j.payload]));
   assert.deepEqual(Object.keys(by).sort(),['maq@example.test','otro@example.test','sup@example.test']);
   assert.deepEqual(by['maq@example.test'].alerts.map(a=>a.equipment).sort(),['E1','E3']);assert.equal(by['maq@example.test'].scope,'company');
   assert.deepEqual(by['sup@example.test'].alerts.map(a=>a.equipment),['E3']);assert.equal(by['sup@example.test'].scope,'assigned');
   assert.deepEqual(by['otro@example.test'].alerts.map(a=>a.equipment),['E4']);
   assert.deepEqual(by['maq@example.test'].items,[]);
   // Un envío por día y destinatario.
   assert.deepEqual((await db.query("select private.collect_equipment_pending_mail('2026-12-30T14:10:00Z') jobs")).rows[0].jobs,[]);
  });
 }finally{await db.close();}
});

test('correo: respuestas marcadas con máquina, pregunta y respuesta; solo alertas sin texto de pendientes',()=>{
 const alerts=[{obra:'Asturias',equipment:'PIL-01',equipment_type:'LRB <255>',day:'2026-12-30',informant:'Ana',matches:[{question:'Limpia parabrisas',answer:'Malo'}]},
  {obra:'Libertad',equipment:'EXC-02',day:'2026-12-29',informant:'Luis',matches:[{question:'Correas',answer:'Regular'},{question:'Correas',answer:'Regular'}]}];
 const {html,text}=renderEquipmentPendingEmail({company:'EMINSG',name:'Ana',day:'2026-12-30',scope:'company',items:[],alerts});
 assert.match(html,/2 equipos con respuestas marcadas/);assert.match(html,/Limpia parabrisas:<\/span> <strong[^>]*>Malo/);
 assert.match(html,/Checklist de hoy/);assert.match(html,/Último checklist: 29-12/);assert.match(html,/LRB &lt;255&gt;/);
 assert.equal(html.split('Correas').length-1,1,'no repite la misma respuesta');
 assert.ok(!html.includes('undefined'));assert.ok(!html.includes('Días sin registro'));assert.match(html,/Revisar en Obraxis/);
 assert.match(text,/PIL-01 · LRB <255> \(Checklist de hoy\) \| Limpia parabrisas: Malo/);
});
