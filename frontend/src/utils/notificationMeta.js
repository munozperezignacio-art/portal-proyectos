// Clasificación compartida de avisos: la usan el centro de notificaciones y la pantalla de inicio.
const MODULE_RULES = [
  [/^solicitudes_/, 'solicitudes', 'Solicitudes'],
  [/^(maquinaria_|mantenimiento_)/, 'maquinaria', 'Maquinaria'],
  [/^(rrhh_|personal_)/, 'rrhh', 'Recursos Humanos'],
  [/^(prevencion_|cumplimiento_)/, 'prevencion', 'Prevención'],
  [/^(calidad_|rdi_|nc_)/, 'calidad', 'Calidad'],
  [/^acreditacion_/, 'acreditaciones', 'Acreditaciones'],
  [/^bodega_/, 'bodega', 'Bodega'],
  [/^(facturacion_|dte_)/, 'facturacion', 'Facturación'],
  [/^gastos_/, 'gastos', 'Gastos'],
];

const ruleFor = code => {
  const value = String(code || '').toLowerCase();
  return MODULE_RULES.find(([pattern]) => pattern.test(value));
};

export const moduleFor = code => ruleFor(code)?.[2] || 'Obras';
export const moduleIdFor = code => ruleFor(code)?.[1] || 'obras';

export const priorityFor = item => {
  const explicit = String(item.payload?.prioridad || item.payload?.priority || '').toLowerCase();
  if (explicit) return explicit;
  const code = String(item.evento_codigo || '').toLowerCase();
  if (/falla|vencid|incidente|accidente|rechaz|error|sobrecosto/.test(code)) return 'alta';
  if (/pendiente|observad|mantenimiento|plazo/.test(code)) return 'media';
  return 'normal';
};

// Un aviso de actividad informa algo que ya se hizo (un reporte, un registro): se revisa, pero no exige
// actuar. Todo lo demás es un pendiente o una alarma y requiere atención.
const ACTIVITY_CODES = new Set([
  'obra_reporte_avance', 'avance_registrado', 'obra_reporte_maquinaria', 'maquinaria_registrada',
  'asistencia_registrada', 'material_registrado', 'mantenimiento_registrado', 'prevencion_registro_recibido',
  'dte_recibido', 'resumen_diario_obra', 'estado_pago_cambio', 'ep_subcontrato_expediente_aprobado',
]);

export const kindFor = item => {
  const explicit = String(item?.payload?.tipo_aviso || '').toLowerCase();
  if (explicit === 'actividad' || explicit === 'atencion') return explicit;
  const code = String(item?.evento_codigo || '').toLowerCase();
  if (ACTIVITY_CODES.has(code)) return 'actividad';
  if (/pendiente|alerta|vencid|vencimiento|falla|incidente|accidente|observad|rechaz/.test(code)) return 'atencion';
  return /_registrad[oa]$|_recibid[oa]$|^obra_reporte_|_aprobad[oa]$|^resumen_/.test(code) ? 'actividad' : 'atencion';
};
