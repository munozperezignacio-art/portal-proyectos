import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, Pencil, Plus, Trash2, X } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { loadSpreadsheetEngine } from '../services/documentEngines.js';
import {
  STOPPAGE_ORIGINS, STOPPAGE_STATES, estimatedAmount, filterStoppages, minimumLabel, moneyTotals, rentalSnapshot,
  stoppageExportRows, stoppageMoney, stoppagePayload, summarizeStoppages, tariffLabel,
} from '../utils/rentalStoppages.js';

const TABLE = 'maquinaria_detenciones_arriendo';
const STATE_STYLE = {
  Pendiente: 'bg-amber-100 text-amber-900 border-amber-200',
  Presentada: 'bg-blue-100 text-blue-900 border-blue-200',
  Aceptada: 'bg-emerald-100 text-emerald-900 border-emerald-200',
  Rechazada: 'bg-slate-200 text-slate-700 border-slate-300',
};
const STATE_HELP = {
  Pendiente: 'Aún no se envía al proveedor.',
  Presentada: 'Enviada al proveedor, sin respuesta.',
  Aceptada: 'El proveedor aceptó un descuento.',
  Rechazada: 'El proveedor no aceptó descuento.',
};
const date = value => { const [y, m, d] = String(value || '').slice(0, 10).split('-'); return d ? `${d}-${m}-${y}` : ''; };
const hoursText = value => value === null || value === undefined || value === '' ? 'Horas por anotar' : `${Number(value).toLocaleString('es-CL')} h detenido`;
const input = 'mt-1 block w-full rounded-xl border border-slate-300 bg-white p-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none disabled:bg-slate-100';
const label = 'block text-xs font-bold text-slate-700';
const blank = { equipo_id: '', fecha: '', proveedor: '', motivo: '', horas_detenido: '', valor_hora: '', moneda: 'CLP', estado: 'Pendiente', monto_acordado: '', resolucion_detalle: '' };
const text = value => value === null || value === undefined ? '' : String(value);

