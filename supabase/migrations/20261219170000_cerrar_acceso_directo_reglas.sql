-- Cerrar acceso directo a la base de datos, parte 1 de 2.
--
-- Corrige reglas que dejaban ver o cambiar datos consultando la base directamente
-- (API de Supabase con la sesión del navegador), sin pasar por la aplicación.
-- No cambia lo que los usuarios ven o hacen dentro de la aplicación.
--
--   1. acreditaciones_resumen_obra comparaba la empresa consigo misma: cualquier
--      usuario con sesión podía leer y modificar filas de todas las empresas.
--   2. Reglas que identificaban al usuario por el correo del token en vez de su
--      identificador de sesión, y reglas que daban acceso a todas las empresas a
--      cualquier usuario de la empresa Obraxis (no solo al superusuario). Pasan a
--      usar private.obraxis_actor_can_access_company, que además rechaza cuentas
--      suspendidas o eliminadas.
--   3. Requisitos y documentos de estados de pago de subcontratos: la regla sólo
--      miraba permisos propios del usuario e ignoraba los del rol y el valor
--      (un permiso en false contaba como concedido).
--   4. Depósito subcontratos-estados-pago: cualquier usuario con sesión podía
--      subir archivos con cualquier ruta.
--   5. El rol anon (visitante sin sesión) conservaba permisos de tabla y de
--      ejecución que no usa: todo el acceso público pasa por Edge Functions.
--
-- La tabla notificaciones_entregas se corrige en
-- 20261219160100_avisos_lectura_solo_destinatario.sql.

-- >>> obraxis_tiene_permiso
-- Devuelve true si el usuario de la sesión tiene AL MENOS UNO de los permisos
-- indicados, evaluados igual que la aplicación (frontend/src/utils/permissionsCatalog.js):
-- el permiso explícito del usuario manda sobre el del rol, y si ninguno lo define
-- se aplica el valor por defecto del rol base. Un superusuario tiene todos.
-- Igual que el menú de la aplicación, un permiso sólo cuenta si su módulo está
-- contratado por la empresa (config_empresa.modulos_activos) y, cuando el usuario
-- tiene accesos propios en vez de heredar los del rol, asignado al usuario.
create or replace function private.obraxis_tiene_permiso(p_keys text[])
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  actor record;
  permisos jsonb;
  base text;
  k text;
  accion text;
  modulo text;
  modulos_empresa text[];
  modulos_usuario text[];
begin
  if auth.uid() is null or not private.obraxis_session_enabled() then return false; end if;
  select u.empresa, u.rol, u.rol_base, u.permisos, u.modulos, r.permisos as permisos_rol,
         r.archivado as rol_archivado, r.rol_base as base_rol
    into actor
    from public.usuarios u
    left join public.roles r on r.empresa = u.empresa and r.nombre = u.rol
   where u.auth_user_id = auth.uid()
   order by u.id
   limit 1;
  if not found or coalesce(actor.rol_archivado, false) then return false; end if;
  base := lower(coalesce(nullif(actor.rol_base, ''), actor.base_rol, actor.rol, ''));
  if base like '%superusuario%' or base like '%superadmin%'
     or (actor.empresa = 'Obraxis' and base like '%admin%') then
    return true;
  end if;
  permisos := coalesce(actor.permisos_rol, '{}'::jsonb) || coalesce(actor.permisos, '{}'::jsonb);
  if actor.empresa <> 'Obraxis' then
    select nullif(string_to_array(replace(replace(lower(coalesce(c.modulos_activos, '')), ' ', ''),
             'formularios_capacitaciones', 'formularios'), ','), '{}'::text[])
      into modulos_empresa
      from public.config_empresa c
     where c.empresa = actor.empresa
     limit 1;
  end if;
  if permisos -> 'accesos.heredar_rol' is distinct from 'true'::jsonb then
    modulos_usuario := string_to_array(replace(replace(lower(coalesce(actor.modulos, '')), ' ', ''),
      'formularios_capacitaciones', 'formularios'), ',');
  end if;
  foreach k in array coalesce(p_keys, '{}'::text[]) loop
    modulo := split_part(k, '.', 1);
    if modulos_empresa is not null and modulo <> 'admin' and not (modulo = any (modulos_empresa)) then continue; end if;
    if modulos_usuario is not null and not (modulo = any (modulos_usuario)) then continue; end if;
    if permisos ? k then
      if permisos -> k = 'true'::jsonb then return true; end if;
      continue;
    end if;
    if k = 'obras.sueldos.ver' or k like 'obras.haberes.%' then
      if concat_ws(' ', actor.rol, actor.rol_base) ~* 'administrador.*(empresa|contrato)' then return true; end if;
      continue;
    end if;
    accion := split_part(k, '.', 3);
    if base like '%admin%' or base like '%gerencia%' then return true; end if;
    if base like '%jefe%' or base like '%profesional%' or base like '%creador%' then
      if accion not in ('aprobar', 'configurar') then return true; end if;
    elsif base like '%revisor%' or base like '%supervisor%' then
      if accion in ('ver', 'revisar', 'aprobar', 'descargar') then return true; end if;
    elsif accion in ('ver', 'crear') then
      return true;
    end if;
  end loop;
  return false;
