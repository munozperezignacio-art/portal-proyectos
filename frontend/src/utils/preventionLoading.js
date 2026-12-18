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
    .select('*,prevencion_formularios!inner(*)')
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

// ---- Alertas del historial: respuestas con una alternativa marcada para notificar ----
const CHOICE_TYPES = ['select', 'radio', 'checkbox'];
const fieldList = fields => Array.isArray(fields) ? fields : Array.isArray(fields?.items) ? fields.items : [];
// Una alternativa eliminada o renombrada deja de contar, igual que en la base de datos.
const notifiableChoices = field => CHOICE_TYPES.includes(field?.type) && Array.isArray(field.notifyAnswers) && Array.isArray(field.options)
  ? field.notifyAnswers.filter(choice => typeof choice === 'string' && field.options.includes(choice)) : [];

// Misma regla que private.form_has_notifiable_answer (supabase/schema/form-answer-alerts.sql).
export function hasNotifiableAnswer(fields, answers) {
  const active = new Set();
  for (const field of fieldList(fields)) {
    const rule = field.showWhen;
    if (rule) {
      const parent = answers?.[rule.fieldId];
      if (!active.has(String(rule.fieldId)) || !(Array.isArray(parent) ? parent.includes(rule.equals) : parent === rule.equals)) continue;
    }
    active.add(String(field.id));
    const value = answers?.[field.id];
    if (field.type === 'repeater' && Array.isArray(value) && value.some(row => hasNotifiableAnswer(field.subFields, row))) return true;
    if (notifiableChoices(field).some(choice => value === choice || (field.type === 'checkbox' && Array.isArray(value) && value.includes(choice)))) return true;
  }
  return false;
}

// Respuestas que hay que leer para evaluar la regla: las preguntas con alternativas
// marcadas y las preguntas de las que depende que otras se muestren.
export function alertAnswerKeys(fields) {
  const list = fieldList(fields);
  const watched = list.filter(field => notifiableChoices(field).length || (field.type === 'repeater' && alertAnswerKeys(field.subFields).length));
  if (!watched.length) return [];
  const parents = list.filter(field => field.showWhen?.fieldId != null).map(field => String(field.showWhen.fieldId));
  return [...new Set([...watched.map(field => String(field.id)), ...parents])];
}

const SAFE_ANSWER_KEY = /^[A-Za-z_][A-Za-z0-9_]*$/;
const ALERT_KEYS_PER_QUERY = 40;

// Devuelve los ids de los registros con alerta. Sólo pide las respuestas que
// deciden la alerta, para que el historial siga sin descargar fotos ni firmas.
export async function loadPreventionAlerts(db, company, rows) {
  const formIds = [...new Set((rows || []).map(row => row.formulario_id).filter(id => id != null))];
  if (!company || !formIds.length) return new Set();
  const {data: forms, error} = await db.from('prevencion_formularios').select('id,campos').eq('empresa', company).in('id', formIds);
  if (error) throw error;
  const alerts = new Set();
  await Promise.all((forms || []).map(async form => {
    const keys = alertAnswerKeys(form.campos);
    if (!keys.length) return;
    const parts = keys.every(key => SAFE_ANSWER_KEY.test(key))
      ? Array.from({length: Math.ceil(keys.length / ALERT_KEYS_PER_QUERY)}, (_, i) => keys.slice(i * ALERT_KEYS_PER_QUERY, (i + 1) * ALERT_KEYS_PER_QUERY))
      : [null];
    const answers = new Map();
    for (const part of parts) {
      const fields = part ? `id,${part.map((key, i) => `k${i}:respuestas->${key}`).join(',')}` : 'id,respuestas';
      const page = await allChecklistPages(() => db.from('prevencion_respuestas').select(fields).eq('formulario_id', form.id));
      for (const row of page) {
        const current = answers.get(row.id) || {};
        if (part) part.forEach((key, i) => { current[key] = row[`k${i}`]; }); else Object.assign(current, row.respuestas);
        answers.set(row.id, current);
      }
    }
    for (const [id, values] of answers) if (hasNotifiableAnswer(form.campos, values)) alerts.add(id);
  }));
  return alerts;
}

// ---- Buscador y filtros del historial ----
const plain = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export function preventionLocalDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
export function filterPreventionHistory(rows, {search = '', form = '', project = '', from = '', to = '', onlyAlerts = false} = {}, alertIds = new Set()) {
  const words = plain(search).split(/\s+/).filter(Boolean);
  return (rows || []).filter(row => {
    if (form && String(row.formulario_id) !== String(form)) return false;
    if (project && (row.proyecto_nombre || '') !== project) return false;
    if (onlyAlerts && !alertIds.has(row.id)) return false;
    if (from || to) {
      const day = preventionLocalDate(row.created_at);
      if (!day || (from && day < from) || (to && day > to)) return false;
    }
    if (!words.length) return true;
    const text = plain([row.prevencion_formularios?.titulo, row.prevencion_formularios?.categoria, row.proyecto_nombre, row.inspector, row.id].join(' '));
    return words.every(word => text.includes(word));
  });
}
