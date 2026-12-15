// Archivos de la app en Supabase Storage en vez de base64 dentro de Postgres.
//
// Una columna o respuesta que antes guardaba un data URL ("data:image/png;base64,...")
// ahora guarda una referencia corta:  storage://archivos-empresa/<empresa>/<modulo>/<uuid>.<ext>
// El bucket es privado: para mostrar o descargar el archivo se pide una URL firmada.
// Los data URL antiguos siguen funcionando, así el cambio no depende de trasladar
// todo de una vez.
//
// Copia idéntica en mobile/src/lib/storedFiles.mjs (lo verifica un test).

export const FILE_BUCKET = 'archivos-empresa';
export const FILE_REF_PREFIX = 'storage://';
export const FILE_MODULES = ['checklists', 'procedimientos', 'obras', 'facturas', 'asistencia', 'acreditaciones'];

const MIME_EXT = {
  'image/png': 'png', 'image/jpeg': 'jpg', 'image/jpg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif',
  'application/pdf': 'pdf',
  'application/msword': 'doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.ms-excel': 'xls',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
};
const DATA_URL = /^data:([a-z0-9.+-]+\/[a-z0-9.+-]+)(?:;[a-z0-9=.+-]+)*;base64,/i;
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export const isFileRef = value => typeof value === 'string' && value.startsWith(FILE_REF_PREFIX) && value.length < 1024;
export const isDataUrl = value => typeof value === 'string' && DATA_URL.test(value.slice(0, 200));
export const isHttpsUrl = value => typeof value === 'string' && /^https:\/\//i.test(value);
// Algo que se puede mostrar o descargar: data URL antiguo, referencia de Storage o URL firmada.
export const isFileValue = value => isDataUrl(value) || isFileRef(value) || isHttpsUrl(value);
export const isImageValue = value => typeof value === 'string' && (/^data:image\//i.test(value) || (isFileRef(value) && /\.(png|jpe?g|webp|gif)$/i.test(value)) || isHttpsUrl(value));

export const fileRef = (bucket, path) => `${FILE_REF_PREFIX}${bucket}/${path}`;
export function parseFileRef(ref) {
  if (!isFileRef(ref)) return null;
  const rest = ref.slice(FILE_REF_PREFIX.length);
  const slash = rest.indexOf('/');
  if (slash < 1 || rest.includes('..')) return null;
  return { bucket: rest.slice(0, slash), path: rest.slice(slash + 1) };
}

export function dataUrlMime(value) {
  const match = isDataUrl(value) ? value.slice(0, 200).match(DATA_URL) : null;
  return match ? match[1].toLowerCase() : '';
}

export function base64ToBytes(base64) {
  const clean = String(base64).replace(/[^A-Za-z0-9+/]/g, '');
  const bytes = new Uint8Array(Math.floor(clean.length * 3 / 4));
  let buffer = 0, bits = 0, index = 0;
  for (let i = 0; i < clean.length; i++) {
    buffer = (buffer << 6) | B64.indexOf(clean[i]);
    bits += 6;
    if (bits >= 8) { bits -= 8; bytes[index++] = (buffer >> bits) & 0xff; }
  }
  return bytes.subarray(0, index);
}

export function bytesToBase64(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + (i + 1 < bytes.length ? B64[(n >> 6) & 63] : '=') + (i + 2 < bytes.length ? B64[n & 63] : '=');
  }
  return out;
}

export function decodeDataUrl(value) {
  const mime = dataUrlMime(value);
  if (!mime) return null;
  return { mime, bytes: base64ToBytes(value.slice(value.indexOf(',') + 1)) };
}

// fetch() decodifica un data URL en código nativo: con archivos de varios MB es
// mucho más rápido que base64ToBytes y no agota la CPU de una Edge Function.
export async function dataUrlBytes(value) {
  if (typeof fetch === 'function') {
    try {
      const response = await fetch(value);
      if (response.ok) return new Uint8Array(await response.arrayBuffer());
    } catch {
      // Sin soporte para data URL: se usa la versión en JavaScript.
    }
  }
  return base64ToBytes(value.slice(value.indexOf(',') + 1));
}

// La primera carpeta es la empresa: las políticas de Storage la comparan con la
// empresa del usuario, así que debe ir tal cual.
export function filePath(empresa, modulo, mime, uuid) {
  if (typeof empresa !== 'string' || !/^[A-Za-z0-9 _.-]{1,80}$/.test(empresa) || empresa.startsWith('.')) throw new Error('Empresa no válida para guardar archivos.');
  if (!FILE_MODULES.includes(modulo)) throw new Error('Módulo de archivo no válido.');
  const ext = MIME_EXT[mime];
  if (!ext) throw new Error('Tipo de archivo no permitido.');
  const id = uuid || globalThis.crypto?.randomUUID?.();
  if (!id) throw new Error('No se pudo generar el nombre del archivo.');
  return `${empresa}/${modulo}/${id}.${ext}`;
}

// Sube un data URL y devuelve su referencia. Cualquier otro valor vuelve igual.
// `cache` (un Map opcional) evita subir dos veces la misma imagen, por ejemplo la
// firma principal que también va copiada en el campo de firma.
export async function storeDataUrl(db, { empresa, modulo, uuid, cache }, value, uploaded = []) {
  if (cache?.has(value)) return cache.get(value);
  const mime = dataUrlMime(value);
  if (!mime) return value;
  const path = filePath(empresa, modulo, mime, uuid);
  const bytes = await dataUrlBytes(value);
  const { error } = await db.storage.from(FILE_BUCKET).upload(path, bytes, { contentType: mime, upsert: false });
  if (error) throw error;
  uploaded.push(path);
  const ref = fileRef(FILE_BUCKET, path);
  cache?.set(value, ref);
  return ref;
}

