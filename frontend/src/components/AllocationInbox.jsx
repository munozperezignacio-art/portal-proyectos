import React, {useEffect, useMemo, useState} from 'react';
import {allocationInbox, inboxCauses, monthStrip} from '../utils/allocationInbox';

const money = n => '$' + Math.round(Number(n) || 0).toLocaleString('es-CL');
const dayLabel = date => new Date(`${date}T12:00:00Z`).toLocaleDateString('es-CL', {timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short'});
const stripColor = {cargado: 'bg-emerald-300', pendiente: 'bg-amber-400', sin_cargo: 'bg-slate-400', finde: 'bg-slate-100', vacio: 'bg-slate-200', futuro: 'border border-dashed border-slate-300 bg-white'};
const stripText = {cargado: 'cargado', pendiente: 'pendiente', sin_cargo: 'sin cargo', finde: 'fin de semana', vacio: 'sin registro', futuro: 'futuro'};
const causeTone = {sin_marcaje: 'border-l-amber-500', ficha: 'border-l-rose-600', varias: 'border-l-indigo-500', otros: 'border-l-slate-400'};
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const defaultReason = 'Sin marcaje ni regla de respaldo';

export default function AllocationInbox({rows, period, today, personal, centrosGestion, canApprove, busy, estimate, onNoCharge, onAssign, onCreateRule, onShowDays, onOpenWorker}) {
  const names = useMemo(() => new Map(personal.map(p => [p.id, p])), [personal]);
  const inbox = useMemo(() => allocationInbox(rows, {today, estimate, workerName: id => names.get(id)?.nombre || `Trabajador ${id}`}), [rows, today, estimate, names]);
  const available = Object.keys(inboxCauses).filter(key => inbox.causes[key].days > 0);
  const [chosen, setChosen] = useState(null);
  const cause = available.includes(chosen) ? chosen : available[0];
  const [selected, setSelected] = useState([]);
  const [reason, setReason] = useState(defaultReason);
  const [center, setCenter] = useState('');
  const [confirming, setConfirming] = useState(null);
  useEffect(() => { setSelected([]); setConfirming(null); setCenter(''); }, [cause, period, rows]);
  const group = cause ? inbox.causes[cause] : null;
  const workers = group?.workers || [];
  const picked = workers.filter(w => selected.includes(w.id));
  const pickedRows = picked.flatMap(w => w.rows);
  const pickedIds = pickedRows.map(r => r.id);
  const allPicked = workers.length > 0 && picked.length === workers.length;
  const byWorker = useMemo(() => {
    const map = new Map();
    for (const row of rows) { if (!map.has(row.trabajador_id)) map.set(row.trabajador_id, []); map.get(row.trabajador_id).push(row); }
    return map;
  }, [rows]);
  const reasonReady = reason.trim().length >= 3;
  const run = async action => {
    setConfirming(null);
    if (action === 'sin_cargo') await onNoCharge(pickedIds, reason.trim());
    else await onAssign(pickedIds, Number(center), reason.trim());
  };
  const centerLabel = id => { const c = centrosGestion.find(item => String(item.id) === String(id)); return c ? `${c.codigo} · ${c.nombre}` : ''; };
  const tiles = [
    ['Cargado a obras', money(inbox.charged.amount), count(inbox.charged.days, 'día-persona', 'días-persona'), ''],
    ['Por asignar (estimado)', money(inbox.pending.amount), inbox.pending.unknown ? `${count(inbox.pending.unknown, 'día', 'días')} sin estimación por ficha incompleta` : 'Costo de los días pendientes', inbox.pending.days ? 'border-amber-300 bg-amber-50' : ''],
    ['Pendientes', count(inbox.pending.days, 'día', 'días'), count(inbox.pending.workers, 'trabajador', 'trabajadores'), ''],
    ['Sin cargo', count(inbox.noCharge.days, 'día', 'días'), 'Resueltos sin costo para una obra', ''],
  ];
  return <section className="space-y-4" aria-label="Pendientes por causa">
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{tiles.map(([label, value, note, tone]) => <div key={label} className={`rounded-2xl border border-slate-200 bg-white p-4 ${tone}`}><p className="text-xs text-slate-500">{label}</p><p className="mt-1 text-xl font-black tabular-nums text-slate-900">{value}</p><p className="mt-1 text-[11px] text-slate-500">{note}</p></div>)}</div>
    {!available.length ? <p className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-950">No hay días pendientes hasta hoy en este período.{inbox.future ? ` ${inbox.future} días futuros se revisarán cuando lleguen.` : ''}</p> : <>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{available.map(key => <button type="button" key={key} aria-pressed={cause === key} onClick={() => setChosen(key)} className={`rounded-2xl border border-l-4 bg-white p-4 text-left ${causeTone[key]} ${cause === key ? 'ring-2 ring-indigo-300' : 'hover:bg-slate-50'}`}>
        <span className="inline-block rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700">{count(inbox.causes[key].days, 'día', 'días')} · {count(inbox.causes[key].workers.length, 'persona', 'personas')}</span>
        <b className="mt-2 block text-sm text-slate-900">{inboxCauses[key].title}</b>
        <span className="mt-1 block text-xs leading-relaxed text-slate-600">{inboxCauses[key].help}</span>
      </button>)}</div>
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
          <label className="flex items-center gap-2 text-sm font-bold">{canApprove && <input type="checkbox" aria-label="Seleccionar todos los trabajadores de esta causa" disabled={busy} checked={allPicked} onChange={e => setSelected(e.target.checked ? workers.map(w => w.id) : [])}/>}{inboxCauses[cause].title} <span className="font-normal text-slate-500">· {count(workers.length, 'trabajador', 'trabajadores')} · {money(group.amount)}</span></label>
          <p className="flex flex-wrap gap-3 text-[11px] text-slate-600">{['cargado', 'pendiente', 'sin_cargo', 'finde', 'futuro'].map(state => <span key={state}><i className={`mr-1 inline-block h-2.5 w-2.5 rounded-sm align-middle ${stripColor[state]}`}/>{stripText[state]}</span>)}</p>
        </div>
        <ul>{workers.map(worker => <li key={worker.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-slate-100 p-4 text-sm">
          {canApprove && <input type="checkbox" aria-label={`Seleccionar ${worker.name}`} disabled={busy} checked={selected.includes(worker.id)} onChange={e => setSelected(current => e.target.checked ? [...current, worker.id] : current.filter(id => id !== worker.id))}/>}
          <div className="min-w-[10rem] flex-1"><b className="block break-words">{worker.name}</b><span className="text-xs text-slate-500">{names.get(worker.id)?.cargo || ''}</span>{worker.incomplete && <span className="mt-1 block text-xs text-rose-800">{cause === 'ficha' ? worker.reason : 'Ficha incompleta: solo se puede dejar sin cargo'}</span>}</div>
          <div className="flex gap-px" role="img" aria-label={`${count(worker.days, 'día pendiente', 'días pendientes')}: ${worker.rows.slice(0, 6).map(r => dayLabel(r.fecha)).join(', ')}${worker.days > 6 ? '…' : ''}`}>{monthStrip(period, byWorker.get(worker.id) || [], today).map(day => <i key={day.date} title={`${dayLabel(day.date)}: ${stripText[day.state]}`} className={`block h-5 w-2 rounded-sm sm:w-2.5 ${stripColor[day.state]}`}/>)}</div>
          <div className="w-28 text-right tabular-nums"><b className="block">{count(worker.days, 'día', 'días')}</b><span className="text-xs text-slate-500">{worker.unknown === worker.days ? 'Sin estimación' : money(worker.amount)}</span></div>
          <div className="flex flex-wrap gap-2">
            {cause === 'ficha' && onOpenWorker && names.get(worker.id) && <button type="button" disabled={busy} onClick={() => onOpenWorker(names.get(worker.id))} className="rounded-lg bg-indigo-900 px-3 py-2 text-xs font-bold text-white">Completar ficha</button>}
            <button type="button" disabled={busy} onClick={() => onShowDays(worker.id)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold text-indigo-900">Ver días</button>
          </div>
        </li>)}</ul>
        {cause === 'ficha' && <p className="bg-slate-50 p-4 text-xs text-slate-600">Completa el tipo de contrato y el régimen previsional en la ficha de cada trabajador. Después usa «Actualizar» para recalcular: los días con asistencia válida se cargan sin aprobación.</p>}
        {canApprove && <div className="space-y-3 bg-indigo-50 p-4" role="group" aria-label="Acciones para los seleccionados">
          <p className="text-sm"><b>{count(picked.length, 'trabajador seleccionado', 'trabajadores seleccionados')}</b> · {count(pickedRows.length, 'día', 'días')}{picked.length ? ` · ${money(picked.reduce((sum, w) => sum + w.amount, 0))}` : ''}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-bold">Motivo (queda en el historial de cada día)<input aria-label="Motivo para los seleccionados" maxLength={1000} disabled={busy} value={reason} onChange={e => { setReason(e.target.value); setConfirming(null); }} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white p-2 text-sm font-normal"/></label>
            <label className="text-xs font-bold">Centro, solo si los cargas a una obra<select aria-label="Centro para los seleccionados" disabled={busy} value={center} onChange={e => { setCenter(e.target.value); setConfirming(null); }} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white p-2 text-sm font-normal"><option value="">Seleccione un centro</option>{centrosGestion.filter(c => c.activo !== false).map(c => <option key={c.id} value={c.id}>{centerLabel(c.id)}</option>)}</select></label>
          </div>
          {confirming ? <div role="group" aria-label="Confirmar acción" className="space-y-2 rounded-xl border border-indigo-300 bg-white p-3 text-sm">
            <p>{confirming === 'sin_cargo' ? `¿Dejar sin cargo ${count(pickedRows.length, 'día', 'días')} de ${count(picked.length, 'trabajador', 'trabajadores')}? No sumarán costo a ninguna obra.` : `¿Cargar ${count(pickedRows.length, 'día', 'días')} de ${count(picked.length, 'trabajador', 'trabajadores')} a ${centerLabel(center)}?`} Motivo: «{reason.trim()}».</p>
            <div className="flex flex-wrap gap-2"><button type="button" disabled={busy} onClick={() => run(confirming)} className="rounded-lg bg-indigo-900 px-4 py-2 text-xs font-bold text-white">Confirmar</button><button type="button" onClick={() => setConfirming(null)} className="rounded-lg border px-4 py-2 text-xs">Cancelar</button></div>
          </div> : <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy || !pickedIds.length || !reasonReady} onClick={() => setConfirming('sin_cargo')} className="rounded-lg bg-indigo-900 px-4 py-2 text-xs font-bold text-white disabled:opacity-40">{busy ? 'Procesando…' : `Dejar sin cargo (${count(pickedRows.length, 'día', 'días')})`}</button>
            <button type="button" disabled={busy || !pickedIds.length || !reasonReady || !center} onClick={() => setConfirming('centro')} className="rounded-lg border border-indigo-300 bg-white px-4 py-2 text-xs font-bold text-indigo-900 disabled:opacity-40">Cargar al centro elegido</button>
            {cause === 'sin_marcaje' && <button type="button" disabled={busy || !picked.length} onClick={() => onCreateRule(picked.map(w => String(w.id)))} className="rounded-lg border border-indigo-300 bg-white px-4 py-2 text-xs font-bold text-indigo-900 disabled:opacity-40">Crear regla de respaldo</button>}
          </div>}
        </div>}
      </div>
    </>}
  </section>;
}
