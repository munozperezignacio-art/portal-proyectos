// Lectura y cambios de estado de las paralizaciones de obra (tabla obra_paralizaciones).
import { supabase } from '../supabaseClient';

export const stoppageActorName = user => user?.nombre || user?.usuario || 'Usuario';
export const stoppageErrorText = error => error?.code === '42501' || /row-level security/i.test(error?.message || '')
  ? 'Tu usuario no tiene permiso para esta acción en la obra.'
  : (error?.message || 'Error desconocido');

/** Paralizaciones de una obra, de la más antigua a la más reciente. */
export async function loadWorkStoppages(empresa, obraId) {
  if (!empresa || !obraId) return [];
  const { data, error } = await supabase.from('obra_paralizaciones').select('*').eq('empresa', empresa).eq('obra_id', obraId).order('fecha', { ascending: true }).order('id', { ascending: true });
  if (error) throw new Error(stoppageErrorText(error));
  return data || [];
}

/** Cambia el estado de una paralización. Devuelve { data, error }. */
export async function resolveWorkStoppage(row, estado, user, resolucion) {
  const patch = { estado, resolucion_detalle: null };
  if (['Aprobada', 'Rechazada'].includes(estado)) { patch.resuelto_por_nombre = stoppageActorName(user); patch.resolucion_detalle = resolucion || null; }
  const { data, error } = await supabase.from('obra_paralizaciones').update(patch).eq('id', row.id).eq('obra_id', row.obra_id).select().single();
  return { data, error: error ? stoppageErrorText(error) : '' };
}

export async function deleteWorkStoppage(row) {
  const { error } = await supabase.from('obra_paralizaciones').delete().eq('id', row.id).eq('obra_id', row.obra_id);
  return { error: error ? stoppageErrorText(error) : '' };
}
