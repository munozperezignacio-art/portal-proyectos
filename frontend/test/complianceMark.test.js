import test from 'node:test';
import assert from 'node:assert/strict';
import { complianceDate, markAssignedCompliance } from '../../supabase/functions/_shared/complianceMark.mjs';

const now = new Date('2026-12-21T15:00:00Z');
const form = { id: 9, empresa: 'PRUEBA' };

// Base de datos mínima: responde por tabla y anota lo que se escribe.
function fakeDb({ user = { id: 'auth-1' }, assignment = { id: 11, empresa: 'PRUEBA', usuario_id: 23, formulario_id: 9 }, person = { id: 23, correo: 'ana@prueba.cl' }, existing = [] } = {}) {
  const writes = [];
  const rows = { prevencion_cumplimiento_asignaciones: assignment, usuarios: person, prevencion_cumplimiento_registros: existing };
  return {
    writes,
    auth: { getUser: async jwt => jwt === 'ok' && user ? { data: { user } } : { data: { user: null }, error: { message: 'invalid' } } },
    from(table) {
      const query = {
        select() { return this; }, eq() { return this; },
        limit() { return Promise.resolve({ data: rows[table] }); },
        maybeSingle() { return Promise.resolve({ data: rows[table] }); },
        insert(payload) { writes.push({ table, op: 'insert', payload }); return Promise.resolve({ error: null }); },
        update(payload) { writes.push({ table, op: 'update', payload }); return { eq: () => Promise.resolve({ error: null }) }; },
      };
      return query;
    },
  };
}
const mark = (db, extra = {}) => markAssignedCompliance(db, { jwt: 'ok', form, assignmentId: 11, date: '2026-12-21', responseId: 500, now, ...extra });

test('la fecha del cumplimiento acepta el día en que se completó, sin futuro ni más de 31 días atrás', () => {
  assert.equal(complianceDate('2026-12-19', now), '2026-12-19');
  assert.equal(complianceDate('2026-12-22', now), '2026-12-21');
  assert.equal(complianceDate('2026-11-01', now), '2026-12-21');
  assert.equal(complianceDate('no-es-fecha', now), '2026-12-21');
  assert.equal(complianceDate(undefined, new Date('2026-12-21T02:00:00Z')), '2026-12-20');
});

test('registra el cumplimiento del asignado y deja la referencia al formulario enviado', async () => {
  const db = fakeDb();
  assert.equal(await mark(db), true);
  assert.equal(db.writes.length, 1);
  assert.deepEqual({ ...db.writes[0].payload, observaciones: undefined }, { empresa: 'PRUEBA', asignacion_id: 11, fecha_cumplimiento: '2026-12-21', estado: 'Cumple', observaciones: undefined, verificado_por: 'ana@prueba.cl' });
  assert.match(db.writes[0].payload.observaciones, /registro N\.º 500/);
});

test('si ya hay registro de ese día lo actualiza en vez de duplicarlo', async () => {
  const db = fakeDb({ existing: [{ id: 7 }] });
  assert.equal(await mark(db), true);
  assert.equal(db.writes[0].op, 'update');
});

test('no registra sin sesión, con otra persona, otro formulario, otra empresa o asignación inactiva', async () => {
  for (const db of [
    fakeDb({ user: null }),
    fakeDb({ person: { id: 99 } }),
    fakeDb({ person: null }),
    fakeDb({ assignment: { id: 11, empresa: 'PRUEBA', usuario_id: 23, formulario_id: 70 } }),
    fakeDb({ assignment: { id: 11, empresa: 'OTRA', usuario_id: 23, formulario_id: 9 } }),
    fakeDb({ assignment: null }),
  ]) {
    assert.equal(await mark(db), false);
    assert.equal(db.writes.length, 0);
  }
  const db = fakeDb();
  assert.equal(await mark(db, { jwt: '' }), false);
  assert.equal(await mark(db, { assignmentId: 'abc' }), false);
  assert.equal(db.writes.length, 0);
});

// Enviado por el QR de la obra: la persona firma con su ficha de personal, no con su usuario.
import { actorUserIds, markActorCompliance } from '../../supabase/functions/_shared/complianceMark.mjs';
import { samePerson } from '../../supabase/functions/_shared/complianceWorks.mjs';
import { samePerson as samePersonWeb, complianceStatus } from '../src/utils/myCompliance.js';
import { samePerson as samePersonApp } from '../../mobile/src/lib/compliance.mjs';

test('reconoce a la misma persona con el nombre del usuario y el de la ficha de personal', () => {
  for (const same of [samePerson, samePersonWeb, samePersonApp]) {
    assert.equal(same('Luis Gonzalez', 'GONZALEZ SUAZO LUIS EDUARDO'), true);
    assert.equal(same('GONZÁLEZ SUAZO LUIS EDUARDO', 'luis gonzalez'), true);
    assert.equal(same('Luis Gonzalez', 'Luis Gonzalez'), true);
    assert.equal(same('Luis Gonzalez', 'GONZALEZ SUAZO PEDRO'), false);
    assert.equal(same('Luis', 'GONZALEZ SUAZO LUIS EDUARDO'), false);
    assert.equal(same('', ''), false);
    assert.equal(same('Ana Soto', 'ANA SOTOMAYOR'), false);
  }
});

