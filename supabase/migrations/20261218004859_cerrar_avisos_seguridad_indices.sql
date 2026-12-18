-- Cierra los avisos pendientes del asesor de Supabase (seguridad y rendimiento).
-- No cambia lo que ven ni pueden hacer los usuarios de la aplicación.

-- 1. Defensa en profundidad: la tabla de intentos del portal de subcontratos sólo
--    la usan Edge Functions con service_role. RLS ya bloquea a los clientes, pero
--    anon y authenticated conservaban permisos completos sobre la tabla.
revoke all on table public.subcontrato_portal_intentos from anon, authenticated;

-- 2. Tablas internas de avisos sin RLS. Sólo postgres (dueño) las usa, y el dueño
--    no queda sujeto a RLS, así que activarla no altera ningún proceso.
alter table private.enex_daily_notice enable row level security;
alter table private.equipment_notice_holidays enable row level security;

-- 3. Índices para claves foráneas sin cobertura (53 avisos unindexed_foreign_keys).
--    Todas las tablas pesan menos de 1 MB, por lo que el bloqueo es de milisegundos.
create index if not exists equipment_pending_mail_usuario_id_fk_idx on private.equipment_pending_mail (usuario_id);
create index if not exists obra_notification_events_obra_id_fk_idx on private.obra_notification_events (obra_id);
create index if not exists progress_activity_entries_partida_id_fk_idx on private.progress_activity_entries (partida_id);
create index if not exists quality_specialty_protocols_especialidad_id_fk_idx on private.quality_specialty_protocols (especialidad_id);
create index if not exists specialty_catalog_history_element_id_fk_idx on private.specialty_catalog_history (element_id);
create index if not exists specialty_catalog_history_partida_id_fk_idx on private.specialty_catalog_history (partida_id);
create index if not exists specialty_protocols_sesion_id_fk_idx on private.specialty_protocols (sesion_id);
create index if not exists specialty_settings_partida_id_fk_idx on private.specialty_settings (partida_id);
create index if not exists arriendos_maquinaria_obra_id_fk_idx on public.arriendos_maquinaria (obra_id);
create index if not exists asistencia_personal_empresa_obra_nombre_fk_idx on public.asistencia_personal (empresa, obra_nombre);
create index if not exists avances_produccion_partidas_cuadrilla_id_fk_idx on public.avances_produccion_partidas (cuadrilla_id);
create index if not exists avances_produccion_partidas_empresa_obra_nombre_fk_idx on public.avances_produccion_partidas (empresa, obra_nombre);
create index if not exists avances_produccion_partidas_partida_id_fk_idx on public.avances_produccion_partidas (partida_id);
create index if not exists enex_assignments_centro_gestion_id_fk_idx on public.enex_assignments (centro_gestion_id);
create index if not exists enex_assignments_empresa_movement_id_fk_idx on public.enex_assignments (empresa, movement_id);
create index if not exists enex_assignments_obra_id_fk_idx on public.enex_assignments (obra_id);
create index if not exists enex_owners_owner_id_fk_idx on public.enex_owners (owner_id);
create index if not exists inventario_maquinaria_checklist_formulario_id_fk_idx on public.inventario_maquinaria (checklist_formulario_id);
create index if not exists inventario_maquinaria_empresa_obra_nombre_fk_idx on public.inventario_maquinaria (empresa, obra_nombre);
create index if not exists inventario_maquinaria_equipo_principal_id_fk_idx on public.inventario_maquinaria (equipo_principal_id);
create index if not exists last_planner_compromisos_obra_id_fk_idx on public.last_planner_compromisos (obra_id);
create index if not exists maestro_personal_empresa_obra_nombre_fk_idx on public.maestro_personal (empresa, obra_nombre);
create index if not exists maquinaria_cierre_obra_respuestas_obra_id_fk_idx on public.maquinaria_cierre_obra_respuestas (obra_id);
create index if not exists maquinaria_decisiones_costo_obra_id_fk_idx on public.maquinaria_decisiones_costo (obra_id);
create index if not exists maquinaria_decisiones_costo_periodo_id_fk_idx on public.maquinaria_decisiones_costo (periodo_id);
create index if not exists maquinaria_partidas_decisiones_obra_id_fk_idx on public.maquinaria_partidas_decisiones (obra_id);
create index if not exists maquinaria_periodos_costo_obra_id_fk_idx on public.maquinaria_periodos_costo (obra_id);
create index if not exists maquinaria_uso_diario_operador_id_fk_idx on public.maquinaria_uso_diario (operador_id);
create index if not exists obra_costos_proyectados_obra_id_fk_idx on public.obra_costos_proyectados (obra_id);
create index if not exists obra_cuadrilla_vigencias_obra_id_fk_idx on public.obra_cuadrilla_vigencias (obra_id);
create index if not exists obra_cuadrillas_obra_id_fk_idx on public.obra_cuadrillas (obra_id);
create index if not exists obra_dias_sin_trabajo_obra_id_fk_idx on public.obra_dias_sin_trabajo (obra_id);
create index if not exists obra_liquidaciones_obra_id_fk_idx on public.obra_liquidaciones (obra_id);
create index if not exists obra_liquidaciones_trabajador_id_fk_idx on public.obra_liquidaciones (trabajador_id);
create index if not exists obra_liquidaciones_partidas_cuadrilla_id_fk_idx on public.obra_liquidaciones_partidas (cuadrilla_id);
create index if not exists obra_liquidaciones_partidas_liquidacion_id_fk_idx on public.obra_liquidaciones_partidas (liquidacion_id);
create index if not exists obra_liquidaciones_partidas_nomina_item_id_fk_idx on public.obra_liquidaciones_partidas (nomina_item_id);
create index if not exists obra_liquidaciones_partidas_obra_id_fk_idx on public.obra_liquidaciones_partidas (obra_id);
create index if not exists obra_liquidaciones_partidas_partida_id_fk_idx on public.obra_liquidaciones_partidas (partida_id);
create index if not exists obra_liquidaciones_partidas_trabajador_id_fk_idx on public.obra_liquidaciones_partidas (trabajador_id);
create index if not exists obra_periodo_cargos_obra_id_fk_idx on public.obra_periodo_cargos (obra_id);
create index if not exists obra_termino_trabajos_obra_id_fk_idx on public.obra_termino_trabajos (obra_id);
create index if not exists partidas_obra_empresa_obra_nombre_fk_idx on public.partidas_obra (empresa, obra_nombre);
create index if not exists partidas_obra_presupuesto_item_id_fk_idx on public.partidas_obra (presupuesto_item_id);
create index if not exists presupuestos_items_parent_id_fk_idx on public.presupuestos_items (parent_id);
create index if not exists role_notifications_role_id_fk_idx on public.role_notifications (role_id);
create index if not exists rrhh_haberes_obra_obra_id_fk_idx on public.rrhh_haberes_obra (obra_id);
create index if not exists rrhh_haberes_obra_trabajador_id_fk_idx on public.rrhh_haberes_obra (trabajador_id);
create index if not exists rrhh_partidas_decisiones_obra_id_fk_idx on public.rrhh_partidas_decisiones (obra_id);
create index if not exists rrhh_partidas_decisiones_trabajador_id_fk_idx on public.rrhh_partidas_decisiones (trabajador_id);
create index if not exists subcontrato_contratos_obra_id_fk_idx on public.subcontrato_contratos (obra_id);
create index if not exists subcontrato_operacion_perfiles_obra_id_fk_idx on public.subcontrato_operacion_perfiles (obra_id);
create index if not exists maquinaria_grupos_equipos_grupo_id_empresa_fk_idx on public.maquinaria_grupos_equipos (grupo_id, empresa);