end;
$$;
revoke all on function private.obraxis_tiene_permiso(text[]) from public, anon;
grant execute on function private.obraxis_tiene_permiso(text[]) to authenticated, service_role;
-- <<< obraxis_tiene_permiso

-- 1 a 4. Reglas permisivas corregidas (mismo nombre, misma operación).
-- Reglas cuyo único requisito es la empresa: tabla|regla|operación.
do $$
declare
  fila text;
  p text[];
  e text;
begin
  foreach fila in array array[
    'acreditaciones_internas|acreditaciones_internas_empresa|all',
    'acreditaciones_resumen_obra|acreditaciones_resumen_obra_manage|all',
    'arriendos_maquinaria|arriendos_maquinaria_empresa|all',
    'avances_produccion_partidas|avances_empresa_delete|delete',
    'avances_produccion_partidas|avances_empresa_insert|insert',
    'avances_produccion_partidas|avances_empresa_select|select',
    'avances_produccion_partidas|avances_empresa_update|update',
    'bodega_bodegas|bodega_bodegas_app_access|all',
    'bodega_movimientos|bodega_movimientos_app_access|all',
    'bodega_productos|bodega_productos_app_access|all',
    'calidad_no_conformidades|calidad_nc_empresa_delete|delete',
    'calidad_no_conformidades|calidad_nc_empresa_insert|insert',
    'calidad_no_conformidades|calidad_nc_empresa_select|select',
    'calidad_no_conformidades|calidad_nc_empresa_update|update',
    'clientes_portal_eventos|clientes_portal_eventos_empresa_auth|select',
    'clientes_portal_obras|clientes_portal_obras_empresa_auth|all',
    'clientes_portales|clientes_portales_empresa_auth|all',
    'compras_conciliaciones|compras_conciliaciones_empresa|all',
    'costos_reales_obra|costos_reales_empresa_delete|delete',
    'costos_reales_obra|costos_reales_empresa_insert|insert',
    'costos_reales_obra|costos_reales_empresa_update|update',
    'costos_reales_obra|empresa_interna_select|select',
    'dte_configuracion|dte_config_empresa|all',
    'dte_documentos_operacion|dte_documentos_empresa|all',
    'dte_eventos|dte_eventos_empresa|all',
    'dte_folios|dte_folios_empresa|all',
    'gastos_rendicion_acciones|gastos_acciones_empresa|all',
    'gastos_rendicion_items|gastos_items_empresa|all',
    'gastos_rendiciones|gastos_rendiciones_empresa|all',
    'last_planner_compromisos|lp_compromisos_delete|delete',
    'last_planner_compromisos|lp_compromisos_select|select',
    'last_planner_recursos|last_planner_empresa_delete|delete',
    'last_planner_recursos|last_planner_empresa_insert|insert',
    'last_planner_recursos|last_planner_empresa_select|select',
    'last_planner_recursos|last_planner_empresa_update|update',
    'maquinaria_arriendos|maquinaria_arriendos_empresa|all',
    'maquinaria_fallas|maquinaria_fallas_authenticated_insert|insert',
    'maquinaria_fallas|maquinaria_fallas_authenticated_select|select',
    'maquinaria_mantenciones|maquinaria_mantenciones_authenticated_insert|insert',
    'maquinaria_mantenciones|maquinaria_mantenciones_authenticated_select|select',
    'obra_dias_sin_trabajo|dias_sin_trabajo_delete|delete',
    'obra_dias_sin_trabajo|dias_sin_trabajo_select|select',
    'partidas_obra|partidas_empresa_delete|delete',
    'partidas_obra|partidas_empresa_insert|insert',
    'partidas_obra|partidas_empresa_select|select',
    'partidas_obra|partidas_empresa_update|update',
    'predicciones_obra_historial|predicciones_empresa_delete|delete',
    'predicciones_obra_historial|predicciones_empresa_select|select',
    'predicciones_obra_historial|predicciones_empresa_update|update',
    'rrhh_asignaciones_personal|rrhh_asignaciones_empresa_insert|insert',
    'rrhh_asignaciones_personal|rrhh_asignaciones_empresa_select|select',
    'rrhh_asignaciones_personal|rrhh_asignaciones_empresa_update|update',
    'rrhh_centros_trabajo|rrhh_centros_trabajo_empresa|all',
    'rrhh_formatos_documentos|rrhh_formatos_delete|delete',
    'rrhh_formatos_documentos|rrhh_formatos_insert|insert',
    'rrhh_formatos_documentos|rrhh_formatos_select|select',
    'rrhh_formatos_documentos|rrhh_formatos_update|update',
    'rrhh_nominas_mensuales|rrhh_nominas_empresa|all',
    'rrhh_proyecciones_dotacion|rrhh_proyecciones_delete|delete',
    'rrhh_proyecciones_dotacion|rrhh_proyecciones_insert|insert',
    'rrhh_proyecciones_dotacion|rrhh_proyecciones_select|select',
    'rrhh_proyecciones_dotacion|rrhh_proyecciones_update|update',
    'subcontrato_contrato_items|subcontrato_contrato_items_empresa|all',
    'subcontrato_contratos|subcontrato_contratos_empresa|all',
    'subcontrato_ep_requisitos|ep_req_select|select',
    'subcontrato_operacion_perfiles|subcontrato_operacion_perfiles_empresa|all'
  ] loop
    p := string_to_array(fila, '|');
    e := format('( select private.obraxis_actor_can_access_company(%I.empresa) )', p[1]);
    execute format('drop policy %I on public.%I', p[2], p[1]);
    execute format('create policy %I on public.%I as permissive for %s to authenticated %s %s', p[2], p[1], p[3],
      case when p[3] <> 'insert' then 'using (' || e || ')' else '' end,
      case when p[3] in ('insert', 'update', 'all') then 'with check (' || e || ')' else '' end);
  end loop;
