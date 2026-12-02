import { useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { canDeleteMachineryReport, deleteMachineryReport } from '../utils/machineryReportDeletion';

export default function MachineryReportDelete({ user, report, permissions, permissionsLoading = false, onDeleted }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  if (permissionsLoading || !canDeleteMachineryReport(user, report, permissions)) return null;

  const remove = async () => {
    if (pending.current) return;
    const label = `${report.equipo_tipo || 'Equipo'} (${report.equipo_patente || 'S/P'}) del ${report.fecha}`;
    if (!window.confirm(`¿Eliminar el reporte de ${label}?\nSe retirarán sus horas y combustible de los registros. Esta acción no se puede deshacer.`)) return;
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      const id = await deleteMachineryReport(supabase, user, report, permissions);
      onDeleted?.(id);
    } catch (failure) {
      setError(failure.message || 'No fue posible eliminar el reporte.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };

  return <div>
    <button type="button" onClick={remove} disabled={busy} className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50" aria-label={`Eliminar reporte ${report.equipo_tipo || ''} del ${report.fecha}`}>
      <Trash2 className="h-4 w-4" aria-hidden="true" />{busy ? 'Eliminando…' : 'Eliminar'}
    </button>
    {error && <p role="alert" className="mt-2 max-w-xs text-xs text-rose-700">{error}</p>}
  </div>;
}
