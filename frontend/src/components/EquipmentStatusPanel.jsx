import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';
import { EQUIPMENT_STATES, activeChargeSuspension, equipmentState, formatDateCl } from '../utils/assignedResources';

const todayCl = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Santiago' });

// Estado real del equipo con fecha, motivo e historial. El estado es informativo: el cobro a la obra
// solo se suspende cuando el usuario lo decide explícitamente al dejar el equipo fuera de servicio.
export default function EquipmentStatusPanel({ equipment, company, work = null, canEdit = false, onChanged }) {
  const [history, setHistory] = useState([]);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const state = equipmentState(equipment);
  const empresa = equipment.empresa || company;
  const load = useCallback(async () => {
    const { data, error } = await supabase.from('maquinaria_estados_historial')
      .select('id,equipo_id,estado,desde,motivo,obra_id,cobro_suspendido,cobro_reanudado_desde')
      .eq('empresa', empresa).eq('equipo_id', equipment.id).order('id', { ascending: false }).limit(20);
    setHistory(error ? [] : data || []);
  }, [empresa, equipment.id]);
  useEffect(() => { load(); }, [load]);

  const suspension = activeChargeSuspension(history, equipment.id);
  const last = history[0];
  const assigned = Boolean(work?.id);
  const asksSuspension = form?.estado === 'Fuera de Servicio' && assigned;
  const open = () => { setMessage(''); setForm({ estado: EQUIPMENT_STATES.find(value => value !== state.value), fecha: todayCl(), motivo: '', suspender: '' }); };

  async function save(event) {
    event.preventDefault();
    if (busy || !canEdit) return;
    if (asksSuspension && !form.suspender) { setMessage('Indica si quieres suspender el cobro a la obra o seguir cobrando.'); return; }
    setBusy(true); setMessage('');
    try {
      const { data, error } = await supabase.rpc('cambiar_estado_equipo', {
        p_empresa: empresa, p_equipo: Number(equipment.id), p_estado: form.estado, p_fecha: form.fecha,
        p_motivo: form.motivo, p_obra: work?.id ?? null, p_suspender: asksSuspension && form.suspender === 'si',
      });
      if (error) throw error;
      setForm(null);
      setMessage(data?.cobro_suspendido ? 'Estado actualizado. El cobro a la obra quedó suspendido desde esa fecha.'
        : data?.cobro_reanudado ? 'Estado actualizado. El cobro a la obra se reanudó desde esa fecha.' : 'Estado actualizado. Los costos no cambiaron.');
      await load();
      onChanged?.({ estado_equipo: form.estado });
    } catch (error) { setMessage(error.message || 'No se pudo cambiar el estado.'); }
    finally { setBusy(false); }
  }

  return <section aria-label="Estado del equipo" className="rounded-2xl border border-slate-200 bg-white p-4 text-xs">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <b className="text-slate-700">Estado:</b>
        <span className={`rounded-md border px-2 py-0.5 font-bold ${state.className}`}>{state.label}</span>
        {last && equipmentState({ estado_equipo: last.estado }).code === state.code && <span className="text-slate-500">desde {formatDateCl(last.desde)} · {last.motivo}</span>}
        {suspension && <span className="rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 font-bold text-amber-900">Cobro a obra suspendido desde {formatDateCl(suspension.desde)}</span>}
      </div>
      {canEdit && !form && <button type="button" onClick={open} className="rounded-xl border border-slate-300 bg-white px-3 py-2 font-semibold text-slate-700 hover:bg-slate-50">Cambiar estado</button>}
    </div>
    {form && <form onSubmit={save} className="mt-3 grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2">
      <label className="block font-bold text-slate-700">Nuevo estado
        <select value={form.estado} onChange={e => setForm({ ...form, estado: e.target.value, suspender: '' })} className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-normal">
          {EQUIPMENT_STATES.filter(value => value !== state.value).map(value => <option key={value} value={value}>{equipmentState({ estado_equipo: value }).label}</option>)}
        </select>
      </label>
      <label className="block font-bold text-slate-700">Desde
        <input required type="date" max={todayCl()} value={form.fecha} onChange={e => setForm({ ...form, fecha: e.target.value })} className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-normal" />
      </label>
      <label className="block font-bold text-slate-700 sm:col-span-2">Motivo{form.estado === 'Operativo' ? ' (opcional)' : ''}
        <input required={form.estado !== 'Operativo'} minLength={5} maxLength={1000} value={form.motivo} onChange={e => setForm({ ...form, motivo: e.target.value })} placeholder={form.estado === 'Operativo' ? 'Vuelve a operación' : 'Ej.: falla hidráulica, espera de repuesto'} className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-normal" />
      </label>
      {asksSuspension && <fieldset className="rounded-xl border border-amber-300 bg-amber-50 p-3 sm:col-span-2">
        <legend className="px-1 font-bold text-amber-950">¿Suspender el cobro a {work.nombre} desde esa fecha?</legend>
        <label className="mt-1 flex items-start gap-2"><input type="radio" name="suspender-cobro" checked={form.suspender === 'no'} onChange={() => setForm({ ...form, suspender: 'no' })} className="mt-0.5" /><span><b>No, seguir cobrando.</b> El estado queda solo como información y los costos no cambian.</span></label>
        <label className="mt-2 flex items-start gap-2"><input type="radio" name="suspender-cobro" checked={form.suspender === 'si'} onChange={() => setForm({ ...form, suspender: 'si' })} className="mt-0.5" /><span><b>Sí, suspender el cobro.</b> Se detiene el cargo automático a la obra hasta que el equipo vuelva a Operativo. Un reporte de uso conserva su cargo.</span></label>
      </fieldset>}
      {form.estado === 'Fuera de Servicio' && !assigned && <p className="text-slate-500 sm:col-span-2">Los costos no cambian. Para suspender el cobro a una obra, cambia el estado desde la maquinaria de esa obra.</p>}
      {form.estado !== 'Fuera de Servicio' && suspension && <p className="rounded-xl border border-blue-100 bg-blue-50 p-3 text-blue-950 sm:col-span-2">El cobro a la obra se reanudará desde esta fecha. Los días laborales fuera de servicio quedan sin cargo.</p>}
      {form.estado === 'En Mantención' && !suspension && <p className="text-slate-500 sm:col-span-2">Este cambio es solo informativo: los costos no cambian.</p>}
      <div className="flex justify-end gap-2 sm:col-span-2">
        <button type="button" disabled={busy} onClick={() => { setForm(null); setMessage(''); }} className="rounded-xl bg-slate-100 px-4 py-2 font-bold">Cancelar</button>
        <button type="submit" disabled={busy} className="rounded-xl bg-blue-900 px-4 py-2 font-bold text-white disabled:opacity-50">{busy ? 'Guardando…' : 'Guardar estado'}</button>
      </div>
    </form>}
    {message && <p role="status" className="mt-2 rounded-lg bg-blue-50 p-2 text-blue-950">{message}</p>}
    {history.length > 0 && <details className="mt-2"><summary className="cursor-pointer font-semibold text-slate-600">Historial de estados ({history.length})</summary>
      <ul className="mt-2 space-y-1">{history.map(row => <li key={row.id} className="flex flex-wrap gap-x-2 border-t border-slate-100 pt-1 text-slate-600"><b>{formatDateCl(row.desde)}</b><span>{equipmentState({ estado_equipo: row.estado }).label}</span><span>· {row.motivo}</span>{row.cobro_suspendido && <span className="font-semibold text-amber-800">· Cobro suspendido{row.cobro_reanudado_desde ? ` hasta ${formatDateCl(row.cobro_reanudado_desde)}` : ''}</span>}</li>)}</ul>
    </details>}
  </section>;
}
