import test from 'node:test';
import assert from 'node:assert/strict';
import { attemptGuard, MAX_FAILS_PER_IP, MAX_FAILS_PER_LINK } from '../../supabase/functions/_shared/publicAttempts.mjs';

// Base simulada: guarda los intentos y responde los conteos con los mismos filtros.
function fakeDb({ failRead = false } = {}) {
  const rows = [];
  return {
    rows,
    from() {
      const filters = [];
      const query = {
        select: () => query,
        eq: (column, value) => { filters.push(row => row[column] === value); return query; },
        gte: (column, value) => { filters.push(row => row[column] >= value); return query; },
        insert: async row => { rows.push({ created_at: new Date().toISOString(), ...row }); return { error: null }; },
        then: (resolve) => resolve(failRead ? { error: new Error('sin base'), count: null } : { error: null, count: rows.filter(row => filters.every(filter => filter(row))).length }),
      };
      return query;
    },
  };
}

test('bloquea la conexión tras 10 claves equivocadas y no afecta a otro enlace', async () => {
  const db = fakeDb();
  for (let i = 0; i < MAX_FAILS_PER_IP; i++) {
    const guard = await attemptGuard(db, { scope: 'portal_cliente', token: 'ENLACE', ip: '1.1.1.1' });
    assert.equal(guard.blocked, false);
    await guard.fail();
  }
  assert.equal((await attemptGuard(db, { scope: 'portal_cliente', token: 'ENLACE', ip: '1.1.1.1' })).blocked, true);
  assert.equal((await attemptGuard(db, { scope: 'portal_cliente', token: 'ENLACE', ip: '2.2.2.2' })).blocked, false);
  assert.equal((await attemptGuard(db, { scope: 'portal_cliente', token: 'OTRO', ip: '1.1.1.1' })).blocked, false);
  assert.equal((await attemptGuard(db, { scope: 'doc_libro_obra', token: 'ENLACE', ip: '1.1.1.1' })).blocked, false);
  assert.ok(db.rows.every(row => row.accion === 'cargar' && row.exitoso === false && !row.token_hash.includes('ENLACE')));
});

test('bloquea el enlace completo tras 50 fallos desde conexiones distintas', async () => {
  const db = fakeDb();
  for (let i = 0; i < MAX_FAILS_PER_LINK; i++) await (await attemptGuard(db, { scope: 's', token: 'T', ip: `10.0.0.${i}` })).fail();
  assert.equal((await attemptGuard(db, { scope: 's', token: 'T', ip: '9.9.9.9' })).blocked, true);
});

test('si no se puede leer el contador, no deja pasar', async () => {
  assert.equal((await attemptGuard(fakeDb({ failRead: true }), { scope: 's', token: 'T', ip: '1.1.1.1' })).blocked, true);
});
