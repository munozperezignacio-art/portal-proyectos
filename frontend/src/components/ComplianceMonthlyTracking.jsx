import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { complianceDay } from '../utils/myCompliance';
import { monthlyTracking } from '../utils/complianceTracking';
import { loadAssigneeWorks } from '../utils/myComplianceData';

const shortDay = value => String(value).slice(8, 10) + '-' + String(value).slice(5, 7);
const tone = pct => pct == null ? 'text-slate-500' : pct >= 90 ? 'text-emerald-700' : pct >= 70 ? 'text-amber-700' : 'text-rose-700';
const bar = pct => pct == null ? 'bg-slate-300' : pct >= 90 ? 'bg-emerald-500' : pct >= 70 ? 'bg-amber-500' : 'bg-rose-500';
const field = 'border border-slate-250 rounded-xl px-3 py-2 bg-white text-xs font-semibold text-slate-700 focus:outline-none focus:border-primary';

function Percent({ value }) {
  return (
    <span className="flex items-center gap-2">
      <span className="h-2 w-20 overflow-hidden rounded-full bg-slate-200" aria-hidden="true"><span className={`block h-full ${bar(value)}`} style={{ width: `${value ?? 0}%` }} /></span>
      <span className={`w-10 text-right text-xs font-black tabular-nums ${tone(value)}`}>{value == null ? '—' : `${value}%`}</span>
    </span>
  );
}

const Tile = ({ label, value, hint, className = 'text-slate-800' }) => (
  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
    <span className="block text-[10px] font-black uppercase tracking-wider text-slate-500">{label}</span>
    <span className={`mt-1 block text-2xl font-black tabular-nums ${className}`}>{value}</span>
    <span className="mt-0.5 block text-xs text-slate-500">{hint}</span>
  </div>
);