end $$;

-- Reglas con condiciones propias.
drop policy "collaborations visible to member companies" on public.colaboraciones_obra;
create policy "collaborations visible to member companies" on public.colaboraciones_obra
  as permissive for select to authenticated
  using ((private.obraxis_actor_can_access_company(empresa_contratista) OR private.obraxis_actor_can_access_company(empresa_colaboradora)));
drop policy "contractor creates collaborations" on public.colaboraciones_obra;
create policy "contractor creates collaborations" on public.colaboraciones_obra
  as permissive for insert to authenticated
  with check (private.obraxis_actor_can_access_company(empresa_contratista));
drop policy "member companies update collaboration" on public.colaboraciones_obra;
create policy "member companies update collaboration" on public.colaboraciones_obra
  as permissive for update to authenticated
  using ((private.obraxis_actor_can_access_company(empresa_contratista) OR private.obraxis_actor_can_access_company(empresa_colaboradora)))
  with check ((private.obraxis_actor_can_access_company(empresa_contratista) OR private.obraxis_actor_can_access_company(empresa_colaboradora)));
drop policy "dte_items_empresa" on public.dte_documento_items;
create policy "dte_items_empresa" on public.dte_documento_items
  as permissive for all to authenticated
  using ((EXISTS ( SELECT 1 FROM dte_documentos_operacion d WHERE ((d.id = dte_documento_items.documento_id) AND private.obraxis_actor_can_access_company(d.empresa)))))
  with check ((EXISTS ( SELECT 1 FROM dte_documentos_operacion d WHERE ((d.id = dte_documento_items.documento_id) AND private.obraxis_actor_can_access_company(d.empresa)))));
