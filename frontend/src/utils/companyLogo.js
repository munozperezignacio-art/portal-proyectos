// Logo corporativo: la fuente principal es `config_empresa.logo_url`, un
// archivo del bucket público `logos-empresa` de Supabase Storage. El navegador
// lo descarga y lo guarda en caché, así la base de datos no vuelve a leer el
// logo en cada carga de pantalla.
//
// `logo_base64` queda sólo como respaldo de transición para empresas cuyo logo
// todavía no se traslada a Storage.

export const COMPANY_LOGO_BUCKET = 'logos-empresa';
export const COMPANY_LOGO_MAX_BYTES = 5 * 1024 * 1024;
const LOGO_TYPES = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' };

const isHttpsUrl = value => typeof value === 'string' && /^https:\/\//i.test(value);
const isDataImage = value => typeof value === 'string' && /^data:image\//i.test(value);

// Fuente para <img>: URL de Storage o, en transición, el data URL antiguo.
export function companyLogoSrc(branding) {
  if (isHttpsUrl(branding?.logo_url)) return branding.logo_url;
  if (isDataImage(branding?.logo_base64)) return branding.logo_base64;
  return '';
}

// Las columnas livianas de identidad visual. Nunca incluye `logo_base64`.
export const BRANDING_COLUMNS = 'logo_url, color_primario, color_secundario';

// Trae `logo_base64` sólo cuando la empresa todavía no tiene `logo_url`.
// Después del traslado a Storage esta consulta deja de ejecutarse.
export async function withLegacyLogo(db, empresa, branding) {
  if (!branding || isHttpsUrl(branding.logo_url) || !empresa) return branding;
  const { data, error } = await db.from('config_empresa').select('logo_base64').eq('empresa', empresa).maybeSingle();
  if (error || !data?.logo_base64) return branding;
  return { ...branding, logo_base64: data.logo_base64 };
}

// jsPDF necesita los bytes de la imagen. Acepta data URL, URL https o bytes.
export async function companyLogoForPdf(logo) {
  if (!logo) return null;
  if (logo instanceof Uint8Array || isDataImage(logo)) return logo;
  if (!isHttpsUrl(logo)) return null;
  try {
    const response = await fetch(logo, { credentials: 'omit', signal: AbortSignal.timeout(8000) });
    if (!response.ok) return null;
    return new Uint8Array(await response.arrayBuffer());
  } catch {
    return null;
  }
}

export function validateCompanyLogoFile(file) {
  if (!file) return 'Selecciona una imagen.';
  if (!LOGO_TYPES[file.type]) return 'El logo debe ser PNG, JPG, WEBP o GIF.';
  if (file.size > COMPANY_LOGO_MAX_BYTES) return 'El logo no puede superar 5 MB.';
  return '';
}

// Sube el logo a `logos-empresa/<empresa>/logo-<uuid>.<ext>` y devuelve su URL
// pública. Cada versión tiene un nombre nuevo, así la caché nunca muestra uno viejo.
export async function uploadCompanyLogo(db, empresa, file) {
  const invalid = validateCompanyLogoFile(file);
  if (invalid) throw new Error(invalid);
  if (!empresa) throw new Error('Falta la empresa del logo.');
  const path = `${empresa}/logo-${crypto.randomUUID()}.${LOGO_TYPES[file.type]}`;
  const { error } = await db.storage.from(COMPANY_LOGO_BUCKET).upload(path, file, {
    contentType: file.type,
    cacheControl: '31536000',
    upsert: false,
  });
  if (error) throw error;
  return db.storage.from(COMPANY_LOGO_BUCKET).getPublicUrl(path).data.publicUrl;
}