// Recorre respuestas (objetos, listas, adjuntos) y sube cada data URL, de a uno
// para no tener todos los archivos en memoria al mismo tiempo.
export async function storeDataUrlsDeep(db, options, value, uploaded = []) {
  if (isDataUrl(value)) return storeDataUrl(db, options, value, uploaded);
  if (Array.isArray(value)) {
    const out = [];
    for (const item of value) out.push(await storeDataUrlsDeep(db, options, item, uploaded));
    return out;
  }
  if (value && typeof value === 'object') {
    const out = {};
    for (const [key, item] of Object.entries(value)) out[key] = await storeDataUrlsDeep(db, options, item, uploaded);
    return out;
  }
  return value;
}

// Si falla el guardado de la fila, se borran los archivos recién subidos.
export async function removeUploaded(db, uploaded) {
  if (!uploaded?.length) return;
  await db.storage.from(FILE_BUCKET).remove(uploaded).catch(() => {});
}

export function collectFileRefs(value, out = new Set()) {
  if (isFileRef(value)) out.add(value);
  else if (Array.isArray(value)) value.forEach(item => collectFileRefs(item, out));
  else if (value && typeof value === 'object') Object.values(value).forEach(item => collectFileRefs(item, out));
  return out;
}

// Para datos que llegan de afuera (portales públicos): una referencia sólo se
// acepta si ya estaba guardada en esa misma fila, así nadie apunta a archivos
// de otra empresa; una URL de Storage tampoco se guarda en lugar del archivo.
export function keepKnownRefs(value, known) {
  if (typeof value === 'string') {
    if (value.startsWith(FILE_REF_PREFIX)) return known.has(value) ? value : '';
    if (/^https?:\/\//i.test(value) && value.includes('/storage/v1/object/')) return '';
    return value;
  }
  if (Array.isArray(value)) return value.map(item => keepKnownRefs(item, known));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, keepKnownRefs(item, known)]));
  return value;
}

function replaceRefs(value, urls) {
  if (isFileRef(value)) return urls.get(value) || '';
  if (Array.isArray(value)) return value.map(item => replaceRefs(item, urls));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, replaceRefs(item, urls)]));
  return value;
}

// Devuelve una copia con cada referencia cambiada por una URL firmada. Sirve
// para mostrar; nunca guardes de vuelta el resultado (las URL vencen).
export async function signFileRefs(db, value, expiresIn = 3600) {
  const refs = [...collectFileRefs(value)];
  if (!refs.length) return value;
  const byBucket = new Map();
  for (const ref of refs) {
    const parsed = parseFileRef(ref);
    if (!parsed) continue;
    if (!byBucket.has(parsed.bucket)) byBucket.set(parsed.bucket, []);
    byBucket.get(parsed.bucket).push([ref, parsed.path]);
  }
  const urls = new Map();
  for (const [bucket, items] of byBucket) {
    for (let i = 0; i < items.length; i += 500) {
      const chunk = items.slice(i, i + 500);
      const { data, error } = await db.storage.from(bucket).createSignedUrls(chunk.map(([, path]) => path), expiresIn);
      if (error) continue;
      (data || []).forEach((item, index) => { if (item?.signedUrl) urls.set(chunk[index][0], item.signedUrl); });
    }
  }
  return replaceRefs(value, urls);
}

// URL para abrir o descargar un valor suelto (columna de archivo).
export async function signedFileUrl(db, value, { expiresIn = 600, download } = {}) {
  if (isDataUrl(value) || isHttpsUrl(value)) return value;
  const parsed = parseFileRef(value);
  if (!parsed) return '';
  const { data, error } = await db.storage.from(parsed.bucket).createSignedUrl(parsed.path, expiresIn, download ? { download } : undefined);
  if (error) throw error;
  return data?.signedUrl || '';
}

// jsPDF y los correos necesitan el contenido: devuelve un data URL para un data
// URL, una referencia o una URL firmada. Si no se puede leer, devuelve ''.
export async function fileValueAsDataUrl(db, value) {
  if (isDataUrl(value)) return value;
  let url = value;
  try {
    if (isFileRef(value)) url = await signedFileUrl(db, value, { expiresIn: 120 });
    if (!isHttpsUrl(url)) return '';
    const response = await fetch(url, { credentials: 'omit' });
    if (!response.ok) return '';
    const mime = (response.headers.get('content-type') || 'application/octet-stream').split(';')[0];
    return `data:${mime};base64,${bytesToBase64(new Uint8Array(await response.arrayBuffer()))}`;
  } catch {
    return '';
  }
}

// Igual que fileValueAsDataUrl, pero para todo un objeto de respuestas: cambia
// referencias y URL de Storage por data URL (para jsPDF). Lo demás queda igual.
export async function inlineFileValues(db, value) {
  if (isFileRef(value) || (isHttpsUrl(value) && value.includes('/storage/v1/object/'))) return (await fileValueAsDataUrl(db, value)) || value;
  if (Array.isArray(value)) { const out = []; for (const item of value) out.push(await inlineFileValues(db, item)); return out; }
  if (value && typeof value === 'object') { const out = {}; for (const [key, item] of Object.entries(value)) out[key] = await inlineFileValues(db, item); return out; }
  return value;
}
