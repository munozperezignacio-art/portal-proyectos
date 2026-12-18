import React, { useEffect, useMemo, useRef, useState } from 'react';
import { costTrajectory } from '../utils/costTrajectory';

const DAY = 86400000;
const BLUE = '#257de0', ORANGE = '#f47230', GRID = '#e2e8f0', INK = '#475569';
const time = date => Date.parse(`${date}T12:00:00Z`);
const fmt = date => date ? String(date).slice(0, 10).split('-').reverse().join('/') : '—';
const money = value => new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(value);
const short = value => !(value > 0) ? '$0' : value >= 1e6 ? `$${(value / 1e6).toLocaleString('es-CL', { maximumFractionDigits: value >= 1e7 ? 0 : 1 })} MM` : `$${Math.round(value / 1e3).toLocaleString('es-CL')} mil`;
const valueAt = (points, t) => {
  if (!points.length || t < time(points[0].date) || t > time(points.at(-1).date)) return null;
  for (let i = 1; i < points.length; i++) { const a = time(points[i - 1].date), b = time(points[i].date); if (t <= b) return b === a ? points[i].cost : points[i - 1].cost + (points[i].cost - points[i - 1].cost) * (t - a) / (b - a); }
  return points.at(-1).cost;
};

/**
 * Costo acumulado y fecha de término: lo real hasta el corte, la proyección del
 * modelo y, si existe, el escenario del usuario. Un solo eje (costo en pesos).
 */
