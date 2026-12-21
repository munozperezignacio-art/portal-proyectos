import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { formStorage } from '@/lib/formStorage';
import { supabase } from '@/lib/supabase';
import { localToday } from '@/lib/statisticsDashboard';
import { canAccessWork, type Profile } from '@/lib/types';
import { assignedWorkPersonnel, loadPersonnelSources } from '@/lib/workPersonnel';
import { normalizeParts } from '@/lib/workStatistics';

type Row = Record<string, any>;
export type WorkData = { work: Row | null; parts: Row[]; adv: Row[]; equip: Row[]; usage: Row[]; attendance: Row[]; workers: Row[]; sub: Row[]; subAdv: Row[]; subAttendance: Row[]; subPayments: Row[]; maintenance: Row[] };
export type WorkLoad = { data: WorkData; savedAt: string | null; offline: boolean };
export const emptyWorkData: WorkData = { work: null, parts: [], adv: [], equip: [], usage: [], attendance: [], workers: [], sub: [], subAdv: [], subAttendance: [], subPayments: [], maintenance: [] };

const day = (value: unknown) => String(value || '').slice(0, 10);
const owner = (profile: Profile) => `${profile.empresa}:${profile.auth_user_id || profile.id}`;
const fullKey = (profile: Profile, id: number | string) => `obraxis:offline-work:v2:${owner(profile)}:${id}`;
const legacyKey = (profile: Profile, id: number | string) => `obraxis:offline-work:v1:${owner(profile)}:${id}`;
const activeKey = (profile: Profile) => `obraxis:active-work:${owner(profile)}`;
const worksKey = (profile: Profile) => `obraxis:offline-works:${owner(profile)}`;

export async function isOffline() {
  const network = await NetInfo.fetch();
  return network.isConnected === false || network.isInternetReachable === false;
}

/** Última copia completa de la obra guardada en el teléfono (o la copia antigua, que solo tenía partidas). */
export async function readSavedWork(profile: Profile, id: number | string): Promise<{ data: WorkData; savedAt: string | null } | null> {
  try {
    const raw = await formStorage.getItem(fullKey(profile, id));
    if (raw) { const saved = JSON.parse(raw); return { data: { ...emptyWorkData, ...saved.data }, savedAt: saved.savedAt || null }; }
  } catch { /* Copia incompleta: se usa la anterior si existe. */ }
  const legacy = await AsyncStorage.getItem(legacyKey(profile, id));
  if (!legacy) return null;
  const saved = JSON.parse(legacy);
  return { data: { ...emptyWorkData, work: saved.work, parts: saved.parts || [] }, savedAt: null };
}

async function fetchWork(profile: Profile, id: number | string): Promise<WorkData> {
  const company = profile.empresa, workId = Number(id);
  const work = await supabase.from('obras').select('*').eq('empresa', company).eq('id', workId).maybeSingle();
  if (work.error) throw work.error;
  if (!work.data || !canAccessWork(profile, work.data.nombre)) throw new Error('No tienes acceso a esta obra o ya no está disponible.');
  const name = work.data.nombre;
  const [p, a, e, att, w, sub, sa, sat, sep, m, use] = await Promise.all([
    supabase.from('partidas_obra').select('*').eq('empresa', company).eq('obra_id', workId).order('orden'),
    supabase.from('avances_produccion_partidas').select('*').eq('empresa', company).eq('obra_id', workId),
    supabase.from('inventario_maquinaria').select('*').eq('empresa', company).eq('obra_nombre', name),
    supabase.from('asistencia_personal').select('*').eq('empresa', company).eq('obra_nombre', name).order('created_at', { ascending: false }).limit(400),
    loadPersonnelSources(supabase, company),
    supabase.from('acreditaciones_subcontratos').select('*').eq('empresa', company).eq('obra_asociada', name),
    supabase.from('subcontrato_avances').select('*').eq('empresa', company).eq('obra_nombre', name).order('fecha', { ascending: false }).limit(100),
    supabase.from('subcontrato_asistencia').select('*').eq('empresa', company).eq('obra_nombre', name).order('fecha', { ascending: false }).limit(100),
    supabase.from('subcontrato_estados_pago').select('*').eq('empresa', company).eq('obra_nombre', name).order('created_at', { ascending: false }).limit(100),
    supabase.from('maquinaria_mantenciones').select('*').eq('empresa', company).order('fecha', { ascending: false }),
    supabase.from('maquinaria_uso_diario').select('equipo_id,fecha').eq('empresa', company).eq('fecha', localToday()),
  ]);
  const failure = [p, a, e, att, sub, sa, sat, sep, m].find(result => result.error);
  if (failure?.error) throw failure.error;
  const relation = await supabase.from('obra_presupuestos').select('presupuesto_id').eq('empresa', company).eq('obra_nombre', name).maybeSingle();
  if (relation.error) throw relation.error;
  let budgetRows: Row[] = [], scheduleRows: Row[] = [];
  if (relation.data?.presupuesto_id) {
    const [budget, schedule] = await Promise.all([
      supabase.from('presupuestos_items').select('codigo,partida').eq('presupuesto_id', relation.data.presupuesto_id),
      supabase.from('planificacion_cronogramas').select('*').eq('presupuesto_id', relation.data.presupuesto_id),
    ]);
    if (budget.error || schedule.error) throw budget.error || schedule.error;
    budgetRows = budget.data || []; scheduleRows = schedule.data || [];
  }
  const start = day(work.data.fecha_inicio_real || work.data.fecha_inicio || work.data.created_at) || localToday();
  const equipment = e.data || [], ids = new Set(equipment.map((item: Row) => item.id)), idText = new Set(equipment.map((item: Row) => String(item.id)));
  return {
    work: work.data, parts: normalizeParts(p.data || [], budgetRows, scheduleRows, start), adv: a.data || [], equip: equipment,
    // El uso diario es informativo en Inicio: si esa lectura falla, la obra se muestra igual.
    usage: use.error ? [] : (use.data || []).filter((row: Row) => idText.has(String(row.equipo_id))),
    attendance: att.data || [], workers: assignedWorkPersonnel(w, work.data, localToday()),
    sub: sub.data || [], subAdv: sa.data || [], subAttendance: sat.data || [], subPayments: sep.data || [],
    maintenance: (m.data || []).filter((item: Row) => ids.has(item.equipo_id)),
  };
}

