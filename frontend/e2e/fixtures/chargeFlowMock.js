// Datos y funciones de prueba para la revisión de cargos con la obra. Sin registros reales.
// Imita en memoria lo que hacen maquinaria_cargo_obra_enviar / _decidir / _reabrir en la base.
import {flowStatus, stepActors} from '../../src/utils/equipmentWorkChargeFlow.js';

const REV = 'obras.maquinaria.revisar', APR = 'obras.maquinaria.aprobar';
export const flowUsers = [
  {id: 1, nombre: 'Olga Técnica', usuario: 'olga', empresa: 'EMINSG', rol: 'Oficina Técnica', rol_base: 'Personalizado', permisos: {[REV]: true, [APR]: false}, obras: 'PRUEBA — CAM COQUIMBO'},
  {id: 2, nombre: 'Ana Administradora', usuario: 'ana', empresa: 'EMINSG', rol: 'Administrador de obra', rol_base: 'Personalizado', permisos: {[REV]: true, [APR]: true}, obras: 'Todas'},
  {id: 3, nombre: 'Beto Bodega', usuario: 'beto', empresa: 'EMINSG', rol: 'Bodega', rol_base: 'Personalizado', permisos: {[REV]: false, [APR]: false}, obras: 'PRUEBA — CAM COQUIMBO'},
  {id: 4, nombre: 'Carla Suplente', usuario: 'carla', empresa: 'EMINSG', rol: 'Bodega', rol_base: 'Personalizado', permisos: {[REV]: false, [APR]: false}, obras: 'PRUEBA — CAM COQUIMBO'},
  {id: 5, nombre: 'Diego Externo', usuario: 'diego', empresa: 'EMINSG', rol: 'Administrador de obra', rol_base: 'Personalizado', permisos: {[REV]: true, [APR]: true}, obras: 'OTRA OBRA'},
];
export const flowWork = {id: 999, nombre: 'PRUEBA — CAM COQUIMBO', empresa: 'EMINSG', oficina_tecnica: 'Olga Técnica', admin_contrato: 'Ana Administradora'};