export default function CostFinishChart({ costs = [], cutoff, actualCost = 0, base, scenario = null, costBudget = null, baselineFinish = '' }) {
  const [hover, setHover] = useState(null);
  const svg = useRef(null), frame = useRef(null);
  const [width, setWidth] = useState(720);
  // El gráfico se dibuja al ancho real del contenedor para que el texto no se achique en el teléfono.
  useEffect(() => { const node = frame.current; if (!node || typeof ResizeObserver === 'undefined') return undefined; const observer = new ResizeObserver(entries => setWidth(Math.max(300, Math.round(entries[0].contentRect.width)))); observer.observe(node); return () => observer.disconnect(); }, []);
  const data = useMemo(() => {
    const model = costTrajectory({ costs, cutoff, actualCost, finish: base?.finish, baseCost: base?.baseCost });
    const own = scenario ? costTrajectory({ costs, cutoff, actualCost, finish: scenario.finish, baseCost: scenario.baseCost }).projected : [];
    return { actual: model.actual, model: model.projected, own };
  }, [costs, cutoff, actualCost, base?.finish, base?.baseCost, scenario?.finish, scenario?.baseCost]); // eslint-disable-line react-hooks/exhaustive-deps
  const W = width, H = W < 500 ? 270 : 320, L = 58, R = W < 500 ? 12 : 24, T = 28, B = 34;
  const dates = [...data.actual.map(p => p.date), base?.finish, scenario?.finish, baselineFinish, cutoff].filter(Boolean).sort();
  if (dates.length < 2 || dates[0] === dates.at(-1)) return <div ref={frame}/>;
  const t0 = time(dates[0]), t1 = time(dates.at(-1)) + 5 * DAY;
  const maxCost = Math.max(1, actualCost, base?.baseCost || 0, scenario?.baseCost || 0, costBudget || 0) * 1.12;
  const x = t => L + (W - L - R) * (t - t0) / (t1 - t0), y = v => T + (H - T - B) * (1 - v / maxCost);
  const path = points => points.map((p, i) => `${i ? 'L' : 'M'}${x(time(p.date)).toFixed(1)},${y(p.cost).toFixed(1)}`).join(' ');
  const months = []; { const d = new Date(t0); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + 1); while (d.getTime() < t1) { months.push(d.getTime()); d.setUTCMonth(d.getUTCMonth() + 1); } }
  const step = Math.ceil(months.length / Math.max(2, Math.floor((W - L - R) / 80))) || 1;
  const hasCost = base?.baseCost != null;
  const ends = [
    base?.finish && { key: 'model', date: base.finish, cost: base.baseCost, color: BLUE, name: 'Proyección del modelo' },
    scenario?.finish && { key: 'own', date: scenario.finish, cost: scenario.baseCost, color: ORANGE, name: 'Tu escenario' },
  ].filter(Boolean);
  const move = event => {
    const box = svg.current.getBoundingClientRect();
    const t = t0 + ((event.clientX - box.left) / box.width * W - L) / (W - L - R) * (t1 - t0);
    if (t < t0 || t > t1) return setHover(null);
    setHover({ t, left: (event.clientX - box.left) / box.width * 100 });
  };
  const hoverDate = hover ? new Date(hover.t).toISOString().slice(0, 10) : null;
  const hoverRows = hover ? [
    ['Costo real', BLUE, valueAt(data.actual, hover.t)],
    ['Proyección del modelo', BLUE, hover.t > time(cutoff) ? valueAt(data.model, hover.t) : null],
    ['Tu escenario', ORANGE, hover.t > time(cutoff) ? valueAt(data.own, hover.t) : null],
  ].filter(row => row[2] != null) : [];
  return <section aria-label="Gráfico de costo y fecha de término" className="rounded-2xl border border-slate-200 bg-white p-5">
    <header className="flex flex-wrap items-start justify-between gap-2"><div><h4 className="text-sm font-black text-indigo-950">Costo acumulado y fecha de término</h4><p className="mt-1 text-xs text-slate-600">Cada línea termina en la fecha de término y en el costo total de ese supuesto. Mueve el rendimiento futuro y la línea naranja cambia.</p></div></header>
    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-700">
      <span className="flex items-center gap-1.5"><svg width="22" height="8" aria-hidden="true"><line x1="0" y1="4" x2="22" y2="4" stroke={BLUE} strokeWidth="2"/></svg>Costo real al corte</span>
      <span className="flex items-center gap-1.5"><svg width="22" height="8" aria-hidden="true"><line x1="0" y1="4" x2="22" y2="4" stroke={BLUE} strokeWidth="2" strokeDasharray="5 4"/></svg>Proyección del modelo</span>
      {scenario && <span className="flex items-center gap-1.5"><svg width="22" height="8" aria-hidden="true"><line x1="0" y1="4" x2="22" y2="4" stroke={ORANGE} strokeWidth="2"/></svg>Tu escenario</span>}
      {costBudget > 0 && <span className="flex items-center gap-1.5"><svg width="22" height="8" aria-hidden="true"><line x1="0" y1="4" x2="22" y2="4" stroke={INK} strokeWidth="1" strokeDasharray="2 3"/></svg>Costo objetivo</span>}
    </div>
    <div ref={frame} className="relative mt-2">
      <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="w-full touch-none" role="img" aria-label={`Costo acumulado hasta el término. Modelo: ${fmt(base?.finish)}${hasCost ? `, ${money(base.baseCost)}` : ''}.${scenario ? ` Tu escenario: ${fmt(scenario.finish)}${scenario.baseCost != null ? `, ${money(scenario.baseCost)}` : ''}.` : ''}`} onPointerMove={move} onPointerLeave={() => setHover(null)}>
        {[0, .25, .5, .75, 1].map(f => <g key={f}><line x1={L} x2={W - R} y1={y(maxCost / 1.12 * f)} y2={y(maxCost / 1.12 * f)} stroke={GRID}/><text x={L - 6} y={y(maxCost / 1.12 * f) + 3} textAnchor="end" fontSize="10" fill={INK}>{short(maxCost / 1.12 * f)}</text></g>)}
        {months.filter((_, i) => i % step === 0).map(m => <text key={m} x={x(m)} y={H - 12} textAnchor="middle" fontSize="10" fill={INK}>{new Date(m).toLocaleDateString('es-CL', { month: 'short', year: '2-digit', timeZone: 'UTC' })}</text>)}
        <line x1={x(time(cutoff))} x2={x(time(cutoff))} y1={T} y2={H - B} stroke={GRID} strokeWidth="1"/><text x={x(time(cutoff)) - 4} y={T - 8} textAnchor="end" fontSize="10" fill={INK}>Corte</text>
        {baselineFinish && <g><line x1={x(time(baselineFinish))} x2={x(time(baselineFinish))} y1={T} y2={H - B} stroke={INK} strokeWidth="1" strokeDasharray="2 3"/><text x={x(time(baselineFinish)) + 4} y={T - 8} textAnchor="start" fontSize="10" fill={INK}>Programado {fmt(baselineFinish).slice(0, 5)}</text></g>}
        {costBudget > 0 && <line x1={L} x2={W - R} y1={y(costBudget)} y2={y(costBudget)} stroke={INK} strokeWidth="1" strokeDasharray="2 3"/>}
        {data.actual.length > 1 && <path d={path(data.actual)} fill="none" stroke={BLUE} strokeWidth="2" strokeLinejoin="round"/>}
        {data.model.length > 1 && <path d={path(data.model)} fill="none" stroke={BLUE} strokeWidth="2" strokeDasharray="5 4"/>}
        {data.own.length > 1 && <path d={path(data.own)} fill="none" stroke={ORANGE} strokeWidth="2"/>}
        {!hasCost && ends.map(end => <line key={end.key} x1={x(time(end.date))} x2={x(time(end.date))} y1={T} y2={H - B} stroke={end.color} strokeWidth="2" strokeDasharray={end.key === 'model' ? '5 4' : undefined}/>)}
        {ends.map((end, index) => { const other = ends[1 - index], cx = x(time(end.date)), cy = end.cost != null ? y(end.cost) : T + 24 + index * 30;
          // Con dos términos, el de menor costo se rotula abajo a la derecha y el otro arriba a la izquierda, para no pisar las líneas.
          const below = other && end.cost != null && other.cost != null && (end.cost < other.cost || (end.cost === other.cost && index === 0));
          const left = below ? cx > W - 150 : other ? true : cx > W - 190;
          return <g key={end.key}>{end.cost != null && <circle cx={cx} cy={cy} r="5" fill={end.color} stroke="#fff" strokeWidth="2"/>}{W >= 500 && <text x={left ? cx - 9 : cx + 9} y={cy + (below ? 20 : -12)} textAnchor={left ? 'end' : 'start'} fontSize="11" fontWeight="700" fill="#0f172a" stroke="#fff" strokeWidth="3" paintOrder="stroke">{fmt(end.date)}{end.cost != null ? ` · ${short(end.cost)}` : ''}</text>}</g>; })}
        {hover && <line x1={x(hover.t)} x2={x(hover.t)} y1={T} y2={H - B} stroke={INK} strokeWidth="1"/>}
      </svg>
      {hover && hoverRows.length > 0 && <div className="pointer-events-none absolute top-10 z-10 rounded-lg border border-slate-200 bg-white p-2 text-[11px] shadow" style={hover.left > 60 ? { right: `${100 - hover.left + 2}%` } : { left: `${hover.left + 2}%` }}><p className="font-bold text-slate-900">{fmt(hoverDate)}</p>{hoverRows.map(([name, color, value]) => <p key={name} className="flex items-center gap-1.5 whitespace-nowrap text-slate-700"><span className="inline-block h-2 w-2 rounded-full" style={{ background: color }}/>{name}: <b>{money(value)}</b></p>)}</div>}
    </div>
    {W < 500 && <ul className="mt-2 space-y-1 text-xs text-slate-800">{ends.map(end => <li key={end.key} className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: end.color }}/>{end.name}: <b>{fmt(end.date)}{end.cost != null ? ` · ${short(end.cost)}` : ''}</b></li>)}</ul>}
    {!hasCost && <p className="mt-2 text-xs text-amber-800">Todavía no hay costo proyectado, así que el gráfico solo marca las fechas de término.</p>}
    <details className="mt-3 text-xs text-slate-700"><summary className="cursor-pointer font-bold">Ver como tabla</summary><table className="mt-2 w-full text-left"><thead className="text-slate-500"><tr><th className="py-1">Supuesto</th><th>Fecha de término</th><th className="text-right">Costo al término</th></tr></thead><tbody>
      <tr className="border-t"><td className="py-1">Costo real al corte</td><td>{fmt(cutoff)}</td><td className="text-right">{money(actualCost)}</td></tr>
      {ends.map(end => <tr key={end.key} className="border-t"><td className="py-1">{end.name}</td><td>{fmt(end.date)}</td><td className="text-right">{end.cost != null ? money(end.cost) : 'Sin costo'}</td></tr>)}
      {costBudget > 0 && <tr className="border-t"><td className="py-1">Costo objetivo</td><td>{fmt(baselineFinish)}</td><td className="text-right">{money(costBudget)}</td></tr>}
    </tbody></table></details>
  </section>;
}
