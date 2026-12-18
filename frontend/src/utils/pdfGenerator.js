import { loadPdfEngine } from '../services/documentEngines';
import { companyLogoForPdf } from './companyLogo';
import { groupQuestions } from '../components/questionMatrixRows.mjs';
import { visibleFormFields } from '../../../supabase/functions/_shared/formFields.mjs';
import { inlineFileValues, collectFileRefs } from './storedFiles';
import { instructionLines } from './richText';
import { createPdfKit, pdfDate, pdfDateTime } from './pdfDocumentKit.js';

const SHORT_TYPES = ['text', 'date', 'time', 'number', 'select', 'radio', 'checkbox', 'tel', 'email', 'rating', 'data_lookup'];
const blank = value => value === null || value === undefined || value === '' || (Array.isArray(value) && !value.length);

// Texto legible de una respuesta simple.
export function answerText(field, value) {
  if (blank(value)) return field?.type === 'checkbox' ? 'Sin alternativas marcadas' : 'Sin respuesta';
  if (Array.isArray(value)) return value.join(', ');
  if (typeof value === 'object') {
    if (value._display || value.nombre) return String(value._display || value.nombre);
    return Object.entries(value).filter(([key]) => !key.startsWith('_')).map(([, x]) => x).filter(Boolean).join(' · ') || 'Sin respuesta';
  }
  if (field?.type === 'date') return pdfDate(value);
  return String(value);
}

const comparable = value => String(value ?? '').trim().toLowerCase();

/**
 * Genera el PDF de un formulario o checklist con el diseño común de los
 * registros operacionales (el mismo del reporte de maquinaria).
 * metadata: { proyecto_nombre, inspector, fecha, registro }. Obra y autor
 * sólo se agregan como antecedentes cuando el formulario no los pregunta ya.
 * Retorna el PDF en Base64 sin prefijo.
 */
