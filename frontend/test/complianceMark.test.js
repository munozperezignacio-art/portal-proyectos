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
