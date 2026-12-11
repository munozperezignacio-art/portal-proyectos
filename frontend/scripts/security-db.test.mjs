import { test } from 'node:test';
import assert from 'node:assert/strict';
import { securityDatabase, asUser } from './security-db.mjs';

test('baseline reproduces false-permission approval and forged audit actor', async () => {
 const db=await securityDatabase({hardened:false});
 try {
  await db.exec(`update usuarios set permisos='{"obras.subcontratos.revisar":false,"obras.subcontratos.aprobar":false}';`);
  await asUser(db,"select revisar_documento_ep_subcontrato(1,'Aprobado',null)");
  await asUser(db,"select aprobar_ep_subcontrato_y_cargar_costo(1,'Nombre falsificado')");
  assert.equal((await db.query('select aprobado_por from subcontrato_estados_pago where id=1')).rows[0].aprobado_por,'Nombre falsificado');
 } finally { await db.close(); }
});

test('hardened approval: permissions, tenant/work, suspension, workflow and audit identity', async t => {
 const db=await securityDatabase();
 try {
  await t.test('anonymous roles cannot execute approval or review RPCs',async()=>{
   const result=await db.query("select has_function_privilege('anon','public.aprobar_ep_subcontrato_y_cargar_costo(bigint,text)','execute') approve,has_function_privilege('anon','public.revisar_documento_ep_subcontrato(bigint,text,text)','execute') review");
   assert.equal(result.rows[0].approve,false);assert.equal(result.rows[0].review,false);
  });
  await t.test('explicit false denies review even with Supervisor default',async()=>{
   await db.exec(`update usuarios set permisos='{"obras.subcontratos.revisar":false}';`);
   await assert.rejects(asUser(db,"select revisar_documento_ep_subcontrato(1,'Aprobado',null)"),{code:'42501'});
  });
  await t.test('role permission inherited; user override wins; strings do not grant',async()=>{
   await db.exec(`update usuarios set rol_base='Inspector',permisos='{}';update roles set permisos='{"obras.subcontratos.revisar":true}';`);
   await asUser(db,"select revisar_documento_ep_subcontrato(1,'Aprobado',null)");
   await db.exec(`update usuarios set permisos='{"obras.subcontratos.revisar":"true"}';`);
   await assert.rejects(asUser(db,"select revisar_documento_ep_subcontrato(1,'Aprobado',null)"),{code:'42501'});
  });
  await t.test('cross-company, unassigned work, Obraxis member and archived role denied',async()=>{
   await db.exec(`update usuarios set permisos='{"obras.subcontratos.revisar":true}',empresa='TEST B';`);
   await assert.rejects(asUser(db,"select revisar_documento_ep_subcontrato(1,'Aprobado',null)"),{code:'42501'});
   await db.exec(`update usuarios set empresa='Obraxis';`);
   await assert.rejects(asUser(db,"select revisar_documento_ep_subcontrato(1,'Aprobado',null)"),{code:'42501'});
   await db.exec(`update usuarios set empresa='TEST A',obras='Obra B';`);
   await assert.rejects(asUser(db,"select revisar_documento_ep_subcontrato(1,'Aprobado',null)"),{code:'42501'});
   await db.exec(`update usuarios set obras='Obra A';update roles set archivado=true;`);
   await assert.rejects(asUser(db,"select revisar_documento_ep_subcontrato(1,'Aprobado',null)"),{code:'42501'});
   await db.exec(`update roles set archivado=false;`);
  });
  await t.test('Auth suspension blocks current JWT and company RLS',async()=>{
   await db.exec(`update auth.users set banned_until=now()+interval '1 day';`);
   await assert.rejects(asUser(db,"select revisar_documento_ep_subcontrato(1,'Aprobado',null)"),{code:'42501'});
   assert.equal((await asUser(db,'select count(*)::int n from usuarios')).rows[0].n,0);
   await db.exec(`update auth.users set banned_until=null;`);
  });
  await t.test('required documents still enforced; legitimate approval produces one cost and real actor',async()=>{
   await db.exec(`update usuarios set permisos='{"obras.subcontratos.aprobar":true,"obras.subcontratos.revisar":true}'; update subcontrato_ep_documentos set estado='Pendiente';`);
   await assert.rejects(asUser(db,"select aprobar_ep_subcontrato_y_cargar_costo(1,'Nombre falsificado')"),/obligatorio/);
   await asUser(db,"select revisar_documento_ep_subcontrato(1,'Aprobado',null)");
   await asUser(db,"select aprobar_ep_subcontrato_y_cargar_costo(1,'Nombre falsificado')");
   const ep=(await db.query('select estado,aprobado_por,costo_real_id from subcontrato_estados_pago where id=1')).rows[0];
   assert.equal(ep.estado,'Aprobado');assert.equal(ep.aprobado_por,'Actor real');assert.ok(ep.costo_real_id);
   assert.equal((await db.query('select monto from costos_reales_obra where origen_id=1')).rows[0].monto,'1250');
   assert.equal((await db.query("select actor_nombre from subcontrato_ep_historial where accion='Estado de pago aprobado' order by id desc limit 1")).rows[0].actor_nombre,'Actor real');
  });
  await t.test('canonical denial overrides legacy grant',async()=>{
   await db.exec(`update usuarios set permisos='{"obras.subcontratos.aprobar":false,"obras.subcontratos.aprobar_pago":true}';`);
   await assert.rejects(asUser(db,"select aprobar_ep_subcontrato_y_cargar_costo(1,'actor')"),{code:'42501'});
   await db.exec(`update usuarios set permisos='{"obras.subcontratos.aprobar_pago":true}';`);
   await asUser(db,"select aprobar_ep_subcontrato_y_cargar_costo(1,'actor')");
   assert.equal((await db.query('select count(*)::int n from costos_reales_obra where origen_id=1')).rows[0].n,1);
  });
  await t.test('company administrator default remains usable but explicit denial wins',async()=>{
   await db.exec(`update usuarios set rol_base='Administrador Empresa',permisos='{}',obras='Todas';update roles set permisos='{}';`);
   await asUser(db,"select aprobar_ep_subcontrato_y_cargar_costo(1,'actor')");
   await db.exec(`update usuarios set permisos='{"obras.subcontratos.aprobar":false}';`);
   await assert.rejects(asUser(db,"select aprobar_ep_subcontrato_y_cargar_costo(1,'actor')"),{code:'42501'});
  });
 } finally { await db.close(); }
});