export function installFlow(supabase, tables, actorId) {
  tables.usuarios = flowUsers.map(u => ({...u})); tables.roles = [];
  tables.obras = [{...flowWork}, {id: 1000, nombre: 'OTRA OBRA', empresa: 'EMINSG', oficina_tecnica: null, admin_contrato: null}];
  tables.maquinaria_cargos_obra_flujo = tables.maquinaria_cargos_obra_flujo || [];
  let eventId = 1000;
  const actor = () => tables.usuarios.find(u => u.id === actorId) || {id: null, nombre: 'Usuario de prueba'};
  const event = (cargo, tipo, detalle) => tables.maquinaria_cargos_obra_eventos.push({id: eventId++, cargo_id: cargo.id, empresa: cargo.empresa, tipo, detalle: detalle || null, total: cargo.total, autor_nombre: actor().nombre, creado_at: new Date().toISOString()});
  const fail = message => ({data: null, error: {message}});
  const savedOf = cargo => tables.maquinaria_cargos_obra_flujo.find(f => f.obra_id === cargo.obra_id) || null;
  // Igual que private.maquinaria_cargo_obra_evaluar: avanza si ya actuaron todos los que hoy se exigen.
  const evaluate = cargo => {
    const r = cargo.revision || {}, saved = savedOf(cargo), before = cargo.revision_estado;
    const open = (step, done) => stepActors(r[step], step, saved).filter(x => x.actor !== null && !done.includes(x.titular));
    if (cargo.revision_estado === 'revision' && !open('revisores', r.vistos).length) {
      cargo.revision_estado = 'aprobacion';
      r.aprobaciones = [...new Set([...r.aprobaciones, ...stepActors(r.aprobadores, 'aprobadores', saved).filter(x => r.actuaron.includes(x.actor)).map(x => x.titular)])];
    }
    if (cargo.revision_estado === 'aprobacion' && !open('aprobadores', r.aprobaciones).length && r.aprobaciones.length) cargo.revision_estado = 'aprobado';
    return cargo.revision_estado !== before;
  };
  supabase.rpc = async (name, args) => {
    if (name === 'maquinaria_cargos_obra_reevaluar') return {data: tables.maquinaria_cargos_obra.filter(c => ['revision', 'aprobacion'].includes(c.revision_estado) && evaluate(c)).length, error: null};
    if (name === 'obra_admin_contrato_temporal') { const work = tables.obras.find(o => o.id === args.p_obra); if (work) work.admin_contrato_temporal = !!args.p_temporal; return {data: !!args.p_temporal, error: null}; }
    const cargo = tables.maquinaria_cargos_obra.find(c => c.id === args.p_cargo_id), state = cargo?.revision_estado || 'sin_enviar';
    if (!cargo) return name.startsWith('maquinaria_cargo_obra') ? fail('No se encontró el cargo.') : {data: [], error: null};
    const r = cargo.revision || {}, me = actor().id;
    if (name === 'maquinaria_cargo_obra_enviar') {
      if (!['sin_enviar', 'comentarios'].includes(state)) return fail('Este cargo ya está en la obra.');
      const work = tables.obras.find(o => o.id === cargo.obra_id);
      const s = flowStatus(work, tables.usuarios, tables.roles, savedOf(cargo));
      if (!s.actuanAprobadores.length) return fail('No hay nadie disponible para aprobar: falta designar quién aprueba en la obra, o está ausente sin suplente.');
      cargo.revision = {revisores: s.revisores.map(p => p.user.id), aprobadores: s.aprobadores.map(p => p.user.id), vistos: [], aprobaciones: [], actuaron: [], enviado_por_id: me};
      cargo.revision_estado = 'revision'; event(cargo, 'enviado', args.p_comentario); evaluate(cargo);
    } else if (name === 'maquinaria_cargo_obra_decidir') {
      evaluate(cargo);
      const now = cargo.revision_estado, step = now === 'revision' ? 'revisores' : now === 'aprobacion' ? 'aprobadores' : null;
      if (!step) return fail('Este cargo no está esperando a la obra.');
      const doneKey = step === 'revisores' ? 'vistos' : 'aprobaciones';
      const mine = stepActors(r[step], step, savedOf(cargo)).filter(x => x.actor === me && !r[doneKey].includes(x.titular)).map(x => x.titular);
      if (!mine.length) return fail('No estás designado en este paso.');
      const replaced = mine.filter(id => id !== me).map(id => tables.usuarios.find(u => u.id === id)?.nombre).join(', ');
      const note = [replaced && `En reemplazo de ${replaced}.`, args.p_comentario].filter(Boolean).join('\n') || null;
      if (args.p_accion === 'comentar') { if (!String(args.p_comentario || '').trim()) return fail('Escribe el comentario para Maquinaria.'); cargo.revision_estado = 'comentarios'; event(cargo, 'comentario', note); }
      else { r[doneKey] = [...r[doneKey], ...mine]; r.actuaron = [...r.actuaron, me]; event(cargo, step === 'revisores' ? 'visto_bueno' : 'aprobado', note); evaluate(cargo); }
    } else if (name === 'maquinaria_cargo_obra_reabrir') {
      if (!String(args.p_motivo || '').trim()) return fail('Escribe el motivo para reabrir el cargo.');
      cargo.revision_estado = 'sin_enviar'; cargo.revision = {}; event(cargo, 'reabierto', args.p_motivo);
    } else return {data: [], error: null};
    return {data: {...cargo, revision: {...cargo.revision}}, error: null};
  };
}

/** Cargo emitido de noviembre de 2026, listo para sembrar en un estado de revisión. */
export const seededCharge = (estado, revision) => ({id: 501, empresa: 'EMINSG', estado: 'emitido', obra_id: 999, obra_nombre: flowWork.nombre, desde: '2026-11-01', hasta: '2026-11-30', total: 1339667,
  emitido_por_nombre: 'Usuario de prueba', emitido_at: '2026-12-01T12:00:00Z', revision_estado: estado, revision,
  documento: {work: flowWork, from: '2026-11-01', through: '2026-11-30', total: 1339667, reviewed: true,
    rows: [{equipmentId: '1', code: 'CZM-01', description: 'Perforadora CZM', rate: 535867, days: 2.5, hours: 18, amount: 1339667, discountAmount: 0, warnings: []}],
    daily: [{equipmentId: '1', code: 'CZM-01', date: '2026-11-03', rate: 535867, fraction: 1, hours: 2, source: 'reporte', discount: 50, amount: 267933, comments: 'Falla hidráulica', hasFailure: true},
      {equipmentId: '1', code: 'CZM-01', date: '2026-11-04', rate: 535867, fraction: 1, hours: 8, source: 'reporte', discount: 0, amount: 535867, comments: '', hasFailure: false},
      {equipmentId: '1', code: 'CZM-01', date: '2026-11-05', rate: 535867, fraction: 1, hours: 8, source: 'reporte', discount: 0, amount: 535867, comments: '', hasFailure: false}]}});
