// Cargo a obra: revisión mensual con la obra.
// Maquinaria emite y envía; en la obra revisa Oficina Técnica y aprueba el administrador.
// Las mismas reglas están en la base (maquinaria_cargo_obra_enviar / _decidir / _reabrir),
// que es la que manda. Esto solo sirve para mostrar el estado y avisar qué falta.
import {can, mergePermissions} from './permissionsCatalog.js';

export const REVIEW_STATES = {
  sin_enviar: {label: 'Sin enviar a la obra', tone: 'slate'},
  revision: {label: 'En Oficina Técnica', tone: 'indigo'},
  aprobacion: {label: 'Con administrador', tone: 'violet'},
  comentarios: {label: 'Con comentarios', tone: 'orange'},
  aprobado: {label: 'Aprobado', tone: 'emerald'},
};
export const REVIEW_PERMISSIONS = {revisores: 'obras.maquinaria.revisar', aprobadores: 'obras.maquinaria.aprobar'};
export const reviewState = item => (item?.estado === 'emitido' && item?.revision_estado) || 'sin_enviar';
/** En la obra o aprobado: no se edita ni se elimina sin reabrirlo. */
export const isLocked = item => ['revision', 'aprobacion', 'aprobado'].includes(reviewState(item));

const norm = value => String(value || '').trim().toLowerCase();
const ids = value => (Array.isArray(value) ? value : []).map(Number).filter(Number.isFinite);
const unique = list => [...new Set(list)];

/** La obra está asignada al usuario: su lista de obras la nombra o dice "Todas". */
export function hasWorkAssigned(user, workName) {
  const names = String(user?.obras || '').split(',').map(norm);
  return names.includes('todas') || (Boolean(norm(workName)) && names.includes(norm(workName)));
}

/** Personas por defecto: Oficina Técnica y Administrador de contrato de la ficha, si son usuarios. */
export function defaultFlow(work, users) {
  const match = name => norm(name) ? users.filter(u => norm(u.nombre) === norm(name)).map(u => u.id) : [];
  const revisores = match(work?.oficina_tecnica), aprobadores = match(work?.admin_contrato);
  return {revisores, aprobadores, origen: 'ficha',
    sinUsuario: {revisores: norm(work?.oficina_tecnica) && !revisores.length ? work.oficina_tecnica.trim() : null,
      aprobadores: norm(work?.admin_contrato) && !aprobadores.length ? work.admin_contrato.trim() : null}};
}

const today = () => new Date().toLocaleDateString('en-CA', {timeZone: 'America/Santiago'});
/** Ausencia vigente ese día: sin fechas vale desde hoy y sin término. */
export const absenceActive = (absence, day = today()) => (absence.desde || day) <= day && (absence.hasta || day) >= day;
export const absenceEnded = (absence, day = today()) => Boolean(absence.hasta) && absence.hasta < day;

/** Lo guardado desde Obras manda sobre la ficha. Solo cuentan usuarios que siguen existiendo. */
export function resolveFlow(work, users, saved) {
  if (!saved) return {...defaultFlow(work, users), ausencias: []};
  const known = new Set(users.map(u => u.id)), keep = list => unique(ids(list)).filter(id => known.has(id));
  const flow = {revisores: keep(saved.revisores), aprobadores: keep(saved.aprobadores)};
  const ausencias = (Array.isArray(saved.ausencias) ? saved.ausencias : []).map(x => ({usuario_id: Number(x.usuario_id), paso: x.paso, suplente_id: x.suplente_id ? Number(x.suplente_id) : null, desde: x.desde || '', hasta: x.hasta || ''}))
    .filter(x => flow[x.paso]?.includes(x.usuario_id));
  return {...flow, ausencias, origen: 'manual', sinUsuario: {revisores: null, aprobadores: null}};
}

/** Qué le falta a una persona designada para poder actuar en su paso. */
export function personIssues(user, roles, workName, step, substitute = false) {
  const role = (roles || []).find(r => r.nombre === user?.rol && (!r.empresa || r.empresa === user?.empresa));
  const subject = role?.rol_base && !user.rol_base ? {...user, rol_base: role.rol_base} : user;
  const issues = [];
  // Al suplente no se le exige el permiso del rol, solo la obra asignada.
  if (!substitute && !can(subject, mergePermissions(role?.permisos, user?.permisos), REVIEW_PERMISSIONS[step])) issues.push(step === 'revisores' ? 'su rol no tiene permiso para revisar' : 'su rol no tiene permiso para aprobar');
  if (!hasWorkAssigned(user, workName)) issues.push('no tiene esta obra asignada');
  return issues;
}

