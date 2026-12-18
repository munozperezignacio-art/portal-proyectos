import React from 'react';
import { RATE_MODES } from '../utils/recentProductionForecast';

const num = value => value == null || !Number.isFinite(Number(value)) ? '—' : Number(value).toLocaleString('es-CL', { maximumFractionDigits: 2 });
const fmt = date => date ? String(date).slice(0, 10).split('-').reverse().join('/') : '—';
const money = value => value == null ? 'Sin costo' : new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(value);

/**
 * Muestra con qué rendimiento futuro se proyecta cada partida y permite
 * cambiar el supuesto (global o por partida). No modifica datos de la obra.
 */
export default function FutureRatePanel({ rows = [], mode, overrides, onMode, onOverride, onReset, comparison = [], factor = 100, onFactor }) {
  const pending = rows.filter(row => row.remaining > 0);
  const custom = mode !== 'proyectado' || Object.values(overrides || {}).some(value => Number(value) > 0);
  return <section aria-label="Rendimiento futuro" className="space-y-4 rounded-2xl border border-indigo-200 bg-white p-5">
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div><h4 className="text-sm font-black text-indigo-950">Rendimiento futuro usado en la proyección</h4>
        <p className="mt-1 max-w-3xl text-xs text-slate-600">La fecha de término y el costo dependen de cuánto se producirá por jornada de aquí en adelante. Elige el supuesto o escribe tu propio rendimiento por partida. Con menor rendimiento la obra dura más jornadas, y la mano de obra y la maquinaria se pagan por jornada.</p></div>
      {custom && <button type="button" onClick={onReset} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-700">Volver al proyectado</button>}
    </header>
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4" role="radiogroup" aria-label="Supuesto de rendimiento futuro">
      {comparison.map(item => <button key={item.mode} type="button" role="radio" aria-checked={mode === item.mode} onClick={() => onMode(item.mode)} className={`rounded-xl border-2 p-3 text-left ${mode === item.mode ? 'border-indigo-700 bg-indigo-50' : 'border-slate-200 bg-white'}`}>
        <p className="text-[10px] font-black uppercase text-slate-500">{RATE_MODES[item.mode]}</p>
        <p className="mt-1 text-base font-black text-slate-900">{fmt(item.finish)}</p>
        <p className="text-xs text-slate-600">{money(item.cost)}</p>
      </button>)}
    </div>
    {onFactor && <label className="block rounded-xl bg-slate-50 p-3 text-xs text-slate-700"><span className="flex flex-wrap items-baseline justify-between gap-2"><b className="text-slate-900">Mover el rendimiento futuro de todas las partidas</b><span className="text-sm font-black text-indigo-950">{factor}% del proyectado</span></span>
      <input aria-label="Rendimiento futuro como porcentaje del proyectado" type="range" min="50" max="200" step="5" value={factor} onChange={event => onFactor(Number(event.target.value))} className="mt-2 w-full accent-indigo-700"/>
      <span className="flex justify-between text-[10px] text-slate-500"><span>50% (la mitad)</span><span>100%</span><span>200% (el doble)</span></span></label>}
    <div className="overflow-auto"><table className="w-full min-w-[920px] text-left text-xs"><thead className="bg-slate-50 text-slate-600"><tr>{['Partida', 'Pendiente', 'Promedio histórico', 'Últimas 5 jornadas', 'Mejor jornada', 'Plan', 'Usado en la proyección', 'Tu supuesto / día'].map(name => <th key={name} className="p-3">{name}</th>)}</tr></thead>
      <tbody>{pending.map(row => <tr key={row.id ?? row.name} className="border-b border-slate-100 align-top">
        <td className="p-3 font-bold">{row.name}</td>
        <td className="p-3">{num(row.remaining)} {row.unit}</td>
        <td className="p-3">{num(row.meanRate)}{row.historyDays ? <p className="text-[10px] text-slate-500">{row.historyDays} jornadas · ponderado {num(row.historyRate)}</p> : null}</td>
        <td className="p-3">{num(row.pace)}</td>
        <td className="p-3">{num(row.bestDay)}</td>
        <td className="p-3">{num(row.plannedRate)}</td>
        <td className="p-3"><b>{num(row.rate)} {row.unit}/día</b><p className="text-[10px] text-slate-500">{row.basisLabel}{row.rate > 0 ? ` · ${Math.ceil(row.remaining / row.rate)} jornadas` : ''}</p></td>
        <td className="p-3"><input aria-label={`Rendimiento futuro de ${row.name}`} type="number" min="0" step="any" inputMode="decimal" placeholder={num(row.modelRate)} value={overrides?.[row.id] ?? ''} onChange={event => onOverride(row.id, event.target.value)} className="w-24 rounded-lg border border-slate-300 px-2 py-1"/></td>
      </tr>)}</tbody></table></div>
    {!pending.length && <p className="text-xs text-slate-500">No quedan partidas pendientes.</p>}
    <p className="text-[11px] text-slate-500">"Proyectado" promedia toda la producción de la partida dando más peso a lo reciente, y la mezcla con el plan según cuánta evidencia hay. Los días sin reporte entre dos reportes cuentan como jornadas de baja producción, salvo que los marques como "día sin trabajo". Este escenario es temporal y no cambia avances, plan ni costos registrados.</p>
  </section>;
}
