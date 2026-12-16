import React, { useState } from 'react';
import { AlertTriangle, CalendarX2, Trash2 } from 'lucide-react';
import { supabase } from '../supabaseClient';

const IDLE_REASONS = ['Lluvia / clima','Paralización','Falta de material','Falta de personal','Falta de equipo','Feriado local','Otro'];
const fmt = date => date ? String(date).slice(0,10).split('-').reverse().join('/') : '—';
const addDay = (date,n) => new Date(Date.parse(`${date}T12:00:00Z`)+n*86400000).toISOString().slice(0,10);

// Calidad de datos de la proyección: partidas en curso sin reporte reciente y
// registro de días sin trabajo, que no deben contar como producción cero.
export default function IdleDaysPanel({ obra, user, cutoff, stale = [], parts = [], idleDays = [], onChanged }) {
  const empty = { desde: cutoff, hasta: cutoff, partida_id: '', motivo: IDLE_REASONS[0], detalle: '' };
  const [form, setForm] = useState(empty);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const company = obra?.empresa || user?.empresa;
  const partName = id => parts.find(p => String(p.id) === String(id))?.partida || 'Partida eliminada';
  const save = async event => {
    event.preventDefault();
    if (!obra?.id) return setMessage('La obra debe estar guardada.');
    if (!form.desde || !form.hasta || form.hasta < form.desde) return setMessage('Revisa el rango de fechas.');
    const dates = []; for (let d = form.desde; d <= form.hasta && dates.length <= 31; d = addDay(d,1)) dates.push(d);
    if (dates.length > 31) return setMessage('Registra como máximo 31 días por vez.');
    if (form.motivo === 'Otro' && !form.detalle.trim()) return setMessage('Describe el motivo en el detalle.');
    setBusy(true); setMessage('');
    const { data: auth } = await supabase.auth.getUser();
    const scope = form.partida_id ? String(form.partida_id) : '';
    const existing = new Set(idleDays.filter(d => String(d.partida_id ?? '') === scope).map(d => String(d.fecha).slice(0,10)));
    const rows = dates.filter(fecha => !existing.has(fecha)).map(fecha => ({ empresa: company, obra_id: obra.id, partida_id: form.partida_id ? Number(form.partida_id) : null, fecha, motivo: form.motivo, detalle: form.detalle.trim() || null, creado_por: auth?.user?.id }));
    if (!rows.length) { setBusy(false); return setMessage('Esos días ya estaban registrados.'); }
    const { error } = await supabase.from('obra_dias_sin_trabajo').insert(rows);
    setBusy(false);
    if (error) return setMessage(error.code === '23505' ? 'Alguno de esos días ya estaba registrado.' : `No fue posible registrar: ${error.message}`);
    setMessage(`${rows.length} día(s) sin trabajo registrados. La proyección se recalculó.`); setForm(empty); setOpen(false);
    onChanged?.();
  };
  const remove = async item => {
    if (!confirm(`¿Eliminar el día sin trabajo del ${fmt(item.fecha)}?`)) return;
    const { error } = await supabase.from('obra_dias_sin_trabajo').delete().eq('id', item.id).eq('empresa', company).eq('obra_id', obra.id);
    setMessage(error ? `No fue posible eliminar: ${error.message}` : 'Día eliminado.');
    if (!error) onChanged?.();
  };
  const recent = idleDays.filter(d => String(d.fecha) <= cutoff).slice(0, 8);
  return <section className="space-y-3 rounded-2xl border border-amber-200 bg-white p-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex items-start gap-3"><CalendarX2 className="mt-0.5 h-5 w-5 text-amber-700"/><div><h4 className="text-xs font-black uppercase text-slate-900">Calidad de los datos</h4><p className="mt-1 text-[11px] text-slate-500">Los días de lluvia o paralización no deben contar como producción cero. Regístralos y la proyección los descuenta.</p></div></div>
      <button type="button" onClick={() => setOpen(v => !v)} className="rounded-xl bg-amber-700 px-3 py-2 text-xs font-black text-white">{open ? 'Cancelar' : 'Registrar día sin trabajo'}</button>
    </div>
    {stale.length > 0 ? <div className="rounded-xl bg-amber-50 p-3 text-xs text-amber-950"><p className="flex items-center gap-2 font-black"><AlertTriangle className="h-4 w-4"/>{stale.length} partida(s) en curso sin reporte hace más de 5 días hábiles</p><ul className="mt-2 space-y-1">{stale.slice(0, 6).map(row => <li key={row.id ?? row.name}><b>{row.name}</b>: último reporte {fmt(row.lastReport)} ({row.staleDays} días hábiles). Registra el avance pendiente o marca los días sin trabajo.</li>)}</ul></div>
      : <p className="rounded-xl bg-emerald-50 p-3 text-xs text-emerald-900">Todas las partidas en curso tienen reportes en los últimos 5 días hábiles.</p>}
    {open && <form onSubmit={save} className="grid gap-3 rounded-xl border border-amber-200 bg-amber-50/50 p-3 text-xs sm:grid-cols-2 lg:grid-cols-5">
      <label className="font-bold">Desde<input type="date" required value={form.desde} max={cutoff} onChange={e => setForm(f => ({ ...f, desde: e.target.value, hasta: f.hasta < e.target.value ? e.target.value : f.hasta }))} className="mt-1 w-full rounded border bg-white p-2"/></label>
      <label className="font-bold">Hasta<input type="date" required value={form.hasta} min={form.desde} onChange={e => setForm(f => ({ ...f, hasta: e.target.value }))} className="mt-1 w-full rounded border bg-white p-2"/></label>
      <label className="font-bold">Alcance<select value={form.partida_id} onChange={e => setForm(f => ({ ...f, partida_id: e.target.value }))} className="mt-1 w-full rounded border bg-white p-2"><option value="">Toda la obra</option>{parts.filter(p => p.id != null && !p.es_titulo && !['TITULO','GRUPO'].includes(p.unidad)).map(p => <option key={p.id} value={p.id}>{p.partida}</option>)}</select></label>
      <label className="font-bold">Motivo<select value={form.motivo} onChange={e => setForm(f => ({ ...f, motivo: e.target.value }))} className="mt-1 w-full rounded border bg-white p-2">{IDLE_REASONS.map(r => <option key={r}>{r}</option>)}</select></label>
      <label className="font-bold">Detalle<input value={form.detalle} maxLength={500} onChange={e => setForm(f => ({ ...f, detalle: e.target.value }))} placeholder="Opcional" className="mt-1 w-full rounded border bg-white p-2"/></label>
      <div className="sm:col-span-2 lg:col-span-5"><button disabled={busy} className="rounded-xl bg-amber-700 px-4 py-2 font-black text-white disabled:opacity-60">{busy ? 'Guardando…' : 'Guardar'}</button></div>
    </form>}
    {message && <p className="rounded-xl bg-blue-50 p-3 text-[11px] font-bold text-blue-900">{message}</p>}
    {recent.length > 0 && <div className="overflow-x-auto"><table className="w-full min-w-[520px] text-left text-xs"><thead className="border-b bg-slate-50 text-[9px] uppercase text-slate-500"><tr><th className="p-2">Fecha</th><th className="p-2">Alcance</th><th className="p-2">Motivo</th><th className="p-2"></th></tr></thead><tbody>{recent.map(item => <tr key={item.id} className="border-b last:border-0"><td className="p-2">{fmt(item.fecha)}</td><td className="p-2">{item.partida_id ? partName(item.partida_id) : 'Toda la obra'}</td><td className="p-2">{item.motivo}{item.detalle ? ` · ${item.detalle}` : ''}</td><td className="p-2 text-right"><button type="button" aria-label="Eliminar día sin trabajo" onClick={() => remove(item)} className="rounded p-1 text-slate-500 hover:bg-rose-50 hover:text-rose-700"><Trash2 className="h-4 w-4"/></button></td></tr>)}</tbody></table>{idleDays.length > recent.length && <p className="mt-1 text-[10px] text-slate-500">Se muestran los 8 más recientes hasta el corte; hay {idleDays.length} registrados.</p>}</div>}
  </section>;
}