/**
 * Estado del flujo de una obra, con lo que impide enviar o deja el cargo trabado.
 * Quien tiene una ausencia vigente se reemplaza por su suplente o, sin suplente, no se le exige.
 */
export function flowStatus(work, users, roles, saved, day = today()) {
  const flow = resolveFlow(work, users, saved), byId = new Map(users.map(u => [u.id, u]));
  const people = step => flow[step].map(id => {
    const absence = flow.ausencias.find(x => x.paso === step && x.usuario_id === id && !absenceEnded(x, day)) || null, active = Boolean(absence && absenceActive(absence, day));
    const substitute = absence?.suplente_id ? byId.get(absence.suplente_id) || null : null;
    return {user: byId.get(id), absence, active, substitute, issues: active ? [] : personIssues(byId.get(id), roles, work?.nombre, step),
      substituteIssues: substitute ? personIssues(substitute, roles, work?.nombre, step, true) : []};
  });
  const revisores = people('revisores'), aprobadores = people('aprobadores');
  // Personas que realmente tienen que actuar hoy.
  const effective = list => { const out = []; for (const p of list) { const person = !p.active ? p.user : p.substitute; if (person && !out.some(x => x.user.id === person.id)) out.push({user: person, issues: !p.active ? p.issues : p.substituteIssues, replaces: p.active ? p.user : null}); } return out; };
  const actuanRevisores = effective(revisores), actuanAprobadores = effective(aprobadores);
  const blocked = actuanAprobadores.length ? null : aprobadores.length ? 'Todas las personas que aprueban están ausentes y sin suplente.'
    : flow.sinUsuario.aprobadores ? `El administrador de la ficha (${flow.sinUsuario.aprobadores}) no es un usuario. Designa quién aprueba.` : 'Falta designar quién aprueba.';
  const stuck = [...actuanRevisores, ...actuanAprobadores].filter(p => p.issues.length);
  return {...flow, revisores, aprobadores, actuanRevisores, actuanAprobadores, blocked, stuck, skipsReview: !actuanRevisores.length, canSend: !blocked && !stuck.length};
}

const nameOf = (id, users) => users.find(u => u.id === id)?.nombre || 'Usuario eliminado';

/**
 * Quién actúa hoy por cada persona designada en un cargo ya enviado: ella misma, su suplente
 * si tiene una ausencia vigente, o nadie (actor nulo) si está ausente sin suplente.
 * Las ausencias se leen de lo guardado en la obra, así valen también para cargos en curso.
 */
export function stepActors(titulares, step, saved, day = today()) {
  const absences = Array.isArray(saved?.ausencias) ? saved.ausencias : [];
  return ids(titulares).map(id => {
    const absence = absences.find(x => Number(x.usuario_id) === id && x.paso === step && absenceActive(x, day));
    return {titular: id, actor: !absence ? id : absence.suplente_id ? Number(absence.suplente_id) : null};
  });
}
const stepOf = item => { const state = reviewState(item), r = item?.revision || {};
  return state === 'revision' ? {step: 'revisores', done: ids(r.vistos), titulares: r.revisores} : state === 'aprobacion' ? {step: 'aprobadores', done: ids(r.aprobaciones), titulares: r.aprobadores} : null; };

/** Quién falta por actuar en el paso actual del cargo. */
export function pendingPeople(item, users, saved, day = today()) {
  const now = stepOf(item);
  if (!now) return [];
  return stepActors(now.titulares, now.step, saved, day).filter(a => a.actor !== null && !now.done.includes(a.titular))
    .map(a => a.actor === a.titular ? nameOf(a.actor, users) : `${nameOf(a.actor, users)} (suplente de ${nameOf(a.titular, users)})`);
}
/** Personas a las que hoy no se les exige actuar, por estar ausentes sin suplente. */
export function waivedPeople(item, users, saved, day = today()) {
  const now = stepOf(item);
  return now ? stepActors(now.titulares, now.step, saved, day).filter(a => a.actor === null && !now.done.includes(a.titular)).map(a => nameOf(a.titular, users)) : [];
}

