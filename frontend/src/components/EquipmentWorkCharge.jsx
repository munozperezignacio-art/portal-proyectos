import React, {useEffect, useMemo, useState} from 'react';
import {supabase} from '../supabaseClient';
import {buildWorkCharge, chargeDecisions, readWorkChargeData, reviewWorkCharge} from '../utils/equipmentWorkCharge.js';
import {workChargeExcelBytes} from '../utils/equipmentWorkChargeExcel.js';
import {addChargeEvent, deleteIssuedCharge, draftChargeRow, issuedChargeRow, listChargeEvents, listIssuedCharges, overlappingCharges, readIssuedCharge, saveIssuedCharge} from '../utils/equipmentWorkChargeStore.js';
import eminLogo from '../assets/tarifario/emin.jpeg';

const field = 'block w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm';
const chip = on => `rounded-lg border px-3 py-1.5 text-xs font-bold ${on ? 'border-primary bg-primary text-white' : 'border-slate-300 bg-white text-slate-800'}`;
const money = value => `$${Math.round(value).toLocaleString('es-CL')}`;
const keyOf = day => `${day.equipmentId}:${day.date}`;
const shortDate = date => new Date(`${date}T12:00:00Z`).toLocaleDateString('es-CL', {weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC'});
const RATE_REASON = 'Tarifa indicada al emitir el cargo';
const CONFLICT_REASON = 'Tarifa elegida entre los reportes del día';
const DISCOUNTS = [0, 25, 50, 75, 100];
// Porcentajes a cobrar al marcar un día sin reporte: 0% equivale a no marcarlo.
const PAY_OPTIONS = [100, 75, 50, 25];
// Aviso visual, no cambia el cobro: el reporte del día indica menos de 5 horas trabajadas.
const short = day => !!day && day.source === 'reporte' && day.hours > 0 && day.hours < 5;
// En pantalla se pregunta cuánto cobrar; el documento y el Excel guardan el descuento (100 − a cobrar).
const flip = value => value === '' || value === undefined || value === null || !Number.isFinite(Number(value)) ? '' : Math.round((100 - Number(value)) * 100) / 100;
const labelDate = date => String(date).slice(0, 10).split('-').reverse().join('/');
const stamp = value => value ? new Date(value).toLocaleString('es-CL', {timeZone: 'America/Santiago', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'}) : '';
const EVENT_LABEL = {borrador: 'Guardó borrador', emitido: 'Emitió', editado: 'Editó y volvió a emitir'};
const todayInChile = () => new Date().toLocaleDateString('en-CA', {timeZone: 'America/Santiago'});
const datesBetween = (from, through) => {
  const dates = [];
  for (let t = Date.parse(`${from}T00:00:00Z`); t <= Date.parse(`${through}T00:00:00Z`) && dates.length < 62; t += 86400000) dates.push(new Date(t).toISOString().slice(0, 10));
  return dates;
};

/** Monto de un día con los ajustes hechos hasta ahora; `pending` si aún falta una decisión. */
function previewDay(day, edit = {}, principalEdit = null) {
  const rate = edit.rate !== undefined && edit.rate !== '' ? Number(edit.rate) : day.rate;
  const discount = Number((day.principalId ? principalEdit?.discount : edit.discount) || 0);
  const pending = day.fraction > 0 && (rate === null || !Number.isFinite(rate) || (day.failureDecision && !edit.confirmed));
  const gross = day.fraction === 0 || rate === null || !Number.isFinite(rate) ? 0 : Math.round(rate);
  return {rate, discount, pending, amount: gross - Math.round(gross * discount / 100)};
}

export default function EquipmentWorkCharge({company, works, equipment, onClose}) {
  const today = todayInChile();
  const [workId, setWorkId] = useState(''), [from, setFrom] = useState(`${today.slice(0, 7)}-01`), [through, setThrough] = useState(today);
  const [raw, setRaw] = useState(null), [choices, setChoices] = useState({}), [edits, setEdits] = useState({}), [skips, setSkips] = useState({});
  const [step, setStep] = useState(1), [open, setOpen] = useState({}), [adjusting, setAdjusting] = useState(''), [drafts, setDrafts] = useState({});
  const [saveForWork, setSaveForWork] = useState(true), [busy, setBusy] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('');
  const [issued, setIssued] = useState({available: false, items: []}), [view, setView] = useState('nuevo'), [editing, setEditing] = useState(null), [removing, setRemoving] = useState(null), [history, setHistory] = useState({});
  useEffect(() => { let alive = true; listIssuedCharges(supabase, company).then(r => { if (alive) setIssued(r); }); return () => { alive = false; }; }, [company]);
  const invalidate = () => { setRaw(null); setChoices({}); setEdits({}); setSkips({}); setOpen({}); setAdjusting(''); setDrafts({}); setError(''); setNotice(''); };

  const report = useMemo(() => {
    if (!raw) return null;
    const chosen = Object.entries(choices).map(([id, c]) => ({equipo_id: id, modo: c.mode, equipo_principal_id: c.principalId, source: 'elegida'}));
    const dependencies = [...raw.dependencies.filter(d => !choices[String(d.equipo_id)]), ...chosen.filter(d => d.modo)];
    // Solo se cobran los días sin reporte que ya se confirmaron en Por decidir.
    const chargedSkipped = Object.fromEntries(Object.entries(skips).filter(([, v]) => v.done).map(([id, v]) => [id, v.dates]));
    return buildWorkCharge({...raw, dependencies, chargedSkipped, today});
  }, [raw, choices, skips, today]);
  const decisions = useMemo(() => report ? chargeDecisions(report, edits) : null, [report, edits]);
  const undefinedCount = report ? report.unreported.filter(u => !u.config).length : 0;
  let reviewed = null, reviewError = '';
  if (report) { try { reviewed = reviewWorkCharge(report, edits); } catch (e) { reviewError = e.message; } }
  const previews = useMemo(() => new Map((report?.daily || []).map(day => [keyOf(day), previewDay(day, edits[keyOf(day)], day.principalId ? edits[`${day.principalId}:${day.date}`] : null)])), [report, edits]);
  const charged = (report?.daily || []).filter(d => d.fraction > 0);
  const pendingDays = charged.filter(d => previews.get(keyOf(d)).pending).length;
  const partial = charged.reduce((sum, d) => sum + (previews.get(keyOf(d)).pending ? 0 : previews.get(keyOf(d)).amount), 0);
  const skipDone = x => skips[x.equipmentId]?.done || (x.settled && !skips[x.equipmentId]?.dates?.length);
  const openSkips = report ? report.skipped.filter(x => !skipDone(x)) : [];
  const decisionsPending = (decisions?.pending || 0) + openSkips.length;
  const pendingTotal = undefinedCount + decisionsPending;
  const groups = useMemo(() => {
    const map = new Map(), all = report?.daily || [], sum = days => days.reduce((s, d) => s + (previews.get(keyOf(d)).pending ? 0 : previews.get(keyOf(d)).amount), 0);
    const own = new Set(all.filter(d => !d.principalId).map(d => d.equipmentId));
    for (const day of all) {
      // Un equipo que depende de otro no tiene fila propia: se suma en la de su equipo principal.
      const folded = day.principalId && own.has(day.principalId), id = folded ? day.principalId : day.equipmentId;
      const g = map.get(id) || {equipmentId: id, code: '', description: '', own: false, days: [], dependents: new Map()};
      if (folded) { const dep = g.dependents.get(day.equipmentId) || {equipmentId: day.equipmentId, code: day.code, days: []}; dep.days.push(day); g.dependents.set(day.equipmentId, dep); }
      else { g.code = day.code; g.description = day.description; g.days.push(day); g.own = g.own || day.source === 'reporte'; }
      map.set(id, g);
    }
    return [...map.values()].map(g => { const dependents = [...g.dependents.values()].map(d => ({...d, amount: sum(d.days), pending: d.days.filter(x => previews.get(keyOf(x)).pending).length}));
      return {...g, dependents, ownAmount: sum(g.days), amount: sum(g.days) + dependents.reduce((s, d) => s + d.amount, 0)}; }).sort((a, b) => b.amount - a.amount);
  }, [report, previews]);
  const strip = report ? datesBetween(report.from, report.through) : [];
  const workName = id => works.find(w => String(w.id) === String(id))?.nombre || 'otra obra';

  const setDay = (day, patch) => setEdits(old => ({...old, [keyOf(day)]: {...old[keyOf(day)], ...patch}}));
  const applyRate = item => {
    const value = Number(String(drafts[`rate:${item.equipmentId}`] || '').replace(/\./g, '').replace(',', '.'));
    if (!Number.isFinite(value) || value < 0 || drafts[`rate:${item.equipmentId}`] === undefined || drafts[`rate:${item.equipmentId}`] === '') return;
    setEdits(old => { const next = {...old}; for (const day of item.days) next[keyOf(day)] = {...next[keyOf(day)], rate: String(value), reason: RATE_REASON}; return next; });
  };
  const clearRate = item => setEdits(old => { const next = {...old}; for (const day of item.days) { const {rate: _r, reason: _m, ...rest} = next[keyOf(day)] || {}; next[keyOf(day)] = rest; } return next; });
  const choose = (id, value) => setChoices(old => ({...old, [id]: value === '' ? {mode: null, principalId: null} : value === 'none' ? {mode: old[id]?.mode === 'no_cobrar' ? 'no_cobrar' : 'habiles', principalId: null} : {mode: 'depende', principalId: value}}));

  const load = async (wId, f, t, restore = null) => {
    setBusy(true); invalidate();
    try {
      const work = works.find(w => String(w.id) === String(wId)); if (!work) throw Error(restore ? 'La obra de ese cargo ya no está disponible.' : 'Selecciona una obra.');
      const {data, error: workError} = await supabase.from('obras').select('*').eq('empresa', company).eq('id', work.id).single();
      if (workError) throw workError;
      const chargeWork = {...data, tipo_obra: data.tipo_obra || data.tipo || ''};
      if (data.centro_gestion_id) {
        const center = await supabase.from('facturacion_centros_gestion').select('codigo').eq('empresa', company).eq('id', data.centro_gestion_id).maybeSingle();
        if (!center.error && center.data) chargeWork.centro_costo = center.data.codigo;
      }
      const loaded = await readWorkChargeData(supabase, {company, work: {...chargeWork, ...(restore?.work || {})}, from: f, through: t, equipment});
      const first = buildWorkCharge({...loaded, today});
      setRaw(loaded);
      // Al reabrir un cargo guardado se vuelven a aplicar sus decisiones sobre los datos de hoy.
      if (restore) { setChoices(restore.choices || {}); setEdits(restore.edits || {}); setSkips(restore.skips || {}); }
      setStep(restore?.step || (first.unreported.some(u => !u.config) ? 1 : chargeDecisions(first, {}).pending || first.skipped.some(x => !x.settled) ? 2 : 3));
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  const consult = e => { e.preventDefault(); load(workId, from, through); };
  const saveDependencies = async () => {
    setNotice('');
    const rows = report.unreported.filter(u => u.config).map(u => ({empresa: company, obra_id: raw.work.id, equipo_id: Number(u.equipmentId), modo: u.config.mode, equipo_principal_id: u.config.mode === 'depende' ? Number(u.config.principalId) : null, actualizado_at: new Date().toISOString()}));
    if (saveForWork && raw.dependenciesAvailable && rows.length) {
      setBusy(true);
      const {error: saveError} = await supabase.from('maquinaria_dependencias_cobro').upsert(rows, {onConflict: 'empresa,obra_id,equipo_id'});
      setBusy(false);
      setNotice(saveError ? `No se pudo guardar para la obra (${saveError.message}). Lo que elegiste vale solo para este documento.` : 'Guardado para la obra: no se volverá a preguntar por estos equipos.');
    }
    setStep(decisionsPending ? 2 : 3);
  };
  const logoBytes = async () => { if (company !== 'EMINSG') return null; const response = await fetch(eminLogo); if (!response.ok) throw Error('No se pudo cargar el logo del tarifario.'); return response.arrayBuffer(); };
  const saveFile = (bytes, work, f, t) => {
    const url = URL.createObjectURL(new Blob([bytes], {type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
    const a = document.createElement('a'); a.href = url; a.download = `Cargo_a_obra_${String(work).replace(/[^\p{L}\p{N}_-]/gu, '_')}_${f}_${t}.xlsx`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000);
  };
  const currentUser = async () => { try { const {data} = await supabase.auth.getSession(), user = data?.session?.user; return {id: user?.id || null, name: user?.user_metadata?.full_name || user?.user_metadata?.name || user?.email || ''}; } catch { return {id: null, name: ''}; } };
  const adjustments = extra => ({choices, edits, skips, work: {centro_costo: raw.work.centro_costo || '', tipo_obra: raw.work.tipo_obra || ''}, ...extra});
  const store = async row => {
    const user = await currentUser(), previous = editing ? {...editing} : null, saved = await saveIssuedCharge(supabase, row, previous, user);
    if (saved.error) return saved;
    await addChargeEvent(supabase, {item: saved.item, previous, user});
    setIssued(old => ({...old, items: [saved.item, ...old.items.filter(x => x.id !== saved.item.id)]})); setHistory({}); setEditing(saved.item);
    return saved;
  };
  const download = async () => {
    if (!reviewed || openSkips.length || !report?.daily.length) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const bytes = await workChargeExcelBytes(reviewed, await logoBytes());
      // Siempre se intenta guardar: si no se pudo, se avisa en rojo junto con la descarga.
      const wasIssued = editing?.estado === 'emitido', saved = await store(issuedChargeRow({company, reviewed, adjustments: adjustments()}));
      if (saved.error) setError(`El Excel se descargó, pero este cargo NO quedó guardado en Emitidos (${saved.error}). Vuelve a emitirlo para que quede registrado.`);
      else { setIssued(old => ({...old, available: true})); setNotice(wasIssued ? 'Cambios guardados: el cargo emitido quedó actualizado.' : 'Cargo guardado en Emitidos, con sus montos tal como se emitió.'); }
      saveFile(bytes, report.work.nombre, from, through);
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  const saveDraft = async () => {
    setBusy(true); setError(''); setNotice('');
    try {
      const saved = await store(draftChargeRow({company, work: raw.work, from: report.from, through: report.through, total: partial, adjustments: adjustments({step})}));
      setNotice(saved.error ? `No se pudo guardar el borrador (${saved.error}).` : 'Borrador guardado. Lo encuentras en Emitidos para seguir después.');
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  const openIssued = async item => {
    setBusy(true); setError(''); setRemoving(null);
    try {
      const data = await readIssuedCharge(supabase, company, item.id);
      setWorkId(String(data.obra_id)); setFrom(data.desde); setThrough(data.hasta); setEditing(item); setView('nuevo');
      await load(String(data.obra_id), data.desde, data.hasta, {...(data.ajustes || {}), step: data.estado === 'borrador' ? data.ajustes?.step : 3});
    } catch (e) { setError(e.message); setBusy(false); }
  };
  const downloadIssued = async item => {
    setBusy(true); setError('');
    try { const data = await readIssuedCharge(supabase, company, item.id); saveFile(await workChargeExcelBytes(data.documento, await logoBytes()), data.obra_nombre, data.desde, data.hasta); }
    catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  const removeIssued = async item => {
    setBusy(true); setError('');
    try { await deleteIssuedCharge(supabase, company, item.id); setIssued(old => ({...old, items: old.items.filter(x => x.id !== item.id)})); if (editing?.id === item.id) setEditing(null); setRemoving(null); }
    catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  const toggleHistory = async item => {
    if (history[item.id]) { setHistory(old => ({...old, [item.id]: null})); return; }
    try { const events = await listChargeEvents(supabase, company, item.id); setHistory(old => ({...old, [item.id]: events})); } catch (e) { setError(e.message); }
  };
  const duplicates = report && issued.available ? overlappingCharges(issued.items, raw.work.id, report.from, report.through, editing?.id) : [];

  const tag = (text, rented) => <span className={`ml-2 inline-block rounded-lg px-2 py-0.5 text-[11px] font-bold ${rented ? 'bg-indigo-50 text-indigo-800' : 'bg-slate-100 text-slate-700'}`}>{text}</span>;
  const stepButton = (n, label, count, warn) => <button type="button" onClick={() => setStep(n)} aria-current={step === n ? 'step' : undefined}
    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-bold ${step === n ? 'border-indigo-200 bg-indigo-50 text-primary' : 'border-slate-200 bg-slate-50 text-slate-500'}`}>
    <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] ${step === n ? 'bg-primary text-white' : 'bg-slate-200 text-slate-600'}`}>{n}</span>{label}
    <span className={`rounded-lg px-2 py-0.5 text-xs ${warn ? 'bg-amber-100 text-amber-900' : 'bg-slate-100 text-slate-600'}`}>{count}</span></button>;

  const unreportedStep = () => <section aria-label="Equipos sin reporte" className="space-y-3">
    {!report.unreported.length ? <p role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">Todos los equipos asignados a la obra tienen reportes en el período.</p> : <>
      <div><h4 className="font-black text-slate-900">{report.unreported.length} equipos y aditamentos asignados a la obra no tienen reportes en el período</h4>
        <p className="mt-1 text-sm text-slate-500">Indica de qué equipo depende cada uno: se cobra los mismos días que trabajó ese equipo. {raw.dependenciesAvailable ? 'Se guarda para esta obra y no se vuelve a preguntar.' : 'Vale para este documento.'}</p></div>
      <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200">{report.unreported.map(u => {
        const value = !u.config ? '' : u.config.mode === 'depende' ? u.config.principalId : 'none';
        const principal = report.principalOptions.find(o => o.equipmentId === u.config?.principalId);
        return <li key={u.equipmentId} className="grid gap-2 p-3 sm:grid-cols-[1.2fr_15rem_1fr] sm:items-center sm:gap-4">
          <div className="min-w-0"><p className="text-sm font-black text-slate-900">{u.code} · <span className="font-bold">{u.description}</span></p>
            <p className="text-xs text-slate-500">{u.rate === null ? <b className="text-amber-800">{u.warning}</b> : u.rate === 0 ? <b className="text-amber-800">Tarifa $0</b> : `${money(u.rate)} por día`} · {u.businessDays} {u.businessDays === 1 ? 'día hábil' : 'días hábiles'} en la obra</p>
            {u.sharedWorkIds.length > 0 && <p className="text-xs font-bold text-amber-800">También asignado a {u.sharedWorkIds.map(workName).join(', ')}: revisa Equipos compartidos.</p>}</div>
          <select aria-label={`Depende de ${u.code}`} disabled={busy} value={value} onChange={e => choose(u.equipmentId, e.target.value)} className={`${field} font-bold ${value === '' ? 'border-dashed text-slate-500' : 'border-indigo-200 bg-indigo-50/40'}`}>
            <option value="">Elige el equipo</option>
            {report.principalOptions.map(o => <option key={o.equipmentId} value={o.equipmentId}>{o.code} · {o.description}{o.rented ? ' (arrendado)' : ''}</option>)}
            {u.config?.mode === 'depende' && !principal && <option value={u.config.principalId}>{equipment.find(e => String(e.id) === u.config.principalId)?.patente || 'Equipo guardado'} · sin reportes en el período</option>}
            <option value="none">No depende de ninguno</option></select>
          <div className="text-sm">{!u.config ? <span className="text-slate-500">Sin definir</span> : u.config.mode === 'depende' ? <>
              <p className="font-bold text-emerald-700">{u.chargedDays} {u.chargedDays === 1 ? 'día' : 'días'}, los que trabajó {principal?.code || 'su equipo'}</p>
              {u.config.source === 'horometro' && <p className="text-xs text-slate-500">Ya estaba enlazado por horómetro</p>}</> : <>
              <div role="group" aria-label={`Cobro de ${u.code}`} className="flex flex-wrap gap-1.5">
                <button type="button" disabled={busy} aria-pressed={u.config.mode === 'habiles'} className={chip(u.config.mode === 'habiles')} onClick={() => setChoices(old => ({...old, [u.equipmentId]: {mode: 'habiles', principalId: null}}))}>Cobrar días hábiles</button>
                <button type="button" disabled={busy} aria-pressed={u.config.mode === 'no_cobrar'} className={chip(u.config.mode === 'no_cobrar')} onClick={() => setChoices(old => ({...old, [u.equipmentId]: {mode: 'no_cobrar', principalId: null}}))}>No cobrar</button></div></>}</div>
        </li>; })}</ul></>}
  </section>;

  const decisionCard = (key, red, title, badge, lines, control) => <li key={key} className={`grid gap-3 rounded-2xl border border-slate-200 border-l-4 p-4 sm:grid-cols-[1fr_auto] sm:items-center ${red ? 'border-l-red-600' : 'border-l-amber-500'}`}>
    <div className="min-w-0"><p className="text-sm font-black text-slate-900">{title}{badge}</p>{lines}</div><div className="sm:text-right">{control}</div></li>;
  const decisionsStep = () => <section aria-label="Por decidir" className="space-y-3">
    {openSkips.length > 1 && <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-indigo-100 bg-indigo-50 p-3 text-sm"><span>{openSkips.length} equipos tienen días hábiles sin reporte. La sugerencia es no cobrarlos.</span>
      <button type="button" disabled={busy} className="rounded-xl bg-primary px-3 py-2 text-xs font-bold text-white" onClick={() => setSkips(old => ({...old, ...Object.fromEntries(openSkips.map(x => [x.equipmentId, {dates: [], done: true}]))}))}>Aceptar todas las sugerencias</button></div>}
    {!decisions.rates.length && !decisions.conflicts.length && !decisions.failures.length && !report.skipped.length ? <p role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">Nada por decidir: todos los días se calcularon solos.</p> :
    <ul className="space-y-3">
      {report.skipped.map(item => { const choice = skips[item.equipmentId] || {dates: [], done: false}, done = skipDone(item), noted = item.dates.filter(d => item.notes[d]);
        const dayKey = date => `${item.equipmentId}:${date}`, payOf = date => flip(edits[dayKey(date)]?.discount ?? 0);
        // Al desmarcar un día se borra también el porcentaje que se le había elegido.
        const toggle = date => { if (choice.dates.includes(date)) setEdits(old => { const {discount: _d, ...rest} = old[dayKey(date)] || {}; return {...old, [dayKey(date)]: rest}; });
          setSkips(old => { const cur = old[item.equipmentId]?.dates || []; return {...old, [item.equipmentId]: {done: false, dates: cur.includes(date) ? cur.filter(d => d !== date) : [...cur, date].sort()}}; }); };
        const setPay = (date, value) => setEdits(old => ({...old, [dayKey(date)]: {...old[dayKey(date)], discount: flip(value)}}));
        const label = date => `${shortDate(date)}${payOf(date) !== 100 && payOf(date) !== '' ? ` (${payOf(date)}%)` : ''}`;
        return decisionCard(`skip:${item.equipmentId}`, false, `${item.code} · ${item.description}`, null,
          <><p className="mt-1 text-sm font-bold text-amber-800">{item.dates.length} {item.dates.length === 1 ? 'día hábil sin reporte' : 'días hábiles sin reporte'} · sugerencia: no cobrar</p>
            <div role="group" aria-label={`Días sin reporte ${item.code}`} className="mt-2 flex flex-wrap gap-1.5">{item.dates.map(date => <button key={date} type="button" disabled={busy} aria-pressed={choice.dates.includes(date)} title={item.notes[date] || ''} className={chip(choice.dates.includes(date))} onClick={() => toggle(date)}>{shortDate(date)}{item.notes[date] ? ' *' : ''}</button>)}</div>
            <p className="mt-1 text-xs text-slate-600">{done ? (choice.dates.length ? `Se cobran: ${choice.dates.map(label).join(', ')}.` : item.settled && !choice.done ? 'Ya están marcados sin uso en Costos de la obra: no se cobran.' : 'No se cobra ninguno.') + ' Puedes marcar un día para cobrarlo.' : 'Marca los días que sí quieres cobrar.'}</p>
            {choice.dates.length > 0 && <ul className="mt-2 space-y-1.5">{choice.dates.map(date => { const pay = payOf(date), other = drafts[`skipPay:${dayKey(date)}`] || !PAY_OPTIONS.includes(pay);
              return <li key={date} className="flex flex-wrap items-center gap-1.5 text-xs"><b className="w-24 capitalize">{shortDate(date)}</b><span className="text-slate-500">a cobrar</span>
                <span role="group" aria-label={`A cobrar ${item.code} ${date}`} className="flex flex-wrap items-center gap-1.5">
                  {PAY_OPTIONS.map(n => <button key={n} type="button" disabled={busy} aria-pressed={!other && pay === n} className={chip(!other && pay === n)} onClick={() => { setDrafts(old => ({...old, [`skipPay:${dayKey(date)}`]: false})); setPay(date, n); }}>{n}%</button>)}
                  <button type="button" disabled={busy} aria-pressed={!!other} className={chip(!!other)} onClick={() => setDrafts(old => ({...old, [`skipPay:${dayKey(date)}`]: true}))}>Otro</button>
                  {other && <input aria-label={`Otro porcentaje ${item.code} ${date}`} type="number" min="0" max="100" step="1" disabled={busy} className={`${field} w-24`} value={pay} onChange={e => setPay(date, e.target.value)}/>}</span></li>; })}</ul>}
            {noted.length > 0 && <ul className="mt-2 space-y-0.5 text-xs text-slate-500">{noted.map(date => <li key={date}>* <b className="capitalize">{shortDate(date)}</b>: {item.notes[date]}</li>)}</ul>}</>,
          done ? <span className="text-xs font-bold text-emerald-700">Revisado</span>
            : <button type="button" disabled={busy} aria-label={`Aceptar días sin reporte ${item.code}`} className="rounded-xl bg-primary px-3 py-2 text-sm font-bold text-white" onClick={() => setSkips(old => ({...old, [item.equipmentId]: {dates: choice.dates, done: true}}))}>{choice.dates.length ? `Cobrar ${choice.dates.length} ${choice.dates.length === 1 ? 'día' : 'días'}` : 'No cobrar ninguno'}</button>); })}
      {decisions.rates.map(item => decisionCard(`rate:${item.equipmentId}`, false, `${item.code} · ${item.description}`, null,
        <><p className="text-xs text-slate-500">{item.days.length} {item.days.length === 1 ? 'día' : 'días'} · {item.days.reduce((s, d) => s + d.hours, 0).toLocaleString('es-CL')} h</p><p className="mt-1 text-sm font-bold text-amber-800">{item.warning || 'Falta tarifa diaria en CLP'}</p></>,
        item.resolved ? <p className="text-sm"><b>{money(Number(edits[keyOf(item.days[0])].rate))}</b> por día · <button type="button" className="font-bold text-primary" onClick={() => clearRate(item)}>Cambiar</button></p> :
        <form className="flex items-end gap-2 sm:justify-end" onSubmit={e => { e.preventDefault(); applyRate(item); }}><label className="text-xs text-slate-500">Tarifa diaria CLP, una vez para {item.days.length === 1 ? 'el día' : `los ${item.days.length} días`}
          <input aria-label={`Tarifa diaria ${item.code}`} inputMode="decimal" disabled={busy} className={`${field} mt-1 w-44`} placeholder="Escribe la tarifa" value={drafts[`rate:${item.equipmentId}`] || ''} onChange={e => setDrafts(old => ({...old, [`rate:${item.equipmentId}`]: e.target.value}))}/></label>
          <button disabled={busy} className="rounded-xl bg-primary px-3 py-2 text-sm font-bold text-white">Aplicar</button></form>))}
      {decisions.failures.map(({day}) => { const edit = edits[keyOf(day)] || {}, preview = previews.get(keyOf(day)), custom = edit.confirmed && !DISCOUNTS.includes(Number(edit.discount || 0)) || drafts[`other:${keyOf(day)}`];
        return decisionCard(`failure:${keyOf(day)}`, true, `${day.code} · ${day.description}`, null,
          <><p className="text-xs text-slate-500">{shortDate(day.date)} · {day.hours.toLocaleString('es-CL')} h trabajadas{preview.rate !== null && ` · tarifa ${money(preview.rate)}`}</p><p className="mt-1 whitespace-pre-line text-sm font-bold text-red-700">Falla: {day.comments} · detuvo el equipo</p></>,
          <><p className="mb-1 text-xs text-slate-500">A cobrar ese día</p><div role="group" aria-label={`A cobrar ${day.code} ${day.date}`} className="flex flex-wrap gap-1.5 sm:justify-end">
            {DISCOUNTS.map(n => <button key={n} type="button" disabled={busy} aria-pressed={!!edit.confirmed && !custom && Number(edit.discount || 0) === n} className={chip(!!edit.confirmed && !custom && Number(edit.discount || 0) === n)} onClick={() => { setDrafts(old => ({...old, [`other:${keyOf(day)}`]: false})); setDay(day, {discount: n, confirmed: true}); }}>{100 - n}%</button>)}
            <button type="button" disabled={busy} aria-pressed={!!custom} className={chip(!!custom)} onClick={() => setDrafts(old => ({...old, [`other:${keyOf(day)}`]: true}))}>Otro</button></div>
            {custom && <label className="mt-2 inline-flex items-center gap-2 text-xs text-slate-500">Porcentaje a cobrar<input aria-label={`Otro a cobrar ${day.code} ${day.date}`} type="number" min="0" max="100" step="0.01" className={`${field} w-24`} value={edit.confirmed ? flip(edit.discount) : ''} onChange={e => setDay(day, {discount: flip(e.target.value), confirmed: e.target.value !== ''})}/></label>}
            {edit.confirmed && !preview.pending && <p className="mt-2 text-sm"><b className="text-base">{money(preview.amount)}</b> <span className="text-xs text-slate-500">cargo neto</span></p>}</>); })}
      {decisions.conflicts.map(({day}) => { const edit = edits[keyOf(day)] || {}, other = drafts[`other:${keyOf(day)}`];
        return decisionCard(`conflict:${keyOf(day)}`, false, `${day.code} · ${day.description}`, null,
          <><p className="text-xs text-slate-500">{shortDate(day.date)} · {day.hours.toLocaleString('es-CL')} h trabajadas · {day.reports.length} reportes</p><p className="mt-1 text-sm font-bold text-amber-800">Los reportes del día guardaron tarifas distintas</p></>,
          <><p className="mb-1 text-xs text-slate-500">¿Cuál tarifa vale ese día?</p><div role="group" aria-label={`Tarifa ${day.code} ${day.date}`} className="flex flex-wrap gap-1.5 sm:justify-end">
            {day.rateOptions.map(n => <button key={n} type="button" disabled={busy} aria-pressed={!other && Number(edit.rate) === n} className={chip(!other && Number(edit.rate) === n)} onClick={() => { setDrafts(old => ({...old, [`other:${keyOf(day)}`]: false})); setDay(day, {rate: String(n), reason: CONFLICT_REASON}); }}>{money(n)}</button>)}
            <button type="button" disabled={busy} aria-pressed={!!other} className={chip(!!other)} onClick={() => setDrafts(old => ({...old, [`other:${keyOf(day)}`]: true}))}>Otra</button></div>
            {other && <input aria-label={`Otra tarifa ${day.code} ${day.date}`} type="number" min="0" className={`${field} mt-2 w-40 sm:ml-auto`} value={edit.rate ?? ''} onChange={e => setDay(day, {rate: e.target.value, reason: RATE_REASON})}/>}</>); })}
    </ul>}
    <p className="text-xs text-slate-500">Los demás días no tienen nada que revisar. Están en Listos, por si quieres mirarlos o ajustar alguno.</p>
  </section>;

  const adjustPanel = (day, preview, dependents) => { const edit = edits[keyOf(day)] || {}, pay = flip(edit.discount ?? 0), other = drafts[`pay:${keyOf(day)}`];
    const setPay = value => setDay(day, {discount: flip(value), ...(day.failureDecision ? {confirmed: true} : {})});
    return <div className="grid gap-3 bg-slate-50 p-3 text-xs sm:grid-cols-2">
      {day.fraction > 0 && <div><p className="font-bold">A cobrar este día</p>
        <div role="group" aria-label={`A cobrar ${keyOf(day)}`} className="mt-1 flex flex-wrap items-center gap-1.5">
          {DISCOUNTS.map(n => <button key={n} type="button" disabled={busy} aria-pressed={!other && pay === 100 - n} className={chip(!other && pay === 100 - n)} onClick={() => { setDrafts(old => ({...old, [`pay:${keyOf(day)}`]: false})); setPay(100 - n); }}>{100 - n}%</button>)}
          <button type="button" disabled={busy} aria-pressed={!!other} className={chip(!!other)} onClick={() => setDrafts(old => ({...old, [`pay:${keyOf(day)}`]: true}))}>Otro</button>
          {other && <input aria-label={`Otro porcentaje ${keyOf(day)}`} type="number" min="0" max="100" step="1" disabled={busy} className={`${field} w-24`} value={pay} onChange={e => setPay(e.target.value)}/>}</div>
        <p className="mt-1 text-slate-500">{preview.rate === null ? 'Falta la tarifa: se escribe en Por decidir.' : `${pay}% de ${money(preview.rate)} = ${money(preview.amount)}`}{dependents.length ? ` · vale también para ${dependents.map(d => d.code).join(', ')}` : ''}</p></div>}
      <label className="font-bold">Comentario<input aria-label={`Comentarios ${keyOf(day)}`} disabled={busy} className={`${field} mt-1`} value={edit.comments ?? day.comments} onChange={e => setDay(day, {comments: e.target.value})}/></label>
    </div>; };
  const dayNote = (day, preview) => day.failureDecision ? `Falla: ${day.comments}${preview.pending ? ' · falta decidir cuánto cobrar' : ` · se cobra ${flip(preview.discount)}%`}`
    : day.hasFailure ? `Falla: ${day.comments}${day.failureNote ? ` · ${day.failureNote}` : ''}${preview.discount ? ` · se cobra ${flip(preview.discount)}%` : ''}`
    : day.fraction === 0 ? 'Reporte con 0 horas: sin cobro' : `${day.source !== 'reporte' ? day.comments : preview.rate === null ? 'Falta la tarifa' : 'Sin novedades'}${preview.discount ? ` · se cobra ${flip(preview.discount)}%` : ''}`;
  const readyStep = () => <section aria-label="Listos" className="space-y-3">
    <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
      <span><i className="mr-1 inline-block h-3 w-2.5 rounded-sm bg-emerald-300 align-middle"/>Día cargado</span><span><i className="mr-1 inline-block h-3 w-2.5 rounded-sm bg-emerald-300 align-middle ring-2 ring-inset ring-red-600"/>Con falla</span>
      <span><i className="mr-1 inline-block h-3 w-2.5 rounded-sm border-2 border-yellow-400 bg-emerald-300 align-middle"/>Menos de 5 horas reportadas</span>
      <span><i className="mr-1 inline-block h-3 w-2.5 rounded-sm bg-amber-400 align-middle"/>Por decidir</span><span><i className="mr-1 inline-block h-3 w-2.5 rounded-sm border border-dashed border-slate-400 align-middle"/>0 horas, sin cobro</span>
      <span><i className="mr-1 inline-block h-3 w-2.5 rounded-sm bg-slate-200 align-middle"/>Sin cargo</span><span className="sm:ml-auto">Mayor monto primero</span></p>
    {!groups.length && <p role="status" className="py-5 text-center text-slate-500">No hay días para cobrar en esta obra y período.</p>}
    {groups.map(g => { const byDate = new Map(g.days.map(d => [d.date, d])), count = g.days.filter(d => d.fraction > 0).length, rates = [...new Set(g.days.map(d => previews.get(keyOf(d)).rate).filter(r => r !== null))];
      const failures = g.days.filter(d => d.hasFailure).length, pending = g.days.filter(d => previews.get(keyOf(d)).pending).length + g.dependents.reduce((s, d) => s + d.pending, 0), shown = open[g.equipmentId];
      return <article key={g.equipmentId} className="rounded-2xl border border-slate-200">
        <div className="flex flex-wrap items-center justify-between gap-3 p-4"><div className="min-w-0">
          <p className="text-sm font-black text-slate-900">{g.code} · {g.description}{!g.own && tag('Sin reporte propio', true)}</p>
          <p className="text-xs text-slate-500">{count} {count === 1 ? 'día' : 'días'}{rates.length === 1 ? ` · ${money(rates[0])} por día` : rates.length > 1 ? ' · varias tarifas' : ''}{failures ? ` · ${failures} con falla` : ''}{pending ? <b className="text-amber-800"> · {pending} por decidir</b> : ''}</p>
          {strip.length <= 62 && <div className="mt-2 flex flex-wrap gap-0.5" aria-hidden="true">{strip.map(date => { const d = byDate.get(date), p = d && previews.get(keyOf(d));
            return <i key={date} title={date.split('-').reverse().join('/')} className={`h-5 w-2.5 rounded-sm ${!d ? 'bg-slate-200' : d.fraction === 0 ? 'border border-dashed border-slate-400' : p.pending ? 'bg-amber-400' : 'bg-emerald-300'} ${d?.hasFailure ? 'ring-2 ring-inset ring-red-600' : ''} ${short(d) ? 'border-2 border-yellow-400' : ''}`}/>; })}</div>}
          {g.dependents.length > 0 && <p className="mt-2 text-xs text-slate-600">Incluye {g.dependents.map(d => `${d.code} (${d.days.length} ${d.days.length === 1 ? 'día' : 'días'}, ${money(d.amount)})`).join(' y ')}, que {g.dependents.length === 1 ? 'depende' : 'dependen'} de este equipo. {g.code} solo: {money(g.ownAmount)}.</p>}</div>
          <div className="flex items-center gap-3"><b className="text-base">{money(g.amount)}</b><button type="button" aria-expanded={!!shown} aria-label={`${shown ? 'Ocultar' : 'Ver'} días ${g.code}`} className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold" onClick={() => setOpen(old => ({...old, [g.equipmentId]: !shown}))}>{shown ? 'Ocultar días' : 'Ver días'}</button></div></div>
        {shown && <ul className="divide-y divide-slate-100 border-t border-slate-200">{g.days.map(day => { const preview = previews.get(keyOf(day)), isOpen = adjusting === keyOf(day);
          return <li key={day.date} className={day.hasFailure ? 'bg-red-50/60' : ''}><div className="grid grid-cols-[6.5rem_3rem_1fr_auto] items-center gap-2 px-4 py-2 text-xs sm:grid-cols-[8rem_4rem_1fr_5rem_6rem]">
            <b className="capitalize">{shortDate(day.date)}</b><span>{day.source === 'reporte' ? <span title={short(day) ? 'Menos de 5 horas reportadas' : undefined} className={short(day) ? 'rounded-md border-2 border-yellow-400 px-1 py-0.5' : ''}>{day.hours.toLocaleString('es-CL')} h</span> : '—'}</span>
            <span className={`whitespace-pre-line ${day.hasFailure ? 'font-bold text-red-700' : preview.pending ? 'font-bold text-amber-800' : 'text-slate-500'}`}>{dayNote(day, preview)}{edits[keyOf(day)]?.reason && edits[keyOf(day)]?.rate !== undefined && Number(edits[keyOf(day)].rate) !== day.rate ? ` · ${edits[keyOf(day)].reason}` : ''}</span>
            <button type="button" aria-expanded={isOpen} aria-label={`Ajustar ${keyOf(day)}`} className="order-last col-span-4 text-left font-bold text-primary sm:order-none sm:col-span-1" onClick={() => setAdjusting(isOpen ? '' : keyOf(day))}>{isOpen ? 'Cerrar' : 'Ajustar'}</button>
            <b className="text-right">{day.fraction === 0 ? '—' : preview.pending ? 'Por decidir' : money(preview.amount)}</b></div>
            {isOpen && adjustPanel(day, preview, g.dependents.filter(d => d.days.some(x => x.date === day.date)))}</li>; })}</ul>}
      </article>; })}
  </section>;

  const small = 'rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold disabled:opacity-40';
  const issuedList = () => <section aria-label="Cargos emitidos" className="space-y-3">
    {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {!issued.items.length ? <p role="status" className="rounded-2xl border border-slate-200 p-6 text-center text-sm text-slate-500">Todavía no hay cargos guardados. Al emitir un cargo queda aquí, con sus montos tal como se emitió.</p>
      : <ul className="space-y-2">{issued.items.map(item => { const draft = item.estado === 'borrador', events = history[item.id];
        return <li key={item.id} className="rounded-2xl border border-slate-200 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3"><div className="min-w-0">
            <p className="text-sm font-black text-slate-900">{item.obra_nombre}<span className={`ml-2 inline-block rounded-lg px-2 py-0.5 text-[11px] font-bold ${draft ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-900'}`}>{draft ? 'Borrador' : 'Emitido'}</span></p>
            <p className="text-xs text-slate-500">{labelDate(item.desde)} al {labelDate(item.hasta)} · {draft ? 'Guardado' : 'Emitido'} el {stamp(item.emitido_at)}{item.emitido_por_nombre ? ` por ${item.emitido_por_nombre}` : ''}{item.actualizado_at ? ` · última edición ${stamp(item.actualizado_at)}${item.actualizado_por_nombre ? ` por ${item.actualizado_por_nombre}` : ''}` : ''}</p></div>
            <div className="flex flex-wrap items-center gap-2"><b className="mr-1 text-base">{money(item.total)}{draft ? <span className="ml-1 text-xs font-bold text-slate-500">parcial</span> : ''}</b>
              {removing === item.id ? <><span className="text-xs font-bold text-red-800">¿Eliminar este {draft ? 'borrador' : 'cargo'}?</span>
                <button type="button" disabled={busy} aria-label={`Confirmar eliminar cargo ${item.id}`} className="rounded-xl bg-red-700 px-3 py-1.5 text-xs font-bold text-white" onClick={() => removeIssued(item)}>Sí, eliminar</button>
                <button type="button" disabled={busy} className={small} onClick={() => setRemoving(null)}>No</button></>
              : <>{!draft && <button type="button" disabled={busy} aria-label={`Descargar cargo ${item.id}`} className={small} onClick={() => downloadIssued(item)}>Descargar</button>}
                <button type="button" disabled={busy} aria-label={`${draft ? 'Continuar' : 'Editar'} cargo ${item.id}`} className={small} onClick={() => openIssued(item)}>{draft ? 'Continuar' : 'Revisar o editar'}</button>
                <button type="button" disabled={busy} aria-expanded={!!events} aria-label={`Historial cargo ${item.id}`} className={small} onClick={() => toggleHistory(item)}>Historial</button>
                <button type="button" disabled={busy} aria-label={`Eliminar cargo ${item.id}`} className={`${small} text-red-800`} onClick={() => setRemoving(item.id)}>Eliminar</button></>}</div></div>
          {events && <ul className="mt-3 space-y-1 border-t border-slate-100 pt-3 text-xs text-slate-600">{!events.length && <li>Sin movimientos registrados.</li>}
            {events.map(ev => <li key={ev.id}><b>{stamp(ev.creado_at)}</b> · {ev.autor_nombre || 'Sin nombre'} · {EVENT_LABEL[ev.tipo] || ev.tipo}{ev.total !== null && ev.total !== undefined ? ` · ${money(ev.total)}` : ''}{ev.detalle ? ` · ${ev.detalle}` : ''}</li>)}</ul>}
        </li>; })}</ul>}
    <p className="text-xs text-slate-500">Un cargo emitido conserva sus montos aunque después cambien reportes o tarifas. Al editarlo se recalcula con los datos de hoy y te muestra la diferencia antes de volver a emitir.</p>
  </section>;

  // Página completa dentro de Maquinaria (antes era una ventana encima de la lista).
  return <section aria-labelledby="work-charge-title" className="space-y-4">
    <div className="space-y-4">
      <header className="flex items-start justify-between gap-4"><div><h3 id="work-charge-title" className="text-lg font-black text-slate-900">Cargo a obra · Tarifario de equipos</h3><p className="mt-1 text-sm text-slate-500">Solo equipos propios. La plataforma calcula el cargo y tú resuelves lo que necesita una decisión.</p></div><button type="button" onClick={onClose} disabled={busy} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-700">← Volver a Asignación de equipos</button></header>
      {issued.available && <nav aria-label="Cargos" className="flex flex-wrap gap-2">
        {[['nuevo', editing ? (editing.estado === 'borrador' ? 'Borrador en curso' : 'Editando cargo') : 'Nuevo cargo'], ['emitidos', `Emitidos y borradores (${issued.items.length})`]].map(([id, label]) => <button key={id} type="button" disabled={busy} aria-current={view === id ? 'page' : undefined} className={`rounded-xl border px-3 py-2 text-sm font-bold ${view === id ? 'border-primary bg-primary text-white' : 'border-slate-300 bg-white text-slate-700'}`} onClick={() => { setView(id); setError(''); }}>{label}</button>)}</nav>}
      {view === 'emitidos' ? issuedList() : <>
      <form onSubmit={consult} className="grid items-end gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-4">
        <label className="text-xs font-bold">Obra<select required disabled={busy} className={`${field} mt-1`} value={workId} onChange={e => { invalidate(); setEditing(null); setWorkId(e.target.value); }}><option value="">Selecciona una obra</option>{works.map(w => <option key={w.id} value={w.id}>{w.nombre}</option>)}</select></label>
        <label className="text-xs font-bold">Desde<input required disabled={busy} type="date" value={from} max={through} className={`${field} mt-1`} onChange={e => { invalidate(); setEditing(null); setFrom(e.target.value); }}/></label>
        <label className="text-xs font-bold">Hasta<input required disabled={busy} type="date" value={through} min={from} className={`${field} mt-1`} onChange={e => { invalidate(); setEditing(null); setThrough(e.target.value); }}/></label>
        <button disabled={busy} className="rounded-xl bg-primary px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{busy && !report ? 'Consultando…' : report ? 'Volver a consultar' : 'Consultar'}</button>
        {report && <><label className="text-xs font-bold sm:col-span-2">Centro de costo del documento<input className={`${field} mt-1`} disabled={busy} value={raw.work.centro_costo || ''} placeholder="Completa si no está informado" onChange={e => setRaw(r => ({...r, work: {...r.work, centro_costo: e.target.value}}))}/></label>
          <label className="text-xs font-bold sm:col-span-2">Tipo de obra<input className={`${field} mt-1`} disabled={busy} value={raw.work.tipo_obra || ''} onChange={e => setRaw(r => ({...r, work: {...r.work, tipo_obra: e.target.value}}))}/></label></>}
      </form>
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {report && <>
        <div className="rounded-2xl border border-slate-200 p-4" aria-label="Resumen del cargo">
          <div className="flex flex-wrap items-end justify-between gap-2"><div><p className="text-xs text-slate-500">Cargo del período</p><p className="text-2xl font-black tracking-tight text-slate-900">{money(reviewed ? reviewed.total : partial)}{pendingTotal > 0 && <span className="ml-2 text-sm font-bold tracking-normal text-slate-500">+ {pendingTotal} por decidir</span>}</p></div>
            <p className="text-sm font-bold">{pendingTotal ? `${charged.length - pendingDays} de ${charged.length} días listos` : 'Todo resuelto'}</p></div>
          <div className="my-3 h-2.5 overflow-hidden rounded-full bg-amber-400"><div className="h-full bg-emerald-500" style={{width: `${charged.length ? 100 * (charged.length - pendingDays) / charged.length : 100}%`}}/></div>
          <p className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-slate-600"><span><b>{report.reports}</b> reportes</span><span><b>{report.hours.toLocaleString('es-CL')}</b> horas reales</span><span><b>{report.equivalentDays}</b> días a cobrar</span>
            {report.daily.length - charged.length > 0 && <span><b>{report.daily.length - charged.length}</b> con 0 horas, sin cobro</span>}</p></div>
        <nav aria-label="Pasos del cargo" className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
          {stepButton(1, 'Sin reporte', undefinedCount ? `${undefinedCount} por definir` : `${report.unreported.length} equipos`, undefinedCount > 0)}
          {stepButton(2, 'Por decidir', decisionsPending, decisionsPending > 0)}
          {stepButton(3, 'Listos', `${groups.length} equipos`, false)}</nav>
        {report.excludedRented.length > 0 && <p className="text-xs text-slate-500">Arrendados fuera de este documento: {report.excludedRented.map(e => e.code).join(', ')}. Se cargan solos en Costos de la obra.</p>}
        {editing && <p role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50 p-3 text-sm text-slate-800"><span>{editing.estado === 'borrador' ? `Sigues el borrador guardado el ${stamp(editing.actualizado_at || editing.emitido_at)}.` : <>Estás editando el cargo emitido el {stamp(editing.emitido_at)} por <b>{money(editing.total)}</b>.{reviewed && reviewed.total !== Number(editing.total) ? <b className="text-amber-800"> Con los datos y ajustes de hoy da {money(reviewed.total)}.</b> : reviewed ? ' Con los datos de hoy da el mismo monto.' : ''} Al emitir se reemplaza.</>}</span>
          <button type="button" disabled={busy} className="font-bold text-primary" onClick={() => setEditing(null)}>Dejar de editar</button></p>}
        {duplicates.length > 0 && <p role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"><span>Esta obra ya tiene {duplicates.length === 1 ? 'un cargo emitido' : `${duplicates.length} cargos emitidos`} en este período: {duplicates.map(d => `${labelDate(d.desde)} al ${labelDate(d.hasta)} por ${money(d.total)}`).join('; ')}. Si emites, quedará otro cargo aparte.</span>
          <button type="button" disabled={busy} className="font-bold text-primary" onClick={() => openIssued(duplicates[0])}>Editar ese cargo</button></p>}
        {notice && <p role="status" className="rounded-xl bg-slate-100 p-3 text-sm text-slate-800">{notice}</p>}
        {step === 1 ? unreportedStep() : step === 2 ? decisionsStep() : readyStep()}
      </>}
      </>}
    </div>
    {report && view === 'nuevo' && <footer className="sticky bottom-2 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-200 bg-indigo-50 px-4 py-3 shadow-lg sm:px-6">
      <div className="min-w-0"><p role="status" className="text-sm font-black text-slate-900">{undefinedCount ? `Faltan ${undefinedCount} equipos sin reporte por definir` : decisionsPending ? `Faltan ${decisionsPending} ${decisionsPending === 1 ? 'decisión' : 'decisiones'} para emitir` : reviewed ? `Total ${money(reviewed.total)} · sin pendientes` : reviewError}</p>
        {step === 1 && report.unreported.length > 0 && raw.dependenciesAvailable ? <label className="mt-0.5 flex items-center gap-2 text-xs text-slate-600"><input type="checkbox" checked={saveForWork} disabled={busy} onChange={e => setSaveForWork(e.target.checked)}/>Guardar estas dependencias para toda la obra</label>
          : <p className="text-xs text-slate-500">{reviewed || undefinedCount || decisionsPending ? 'Los ajustes solo afectan este documento.' : ''}</p>}</div>
      <div className="flex flex-wrap gap-2">
        {step === 1 && report.unreported.length > 0 && <button type="button" disabled={busy} onClick={saveDependencies} className="rounded-xl border border-primary bg-white px-4 py-2.5 text-sm font-bold text-primary disabled:opacity-40">{undefinedCount ? 'Guardar lo definido y seguir' : 'Guardar y continuar'}</button>}
        {issued.available && editing?.estado !== 'emitido' && <button type="button" disabled={busy} onClick={saveDraft} className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 disabled:opacity-40">Guardar borrador</button>}
        <button type="button" onClick={download} disabled={busy || !reviewed || openSkips.length > 0 || !report.daily.length} className="rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-white disabled:opacity-40">{editing?.estado === 'emitido' ? 'Guardar cambios y descargar Excel' : 'Emitir y descargar Excel'}</button></div>
    </footer>}
  </section>;
}