export default function RentalStoppages({ company, userName = '', equipment = [], canEdit = false }) {
  const [rows, setRows] = useState([]), [loading, setLoading] = useState(true), [error, setError] = useState(''), [notice, setNotice] = useState('');
  const [filters, setFilters] = useState({ provider: '', month: '', state: '' });
  const [editing, setEditing] = useState(null), [form, setForm] = useState(blank), [formError, setFormError] = useState(''), [busy, setBusy] = useState(false), [removing, setRemoving] = useState(null);

  const load = useCallback(async () => {
    const { data, error: failure } = await supabase.from(TABLE).select('*').eq('empresa', company).order('fecha', { ascending: false });
    if (failure) {
      const missing = ['42P01', 'PGRST205'].includes(failure.code);
      throw Error(missing ? 'El registro de detenciones todavía no está habilitado en la base de datos.' : `No fue posible leer las detenciones: ${failure.message}`);
    }
    setRows(data || []);
  }, [company]);
  useEffect(() => {
    let active = true;
    load().catch(e => { if (active) setError(e.message); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [load]);

  const rented = useMemo(() => equipment.filter(e => e.tipo_activo === 'Arrendado').sort((a, b) => String(a.patente).localeCompare(String(b.patente), 'es', { numeric: true })), [equipment]);
  const providers = useMemo(() => [...new Set(rows.map(r => r.proveedor))].sort((a, b) => a.localeCompare(b, 'es')), [rows]);
  const visible = useMemo(() => filterStoppages(rows, filters), [rows, filters]);
  const summary = useMemo(() => summarizeStoppages(visible), [visible]);
  const isNew = editing === 'new';
  const draftAmount = estimatedAmount({ horas_detenido: String(form.horas_detenido).replace(',', '.'), valor_hora: String(form.valor_hora).replace(',', '.') });

  const open = row => {
    setFormError(''); setRemoving(null);
    if (row === 'new') { setForm(blank); setEditing('new'); return; }
    setForm({ ...blank, fecha: row.fecha, proveedor: row.proveedor, motivo: row.motivo, horas_detenido: text(row.horas_detenido), valor_hora: text(row.valor_hora), moneda: row.moneda, estado: row.estado, monto_acordado: text(row.monto_acordado), resolucion_detalle: row.resolucion_detalle || '' });
    setEditing(row);
  };
  const chooseEquipment = id => {
    const snapshot = rentalSnapshot(rented.find(e => String(e.id) === String(id)));
    setForm(f => ({ ...f, equipo_id: id, proveedor: snapshot.proveedor || f.proveedor, valor_hora: text(snapshot.valor_hora), moneda: snapshot.moneda || f.moneda }));
  };
  const save = async event => {
    event.preventDefault(); setFormError('');
    let payload;
    try { payload = stoppagePayload(form, { manual: isNew || editing.origen === 'manual' }); } catch (e) { setFormError(e.message); return; }
    if (['Aceptada', 'Rechazada'].includes(payload.estado)) payload.resuelto_por_nombre = userName || null;
    setBusy(true);
    try {
      if (isNew) {
        const chosen = rented.find(e => String(e.id) === String(form.equipo_id));
        if (!chosen) throw Error('Selecciona el equipo arrendado.');
        const { error: failure } = await supabase.from(TABLE).insert([{ ...rentalSnapshot(chosen), ...payload, empresa: company, origen: 'manual' }]);
        if (failure) throw failure;
      } else {
        const { error: failure } = await supabase.from(TABLE).update(payload).eq('id', editing.id).eq('empresa', company);
        if (failure) throw failure;
      }
      await load(); setEditing(null); setNotice(isNew ? 'Detención registrada.' : 'Detención actualizada.');
    } catch (e) { setFormError(`No fue posible guardar: ${e.message}`); } finally { setBusy(false); }
  };
  const remove = async row => {
    setBusy(true); setError('');
    try {
      const { error: failure } = await supabase.from(TABLE).delete().eq('id', row.id).eq('empresa', company);
      if (failure) throw failure;
      await load(); setRemoving(null); setNotice('Detención eliminada.');
    } catch (e) { setError(`No fue posible eliminar: ${e.message}`); } finally { setBusy(false); }
  };
  const download = async () => {
    setError('');
    try {
      const XLSX = await loadSpreadsheetEngine();
      const data = stoppageExportRows(visible);
      const sheet = XLSX.utils.json_to_sheet(data);
      sheet['!cols'] = Object.keys(data[0]).map(key => ({ wch: /Motivo|Respuesta/.test(key) ? 55 : /Equipo|Proveedor|Obra|Tarifa|Mínimo/.test(key) ? 26 : 16 }));
      sheet['!autofilter'] = { ref: sheet['!ref'] };
      const book = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(book, sheet, 'Detenciones');
      const name = [filters.provider || 'todos', filters.month].filter(Boolean).join('_').replace(/[^\p{L}\p{N}_.-]+/gu, '_');
      XLSX.writeFile(book, `Detenciones_arrendados_${name}.xlsx`, { compression: true });
    } catch (e) { setError(`No fue posible generar la planilla: ${e.message}`); }
  };

  return (
    <section aria-label="Detenciones de equipos arrendados" className="space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="max-w-2xl">
            <h2 className="text-lg font-black text-slate-900">Detenciones de equipos arrendados</h2>
            <p className="mt-1 text-sm text-slate-600">Cada falla que detiene un equipo arrendado y cada mantención de un equipo arrendado queda registrada aquí sola, con las horas y la tarifa de ese día, para pedir el descuento al proveedor.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {canEdit && <button type="button" onClick={() => open('new')} className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-white"><Plus className="h-4 w-4" />Registrar detención</button>}
            <button type="button" onClick={download} disabled={!visible.length} className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 disabled:opacity-50"><Download className="h-4 w-4" />Descargar planilla</button>
          </div>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <label className={label}>Proveedor<select value={filters.provider} onChange={e => setFilters(f => ({ ...f, provider: e.target.value }))} className={input}><option value="">Todos los proveedores</option>{providers.map(p => <option key={p} value={p}>{p}</option>)}</select></label>
          <label className={label}>Mes<input type="month" value={filters.month} onChange={e => setFilters(f => ({ ...f, month: e.target.value }))} className={input} /></label>
          <label className={label}>Estado<select value={filters.state} onChange={e => setFilters(f => ({ ...f, state: e.target.value }))} className={input}><option value="">Todos los estados</option>{STOPPAGE_STATES.map(s => <option key={s} value={s}>{s}</option>)}</select></label>
        </div>
      </div>

      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</p>}

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4"><dt className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Detenciones</dt><dd className="mt-1 text-2xl font-black text-slate-900">{summary.count}</dd><dd className="text-xs text-slate-500">{summary.states.Pendiente} pendientes · {summary.states.Presentada} presentadas</dd></div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4"><dt className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Horas detenido</dt><dd className="mt-1 text-2xl font-black text-slate-900">{summary.hours.toLocaleString('es-CL')} h</dd><dd className="text-xs text-slate-500">{summary.withoutHours ? `${summary.withoutHours} sin horas anotadas` : 'Todas con horas anotadas'}</dd></div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4"><dt className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Monto estimado</dt><dd className="mt-1 text-2xl font-black text-slate-900">{moneyTotals(summary.estimated)}</dd><dd className="text-xs text-slate-500">{summary.withoutAmount ? `${summary.withoutAmount} sin monto calculado` : 'Horas por valor hora'}</dd></div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4"><dt className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Acordado con proveedor</dt><dd className="mt-1 text-2xl font-black text-emerald-800">{moneyTotals(summary.agreed)}</dd><dd className="text-xs text-slate-500">{summary.states.Aceptada} aceptadas · {summary.states.Rechazada} rechazadas</dd></div>
      </dl>

      {loading ? <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">Cargando detenciones…</p>
        : !visible.length ? <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">{rows.length ? 'Ninguna detención coincide con los filtros.' : 'Aún no hay detenciones de equipos arrendados. Aparecerán aquí al registrar una falla que detenga un equipo arrendado o una mantención.'}</p>
        : <ul className="space-y-3">{visible.map(row => {
          const amount = estimatedAmount(row);
          return (
            <li key={row.id} className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-500">{date(row.fecha)} · {STOPPAGE_ORIGINS[row.origen] || row.origen}{row.obra_nombre ? ` · ${row.obra_nombre}` : ''}</p>
                  <h3 className="mt-0.5 text-sm font-black text-slate-900">{row.equipo_tipo || 'Equipo'} <span className="font-mono font-bold text-slate-600">{row.equipo_patente}</span></h3>
                  <p className="text-xs font-bold text-primary">{row.proveedor}</p>
                </div>
                <span title={STATE_HELP[row.estado]} className={`rounded-full border px-3 py-1 text-[11px] font-extrabold ${STATE_STYLE[row.estado] || ''}`}>{row.estado}</span>
              </div>
              <p className="mt-2 whitespace-pre-line text-sm text-slate-700">{row.motivo}</p>
              <div className="mt-3 grid gap-2 text-xs sm:grid-cols-3">
                <p className={`rounded-xl p-2.5 font-bold ${row.horas_detenido === null ? 'bg-amber-50 text-amber-900' : 'bg-slate-50 text-slate-800'}`}>{hoursText(row.horas_detenido)}</p>
                <p className="rounded-xl bg-slate-50 p-2.5 text-slate-700"><span className="font-bold">{tariffLabel(row)}</span><br />{minimumLabel(row)}</p>
                <p className="rounded-xl bg-slate-50 p-2.5 text-slate-700">Estimado: <span className="font-bold text-slate-900">{amount === null ? 'por calcular' : stoppageMoney(amount, row.moneda)}</span>{row.estado === 'Aceptada' && <><br />Acordado: <span className="font-bold text-emerald-800">{stoppageMoney(row.monto_acordado, row.moneda)}</span></>}</p>
              </div>
              {row.resolucion_detalle && <p className="mt-2 text-xs text-slate-600"><span className="font-bold">Respuesta del proveedor:</span> {row.resolucion_detalle}</p>}
              {canEdit && <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                <button type="button" onClick={() => open(row)} aria-label={`Editar detención de ${row.equipo_patente} del ${date(row.fecha)}`} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-800"><Pencil className="h-3.5 w-3.5" />Editar y negociar</button>
                {removing === row.id
                  ? <><button type="button" disabled={busy} onClick={() => remove(row)} className="rounded-lg bg-red-700 px-3 py-1.5 text-xs font-bold text-white">Confirmar eliminación</button><button type="button" onClick={() => setRemoving(null)} className="rounded-lg px-3 py-1.5 text-xs font-bold text-slate-600">Cancelar</button></>
                  : <button type="button" onClick={() => setRemoving(row.id)} aria-label={`Eliminar detención de ${row.equipo_patente} del ${date(row.fecha)}`} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-red-700"><Trash2 className="h-3.5 w-3.5" />Eliminar</button>}
              </div>}
            </li>
          );
        })}</ul>}

      {editing && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4">
          <form onSubmit={save} role="dialog" aria-modal="true" aria-label={isNew ? 'Registrar detención' : 'Editar detención'} className="max-h-[92vh] w-full max-w-xl space-y-4 overflow-y-auto rounded-t-2xl bg-white p-5 sm:rounded-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-black text-slate-900">{isNew ? 'Registrar detención' : 'Editar detención'}</h3>
                {!isNew && <p className="text-xs text-slate-500">{editing.equipo_tipo} {editing.equipo_patente} · {editing.proveedor} · {date(editing.fecha)}</p>}
              </div>
              <button type="button" onClick={() => setEditing(null)} aria-label="Cerrar" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"><X className="h-5 w-5" /></button>
            </div>
            {isNew && <label className={label}>Equipo arrendado *<select required value={form.equipo_id} onChange={e => chooseEquipment(e.target.value)} className={input}><option value="">Seleccionar equipo</option>{rented.map(e => <option key={e.id} value={e.id}>{e.patente} · {e.tipo}</option>)}</select></label>}
            {(isNew || editing.origen === 'manual') && <>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className={label}>Fecha *<input required type="date" value={form.fecha} onChange={e => setForm(f => ({ ...f, fecha: e.target.value }))} className={input} /></label>
                <label className={label}>Proveedor *<input required maxLength={200} value={form.proveedor} onChange={e => setForm(f => ({ ...f, proveedor: e.target.value }))} className={input} /></label>
              </div>
              <label className={label}>Motivo de la detención *<textarea required maxLength={1000} rows={2} value={form.motivo} onChange={e => setForm(f => ({ ...f, motivo: e.target.value }))} className={input} /></label>
            </>}
            {!isNew && editing.origen !== 'manual' && <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700">{editing.motivo}</p>}
            <div className="grid gap-3 sm:grid-cols-3">
              <label className={label}>Horas detenido<input inputMode="decimal" value={form.horas_detenido} onChange={e => setForm(f => ({ ...f, horas_detenido: e.target.value }))} placeholder="Por anotar" className={input} /></label>
              <label className={label}>Valor hora<input inputMode="decimal" value={form.valor_hora} onChange={e => setForm(f => ({ ...f, valor_hora: e.target.value }))} placeholder="Sin valor" className={input} /></label>
              <label className={label}>Moneda<select value={form.moneda} onChange={e => setForm(f => ({ ...f, moneda: e.target.value }))} className={input}><option value="CLP">Pesos</option><option value="UF">UF</option></select></label>
            </div>
            <p className="rounded-xl bg-blue-50 p-3 text-sm text-blue-900">Monto estimado a reclamar: <span className="font-black">{draftAmount === null ? 'falta anotar horas o valor hora' : stoppageMoney(draftAmount, form.moneda)}</span></p>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className={label}>Estado de la negociación<select value={form.estado} onChange={e => setForm(f => ({ ...f, estado: e.target.value }))} className={input}>{STOPPAGE_STATES.map(s => <option key={s} value={s}>{s}</option>)}</select><span className="mt-1 block font-normal text-slate-500">{STATE_HELP[form.estado]}</span></label>
              <label className={label}>Monto acordado ({form.moneda === 'UF' ? 'UF' : '$'})<input inputMode="decimal" value={form.monto_acordado} onChange={e => setForm(f => ({ ...f, monto_acordado: e.target.value }))} disabled={form.estado !== 'Aceptada'} placeholder={form.estado === 'Aceptada' ? 'Descuento aceptado' : 'Al aceptar'} className={input} /></label>
            </div>
            <label className={label}>Respuesta del proveedor o nota<textarea maxLength={1000} rows={2} value={form.resolucion_detalle} onChange={e => setForm(f => ({ ...f, resolucion_detalle: e.target.value }))} className={input} /></label>
            {!isNew && editing.origen === 'falla' && form.estado === 'Pendiente' && <p className="text-xs text-slate-500">Mientras esté pendiente, si se corrigen las horas en la falla de origen, aquí se actualizan solas.</p>}
            {formError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{formError}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} className="rounded-xl px-4 py-2.5 text-sm font-bold text-slate-600">Cancelar</button>
              <button type="submit" disabled={busy} className="rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-white disabled:opacity-60">{busy ? 'Guardando…' : 'Guardar'}</button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
