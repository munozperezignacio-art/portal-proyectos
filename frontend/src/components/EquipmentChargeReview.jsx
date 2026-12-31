import React, {useCallback, useEffect, useState} from 'react';
import {supabase} from '../supabaseClient';
import {workChargeExcelBytes} from '../utils/equipmentWorkChargeExcel.js';
import {listChargeEvents, readIssuedCharge} from '../utils/equipmentWorkChargeStore.js';
import {REVIEW_STATES, decideCharge, decisionFor, flowStatus, listFlowPeople, pendingPeople, readFlow, refreshCharges, resetFlow, reviewState, saveFlow, waivedPeople} from '../utils/equipmentWorkChargeFlow.js';
import {ChargeEvents} from './EquipmentChargeBoard.jsx';
import eminLogo from '../assets/tarifario/emin.jpeg';

const money = value => `$${Math.round(Number(value) || 0).toLocaleString('es-CL')}`;
const labelDate = date => String(date).slice(0, 10).split('-').reverse().join('/');
const shortDate = date => new Date(`${date}T12:00:00Z`).toLocaleDateString('es-CL', {weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC'});
const monthOf = date => { const text = new Date(`${String(date).slice(0, 7)}-15T12:00:00Z`).toLocaleDateString('es-CL', {month: 'long', year: 'numeric', timeZone: 'UTC'}); return text.charAt(0).toUpperCase() + text.slice(1); };
const small = 'rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold disabled:opacity-40';
const TONES = {slate: 'bg-slate-100 text-slate-700', indigo: 'bg-indigo-100 text-indigo-900', violet: 'bg-violet-100 text-violet-900', orange: 'bg-orange-100 text-orange-900', emerald: 'bg-emerald-100 text-emerald-900'};
const LIST = 'id,empresa,estado,obra_id,obra_nombre,desde,hasta,total,emitido_por_nombre,emitido_at,revision_estado,revision';
const STEPS = [['revisores', 'Revisa', 'Por defecto: Oficina Técnica de la ficha. Sin revisores, el cargo pasa directo a aprobación.'], ['aprobadores', 'Aprueba', 'Por defecto: Administrador de contrato de la ficha. Sin aprobadores no se puede enviar el cargo.']];

/** Quién revisa y quién aprueba los cargos de equipos de la obra. Parte de la ficha y se puede cambiar. */
function FlowConfig({company, work, people, flow, canConfigure, userName, onSaved}) {
  const status = flowStatus(work, people.users, people.roles, flow.saved);
  const [draft, setDraft] = useState(null), [absenceFor, setAbsenceFor] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const current = draft || {revisores: status.revisores.map(p => p.user.id), aprobadores: status.aprobadores.map(p => p.user.id), ausencias: status.ausencias};
  const shown = draft ? flowStatus(work, people.users, people.roles, draft) : status;
  const change = patch => setDraft({...current, ...patch});
  const absenceOf = (step, id) => current.ausencias.find(x => x.paso === step && x.usuario_id === id);
  const setAbsence = (step, id, patch) => change({ausencias: patch === null ? current.ausencias.filter(x => !(x.paso === step && x.usuario_id === id))
    : absenceOf(step, id) ? current.ausencias.map(x => x.paso === step && x.usuario_id === id ? {...x, ...patch} : x) : [...current.ausencias, {usuario_id: id, paso: step, suplente_id: null, desde: '', hasta: '', ...patch}]});
  const remove = (step, id) => change({[step]: current[step].filter(x => x !== id), ausencias: current.ausencias.filter(x => !(x.paso === step && x.usuario_id === id))});
  const save = async () => {
    setBusy(true); setError('');
    try { await saveFlow(supabase, {company, workId: work.id, ...draft, userName, exists: !!flow.saved}); setDraft(null); setAbsenceFor(''); await onSaved(); }
    catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  const reset = async () => {
    setBusy(true); setError('');
    try { await resetFlow(supabase, company, work.id); setDraft(null); setAbsenceFor(''); await onSaved(); } catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  const absenceText = p => { const a = p.absence, range = a.desde && a.hasta ? `del ${labelDate(a.desde)} al ${labelDate(a.hasta)}` : a.hasta ? `hasta el ${labelDate(a.hasta)}` : a.desde ? `desde el ${labelDate(a.desde)}` : 'sin fecha de término';
    return `${p.active ? 'Ausente' : 'Ausencia programada'} ${range} · ${p.substitute ? `suplente: ${p.substitute.nombre}` : 'sin suplente: no se le exige'}`; };
  return <section aria-label="Quién revisa los cargos de equipos" className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
    <div className="flex flex-wrap items-start justify-between gap-2"><div><h4 className="font-black text-slate-900">Quién revisa y aprueba en esta obra</h4>
      <p className="text-xs text-slate-500">{status.origen === 'ficha' ? 'Tomado de la ficha de la obra.' : 'Definido manualmente para esta obra.'} En cada paso deben actuar todas las personas designadas.</p>
      {work.admin_contrato_temporal && <p className="mt-1 text-xs font-bold text-amber-900">El administrador de la ficha ({work.admin_contrato}) está marcado como temporal.</p>}</div>
      {canConfigure && status.origen === 'manual' && !draft && <button type="button" disabled={busy} className={small} onClick={reset}>Volver a la ficha</button>}</div>
    {STEPS.map(([step, title, help]) => { const list = shown[step], candidates = people.users.filter(u => !current[step].includes(u.id));
      return <div key={step} className="grid gap-2 border-t border-slate-100 pt-3 sm:grid-cols-[14rem_1fr]">
        <div><p className="text-sm font-black text-slate-900">{title}</p><p className="text-xs text-slate-500">{help}</p></div>
        <div className="space-y-2"><ul aria-label={`Personas del paso ${title}`} className="space-y-2">
          {!list.length && <li className="text-sm text-slate-500">{step === 'revisores' ? 'Nadie: se omite la revisión.' : 'Nadie designado.'}</li>}
          {list.map(p => { const key = `${step}:${p.user.id}`, editing = absenceFor === key, a = absenceOf(step, p.user.id);
            return <li key={p.user.id} className={`rounded-xl border px-3 py-2 text-xs ${p.issues.length || p.substituteIssues.length ? 'border-amber-300 bg-amber-50' : p.active ? 'border-slate-200 bg-slate-100' : 'border-slate-200 bg-slate-50'}`}>
              <div className="flex flex-wrap items-center justify-between gap-2"><span><b className="text-sm">{p.user.nombre}</b> <span className="text-slate-500">· {p.user.rol || 'sin rol'}</span></span>
                {canConfigure && <span className="flex gap-3 font-bold"><button type="button" disabled={busy} aria-expanded={editing} aria-label={`Ausencia de ${p.user.nombre} en ${title.toLowerCase()}`} className="text-primary" onClick={() => setAbsenceFor(editing ? '' : key)}>{a ? 'Editar ausencia' : 'Ausencia o suplente'}</button>
                  <button type="button" disabled={busy} aria-label={`Quitar a ${p.user.nombre} de ${title.toLowerCase()}`} className="text-slate-500 hover:text-red-700" onClick={() => remove(step, p.user.id)}>Quitar</button></span>}</div>
              {p.absence && <p className="mt-1 font-bold text-slate-700">{absenceText(p)}</p>}
              {p.issues.length > 0 && <p className="mt-1 font-bold text-amber-900">No podrá actuar: {p.issues.join(' y ')}.</p>}
              {p.substitute && p.substituteIssues.length > 0 && <p className="mt-1 font-bold text-amber-900">Su suplente no podrá actuar: {p.substituteIssues.join(' y ')}.</p>}
              {editing && <div className="mt-2 grid gap-2 rounded-lg border border-slate-200 bg-white p-2 sm:grid-cols-4">
                <label className="font-bold">Desde<input type="date" disabled={busy} value={a?.desde || ''} onChange={e => setAbsence(step, p.user.id, {desde: e.target.value})} className="mt-1 block w-full rounded-lg border border-slate-300 px-2 py-1.5 text-sm font-normal"/></label>
                <label className="font-bold">Hasta<input type="date" disabled={busy} value={a?.hasta || ''} min={a?.desde || undefined} onChange={e => setAbsence(step, p.user.id, {hasta: e.target.value})} className="mt-1 block w-full rounded-lg border border-slate-300 px-2 py-1.5 text-sm font-normal"/></label>
                <label className="font-bold sm:col-span-2">Suplente<select disabled={busy} aria-label={`Suplente de ${p.user.nombre}`} value={a?.suplente_id || ''} onChange={e => setAbsence(step, p.user.id, {suplente_id: e.target.value ? Number(e.target.value) : null})} className="mt-1 block w-full rounded-lg border border-slate-300 px-2 py-1.5 text-sm font-normal">
                  <option value="">Sin suplente: no se le exige mientras dure</option>{people.users.filter(u => u.id !== p.user.id).map(u => <option key={u.id} value={u.id}>{u.nombre} · {u.rol || 'sin rol'}</option>)}</select></label>
                <p className="text-slate-500 sm:col-span-3">Sin fechas vale desde hoy y hasta que la quites. Vale también para los cargos que ya están en la obra. Al suplente no se le exige el permiso en su rol, pero sí tener esta obra asignada.</p>
                {a && <button type="button" disabled={busy} className="justify-self-end font-bold text-red-700" onClick={() => { setAbsence(step, p.user.id, null); setAbsenceFor(''); }}>Quitar ausencia</button>}</div>}
            </li>; })}</ul>
          {status.sinUsuario[step] && !draft && <p className="text-xs font-bold text-amber-900">La ficha nombra a {status.sinUsuario[step]}, que no es un usuario de la plataforma.</p>}
          {canConfigure && <select aria-label={`Agregar persona que ${title.toLowerCase()}`} disabled={busy} value="" onChange={e => e.target.value && change({[step]: [...current[step], Number(e.target.value)]})} className="block w-full max-w-sm rounded-xl border border-dashed border-slate-400 bg-white px-3 py-2 text-sm">
            <option value="">+ Agregar usuario…</option>{candidates.map(u => <option key={u.id} value={u.id}>{u.nombre} · {u.rol || 'sin rol'}</option>)}</select>}</div>
      </div>; })}
    {shown.blocked && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-bold text-red-800">{shown.blocked} Hasta entonces Maquinaria no puede enviar cargos a esta obra.</p>}
    {!shown.blocked && shown.stuck.length > 0 && <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm font-bold text-amber-900">Hay personas que no podrán actuar. Como deben actuar todas, Maquinaria no podrá enviar cargos hasta corregirlo. Los permisos del rol se cambian en Configuración › Roles y las obras asignadas en Usuarios.</p>}
    {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {draft && <div className="flex flex-wrap justify-end gap-2"><button type="button" disabled={busy} className={small} onClick={() => { setDraft(null); setAbsenceFor(''); }}>Cancelar</button>
      <button type="button" disabled={busy} className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white disabled:opacity-40" onClick={save}>Guardar para esta obra</button></div>}
  </section>;
}

/** Obra › Maquinaria › Cargos de equipos: la obra revisa, comenta o aprueba el cargo mensual que emite Maquinaria. */
export default function EquipmentChargeReview({company, work, user, permissions, canConfigure}) {
  const [items, setItems] = useState(null), [people, setPeople] = useState({users: [], roles: []}), [flow, setFlow] = useState({available: false, saved: null});
  const [openId, setOpenId] = useState(null), [detail, setDetail] = useState(null), [events, setEvents] = useState([]), [comment, setComment] = useState(''), [equipmentOpen, setEquipmentOpen] = useState({});
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('');

  const loadItems = useCallback(async () => {
    const {data, error: e} = await supabase.from('maquinaria_cargos_obra').select(LIST).eq('empresa', company).eq('obra_id', work.id).eq('estado', 'emitido').order('desde', {ascending: false}).range(0, 99);
    return e ? null : (data || []).filter(x => reviewState(x) !== 'sin_enviar');
  }, [company, work.id]);
  // Al cambiar personas o ausencias, los cargos en curso pueden avanzar: se vuelven a leer.
  const loadFlow = useCallback(async () => { setFlow(await readFlow(supabase, company, work.id)); const list = await loadItems(); if (list) setItems(list); }, [company, work.id, loadItems]);
  useEffect(() => { let alive = true; setItems(null); setOpenId(null); setDetail(null);
    // Una ausencia que empezó o terminó cambia quién debe actuar: primero se pone al día.
    refreshCharges(supabase, company).then(loadItems).then(list => { if (alive) setItems(list || false); });
    readFlow(supabase, company, work.id).then(f => { if (alive) setFlow(f); });
    listFlowPeople(supabase, company).then(p => { if (alive) setPeople(p); }).catch(e => { if (alive) setError(e.message); });
    return () => { alive = false; }; }, [company, work.id, loadItems]);

  const open = async item => {
    if (openId === item.id) { setOpenId(null); return; }
    setBusy(true); setError(''); setNotice(''); setComment(''); setEquipmentOpen({});
    try { const [data, list] = await Promise.all([readIssuedCharge(supabase, company, item.id), listChargeEvents(supabase, company, item.id)]); setDetail(data); setEvents(list); setOpenId(item.id); }
    catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  const decide = async (item, action) => {
    setBusy(true); setError(''); setNotice('');
    try {
      const saved = await decideCharge(supabase, item.id, action, comment);
      setItems(old => old.map(x => x.id === item.id ? {...x, revision_estado: saved.revision_estado, revision: saved.revision} : x));
      setEvents(await listChargeEvents(supabase, company, item.id)); setComment('');
      setNotice(action === 'comentar' ? 'Comentario enviado. El cargo volvió a Maquinaria.' : saved.revision_estado === 'aprobado' ? 'Cargo aprobado.' : saved.revision_estado === 'aprobacion' && reviewState(item) === 'revision' ? 'Visto bueno registrado. El cargo pasó a aprobación.' : 'Registrado. Falta que actúe el resto de las personas de este paso.');
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  const download = async () => {
    setBusy(true); setError('');
    try {
      let logo = null; if (company === 'EMINSG') { const response = await fetch(eminLogo); if (response.ok) logo = await response.arrayBuffer(); }
      const bytes = await workChargeExcelBytes(detail.documento, logo), url = URL.createObjectURL(new Blob([bytes], {type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
      const a = document.createElement('a'); a.href = url; a.download = `Cargo_a_obra_${String(detail.obra_nombre).replace(/[^\p{L}\p{N}_-]/gu, '_')}_${detail.desde}_${detail.hasta}.xlsx`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  };

  const detailPanel = item => { const doc = detail?.documento || {}, decision = decisionFor(item, user, permissions, work.nombre, flow.saved), pending = pendingPeople(item, people.users, flow.saved), waived = waivedPeople(item, people.users, flow.saved);
    return <div className="mt-3 space-y-3 border-t border-slate-100 pt-3">
      <div className="overflow-x-auto rounded-xl border border-slate-200"><table className="w-full min-w-[34rem] text-left text-xs">
        <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500"><tr><th className="px-3 py-2">Equipo</th><th className="px-3 py-2 text-right">Días</th><th className="px-3 py-2 text-right">Horas</th><th className="px-3 py-2 text-right">Tarifa diaria</th><th className="px-3 py-2 text-right">Monto</th><th className="px-3 py-2"/></tr></thead>
        <tbody>{(doc.rows || []).map(r => { const key = `${r.equipmentId}:${r.rate}`, days = (doc.daily || []).filter(d => String(d.equipmentId) === String(r.equipmentId) && d.rate === r.rate);
          return <React.Fragment key={key}><tr className="border-t border-slate-100"><td className="px-3 py-2"><b>{r.code}</b> · {r.description}</td><td className="px-3 py-2 text-right">{r.days.toLocaleString('es-CL')}</td><td className="px-3 py-2 text-right">{r.hours.toLocaleString('es-CL')}</td><td className="px-3 py-2 text-right">{money(r.rate)}</td><td className="px-3 py-2 text-right font-bold">{money(r.amount)}</td>
            <td className="px-3 py-2 text-right"><button type="button" aria-expanded={!!equipmentOpen[key]} aria-label={`Ver días de ${r.code}`} className="font-bold text-primary" onClick={() => setEquipmentOpen(old => ({...old, [key]: !old[key]}))}>{equipmentOpen[key] ? 'Ocultar' : 'Ver días'}</button></td></tr>
            {equipmentOpen[key] && days.map(d => <tr key={d.date} className={`border-t border-slate-50 ${d.hasFailure ? 'bg-red-50/60' : 'bg-slate-50/60'}`}><td className="px-3 py-1.5 pl-6 capitalize">{shortDate(d.date)}{d.comments ? <span className="normal-case text-slate-500"> · {d.comments}</span> : ''}</td><td className="px-3 py-1.5 text-right">{d.fraction}</td><td className="px-3 py-1.5 text-right">{d.source === 'reporte' ? d.hours.toLocaleString('es-CL') : '—'}</td><td className="px-3 py-1.5 text-right">{d.discount ? `se cobra ${100 - d.discount}%` : ''}</td><td className="px-3 py-1.5 text-right">{money(d.amount)}</td><td/></tr>)}</React.Fragment>; })}
          <tr className="border-t border-slate-200 bg-slate-50 font-black"><td className="px-3 py-2" colSpan={4}>Total del cargo</td><td className="px-3 py-2 text-right">{money(doc.total)}</td><td/></tr></tbody></table></div>
      <div><p className="text-xs font-black uppercase tracking-wide text-slate-500">Conversación e historial</p><ChargeEvents events={events}/></div>
      {pending.length > 0 && <p className="text-xs font-bold text-slate-700">Falta que actúe: {pending.join(', ')}</p>}
      {waived.length > 0 && <p className="text-xs text-slate-600">{pending.length ? 'No se exige por ausencia' : 'Todas las personas de este paso están ausentes y sin suplente. Designa un suplente o quita la ausencia'}: {waived.join(', ')}.</p>}
      {decision.can ? <div className="space-y-2 rounded-xl border border-indigo-200 bg-indigo-50/60 p-3">
        <label className="block text-xs font-bold">Comentario para Maquinaria<textarea rows={2} value={comment} disabled={busy} onChange={e => setComment(e.target.value)} placeholder="Obligatorio para devolver el cargo. Opcional al aprobar." className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-normal"/></label>
        <div className="flex flex-wrap justify-end gap-2"><button type="button" disabled={busy} className={small} onClick={download}>Descargar Excel</button>
          <button type="button" disabled={busy || !comment.trim()} className={`${small} border-orange-300 text-orange-900`} onClick={() => decide(item, 'comentar')}>Comentar y devolver</button>
          <button type="button" disabled={busy} className="rounded-xl bg-emerald-700 px-4 py-1.5 text-xs font-bold text-white disabled:opacity-40" onClick={() => decide(item, 'aprobar')}>{decision.label}</button></div></div>
        : <div className="flex flex-wrap items-center justify-between gap-2">{decision.reason ? <p className="text-xs font-bold text-slate-600">{decision.reason}</p> : <span/>}<button type="button" disabled={busy} className={small} onClick={download}>Descargar Excel</button></div>}
    </div>; };

  return <section aria-label="Cargos de equipos" className="space-y-4">
    <div><h3 className="text-base font-black text-slate-900">Cargos de equipos</h3>
      <p className="text-sm text-slate-500">Cargo mensual de equipos propios que emite Maquinaria. La obra lo revisa y aprueba, o lo devuelve con comentarios. La obra no edita montos.</p></div>
    {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {notice && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</p>}
    {items === null ? <p role="status" className="text-sm text-slate-500">Cargando cargos…</p>
      : items === false ? <p role="status" className="rounded-2xl border border-slate-200 p-6 text-center text-sm text-slate-500">La revisión de cargos todavía no está habilitada en la base de datos.</p>
      : !items.length ? <p role="status" className="rounded-2xl border border-slate-200 p-6 text-center text-sm text-slate-500">Maquinaria todavía no ha enviado cargos a esta obra.</p>
      : <ul className="space-y-2">{items.map(item => { const state = reviewState(item), info = REVIEW_STATES[state], mine = decisionFor(item, user, permissions, work.nombre, flow.saved).can;
        return <li key={item.id} className={`rounded-2xl border p-4 ${mine ? 'border-indigo-300 bg-indigo-50/30' : 'border-slate-200 bg-white'}`}>
          <div className="flex flex-wrap items-center justify-between gap-3"><div className="min-w-0">
            <p className="text-sm font-black text-slate-900">Cargo de {monthOf(item.desde).toLowerCase()}<span className={`ml-2 inline-block rounded-lg px-2 py-0.5 text-[11px] font-bold ${TONES[info.tone]}`}>{state === 'comentarios' ? 'Devuelto a Maquinaria' : info.label}</span>{mine && <span className="ml-2 inline-block rounded-lg bg-primary px-2 py-0.5 text-[11px] font-bold text-white">Te toca</span>}</p>
            <p className="text-xs text-slate-500">{labelDate(item.desde)} al {labelDate(item.hasta)} · emitido por {item.emitido_por_nombre || 'Maquinaria'}</p></div>
            <div className="flex items-center gap-2"><b className="text-base">{money(item.total)}</b>
              <button type="button" disabled={busy} aria-expanded={openId === item.id} aria-label={`Ver cargo ${item.id}`} className={small} onClick={() => open(item)}>{openId === item.id ? 'Cerrar' : 'Revisar'}</button></div></div>
          {openId === item.id && detail?.id === item.id && detailPanel(item)}</li>; })}</ul>}
    {flow.available && <FlowConfig company={company} work={work} people={people} flow={flow} canConfigure={canConfigure} userName={user?.nombre} onSaved={loadFlow}/>}
  </section>;
}