drop policy "dte_referencias_empresa" on public.dte_documento_referencias;
create policy "dte_referencias_empresa" on public.dte_documento_referencias
  as permissive for all to authenticated
  using ((EXISTS ( SELECT 1 FROM dte_documentos_operacion d WHERE ((d.id = dte_documento_referencias.documento_id) AND private.obraxis_actor_can_access_company(d.empresa)))))
  with check ((EXISTS ( SELECT 1 FROM dte_documentos_operacion d WHERE ((d.id = dte_documento_referencias.documento_id) AND private.obraxis_actor_can_access_company(d.empresa)))));
drop policy "lp_compromisos_insert" on public.last_planner_compromisos;
create policy "lp_compromisos_insert" on public.last_planner_compromisos
  as permissive for insert to authenticated
  with check (((creado_por = ( SELECT auth.uid() AS uid)) AND ( SELECT private.obraxis_actor_can_access_company(last_planner_compromisos.empresa)) AND (EXISTS ( SELECT 1 FROM obras o WHERE ((o.id = last_planner_compromisos.obra_id) AND (o.empresa = last_planner_compromisos.empresa))))));
drop policy "lp_compromisos_update" on public.last_planner_compromisos;
create policy "lp_compromisos_update" on public.last_planner_compromisos
  as permissive for update to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(last_planner_compromisos.empresa)))
  with check ((( SELECT private.obraxis_actor_can_access_company(last_planner_compromisos.empresa)) AND (EXISTS ( SELECT 1 FROM obras o WHERE ((o.id = last_planner_compromisos.obra_id) AND (o.empresa = last_planner_compromisos.empresa))))));
drop policy "costos_proyectados_empresa" on public.obra_costos_proyectados;
create policy "costos_proyectados_empresa" on public.obra_costos_proyectados
  as permissive for all to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(obra_costos_proyectados.empresa)))
  with check ((( SELECT private.obraxis_actor_can_access_company(obra_costos_proyectados.empresa)) AND (EXISTS ( SELECT 1 FROM obras o WHERE ((o.id = obra_costos_proyectados.obra_id) AND (o.empresa = obra_costos_proyectados.empresa))))));
drop policy "dias_sin_trabajo_insert" on public.obra_dias_sin_trabajo;
create policy "dias_sin_trabajo_insert" on public.obra_dias_sin_trabajo
  as permissive for insert to authenticated
  with check (((creado_por = ( SELECT auth.uid() AS uid)) AND ( SELECT private.obraxis_actor_can_access_company(obra_dias_sin_trabajo.empresa)) AND (EXISTS ( SELECT 1 FROM obras o WHERE ((o.id = obra_dias_sin_trabajo.obra_id) AND (o.empresa = obra_dias_sin_trabajo.empresa)))) AND ((partida_id IS NULL) OR (EXISTS ( SELECT 1 FROM partidas_obra p WHERE ((p.id = obra_dias_sin_trabajo.partida_id) AND (p.obra_id = obra_dias_sin_trabajo.obra_id)))))));
drop policy "predicciones_empresa_insert" on public.predicciones_obra_historial;
create policy "predicciones_empresa_insert" on public.predicciones_obra_historial
  as permissive for insert to authenticated
  with check (((creado_por = ( SELECT auth.uid() AS uid)) AND ( SELECT private.obraxis_actor_can_access_company(predicciones_obra_historial.empresa))));
drop policy "rrhh_nomina_items_empresa" on public.rrhh_nomina_items;
create policy "rrhh_nomina_items_empresa" on public.rrhh_nomina_items
  as permissive for all to authenticated
  using ((EXISTS ( SELECT 1 FROM rrhh_nominas_mensuales n WHERE ((n.id = rrhh_nomina_items.nomina_id) AND private.obraxis_actor_can_access_company(n.empresa)))))
  with check ((EXISTS ( SELECT 1 FROM rrhh_nominas_mensuales n WHERE ((n.id = rrhh_nomina_items.nomina_id) AND private.obraxis_actor_can_access_company(n.empresa)))));
drop policy "empresa_interna_select" on public.subcontrato_asistencia;
create policy "empresa_interna_select" on public.subcontrato_asistencia
  as permissive for select to authenticated
  using ((( SELECT private.obraxis_actor_can_access_company(subcontrato_asistencia.empresa)) OR ((contrato_colaborativo_id IS NOT NULL) AND (EXISTS ( SELECT 1 FROM contratos_colaborativos c WHERE ((c.id = subcontrato_asistencia.contrato_colaborativo_id) AND (private.obraxis_actor_can_access_company(c.empresa_contratista) OR private.obraxis_actor_can_access_company(c.empresa_colaboradora))))))));
