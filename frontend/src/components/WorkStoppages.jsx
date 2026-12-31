import React, { useMemo, useState } from 'react';
import { CalendarClock, CheckCircle2, PauseCircle, Pencil, Send, Trash2, Undo2, XCircle } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { stoppageActorName as actorName, stoppageErrorText as explain } from '../utils/workStoppagesStore';
import {
  STOPPAGE_REASONS, STOPPAGE_RESPONSIBLES, STOPPAGE_SCOPES,
  formatStoppageAmounts, formatStoppageDate, formatStoppageMoney, formatStoppageNumber, isWeekday,
  stoppageAmount, stoppageDuration, stoppageDurationLabel, stoppageScopeLabel, stoppageTermLabel, stoppageWhen,
  summarizeStoppages, termHistory, obraWorkWindow, workWindowBounds, workWindowLabel,
} from '../utils/workStoppages';

const STATE_STYLE = { Registrada: 'bg-slate-100 text-slate-700', Presentada: 'bg-indigo-100 text-indigo-900', Aprobada: 'bg-emerald-100 text-emerald-900', Rechazada: 'bg-rose-100 text-rose-900' };
const STATE_LABEL = { Registrada: 'Registrada', Presentada: 'Presentada al mandante', Aprobada: 'Aprobada', Rechazada: 'Rechazada' };
const isExecutable = part => part?.id != null && !part.es_titulo && !['TITULO', 'GRUPO'].includes(part.unidad);
// La ventana de registro usa letra más grande que el resto de la Bitácora: se llena en terreno y en pantallas chicas.
const mField = 'mt-1 w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm text-slate-900';
const mLabel = 'block text-xs font-bold uppercase text-slate-600';

/** Tarifa por hora de paralización de la obra: valor por defecto de cada registro nuevo. */
export function WorkStoppageRate({ obra, canEdit, onSaved }) {
  const [open, setOpen] = useState(false);
  const [rate, setRate] = useState('');
  const [currency, setCurrency] = useState('CLP');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const current = Number(obra?.tarifa_paralizacion_hora) > 0 ? `${formatStoppageMoney(obra.tarifa_paralizacion_hora, obra.tarifa_paralizacion_moneda)} / hora` : 'sin definir';
  const start = () => { setRate(obra?.tarifa_paralizacion_hora ?? ''); setCurrency(obra?.tarifa_paralizacion_moneda || 'CLP'); setMessage(''); setOpen(true); };
  const save = async event => {
    event.preventDefault();
    const value = rate === '' ? null : Number(rate);
    if (value !== null && !(value >= 0)) return setMessage('Indica un monto válido.');
    setBusy(true);
    const { error } = await supabase.from('obras').update({ tarifa_paralizacion_hora: value, tarifa_paralizacion_moneda: currency }).eq('id', obra.id);
    setBusy(false);
    if (error) return setMessage(`No fue posible guardar: ${explain(error)}`);
    onSaved?.({ tarifa_paralizacion_hora: value, tarifa_paralizacion_moneda: currency }); setOpen(false);
  };
  if (!open) return <button type="button" onClick={canEdit ? start : undefined} disabled={!canEdit} title={canEdit ? 'Cambiar el monto por hora que se propone en cada paralización' : 'Solo quien administra la obra puede cambiar la tarifa'} className="rounded-xl border border-indigo-200 bg-white px-3.5 py-2 text-xs font-bold text-indigo-900 enabled:cursor-pointer enabled:hover:bg-indigo-50 disabled:opacity-70">Tarifa de paralización: {current}</button>;
  return <form onSubmit={save} className="flex flex-wrap items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 p-2 text-xs">
    <span className="font-bold text-indigo-950">Monto por hora</span>
    <input type="number" min="0" step="0.01" value={rate} onChange={e => setRate(e.target.value)} aria-label="Monto por hora de paralización" className="w-32 rounded-lg border border-slate-300 bg-white p-1.5"/>
    <select value={currency} onChange={e => setCurrency(e.target.value)} aria-label="Moneda de la tarifa" className="rounded-lg border border-slate-300 bg-white p-1.5"><option>CLP</option><option>UF</option></select>
    <button disabled={busy} className="rounded-lg bg-primary px-3 py-1.5 font-bold text-white disabled:opacity-60">{busy ? 'Guardando…' : 'Guardar'}</button>
    <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-bold text-slate-700">Cancelar</button>
    {message && <span className="w-full font-bold text-rose-700">{message}</span>}
  </form>;
}

