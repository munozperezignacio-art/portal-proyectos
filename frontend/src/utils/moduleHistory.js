// Sincroniza el módulo abierto con el historial del navegador para que
// "Atrás" vuelva al módulo anterior en vez de salir de la plataforma.
// La URL solo lleva el identificador del módulo; el acceso real lo sigue
// validando App (canAccessCurrentModule), nunca la URL.
export const DASHBOARD_PATH = '/dashboard';
const MODULE_ID = /^[a-z][a-z0-9_]{0,40}$/;

export function moduleFromSearch(search = '') {
  const value = new URLSearchParams(search).get('modulo');
  return value && MODULE_ID.test(value) ? value : 'dashboard';
}

export function moduleUrl(module) {
  return module && module !== 'dashboard' && MODULE_ID.test(module)
    ? `${DASHBOARD_PATH}?modulo=${module}`
    : DASHBOARD_PATH;
}

export function isDashboardPath(pathname = '') {
  const normalized = pathname.toLowerCase().replace(/\/+$/, '');
  return normalized === DASHBOARD_PATH;
}

// Devuelve la URL a registrar en el historial, o null si ya coincide.
export function nextModuleEntry(module, location) {
  if (!isDashboardPath(location.pathname)) return null;
  if (moduleFromSearch(location.search) === module) return null;
  return moduleUrl(module);
}
