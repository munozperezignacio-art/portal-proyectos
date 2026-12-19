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
drop policy "acreditaciones_internas_empresa" on public.acreditaciones_internas;
create policy "acreditaciones_internas_empresa" on public.acreditaciones_internas
  as permissive for all to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(acreditaciones_internas.empresa)))
  with check (( SELECT private.obraxis_actor_can_access_company(acreditaciones_internas.empresa)));
drop policy "acreditaciones_resumen_obra_manage" on public.acreditaciones_resumen_obra;
create policy "acreditaciones_resumen_obra_manage" on public.acreditaciones_resumen_obra
  as permissive for all to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(acreditaciones_resumen_obra.empresa)))
  with check (( SELECT private.obraxis_actor_can_access_company(acreditaciones_resumen_obra.empresa)));
drop policy "arriendos_maquinaria_empresa" on public.arriendos_maquinaria;
create policy "arriendos_maquinaria_empresa" on public.arriendos_maquinaria
  as permissive for all to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(arriendos_maquinaria.empresa)))
  with check (( SELECT private.obraxis_actor_can_access_company(arriendos_maquinaria.empresa)));
drop policy "avances_empresa_delete" on public.avances_produccion_partidas;
create policy "avances_empresa_delete" on public.avances_produccion_partidas
  as permissive for delete to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(avances_produccion_partidas.empresa)));
drop policy "avances_empresa_insert" on public.avances_produccion_partidas;
create policy "avances_empresa_insert" on public.avances_produccion_partidas
  as permissive for insert to authenticated
  with check (( SELECT private.obraxis_actor_can_access_company(avances_produccion_partidas.empresa)));
drop policy "avances_empresa_select" on public.avances_produccion_partidas;
create policy "avances_empresa_select" on public.avances_produccion_partidas
  as permissive for select to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(avances_produccion_partidas.empresa)));
drop policy "avances_empresa_update" on public.avances_produccion_partidas;
create policy "avances_empresa_update" on public.avances_produccion_partidas
  as permissive for update to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(avances_produccion_partidas.empresa)))
  with check (( SELECT private.obraxis_actor_can_access_company(avances_produccion_partidas.empresa)));
drop policy "bodega_bodegas_app_access" on public.bodega_bodegas;
create policy "bodega_bodegas_app_access" on public.bodega_bodegas
  as permissive for all to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(bodega_bodegas.empresa)))
  with check (( SELECT private.obraxis_actor_can_access_company(bodega_bodegas.empresa)));
drop policy "bodega_movimientos_app_access" on public.bodega_movimientos;
create policy "bodega_movimientos_app_access" on public.bodega_movimientos
  as permissive for all to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(bodega_movimientos.empresa)))
  with check (( SELECT private.obraxis_actor_can_access_company(bodega_movimientos.empresa)));
drop policy "bodega_productos_app_access" on public.bodega_productos;
create policy "bodega_productos_app_access" on public.bodega_productos
  as permissive for all to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(bodega_productos.empresa)))
  with check (( SELECT private.obraxis_actor_can_access_company(bodega_productos.empresa)));
drop policy "calidad_nc_empresa_delete" on public.calidad_no_conformidades;
create policy "calidad_nc_empresa_delete" on public.calidad_no_conformidades
  as permissive for delete to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(calidad_no_conformidades.empresa)));
drop policy "calidad_nc_empresa_insert" on public.calidad_no_conformidades;
create policy "calidad_nc_empresa_insert" on public.calidad_no_conformidades
  as permissive for insert to authenticated
  with check (( SELECT private.obraxis_actor_can_access_company(calidad_no_conformidades.empresa)));
drop policy "calidad_nc_empresa_select" on public.calidad_no_conformidades;
create policy "calidad_nc_empresa_select" on public.calidad_no_conformidades
  as permissive for select to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(calidad_no_conformidades.empresa)));
drop policy "calidad_nc_empresa_update" on public.calidad_no_conformidades;
create policy "calidad_nc_empresa_update" on public.calidad_no_conformidades
  as permissive for update to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(calidad_no_conformidades.empresa)))
  with check (( SELECT private.obraxis_actor_can_access_company(calidad_no_conformidades.empresa)));
