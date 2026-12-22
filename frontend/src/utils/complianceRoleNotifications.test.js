import test from 'node:test';
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { complianceAudience, complianceNotices, complianceRoleEnabled, complianceRolePayload, complianceRoleSettings } from '../../../supabase/functions/_shared/complianceAudience.mjs';
import { notificationRecipient, pushEnabled } from '../../../supabase/functions/_shared/notificationRecipients.mjs';
import { COMPLIANCE_AUDIENCES, complianceAudienceId, defaultNotification } from './roleNotificationCatalog.js';

const EVENT = 'prevencion_cumplimiento_pendiente', day = '2026-12-22';
const pref = (changes = {}) => ({ ...defaultNotification(), ...changes });
const row = (nombre, setting, id = 1, archivado = false) => ({ empresa: 'TEST', role_id: id, roles: { nombre, archivado }, settings: { [EVENT]: setting } });
const users = [
  { id: 23, nombre: 'Luis', correo: 'luis@prueba.cl', rol: 'Supervisor', obras: 'Asturias' },
  { id: 33, nombre: 'Jeison', correo: 'jeison@prueba.cl', rol: 'Supervisor', obras: 'Asturias' },
  { id: 39, nombre: 'Mario', correo: 'mario@prueba.cl', rol: 'Prevención', obras: 'Asturias, Norte' },
  { id: 40, nombre: 'Paula', correo: 'paula@prueba.cl', rol: 'Prevención', obras: 'Norte' },
  { id: 42, nombre: 'Gerente', correo: 'gerente@prueba.cl', rol: 'Gerencia', obras: 'Todas' },
];
const worksByUser = new Map([[23, [{ obra: 'Coquimbo', estado: 'Terminada', fecha_termino_real: '2026-10-30' }, { obra: 'Asturias', estado: 'Activa' }]]]);
const pending = [
  { id: 11, usuario_id: 23, formulario_id: 9, trabajador_nombre: 'Luis', registro_nombre: 'Charla' },
  { id: 13, usuario_id: 23, formulario_id: 34, trabajador_nombre: 'Luis', registro_nombre: 'Eslingas' },
];
const run = (rows, rule = null) => complianceAudience({ pending, users, rule, roleSettings: complianceRoleSettings(rows), worksByUser, day });
const brief = audience => audience.map(person => [person.name || person.email, person.own.length, person.team.length]);

test('con "solo lo propio" avisa al responsable y no a sus compañeros de rol', () => {
  const audience = run([row('Supervisor', pref({ email: true }))]);
  assert.deepEqual(brief(audience), [['Luis', 2, 0]]);
  assert.deepEqual(complianceNotices(audience), []); // sin campana ni celular
});

test('avisar por personas de sus obras exige una obra activa en común; toda la empresa no', () => {
  assert.deepEqual(brief(run([row('Prevención', pref({ web: true, people: 'team' }))])), [['Mario', 0, 2]]);
  assert.deepEqual(brief(run([row('Prevención', pref({ web: true, people: 'team', works: 'all' }))])), [['Mario', 0, 2], ['Paula', 0, 2]]);
  assert.deepEqual(brief(run([row('Gerencia', pref({ web: true, people: 'team' }))])), [['Gerente', 0, 2]]);
});

test('respeta formularios elegidos, roles archivados y roles sin canales', () => {
  assert.deepEqual(brief(run([row('Supervisor', pref({ web: true, forms: 'selected', form_ids: ['34'] }))])), [['Luis', 1, 0]]);
  assert.deepEqual(run([row('Supervisor', pref({ web: true }), 1, true)]), []);
  const silent = [row('Supervisor', pref())];
  assert.deepEqual(run(silent), []);
  assert.equal(complianceRoleEnabled(complianceRoleSettings(silent)), false);
});

test('la regla general solo alcanza a roles sin personalizar y no repite correos', () => {
  const rule = { activa: true, canal_email: true, canal_plataforma: true, destinatarios_roles: ['Prevención'], correos_adicionales: ['externo@prueba.cl', 'LUIS@prueba.cl'] };
  assert.deepEqual(brief(run([], rule)), [['Luis', 2, 0], ['Mario', 0, 2], ['Paula', 0, 2], ['externo@prueba.cl', 0, 2]]);
  assert.deepEqual(brief(run([row('Supervisor', pref())], rule)).map(item => item[0]), ['Mario', 'Paula', 'externo@prueba.cl']);
  assert.deepEqual(run([], { ...rule, activa: false }), []);
});

