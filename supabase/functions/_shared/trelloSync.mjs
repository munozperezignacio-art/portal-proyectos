// Server-only adapter. The caller must obtain the snapshot from Obraxis and
// authorize the company/work before calling this module. Never accept a card
// destination or credentials directly from an untrusted browser request.
export const LONCO_TRELLO_PILOT = Object.freeze({
  company: 'EMINSG', workId: 32,
  boardId: '6aeb8e067ff643633fd4d0ec',
  cardId: '6aeb8e4b385aedb5c13dc4be',
  url: 'https://trello.com/c/uMscWAOp',
  fields: Object.freeze({
    cpi: { id: '6aeb8e4b385aedb5c13dc545', name: 'CPI', type: 'text' },
    spi: { id: '6aeb8e4b385aedb5c13dc548', name: 'SPI', type: 'text' },
    netBudgetClp: { id: '6aeb8e4b385aedb5c13dc54a', name: 'Valor Venta', type: 'number' },
    progressPercent: { id: '6aeb8e4b385aedb5c13dc54c', name: '% de avance Alcance', type: 'text' },
  }),
});

export function buildTrelloValues(snapshot, target = LONCO_TRELLO_PILOT) {
  if (snapshot.company !== target.company || snapshot.workId !== target.workId)
    throw new Error('La obra no corresponde a la tarjeta configurada.');
  if (snapshot.currency !== 'CLP' || snapshot.taxIncluded !== false || snapshot.scope !== 'GLOBAL')
    throw new Error('Se requiere alcance global y presupuesto neto en CLP.');
  return Object.entries(target.fields).map(([key, field]) => {
    const input = snapshot[key];
    // Missing properties signal incomplete loading; explicit null means N/D.
    if (input === undefined || (input !== null && (typeof input !== 'number' || !Number.isFinite(input) || input < 0)))
      throw new Error(`Dato incompleto o inválido: ${field.name}.`);
    if (key === 'progressPercent' && input !== null && input > 100)
      throw new Error('Avance fuera del rango 0–100.');
    const formatted = input === null ? null : key === 'netBudgetClp'
      ? String(Math.round(input))
      : input.toFixed(key === 'progressPercent' ? 1 : 2).replace('.', ',');
    return { ...field, value: field.type === 'number'
      ? formatted === null ? null : { number: formatted }
      : { text: formatted ?? 'N/D' } };
  });
}

function matches(actual, expected) {
  if (expected === null) return !actual || Object.keys(actual).length === 0;
  if ('number' in expected) return actual?.number != null && Number(actual.number) === Number(expected.number);
  return actual?.text === expected.text;
}

export async function syncTrelloSnapshot({ snapshot, key, token, target = LONCO_TRELLO_PILOT, dryRun = true, fetchImpl = fetch }) {
  const values = buildTrelloValues(snapshot, target);
  if (!key || !token) throw new Error('Falta configurar la autorización de Trello en el servidor.');
  // Restrict credentials to their documented character set before interpolation.
  if (!/^[a-zA-Z0-9_-]+$/.test(key) || !/^[a-zA-Z0-9_-]+$/.test(token)) throw new Error('Credenciales de Trello inválidas.');
  const request = async (path, method = 'GET', body) => {
    let response;
    try {
      response = await fetchImpl(`https://api.trello.com/1/${path}`, {
        method, signal: AbortSignal.timeout(15000), redirect: 'error',
        headers: { Authorization: `OAuth oauth_consumer_key="${key}", oauth_token="${token}"`, 'Content-Type': 'application/json' },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
    } catch { throw new Error('No se pudo contactar a Trello. Reintenta para verificar los campos pendientes.'); }
    // Do not expose upstream bodies, URLs or tokens in logs/errors.
    if (!response.ok) {
      const diagnostic = typeof response.text === 'function' ? await response.text() : '';
      const reason = /invalid key/i.test(diagnostic) ? 'API Key no válida' : /invalid token/i.test(diagnostic) ? 'token no válido o revocado' : 'autorización o acceso rechazado';
      throw new Error(`Trello respondió ${response.status}: ${reason}. La sincronización no está confirmada.`);
    }
    return response.json();
  };
  const card = await request(`cards/${target.cardId}?fields=idBoard,closed`);
  if (card.idBoard !== target.boardId || card.closed) throw new Error('La tarjeta está archivada o fuera del tablero autorizado.');
  const definitions = await request(`boards/${target.boardId}/customFields`);
  for (const field of values) {
    if (!definitions.some(item => item.id === field.id && item.type === field.type && item.name === field.name))
      throw new Error(`Cambió la definición del campo ${field.name}; revisa el vínculo.`);
  }
  const before = await request(`cards/${target.cardId}/customFieldItems`);
  const changes = values.filter(field => !matches(before.find(item => item.idCustomField === field.id)?.value, field.value));
  if (dryRun) return { dryRun: true, changes, url: target.url };
  const cpiDefinition = definitions.find(field => field.id === target.fields.cpi.id);
  if (cpiDefinition?.display?.cardFront === false) {
    await request(`customFields/${target.fields.cpi.id}`, 'PUT', { 'display/cardFront': true });
    const visible = await request(`customFields/${target.fields.cpi.id}`);
    if (visible.display?.cardFront !== true) throw new Error('No se pudo mostrar CPI en el frente de la tarjeta.');
  }
  // PUT is idempotent: retries re-read current values and repair partial writes.
  for (const field of changes) {
    await request(`cards/${target.cardId}/customField/${field.id}/item`, 'PUT', { value: field.value ?? '' });
  }
  const after = await request(`cards/${target.cardId}/customFieldItems`);
  if (values.some(field => !matches(after.find(item => item.idCustomField === field.id)?.value, field.value)))
    throw new Error('La lectura de verificación no coincide con Obraxis. Reintenta la sincronización.');
  return { dryRun: false, verified: true, cpiOnFront: cpiDefinition?.display?.cardFront !== undefined ? true : undefined, updated: changes.length, url: target.url };
}