drop policy "clientes_portal_eventos_empresa_auth" on public.clientes_portal_eventos;
create policy "clientes_portal_eventos_empresa_auth" on public.clientes_portal_eventos
  as permissive for select to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(clientes_portal_eventos.empresa)));
drop policy "clientes_portal_obras_empresa_auth" on public.clientes_portal_obras;
create policy "clientes_portal_obras_empresa_auth" on public.clientes_portal_obras
  as permissive for all to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(clientes_portal_obras.empresa)))
  with check (( SELECT private.obraxis_actor_can_access_company(clientes_portal_obras.empresa)));
drop policy "clientes_portales_empresa_auth" on public.clientes_portales;
create policy "clientes_portales_empresa_auth" on public.clientes_portales
  as permissive for all to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(clientes_portales.empresa)))
  with check (( SELECT private.obraxis_actor_can_access_company(clientes_portales.empresa)));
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
drop policy "compras_conciliaciones_empresa" on public.compras_conciliaciones;
create policy "compras_conciliaciones_empresa" on public.compras_conciliaciones
  as permissive for all to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(compras_conciliaciones.empresa)))
  with check (( SELECT private.obraxis_actor_can_access_company(compras_conciliaciones.empresa)));
drop policy "costos_reales_empresa_delete" on public.costos_reales_obra;
create policy "costos_reales_empresa_delete" on public.costos_reales_obra
  as permissive for delete to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(costos_reales_obra.empresa)));
drop policy "costos_reales_empresa_insert" on public.costos_reales_obra;
create policy "costos_reales_empresa_insert" on public.costos_reales_obra
  as permissive for insert to authenticated
  with check (( SELECT private.obraxis_actor_can_access_company(costos_reales_obra.empresa)));
drop policy "costos_reales_empresa_update" on public.costos_reales_obra;
create policy "costos_reales_empresa_update" on public.costos_reales_obra
  as permissive for update to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(costos_reales_obra.empresa)))
  with check (( SELECT private.obraxis_actor_can_access_company(costos_reales_obra.empresa)));
drop policy "empresa_interna_select" on public.costos_reales_obra;
create policy "empresa_interna_select" on public.costos_reales_obra
  as permissive for select to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(costos_reales_obra.empresa)));
drop policy "dte_config_empresa" on public.dte_configuracion;
create policy "dte_config_empresa" on public.dte_configuracion
  as permissive for all to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(dte_configuracion.empresa)))
  with check (( SELECT private.obraxis_actor_can_access_company(dte_configuracion.empresa)));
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
drop policy "dte_documentos_empresa" on public.dte_documentos_operacion;
create policy "dte_documentos_empresa" on public.dte_documentos_operacion
  as permissive for all to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(dte_documentos_operacion.empresa)))
  with check (( SELECT private.obraxis_actor_can_access_company(dte_documentos_operacion.empresa)));
drop policy "dte_eventos_empresa" on public.dte_eventos;
create policy "dte_eventos_empresa" on public.dte_eventos
  as permissive for all to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(dte_eventos.empresa)))
  with check (( SELECT private.obraxis_actor_can_access_company(dte_eventos.empresa)));
drop policy "dte_folios_empresa" on public.dte_folios;
create policy "dte_folios_empresa" on public.dte_folios
  as permissive for all to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(dte_folios.empresa)))
  with check (( SELECT private.obraxis_actor_can_access_company(dte_folios.empresa)));
drop policy "gastos_acciones_empresa" on public.gastos_rendicion_acciones;
create policy "gastos_acciones_empresa" on public.gastos_rendicion_acciones
  as permissive for all to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(gastos_rendicion_acciones.empresa)))
  with check (( SELECT private.obraxis_actor_can_access_company(gastos_rendicion_acciones.empresa)));
drop policy "gastos_items_empresa" on public.gastos_rendicion_items;
create policy "gastos_items_empresa" on public.gastos_rendicion_items
  as permissive for all to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(gastos_rendicion_items.empresa)))
  with check (( SELECT private.obraxis_actor_can_access_company(gastos_rendicion_items.empresa)));
