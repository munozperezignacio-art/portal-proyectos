// A quién se avisa cada cumplimiento preventivo pendiente, según las notificaciones de su rol.
// - Rol personalizado: manda su configuración (canales, formularios y si avisa solo lo propio o también lo de otras personas).
// - Rol sin personalizar: se conserva la regla general de la empresa, solo si está activa.
import { activeWorkNames } from './complianceWorks.mjs';

export const COMPLIANCE_EVENT = 'prevencion_cumplimiento_pendiente';
const list = value => Array.isArray(value) ? value : [];
const text = value => String(value ?? '').trim().toLowerCase();

/** Configuración del aviso por nombre de rol, sin los roles archivados. */
export function complianceRoleSettings(rows) {
  return new Map(list(rows).filter(row => row.roles?.nombre && !row.roles.archivado && row.settings?.[COMPLIANCE_EVENT])
    .map(row => [row.roles.nombre, { ...row.settings[COMPLIANCE_EVENT], role_id: row.role_id, role_name: row.roles.nombre }]));
}

/** Algún rol tiene el aviso encendido en al menos un canal. */
export const complianceRoleEnabled = settings => [...settings.values()].some(item => item.email || item.mobile || item.web);

/**
 * Destinatarios con lo que recibe cada uno: `own` (lo suyo) y `team` (lo de otras personas).
 * Cada elemento lleva `work`, la obra por la que se avisa. `worksByUser`: mapa usuario_id -> obras, o null si no se pudo leer.
 */
export function complianceAudience({ pending, users, rule, roleSettings, worksByUser, day }) {
  const people = list(users), general = rule?.activa ? rule : null;
  const roles = new Set(list(general?.destinatarios_roles)), ids = new Set(list(general?.destinatarios_usuarios).map(String));
  const worksOf = id => activeWorkNames(worksByUser?.get(Number(id)), day);
  const audience = [];
  for (const person of people) {
    const role = roleSettings.get(person.rol) || null;
    if (!role && !general) continue;
    const channels = role
      ? { email: role.email === true, web: role.web === true, mobile: role.mobile === true }
      : { email: general.canal_email === true, web: general.canal_plataforma === true, mobile: general.canal_push === true };
    if (!channels.email && !channels.web && !channels.mobile) continue;
    const seesTeam = role ? role.people === 'team' : roles.has(person.rol) || ids.has(String(person.id));
    const assigned = String(person.obras || '').split(',').map(text);
    const own = [], team = [];
    for (const item of list(pending)) {
      if (role?.forms === 'selected' && !list(role.form_ids).map(String).includes(String(item.formulario_id))) continue;
      const works = worksOf(item.usuario_id);
      if (String(item.usuario_id) === String(person.id)) { own.push({ ...item, work: works[0] || null }); continue; }
      if (!seesTeam) continue;
      const shared = works.find(work => assigned.includes('todas') || assigned.includes(text(work)));
      // "Sus obras": solo personas con una obra en ejecución en común.
      if (role && role.works !== 'all' && !shared) continue;
      team.push({ ...item, work: shared || works[0] || null });
    }
    if (own.length || team.length) audience.push({ id: String(person.id), name: person.nombre || '', email: String(person.correo || '').trim() || null, role, channels, own, team });
  }
  const known = new Set(people.map(person => text(person.correo)).filter(Boolean));
  const extra = general?.canal_email ? [...new Set(list(general.correos_adicionales).map(value => String(value || '').trim()).filter(value => value && !known.has(text(value))))] : [];
  for (const email of extra) audience.push({ id: null, name: '', email, role: null, channels: { email: true, web: false, mobile: false }, own: [], team: list(pending).map(item => ({ ...item, work: worksOf(item.usuario_id)[0] || null })) });
  return audience;
}

/** Marcas que la campana y el celular usan para respetar la configuración vigente del rol. */
export const complianceRolePayload = recipient => recipient.role ? {
  role_notification: true, role_id: recipient.role.role_id, role_name: recipient.role.role_name,
  channels: recipient.channels, push_enabled: recipient.channels.mobile, works_scope: recipient.role.works,
} : {};

/** Avisos dentro de Obraxis (campana y celular): lo propio, y lo de otros con el nombre de quien lo debe. */
export function complianceNotices(audience) {
  return list(audience).filter(recipient => recipient.id && (recipient.channels.web || recipient.channels.mobile)).flatMap(recipient => [
    ...recipient.own.map(item => ({ recipient, item, subject: `${item.registro_nombre} pendiente` })),
    ...recipient.team.map(item => ({ recipient, item, subject: `${item.trabajador_nombre || 'Responsable'}: ${item.registro_nombre} pendiente` })),
  ]);
}