/** Lo que el usuario puede hacer con el cargo en la obra, o por qué no puede. */
export function decisionFor(item, user, permissions, workName, saved, day = today()) {
  const now = stepOf(item);
  if (!now) return {can: false, reason: ''};
  const {step} = now, state = reviewState(item), me = Number(user?.id);
  const verb = state === 'revision' ? 'revisar' : 'aprobar';
  const mine = stepActors(now.titulares, step, saved, day).filter(a => a.actor === me), open = mine.filter(a => !now.done.includes(a.titular));
  if (!mine.length) return {can: false, reason: `No estás designado para ${verb} los cargos de esta obra.`};
  if (!open.length) return {can: false, reason: state === 'revision' ? 'Ya diste tu visto bueno. Falta el resto de los revisores.' : 'Ya aprobaste. Falta el resto de los aprobadores.'};
  // Al suplente no se le exige el permiso del rol.
  if (open.some(a => a.titular === me) && !can(user, permissions, REVIEW_PERMISSIONS[step])) return {can: false, reason: `Tu rol no tiene permiso para ${verb} cargos de equipos.`};
  if (!hasWorkAssigned(user, workName)) return {can: false, reason: 'Esta obra no está asignada a tu usuario.'};
  return {can: true, step, label: state === 'revision' ? 'Dar visto bueno' : 'Aprobar'};
}

export const currentMonth = (now = new Date()) => now.toLocaleDateString('en-CA', {timeZone: 'America/Santiago'}).slice(0, 7);
export function monthRange(month) {
  const [year, m] = month.split('-').map(Number), last = new Date(Date.UTC(year, m, 0)).getUTCDate();
  return {from: `${month}-01`, through: `${month}-${String(last).padStart(2, '0')}`};
}
export function shiftMonth(month, delta) {
  const [year, m] = month.split('-').map(Number), d = new Date(Date.UTC(year, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}
export const monthLabel = month => { const text = new Date(`${month}-15T12:00:00Z`).toLocaleDateString('es-CL', {month: 'long', year: 'numeric', timeZone: 'UTC'}); return text.charAt(0).toUpperCase() + text.slice(1); };

/** Tramos de días, entre dos fechas, que ningún cargo emitido de la obra cubre. Un tramo de solo fin de semana no cuenta. */
export function uncoveredRanges(items, workId, from, through) {
  const covered = items.filter(x => x.estado === 'emitido' && String(x.obra_id) === String(workId));
  const out = []; let start = null, prev = null, weekday = false;
  const close = () => { if (start && weekday) out.push({from: start, through: prev}); start = null; weekday = false; };
  for (let t = Date.parse(`${from}T12:00:00Z`), end = Date.parse(`${through}T12:00:00Z`); t <= end; t += 86400000) {
    const d = new Date(t).toISOString().slice(0, 10);
    if (covered.some(x => String(x.desde).slice(0, 10) <= d && String(x.hasta).slice(0, 10) >= d)) close();
    else { start ??= d; prev = d; if (![0, 6].includes(new Date(t).getUTCDay())) weekday = true; }
  }
  close();
  return out;
}

/**
 * Tablero del mes: el mes solo ordena la lista; cada cargo vale por su propio rango de fechas.
 * Una fila por cargo que toca el mes y una fila "Falta emitir" por cada obra que hoy tiene equipos
 * propios asignados y días del mes (hasta hoy) que ningún cargo emitido cubre.
 */
export function monthBoard({works, equipment, items, month, today = null}) {
  const {from, through} = monthRange(month), limit = today && today < through ? today : through;
  const inMonth = items.filter(x => x.desde <= through && x.hasta >= from);
  const rows = inMonth.map(item => ({key: `c${item.id}`, workId: item.obra_id, workName: item.obra_nombre, item, state: item.estado === 'borrador' ? 'borrador' : reviewState(item)}));
  const withOwn = new Set((equipment || []).filter(e => e.tipo_activo !== 'Arrendado' && norm(e.obra_nombre)).map(e => norm(e.obra_nombre)));
  for (const work of works || []) if (withOwn.has(norm(work.nombre)) && from <= limit) {
    const gaps = uncoveredRanges(items, work.id, from, limit);
    if (gaps.length) rows.push({key: `w${work.id}`, workId: work.id, workName: work.nombre, item: null, state: 'falta', gaps, whole: gaps.length === 1 && gaps[0].from === from && gaps[0].through === limit});
  }
  const order = ['comentarios', 'falta', 'borrador', 'sin_enviar', 'revision', 'aprobacion', 'aprobado'];
  rows.sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state) || a.workName.localeCompare(b.workName, 'es'));
  const counts = Object.fromEntries(order.map(state => [state, rows.filter(r => r.state === state).length]));
  return {rows, counts, from, through};
}