drop policy "gastos_rendiciones_empresa" on public.gastos_rendiciones;
create policy "gastos_rendiciones_empresa" on public.gastos_rendiciones
  as permissive for all to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(gastos_rendiciones.empresa)))
  with check (( SELECT private.obraxis_actor_can_access_company(gastos_rendiciones.empresa)));
drop policy "lp_compromisos_delete" on public.last_planner_compromisos;
create policy "lp_compromisos_delete" on public.last_planner_compromisos
  as permissive for delete to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(last_planner_compromisos.empresa)));
drop policy "lp_compromisos_insert" on public.last_planner_compromisos;
create policy "lp_compromisos_insert" on public.last_planner_compromisos
  as permissive for insert to authenticated
  with check (((creado_por = ( SELECT auth.uid() AS uid)) AND ( SELECT private.obraxis_actor_can_access_company(last_planner_compromisos.empresa)) AND (EXISTS ( SELECT 1 FROM obras o WHERE ((o.id = last_planner_compromisos.obra_id) AND (o.empresa = last_planner_compromisos.empresa))))));
drop policy "lp_compromisos_select" on public.last_planner_compromisos;
create policy "lp_compromisos_select" on public.last_planner_compromisos
  as permissive for select to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(last_planner_compromisos.empresa)));
drop policy "lp_compromisos_update" on public.last_planner_compromisos;
create policy "lp_compromisos_update" on public.last_planner_compromisos
  as permissive for update to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(last_planner_compromisos.empresa)))
  with check ((( SELECT private.obraxis_actor_can_access_company(last_planner_compromisos.empresa)) AND (EXISTS ( SELECT 1 FROM obras o WHERE ((o.id = last_planner_compromisos.obra_id) AND (o.empresa = last_planner_compromisos.empresa))))));
drop policy "last_planner_empresa_delete" on public.last_planner_recursos;
create policy "last_planner_empresa_delete" on public.last_planner_recursos
  as permissive for delete to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(last_planner_recursos.empresa)));
drop policy "last_planner_empresa_insert" on public.last_planner_recursos;
create policy "last_planner_empresa_insert" on public.last_planner_recursos
  as permissive for insert to authenticated
  with check (( SELECT private.obraxis_actor_can_access_company(last_planner_recursos.empresa)));
drop policy "last_planner_empresa_select" on public.last_planner_recursos;
create policy "last_planner_empresa_select" on public.last_planner_recursos
  as permissive for select to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(last_planner_recursos.empresa)));
drop policy "last_planner_empresa_update" on public.last_planner_recursos;
create policy "last_planner_empresa_update" on public.last_planner_recursos
  as permissive for update to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(last_planner_recursos.empresa)))
  with check (( SELECT private.obraxis_actor_can_access_company(last_planner_recursos.empresa)));
drop policy "maquinaria_arriendos_empresa" on public.maquinaria_arriendos;
create policy "maquinaria_arriendos_empresa" on public.maquinaria_arriendos
  as permissive for all to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(maquinaria_arriendos.empresa)))
  with check (( SELECT private.obraxis_actor_can_access_company(maquinaria_arriendos.empresa)));
drop policy "maquinaria_fallas_authenticated_insert" on public.maquinaria_fallas;
create policy "maquinaria_fallas_authenticated_insert" on public.maquinaria_fallas
  as permissive for insert to authenticated
  with check (( SELECT private.obraxis_actor_can_access_company(maquinaria_fallas.empresa)));
drop policy "maquinaria_fallas_authenticated_select" on public.maquinaria_fallas;
create policy "maquinaria_fallas_authenticated_select" on public.maquinaria_fallas
  as permissive for select to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(maquinaria_fallas.empresa)));
drop policy "maquinaria_mantenciones_authenticated_insert" on public.maquinaria_mantenciones;
create policy "maquinaria_mantenciones_authenticated_insert" on public.maquinaria_mantenciones
  as permissive for insert to authenticated
  with check (( SELECT private.obraxis_actor_can_access_company(maquinaria_mantenciones.empresa)));
drop policy "maquinaria_mantenciones_authenticated_select" on public.maquinaria_mantenciones;
create policy "maquinaria_mantenciones_authenticated_select" on public.maquinaria_mantenciones
  as permissive for select to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(maquinaria_mantenciones.empresa)));
