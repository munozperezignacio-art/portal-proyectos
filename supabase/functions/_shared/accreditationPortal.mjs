// Guardado del minisitio de acreditación (subcontratistas y proveedores).
//
// El minisitio sólo puede SUBIR archivos. La revisión (Aprobado / Rechazado,
// motivo y fecha) la hace la empresa desde Obraxis. Por eso el servidor no
// confía en el estado que manda el navegador:
//   - Un documento con el mismo archivo que ya estaba guardado conserva lo que
//     tenía en la base (estado, motivo, fecha de revisión).
//   - Un archivo nuevo entra siempre como "Pendiente de Revisión".
//   - Un "archivo" que no es un archivo (texto suelto en su lugar) se ignora.
//   - Un documento o persona que ya estaba y no viene en el envío se conserva:
//     el minisitio no borra.
// Así una pestaña abierta desde antes no revierte una aprobación hecha después,
// y nadie puede autoaprobar un documento armando la petición a mano.

import { isDataUrl, isFileRef } from './storedFiles.mjs';

export const PENDING_STATUS = 'Pendiente de Revisión';

const text = (value, max = 160) => String(value ?? '').trim().slice(0, max);
const isObject = value => value && typeof value === 'object' && !Array.isArray(value);
const fileOf = doc => (isObject(doc) && typeof doc.base64 === 'string' ? doc.base64 : '');
const rutKey = value => String(value ?? '').replace(/[^0-9kK]/g, '').toUpperCase();
const plateKey = value => String(value ?? '').replace(/[^0-9a-zA-Z]/g, '').toUpperCase();

function mergeDoc(stored, incoming, today) {
  const file = fileOf(incoming);
  if (!file) return stored ?? undefined;
  if (stored && fileOf(stored) === file) return stored;
  // Sólo entra un archivo de verdad (data URL) o una referencia de Storage.
  // Cualquier otro texto se descarta: ese valor se abre después en el
  // navegador de quien revisa y no puede ser algo escrito a mano.
  if (!isDataUrl(file) && !isFileRef(file)) return stored ?? undefined;
  return {
    fileName: text(incoming.fileName, 200) || 'documento',
    base64: file,
    uploadedAt: text(incoming.uploadedAt, 20) || today,
    status: PENDING_STATUS,
    motivo_rechazo: null,
  };
}

export function mergeDocMap(stored, incoming, today) {
  const base = isObject(stored) ? stored : {};
  const next = { ...base };
  if (!isObject(incoming)) return next;
  for (const [key, doc] of Object.entries(incoming)) {
    const safeKey = text(key, 80);
    if (!safeKey || safeKey === '__proto__') continue;
    const merged = mergeDoc(base[safeKey], doc, today);
    if (merged) next[safeKey] = merged;
  }
  return next;
}

// Personas por RUT y equipos por patente/código: el orden de la lista no
// importa y lo nuevo se agrega al final.
function mergeList(stored, incoming, keyOf, fields, today) {
  const list = Array.isArray(stored) ? stored.map(item => ({ ...item })) : [];
  const index = new Map(list.map((item, position) => [keyOf(item), position]).filter(([key]) => key));
  for (const raw of Array.isArray(incoming) ? incoming : []) {
    if (!isObject(raw)) continue;
    const key = keyOf(raw);
    if (!key) continue;
    const position = index.get(key);
    if (position === undefined) {
      const item = Object.fromEntries(fields.map(field => [field, text(raw[field])]));
      item.docs = mergeDocMap({}, raw.docs, today);
      index.set(key, list.length);
      list.push(item);
    } else {
      const current = list[position];
      for (const field of fields) if (text(raw[field])) current[field] = text(raw[field]);
      current.docs = mergeDocMap(current.docs, raw.docs, today);
    }
  }
  return list;
}

export function mergePortalSubmission(entity, body, today = new Date().toLocaleDateString('es-CL')) {
  return {
    companyDocs: mergeDocMap(entity?.companyDocs, body?.companyDocs, today),
    personalList: mergeList(entity?.personalList, body?.personalList, item => rutKey(item?.rut), ['nombre', 'rut', 'cargo'], today),
    equiposList: mergeList(entity?.equiposList, body?.equiposList, item => plateKey(item?.patente_codigo), ['tipo_equipo', 'patente_codigo', 'marca_modelo'], today),
  };
}

// Lo que el minisitio muestra de la empresa que solicita la acreditación.
export function portalBrand(entity, branding) {
  const logoUrl = typeof branding?.logo_url === 'string' && /^https:\/\//i.test(branding.logo_url) ? branding.logo_url : null;
  const logoBase64 = !logoUrl && typeof branding?.logo_base64 === 'string' && /^data:image\//i.test(branding.logo_base64) ? branding.logo_base64 : null;
  return {
    nombre: text(branding?.razon_social) || text(entity?.empresa) || '',
    logo_url: logoUrl,
    logo_base64: logoBase64,
    color_primario: text(branding?.color_primario, 20) || null,
  };
}
