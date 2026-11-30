import {can} from './permissionsCatalog.js';

// Read-only role exploration must never authorize mutations.
export function machineryPermission(user, permissions, section, action, loading=false) {
  if (loading || (user?._rolePreview && !['ver','descargar'].includes(action))) return false;
  return can(user, permissions, `maquinaria.${section}.${action}`);
}
