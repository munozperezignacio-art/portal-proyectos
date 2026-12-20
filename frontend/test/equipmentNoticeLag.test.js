import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';

const dir=new URL('../../supabase/migrations/',import.meta.url);
const load=suffix=>readFileSync(new URL(readdirSync(dir).find(name=>name.endsWith(suffix)),dir),'utf8');
const migration=load('_avisos_maquinaria_solo_faltantes.sql')+'\n'+load('_avisos_maquinaria_correo_regla_original.sql');

test('SQL: avisos de maquinaria solo por faltantes, con desfase en días hábiles',async t=>{
 const db=new PGlite();
 try{
  await db.exec(`create schema private;create schema auth;create table auth.users(id uuid primary key,deleted_at timestamptz,banned_until timestamptz);create role anon;create role authenticated;create role service_role;
   create table obras(id int primary key,empresa text,nombre text,estado text default 'Activa',fecha_termino_real date);
   create table roles(id int primary key,empresa text,nombre text,rol_base text,archivado boolean default false);
   create table usuarios(id int primary key,empresa text,usuario text,rol text,rol_base text,obras text,auth_user_id uuid,correo text,nombre text);
   create table role_notifications(empresa text,role_id int,settings jsonb,updated_at timestamptz,primary key(empresa,role_id));
   create table inventario_maquinaria(id int primary key,empresa text,patente text,tipo text,obra_nombre text,fecha_asig date,created_at timestamptz default now(),reporte_obligatorio boolean default false,checklist_obligatorio boolean default false,obligaciones_desde date,checklist_formulario_id int);
   create table maquinaria_periodos_costo(empresa text,equipo_id int,obra_id int,desde date,hasta date);
   create table maquinaria_uso_diario(id int,empresa text,equipo_id text,obra_nombre text,fecha date);
   create table prevencion_formularios(id int primary key,empresa text,campos jsonb);
   create table prevencion_respuestas(formulario_id int,obra_id int,proyecto_nombre text,respuestas jsonb,created_at timestamptz default now());
   create table notificaciones_entregas(id bigint generated always as identity,empresa text,obra_nombre text,evento_codigo text,canal text,destinatario text,asunto text,estado text,payload jsonb,enviada_at timestamptz);
   create table private.obra_notification_events(id uuid default gen_random_uuid(),empresa text,obra_id int,event_key text,unique(empresa,obra_id,event_key));
   create table private.equipment_pending_platform(empresa text,day date,usuario_id int,obra_id int,equipo_id int,obra_nombre text,payload jsonb,primary key(empresa,day,usuario_id,obra_id,equipo_id));
   create table private.equipment_pending_mail(id bigint generated always as identity,empresa text,day date,recipient text,usuario_id int,payload jsonb,unique(empresa,day,recipient));
   create table private.routed(code text);
   create function private.route_role_notification(text,text,text,text,jsonb,text) returns void language sql as $$insert into private.routed values($2)$$;
   create function private.equipment_notice_workday(text,integer,date) returns boolean language sql stable as $$select extract(isodow from $3) between 1 and 5$$;
   create function private.equipment_checklist_candidates(text,integer,text) returns setof integer language sql stable as $$select 1$$;
   create function private.form_alert_mail_rows(date,boolean) returns table(empresa text,recipient text,uid int,name text,all_works boolean,item jsonb) language sql stable as $$select null::text,null::text,null::int,null::text,null::boolean,null::jsonb where false$$;
   create function private.equipment_pending_rows(p_day date) returns table(empresa text,obra_id integer,obra_nombre text,equipo_id integer,patente text,tipo text,clase text,fecha date) language sql stable as $$select null::text,null::int,null::text,null::int,null::text,null::text,null::text,null::date where false$$;
   create function private.equipment_pending_role_rows(p_day date) returns table(usuario_id integer,empresa text,recipient text,name text,role_id integer,role_name text,config jsonb,obra_id integer,obra_nombre text,item jsonb) language sql stable as $$
    select u.id,u.empresa,u.usuario||'@example.test',u.usuario,r.id,r.nombre,n.settings->'maquinaria_reporte_pendiente',p.obra_id,p.obra_nombre,
     jsonb_build_object('equipo_id',p.equipo_id,'clase',p.clase,'fecha',p.fecha)
    from public.usuarios u join public.roles r on r.empresa=u.empresa and r.nombre=u.rol join public.role_notifications n on n.role_id=r.id and n.empresa=r.empresa
    join private.equipment_pending_rows(p_day) p on p.empresa=u.empresa$$;
   insert into obras(id,empresa,nombre) values(1,'A','Asturias');
   insert into roles(id,empresa,nombre,rol_base) values(1,'A','Administrador de Empresa','Administrador Empresa'),(2,'A','Supervisor','Personalizado');
   insert into auth.users(id) values('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002');
   insert into usuarios values(1,'A','admin','Administrador de Empresa',null,'todas','00000000-0000-0000-0000-000000000001','admin@example.test','Admin'),(2,'A','sup','Supervisor',null,'Asturias','00000000-0000-0000-0000-000000000002','sup@example.test','Sup');
   insert into role_notifications values('A',1,'{"maquinaria_reporte_pendiente":{"email":true,"web":false,"mobile":false,"works":"all","equipment":"all"}}',now()),('A',2,'{"maquinaria_reporte_pendiente":{"email":true,"web":false,"mobile":false,"works":"assigned","equipment":"all"}}',now());
   insert into prevencion_formularios values(1,'A','[]');
   insert into inventario_maquinaria(id,empresa,patente,tipo,obra_nombre,fecha_asig,reporte_obligatorio,checklist_obligatorio,obligaciones_desde) values(1,'A','PIL-02','Piloteadora','Asturias','2026-12-01',true,true,'2026-12-14');`);
  await db.exec(migration);
  // La campana usa un día hábil más de desfase que el correo.
  const pending=async day=>(await db.query('select clase,fecha::text fecha from private.equipment_pending_rows_lagged($1,2,1) order by clase,fecha',[day])).rows.map(r=>r.clase+' '+r.fecha.slice(5));
  const mail=async day=>(await db.query('select clase,fecha::text fecha from private.equipment_pending_rows($1) order by clase,fecha',[day])).rows.map(r=>r.clase+' '+r.fecha.slice(5));

  await t.test('el correo conserva su regla: reportes hasta ayer y checklist hasta hoy',async()=>{
   assert.deepEqual(await mail('2026-12-14'),['Checklist 12-14']);
   assert.deepEqual(await mail('2026-12-15'),['Checklist 12-14','Checklist 12-15','Reporte 12-14']);
   // Lunes 21: el reporte del viernes ya cuenta, igual que antes.
   const monday=await mail('2026-12-21');assert.ok(monday.includes('Reporte 12-18'));assert.ok(monday.includes('Checklist 12-21'));assert.ok(!monday.includes('Reporte 12-21'));
  });
  await t.test('en la campana el checklist se reclama al día hábil siguiente y el reporte a los dos días hábiles',async()=>{
   // Semana del lunes 14 al viernes 18 de diciembre de 2026, sin ningún registro.
   assert.deepEqual(await pending('2026-12-14'),[]);
   assert.deepEqual(await pending('2026-12-15'),['Checklist 12-14']);
   assert.deepEqual(await pending('2026-12-16'),['Checklist 12-14','Checklist 12-15','Reporte 12-14']);
   assert.deepEqual((await pending('2026-12-18')).filter(x=>x.startsWith('Reporte')),['Reporte 12-14','Reporte 12-15','Reporte 12-16']);
  });
  await t.test('el fin de semana no cuenta como día transcurrido',async()=>{
   // Lunes 21: el checklist del viernes ya se reclama; el reporte del viernes recién el martes 22.
   const monday=await pending('2026-12-21');
   assert.ok(monday.includes('Checklist 12-18'));assert.ok(monday.includes('Reporte 12-17'));assert.ok(!monday.includes('Reporte 12-18'));
   assert.ok(!monday.some(x=>x.endsWith('12-19')||x.endsWith('12-20')));
   assert.ok((await pending('2026-12-22')).includes('Reporte 12-18'));
  });
  await t.test('el reporte hecho al día siguiente nunca llega a reclamarse',async()=>{
   await db.exec(`begin;insert into maquinaria_uso_diario values(1,'A','1','Asturias','2026-12-14'),(2,'A','1','Asturias','2026-12-15');`);
   assert.deepEqual((await pending('2026-12-16')).filter(x=>x.startsWith('Reporte')),[]);
   await db.exec('rollback');
  });
  await t.test('un reporte nuevo ya no avisa a los administradores; el avance sí',async()=>{
   await db.query(`select private.emit_work_notification('A',1,'maquinaria:9','obra_reporte_maquinaria','Nuevo reporte de maquinaria','{"reporte_id":9}')`);
   assert.equal((await db.query('select * from notificaciones_entregas')).rows.length,0);
   assert.deepEqual((await db.query('select code from private.routed')).rows.map(r=>r.code),['obra_reporte_maquinaria']);
   await db.query(`select private.emit_work_notification('A',1,'avance:9','obra_reporte_avance','Nuevo reporte de avance','{}')`);
   assert.deepEqual((await db.query('select destinatario,evento_codigo from notificaciones_entregas')).rows,[{destinatario:'1',evento_codigo:'obra_reporte_avance'}]);
  });
  await t.test('la campana de faltantes se activa solo para el administrador y dice qué falta',async()=>{
   const web=(await db.query("select role_id,settings->'maquinaria_reporte_pendiente'->>'web' web from role_notifications order by role_id")).rows;
   assert.deepEqual(web,[{role_id:1,web:'true'},{role_id:2,web:'false'}]);
   const jobs=(await db.query("select private.collect_equipment_pending_mail('2026-12-16T14:00:00Z') jobs")).rows[0].jobs;
   // El correo del mismo día incluye además el reporte de ayer y el checklist de hoy.
   const sent=jobs.find(j=>j.recipient==='admin@example.test').payload.items.map(i=>i.clase+' '+i.fecha.slice(5)).sort();
   assert.deepEqual(sent,['Checklist 12-14','Checklist 12-15','Checklist 12-16','Reporte 12-14','Reporte 12-15']);
   const notices=(await db.query('select usuario_id,payload from private.equipment_pending_platform')).rows;
   assert.equal(notices.length,1);assert.equal(notices[0].usuario_id,1);
   assert.equal(notices[0].payload.detalle,'Falta reporte del 14-12. Falta checklist del 14-12, 15-12.');
   assert.equal((await db.query("select private.equipment_pending_detail('reporte',array['2026-12-01','2026-12-02','2026-12-03','2026-12-04','2026-12-07']::date[]) d")).rows[0].d,'Faltan 5 días de reporte desde el 01-12');
  });
 }finally{await db.close();}
});