export async function generateFormPdf({ form, metadata = {}, answers: answerSource, mainSignature: signatureSource, companyLogo: logoSource }) {
  // Fotos y firmas en Storage llegan como referencia o URL firmada: jsPDF necesita el contenido.
  const needsStorage = collectFileRefs([answerSource, signatureSource]).size > 0 || /\/storage\/v1\/object\//.test(JSON.stringify([answerSource ?? null, signatureSource ?? null]));
  const supabase = needsStorage ? (await import('../supabaseClient')).supabase : null;
  const answers = needsStorage ? await inlineFileValues(supabase, answerSource || {}) : (answerSource || {});
  const mainSignature = needsStorage ? await inlineFileValues(supabase, signatureSource) : signatureSource;
  const jsPDF = await loadPdfEngine();
  const companyLogo = await companyLogoForPdf(logoSource);
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  const fields = visibleFormFields(form.campos || [], answers);
  const signatureField = (form.campos || []).find(field => field.type === 'signature');
  const today = new Date();
  // Una marca de tiempo completa se lleva a la fecha de Chile (un registro de noche no cambia de día).
  const recordDate = /^\d{4}-\d{2}-\d{2}T/.test(metadata.fecha || '') ? pdfDateTime(metadata.fecha).slice(0, 10)
    : /^\d{4}-\d{2}-\d{2}/.test(metadata.fecha || '') ? pdfDate(metadata.fecha)
    : `${String(today.getDate()).padStart(2, '0')}-${String(today.getMonth() + 1).padStart(2, '0')}-${today.getFullYear()}`;
  const revision = [form.revision, form.fecha_revision && pdfDate(form.fecha_revision)].filter(Boolean).join(' · ');
  const description = String(form.descripcion || '').trim();

  const kit = createPdfKit(doc, {
    header: {
      logo: companyLogo, company: form.empresa || 'Obraxis',
      title: form.titulo || 'Registro operacional',
      subtitle: description.length && description.length <= 90 ? description : '',
      meta: [['Registro', metadata.registro], ['Fecha', recordDate], ['Doc', form.codigo || 'N/A'], ['Rev', revision || 'N/A']],
    },
    footer: `Generado desde Obraxis · ${form.empresa || 'Registro operacional'}`,
  });

  // Antecedentes: sólo lo que el propio formulario no registra.
  const answered = new Set(Object.values(answers).flatMap(value => value && typeof value === 'object' && !Array.isArray(value) ? [value._display, value.nombre] : [value]).map(comparable).filter(Boolean));
  const context = [['Obra / proyecto', metadata.proyecto_nombre], ['Registrado por', metadata.inspector]]
    .filter(([, value]) => !blank(value) && !answered.has(comparable(value)));
  if (context.length) { kit.section('Antecedentes del registro'); kit.cells(context); }

  // Respuestas cortas se agrupan de a dos tarjetas por fila; las largas van a todo el ancho.
  let pending = [];
  const flush = () => { while (pending.length) kit.cells(pending.splice(0, 2)); };
  const push = (label, value, wide) => {
    if (wide) { flush(); kit.cells([[label, value]]); return; }
    pending.push([label, value]); if (pending.length === 2) flush();
  };
  let currentSection = '', lastSection = '';
  const enter = section => { if (section && section !== lastSection) { flush(); kit.section(section); lastSection = section; } };

  const imageOf = value => typeof value === 'string' ? value : value?.data || value?.url || null;

  groupQuestions(fields).forEach(({ field, rows, title }) => {
    if (!rows && field.type === 'heading') { currentSection = String(field.label || '').trim(); enter(currentSection); return; }
    if (!rows && field.type === 'instructions') {
      flush();
      for (const [text, style, size] of [[field.label, 'bold', 10], ...instructionLines(field)]) if (text) kit.paragraph(text, { size, style });
      kit.space(1);
      return;
    }
    if (!rows && field.type === 'notice') { flush(); kit.paragraph(field.label, { size: 9 }); return; }

    const parts = String(rows ? title : field.label || '').split(' · ');
    const section = parts.length > 1 ? parts.shift() : currentSection || 'Registro';
    const label = parts.join(' · ') || field.label || 'Campo';
    enter(section);

    if (rows) {
      flush();
      // Matrices anchas se dividen en bloques de 5 alternativas para no achicar la letra.
      for (let start = 0; start < field.options.length; start += 5) {
        const options = field.options.slice(start, start + 5);
        const first = options.length > 3 ? 70 : 90;
        kit.table({
          title: label,
          columns: ['Pregunta', ...options],
          widths: [first, ...options.map(() => (178 - first) / options.length)],
          rows: rows.map(({ field: row, question }) => [question, ...options.map(option => answers[row.id] === option ? 'X' : '')]),
        });
      }
      return;
    }

    const value = answers[field.id] ?? (field.id === signatureField?.id ? mainSignature : undefined);
    if (SHORT_TYPES.includes(field.type)) {
      const text = answerText(field, value);
      push(label, text, text.length > 70 || label.length > 90);
      if (field.type === 'data_lookup' && value && typeof value === 'object') {
        for (const [key, item] of Object.entries(value).filter(([k]) => !k.startsWith('_') && !['nombre'].includes(k))) {
          const column = field.sourceColumns?.find(c => c.key === key)?.label;
          if (column) push(column, blank(item) ? 'Sin información' : item);
        }
      }
      return;
    }
    flush();
    if (field.type === 'textarea') { kit.note(label, blank(value) ? 'Sin respuesta' : String(value)); return; }
    if (field.type === 'signature') {
      if (value) kit.image(label, imageOf(value), { maxWidth: 60, maxHeight: 24, caption: metadata.inspector || '' });
      else kit.cells([[label, 'Sin firma registrada']]);
      return;
    }
    if (field.type === 'photo') {
      if (value) kit.image(label, imageOf(value), { maxHeight: 85 });
      else kit.cells([[label, 'Sin fotografía']]);
      return;
    }
    if (field.type === 'attachments') {
      const files = Array.isArray(value) ? value : [];
      if (!files.length) { kit.cells([[label, 'Sin archivos adjuntos']]); return; }
      for (const file of files) {
        const data = imageOf(file);
        if (field.includeInPdf !== false && data && !(typeof data === 'string' && /^data:(?!image\/)/.test(data))) kit.image(label, data, { maxHeight: 85, caption: file.name });
        else kit.cells([[label, file.name || 'Archivo adjunto']]);
      }
      return;
    }
    if (field.type === 'repeater') {
      const instances = Array.isArray(value) ? value : [];
      if (!instances.length) { kit.cells([[label, 'Sin registros ingresados']]); return; }
      instances.forEach((instance, index) => {
        kit.subheading(`${label} · ${index + 1} de ${instances.length}`);
        for (const [subId, subValue] of Object.entries(instance || {})) {
          const sub = field.subFields?.find(item => item.id === subId);
          const subLabel = sub?.label || subId;
          if ((sub?.type === 'photo' || sub?.type === 'signature') && subValue) {
            flush(); kit.image(subLabel, imageOf(subValue), sub.type === 'signature' ? { maxWidth: 60, maxHeight: 24 } : { maxHeight: 70 });
          } else {
            const text = answerText(sub, subValue);
            push(subLabel, text, sub?.type === 'textarea' || text.length > 70);
          }
        }
        flush();
      });
      return;
    }
    push(label, answerText(field, value), false);
  });
  flush();

  // Firma principal guardada aparte en registros que no tienen un campo firma.
  if (mainSignature && !signatureField) {
    kit.section('Firma');
    kit.image('Firma de conformidad', imageOf(mainSignature), { maxWidth: 60, maxHeight: 24, caption: metadata.inspector || '' });
  }

  kit.finish();
  const pdfOutput = doc.output('datauristring');
  return pdfOutput.slice(pdfOutput.indexOf('base64,') + 7);
}
