import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, ClipboardList, Plus, Trash2, XCircle } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { plannerPerformance, weekStart } from '../utils/workStatistics';
import { matchesWorkReport } from '../utils/workReportCalculations';

const CAUSES = ['Material','Mano de obra','Maquinaria','Subcontrato','Clima','Diseño / información','Prerrequisito no terminado','Planificación','Permisos','Otro'];
const fmt = date => date ? String(date).slice(0,10).split('-').reverse().join('/') : '—';
const addDays = (date, n) => new Date(Date.parse(`${date}T12:00:00Z`) + n * 86400000).toISOString().slice(0,10);
const day = r => String(r.fecha || r.fecha_avance || r.created_at || '').slice(0,10);
const input = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700';

// Plan semanal del Last Planner: compromisos por semana, PPC y causas de no cumplimiento.
export default function WeeklyCommitments({ obra, user, partidas = [], reports = [], cutoff }) {
  const company = obra?.empresa || user?.empresa || '';
  const [week, setWeek] = useState(() => weekStart(cutoff));
  const [items, setItems] = useState([]);
  const [message, setMessage] = useState('');
  const [schemaReady, setSchemaReady] = useState(true);
  const [busy, setBusy] = useState(false);
  const executable = useMemo(() => partidas.filter(p => !p.es_titulo && !['TITULO','GRUPO'].includes(p.unidad)), [partidas]);
  const [form, setForm] = useState({ partida_id: '', descripcion: '', cantidad_comprometida: '', responsable: '' });
  const load = useCallback(async () => {
    if (!obra?.id || !company) return;
    const { data, error } = await supabase.from('last_planner_compromisos').select('*').eq('empresa', company).eq('obra_id', obra.id).gte('semana', addDays(weekStart(cutoff), -7 * 12)).order('semana').order('id');
    if (error) { setSchemaReady(!['42P01','PGRST205'].includes(error.code)); setMessage(`No fue posible cargar los compromisos: ${error.message}`); return; }
    setSchemaReady(true); setItems(data || []);
  }, [obra?.id, company, cutoff]);
  useEffect(() => { load(); }, [load]);
  const performance = useMemo(() => plannerPerformance(items), [items]);
  const weekItems = items.filter(item => item.semana === week);
  const reportedInWeek = item => { const p = executable.find(part => String(part.id) === String(item.partida_id)) || { partida: item.partida }; return reports.filter(r => day(r) >= week && day(r) <= addDays(week, 6) && matchesWorkReport(r, p)).reduce((s, r) => s + (Number(r.cantidad) || 0), 0); };
  const add = async event => {
    event.preventDefault();
    const part = executable.find(p => String(p.id) === String(form.partida_id));
    if (!part) return setMessage('Elige la partida del compromiso.');
    setBusy(true);
    const { data: auth } = await supabase.auth.getUser();
    const { error } = await supabase.from('last_planner_compromisos').insert({ empresa: company, obra_id: obra.id, semana: week, partida_id: part.id ?? null, partida: part.partida, unidad: part.unidad || null, descripcion: form.descripcion.trim() || null, cantidad_comprometida: form.cantidad_comprometida === '' ? null : Number(form.cantidad_comprometida), responsable: form.responsable.trim() || null, creado_por: auth?.user?.id });
    setBusy(false);
    if (error) return setMessage(`No fue posible guardar: ${error.message}`);
    setForm({ partida_id: '', descripcion: '', cantidad_comprometida: '', responsable: '' }); setMessage(''); load();
  };
  const update = async (item, changes) => {
    const { error } = await supabase.from('last_planner_compromisos').update({ ...changes, updated_at: new Date().toISOString() }).eq('id', item.id).eq('empresa', company).eq('obra_id', obra.id);
    if (error) return setMessage(`No fue posible actualizar: ${error.message}`);
    setItems(current => current.map(row => row.id === item.id ? { ...row, ...changes } : row));
  };
  const remove = async item => { if (!confirm(`¿Eliminar el compromiso de ${item.partida}?`)) return; const { error } = await supabase.from('last_planner_compromisos').delete().eq('id', item.id).eq('empresa', company).eq('obra_id', obra.id); if (error) setMessage(`No fue posible eliminar: ${error.message}`); else load(); };
  const maxCause = Math.max(1, ...performance.causes.map(c => c.count));
  const recentRows = performance.rows.slice(-8);
  if (!schemaReady) return <section className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950"><b>Plan semanal y PPC:</b> falta aplicar la migración de compromisos en Supabase.</section>;
  return <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex items-start gap-3"><ClipboardList className="mt-0.5 h-5 w-5 text-indigo-800"/><div><h4 className="text-xs font-black uppercase text-slate-900">Plan semanal y PPC</h4><p className="mt-1 text-[11px] text-slate-500">Compromete lo que se hará cada semana y, al cierre, marca si se cumplió. PPC = compromisos cumplidos ÷ evaluados. Las causas muestran qué se repite.</p></div></div>
      <div className="text-right"><p className="text-[10px] font-black uppercase text-slate-500">PPC promedio (12 semanas)</p><p className={`text-2xl font-black ${performance.averagePpc == null ? 'text-slate-400' : performance.averagePpc >= 80 ? 'text-emerald-700' : performance.averagePpc >= 60 ? 'text-amber-700' : 'text-rose-700'}`}>{performance.averagePpc == null ? '—' : `${performance.averagePpc.toFixed(0)}%`}</p></div>
    </div>
    <div className="grid gap-4 lg:grid-cols-2">
      <div><p className="text-[10px] font-black uppercase text-slate-500">PPC por semana</p>{recentRows.some(r => r.ppc != null) ? <div className="mt-2 flex h-32 items-end gap-2 border-b border-slate-200">{recentRows.map(r => <div key={r.week} className="flex h-full flex-1 flex-col justify-end" title={`Semana del ${fmt(r.week)}: ${r.ppc == null ? 'sin evaluar' : `${r.ppc.toFixed(0)}% (${r.done} de ${r.total})`}`}><span className="text-center text-[10px] font-bold text-slate-600">{r.ppc == null ? '' : `${r.ppc.toFixed(0)}%`}</span><div className={`rounded-t ${r.ppc == null ? 'bg-slate-200' : r.ppc >= 80 ? 'bg-emerald-600' : r.ppc >= 60 ? 'bg-amber-500' : 'bg-rose-600'}`} style={{ height: `${Math.max(4, r.ppc ?? 4)}%` }}/><span className="mt-1 text-center text-[9px] text-slate-500">{fmt(r.week).slice(0,5)}</span></div>)}</div> : <p className="mt-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">Aún no hay semanas evaluadas.</p>}</div>
      <div><p className="text-[10px] font-black uppercase text-slate-500">Causas de no cumplimiento</p>{performance.causes.length ? <div className="mt-2 space-y-1.5">{performance.causes.slice(0, 6).map(c => <div key={c.cause} className="text-xs"><div className="flex justify-between"><span className="font-bold">{c.cause}</span><span>{c.count}</span></div><div className="h-2 rounded bg-slate-100"><div className="h-2 rounded bg-rose-500" style={{ width: `${c.count / maxCause * 100}%` }}/></div></div>)}</div> : <p className="mt-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">Sin incumplimientos registrados.</p>}</div>
    </div>
    <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4 text-xs"><span className="font-bold">Semana</span><button type="button" onClick={() => setWeek(addDays(week, -7))} className="rounded-lg border px-2 py-1">←</button><b>{fmt(week)} al {fmt(addDays(week, 6))}</b><button type="button" onClick={() => setWeek(addDays(week, 7))} className="rounded-lg border px-2 py-1">→</button>{week !== weekStart(cutoff) && <button type="button" onClick={() => setWeek(weekStart(cutoff))} className="text-indigo-800 underline">Semana del corte</button>}</div>
    <form onSubmit={add} className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
      <select aria-label="Partida del compromiso" value={form.partida_id} onChange={e => setForm(f => ({ ...f, partida_id: e.target.value }))} className={input}><option value="">Partida…</option>{executable.map(p => <option key={p.id ?? p.partida} value={p.id}>{p.partida}</option>)}</select>
      <input aria-label="Qué se compromete" placeholder="Qué se hará (opcional)" value={form.descripcion} maxLength={500} onChange={e => setForm(f => ({ ...f, descripcion: e.target.value }))} className={input}/>
      <input aria-label="Cantidad comprometida" type="number" min="0" step="any" placeholder="Cantidad" value={form.cantidad_comprometida} onChange={e => setForm(f => ({ ...f, cantidad_comprometida: e.target.value }))} className={input}/>
      <input aria-label="Responsable" placeholder="Responsable" value={form.responsable} maxLength={200} onChange={e => setForm(f => ({ ...f, responsable: e.target.value }))} className={input}/>
      <button disabled={busy} className="flex items-center justify-center gap-1 rounded-xl bg-indigo-900 px-3 py-2 text-xs font-black text-white disabled:opacity-60"><Plus className="h-4 w-4"/>Comprometer</button>
    </form>
    {message && <p className="rounded-xl bg-blue-50 p-3 text-[11px] font-bold text-blue-900">{message}</p>}
    {weekItems.length ? <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-xs"><thead className="border-b bg-slate-50 text-[10px] uppercase text-slate-500"><tr><th className="p-2">Partida</th><th className="p-2 text-right">Comprometido</th><th className="p-2 text-right">Avance reportado en la semana</th><th className="p-2">Responsable</th><th className="p-2">Resultado</th><th className="p-2"></th></tr></thead><tbody>{weekItems.map(item => { const reported = reportedInWeek(item); return <tr key={item.id} className="border-b align-top last:border-0">
      <td className="p-2"><b>{item.partida}</b>{item.descripcion && <p className="text-[11px] text-slate-500">{item.descripcion}</p>}</td>
      <td className="p-2 text-right">{item.cantidad_comprometida == null ? '—' : `${Number(item.cantidad_comprometida).toLocaleString('es-CL')} ${item.unidad || ''}`}</td>
      <td className={`p-2 text-right ${item.cantidad_comprometida != null && reported >= Number(item.cantidad_comprometida) ? 'font-bold text-emerald-700' : ''}`}>{reported.toLocaleString('es-CL', { maximumFractionDigits: 2 })} {item.unidad || ''}</td>
      <td className="p-2">{item.responsable || '—'}</td>
      <td className="p-2"><div className="flex flex-wrap gap-1"><button type="button" onClick={() => update(item, { estado: 'Cumplido', causa_no_cumplimiento: null, detalle_causa: null })} className={`flex items-center gap-1 rounded-lg px-2 py-1 font-bold ${item.estado === 'Cumplido' ? 'bg-emerald-600 text-white' : 'border text-emerald-800'}`}><CheckCircle2 className="h-3.5 w-3.5"/>Cumplido</button>
        {item.estado === 'No cumplido' ? <select aria-label="Causa de no cumplimiento" value={item.causa_no_cumplimiento || ''} onChange={e => update(item, { estado: 'No cumplido', causa_no_cumplimiento: e.target.value })} className="rounded-lg border border-rose-300 bg-rose-50 px-2 py-1 font-bold text-rose-900">{CAUSES.map(c => <option key={c}>{c}</option>)}</select>
          : <button type="button" onClick={() => update(item, { estado: 'No cumplido', causa_no_cumplimiento: CAUSES[0] })} className="flex items-center gap-1 rounded-lg border px-2 py-1 font-bold text-rose-800"><XCircle className="h-3.5 w-3.5"/>No cumplido</button>}</div></td>
      <td className="p-2 text-right"><button type="button" aria-label="Eliminar compromiso" onClick={() => remove(item)} className="rounded p-1 text-slate-500 hover:bg-rose-50 hover:text-rose-700"><Trash2 className="h-4 w-4"/></button></td>
    </tr>; })}</tbody></table></div> : <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600">No hay compromisos para esta semana. Agrega lo que la obra se compromete a ejecutar.</p>}
  </section>;
}