const TABLE = 'maquinaria_cargos_obra_flujo';
const message = error => error?.message || 'error desconocido';

/** Usuarios y roles de la empresa, para designar personas y ver si les falta algo. */
export async function listFlowPeople(db, company) {
  const [users, roles] = await Promise.all([
    db.from('usuarios').select('id,nombre,usuario,empresa,rol,rol_base,permisos,obras').eq('empresa', company).order('nombre').range(0, 999),
    db.from('roles').select('nombre,empresa,rol_base,permisos').eq('empresa', company).range(0, 999)]);
  if (users.error) throw Error(`No se pudieron leer los usuarios: ${message(users.error)}`);
  return {users: (users.data || []).filter(u => u.nombre), roles: roles.error ? [] : roles.data || []};
}
/** Flujo guardado de la obra. `available` es false si la tabla aún no existe. */
export async function readFlow(db, company, workId) {
  try {
    const {data, error} = await db.from(TABLE).select('*').eq('empresa', company).eq('obra_id', workId).range(0, 0);
    return error ? {available: false, saved: null} : {available: true, saved: data?.[0] || null};
  } catch { return {available: false, saved: null}; }
}
export async function saveFlow(db, {company, workId, revisores, aprobadores, ausencias, userName, exists}) {
  const row = {empresa: company, obra_id: workId, revisores: unique(ids(revisores)), aprobadores: unique(ids(aprobadores)), ausencias: Array.isArray(ausencias) ? ausencias : [], actualizado_por_nombre: userName || null, actualizado_at: new Date().toISOString()};
  const {error} = exists ? await db.from(TABLE).update(row).eq('empresa', company).eq('obra_id', workId) : await db.from(TABLE).insert(row);
  if (error) throw Error(`No se pudo guardar: ${message(error)}`);
  return row;
}
/** Flujos guardados de todas las obras de la empresa, por id de obra. */
export async function listFlows(db, company) {
  try { const {data, error} = await db.from(TABLE).select('*').eq('empresa', company).range(0, 999);
    return error ? {} : Object.fromEntries((data || []).map(f => [f.obra_id, f])); } catch { return {}; }
}
/** Pone al día los cargos en la obra: una ausencia que empezó o terminó cambia quién debe actuar. */
export async function refreshCharges(db, company) {
  try { const {data, error} = await db.rpc('maquinaria_cargos_obra_reevaluar', {p_empresa: company}); return error ? 0 : Number(data) || 0; } catch { return 0; }
}
/** Marca al administrador de la ficha como temporal. */
export async function setTemporaryAdmin(db, company, workId, temporary) {
  const {error} = await db.rpc('obra_admin_contrato_temporal', {p_empresa: company, p_obra: workId, p_temporal: Boolean(temporary)});
  if (error) throw Error(`No se pudo guardar si el administrador es temporal: ${message(error)}`);
}
/** Vuelve a las personas de la ficha. */
export async function resetFlow(db, company, workId) {
  const {error} = await db.from(TABLE).delete().eq('empresa', company).eq('obra_id', workId);
  if (error) throw Error(`No se pudo restablecer: ${message(error)}`);
}
const call = async (db, name, args) => {
  const {data, error} = await db.rpc(name, args);
  if (error) throw Error(message(error));
  return Array.isArray(data) ? data[0] : data;
};
export const sendCharge = (db, id, comment) => call(db, 'maquinaria_cargo_obra_enviar', {p_cargo_id: id, p_comentario: comment || null});
export const decideCharge = (db, id, action, comment) => call(db, 'maquinaria_cargo_obra_decidir', {p_cargo_id: id, p_accion: action, p_comentario: comment || null});
export const reopenCharge = (db, id, reason) => call(db, 'maquinaria_cargo_obra_reabrir', {p_cargo_id: id, p_motivo: reason});

export const EVENT_LABELS = {borrador: 'Guardó borrador', emitido: 'Emitió', editado: 'Editó', enviado: 'Envió a la obra', visto_bueno: 'Dio visto bueno', aprobado: 'Aprobó', comentario: 'Comentó y devolvió', reabierto: 'Reabrió'};
