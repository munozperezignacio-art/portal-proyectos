import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ChevronDown, ChevronUp, ClipboardCheck, Download, Gauge, Loader2, Plus } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { allChecklistPages, RESPONSE_SUMMARY, summaryResponse, loadChecklistDetail } from '../utils/checklistHistory';
import { loadPreventionAlerts } from '../utils/preventionLoading';
import { preventionDetailEntries, detailAlerts } from '../utils/preventionDetail';
import { equipmentRecordPdf, buildEquipmentRecordDownload } from '../utils/equipmentRecordExports';
import {
  EMPTY_REGISTER_FILTERS, registerFiltersActive, filterReports, filterChecklists,
  checklistDay, checklistEquipmentId, equipmentLabel, displayDay, registerEquipment,
} from '../utils/machineryRegister';

const tabClass = active => `rounded-xl border px-4 py-3 text-xs font-bold ${active ? 'bg-primary text-white border-primary' : 'bg-white text-slate-700 border-slate-200'}`;
const inputClass = 'h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800';

// Registro de uso: los reportes diarios y los checklists de los equipos en un mismo lugar.
export default function MachineryUsageRegister({
  company, equipment = [], reports = [], canCreateReport = false, onCreateReport, renderReportActions,
  canReadChecklists = false, canDownloadChecklists = false, companyBranding,
  // Dentro de una obra: solo sus registros, sin columna Obra y con las observaciones del reporte.
  workName = '', title = 'Registro de uso: reportes y checklists',
  subtitle = 'Reportes diarios de horómetro y combustible, y checklists de cada equipo.', emptyReportsHint = '',
}) {
  const [tab, setTab] = useState('reportes');
  const [filters, setFilters] = useState(EMPTY_REGISTER_FILTERS);
  const [checklists, setChecklists] = useState(null);
  const [alertIds, setAlertIds] = useState(() => new Set());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [open, setOpen] = useState({});
  const [busyPdf, setBusyPdf] = useState(null);
  const [rowError, setRowError] = useState({});

  const showChecklists = tab === 'checklists' && canReadChecklists;
  const setFilter = (key, value) => setFilters(current => ({ ...current, [key]: value }));
  // Equipos del filtro: el inventario recibido más los que aparecen en los registros.
  const equipmentById = useMemo(() => registerEquipment(equipment, reports, checklists), [equipment, reports, checklists]);
  const equipmentOptions = useMemo(() => [...equipmentById.values()].sort((a, b) => equipmentLabel(a).localeCompare(equipmentLabel(b), 'es')), [equipmentById]);

  // Los checklists se cargan recién al abrir su pestaña, sin fotos ni firmas.
  useEffect(() => {
    if (!showChecklists || !company) return undefined;
    let active = true;
    setLoading(true); setError('');
    allChecklistPages(() => {
      const query = supabase.from('prevencion_respuestas')
        .select(`${RESPONSE_SUMMARY},checklist_equipo_id,prevencion_formularios!inner(id,titulo,empresa)`)
        .eq('prevencion_formularios.empresa', company).not('checklist_equipo_id', 'is', null);
      return workName ? query.eq('proyecto_nombre', workName) : query;
    })
      .then(rows => {
        if (!active) return;
        setChecklists(rows);
        // Mismo criterio que el historial de Prevención y el correo: respuestas marcadas para notificar.
        loadPreventionAlerts(supabase, company, rows)
          .then(ids => { if (active) setAlertIds(ids); })
          .catch(() => { if (active) setError('No se pudo comprobar qué checklists tienen observación.'); });
      })
      .catch(e => { if (active) setError(e.message || 'No se pudieron cargar los checklists.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [showChecklists, company, workName, reload]);

  const visibleReports = useMemo(() => filterReports(reports, filters), [reports, filters]);
  const visibleChecklists = useMemo(() => filterChecklists(checklists || [], filters, alertIds)
    .sort((a, b) => checklistDay(b).localeCompare(checklistDay(a)) || Number(b.id) - Number(a.id)), [checklists, filters, alertIds]);
  const withAlert = useMemo(() => visibleChecklists.filter(row => alertIds.has(row.id)).length, [visibleChecklists, alertIds]);

  const recordFor = row => ({ ...summaryResponse(row), kind: 'Checklist', date: checklistDay(row) });
  const equipmentFor = row => equipmentById.get(checklistEquipmentId(row));

  async function toggleObservations(row) {
    if (open[row.id]) { setOpen(current => ({ ...current, [row.id]: undefined })); return; }
    setOpen(current => ({ ...current, [row.id]: { loading: true } }));
    try {
      const detail = await loadChecklistDetail(supabase, recordFor(row), company);
      setOpen(current => ({ ...current, [row.id]: { items: detailAlerts(preventionDetailEntries(detail)) } }));
    } catch (e) {
      setOpen(current => ({ ...current, [row.id]: { error: e.message || 'No se pudo abrir el checklist.' } }));
    }
  }

  async function downloadPdf(row) {
    if (busyPdf !== null) return;
    setBusyPdf(row.id); setRowError(current => ({ ...current, [row.id]: '' }));
    try {
      const options = { company, equipment: equipmentFor(row) || { id: checklistEquipmentId(row), patente: row.identidad?.patente || 'equipo' }, companyBranding };
      const file = await buildEquipmentRecordDownload([recordFor(row)], options, record => equipmentRecordPdf(supabase, record, options));
      const url = URL.createObjectURL(file.blob), link = document.createElement('a');
      link.href = url; link.download = file.name; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch (e) {
      setRowError(current => ({ ...current, [row.id]: e.message || 'No se pudo descargar el PDF.' }));
    } finally { setBusyPdf(null); }
  }

  const total = showChecklists ? (checklists || []).length : reports.length;
  const shown = showChecklists ? visibleChecklists.length : visibleReports.length;

  return (
    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm animate-in fade-in duration-200 space-y-5">
      <div className="flex flex-wrap justify-between items-center gap-3 border-b border-slate-100 pb-3">
        <div>
          <h3 className="text-sm font-extrabold text-slate-850 uppercase tracking-wider">{title}</h3>
          <p className="text-xs text-slate-500">{subtitle}</p>
        </div>
        {tab === 'reportes' && onCreateReport && (
          <button type="button" disabled={!canCreateReport} onClick={onCreateReport}
            className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-2.5 rounded-xl flex items-center gap-1.5 cursor-pointer shadow-sm disabled:opacity-50">
            <Plus className="w-4 h-4" />
            <span>Registrar Horómetro / Uso</span>
          </button>
        )}
      </div>

      {canReadChecklists && (
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Documentos de maquinaria">
          <button type="button" role="tab" aria-selected={tab === 'reportes'} onClick={() => setTab('reportes')} className={tabClass(tab === 'reportes')}>Reportes</button>
          <button type="button" role="tab" aria-selected={tab === 'checklists'} onClick={() => setTab('checklists')} className={tabClass(tab === 'checklists')}>Checklists</button>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3" role="group" aria-label="Filtros del registro">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Desde
            <input type="date" value={filters.from} max={filters.to || undefined} onChange={e => setFilter('from', e.target.value)} className={`mt-1 ${inputClass}`} />
          </label>
          <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Hasta
            <input type="date" value={filters.to} min={filters.from || undefined} onChange={e => setFilter('to', e.target.value)} className={`mt-1 ${inputClass}`} />
          </label>
          <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 lg:col-span-2">Equipo
            <select value={filters.equipment} onChange={e => setFilter('equipment', e.target.value)} className={`mt-1 ${inputClass}`}>
              <option value="">Todos los equipos</option>
              {equipmentOptions.map(item => <option key={item.id} value={String(item.id)}>{equipmentLabel(item)}</option>)}
            </select>
          </label>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          {showChecklists ? (
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
              <input type="checkbox" checked={filters.onlyAlerts} onChange={e => setFilter('onlyAlerts', e.target.checked)} />
              <AlertTriangle className="w-4 h-4 text-amber-600" aria-hidden="true" />
              Solo con observación
            </label>
          ) : <span />}
          <div className="flex items-center gap-3 text-xs text-slate-600">
            <span role="status">{shown === total ? `${total} registros` : `${shown} de ${total} registros`}{showChecklists && withAlert > 0 ? ` · ${withAlert} con observación` : ''}</span>
            {registerFiltersActive(filters) && <button type="button" onClick={() => setFilters(EMPTY_REGISTER_FILTERS)} className="font-bold text-primary underline">Limpiar filtros</button>}
          </div>
        </div>
      </div>

      {!showChecklists && (reports.length === 0 ? (
        <div className="text-center py-12 text-slate-400">
          <Gauge className="w-12 h-12 mx-auto mb-2 opacity-40" />
          <p className="text-xs font-bold">No hay registros de horómetros en la bitácora.</p>
          {emptyReportsHint && <p className="mt-1 text-xs">{emptyReportsHint}</p>}
        </div>
      ) : visibleReports.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">Ningún reporte coincide con los filtros.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-100 text-slate-700 font-extrabold uppercase border-b border-slate-200">
                <th className="p-3">Fecha</th>
                <th className="p-3">Equipo / Patente</th>
                {!workName && <th className="p-3">Obra</th>}
                <th className="p-3">{workName ? 'Medición inicial' : 'H. Inicial'}</th>
                <th className="p-3">{workName ? 'Medición final' : 'H. Final'}</th>
                <th className="p-3">{workName ? 'Uso' : 'Hrs Operativas'}</th>
                <th className="p-3">Combustible</th>
                <th className="p-3">Operador</th>
                {workName && <th className="p-3">Observaciones</th>}
                <th className="p-3">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleReports.map(log => (
                <tr key={log.id} className="hover:bg-slate-50 font-medium text-slate-800">
                  <td className="p-3 font-bold text-slate-600">{log.fecha || 'Sin fecha'}</td>
                  <td className="p-3 font-bold">{log.equipo_tipo} ({log.equipo_patente})</td>
                  {!workName && <td className="p-3 text-slate-600">{log.obra_nombre || 'Bodega Central'}</td>}
                  <td className="p-3">{workName ? log.horometro_inicial ?? 0 : `${log.horometro_inicial} hrs`}</td>
                  <td className="p-3">{workName ? log.horometro_final ?? 0 : `${log.horometro_final} hrs`}</td>
                  <td className="p-3 font-black text-emerald-700">{workName ? `${log.horas_trabajadas ?? 0} h` : `+${log.horas_trabajadas} hrs`}</td>
                  <td className="p-3">{workName ? `${log.combustible_cargado ?? 0} L` : `${log.combustible_cargado} Lts`}</td>
                  <td className="p-3 text-slate-600">{log.operador}</td>
                  {workName && <td className="max-w-[260px] p-3 text-slate-600">{log.observaciones || '—'}</td>}
                  <td className="p-3">{renderReportActions ? renderReportActions(log) : null}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}

      {showChecklists && (
        <section className="space-y-3" aria-label="Checklists de maquinaria">
          {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-xs text-rose-800">{error}<button type="button" disabled={loading} className="ml-3 underline" onClick={() => setReload(v => v + 1)}>Reintentar</button></p>}
          {loading && !checklists ? (
            <p role="status" className="p-4 text-sm text-slate-500">Cargando checklists…</p>
          ) : !(checklists || []).length ? (
            !error && <div className="text-center py-12 text-slate-400">
              <ClipboardCheck className="w-12 h-12 mx-auto mb-2 opacity-40" />
              <p className="text-xs font-bold">Aún no hay checklists de maquinaria registrados.</p>
            </div>
          ) : !visibleChecklists.length ? (
            <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">Ningún checklist coincide con los filtros.</p>
          ) : (
            <ul className="space-y-2">
              {visibleChecklists.map(row => {
                const alert = alertIds.has(row.id), detail = open[row.id];
                return (
                  <li key={row.id} className={`rounded-2xl border p-4 ${alert ? 'border-amber-300 bg-amber-50/60' : 'border-slate-200 bg-white'}`}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 basis-full sm:basis-0 sm:flex-1">
                        <p className="flex flex-wrap items-center gap-2 text-xs font-black text-slate-900">
                          <span>{equipmentLabel(equipmentFor(row), row.identidad?.patente)}</span>
                          {alert && (
                            <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-amber-900">
                              <AlertTriangle className="h-3 w-3" aria-hidden="true" />Tiene observación
                            </span>
                          )}
                        </p>
                        <p className="mt-1 text-xs font-semibold text-slate-700">{row.prevencion_formularios?.titulo || 'Checklist'}</p>
                        <p className="mt-1 text-xs text-slate-500">{displayDay(checklistDay(row))} · {row.proyecto_nombre || row.identidad?.obra_nombre || 'Sin obra'} · {row.inspector || row.identidad?.nombre || 'Sin responsable'}</p>
                      </div>
                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        {alert && (
                          <button type="button" aria-expanded={Boolean(detail)} onClick={() => toggleObservations(row)}
                            className="inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-bold text-amber-900">
                            {detail ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}Ver observaciones
                          </button>
                        )}
                        {canDownloadChecklists && (
                          <button type="button" disabled={busyPdf !== null} onClick={() => downloadPdf(row)} aria-label={`Descargar PDF del checklist ${row.id}`}
                            className="inline-flex items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-800 disabled:opacity-40">
                            {busyPdf === row.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}PDF
                          </button>
                        )}
                      </div>
                    </div>
                    {rowError[row.id] && <p role="alert" className="mt-2 text-xs text-rose-700">{rowError[row.id]}</p>}
                    {detail && (
                      <div className="mt-3 rounded-xl border border-amber-200 bg-white p-3 text-xs">
                        {detail.loading ? <p role="status" className="text-slate-500">Cargando observaciones…</p>
                          : detail.error ? <p role="alert" className="text-rose-700">{detail.error}</p>
                          : !detail.items.length ? <p className="text-slate-500">El formato guardado con este checklist no tiene respuestas marcadas. Revisa el PDF para ver el detalle.</p>
                          : <dl className="space-y-2">{detail.items.map((item, index) => (
                            <div key={index} className="flex flex-wrap gap-x-2">
                              <dt className="font-semibold text-slate-600">{item.label}:</dt>
                              <dd className="font-bold text-amber-900">{item.text}</dd>
                            </div>
                          ))}</dl>}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
