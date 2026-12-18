import { visibleFormFields } from '../../../supabase/functions/_shared/formFields.mjs';

// Convierte un registro en la lista de preguntas con su respuesta, en el orden
// del formulario. Las imágenes y firmas quedan como entradas aparte para que la
// pantalla las muestre sólo cuando se piden.
const blank = value => value === null || value === undefined || value === '' || (Array.isArray(value) && !value.length);
const isImage = value => typeof value === 'string' && (/^data:image\//.test(value) || /\/storage\/v1\/object\//.test(value) || /^storage:\/\//.test(value));
const fileList = value => (Array.isArray(value) ? value : [value]).map((item, index) => typeof item === 'string'
  ? { src: item, name: `Imagen ${index + 1}` }
  : { src: item?.data || item?.url || '', name: item?.name || `Imagen ${index + 1}` }).filter(file => isImage(file.src));
const isFileList = value => Array.isArray(value) && value.length > 0 && value.every(item => item && typeof item === 'object' && isImage(item.data || item.url));
const chileDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value) ? value.split('-').reverse().join('-') : value;

function answerText(field, value) {
  if (blank(value)) return field?.type === 'checkbox' ? 'Sin alternativas marcadas' : 'Sin respuesta';
  if (Array.isArray(value)) return value.map(item => answerText(null, item)).join(', ');
  if (typeof value === 'object') {
    if (value._display || value.nombre) return String(value._display || value.nombre);
    return Object.entries(value).filter(([key]) => !key.startsWith('_')).map(([, item]) => item).filter(item => !blank(item)).join(' · ') || 'Sin respuesta';
  }
  return field?.type === 'date' ? chileDate(String(value)) : String(value);
}

// Alternativa marcada en «Respuestas que generan una notificación».
function alerts(field, value) {
  if (!['select', 'radio', 'checkbox'].includes(field?.type) || !Array.isArray(field.notifyAnswers) || !Array.isArray(field.options)) return false;
  return field.notifyAnswers.some(choice => typeof choice === 'string' && field.options.includes(choice)
    && (value === choice || (field.type === 'checkbox' && Array.isArray(value) && value.includes(choice))));
}

function entriesFor(fields, answers, signature) {
  const list = Array.isArray(fields) ? fields : [];
  const known = new Set(list.map(field => String(field.id)));
  const entries = [];
  for (const field of visibleFormFields(list, answers)) {
    const label = String(field.label || field.id || 'Pregunta');
    const value = answers?.[field.id];
    const key = String(field.id);
    if (field.type === 'instructions') continue;
    if (field.type === 'heading') { entries.push({ key, kind: 'heading', label }); continue; }
    if (field.type === 'signature' || field.type === 'photo') {
      const src = isImage(value) ? value : field.type === 'signature' && isImage(signature) ? signature : '';
      entries.push(src ? { key, kind: 'images', label, signature: field.type === 'signature', files: [{ src, name: label }] } : { key, kind: 'text', label, text: 'Sin respuesta' });
      continue;
    }
    if (field.type === 'attachments' || isFileList(value)) {
      const files = fileList(value || []);
      entries.push(files.length ? { key, kind: 'images', label, files } : { key, kind: 'text', label, text: 'Sin respuesta' });
      continue;
    }
    if (field.type === 'repeater') {
      const rows = (Array.isArray(value) ? value : []).map(row => entriesFor(field.subFields, row || {}, null));
      entries.push(rows.length ? { key, kind: 'rows', label, rows } : { key, kind: 'text', label, text: 'Sin registros' });
      continue;
    }
    if (isImage(value)) { entries.push({ key, kind: 'images', label, files: [{ src: value, name: label }] }); continue; }
    entries.push({ key, kind: 'text', label, text: answerText(field, value), alert: alerts(field, value) });
  }
  // Respuestas guardadas que el formulario ya no pregunta: se conservan al final.
  for (const [key, value] of Object.entries(answers || {})) {
    if (known.has(key) || key.startsWith('_') || blank(value)) continue;
    const label = `Dato sin pregunta asociada (${key})`;
    if (isImage(value) || isFileList(value)) entries.push({ key, kind: 'images', label, files: fileList(value) });
    else entries.push({ key, kind: 'text', label, text: answerText(null, value) });
  }
  return entries;
}

export function preventionDetailEntries(detail) {
  const answers = detail?.respuestas || {};
  // El formato guardado junto al registro manda sobre la plantilla actual.
  const form = answers._qr_formulario || detail?.prevencion_formularios || {};
  const fields = Array.isArray(form.campos) ? form.campos : form.campos?.items || [];
  return entriesFor(fields, answers, detail?.firma_url);
}

export const countDetailImages = entries => entries.reduce((total, entry) => total
  + (entry.kind === 'images' ? entry.files.length : entry.kind === 'rows' ? entry.rows.reduce((sum, row) => sum + countDetailImages(row), 0) : 0), 0);

// Preguntas cuya respuesta genera alerta, incluidas las de grupos repetibles.
export const detailAlerts = entries => entries.flatMap(entry => entry.kind === 'rows'
  ? entry.rows.flatMap((row, index) => detailAlerts(row).map(item => ({ ...item, label: `${entry.label} · Registro ${index + 1} · ${item.label}` })))
  : entry.alert ? [{ label: entry.label, text: entry.text }] : []);
