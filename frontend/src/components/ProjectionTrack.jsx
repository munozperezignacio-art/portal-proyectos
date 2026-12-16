import React, { useMemo, useState } from 'react';
import { LineChart } from 'lucide-react';
import { forecastBacktest, forecastEvolution } from '../utils/recentProductionForecast';

const fmt = date => date ? String(date).slice(0,10).split('-').reverse().join('/') : '—';
const ms = date => Date.parse(`${date}T12:00:00Z`);

// Cómo se ha movido el término proyectado y qué tan bien acierta el modelo.
// Todo se recalcula con los avances existentes: no hay que esperar al cierre.
export default function ProjectionTrack({ parts = [], reports = [], cutoff, holidays = [], idleDays = [], baselineFinish = '' }) {
  const [showTable, setShowTable] = useState(false);
  const evolution = useMemo(() => forecastEvolution({ parts, reports, cutoff, holidays, idleDays, baselineFinish, weeks: 12 }), [parts, reports, cutoff, holidays, idleDays, baselineFinish]);
  const backtest = useMemo(() => forecastBacktest({ parts, reports, cutoff, holidays, idleDays, baselineFinish, weeksBack: [2, 4, 8] }), [parts, reports, cutoff, holidays, idleDays, baselineFinish]);
  const points = evolution.filter(p => p.finish);
  const [hover, setHover] = useState(null);
  const W = 640, H = 200, L = 70, R = 16, T = 14, B = 28;
  const values = points.flatMap(p => [p.optimistic, p.finish, p.pessimistic]).filter(Boolean).map(ms);
  if (baselineFinish) values.push(ms(baselineFinish));
  const min = Math.min(...values), max = Math.max(...values), span = Math.max(max - min, 86400000 * 7);
  const x = i => L + (points.length > 1 ? i / (points.length - 1) : .5) * (W - L - R);
  const y = date => T + (1 - (ms(date) - min) / span) * (H - T - B);
  const band = points.length > 1 ? [...points.map((p, i) => `${x(i)},${y(p.pessimistic || p.finish)}`), ...points.map((p, i) => `${x(i)},${y(p.optimistic || p.finish)}`).reverse()].join(' ') : '';
  const line = points.map((p, i) => `${x(i)},${y(p.finish)}`).join(' ');
  const first = points[0], last = points.at(-1);
  const moved = first && last && first !== last ? Math.round((ms(last.finish) - ms(first.finish)) / 86400000) : null;
  return <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
    <div className="flex items-start gap-3"><LineChart className="mt-0.5 h-5 w-5 text-indigo-800"/><div><h4 className="text-xs font-black uppercase text-slate-900">Evolución del término proyectado</h4><p className="mt-1 text-[11px] text-slate-500">Cada punto recalcula la proyección con los avances que existían en ese corte semanal. Una línea estable indica una proyección confiable.</p></div></div>
    {points.length < 2 ? <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600">Se necesitan al menos dos semanas de avances para mostrar la evolución.</p> : <>
      <p className="text-xs text-slate-700">En {points.length - 1} semanas el término proyectado {moved > 0 ? <>se atrasó <b>{moved} días corridos</b></> : moved < 0 ? <>se adelantó <b>{-moved} días corridos</b></> : <b>no cambió</b>}: de {fmt(first.finish)} a {fmt(last.finish)}.</p>
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full max-w-3xl" role="img" aria-label={`Término proyectado por corte semanal, de ${fmt(first.finish)} a ${fmt(last.finish)}`} onMouseLeave={() => setHover(null)}>
          <line x1={L} x2={W - R} y1={H - B} y2={H - B} stroke="#e2e8f0"/>
          <text x={L - 6} y={T + 4} textAnchor="end" className="fill-slate-500 text-[10px]">{fmt(new Date(max).toISOString().slice(0,10))}</text>
          <text x={L - 6} y={H - B} textAnchor="end" className="fill-slate-500 text-[10px]">{fmt(new Date(min).toISOString().slice(0,10))}</text>
          {baselineFinish && <><line x1={L} x2={W - R} y1={y(baselineFinish)} y2={y(baselineFinish)} stroke="#64748b" strokeDasharray="4 4"/><text x={W - R} y={y(baselineFinish) - 4} textAnchor="end" className="fill-slate-600 text-[10px]">Término programado {fmt(baselineFinish)}</text></>}
          {band && <polygon points={band} fill="#e0e7ff"/>}
          <polyline points={line} fill="none" stroke="#4338ca" strokeWidth="2" strokeLinejoin="round"/>
          {points.map((p, i) => <g key={p.cutoff} onMouseEnter={() => setHover(i)}>
            <rect x={x(i) - 14} y={T} width="28" height={H - T - B} fill="transparent"/>
            <circle cx={x(i)} cy={y(p.finish)} r={hover === i ? 5 : 4} fill="#4338ca" stroke="#fff" strokeWidth="2"/>
          </g>)}
          <text x={x(0)} y={H - 8} textAnchor="start" className="fill-slate-500 text-[10px]">Corte {fmt(first.cutoff)}</text>
          <text x={x(points.length - 1)} y={H - 8} textAnchor="end" className="fill-slate-500 text-[10px]">Corte {fmt(last.cutoff)}</text>
        </svg>
        {hover != null && <div className="pointer-events-none absolute top-0 rounded-lg border bg-white p-2 text-[11px] shadow" style={{ left: `${Math.min(75, x(hover) / W * 100)}%` }}><b>Corte {fmt(points[hover].cutoff)}</b><p>Probable: {fmt(points[hover].finish)}</p><p className="text-slate-500">Rango: {fmt(points[hover].optimistic)} a {fmt(points[hover].pessimistic)}</p></div>}
      </div>
      <p className="text-[10px] text-slate-500">Línea: término probable. Banda: rango optimista a pesimista. Línea punteada: término programado.</p>
      <button type="button" onClick={() => setShowTable(v => !v)} className="text-[11px] font-bold text-indigo-800 underline">{showTable ? 'Ocultar tabla' : 'Ver como tabla'}</button>
      {showTable && <div className="overflow-x-auto"><table className="w-full min-w-[480px] text-left text-xs"><thead className="border-b bg-slate-50 text-[9px] uppercase text-slate-500"><tr><th className="p-2">Corte</th><th className="p-2">Optimista</th><th className="p-2">Probable</th><th className="p-2">Pesimista</th><th className="p-2">Confianza</th></tr></thead><tbody>{points.map(p => <tr key={p.cutoff} className="border-b last:border-0"><td className="p-2">{fmt(p.cutoff)}</td><td className="p-2">{fmt(p.optimistic)}</td><td className="p-2 font-bold">{fmt(p.finish)}</td><td className="p-2">{fmt(p.pessimistic)}</td><td className="p-2 capitalize">{p.confidence || '—'}</td></tr>)}</tbody></table></div>}
    </>}
    <div className="border-t border-slate-100 pt-4"><h5 className="text-xs font-black text-slate-900">¿Qué tan bien acierta la proyección?</h5><p className="mt-1 text-[11px] text-slate-500">Desde cortes pasados, el avance que se predijo para hoy contra el real, comparando el método actual con el anterior (últimas 5 jornadas).</p>
      {backtest.length ? <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[560px] text-left text-xs"><thead className="border-b bg-slate-50 text-[9px] uppercase text-slate-500"><tr><th className="p-2">Predicción hecha</th><th className="p-2 text-right">Avance real hoy</th><th className="p-2 text-right">Predicho (actual)</th><th className="p-2 text-right">Error actual</th><th className="p-2 text-right">Error método anterior</th></tr></thead><tbody>{backtest.map(b => <tr key={b.weeks} className="border-b last:border-0"><td className="p-2">Hace {b.weeks} semanas ({fmt(b.from)})</td><td className="p-2 text-right">{b.actualPct.toFixed(1)}%</td><td className="p-2 text-right">{b.predictedPct.toFixed(1)}%</td><td className={`p-2 text-right font-bold ${b.errorPts <= b.legacyErrorPts ? 'text-emerald-700' : 'text-amber-800'}`}>{b.errorPts.toFixed(1)} pts</td><td className="p-2 text-right text-slate-500">{b.legacyErrorPts.toFixed(1)} pts</td></tr>)}</tbody></table><p className="mt-1 text-[10px] text-slate-500">Avance ponderado por venta de cada partida (o en partes iguales si falta el precio). Error en puntos porcentuales de avance.</p></div>
        : <p className="mt-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">Aún no hay historial suficiente (al menos 2 semanas y 5 jornadas con avances) para medir el acierto.</p>}
    </div>
  </section>;
}