drop policy "costos_proyectados_empresa" on public.obra_costos_proyectados;
create policy "costos_proyectados_empresa" on public.obra_costos_proyectados
  as permissive for all to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(obra_costos_proyectados.empresa)))
  with check ((( SELECT private.obraxis_actor_can_access_company(obra_costos_proyectados.empresa)) AND (EXISTS ( SELECT 1 FROM obras o WHERE ((o.id = obra_costos_proyectados.obra_id) AND (o.empresa = obra_costos_proyectados.empresa))))));
drop policy "dias_sin_trabajo_delete" on public.obra_dias_sin_trabajo;
create policy "dias_sin_trabajo_delete" on public.obra_dias_sin_trabajo
  as permissive for delete to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(obra_dias_sin_trabajo.empresa)));
drop policy "dias_sin_trabajo_insert" on public.obra_dias_sin_trabajo;
create policy "dias_sin_trabajo_insert" on public.obra_dias_sin_trabajo
  as permissive for insert to authenticated
  with check (((creado_por = ( SELECT auth.uid() AS uid)) AND ( SELECT private.obraxis_actor_can_access_company(obra_dias_sin_trabajo.empresa)) AND (EXISTS ( SELECT 1 FROM obras o WHERE ((o.id = obra_dias_sin_trabajo.obra_id) AND (o.empresa = obra_dias_sin_trabajo.empresa)))) AND ((partida_id IS NULL) OR (EXISTS ( SELECT 1 FROM partidas_obra p WHERE ((p.id = obra_dias_sin_trabajo.partida_id) AND (p.obra_id = obra_dias_sin_trabajo.obra_id)))))));
drop policy "dias_sin_trabajo_select" on public.obra_dias_sin_trabajo;
create policy "dias_sin_trabajo_select" on public.obra_dias_sin_trabajo
  as permissive for select to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(obra_dias_sin_trabajo.empresa)));
drop policy "partidas_empresa_delete" on public.partidas_obra;
create policy "partidas_empresa_delete" on public.partidas_obra
  as permissive for delete to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(partidas_obra.empresa)));
drop policy "partidas_empresa_insert" on public.partidas_obra;
create policy "partidas_empresa_insert" on public.partidas_obra
  as permissive for insert to authenticated
  with check (( SELECT private.obraxis_actor_can_access_company(partidas_obra.empresa)));
drop policy "partidas_empresa_select" on public.partidas_obra;
create policy "partidas_empresa_select" on public.partidas_obra
  as permissive for select to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(partidas_obra.empresa)));
drop policy "partidas_empresa_update" on public.partidas_obra;
create policy "partidas_empresa_update" on public.partidas_obra
  as permissive for update to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(partidas_obra.empresa)))
  with check (( SELECT private.obraxis_actor_can_access_company(partidas_obra.empresa)));
drop policy "predicciones_empresa_delete" on public.predicciones_obra_historial;
create policy "predicciones_empresa_delete" on public.predicciones_obra_historial
  as permissive for delete to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(predicciones_obra_historial.empresa)));
drop policy "predicciones_empresa_insert" on public.predicciones_obra_historial;
create policy "predicciones_empresa_insert" on public.predicciones_obra_historial
  as permissive for insert to authenticated
  with check (((creado_por = ( SELECT auth.uid() AS uid)) AND ( SELECT private.obraxis_actor_can_access_company(predicciones_obra_historial.empresa))));
drop policy "predicciones_empresa_select" on public.predicciones_obra_historial;
create policy "predicciones_empresa_select" on public.predicciones_obra_historial
  as permissive for select to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(predicciones_obra_historial.empresa)));
drop policy "predicciones_empresa_update" on public.predicciones_obra_historial;
create policy "predicciones_empresa_update" on public.predicciones_obra_historial
  as permissive for update to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(predicciones_obra_historial.empresa)))
  with check (( SELECT private.obraxis_actor_can_access_company(predicciones_obra_historial.empresa)));