/** Formulario para registrar o corregir una paralización. */
export function WorkStoppageModal({ obra, user, row, parts = [], crews = [], equipment = [], isWorkday = isWeekday, today, onClose, onSaved }) {
  const editing = Boolean(row?.id);
  const windowFor = useMemo(() => obraWorkWindow(obra, isWorkday), [obra, isWorkday]);
  const [form, setForm] = useState(() => {
    const day = String(row?.fecha || today || '').slice(0, 10), last = String(row?.fecha_hasta || day).slice(0, 10);
    // Sin horas guardadas (registros antiguos por días completos) se propone la jornada completa.
    const hours = { hora_desde: String(row?.hora_desde || workWindowBounds(windowFor(day)).start).slice(0, 5), hora_hasta: String(row?.hora_hasta || workWindowBounds(windowFor(last)).end).slice(0, 5) };
    return row?.id ? {
      fecha: day, fecha_hasta: last, ...hours,
      alcance: row.alcance || 'obra', partida_id: row.partida_id ?? '', alcance_detalle: row.alcance_detalle || '',
      responsable: row.responsable, motivo: STOPPAGE_REASONS.includes(row.motivo) ? row.motivo : 'Otro', motivo_otro: STOPPAGE_REASONS.includes(row.motivo) ? '' : row.motivo,
      detalle: row.detalle || '', folio_libro: row.folio_libro || '', se_cobra: Boolean(row.se_cobra), monto_hora: row.monto_hora ?? '', moneda: row.moneda || 'CLP', da_plazo: Boolean(row.da_plazo),
    } : {
      fecha: day, fecha_hasta: day, ...hours, alcance: 'obra', partida_id: '', alcance_detalle: '',
      responsable: 'Mandante', motivo: STOPPAGE_REASONS[0], motivo_otro: '', detalle: '', folio_libro: '',
      se_cobra: Number(obra?.tarifa_paralizacion_hora) > 0, monto_hora: obra?.tarifa_paralizacion_hora ?? '', moneda: obra?.tarifa_paralizacion_moneda || 'CLP', da_plazo: true,
    };
  });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const set = patch => setForm(current => ({ ...current, ...patch }));
  const duration = useMemo(() => {
    try { return { value: stoppageDuration(form, windowFor) }; } catch (error) { return { error: error.message }; }
  }, [form, windowFor]);
  const dayWindow = windowFor(form.fecha) || windowFor(form.fecha_hasta);
  const amount = duration.value && form.se_cobra ? stoppageAmount({ se_cobra: true, horas: duration.value.horas, monto_hora: form.monto_hora }) : 0;
  const executable = parts.filter(isExecutable);
  const changeResponsible = responsable => set({ responsable, ...(responsable === 'Mandante' ? {} : { se_cobra: false }) });
  const save = async estado => {
    if (duration.error) return setMessage(duration.error);
    const motivo = (form.motivo === 'Otro' ? form.motivo_otro : form.motivo).trim();
    if (!motivo) return setMessage('Describe el motivo de la paralización.');
    if (form.alcance === 'partida' && !form.partida_id) return setMessage('Elige la partida paralizada.');
    if (['cuadrilla', 'equipo'].includes(form.alcance) && !form.alcance_detalle.trim()) return setMessage(form.alcance === 'equipo' ? 'Indica el equipo paralizado.' : 'Indica la cuadrilla paralizada.');
    if (form.se_cobra && !(Number(form.monto_hora) > 0)) return setMessage('Indica el monto por hora a cobrar.');
    const part = form.alcance === 'partida' ? executable.find(p => String(p.id) === String(form.partida_id)) : null;
    const payload = {
      modalidad: duration.value.modalidad, fecha: duration.value.fecha, fecha_hasta: duration.value.fecha_hasta,
      hora_desde: duration.value.hora_desde, hora_hasta: duration.value.hora_hasta,
      horas: duration.value.horas, horas_jornada: duration.value.horas_jornada,
      alcance: form.alcance, partida_id: part ? Number(part.id) : null,
      alcance_detalle: form.alcance === 'obra' ? null : part ? part.partida : form.alcance_detalle.trim(),
      responsable: form.responsable, motivo: motivo.slice(0, 120), detalle: form.detalle.trim() || null, folio_libro: form.folio_libro.trim() || null,
      se_cobra: form.se_cobra, monto_hora: form.se_cobra ? Number(form.monto_hora) : 0, moneda: form.moneda, da_plazo: form.da_plazo,
    };
    if (estado) payload.estado = estado;
    setBusy(true); setMessage('');
    const query = editing
      ? supabase.from('obra_paralizaciones').update(payload).eq('id', row.id).eq('obra_id', obra.id)
      : supabase.from('obra_paralizaciones').insert({ ...payload, empresa: obra.empresa || user?.empresa, obra_id: obra.id, creado_por_nombre: actorName(user), origen: 'web' });
    const { data, error } = await query.select().single();
    setBusy(false);
    if (error) return setMessage(`No fue posible guardar: ${explain(error)}`);
    onSaved?.(data, editing ? 'Paralización actualizada.' : 'Paralización registrada en la Bitácora.');
  };
  const toggle = (name, text) => <label className="flex cursor-pointer items-center gap-2 text-sm font-bold text-slate-900"><input type="checkbox" checked={form[name]} onChange={e => set({ [name]: e.target.checked })} className="h-4 w-4 accent-indigo-700"/>{text}</label>;
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
    <div role="dialog" aria-modal="true" aria-label={editing ? 'Editar paralización' : 'Registrar paralización'} className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
      <div className="mb-4 flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
        <div><h3 className="flex items-center gap-2 text-lg font-extrabold text-slate-900"><PauseCircle className="h-5 w-5 text-amber-700"/>{editing ? 'Editar paralización' : 'Registrar paralización'}</h3><p className="mt-1 text-sm text-slate-600">{obra?.nombre} · queda en la Bitácora de Obra</p></div>
        <button type="button" onClick={onClose} aria-label="Cerrar" className="cursor-pointer px-1 text-lg font-bold text-slate-500 hover:text-slate-700">✕</button>
      </div>
      <form onSubmit={event => { event.preventDefault(); save(editing ? undefined : 'Registrada'); }} className="space-y-4 text-sm">
        <div className="grid gap-3 sm:grid-cols-2">
          {[['Desde', 'fecha', 'hora_desde', 'de inicio'], ['Hasta', 'fecha_hasta', 'hora_hasta', 'de término']].map(([title, dateKey, timeKey, which]) => <fieldset key={dateKey} className="min-w-0">
            <legend className={mLabel}>{title}</legend>
            <div className="grid grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-2">
              <input type="date" required aria-label={`Fecha ${which}`} min={dateKey === 'fecha_hasta' ? form.fecha : undefined} value={form[dateKey]} onChange={e => set(dateKey === 'fecha' ? { fecha: e.target.value, fecha_hasta: form.fecha_hasta === form.fecha || form.fecha_hasta < e.target.value ? e.target.value : form.fecha_hasta } : { fecha_hasta: e.target.value })} className={mField}/>
              <input type="time" required aria-label={`Hora ${which}`} value={form[timeKey]} onChange={e => set({ [timeKey]: e.target.value })} className={mField}/>
            </div>
          </fieldset>)}
        </div>
        <div className={`rounded-xl p-3 text-sm ${duration.error ? 'bg-rose-50 font-bold text-rose-800' : 'bg-blue-50 text-blue-950'}`}>
          <p>{duration.error || <><b>{formatStoppageNumber(duration.value.horas)} {duration.value.horas === 1 ? 'hora' : 'horas'}</b> de jornada paralizadas{duration.value.jornadas > 1 ? ` en ${duration.value.jornadas} días de trabajo` : ''}, equivalen a <b>{formatStoppageNumber(duration.value.dias)} {duration.value.dias === 1 ? 'día' : 'días'}</b>.</>}</p>
          <p className={`mt-1 text-xs ${duration.error ? 'font-semibold' : 'text-blue-900'}`}>Se calculan solas con la jornada de la obra{dayWindow ? ` (${workWindowLabel(dayWindow)})` : ''}: no cuentan la colación, las horas fuera de jornada ni los días sin trabajo.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label className={mLabel}>Alcance<select value={form.alcance} onChange={e => set({ alcance: e.target.value, partida_id: '', alcance_detalle: '' })} className={mField}>{STOPPAGE_SCOPES.map(([id, text]) => <option key={id} value={id}>{text}</option>)}</select></label>
            {form.alcance === 'partida' && <select aria-label="Partida paralizada" value={form.partida_id} onChange={e => set({ partida_id: e.target.value })} className={mField}><option value="">Elige la partida…</option>{executable.map(p => <option key={p.id} value={p.id}>{p.partida}</option>)}</select>}
            {['cuadrilla', 'equipo'].includes(form.alcance) && <><input aria-label={form.alcance === 'equipo' ? 'Equipo paralizado' : 'Cuadrilla paralizada'} list="paralizacion-alcance" value={form.alcance_detalle} maxLength={200} onChange={e => set({ alcance_detalle: e.target.value })} placeholder={form.alcance === 'equipo' ? 'Equipo o patente' : 'Nombre de la cuadrilla'} className={mField}/><datalist id="paralizacion-alcance">{(form.alcance === 'equipo' ? equipment : crews).map(name => <option key={name} value={name}/>)}</datalist></>}
          </div>
          <label className={mLabel}>Responsable<select value={form.responsable} onChange={e => changeResponsible(e.target.value)} className={mField}>{STOPPAGE_RESPONSIBLES.map(name => <option key={name}>{name}</option>)}</select></label>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label className={mLabel}>Motivo<select value={form.motivo} onChange={e => set({ motivo: e.target.value })} className={mField}>{STOPPAGE_REASONS.map(name => <option key={name}>{name}</option>)}</select></label>
            {form.motivo === 'Otro' && <input aria-label="Describe el motivo" value={form.motivo_otro} maxLength={120} onChange={e => set({ motivo_otro: e.target.value })} placeholder="Describe el motivo" className={mField}/>}
          </div>
          <label className={mLabel}>Folio libro de obra (opcional)<input value={form.folio_libro} maxLength={60} onChange={e => set({ folio_libro: e.target.value })} placeholder="Ej: 41" className={mField}/></label>
        </div>
        <label className={mLabel}>Detalle<textarea value={form.detalle} maxLength={1000} rows={3} onChange={e => set({ detalle: e.target.value })} placeholder="Qué pasó, dónde y quién dio la instrucción" className={mField}/></label>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-2 rounded-xl border border-slate-200 p-3">
            {toggle('se_cobra', 'Se cobra al mandante')}
            {form.se_cobra && <>
              <div className="grid grid-cols-2 gap-2">
                <label className={mLabel}>Monto por hora<input type="number" min="0" step="0.01" value={form.monto_hora} onChange={e => set({ monto_hora: e.target.value })} className={mField}/></label>
                <label className={mLabel}>Moneda<select value={form.moneda} onChange={e => set({ moneda: e.target.value })} className={mField}><option>CLP</option><option>UF</option></select></label>
              </div>
              <p className="text-xs text-slate-600">Viene de la tarifa de la obra y se puede corregir aquí.</p>
              <p><span className={mLabel}>Monto a cobrar</span><b className="text-xl font-black text-slate-900">{formatStoppageMoney(amount, form.moneda)}</b>{duration.value && <span className="ml-2 text-xs text-slate-600">{formatStoppageNumber(duration.value.horas)} h × {formatStoppageMoney(form.monto_hora, form.moneda)}</span>}</p>
            </>}
          </div>
          <div className="space-y-2 rounded-xl border border-slate-200 p-3">
            {toggle('da_plazo', 'Da derecho a plazo')}
            {form.da_plazo && <>
              <p><span className={mLabel}>Plazo que aporta</span><b className="text-xl font-black text-slate-900">+{formatStoppageNumber(duration.value?.dias || 0)} {duration.value?.dias === 1 ? 'día hábil' : 'días hábiles'}</b></p>
              <p className="text-xs text-slate-600">La fecha de término se mueve solo cuando la paralización queda aprobada. Las fracciones se acumulan hasta completar un día.</p>
            </>}
          </div>
        </div>
        {message && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm font-bold text-rose-800">{message}</p>}
        <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 pt-3">
          <button type="button" onClick={onClose} className="cursor-pointer rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-700">Cancelar</button>
          {editing
            ? <button disabled={busy} className="cursor-pointer rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60">{busy ? 'Guardando…' : 'Guardar cambios'}</button>
            : <>
                <button disabled={busy} className="cursor-pointer rounded-xl border border-indigo-200 bg-white px-4 py-2.5 text-sm font-bold text-indigo-900 disabled:opacity-60">Guardar como registrada</button>
                <button type="button" disabled={busy} onClick={() => save('Presentada')} className="cursor-pointer rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60">{busy ? 'Guardando…' : 'Guardar y presentar al mandante'}</button>
              </>}
        </div>
      </form>
    </div>
  </div>;
}

/** Tarjeta de una paralización en la línea de tiempo de la Bitácora. */
export function WorkStoppageCard({ row, canWrite, canResolve, busy, onEdit, onState, onDelete }) {
  const resolved = ['Aprobada', 'Rechazada'].includes(row.estado);
  const editable = resolved ? canResolve : canWrite;
  const chip = (title, value) => <div className="rounded-lg bg-white px-2.5 py-1.5 text-[10px] text-slate-500 ring-1 ring-amber-100">{title}<b className="block text-xs text-slate-900">{value}</b></div>;
  const action = (text, Icon, handler, tone = 'border-slate-200 text-slate-700') => <button type="button" disabled={busy} onClick={handler} className={`flex cursor-pointer items-center gap-1 rounded-lg border bg-white px-2.5 py-1.5 text-[11px] font-bold disabled:opacity-50 ${tone}`}><Icon className="h-3.5 w-3.5"/>{text}</button>;
  return <div className="space-y-2 rounded-xl border border-amber-300 bg-amber-50/80 p-3.5 shadow-2xs">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div><p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{stoppageWhen(row)} · Paralización</p><p className="text-sm font-extrabold text-amber-950">{row.motivo}</p></div>
      <span className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${STATE_STYLE[row.estado] || STATE_STYLE.Registrada}`}>{STATE_LABEL[row.estado] || row.estado}</span>
    </div>
    <p className="text-xs font-medium leading-relaxed text-slate-800">{[stoppageScopeLabel(row), `Responsable: ${row.responsable}`, row.folio_libro ? `Libro de obra folio ${row.folio_libro}` : '', row.detalle].filter(Boolean).join(' · ')}</p>
    <div className="flex flex-wrap gap-2">
      {chip('Duración', stoppageDurationLabel(row))}
      {row.se_cobra ? <>{chip('Monto por hora', formatStoppageMoney(row.monto_hora, row.moneda))}{chip('A cobrar', formatStoppageMoney(stoppageAmount(row), row.moneda))}</> : chip('A cobrar', 'No se cobra')}
      {chip('Plazo', stoppageTermLabel(row))}
    </div>
    {row.estado === 'Rechazada' && row.resolucion_detalle && <p className="text-[11px] font-bold text-rose-800">Motivo del rechazo: {row.resolucion_detalle}</p>}
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-amber-200/70 pt-2 text-xs font-semibold text-slate-500">
      <span>Registrado por: <strong>{row.creado_por_nombre || 'Supervisor'}</strong>{row.origen === 'app' ? ' · app de terreno' : ''}{resolved && row.resuelto_por_nombre ? <> · {row.estado === 'Aprobada' ? 'Aprobó' : 'Rechazó'}: <strong>{row.resuelto_por_nombre}</strong>{row.resuelto_el ? ` el ${formatStoppageDate(row.resuelto_el)}` : ''}</> : null}</span>
      <div className="flex flex-wrap gap-1.5">
        {row.estado === 'Registrada' && canWrite && action('Presentar al mandante', Send, () => onState(row, 'Presentada'), 'border-indigo-200 text-indigo-900')}
        {['Registrada', 'Presentada'].includes(row.estado) && canResolve && action('Marcar aprobada', CheckCircle2, () => onState(row, 'Aprobada'), 'border-emerald-300 text-emerald-900')}
        {row.estado === 'Presentada' && canResolve && action('Rechazar', XCircle, () => onState(row, 'Rechazada'), 'border-rose-200 text-rose-800')}
        {resolved && canResolve && action('Volver a presentada', Undo2, () => onState(row, 'Presentada'))}
        {editable && action('Editar', Pencil, () => onEdit(row))}
        {editable && action('Eliminar', Trash2, () => onDelete(row), 'border-slate-200 text-slate-500')}
      </div>
    </div>
  </div>;
}

/** Resumen sobre la línea de tiempo de la Bitácora. */
export function WorkStoppageBanner({ rows, original, isWorkday, onStats }) {
  const s = summarizeStoppages(rows, { original, isWorkday });
  if (!s.count && !s.rejected) return null;
  return <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-950 ring-1 ring-amber-200">
    <span><b>{s.count} {s.count === 1 ? 'paralización' : 'paralizaciones'}</b> · {formatStoppageNumber(s.hours)} h · {formatStoppageAmounts(s.amounts.total)} a cobrar · +{s.granted.whole} {s.granted.whole === 1 ? 'día hábil' : 'días hábiles'} de plazo aprobados{s.rejected ? ` · ${s.rejected} rechazada(s)` : ''}</span>
    {onStats && <button type="button" onClick={onStats} className="cursor-pointer font-bold text-indigo-900 hover:underline">Ver indicadores en Estadísticas →</button>}
  </div>;
}

const RESPONSIBLE_COLOR = { Mandante: '#4338ca', Propio: '#64748b', 'Clima / fuerza mayor': '#d97706', Tercero: '#0f766e' };

/** Pestaña de Estadísticas: solo lectura. El registro y la aprobación viven en la Bitácora. */
export function WorkStoppageStats({ rows, cutoff, original, fromSchedule = true, completed = '', isWorkday, projectedFinish, shiftedParts = [], onOpenBitacora }) {
  const s = summarizeStoppages(rows, { cutoff, original, isWorkday });
  const history = termHistory(original, rows.filter(row => !cutoff || String(row.fecha).slice(0, 10) <= cutoff), isWorkday);
  const kpi = (title, value, note, tone = 'text-slate-900') => <div className="rounded-2xl border border-slate-200 bg-white p-4"><p className="text-[10px] font-bold uppercase text-slate-500">{title}</p><p className={`mt-1 text-lg font-black ${tone}`}>{value}</p><p className="mt-0.5 text-[11px] text-slate-500">{note}</p></div>;
  const days = n => `${formatStoppageNumber(n)} ${n === 1 ? 'día' : 'días'}`;
  return <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-blue-50 p-3 text-xs text-blue-950"><span>Aquí solo se ven los indicadores. Las paralizaciones se registran y aprueban en la <b>Bitácora de Obra</b>.</span>{onOpenBitacora && <button type="button" onClick={onOpenBitacora} className="cursor-pointer font-bold text-indigo-900 hover:underline">Ir a la Bitácora →</button>}</div>
    <section className="space-y-3 rounded-2xl border border-indigo-200 bg-indigo-50/60 p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div><p className="text-[10px] font-bold uppercase text-slate-500">Plazo de la obra</p>
          <h4 className="mt-1 flex items-center gap-2 text-xl font-black text-slate-900"><CalendarClock className="h-5 w-5 text-indigo-700"/>{s.original ? `Término vigente ${formatStoppageDate(s.current)}` : 'Sin fecha de término'}</h4>
          <p className="mt-1 text-xs text-slate-600">{s.original ? <>Término programado {formatStoppageDate(s.original)} <b className="text-emerald-800">+ {s.granted.whole} {s.granted.whole === 1 ? 'día hábil' : 'días hábiles'} por paralizaciones aprobadas</b></> : 'Programa las partidas en el cronograma para calcular el término de la obra.'}</p></div>
        <span className="rounded-md bg-indigo-100 px-2 py-0.5 text-[11px] font-bold text-indigo-900">{fromSchedule ? 'El término programado sale del cronograma' : 'Sin cronograma: fecha ingresada a mano'}</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {kpi('Término programado', formatStoppageDate(s.original), fromSchedule ? 'Última partida del cronograma' : 'Fecha de término ingresada a mano')}
        {kpi('Plazo sumado', `+${s.granted.whole} ${s.granted.whole === 1 ? 'día hábil' : 'días hábiles'}`, `${days(s.granted.total)} aprobados${s.granted.fraction ? '; la fracción queda acumulada' : ''}`, 'text-emerald-800')}
        {kpi('Si se aprueba lo pendiente', s.reviewDays ? formatStoppageDate(s.ifReviewApproved) : '—', s.reviewDays ? `+${days(s.reviewDays)} en revisión` : 'Nada en revisión con derecho a plazo')}
        {completed
          ? kpi('Término de proyecto', formatStoppageDate(completed), s.current ? (completed > s.current ? 'Posterior al término vigente' : 'Dentro del término vigente') : 'Todas las partidas al 100%', s.current && completed > s.current ? 'text-amber-700' : 'text-emerald-800')
          : kpi('Término proyectado', projectedFinish ? formatStoppageDate(projectedFinish) : '—', projectedFinish && s.current ? (projectedFinish > s.current ? 'Posterior al término vigente' : 'Dentro del término vigente') : 'Según la pestaña Proyección', projectedFinish && s.current && projectedFinish > s.current ? 'text-amber-700' : 'text-slate-900')}
      </div>
    </section>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {kpi('Tiempo paralizado', `${formatStoppageNumber(s.hours)} h`, `${formatStoppageNumber(s.equivalentDays)} jornadas · ${s.count} ${s.count === 1 ? 'registro' : 'registros'}`)}
      {kpi('Monto a cobrar', formatStoppageAmounts(s.amounts.total), `${formatStoppageAmounts(s.amounts.aprobado)} aprobado · ${formatStoppageAmounts(s.amounts.enRevision)} en revisión`)}
      {kpi('Aprobado por cobrar', formatStoppageAmounts(s.amounts.aprobado), 'Listo para incluir en un estado de pago')}
      {kpi('Rechazadas', String(s.rejected), 'No suman horas, monto ni plazo')}
    </div>
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <section className="min-w-0 space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
        <h4 className="text-xs font-black uppercase text-slate-900">Horas paralizadas por responsable</h4>
        {s.byResponsible.length ? <>
          <div className="flex h-2.5 overflow-hidden rounded-full bg-slate-200" role="img" aria-label={s.byResponsible.map(r => `${r.name} ${formatStoppageNumber(r.hours)} horas`).join(', ')}>{s.byResponsible.map(r => <span key={r.name} style={{ width: `${s.hours ? r.hours / s.hours * 100 : 0}%`, background: RESPONSIBLE_COLOR[r.name] || '#94a3b8' }}/>)}</div>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs">{s.byResponsible.map(r => <li key={r.name} className="flex items-center gap-1.5 font-bold text-slate-700"><span className="h-2 w-2 rounded-full" style={{ background: RESPONSIBLE_COLOR[r.name] || '#94a3b8' }}/>{r.name} {formatStoppageNumber(r.hours)} h</li>)}</ul>
          <table className="w-full text-left text-xs"><thead className="border-b bg-slate-50 text-[9px] uppercase text-slate-500"><tr><th className="p-2">Motivo</th><th className="p-2 text-right">Horas</th></tr></thead><tbody>{s.byReason.slice(0, 6).map(r => <tr key={r.name} className="border-b last:border-0"><td className="p-2">{r.name}</td><td className="p-2 text-right font-bold">{formatStoppageNumber(r.hours)}</td></tr>)}</tbody></table>
        </> : <p className="rounded-xl bg-slate-50 p-4 text-center text-xs text-slate-500">No hay paralizaciones registradas hasta la fecha de corte.</p>}
      </section>
      <section className="min-w-0 space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
        <h4 className="text-xs font-black uppercase text-slate-900">Cómo se movió la fecha</h4>
        {history.length ? <div className="overflow-x-auto"><table className="w-full min-w-[460px] text-left text-xs"><thead className="border-b bg-slate-50 text-[9px] uppercase text-slate-500"><tr><th className="p-2">Aprobada el</th><th className="p-2">Paralización</th><th className="p-2">Plazo</th><th className="p-2">Término vigente</th></tr></thead><tbody>{history.map(h => <tr key={h.row.id} className="border-b last:border-0 align-top"><td className="p-2">{formatStoppageDate(h.row.resuelto_el)}</td><td className="p-2">{stoppageWhen(h.row)}<span className="block text-[10px] text-slate-500">{h.row.motivo} · {h.row.responsable}</span></td><td className="p-2">+{days(h.days)}<span className="block text-[10px] text-slate-500">acumulado {formatStoppageNumber(h.accumulated)}</span></td><td className="p-2">{h.after ? h.moved ? <b>{formatStoppageDate(h.before)} → {formatStoppageDate(h.after)}</b> : <>{formatStoppageDate(h.after)}<span className="block text-[10px] text-slate-500">sin cambio, falta completar un día</span></> : '—'}</td></tr>)}</tbody></table></div> : <p className="rounded-xl bg-slate-50 p-4 text-center text-xs text-slate-500">Ninguna paralización aprobada ha sumado plazo todavía.</p>}
      </section>
    </div>
    <section className="min-w-0 space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
      <h4 className="text-xs font-black uppercase text-slate-900">Partidas que se corren</h4>
      <p className="text-[11px] text-slate-500">Los días completos de paralización de toda la obra, una vez aprobados con derecho a plazo, dejan de contar como días hábiles: el programa, la Curva S y el atraso los descuentan.</p>
      {shiftedParts.length ? <div className="overflow-x-auto"><table className="w-full min-w-[420px] text-left text-xs"><thead className="border-b bg-slate-50 text-[9px] uppercase text-slate-500"><tr><th className="p-2">Partida</th><th className="p-2">Término anterior</th><th className="p-2">Término nuevo</th></tr></thead><tbody>{shiftedParts.map(p => <tr key={p.id ?? p.name} className="border-b last:border-0"><td className="p-2">{p.name}</td><td className="p-2">{formatStoppageDate(p.before)}</td><td className="p-2 font-bold">{formatStoppageDate(p.after)}</td></tr>)}</tbody></table></div> : <p className="rounded-xl bg-slate-50 p-4 text-center text-xs text-slate-500">Ninguna partida cambia su término programado por paralizaciones.</p>}
    </section>
  </div>;
}