/** Carga la obra completa. Con conexión la trae del servidor y la deja guardada; sin conexión muestra la última copia. */
export async function loadWorkData(profile: Profile, id: number | string): Promise<WorkLoad> {
  if (await isOffline()) {
    const saved = await readSavedWork(profile, id);
    if (!saved) throw new Error('Abre esta obra con conexión una vez para dejarla guardada en el teléfono.');
    if (!canAccessWork(profile, saved.data.work?.nombre)) throw new Error('No tienes acceso asignado a esta obra.');
    return { ...saved, offline: true };
  }
  const data = await fetchWork(profile, id), savedAt = new Date().toISOString();
  // Guardar es un respaldo: si el teléfono no tiene espacio, la obra igual se muestra.
  await formStorage.setItem(fullKey(profile, id), JSON.stringify({ savedAt, data })).catch(() => undefined);
  return { data, savedAt, offline: false };
}

export function upcomingMaintenance(equipment: Row[]) {
  return equipment.flatMap((item: Row) => (Array.isArray(item.planes_mantencion) ? item.planes_mantencion : []).map((plan: Row) => ({ item, plan, remaining: Number(plan.intervalo || 0) - (Number(item.horometro_inicial || 0) - Number(plan.ultima_lectura || 0)) }))).sort((a: Row, b: Row) => a.remaining - b.remaining);
}

export async function rememberActiveWork(profile: Profile, id: number | string) { await AsyncStorage.setItem(activeKey(profile), String(id)); }
export async function savedActiveWork(profile: Profile) { return AsyncStorage.getItem(activeKey(profile)); }

/** Obras disponibles para la persona; sin conexión usa la lista guardada. */
export async function loadWorks(profile: Profile): Promise<Row[]> {
  const cached = async () => (JSON.parse(await AsyncStorage.getItem(worksKey(profile)) || '[]') as Row[]).filter(work => canAccessWork(profile, work.nombre));
  if (await isOffline()) return cached();
  const { data, error } = await supabase.from('obras').select('id,nombre,estado,cliente,tipo,area,empresa').eq('empresa', profile.empresa).order('nombre');
  if (error) throw error;
  const available = (data || []).filter(work => canAccessWork(profile, work.nombre));
  await AsyncStorage.setItem(worksKey(profile), JSON.stringify(available));
  return available;
}

export function savedAtLabel(savedAt: string | null) {
  if (!savedAt) return 'una visita anterior';
  const d = new Date(savedAt);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')} a las ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** Lectura con respaldo: con conexión trae y guarda; sin conexión devuelve la última copia guardada en el teléfono. */
export async function cachedLoad<T>(profile: Profile, name: string, loader: () => Promise<T>): Promise<{ value: T; savedAt: string | null; offline: boolean }> {
  const key = `obraxis:offline-copy:v1:${owner(profile)}:${name}`;
  if (await isOffline()) {
    const raw = await formStorage.getItem(key).catch(() => null);
    if (!raw) throw new Error('Sin conexión. Abre esta pantalla con conexión una vez para dejarla guardada en el teléfono.');
    const saved = JSON.parse(raw);
    return { value: saved.value as T, savedAt: saved.savedAt || null, offline: true };
  }
  const value = await loader(), savedAt = new Date().toISOString();
  await formStorage.setItem(key, JSON.stringify({ savedAt, value })).catch(() => undefined);
  return { value, savedAt, offline: false };
}