test('la campana y el celular aceptan los avisos según el canal vigente del rol', () => {
  const setting = pref({ mobile: true, people: 'team' });
  const audience = run([row('Supervisor', pref({ web: true })), row('Prevención', setting, 2)]);
  const notices = complianceNotices(audience);
  assert.deepEqual(notices.map(n => [n.recipient.id, n.subject, n.item.work]), [['23', 'Charla pendiente', 'Asturias'], ['23', 'Eslingas pendiente', 'Asturias'], ['39', 'Luis: Charla pendiente', 'Asturias'], ['39', 'Luis: Eslingas pendiente', 'Asturias']]);
  const check = (notice, channel, config) => {
    const delivery = { empresa: 'TEST', evento_codigo: EVENT, obra_nombre: notice.item.work, destinatario: notice.recipient.id, payload: complianceRolePayload(notice.recipient) };
    const person = users.find(user => String(user.id) === notice.recipient.id);
    return [pushEnabled(delivery), notificationRecipient(delivery, { ...person, empresa: 'TEST', notification_settings: { [EVENT]: config } }, channel)];
  };
  assert.deepEqual(check(notices[0], 'web', pref({ web: true })), [false, true]);
  assert.deepEqual(check(notices[2], 'mobile', setting), [true, true]);
  assert.deepEqual(check(notices[2], 'web', setting), [true, false]);
});

test('las opciones de la pantalla se guardan y se reconocen al reabrir', () => {
  assert.equal(complianceAudienceId(pref()), 'own');
  for (const option of COMPLIANCE_AUDIENCES) assert.equal(complianceAudienceId({ people: option.people, works: option.works }), option.id);
});

test('SQL: guardar no enciende la regla general y solo el servidor entrega avisos dirigidos', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon;create role authenticated;create role service_role;create schema private;create schema auth;
      create function auth.uid() returns uuid language sql as $$select '00000000-0000-0000-0000-000000000001'::uuid$$;
      create function auth.role() returns text language sql as $$select current_setting('test.role',true)$$;
      create function private.obraxis_actor_can_manage_company(text) returns boolean language sql as $$select true$$;
      create function private.obraxis_actor_can_access_company(text) returns boolean language sql as $$select true$$;
      create table roles(id integer primary key,empresa text,nombre text,rol_base text,archivado boolean);
      create table usuarios(id integer,empresa text,rol text,rol_base text,usuario text,correo text,obras text,auth_user_id uuid);
      create table obras(id integer,empresa text,nombre text);create table prevencion_formularios(id integer,empresa text);
      create table inventario_maquinaria(id text,empresa text);create table maquinaria_uso_diario(id integer,empresa text,equipo_id text);
      create table maquinaria_mantenciones(id integer,empresa text,obra_nombre text);create table maquinaria_fallas(id integer,empresa text,obra_nombre text);
      create table inventario_materiales(id integer,empresa text,obra_nombre text);create table asistencia_personal(id integer,empresa text,obra_nombre text);
      create table prevencion_respuestas(id integer,formulario_id integer,obra_id integer);
      create table private.obra_notification_events(id uuid default gen_random_uuid(),empresa text,obra_id integer,event_key text,unique(empresa,obra_id,event_key));
      create table notificaciones_reglas(id uuid default gen_random_uuid(),empresa text,nombre text,evento_codigo text,modulo text,destinatarios_roles jsonb,canal_email boolean,canal_plataforma boolean,canal_push boolean,activa boolean,frecuencia text,hora_envio time,condiciones jsonb);
      create table notificaciones_entregas(id bigint generated always as identity,regla_id uuid,empresa text,evento_codigo text,obra_nombre text,canal text,destinatario text,asunto text,estado text,payload jsonb,enviada_at timestamptz);
      insert into roles values(1,'TEST','Supervisor',null,false);
      insert into usuarios values(23,'TEST','Supervisor',null,'luis','luis@prueba.cl','Asturias',null),(33,'TEST','Supervisor',null,'jeison','jeison@prueba.cl','Asturias',null);
      insert into notificaciones_reglas(empresa,evento_codigo,activa,condiciones) values('TEST','${EVENT}',false,'{}');`);
    await db.exec(readFileSync(new URL('../../../supabase/schema/role-notifications.sql', import.meta.url), 'utf8'));
    const patch = readFileSync(new URL('../../../supabase/schema/compliance-role-notifications.sql', import.meta.url), 'utf8');
    await db.exec(patch); await db.exec(patch);
    const save = (settings, expected = {}) => db.query("select save_role_notifications('TEST',1,$1,$2)", [JSON.stringify({ [EVENT]: settings }), JSON.stringify(expected)]);
    await assert.rejects(save(pref({ email: true, people: 'todos' })), /Destinatarios inválidos/);
    await save(pref({ web: true, works: 'all', people: 'own' }));
    assert.deepEqual((await db.query('select activa from notificaciones_reglas')).rows, [{ activa: false }]);
    const insert = () => db.query(`insert into notificaciones_entregas(empresa,evento_codigo,canal,destinatario,asunto,estado,payload) values('TEST','${EVENT}','Plataforma','23','Charla pendiente','Enviada','{"role_notification":true,"asignacion_id":11}')`);
    await insert(); // un cliente no puede forjar el aviso ni repartirlo a todo el rol
    assert.equal((await db.query('select * from notificaciones_entregas')).rows.length, 0);
    await db.exec("set test.role='service_role'"); await insert();
    const rows = (await db.query('select destinatario,payload from notificaciones_entregas')).rows;
    assert.deepEqual(rows, [{ destinatario: '23', payload: { role_notification: true, asignacion_id: 11 } }]);
  } finally { await db.close(); }
});
