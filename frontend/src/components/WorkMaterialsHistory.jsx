import React, { useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';
import { filterWorkMaterials, loadWorkMaterials, displayMovementDate } from '../utils/workMaterials';

export default function WorkMaterialsHistory({ company, work, revision, canEdit = false, onEdit }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [search, setSearch] = useState('');
  const [movement, setMovement] = useState('');
  const [page, setPage] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true); setError(''); setRows([]); setPage(0);
    loadWorkMaterials(supabase, company, work)
      .then(data => { if (active) setRows(data); })
      .catch(err => { if (active) setError(err.message || 'Intenta actualizar nuevamente.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [company, work, revision, refresh]);
  const filtered = filterWorkMaterials(rows, search, movement);
  const pages = Math.max(1, Math.ceil(filtered.length / 50));
  const currentPage = Math.min(page, pages - 1);
  const inputClass = 'mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800';
  return <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
    <div className="flex items-center justify-between gap-3">
      <div><h3 className="font-extrabold text-slate-900">Historial de materiales</h3><p className="text-xs text-slate-500 mt-1">Movimientos guardados de esta obra · Ordenados por fecha del movimiento</p></div>
      <button type="button" disabled={loading} onClick={() => setRefresh(v => v + 1)} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-blue-900 disabled:opacity-50">Actualizar</button>
    </div>
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="text-xs font-bold text-slate-600">Buscar material, guía o proveedor<input className={inputClass} value={search} onChange={e => { setSearch(e.target.value); setPage(0); }} placeholder="Material, guía, RUT o razón social" /></label>
      <label className="text-xs font-bold text-slate-600">Tipo de movimiento<select className={inputClass} value={movement} onChange={e => { setMovement(e.target.value); setPage(0); }}><option value="">Todos los movimientos</option>{[...new Set(rows.map(r => r.tipo_movimiento).filter(Boolean))].sort().map(value => <option key={value}>{value}</option>)}</select></label>
    </div>
    {loading ? <p role="status" className="text-sm text-slate-500">Cargando movimientos…</p> : error ? <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">No se pudo cargar el historial: {error}</p> : <>
      <p role="status" className="text-xs text-slate-500">{filtered.length} de {rows.length} movimientos</p>
      {!filtered.length ? <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">{rows.length ? 'No hay movimientos que coincidan con los filtros.' : 'Aún no hay movimientos registrados en esta obra.'}</p> : <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full text-left text-sm"><thead className="bg-slate-100 text-xs text-slate-600"><tr>{['Fecha del movimiento', 'Guía', 'Movimiento', 'Material', 'Cantidad', 'Unidad', 'RUT proveedor', 'Razón social', ...(canEdit ? ['Acciones'] : [])].map(title => <th key={title} scope="col" className="px-4 py-3 whitespace-nowrap">{title}</th>)}</tr></thead>
          <tbody className="divide-y divide-slate-200">{filtered.slice(currentPage * 50, (currentPage + 1) * 50).map(row => <tr key={row.id} className="even:bg-slate-50"><td className="px-4 py-3 whitespace-nowrap">{displayMovementDate(row.fecha_movimiento)}</td><td className="px-4 py-3">{row.guia || '—'}</td><td className="px-4 py-3"><span className={`rounded-full px-2 py-1 text-xs font-bold ${row.tipo_movimiento === 'INGRESO' ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800'}`}>{row.tipo_movimiento || '—'}</span></td><td className="px-4 py-3 font-semibold text-slate-800">{row.material}{row.insumo && <span className="ml-2 whitespace-nowrap rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-700" title="Insumo de especialidad">{row.insumo}</span>}</td><td className="px-4 py-3 tabular-nums">{Number(row.cantidad).toLocaleString('es-CL', { maximumFractionDigits: 6 })}</td><td className="px-4 py-3">{row.unidad || '—'}</td><td className="px-4 py-3 whitespace-nowrap">{row.proveedor_rut || 'Sin informar'}</td><td className="px-4 py-3">{row.proveedor_nombre || 'Sin informar'}</td>{canEdit && <td className="px-4 py-3"><button type="button" aria-label={`Editar movimiento ${row.guia || row.id}`} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-blue-900" onClick={()=>onEdit(row)}>Editar</button></td>}</tr>)}</tbody>
        </table></div>}
      {pages > 1 && <div className="flex items-center justify-end gap-3 text-xs"><button type="button" className="rounded-lg border border-slate-200 px-3 py-2 disabled:opacity-40" disabled={!currentPage} onClick={() => setPage(currentPage - 1)}>Anterior</button><span>Página {currentPage + 1} de {pages}</span><button type="button" className="rounded-lg border border-slate-200 px-3 py-2 disabled:opacity-40" disabled={currentPage + 1 >= pages} onClick={() => setPage(currentPage + 1)}>Siguiente</button></div>}
    </>}
  </section>;
}