drop policy "rrhh_asignaciones_empresa_insert" on public.rrhh_asignaciones_personal;
create policy "rrhh_asignaciones_empresa_insert" on public.rrhh_asignaciones_personal
  as permissive for insert to authenticated
  with check (( SELECT private.obraxis_actor_can_access_company(rrhh_asignaciones_personal.empresa)));
drop policy "rrhh_asignaciones_empresa_select" on public.rrhh_asignaciones_personal;
create policy "rrhh_asignaciones_empresa_select" on public.rrhh_asignaciones_personal
  as permissive for select to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(rrhh_asignaciones_personal.empresa)));
drop policy "rrhh_asignaciones_empresa_update" on public.rrhh_asignaciones_personal;
create policy "rrhh_asignaciones_empresa_update" on public.rrhh_asignaciones_personal
  as permissive for update to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(rrhh_asignaciones_personal.empresa)))
  with check (( SELECT private.obraxis_actor_can_access_company(rrhh_asignaciones_personal.empresa)));
drop policy "rrhh_centros_trabajo_empresa" on public.rrhh_centros_trabajo;
create policy "rrhh_centros_trabajo_empresa" on public.rrhh_centros_trabajo
  as permissive for all to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(rrhh_centros_trabajo.empresa)))
  with check (( SELECT private.obraxis_actor_can_access_company(rrhh_centros_trabajo.empresa)));
drop policy "rrhh_formatos_delete" on public.rrhh_formatos_documentos;
create policy "rrhh_formatos_delete" on public.rrhh_formatos_documentos
  as permissive for delete to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(rrhh_formatos_documentos.empresa)));
drop policy "rrhh_formatos_insert" on public.rrhh_formatos_documentos;
create policy "rrhh_formatos_insert" on public.rrhh_formatos_documentos
  as permissive for insert to authenticated
  with check (( SELECT private.obraxis_actor_can_access_company(rrhh_formatos_documentos.empresa)));
drop policy "rrhh_formatos_select" on public.rrhh_formatos_documentos;
create policy "rrhh_formatos_select" on public.rrhh_formatos_documentos
  as permissive for select to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(rrhh_formatos_documentos.empresa)));
drop policy "rrhh_formatos_update" on public.rrhh_formatos_documentos;
create policy "rrhh_formatos_update" on public.rrhh_formatos_documentos
  as permissive for update to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(rrhh_formatos_documentos.empresa)))
  with check (( SELECT private.obraxis_actor_can_access_company(rrhh_formatos_documentos.empresa)));
drop policy "rrhh_nomina_items_empresa" on public.rrhh_nomina_items;
create policy "rrhh_nomina_items_empresa" on public.rrhh_nomina_items
  as permissive for all to authenticated
  using ((EXISTS ( SELECT 1 FROM rrhh_nominas_mensuales n WHERE ((n.id = rrhh_nomina_items.nomina_id) AND private.obraxis_actor_can_access_company(n.empresa)))))
  with check ((EXISTS ( SELECT 1 FROM rrhh_nominas_mensuales n WHERE ((n.id = rrhh_nomina_items.nomina_id) AND private.obraxis_actor_can_access_company(n.empresa)))));
drop policy "rrhh_nominas_empresa" on public.rrhh_nominas_mensuales;
create policy "rrhh_nominas_empresa" on public.rrhh_nominas_mensuales
  as permissive for all to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(rrhh_nominas_mensuales.empresa)))
  with check (( SELECT private.obraxis_actor_can_access_company(rrhh_nominas_mensuales.empresa)));
drop policy "rrhh_proyecciones_delete" on public.rrhh_proyecciones_dotacion;
create policy "rrhh_proyecciones_delete" on public.rrhh_proyecciones_dotacion
  as permissive for delete to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(rrhh_proyecciones_dotacion.empresa)));
drop policy "rrhh_proyecciones_insert" on public.rrhh_proyecciones_dotacion;
create policy "rrhh_proyecciones_insert" on public.rrhh_proyecciones_dotacion
  as permissive for insert to authenticated
  with check (( SELECT private.obraxis_actor_can_access_company(rrhh_proyecciones_dotacion.empresa)));
drop policy "rrhh_proyecciones_select" on public.rrhh_proyecciones_dotacion;
create policy "rrhh_proyecciones_select" on public.rrhh_proyecciones_dotacion
  as permissive for select to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(rrhh_proyecciones_dotacion.empresa)));
