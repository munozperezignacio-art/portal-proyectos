import test from 'node:test';
import assert from 'node:assert/strict';
import { LONCO_TRELLO_PILOT as target, buildTrelloValues, syncTrelloSnapshot } from '../supabase/functions/_shared/trelloSync.mjs';

const snapshot = { company: 'EMINSG', workId: 32, currency: 'CLP', taxIncluded: false, scope: 'GLOBAL', cpi: null, spi: 0.8249, netBudgetClp: 157519086.638419, progressPercent: 63 };
function fixture({ boardId = target.boardId, failPut = 0, ignorePut = false } = {}) {
  const values = new Map(); let writes = 0;
  const fetchImpl = async (url, options) => {
    assert.ok(!url.includes('token')); assert.match(options.headers.Authorization, /^OAuth /);
    let data;
    if (options.method === 'PUT') {
      writes++;
      if (writes === failPut) return { ok: false, status: 429 };
      const id = url.split('/customField/')[1].split('/')[0];
      if (!ignorePut) values.set(id, JSON.parse(options.body).value);
      data = {};
    } else if (url.includes('?fields=')) data = { idBoard: boardId, closed: false };
    else if (url.endsWith('/customFields')) data = Object.values(target.fields);
    else data = [...values].map(([idCustomField, value]) => ({ idCustomField, value }));
    return { ok: true, json: async () => data };
  };
  return { fetchImpl, values, writes: () => writes };
}
const run = (f, options = {}) => syncTrelloSnapshot({ snapshot, key: 'key', token: 'secret', fetchImpl: f.fetchImpl, ...options });
test('formats CLP without VAT or fresh FX conversion; unavailable CPI is N/D', () => {
  assert.deepEqual(buildTrelloValues(snapshot).map(f => f.value), [{ text: 'N/D' }, { text: '0,82' }, { number: '157519087' }, { text: '63,0' }]);
});
test('rejects wrong work, partial loading, filtered scope and gross budget', () => {
  for (const patch of [{workId: 33}, {spi: undefined}, {scope: 'PARTIDA'}, {taxIncluded: true}, {currency: 'UF'}, {progressPercent: 101}, {cpi: NaN}])
    assert.throws(() => buildTrelloValues({...snapshot, ...patch}));
  assert.equal(buildTrelloValues({...snapshot, cpi: 0})[0].value.text, '0,00');
});
test('preview does not write', async () => { const f = fixture(); assert.equal((await run(f)).changes.length, 4); assert.equal(f.writes(), 0); });
test('rejects a moved card before writing', async () => { const f = fixture({boardId: 'other'}); await assert.rejects(run(f, {dryRun:false}), /tablero/); assert.equal(f.writes(), 0); });
test('repeated sync is idempotent and verifies all values', async () => {
  const f = fixture(); assert.equal((await run(f, {dryRun:false})).updated, 4);
  assert.equal((await run(f, {dryRun:false})).updated, 0); assert.equal(f.writes(), 4);
});
test('retry repairs partial writes after rate limit failure', async () => {
  const f = fixture({failPut: 2}); await assert.rejects(run(f, {dryRun:false}), /429/);
  assert.equal((await run(f, {dryRun:false})).updated, 3);
});
test('never reports success if readback differs', async () => {
  await assert.rejects(run(fixture({ignorePut:true}), {dryRun:false}), /verificación/);
});
