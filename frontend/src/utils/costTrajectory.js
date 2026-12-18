const dayOf = row => String(row?.fecha_costo || row?.fecha || row?.created_at || '').slice(0, 10);

/**
 * Costo acumulado en el tiempo: lo real hasta el corte (según la fecha de cada
 * costo, ajustado para cerrar en el costo real al corte) y, desde ahí, una recta
 * hasta el costo proyectado en la fecha de término. La recta refleja que el
 * gasto futuro es principalmente diario (cuadrilla y maquinaria).
 */
export function costTrajectory({ costs = [], cutoff, actualCost = 0, finish = null, baseCost = null }) {
  const total = Math.max(0, Number(actualCost) || 0);
  const byDay = new Map();
  for (const row of costs) {
    const date = dayOf(row), amount = Number(row?.monto ?? row?.monto_real) || 0;
    if (!date || date > cutoff || amount <= 0) continue;
    byDay.set(date, (byDay.get(date) || 0) + amount);
  }
  const days = [...byDay.keys()].sort();
  const recorded = days.reduce((sum, date) => sum + byDay.get(date), 0);
  const actual = [];
  if (days.length && recorded > 0 && total > 0) {
    const scale = total / recorded; let running = 0;
    const before = new Date(Date.parse(`${days[0]}T12:00:00Z`) - 86400000).toISOString().slice(0, 10);
    actual.push({ date: before, cost: 0 });
    for (const date of days) { running += byDay.get(date) * scale; actual.push({ date, cost: Math.round(running) }); }
    if (actual.at(-1).date < cutoff) actual.push({ date: cutoff, cost: Math.round(total) });
    else actual.at(-1).cost = Math.round(total);
  } else if (cutoff) actual.push({ date: cutoff, cost: Math.round(total) });
  const projected = finish && baseCost != null && cutoff && finish >= cutoff
    ? [{ date: cutoff, cost: Math.round(total) }, { date: finish, cost: Math.round(Number(baseCost)) }] : [];
  return { actual, projected };
}
