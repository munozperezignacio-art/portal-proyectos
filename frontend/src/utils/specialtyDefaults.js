import { supabase } from '../supabaseClient';

// Company-wide settings of each quality specialty (table calidad_especialidades_config).
// Until the table exists, or for a company that never saved, a specialty simply has no settings.
const TABLE = 'calidad_especialidades_config';
const missingTable = error => ['42P01', 'PGRST205'].includes(error?.code) || /calidad_especialidades_config/.test(`${error?.message || ''}`) && /not find|does not exist|schema cache/i.test(error?.message || '');

export async function loadSpecialtyDefaults(empresa, especialidad) {
  if (!empresa) return { datos: {}, ready: true };
  const { data, error } = await supabase.from(TABLE).select('datos').eq('empresa', empresa).eq('especialidad', especialidad).maybeSingle();
  if (error) { if (missingTable(error)) return { datos: {}, ready: false }; throw error; }
  return { datos: data?.datos || {}, ready: true };
}

export async function saveSpecialtyDefaults(empresa, especialidad, datos) {
  const { error } = await supabase.from(TABLE).upsert({ empresa, especialidad, datos, updated_at: new Date().toISOString() }, { onConflict: 'empresa,especialidad' });
  if (!error) return;
  if (missingTable(error)) throw new Error('La configuración general de especialidades todavía no está habilitada en la base de datos.');
  if (error.code === '42501' || /row-level security/i.test(error.message || '')) throw new Error('Solo un administrador de la empresa puede cambiar la configuración general de una especialidad.');
  throw error;
}