drop policy "rrhh_proyecciones_update" on public.rrhh_proyecciones_dotacion;
create policy "rrhh_proyecciones_update" on public.rrhh_proyecciones_dotacion
  as permissive for update to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(rrhh_proyecciones_dotacion.empresa)))
  with check (( SELECT private.obraxis_actor_can_access_company(rrhh_proyecciones_dotacion.empresa)));
drop policy "empresa_interna_select" on public.subcontrato_asistencia;
create policy "empresa_interna_select" on public.subcontrato_asistencia
  as permissive for select to authenticated
  using ((( SELECT private.obraxis_actor_can_access_company(subcontrato_asistencia.empresa)) OR ((contrato_colaborativo_id IS NOT NULL) AND (EXISTS ( SELECT 1 FROM contratos_colaborativos c WHERE ((c.id = subcontrato_asistencia.contrato_colaborativo_id) AND (private.obraxis_actor_can_access_company(c.empresa_contratista) OR private.obraxis_actor_can_access_company(c.empresa_colaboradora))))))));
drop policy "empresa_interna_select" on public.subcontrato_avances;
create policy "empresa_interna_select" on public.subcontrato_avances
  as permissive for select to authenticated
  using ((( SELECT private.obraxis_actor_can_access_company(subcontrato_avances.empresa)) OR ((contrato_colaborativo_id IS NOT NULL) AND (EXISTS ( SELECT 1 FROM contratos_colaborativos c WHERE ((c.id = subcontrato_avances.contrato_colaborativo_id) AND (private.obraxis_actor_can_access_company(c.empresa_contratista) OR private.obraxis_actor_can_access_company(c.empresa_colaboradora))))))));
drop policy "subcontrato_contrato_items_empresa" on public.subcontrato_contrato_items;
create policy "subcontrato_contrato_items_empresa" on public.subcontrato_contrato_items
  as permissive for all to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(subcontrato_contrato_items.empresa)))
  with check (( SELECT private.obraxis_actor_can_access_company(subcontrato_contrato_items.empresa)));
drop policy "subcontrato_contratos_empresa" on public.subcontrato_contratos;
create policy "subcontrato_contratos_empresa" on public.subcontrato_contratos
  as permissive for all to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(subcontrato_contratos.empresa)))
  with check (( SELECT private.obraxis_actor_can_access_company(subcontrato_contratos.empresa)));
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
drop policy "ep_req_select" on public.subcontrato_ep_requisitos;
create policy "ep_req_select" on public.subcontrato_ep_requisitos
  as permissive for select to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(subcontrato_ep_requisitos.empresa)));
drop policy "ep_req_update" on public.subcontrato_ep_requisitos;
create policy "ep_req_update" on public.subcontrato_ep_requisitos
  as permissive for update to authenticated
  using (private.obraxis_permission(empresa, 'obras.subcontratos.configurar'::text))
  with check (private.obraxis_permission(empresa, 'obras.subcontratos.configurar'::text));
drop policy "empresa_interna_select" on public.subcontrato_estados_pago;
create policy "empresa_interna_select" on public.subcontrato_estados_pago
  as permissive for select to authenticated
  using ((( SELECT private.obraxis_actor_can_access_company(subcontrato_estados_pago.empresa)) OR ((contrato_colaborativo_id IS NOT NULL) AND (EXISTS ( SELECT 1 FROM contratos_colaborativos c WHERE ((c.id = subcontrato_estados_pago.contrato_colaborativo_id) AND (private.obraxis_actor_can_access_company(c.empresa_contratista) OR private.obraxis_actor_can_access_company(c.empresa_colaboradora))))))));
drop policy "subcontrato_operacion_perfiles_empresa" on public.subcontrato_operacion_perfiles;
create policy "subcontrato_operacion_perfiles_empresa" on public.subcontrato_operacion_perfiles
  as permissive for all to authenticated
  using (( SELECT private.obraxis_actor_can_access_company(subcontrato_operacion_perfiles.empresa)))
  with check (( SELECT private.obraxis_actor_can_access_company(subcontrato_operacion_perfiles.empresa)));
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