drop policy "empresa_interna_select" on public.subcontrato_avances;
create policy "empresa_interna_select" on public.subcontrato_avances
  as permissive for select to authenticated
  using ((( SELECT private.obraxis_actor_can_access_company(subcontrato_avances.empresa)) OR ((contrato_colaborativo_id IS NOT NULL) AND (EXISTS ( SELECT 1 FROM contratos_colaborativos c WHERE ((c.id = subcontrato_avances.contrato_colaborativo_id) AND (private.obraxis_actor_can_access_company(c.empresa_contratista) OR private.obraxis_actor_can_access_company(c.empresa_colaboradora))))))));
drop policy "ep_doc_insert" on public.subcontrato_ep_documentos;
create policy "ep_doc_insert" on public.subcontrato_ep_documentos
  as permissive for insert to authenticated
  with check ((EXISTS ( SELECT 1 FROM subcontrato_estados_pago ep WHERE ((ep.id = subcontrato_ep_documentos.estado_pago_id) AND (private.obraxis_permission(ep.empresa, 'obras.subcontratos.crear'::text) OR private.obraxis_permission(ep.empresa, 'obras.subcontratos.editar'::text))))));
drop policy "ep_doc_select" on public.subcontrato_ep_documentos;
create policy "ep_doc_select" on public.subcontrato_ep_documentos
  as permissive for select to authenticated
  using ((EXISTS ( SELECT 1 FROM subcontrato_estados_pago ep WHERE ((ep.id = subcontrato_ep_documentos.estado_pago_id) AND private.obraxis_actor_can_access_company(ep.empresa)))));
drop policy "ep_doc_update" on public.subcontrato_ep_documentos;
create policy "ep_doc_update" on public.subcontrato_ep_documentos
  as permissive for update to authenticated
  using ((EXISTS ( SELECT 1 FROM subcontrato_estados_pago ep WHERE ((ep.id = subcontrato_ep_documentos.estado_pago_id) AND (private.obraxis_permission(ep.empresa, 'obras.subcontratos.editar'::text) OR private.obraxis_permission(ep.empresa, 'obras.subcontratos.revisar'::text))))))
  with check ((EXISTS ( SELECT 1 FROM subcontrato_estados_pago ep WHERE ((ep.id = subcontrato_ep_documentos.estado_pago_id) AND (private.obraxis_permission(ep.empresa, 'obras.subcontratos.editar'::text) OR private.obraxis_permission(ep.empresa, 'obras.subcontratos.revisar'::text))))));
drop policy "ep_hist_select" on public.subcontrato_ep_historial;
create policy "ep_hist_select" on public.subcontrato_ep_historial
  as permissive for select to authenticated
  using ((EXISTS ( SELECT 1 FROM subcontrato_estados_pago ep WHERE ((ep.id = subcontrato_ep_historial.estado_pago_id) AND private.obraxis_actor_can_access_company(ep.empresa)))));
drop policy "ep_req_delete" on public.subcontrato_ep_requisitos;
create policy "ep_req_delete" on public.subcontrato_ep_requisitos
  as permissive for delete to authenticated
  using (private.obraxis_permission(empresa, 'obras.subcontratos.configurar'::text));
drop policy "ep_req_insert" on public.subcontrato_ep_requisitos;
create policy "ep_req_insert" on public.subcontrato_ep_requisitos
  as permissive for insert to authenticated
  with check (private.obraxis_permission(empresa, 'obras.subcontratos.configurar'::text));
drop policy "ep_req_update" on public.subcontrato_ep_requisitos;
create policy "ep_req_update" on public.subcontrato_ep_requisitos
  as permissive for update to authenticated
  using (private.obraxis_permission(empresa, 'obras.subcontratos.configurar'::text))
  with check (private.obraxis_permission(empresa, 'obras.subcontratos.configurar'::text));
