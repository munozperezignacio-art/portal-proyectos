// Límite de intentos de clave para los enlaces públicos que piden enlace + clave.
//
// Usa la tabla formulario_publico_intentos, que sólo admite las acciones
// 'cargar' y 'enviar': aquí cada clave equivocada se anota como 'cargar', con
// el enlace resumido junto a un prefijo propio (`scope`) para no mezclarse con
// los formularios. Se cuentan sólo los intentos fallidos, así quien tiene la
// clave correcta nunca queda bloqueado por usar el portal.
export const ATTEMPT_WINDOW_MINUTES = 15;
export const MAX_FAILS_PER_IP = 10;
export const MAX_FAILS_PER_LINK = 50;

const sha256 = async value => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)))).map(byte => byte.toString(16).padStart(2, '0')).join('');

export const requestIp = request => String(request.headers.get('x-forwarded-for')?.split(',')[0] || 'unknown').trim().slice(0, 80);

export async function attemptGuard(db, { scope, token, ip, now = Date.now() }) {
  const [tokenHash, ipHash] = await Promise.all([sha256(`${scope}:${token}`), sha256(ip)]);
  const since = new Date(now - ATTEMPT_WINDOW_MINUTES * 60 * 1000).toISOString();
  const fails = () => db.from('formulario_publico_intentos').select('id', { count: 'exact', head: true }).eq('token_hash', tokenHash).eq('accion', 'cargar').eq('exitoso', false).gte('created_at', since);
  const [byIp, byLink] = await Promise.all([fails().eq('ip_hash', ipHash), fails()]);
  // Si no se puede leer el contador, se cierra: es un control de acceso.
  const unavailable = Boolean(byIp.error || byLink.error);
  const blocked = unavailable || (byIp.count || 0) >= MAX_FAILS_PER_IP || (byLink.count || 0) >= MAX_FAILS_PER_LINK;
  const fail = async () => { await db.from('formulario_publico_intentos').insert({ token_hash: tokenHash, ip_hash: ipHash, accion: 'cargar', exitoso: false }); };
  return { blocked, fail };
}
