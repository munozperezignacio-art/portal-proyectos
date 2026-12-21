export const protocolDefaults = values => ({
  graduacion: '3/8" a 1 1/2"', chancado: '> 75%', desgaste: '< 30%',
  finos: '< 5%', criterio_control: '< 5 mm', ...values, usar_cota_plataforma: true,
});

// Correlativo por día. Si ese día tiene varias jornadas (una por cuadrilla), se distinguen como 3.1, 3.2…
export function protocolDayNumber(sessions, sessionId) {
  const closed = sessions.filter(s => s.estado !== 'abierta');
  const session = closed.find(s => s.id === sessionId);
  if (!session) return '';
  const dates = [...new Set(closed.map(s => s.fecha))].sort();
  const number = String(dates.indexOf(session.fecha) + 1);
  const sameDay = closed.filter(s => s.fecha === session.fecha).sort((a, b) => String(a.cuadrilla_id ?? '').localeCompare(String(b.cuadrilla_id ?? ''), 'es', { numeric: true }) || String(a.id).localeCompare(String(b.id)));
  return sameDay.length > 1 ? `${number}.${sameDay.indexOf(session) + 1}` : number;
}