test('el formulario enviado con el nombre de la ficha de personal deja el cumplimiento completado', () => {
  const assignment = { id: 11, formulario_id: 9, frecuencia: 'Diario', hora_limite: '09:00', trabajador_nombre: 'Luis Gonzalez', created_at: '2026-10-28T19:05:02Z' };
  const at = new Date(2026, 11, 22, 16, 0);
  const sent = [{ formulario_id: 9, inspector: 'GONZALEZ SUAZO LUIS EDUARDO', created_at: new Date(2026, 11, 22, 15, 21).toISOString() }];
  assert.equal(complianceStatus(assignment, [], sent, at), 'completado');
  assert.equal(complianceStatus(assignment, [], [{ ...sent[0], inspector: 'OTRA PERSONA DISTINTA' }], at), 'atrasado');
});

const users = [{ id: 23, nombre: 'Luis Gonzalez', trabajador_rut: null }, { id: 40, nombre: 'Ana Soto', trabajador_rut: '11.111.111-1' }];
const staff = [{ nombre: 'GONZALEZ SUAZO LUIS EDUARDO', rut: '18.979.113-5' }, { nombre: 'SOTO PEREZ ANA', rut: '11111111-1' }];

test('ubica al usuario de quien se identificó con su RUT', () => {
  assert.deepEqual(actorUserIds({ userId: 23 }, users, staff), [23]);
  assert.deepEqual(actorUserIds({ rut: '18979113-5', nombre: 'GONZALEZ SUAZO LUIS EDUARDO' }, users, staff), [23]);
  // Con RUT en el usuario manda el RUT, aunque el nombre esté escrito distinto.
  assert.deepEqual(actorUserIds({ rut: '11.111.111-1', nombre: 'A. SOTO' }, users, staff), [40]);
  assert.deepEqual(actorUserIds({ rut: '22.222.222-2', nombre: 'SOTO PEREZ ANA' }, users, staff), []);
  // Dos fichas calzan con el mismo usuario: no se adivina.
  assert.deepEqual(actorUserIds({ rut: '18979113-5', nombre: 'GONZALEZ SUAZO LUIS EDUARDO' }, users, [...staff, { nombre: 'GONZALEZ LUIS ALBERTO', rut: '9-9' }]), []);
  // La única ficha que calza es de otro RUT.
  assert.deepEqual(actorUserIds({ rut: '5.555.555-5', nombre: 'GONZALEZ LUIS' }, users, staff), []);
  assert.deepEqual(actorUserIds({}, users, staff), []);
});

function actorDb({ assignments = [{ id: 11, usuario_id: 23 }, { id: 30, usuario_id: 40 }], existing = [] } = {}) {
  const writes = [];
  const rows = { prevencion_cumplimiento_asignaciones: assignments, usuarios: users, maestro_personal: staff, prevencion_cumplimiento_registros: existing };
  return { writes, from(table) {
    const query = { select() { return this; }, eq() { return this; }, in() { return this; },
      limit() { return Promise.resolve({ data: rows[table] }); },
      then(resolve) { return Promise.resolve({ data: rows[table] }).then(resolve); },
      insert(payload) { writes.push({ table, payload }); return Promise.resolve({ error: null }); } };
    return query;
  } };
}

test('el envío por el QR de la obra registra el cumplimiento solo de la persona que lo envió', async () => {
  const db = actorDb();
  const marked = await markActorCompliance(db, { form, actor: { rut: '18.979.113-5', nombre: 'GONZALEZ SUAZO LUIS EDUARDO' }, responseId: 167, now });
  assert.equal(marked, 1);
  assert.equal(db.writes.length, 1);
  assert.deepEqual({ ...db.writes[0].payload, observaciones: undefined }, { empresa: 'PRUEBA', asignacion_id: 11, fecha_cumplimiento: '2026-12-21', estado: 'Cumple', observaciones: undefined, verificado_por: 'GONZALEZ SUAZO LUIS EDUARDO' });
  assert.match(db.writes[0].payload.observaciones, /167/);
});

test('no duplica ni pisa un registro del mismo día, y no registra a quien no tiene el formulario asignado', async () => {
  const already = actorDb({ existing: [{ id: 1, estado: 'No cumple' }] });
  assert.equal(await markActorCompliance(already, { form, actor: { userId: 23 }, responseId: 1, now }), 0);
  assert.equal(already.writes.length, 0);
  const other = actorDb();
  assert.equal(await markActorCompliance(other, { form, actor: { userId: 99 }, responseId: 1, now }), 0);
  assert.equal(await markActorCompliance(actorDb({ assignments: [] }), { form, actor: { userId: 23 }, responseId: 1, now }), 0);
  assert.equal(other.writes.length, 0);
});

test('los avisos del servidor conocen los mismos feriados que la web y la app', async () => {
  const { readFileSync } = await import('node:fs');
  const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
  const server = read('../../supabase/functions/detectar-reportes-pendientes/allocations.ts');
  const web = await import('../src/utils/myCompliance.js');
  const app = await import('../../mobile/src/lib/compliance.mjs');
  assert.deepEqual(app.COMPLIANCE_HOLIDAYS, web.COMPLIANCE_HOLIDAYS);
  for (const day of web.COMPLIANCE_HOLIDAYS) assert.ok(server.includes(`'${day}'`), `falta ${day} en el servidor`);
  // El viernes 25-12-2026 no es día obligatorio para un diario.
  assert.equal(web.complianceWorkday(new Date(2026, 11, 25)), false);
  assert.equal(web.complianceWorkday(new Date(2026, 11, 24)), true);
  // La grilla semanal usa esa misma regla para marcar "Opcional".
  assert.match(read('../src/components/Prevencion.jsx'), /isDailyMandatoryDate = \(date\) => complianceWorkday\(date\)/);
});
