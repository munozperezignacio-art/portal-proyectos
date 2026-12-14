import {useCallback, useEffect, useState} from 'react';

// Sincroniza el módulo abierto (y sus submódulos) con el historial del
// navegador para que "Atrás" vuelva a la pantalla anterior en vez de salir
// de la plataforma. La URL solo lleva identificadores; el acceso real lo
// siguen validando App (canAccessCurrentModule) y cada módulo, nunca la URL.
export const DASHBOARD_PATH = '/dashboard';
const MODULE_ID = /^[a-z][a-z0-9_]{0,40}$/;
const NAV_VALUE = /^[A-Za-z0-9_-]{1,64}$/;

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

// Estado que se guarda junto a cada entrada del historial.
export function moduleState(module) {
  return {obraxis: {modulo: module, nav: {}}};
}

// Devuelve la URL a registrar en el historial, o null si ya coincide.
export function nextModuleEntry(module, location) {
  if (!isDashboardPath(location.pathname)) return null;
  if (moduleFromSearch(location.search) === module) return null;
  return moduleUrl(module);
}

// Valor de un submódulo para la entrada actual del historial. Se lee del
// estado de la entrada (Atrás, Adelante, recargar). Desde la URL solo se
// aceptan las claves que el módulo valida por su cuenta (fromUrl), así un
// enlace armado a mano no abre secciones que el menú no ofrece.
export function readNavValue({state, search, module, key, fromUrl = false}) {
  const nav = state?.obraxis;
  if (nav?.modulo === module && Object.hasOwn(nav.nav || {}, key)) {
    const value = nav.nav[key];
    return value == null || NAV_VALUE.test(value) ? value ?? null : null;
  }
  if (!fromUrl || moduleFromSearch(search) !== module) return null;
  const value = new URLSearchParams(search).get(key);
  return value && NAV_VALUE.test(value) ? value : null;
}

// Nueva entrada del historial para un cambio de submódulo, o null si no cambia.
export function nextNavEntry({state, module, key, value}) {
  const current = state?.obraxis?.modulo === module ? state.obraxis.nav || {} : {};
  const next = value == null || value === '' ? null : String(value);
  if (!NAV_VALUE.test(next ?? '_') || (current[key] ?? null) === next) return null;
  const nav = {...current, [key]: next};
  const params = new URLSearchParams({modulo: module});
  for (const [name, item] of Object.entries(nav)) if (item != null) params.set(name, item);
  return {url: `${DASHBOARD_PATH}?${params}`, state: {obraxis: {modulo: module, nav}}};
}

// Igual que useState, pero cada cambio queda como entrada del historial.
// `empty` es el valor que representa el menú del módulo ('' o null).
export function useHistoryState(module, key, empty, {fromUrl = false} = {}) {
  const read = useCallback(() => readNavValue({state: window.history.state, search: window.location.search, module, key, fromUrl}) ?? empty, [module, key, empty, fromUrl]);
  const [value, setValue] = useState(read);
  useEffect(() => {
    const onPop = () => setValue(read());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [read]);
  const update = useCallback(nextValue => {
    setValue(nextValue);
    if (typeof nextValue === 'function' || !isDashboardPath(window.location.pathname)) return;
    const entry = nextNavEntry({state: window.history.state, module, key, value: nextValue === empty ? null : nextValue});
    if (entry) window.history.pushState(entry.state, '', entry.url);
  }, [module, key, empty]);
  return [value, update];
}
