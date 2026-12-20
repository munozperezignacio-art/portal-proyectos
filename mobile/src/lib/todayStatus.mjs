/** Cuenta lo que sigue guardado solo en el teléfono: envíos en cola y formularios finalizados o en borrador. */
export function summarizeToday(queuedWrites, records) {
  const list = Array.isArray(records) ? records : [];
  const queued = Number.isFinite(queuedWrites) && queuedWrites > 0 ? Math.floor(queuedWrites) : 0;
  return {
    pending: queued + list.filter(record => record?.status === 'pending').length,
    drafts: list.filter(record => record?.status === 'draft').length,
  };
}
