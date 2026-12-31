import React, {useEffect, useMemo, useState} from 'react';
import {supabase} from '../supabaseClient';
import {listChargeEvents} from '../utils/equipmentWorkChargeStore.js';
import {EVENT_LABELS, REVIEW_STATES, flowStatus, isLocked, listFlowPeople, listFlows, monthBoard, monthLabel, pendingPeople, readFlow, reopenCharge, sendCharge, shiftMonth, waivedPeople} from '../utils/equipmentWorkChargeFlow.js';

const money = value => `$${Math.round(Number(value) || 0).toLocaleString('es-CL')}`;
const labelDate = date => String(date).slice(0, 10).split('-').reverse().join('/');
const stamp = value => value ? new Date(value).toLocaleString('es-CL', {timeZone: 'America/Santiago', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'}) : '';
const small = 'rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold disabled:opacity-40';
const primary = 'rounded-xl bg-primary px-3 py-1.5 text-xs font-bold text-white disabled:opacity-40';
const TONES = {slate: 'bg-slate-100 text-slate-700', indigo: 'bg-indigo-100 text-indigo-900', violet: 'bg-violet-100 text-violet-900', orange: 'bg-orange-100 text-orange-900', emerald: 'bg-emerald-100 text-emerald-900', amber: 'bg-amber-100 text-amber-900'};
const STATE = {...REVIEW_STATES, falta: {label: 'Falta emitir', tone: 'slate'}, borrador: {label: 'Borrador', tone: 'amber'}};
const COUNTERS = ['falta', 'sin_enviar', 'revision', 'aprobacion', 'comentarios', 'aprobado'];

export function ChargeEvents({events}) {
  return <ul className="mt-3 space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-600">{!events.length && <li>Sin movimientos registrados.</li>}
    {events.map(ev => <li key={ev.id} className={ev.tipo === 'comentario' ? 'rounded-lg bg-orange-50 p-2 text-orange-950' : ev.tipo === 'enviado' && ev.detalle ? 'rounded-lg bg-indigo-50 p-2' : ''}>
      <b>{stamp(ev.creado_at)}</b> · {ev.autor_nombre || 'Sin nombre'} · {EVENT_LABELS[ev.tipo] || ev.tipo}{['comentario', 'enviado', 'reabierto', 'visto_bueno', 'aprobado'].includes(ev.tipo) ? '' : ev.total !== null && ev.total !== undefined ? ` · ${money(ev.total)}` : ''}
      {ev.detalle && <span className="mt-0.5 block whitespace-pre-line text-sm text-slate-900">{ev.detalle}</span>}</li>)}</ul>;
}

/** Tablero mensual de cargos en Maquinaria: qué falta emitir, qué está en la obra y qué quedó aprobado. */
export default function EquipmentChargeBoard({company, works, equipment, items, review, busy, month, setMonth, onOpen, onDownload, onRemove, onEmit, onChanged}) {
  const [removing, setRemoving] = useState(null), [history, setHistory] = useState({}), [panel, setPanel] = useState(null), [people, setPeople] = useState({users: [], roles: []});
  const [working, setWorking] = useState(false), [error, setError] = useState(''), [flows, setFlows] = useState({});
  useEffect(() => { let alive = true; if (review) { listFlowPeople(supabase, company).then(r => { if (alive) setPeople(r); }).catch(() => {}); listFlows(supabase, company).then(r => { if (alive) setFlows(r); }); } return () => { alive = false; }; }, [company, review, items]);
  const today = new Date().toLocaleDateString('en-CA', {timeZone: 'America/Santiago'});
  const board = useMemo(() => monthBoard({works, equipment, items, month, today}), [works, equipment, items, month, today]);
  const off = busy || working;

  const toggleHistory = async item => {
    if (history[item.id]) { setHistory(old => ({...old, [item.id]: null})); return; }
    try { const events = await listChargeEvents(supabase, company, item.id); setHistory(old => ({...old, [item.id]: events})); } catch (e) { setError(e.message); }
  };
  const openSend = async item => {
    setError(''); setWorking(true);
    try {
      const [{data: rows, error: workError}, flow] = await Promise.all([
        supabase.from('obras').select('id,nombre,empresa,oficina_tecnica,admin_contrato').eq('empresa', company).eq('id', item.obra_id).range(0, 0), readFlow(supabase, company, item.obra_id)]);
      if (workError) throw Error(`No se pudo leer la ficha de la obra: ${workError.message}`);
      const work = rows?.[0] || {id: item.obra_id, nombre: item.obra_nombre};
      setPanel({id: item.id, mode: 'send', text: '', status: flowStatus(work, people.users, people.roles, flow.saved)});
      if (!history[item.id]) { const events = await listChargeEvents(supabase, company, item.id); setHistory(old => ({...old, [item.id]: events})); }
    } catch (e) { setError(e.message); } finally { setWorking(false); }
  };
  const run = async (item, action) => {
    setError(''); setWorking(true);
    try { onChanged(await action()); setPanel(null); setHistory(old => ({...old, [item.id]: null})); }
    catch (e) { setError(e.message); } finally { setWorking(false); }
  };
  const peopleLine = list => list.length ? list.map(p => p.replaces ? `${p.user.nombre} (suplente de ${p.replaces.nombre})` : p.user.nombre).join(', ') : 'nadie';

  const sendPanel = item => { const s = panel.status, reply = item.revision_estado === 'comentarios';
    return <div className="mt-3 space-y-2 rounded-xl border border-indigo-200 bg-indigo-50/60 p-3 text-sm">
      <p className="font-black text-slate-900">{reply ? 'Responder y reenviar a la obra' : 'Enviar a la obra'}</p>
      <p className="text-xs text-slate-700">{s.skipsReview ? 'Sin revisores designados: pasa directo a aprobación.' : <>Revisa: <b>{peopleLine(s.actuanRevisores)}</b>.</>} Aprueba: <b>{peopleLine(s.actuanAprobadores)}</b>. Deben actuar todas las personas de cada paso.</p>
      {s.blocked && <p role="alert" className="text-xs font-bold text-red-800">{s.blocked} Se define en Obras › {item.obra_nombre} › Maquinaria › Cargos de equipos.</p>}
      {s.stuck.map(p => <p key={p.user.id} role="alert" className="text-xs font-bold text-amber-900">{p.user.nombre}: {p.issues.join(' y ')}. Mientras no se corrija, el cargo quedaría trabado.</p>)}
      <label className="block text-xs font-bold">{reply ? 'Respuesta para la obra' : 'Mensaje para la obra (opcional)'}
        <textarea rows={2} value={panel.text} disabled={off} onChange={e => setPanel(old => ({...old, text: e.target.value}))} className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-normal"/></label>
      <div className="flex flex-wrap justify-end gap-2"><button type="button" disabled={off} className={small} onClick={() => setPanel(null)}>Cancelar</button>
        <button type="button" disabled={off || !s.canSend} aria-label={`Confirmar envío cargo ${item.id}`} className={primary} onClick={() => run(item, () => sendCharge(supabase, item.id, panel.text))}>{reply ? 'Reenviar a la obra' : 'Enviar a la obra'}</button></div>
    </div>; };
  const reopenPanel = item => <div className="mt-3 space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm">
    <p className="font-black text-slate-900">Reabrir el cargo</p>
    <p className="text-xs text-slate-700">Vuelve a quedar sin enviar y se pierden los vistos buenos y aprobaciones dados. El motivo queda en el historial.</p>
    <label className="block text-xs font-bold">Motivo<textarea rows={2} value={panel.text} disabled={off} onChange={e => setPanel(old => ({...old, text: e.target.value}))} className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-normal"/></label>
    <div className="flex flex-wrap justify-end gap-2"><button type="button" disabled={off} className={small} onClick={() => setPanel(null)}>Cancelar</button>
      <button type="button" disabled={off || !panel.text.trim()} aria-label={`Confirmar reabrir cargo ${item.id}`} className={primary} onClick={() => run(item, () => reopenCharge(supabase, item.id, panel.text))}>Reabrir</button></div>
  </div>;

  const row = r => { const item = r.item, info = STATE[r.state], tagEl = <span className={`ml-2 inline-block rounded-lg px-2 py-0.5 text-[11px] font-bold ${TONES[info.tone]}`}>{r.state === 'sin_enviar' && !review ? 'Emitido' : info.label}</span>;
    if (!item) return <li key={r.key} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-slate-300 p-4">
      <div><p className="text-sm font-black text-slate-900">{r.workName}{tagEl}</p><p className="text-xs text-slate-500">Tiene equipos propios asignados y {r.whole ? `no tiene cargo emitido en ${monthLabel(month).toLowerCase()}` : `le faltan días sin cargo emitido: ${r.gaps.map(g => g.from === g.through ? `el ${labelDate(g.from)}` : `del ${labelDate(g.from)} al ${labelDate(g.through)}`).join(', ')}`}. Puedes cambiar el rango antes de emitir.</p></div>
      <button type="button" disabled={off} aria-label={`Emitir cargo de ${r.workName}`} className={primary} onClick={() => onEmit(r.workId, r.gaps[0].from, r.whole ? board.through : r.gaps[0].through)}>Emitir</button></li>;
    const draft = item.estado === 'borrador', events = history[item.id], locked = isLocked(item), pending = pendingPeople(item, people.users, flows[item.obra_id]), waived = waivedPeople(item, people.users, flows[item.obra_id]);
    return <li key={r.key} className="rounded-2xl border border-slate-200 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3"><div className="min-w-0">
        <p className="text-sm font-black text-slate-900">{item.obra_nombre}{tagEl}</p>
        <p className="text-xs text-slate-500">{labelDate(item.desde)} al {labelDate(item.hasta)} · {draft ? 'Guardado' : 'Emitido'} el {stamp(item.emitido_at)}{item.emitido_por_nombre ? ` por ${item.emitido_por_nombre}` : ''}{item.actualizado_at ? ` · última edición ${stamp(item.actualizado_at)}${item.actualizado_por_nombre ? ` por ${item.actualizado_por_nombre}` : ''}` : ''}</p>
        {pending.length > 0 && <p className="text-xs font-bold text-slate-700">Falta: {pending.join(', ')}</p>}
        {!pending.length && waived.length > 0 && <p className="text-xs font-bold text-amber-900">Detenido: {waived.join(', ')} {waived.length > 1 ? 'están ausentes' : 'está ausente'} sin suplente. Se resuelve en la obra, en Cargos de equipos.</p>}
        {r.state === 'comentarios' && <p className="text-xs font-bold text-orange-900">La obra dejó comentarios. Corrige el cargo si corresponde y reenvíalo.</p>}</div>
        <div className="flex flex-wrap items-center gap-2"><b className="mr-1 text-base">{money(item.total)}{draft ? <span className="ml-1 text-xs font-bold text-slate-500">parcial</span> : ''}</b>
          {removing === item.id ? <><span className="text-xs font-bold text-red-800">¿Eliminar este {draft ? 'borrador' : 'cargo'}?</span>
            <button type="button" disabled={off} aria-label={`Confirmar eliminar cargo ${item.id}`} className="rounded-xl bg-red-700 px-3 py-1.5 text-xs font-bold text-white" onClick={() => { setRemoving(null); onRemove(item); }}>Sí, eliminar</button>
            <button type="button" disabled={off} className={small} onClick={() => setRemoving(null)}>No</button></>
          : <>{!draft && <button type="button" disabled={off} aria-label={`Descargar cargo ${item.id}`} className={small} onClick={() => onDownload(item)}>Descargar</button>}
            {!locked && <button type="button" disabled={off} aria-label={`${draft ? 'Continuar' : 'Editar'} cargo ${item.id}`} className={small} onClick={() => onOpen(item)}>{draft ? 'Continuar' : 'Revisar o editar'}</button>}
            <button type="button" disabled={off} aria-expanded={!!events} aria-label={`Historial cargo ${item.id}`} className={small} onClick={() => toggleHistory(item)}>Historial</button>
            {review && !draft && !locked && <button type="button" disabled={off} aria-label={`Enviar cargo ${item.id}`} className={primary} onClick={() => openSend(item)}>{r.state === 'comentarios' ? 'Responder y reenviar' : 'Enviar a la obra'}</button>}
            {review && locked && <button type="button" disabled={off} aria-label={`Reabrir cargo ${item.id}`} className={small} onClick={() => setPanel({id: item.id, mode: 'reopen', text: ''})}>Reabrir</button>}
            {!locked && <button type="button" disabled={off} aria-label={`Eliminar cargo ${item.id}`} className={`${small} text-red-800`} onClick={() => setRemoving(item.id)}>Eliminar</button>}</>}</div></div>
      {panel?.id === item.id && (panel.mode === 'send' ? sendPanel(item) : reopenPanel(item))}
      {events && <ChargeEvents events={events}/>}
    </li>; };

  return <section aria-label="Cargos emitidos" className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h4 className="font-black text-slate-900">Cargos por mes</h4><p className="text-xs text-slate-500">Cada cargo vale por el rango de fechas con que se emite; el mes solo ordena la lista. {review ? 'Después de emitirlo se envía a la obra para su revisión y aprobación.' : ''}</p></div>
      <div className="flex items-center gap-1 rounded-xl border border-slate-300 bg-white p-1 text-sm font-black">
        <button type="button" disabled={off} aria-label="Mes anterior" className="rounded-lg px-3 py-1.5 hover:bg-slate-100" onClick={() => setMonth(shiftMonth(month, -1))}>‹</button>
        <span aria-live="polite" className="min-w-36 text-center">{monthLabel(month)}</span>
        <button type="button" disabled={off} aria-label="Mes siguiente" className="rounded-lg px-3 py-1.5 hover:bg-slate-100" onClick={() => setMonth(shiftMonth(month, 1))}>›</button></div></div>
    {review && <ul aria-label="Resumen del mes" className="grid grid-cols-3 gap-2 sm:grid-cols-6">{COUNTERS.map(state => <li key={state} className={`rounded-xl px-3 py-2 text-[11px] font-bold ${TONES[STATE[state].tone]}`}><b className="block text-lg leading-tight">{board.counts[state]}</b>{STATE[state].label}</li>)}</ul>}
    {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {!items.length && !board.rows.length ? <p role="status" className="rounded-2xl border border-slate-200 p-6 text-center text-sm text-slate-500">Todavía no hay cargos guardados. Al emitir un cargo queda aquí, con sus montos tal como se emitió.</p>
      : !board.rows.length ? <p role="status" className="rounded-2xl border border-slate-200 p-6 text-center text-sm text-slate-500">No hay cargos ni obras con equipos propios en {monthLabel(month).toLowerCase()}.</p>
      : <ul className="space-y-2">{board.rows.map(row)}</ul>}
    <p className="text-xs text-slate-500">Un cargo emitido conserva sus montos aunque después cambien reportes o tarifas. {review ? 'Mientras está en la obra o aprobado no se edita ni se elimina: para cambiarlo hay que reabrirlo, y eso queda en el historial.' : 'Al editarlo se recalcula con los datos de hoy y te muestra la diferencia antes de volver a emitir.'}</p>
  </section>;
}

