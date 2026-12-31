import { useRef, useState } from 'react';
import { Pencil } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { canCorrectMachineryReport, correctMachineryReport, neighbourReadings, validateCorrection } from '../utils/machineryReportCorrection';

const show = value => Number(value).toLocaleString('es-CL', { maximumFractionDigits: 3 });
const day = value => String(value || '').split('-').reverse().join('/');

export default function MachineryReportCorrect({ user, report, reports = [], permissions, permissionsLoading = false, onCorrected }) {
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const [form, setForm] = useState({ horometro_inicial: '', horometro_final: '', horas_trabajadas: '', motivo: '' });
  const pending = useRef(false);
  const [adjustments, setAdjustments] = useState(null);
  if (permissionsLoading || !canCorrectMachineryReport(user, report, permissions)) return null;
  const unit = report.reporte_datos?.unidad === 'km' ? 'km' : 'h';
  const { previous, next } = neighbourReadings(report, reports);
  const start = () => { setForm({ horometro_inicial: String(report.horometro_inicial ?? ''), horometro_final: String(report.horometro_final ?? ''), horas_trabajadas: String(report.horas_trabajadas ?? ''), motivo: '' }); setError(''); setAdjustments(null); setOpen(true); };
  const set = (key, value) => { setAdjustments(null); setForm(current => ({ ...current, [key]: value })); };
  const preview = validateCorrection(report, { ...form, motivo: form.motivo || '-----' });
  const save = async event => {
    event.preventDefault();
    if (pending.current) return;
    pending.current = true; setBusy(true); setError('');
    try {
      const result = await correctMachineryReport(supabase, user, report, form, permissions, Boolean(adjustments));
      if (result.requiere_confirmacion) { setAdjustments(result.ajustes || []); return; }
      setOpen(false);
      onCorrected?.(result);
    } catch (failure) { setError(failure.message || 'No se guardó la corrección.'); } finally { pending.current = false; setBusy(false); }
  };
  const field = (key, label) => <label className="block text-xs font-semibold text-slate-700">{label}<input required disabled={busy} inputMode="decimal" value={form[key]} onChange={event => set(key, event.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-3 text-sm font-normal" /></label>;
  return <div>
    <button type="button" onClick={start} disabled={busy} aria-label={`Corregir lecturas del reporte ${report.id}`} className="inline-flex w-full items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"><Pencil className="h-4 w-4" aria-hidden="true" />Corregir</button>
    {open && <div className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-950/50 p-4">
      <form role="dialog" aria-modal="true" aria-labelledby={`correct-${report.id}`} onSubmit={save} onKeyDown={event => { if (event.key === 'Escape' && !busy) setOpen(false); }} className="max-h-full w-full max-w-lg space-y-4 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 text-left shadow-xl">
        <div><h2 id={`correct-${report.id}`} className="text-lg font-black text-slate-900">Corregir lecturas del reporte #{report.id}</h2><p className="mt-1 text-xs text-slate-500">{report.equipo_patente} · {day(report.fecha)} · hoy registra {show(report.horometro_inicial)} a {show(report.horometro_final)} {unit}</p></div>
        <div className="space-y-1 rounded-xl bg-slate-50 p-3 text-xs text-slate-700">
          <p>{previous ? <>Reporte anterior ({day(previous.fecha)}) terminó en <strong>{show(previous.horometro_final)} {unit}</strong>.</> : 'No hay un reporte anterior en este historial.'}</p>
          <p>{next ? <>Reporte siguiente ({day(next.fecha)}) empieza en <strong>{show(next.horometro_inicial)} {unit}</strong>.</> : 'No hay un reporte posterior en este historial.'}</p>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{field('horometro_inicial', `Lectura inicial (${unit})`)}{field('horometro_final', `Lectura final (${unit})`)}</div>
        {unit === 'km' ? field('horas_trabajadas', 'Horas trabajadas (h)') : <p className="text-xs text-slate-600">Horas del día: <strong>{preview.error ? '—' : `${show(preview.hours)} h`}</strong></p>}
        <label className="block text-xs font-semibold text-slate-700">Motivo de la corrección<textarea required minLength={5} maxLength={500} rows={3} disabled={busy} value={form.motivo} onChange={event => set('motivo', event.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 p-3 text-sm font-normal" /></label>
        <p className="text-[11px] text-slate-500">La corrección queda registrada con tu nombre, la fecha y los valores anteriores.</p>
        {adjustments && <div role="alert" className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
          <p className="font-bold">Para mantener la continuidad también se ajustará {adjustments.length === 1 ? 'este reporte' : 'estos reportes'}:</p>
          {adjustments.map(item => <p key={item.id}>Reporte {item.posicion} #{item.id} ({day(item.fecha)}): de {show(item.antes.horometro_inicial)} a {show(item.antes.horometro_final)} ({show(item.antes.horas_trabajadas ?? 0)} h) pasa a <strong>{show(item.despues.horometro_inicial)} a {show(item.despues.horometro_final)} ({show(item.despues.horas_trabajadas ?? 0)} h)</strong>.</p>)}
          <p>Aún no se guardó nada. Confirma para corregir todo junto, o cambia las lecturas.</p>
        </div>}
        {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-xs text-rose-800">{error}</p>}
        <div className="flex flex-wrap justify-end gap-3"><button type="button" disabled={busy} onClick={() => setOpen(false)} className="rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-bold text-slate-700">Cancelar</button><button disabled={busy} className="rounded-xl bg-blue-900 px-4 py-3 text-sm font-bold text-white disabled:opacity-50">{busy ? 'Guardando…' : adjustments ? `Confirmar y ajustar ${adjustments.length === 1 ? 'el reporte vecino' : 'los reportes vecinos'}` : 'Guardar corrección'}</button></div>
      </form>
    </div>}
  </div>;
}
