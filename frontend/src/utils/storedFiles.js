// Archivos en Supabase Storage (bucket privado `archivos-empresa`).
// La lógica común está en supabase/functions/_shared/storedFiles.mjs; aquí van
// los ayudantes del navegador: subir un File y abrir o descargar un archivo.
import { FILE_BUCKET, fileRef, filePath, signedFileUrl } from '../../../supabase/functions/_shared/storedFiles.mjs';

export * from '../../../supabase/functions/_shared/storedFiles.mjs';

const EXT_MIME = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };

export function fileMime(file) {
  if (file?.type && file.type !== 'application/octet-stream') return file.type === 'image/jpg' ? 'image/jpeg' : file.type;
  const ext = String(file?.name || '').split('.').pop().toLowerCase();
  return EXT_MIME[ext] || '';
}

// Sube un archivo del navegador y devuelve la referencia para guardar en la fila.
export async function uploadFile(db, empresa, modulo, file) {
  const mime = fileMime(file);
  const path = filePath(empresa, modulo, mime);
  const { error } = await db.storage.from(FILE_BUCKET).upload(path, file, { contentType: mime, upsert: false });
  if (error) throw error;
  return fileRef(FILE_BUCKET, path);
}

// Lo mismo para una imagen que ya está como data URL (por ejemplo una firma dibujada).
export async function uploadDataUrl(db, empresa, modulo, dataUrl) {
  const blob = await (await fetch(dataUrl)).blob();
  return uploadFile(db, empresa, modulo, blob);
}

// Abre o descarga un archivo guardado como data URL antiguo o como referencia.
export async function openStoredFile(db, value, name) {
  if (!value) return;
  const url = await signedFileUrl(db, value, { expiresIn: 300, download: name || undefined });
  if (!url) throw new Error('No se pudo abrir el archivo.');
  const link = document.createElement('a');
  link.href = url;
  if (name) link.download = name;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  link.remove();
}
