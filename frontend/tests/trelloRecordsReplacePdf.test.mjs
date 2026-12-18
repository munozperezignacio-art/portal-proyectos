import test from 'node:test';
import assert from 'node:assert/strict';
import { syncRecord } from '../../supabase/functions/trello-registros/trello.mjs';
import { BOARD } from '../../supabase/functions/trello-registros/model.mjs';

// Trello simulado: una tarjeta ya sincronizada con su PDF anterior.
function fakeTrello(pdfName) {
  const card = { id: 'card1', idBoard: BOARD, idList: 'list1', closed: false, name: 'viejo', desc: 'viejo', shortUrl: 'https://trello.test/c/1' };
  let attachments = [{ id: 'att-old', name: pdfName, isUpload: true, mimeType: 'application/pdf', bytes: 3 }, { id: 'foto', name: 'foto.jpg', isUpload: true, mimeType: 'image/jpeg', bytes: 9 }];
  const fieldItems = new Map(), calls = [];
  const api = async (path, method = 'GET', body) => {
    calls.push(`${method} ${path}`);
    if (method === 'GET' && path.startsWith('cards/card1?')) return { ...card };
    if (method === 'PUT' && path === 'cards/card1') { Object.assign(card, body); return card; }
    if (method === 'PUT' && path.includes('/customField/')) { fieldItems.set(path.split('/')[3], body.value.text); return {}; }
    if (method === 'GET' && path === 'cards/card1/customFieldItems') return [...fieldItems].map(([idCustomField, text]) => ({ idCustomField, value: { text } }));
    if (method === 'GET' && path === 'cards/card1/attachments') return attachments.map(a => ({ ...a }));
    if (method === 'POST' && path === 'cards/card1/attachments') { const created = { id: `att-new-${attachments.length}`, name: body.get('name'), isUpload: true, mimeType: 'application/pdf', bytes: body.get('file').size }; attachments.push(created); return created; }
    if (method === 'DELETE') { attachments = attachments.filter(a => a.id !== path.split('/').pop()); return null; }
    throw new Error(`Llamada inesperada ${method} ${path}`);
  };
  return { api, calls, attachments: () => attachments };
}
const model = { title: 'Reporte | Obra nueva', description: 'desc\nmarker', marker: 'marker', values: { Obra: 'Obra nueva' }, pdfName: 'Reporte_1.pdf' };
const args = trello => ({ api: trello.api, model, listId: 'list1', cardId: 'card1', fields: { Obra: 'f-obra' }, pdf: new Uint8Array([1, 2, 3]), obsoleteAttachmentId: 'att-old', onCard: async () => {} });

test('un registro trasladado reemplaza el PDF de su tarjeta aunque el nombre y el tamaño coincidan', async () => {
  const trello = fakeTrello(model.pdfName);
  const result = await syncRecord({ ...args(trello), replacePdf: true });
  assert.notEqual(result.attachmentId, 'att-old');
  assert.deepEqual(trello.attachments().map(a => a.id).sort(), ['foto', result.attachmentId].sort());
});
test('un reintento tras un reemplazo interrumpido no deja PDFs duplicados', async () => {
  const trello = fakeTrello(model.pdfName);
  await trello.api('cards/card1/attachments', 'POST', (() => { const f = new FormData(); f.set('name', model.pdfName); f.set('file', new Blob([new Uint8Array(3)], { type: 'application/pdf' }), model.pdfName); return f; })());
  const result = await syncRecord({ ...args(trello), replacePdf: true });
  assert.deepEqual(trello.attachments().filter(a => a.mimeType === 'application/pdf').map(a => a.id), [result.attachmentId]);
});
test('sin reemplazo, una sincronización normal conserva el PDF existente', async () => {
  const trello = fakeTrello(model.pdfName);
  const result = await syncRecord(args(trello));
  assert.equal(result.attachmentId, 'att-old');
  assert.equal(trello.calls.some(call => call.startsWith('DELETE')), false);
});