drop policy "empresa_interna_select" on public.subcontrato_estados_pago;
create policy "empresa_interna_select" on public.subcontrato_estados_pago
  as permissive for select to authenticated
  using ((( SELECT private.obraxis_actor_can_access_company(subcontrato_estados_pago.empresa)) OR ((contrato_colaborativo_id IS NOT NULL) AND (EXISTS ( SELECT 1 FROM contratos_colaborativos c WHERE ((c.id = subcontrato_estados_pago.contrato_colaborativo_id) AND (private.obraxis_actor_can_access_company(c.empresa_contratista) OR private.obraxis_actor_can_access_company(c.empresa_colaboradora))))))));
drop policy "ep_archivos_insert" on storage.objects;
create policy "ep_archivos_insert" on storage.objects
  as permissive for insert to authenticated
  with check (((bucket_id = 'subcontratos-estados-pago'::text) AND (owner_id = (( SELECT auth.uid() AS uid))::text) AND ((storage.foldername(name))[1] = (( SELECT auth.uid() AS uid))::text) AND ( SELECT private.obraxis_tiene_permiso(ARRAY['obras.subcontratos.crear'::text, 'obras.subcontratos.editar'::text]))));
drop policy "ep_archivos_select" on storage.objects;
create policy "ep_archivos_select" on storage.objects
  as permissive for select to authenticated
  using (((bucket_id = 'subcontratos-estados-pago'::text) AND (EXISTS ( SELECT 1 FROM (subcontrato_ep_documentos d JOIN subcontrato_estados_pago ep ON ((ep.id = d.estado_pago_id))) WHERE ((d.archivo_path = objects.name) AND private.obraxis_actor_can_access_company(ep.empresa))))));
drop policy "rendiciones_storage_delete" on storage.objects;
create policy "rendiciones_storage_delete" on storage.objects
  as permissive for delete to authenticated
  using (((bucket_id = 'rendiciones'::text) AND private.obraxis_actor_can_access_company((storage.foldername(name))[1])));
drop policy "rendiciones_storage_insert" on storage.objects;
create policy "rendiciones_storage_insert" on storage.objects
  as permissive for insert to authenticated
  with check (((bucket_id = 'rendiciones'::text) AND private.obraxis_actor_can_access_company((storage.foldername(name))[1])));
drop policy "rendiciones_storage_select" on storage.objects;
create policy "rendiciones_storage_select" on storage.objects
  as permissive for select to authenticated
  using (((bucket_id = 'rendiciones'::text) AND private.obraxis_actor_can_access_company((storage.foldername(name))[1])));

-- 5. El visitante sin sesión no usa tablas, secuencias ni funciones de public.
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
alter default privileges for role postgres in schema public revoke all on tables from anon;
alter default privileges for role postgres in schema public revoke all on sequences from anon;
alter default privileges for role postgres in schema public revoke execute on functions from anon;
revoke execute on function private.actualizar_contacto_publico() from public, anon;
revoke execute on function private.actualizar_correo_conversacion() from public, anon;
revoke execute on function private.guard_protocol_review() from public, anon;
revoke execute on function private.guard_role_responsibility_delivery() from public, anon;
revoke execute on function private.inicializar_plantillas_mandante() from public, anon;
revoke execute on function private.sincronizar_correo_conversacion_desde_mensaje() from public, anon;
revoke execute on function private.validar_haber_obra() from public, anon;
revoke execute on function public.auditar_entrega_mandante() from public, anon;
revoke execute on function public.avanzar_obligacion_mandante() from public, anon;
revoke execute on function public.completar_empresa_registro_cumplimiento() from public, anon;
revoke execute on function public.ensure_obra_centro_gestion() from public, anon;
revoke execute on function public.inicializar_expediente_mandante() from public, anon;
revoke execute on function public.inicializar_raiz_entrega_mandante() from public, anon;
revoke execute on function public.puede_configurar_trello(p_obra integer) from public, anon;
grant execute on function public.puede_configurar_trello(p_obra integer) to authenticated, service_role;
revoke execute on function public.recalcular_total_rendicion() from public, anon;
revoke execute on function public.rrhh_crear_centro_para_obra() from public, anon;
revoke execute on function public.sincronizar_alcance_obra_legacy() from public, anon;
revoke execute on function public.sync_factura_estado_pago() from public, anon;
revoke execute on function public.sync_facturacion_relaciones() from public, anon;
revoke execute on function public.sync_rendicion_gasto() from public, anon;
revoke execute on function public.validar_asignacion_cumplimiento() from public, anon;
revoke execute on function public.validar_movimiento_bodega() from public, anon;