test('report RLS denies writers without configuration permission and keeps manual/Cron paths',async()=>{
 const db=await securityDatabase();
 try {
  const insert="insert into informes_programaciones(empresa,nombre,plantilla_codigo,frecuencia) values('TEST A','Prueba','maquinaria_general','Semanal') returning id";
  await assert.rejects(asUser(db,insert),{code:'42501'});
  await db.exec(`update usuarios set permisos='{"admin.permisos.configurar":true}';`);
  const id=(await asUser(db,insert)).rows[0].id;
  await asUser(db,"insert into informes_ejecuciones(programacion_id,empresa,plantilla_codigo,nombre,estado) values($1,'TEST A','maquinaria_general','Prueba','Pendiente de aprobación')",[id]);
  await asUser(db,"update informes_programaciones set activa=false where id=$1",[id]);
  await db.exec(`update usuarios set permisos='{"admin.permisos.configurar":false}';`);
  assert.equal((await asUser(db,"update informes_programaciones set activa=true where id=$1 returning id",[id])).rows.length,0);
  assert.equal((await asUser(db,"delete from informes_programaciones where id=$1 returning id",[id])).rows.length,0);
  assert.equal((await asUser(db,'select count(*)::int n from informes_ejecuciones')).rows[0].n,1);
  await db.exec(`set role service_role;insert into informes_ejecuciones(empresa,plantilla_codigo,nombre,estado) values('TEST A','rrhh_general','Cron','Enviado');reset role;`);
  await db.exec(`update usuarios set empresa='TEST B';`);
  assert.equal((await asUser(db,'select count(*)::int n from informes_ejecuciones')).rows[0].n,0);
 } finally { await db.close(); }
});
