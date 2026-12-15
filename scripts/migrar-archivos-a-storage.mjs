#!/usr/bin/env node
// Traslada a Supabase Storage los archivos que todavía están como base64 dentro
// de Postgres (logos, imágenes de obras, PDF de procedimientos y PTS, facturas,
// firmas de asistencia, fotos/firmas de checklists y documentos que suben
// subcontratos y proveedores en el minisitio de acreditaciones).
//
// Requiere la migración 20261214194911_archivos_en_storage.sql ya aplicada.
//
//   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/migrar-archivos-a-storage.mjs           # sólo cuenta
//   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/migrar-archivos-a-storage.mjs --apply   # traslada
//   ... --tablas=acreditaciones_subcontratos,acreditaciones_proveedores                                # sólo esas tablas
//
// Va fila por fila para no cargar la base. Cada fila se sube primero a Storage y
// recién después se reemplaza su valor; si la actualización falla, se borran los
// archivos subidos de esa fila. Se puede volver a correr: sólo toma lo que sigue
// como data URL.
import { storeDataUrlsDeep, collectFileRefs, isDataUrl, decodeDataUrl } from '../supabase/functions/_shared/storedFiles.mjs';

const url = process.env.SUPABASE_URL?.replace(/\/$/, '');
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const apply = process.argv.includes('--apply');
if (!url || !key) { console.error('Faltan SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY.'); process.exit(1); }
const headers = { apikey: key, Authorization: `Bearer ${key}` };
const encodePath = path => path.split('/').map(encodeURIComponent).join('/');

async function rest(path, init = {}) {
  const response = await fetch(`${url}/rest/v1/${path}`, { ...init, headers: { ...headers, 'Content-Type': 'application/json', ...(init.headers || {}) } });
  if (!response.ok) throw new Error(`${init.method || 'GET'} ${path.split('?')[0]}: ${response.status} ${await response.text()}`);
  return response.status === 204 ? null : response.json();
}

// La API de Storage con la forma de supabase-js que espera storedFiles.mjs.
const db = {
  storage: {
    from: bucket => ({
      async upload(path, bytes, { contentType, upsert = false, cacheControl } = {}) {
        const response = await fetch(`${url}/storage/v1/object/${bucket}/${encodePath(path)}`, {
          method: 'POST', body: bytes,
          headers: { ...headers, 'Content-Type': contentType, 'x-upsert': String(upsert), ...(cacheControl ? { 'cache-control': `max-age=${cacheControl}` } : {}) },
        });
        return { error: response.ok ? null : new Error(`Storage ${response.status}: ${await response.text()}`) };
      },
      async remove(paths) {
        const response = await fetch(`${url}/storage/v1/object/${bucket}`, { method: 'DELETE', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify({ prefixes: paths }) });
        return { error: response.ok ? null : new Error(`Storage ${response.status}`) };
      },
    }),
  },
};

const LOGO_EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' };

const jobs = [
  { table: 'config_empresa', columns: ['logo_base64'], logo: true },
  { table: 'obras', columns: ['imagen_base64'], modulo: 'obras' },
  { table: 'prevencion_procedimientos', columns: ['archivo_base64'], modulo: 'procedimientos' },
  { table: 'pts_versiones', columns: ['archivo_base64'], modulo: 'procedimientos' },
  { table: 'estados_pago_obra', columns: ['factura_archivo_base64'], modulo: 'facturas' },
  { table: 'asistencia_personal', columns: ['firma_base64', 'firma_salida_base64'], modulo: 'asistencia' },
  { table: 'prevencion_respuestas', columns: ['respuestas', 'firma_url'], modulo: 'checklists', company: 'prevencion_formularios(empresa),obras(empresa)' },
  { table: 'acreditaciones_subcontratos', columns: ['companyDocs', 'personalList', 'equiposList'], modulo: 'acreditaciones' },
  { table: 'acreditaciones_proveedores', columns: ['companyDocs', 'personalList', 'equiposList'], modulo: 'acreditaciones' },
];
// Para trasladar sólo algunas tablas: --tablas=acreditaciones_subcontratos,acreditaciones_proveedores
const only = process.argv.find(arg => arg.startsWith('--tablas='))?.slice(9).split(',').filter(Boolean);

async function migrateRow(job, row) {
  const empresa = job.company ? (row.prevencion_formularios?.empresa || row.obras?.empresa) : row.empresa;
  if (!empresa) throw new Error('sin empresa');
  const values = (await rest(`${job.table}?id=eq.${row.id}&select=${job.columns.join(',')}`))[0] || {};
  const pending = job.columns.filter(column => JSON.stringify(values[column] ?? null).includes('"data:'));
  if (!pending.length) return { files: 0, bytes: 0 };
  const bytes = pending.reduce((sum, column) => sum + JSON.stringify(values[column]).length, 0);
  if (!apply) return { files: pending.length, bytes };
  const uploaded = [], patch = {};
  try {
    if (job.logo) {
      const file = decodeDataUrl(values.logo_base64);
      if (!file || !LOGO_EXT[file.mime]) throw new Error(`logo de ${empresa} con formato no admitido`);
      const path = `${empresa}/logo-${crypto.randomUUID()}.${LOGO_EXT[file.mime]}`;
      const { error } = await db.storage.from('logos-empresa').upload(path, file.bytes, { contentType: file.mime, cacheControl: '31536000' });
      if (error) throw error;
      patch.logo_url = `${url}/storage/v1/object/public/logos-empresa/${encodePath(path)}`;
      patch.logo_base64 = null;
    } else {
      const options = { empresa, modulo: job.modulo, cache: new Map() };
      for (const column of pending) patch[column] = await storeDataUrlsDeep(db, options, values[column], uploaded);
      if (JSON.stringify(patch).includes('"data:')) throw new Error('quedó un data URL sin trasladar');
    }
    await rest(`${job.table}?id=eq.${row.id}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(patch) });
  } catch (error) {
    if (uploaded.length) await db.storage.from('archivos-empresa').remove(uploaded);
    throw error;
  }
  return { files: job.logo ? 1 : collectFileRefs(patch).size, bytes };
}

let failed = 0;
for (const job of jobs.filter(job => !only?.length || only.includes(job.table))) {
  let last = 0, rows = 0, files = 0, bytes = 0;
  for (;;) {
    const select = ['id', job.company || 'empresa'].join(',');
    const page = await rest(`${job.table}?select=${select}&id=gt.${last}&order=id&limit=100`);
    for (const row of page) {
      last = row.id;
      try {
        const result = await migrateRow(job, row);
        if (result.files) { rows++; files += result.files; bytes += result.bytes; }
      } catch (error) {
        failed++;
        console.error(`  ${job.table} id ${row.id}: ${error.message}`);
      }
    }
    if (page.length < 100) break;
  }
  console.log(`${job.table}: ${rows} filas, ${files} ${apply ? 'archivos trasladados' : 'columnas con archivos'}, ~${(bytes / 1048576).toFixed(1)} MB${apply ? '' : ' (sin cambios)'}`);
}
if (!apply) console.log('\nSólo se contó. Para trasladar, vuelve a correr con --apply.');
if (failed) { console.error(`\n${failed} filas con error; vuelve a correr el script para reintentarlas.`); process.exit(1); }
