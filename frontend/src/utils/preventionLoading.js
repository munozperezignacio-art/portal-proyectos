import { allChecklistPages } from './checklistHistory.js';
import { signFileRefs, collectFileRefs } from './storedFiles.js';

// The history and compliance calendar do not need images, signatures or snapshots.
export const PREVENTION_HISTORY_FIELDS = 'id,formulario_id,proyecto_nombre,inspector,created_at,prevencion_formularios!inner(titulo,categoria,empresa)';

export async function loadPreventionHistory(db, company) {
  if (!company) throw new Error('No se pudo identificar la empresa de la sesión.');
  return allChecklistPages(() => db.from('prevencion_respuestas')
    .select(PREVENTION_HISTORY_FIELDS).eq('prevencion_formularios.empresa', company));
}

export async function loadPreventionDetail(db, id, company) {
  if (!company) throw new Error('No se pudo identificar la empresa de la sesión.');
  const {data, error} = await db.from('prevencion_respuestas')
    .select('*,prevencion_formularios!inner(titulo,categoria,empresa)')
    .eq('id', id).eq('prevencion_formularios.empresa', company).single();
  if (error) throw error;
  if (!data) throw new Error('Registro no disponible o sin acceso.');
  // Fotos y firmas en Storage se muestran con URL firmadas (sólo para ver).
  if (!collectFileRefs([data.respuestas, data.firma_url]).size) return data;
  const [respuestas, firma_url] = await Promise.all([signFileRefs(db, data.respuestas), signFileRefs(db, data.firma_url)]);
  return {...data, respuestas, firma_url};
}

export function preventionLoads(section, {ready, canView, canCreate, canConfigure, compliance}) {
  if (!ready || !canView) return [];
  const loads = ['history'];
  if (['builder','mis_formularios','completar','cumplimiento','estadisticas'].includes(section)) loads.push('forms');
  if (['completar','matriz_riesgos','procedimientos','estadisticas'].includes(section)) loads.push('works');
  if (['capacitaciones','evaluaciones'].includes(section)) loads.push('training');
  if (section === 'evaluaciones') loads.push('attempts');
  if (['cumplimiento','estadisticas'].includes(section) && compliance) {
    loads.push('assignments','complianceLog');
    if (section === 'cumplimiento' && canCreate) loads.push('people','users');
    if (section === 'cumplimiento' && canConfigure) loads.push('schedule');
  }
  return loads;
}

export function preventionLoadError(error) {
  if (['42501','PGRST301','PGRST302'].includes(error?.code) || /permission denied|jwt expired/i.test(error?.message || '')) {
    return 'No se pudo acceder con la sesión actual. Vuelve a iniciar sesión; si persiste, solicita revisar los permisos de tu rol.';
  }
  return 'No se pudo completar la carga. Puedes reintentar sin perder los registros guardados.';
}