/** Prevención, pestaña "Seguimiento mensual": cumplimiento del mes por persona y por obra, con los atrasos. */
export default function ComplianceMonthlyTracking({ company, assignments, logs, responses }) {
  const [month, setMonth] = useState(() => complianceDay().slice(0, 7));
  const [work, setWork] = useState('');
  const [open, setOpen] = useState(null);
  const [works, setWorks] = useState(() => new Map());
  const userIds = useMemo(() => [...new Set((assignments || []).map(item => Number(item.usuario_id)).filter(Boolean))].sort((a, b) => a - b), [assignments]);
  const idsKey = userIds.join(',');

  useEffect(() => {
    let live = true;
    if (!company || !idsKey) return undefined;
    loadAssigneeWorks(supabase, company, idsKey.split(',').map(Number)).then(result => { if (live && result) setWorks(result); });
    return () => { live = false; };
  }, [company, idsKey]);

  const all = useMemo(() => monthlyTracking({ assignments, logs, responses, works, month }), [assignments, logs, responses, works, month]);
  const view = useMemo(() => work ? monthlyTracking({ assignments, logs, responses, works, month, work }) : all, [all, assignments, logs, responses, works, month, work]);
  const th = 'p-3 text-[10px] font-bold uppercase tracking-wider text-slate-600';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
        <label className="space-y-1"><span className="block text-[10px] font-black uppercase text-slate-500">Mes</span>
          <input type="month" value={month} max={complianceDay().slice(0, 7)} onChange={event => { if (event.target.value) { setMonth(event.target.value); setOpen(null); } }} className={field} /></label>
        <label className="space-y-1"><span className="block text-[10px] font-black uppercase text-slate-500">Obra</span>
          <select value={work} onChange={event => { setWork(event.target.value); setOpen(null); }} className={field}>
            <option value="">Todas</option>
            {all.works.map(entry => <option key={entry.name} value={entry.name}>{entry.name}</option>)}
          </select></label>
        <p className="min-w-0 flex-1 text-xs text-slate-500">El porcentaje compara lo cumplido contra lo que ya venció. Lo que sigue en plazo, las pausas, los fines de semana, los feriados, los días antes de asignarlo y los días sin obra en ejecución no lo bajan.</p>
      </div>

      {view.rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed bg-white p-12 text-center text-xs italic text-slate-400">No hay formularios exigidos en este mes para el filtro elegido.</div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Tile label="Cumplimiento del mes" value={view.totals.pct == null ? '—' : `${view.totals.pct}%`} hint="De lo ya vencido" className={tone(view.totals.pct)} />
            <Tile label="Cumplidos" value={view.totals.done} hint={`de ${view.totals.required} exigidos en el mes`} />
            <Tile label="Atrasados" value={view.totals.late} hint="Vencidos sin registro" className={view.totals.late ? 'text-rose-700' : 'text-slate-800'} />
            <Tile label="Personas con atraso" value={view.totals.peopleLate} hint={`de ${view.rows.length} con formularios`} className={view.totals.peopleLate ? 'text-rose-700' : 'text-slate-800'} />
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
            <table className="w-full min-w-[640px] border-collapse text-left text-xs">
              <caption className="border-b border-slate-200 bg-slate-50 p-3 text-left text-[10px] font-black uppercase tracking-wider text-slate-500">Por persona, primero quien más debe</caption>
              <thead><tr className="border-b border-slate-200"><th className={th}>Persona</th><th className={th}>Obra</th><th className={`${th} text-right`}>Cumplidos</th><th className={`${th} text-right`}>Atrasados</th><th className={`${th} text-right`}>En plazo</th><th className={th}>Cumplimiento</th></tr></thead>
              <tbody className="divide-y divide-slate-150 font-semibold text-slate-700">
                {view.rows.map(person => (
                  <React.Fragment key={person.key}>
                    <tr className="hover:bg-slate-50">
                      <td className="p-3"><button type="button" aria-expanded={open === person.key} onClick={() => setOpen(open === person.key ? null : person.key)} className="flex min-h-9 items-center gap-1.5 text-left font-bold uppercase text-slate-800 hover:text-primary">
                        {open === person.key ? <ChevronDown className="h-4 w-4 shrink-0" /> : <ChevronRight className="h-4 w-4 shrink-0" />}{person.name}</button></td>
                      <td className="p-3 text-slate-500">{person.works.join(', ')}</td>
                      <td className="p-3 text-right tabular-nums">{person.done}</td>
                      <td className={`p-3 text-right tabular-nums ${person.late ? 'font-black text-rose-700' : ''}`}>{person.late}</td>
                      <td className="p-3 text-right tabular-nums text-slate-500">{person.pending}</td>
                      <td className="p-3"><Percent value={person.pct} /></td>
                    </tr>
                    {open === person.key && person.items.map(item => (
                      <tr key={item.id} className="bg-slate-50/70">
                        <td className="py-2 pl-10 pr-3" colSpan={2}><span className="block text-slate-800">{item.title}</span>
                          <span className="block text-[11px] font-normal text-slate-500">{item.frequency}{item.lateDays.length ? ` · Sin registro: ${item.lateDays.slice(0, 8).map(shortDay).join(', ')}${item.lateDays.length > 8 ? ` y ${item.lateDays.length - 8} más` : ''}` : ''}</span></td>
                        <td className="p-2 pr-3 text-right tabular-nums">{item.done}</td>
                        <td className={`p-2 pr-3 text-right tabular-nums ${item.late ? 'text-rose-700' : ''}`}>{item.late}</td>
                        <td className="p-2 pr-3 text-right tabular-nums text-slate-500">{item.pending}</td>
                        <td className="p-2 pr-3"><Percent value={item.pct} /></td>
                      </tr>
                    ))}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>

          {!work && all.works.length > 1 && (
            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
              <table className="w-full min-w-[520px] border-collapse text-left text-xs">
                <caption className="border-b border-slate-200 bg-slate-50 p-3 text-left text-[10px] font-black uppercase tracking-wider text-slate-500">Por obra</caption>
                <thead><tr className="border-b border-slate-200"><th className={th}>Obra</th><th className={`${th} text-right`}>Personas</th><th className={`${th} text-right`}>Cumplidos</th><th className={`${th} text-right`}>Atrasados</th><th className={th}>Cumplimiento</th></tr></thead>
                <tbody className="divide-y divide-slate-150 font-semibold text-slate-700">
                  {all.works.map(entry => (
                    <tr key={entry.name} className="hover:bg-slate-50">
                      <td className="p-3 font-bold text-slate-800">{entry.name}</td>
                      <td className="p-3 text-right tabular-nums">{entry.people}</td>
                      <td className="p-3 text-right tabular-nums">{entry.done}</td>
                      <td className={`p-3 text-right tabular-nums ${entry.late ? 'font-black text-rose-700' : ''}`}>{entry.late}</td>
                      <td className="p-3"><Percent value={entry.pct} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
