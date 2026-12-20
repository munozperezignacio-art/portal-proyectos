-- Cerrar acceso directo a la base de datos, parte 2 de 2.
--
-- Hasta ahora la mayoría de las tablas sólo comprobaba la empresa del usuario: la
-- aplicación ocultaba módulos y botones según el rol, pero quien consultara la
-- base directamente podía leer o modificar datos de módulos que su rol no tiene.
--
-- Esta migración agrega reglas RESTRICTIVAS (se suman a las de empresa, no las
-- reemplazan) que exigen los mismos permisos que usa la aplicación:
--   * leer datos sensibles exige el permiso "ver" de algún menú que los muestra;
--   * crear, modificar o eliminar exige algún permiso de escritura de un menú que
--     trabaja con esa tabla.
-- Un rol de sólo lectura queda de sólo lectura también en la base, y nadie puede
-- tocar módulos que su rol no tiene. El detalle crear/editar/eliminar dentro de un
-- mismo menú sigue a cargo de la aplicación, salvo donde ya existían reglas
-- específicas (avances, reportes de maquinaria, Enex, haberes, etc.).
--
-- Generado con el mapa tabla -> menús de docs/seguridad/acceso-directo.md.

-- Catálogo de permisos (menú -> acciones), copia de PERMISSIONS_CATALOG.
create function pg_temp.obraxis_catalogo() returns jsonb language sql immutable as $cat$
  select '{"obras.materiales":["editar"],"obras.sueldos":["ver"],"obras.haberes":["crear","editar","descargar"],
    "obras.ficha":["ver","crear","editar","eliminar","configurar"],
    "obras.avances":["ver","crear","editar","eliminar","enviar","revisar","descargar"],
    "obras.especialidad":["configurar","crear","editar","importar"],"obras.topografia":["editar"],
    "obras.gestion":["ver","crear","editar","eliminar","enviar","descargar","configurar"],
    "obras.estados_pago":["ver","crear","editar","eliminar","enviar","revisar","aprobar","descargar","configurar"],
    "obras.libro_obra":["ver","crear","editar","eliminar","enviar","revisar","aprobar","descargar","configurar"],
    "obras.calidad":["ver","crear","editar","eliminar","enviar","revisar","aprobar","descargar","configurar"],
    "obras.prevencion":["ver","crear","editar","eliminar","enviar","revisar","aprobar","descargar","configurar"],
    "obras.personal":["ver","crear","editar","eliminar","enviar","descargar","configurar"],
    "obras.maquinaria":["ver","crear","editar","eliminar","enviar","descargar","configurar"],
    "obras.subcontratos":["ver","crear","editar","eliminar","enviar","revisar","aprobar","descargar","configurar"],
    "presupuestos.presupuestos":["ver","crear","editar","eliminar","revisar","aprobar","descargar","configurar"],
    "rrhh.imputaciones":["ver","editar","aprobar"],
    "rrhh.personal":["ver","crear","editar","eliminar","importar","descargar","configurar"],
    "rrhh.proyeccion":["ver","crear","editar","eliminar","descargar","configurar"],
    "rrhh.estadisticas":["ver","descargar","configurar"],"maquinaria.enex":["ver","importar","editar","enviar"],
    "maquinaria.inventario":["ver","crear","editar","eliminar","revisar","descargar","configurar"],
    "maquinaria.arriendos":["ver","crear","editar","descargar"],"maquinaria.reportes":["eliminar"],
    "maquinaria.uso":["ver","crear","editar","eliminar","descargar"],
    "maquinaria.fallas":["ver","crear","editar","eliminar","revisar","descargar"],
    "maquinaria.mantenimiento":["ver","crear","editar","eliminar","revisar","descargar","configurar"],
    "maquinaria.reservas":["ver","crear","editar","eliminar","revisar"],
    "maquinaria.asignaciones":["ver","editar","revisar"],"maquinaria.estadisticas":["ver","descargar"],
    "bodega.inventario":["ver","crear","editar","eliminar","revisar","descargar","configurar"],
    "bodega.estadisticas":["ver","descargar","configurar"],
    "prevencion.registros":["ver","crear","editar","eliminar","enviar","revisar","aprobar","descargar","configurar"],
    "prevencion.procedimientos":["ver","crear","editar","eliminar","revisar","aprobar","descargar","configurar"],
    "prevencion.estadisticas":["ver","descargar","configurar"],
    "acreditaciones.subcontratos":["ver","crear","editar","eliminar","enviar","revisar","aprobar","descargar","configurar"],
    "formularios.formularios":["ver","crear","editar","eliminar","enviar","revisar","descargar","configurar"],
    "facturacion.documentos":["ver","crear","editar","eliminar","enviar","revisar","descargar","configurar"],
    "facturacion.compras":["ver","crear","editar","enviar","revisar","aprobar","descargar"],
    "facturacion.ventas":["ver","crear","editar","eliminar","enviar","descargar"],
    "facturacion.maestros":["ver","crear","editar","eliminar","configurar"],
    "facturacion.tributario":["ver","crear","editar","enviar","revisar","descargar","configurar"],
    "gastos.rendiciones":["ver","crear","editar","eliminar","enviar","revisar","aprobar","descargar","configurar"],
    "clientes.portales":["ver","crear","editar","eliminar","enviar","revisar","configurar"],
    "mandante.proyectos":["ver","crear","editar","eliminar","descargar","configurar"],
    "mandante.contratos":["ver","crear","editar","eliminar","enviar","revisar","aprobar","descargar","configurar"],
    "mandante.acreditaciones":["ver","crear","editar","enviar","revisar","aprobar","descargar","configurar"],
    "admin.contactos":["ver","editar","descargar","configurar"],
    "admin.usuarios":["ver","crear","editar","eliminar","enviar","configurar"],
    "admin.permisos":["ver","editar","enviar","configurar"],"admin.auditoria":["ver","descargar","configurar"]}'::jsonb
$cat$;

-- Condición "tiene algún permiso": 'ver' de los menús de lectura más los permisos
-- de escritura (todos menos ver y descargar) de los menús de escritura.
create function pg_temp.obraxis_condicion(p_ver text, p_escribir text) returns text language sql stable as $f$
  select '( select private.obraxis_tiene_permiso(array[' || string_agg(quote_literal(clave), ', ' order by orden) || ']) )'
    from (
      select m.menu || '.ver' as clave, m.n as orden
        from unnest(string_to_array(p_ver, ',')) with ordinality m(menu, n)
       where pg_temp.obraxis_catalogo() -> m.menu ? 'ver'
      union all
      select m.menu || '.' || a.accion, 1000 + m.n * 100 + a.n
        from unnest(string_to_array(p_escribir, ',')) with ordinality m(menu, n),
             jsonb_array_elements_text(pg_temp.obraxis_catalogo() -> m.menu) with ordinality a(accion, n)
       where a.accion not in ('ver', 'descargar')
    ) claves
$f$;

do $$
declare
  fila text;
  p text[];
  c text;
begin
  -- tabla|menús que leen ("-" = sin regla de lectura)|menús que escriben|alta|baja
  -- Alta y baja vacías usan los menús que escriben; alta "-" no agrega regla de alta.
  foreach fila in array array[
    'acreditaciones_config_docs|acreditaciones.subcontratos,obras.subcontratos,obras.prevencion|acreditaciones.subcontratos||',
    'acreditaciones_internas|acreditaciones.subcontratos,obras.personal,obras.prevencion,rrhh.personal|acreditaciones.subcontratos||',
    'acreditaciones_proveedores|acreditaciones.subcontratos,obras.subcontratos,obras.prevencion|acreditaciones.subcontratos||',
    'acreditaciones_resumen_obra|acreditaciones.subcontratos,obras.subcontratos,obras.prevencion|acreditaciones.subcontratos||',
    'acreditaciones_subcontratos|acreditaciones.subcontratos,obras.subcontratos,obras.prevencion,obras.personal|acreditaciones.subcontratos||',
    'arriendos_maquinaria|obras.maquinaria,maquinaria.arriendos,maquinaria.enex,maquinaria.inventario,maquinaria.reportes,maquinaria.uso,maquinaria.fallas,maquinaria.mantenimiento,maquinaria.reservas,maquinaria.asignaciones,maquinaria.estadisticas,obras.gestion|obras.maquinaria,maquinaria.arriendos||',
    'asistencia_personal|-|obras.personal,rrhh.personal||',
    'bodega_bodegas|bodega.inventario,bodega.estadisticas,facturacion.compras,facturacion.documentos|bodega.inventario||',
    'bodega_movimientos|bodega.inventario,bodega.estadisticas,facturacion.compras,facturacion.documentos|bodega.inventario||',
    'bodega_productos|bodega.inventario,bodega.estadisticas,facturacion.compras,facturacion.documentos|bodega.inventario||',
    'calidad_no_conformidades|obras.calidad,obras.estados_pago,obras.gestion,obras.avances,obras.libro_obra,admin.usuarios,admin.permisos|obras.calidad||',
    'calidad_pac|obras.calidad,obras.estados_pago,obras.gestion,obras.avances,obras.libro_obra,admin.usuarios,admin.permisos|obras.calidad||',
    'calidad_rdi|obras.calidad,obras.estados_pago,obras.gestion,obras.avances,obras.libro_obra,admin.usuarios,admin.permisos|obras.calidad||',
    'calidad_recepcion_controles|obras.calidad,obras.estados_pago,obras.gestion,obras.avances,obras.libro_obra,admin.usuarios,admin.permisos|obras.calidad||',
    'calidad_recepciones_partidas|obras.calidad,obras.estados_pago,obras.gestion,obras.avances,obras.libro_obra,admin.usuarios,admin.permisos|obras.calidad||',
    'clientes_portal_eventos|clientes.portales|||',
    'clientes_portal_obras|clientes.portales|clientes.portales||',
    'clientes_portales|clientes.portales|clientes.portales||',
    'compras_conciliaciones|facturacion.compras,facturacion.documentos,bodega.inventario,facturacion.ventas,facturacion.maestros,facturacion.tributario|facturacion.compras,facturacion.documentos,bodega.inventario||',
    'costos_control_historial|obras.gestion,presupuestos.presupuestos,admin.usuarios,admin.permisos|||',
    'costos_reales_obra|obras.gestion,obras.estados_pago,obras.subcontratos,facturacion.compras,gastos.rendiciones,obras.avances,facturacion.documentos,facturacion.ventas,facturacion.maestros,facturacion.tributario,presupuestos.presupuestos,admin.usuarios,admin.permisos|obras.gestion,obras.estados_pago,obras.subcontratos,facturacion.compras,gastos.rendiciones||',
    'dte_configuracion|facturacion.tributario,facturacion.documentos,facturacion.compras,facturacion.ventas,facturacion.maestros|facturacion.tributario,facturacion.documentos||',
    'dte_documento_items|facturacion.documentos,facturacion.ventas,facturacion.compras,facturacion.tributario,bodega.inventario,facturacion.maestros,bodega.estadisticas|facturacion.documentos,facturacion.ventas,facturacion.compras,facturacion.tributario,bodega.inventario||',
    'dte_documento_referencias|facturacion.documentos,facturacion.ventas,facturacion.compras,facturacion.tributario,bodega.inventario,facturacion.maestros,bodega.estadisticas|facturacion.documentos,facturacion.ventas,facturacion.compras,facturacion.tributario,bodega.inventario||',
    'dte_documentos_operacion|facturacion.documentos,facturacion.ventas,facturacion.compras,facturacion.tributario,bodega.inventario,facturacion.maestros,bodega.estadisticas|facturacion.documentos,facturacion.ventas,facturacion.compras,facturacion.tributario,bodega.inventario||',
    'dte_eventos|facturacion.documentos,facturacion.ventas,facturacion.compras,facturacion.tributario,bodega.inventario,facturacion.maestros,bodega.estadisticas|facturacion.documentos,facturacion.ventas,facturacion.compras,facturacion.tributario,bodega.inventario||',
    'dte_folios|facturacion.tributario,facturacion.documentos,facturacion.compras,facturacion.ventas,facturacion.maestros|facturacion.tributario,facturacion.documentos||',
    'estados_pago_obra|obras.estados_pago,facturacion.documentos,facturacion.compras,facturacion.ventas,facturacion.maestros,facturacion.tributario,obras.gestion,admin.usuarios,admin.permisos|obras.estados_pago,facturacion.documentos,facturacion.compras,facturacion.ventas,facturacion.maestros,facturacion.tributario||',
    'facturacion_centros_gestion|-|facturacion.documentos,facturacion.compras,facturacion.ventas,facturacion.maestros,facturacion.tributario,obras.ficha,rrhh.personal,admin.usuarios,admin.permisos||',
    'facturacion_config|facturacion.documentos,facturacion.compras,facturacion.ventas,facturacion.maestros,facturacion.tributario,obras.estados_pago,obras.gestion|facturacion.documentos,facturacion.compras,facturacion.ventas,facturacion.maestros,facturacion.tributario||',
    'facturacion_documentos|facturacion.documentos,facturacion.compras,facturacion.ventas,facturacion.maestros,facturacion.tributario,obras.estados_pago,obras.gestion|facturacion.documentos,facturacion.compras,facturacion.ventas,facturacion.maestros,facturacion.tributario||',
    'facturacion_folios|facturacion.documentos,facturacion.compras,facturacion.ventas,facturacion.maestros,facturacion.tributario,obras.estados_pago,obras.gestion|facturacion.documentos,facturacion.compras,facturacion.ventas,facturacion.maestros,facturacion.tributario||',
    'facturacion_ordenes_compra|facturacion.documentos,facturacion.compras,facturacion.ventas,facturacion.maestros,facturacion.tributario,obras.estados_pago,obras.gestion|facturacion.documentos,facturacion.compras,facturacion.ventas,facturacion.maestros,facturacion.tributario||',
    'facturacion_proveedores|facturacion.documentos,facturacion.compras,facturacion.ventas,facturacion.maestros,facturacion.tributario,obras.estados_pago,obras.gestion|facturacion.documentos,facturacion.compras,facturacion.ventas,facturacion.maestros,facturacion.tributario||',
    'facturacion_recepciones|facturacion.documentos,facturacion.compras,facturacion.ventas,facturacion.maestros,facturacion.tributario,obras.estados_pago,obras.gestion|facturacion.documentos,facturacion.compras,facturacion.ventas,facturacion.maestros,facturacion.tributario||',
    'facturacion_secciones|facturacion.documentos,facturacion.compras,facturacion.ventas,facturacion.maestros,facturacion.tributario,obras.estados_pago,obras.gestion|facturacion.documentos,facturacion.compras,facturacion.ventas,facturacion.maestros,facturacion.tributario||',
    'gastos_rendicion_acciones|gastos.rendiciones|gastos.rendiciones||',
    'gastos_rendicion_items|gastos.rendiciones|gastos.rendiciones||',
    'gastos_rendiciones|gastos.rendiciones|gastos.rendiciones||',
    'inventario_maquinaria|-|maquinaria.inventario,maquinaria.uso,maquinaria.asignaciones,maquinaria.mantenimiento,maquinaria.fallas,maquinaria.reservas,maquinaria.arriendos,obras.maquinaria||',
    'inventario_materiales|-|obras.materiales,obras.gestion,obras.avances,bodega.inventario||',
    'last_planner_compromisos|-|obras.gestion,obras.avances||',
    'last_planner_recursos|-|obras.gestion,obras.avances||',
    'libro_obra_digital|-|obras.libro_obra||',
    'maestro_personal|-|obras.personal,rrhh.personal,rrhh.imputaciones||',
    'maquinaria_arriendos|maquinaria.arriendos,maquinaria.enex,maquinaria.inventario,maquinaria.reportes,maquinaria.uso,maquinaria.fallas,maquinaria.mantenimiento,maquinaria.reservas,maquinaria.asignaciones,maquinaria.estadisticas,obras.maquinaria,obras.gestion|maquinaria.arriendos||',
    'maquinaria_fallas|-|maquinaria.fallas,maquinaria.uso,maquinaria.mantenimiento,maquinaria.inventario,obras.maquinaria||',
    'maquinaria_mantenciones|-|maquinaria.mantenimiento,maquinaria.fallas,maquinaria.inventario,obras.maquinaria||',
    'maquinaria_reservas|-|maquinaria.reservas,maquinaria.asignaciones,maquinaria.inventario,obras.maquinaria||',
    'maquinaria_uso_diario|-|maquinaria.uso,maquinaria.inventario,obras.maquinaria||',
    'obra_costos_proyectados|obras.gestion,obras.estados_pago|obras.gestion||',
    'obra_cuadrillas|-|obras.personal,obras.avances||',
    'obra_dias_sin_trabajo|-|obras.gestion,obras.avances||',
    'obra_liquidaciones|obras.gestion,obras.estados_pago,obras.personal,obras.subcontratos|obras.gestion,obras.estados_pago,obras.personal,obras.subcontratos||',
    'obra_liquidaciones_partidas|obras.gestion,obras.estados_pago,obras.personal,obras.subcontratos|obras.gestion,obras.estados_pago,obras.personal,obras.subcontratos||',
    'obra_presupuestos|-|obras.gestion,presupuestos.presupuestos||',
    'obras|-|obras.materiales,obras.sueldos,obras.haberes,obras.ficha,obras.avances,obras.especialidad,obras.topografia,obras.gestion,obras.estados_pago,obras.libro_obra,obras.calidad,obras.prevencion,obras.personal,obras.maquinaria,obras.subcontratos,facturacion.maestros,facturacion.documentos,admin.usuarios,admin.permisos|obras.ficha,admin.usuarios,admin.permisos|obras.ficha,admin.usuarios,admin.permisos',
    'partidas_obra|-|obras.gestion,obras.avances,obras.especialidad,obras.topografia,obras.materiales,obras.ficha,presupuestos.presupuestos||',
    'planificacion_cronogramas|-|presupuestos.presupuestos,obras.gestion,obras.avances||',
    'planificacion_tareas|-|presupuestos.presupuestos,obras.gestion,obras.avances||',
    'predicciones_obra_historial|obras.gestion,obras.avances,admin.usuarios,admin.permisos|obras.gestion,obras.avances||',
    'presupuestos_costos_indirectos|-|presupuestos.presupuestos,obras.gestion,obras.avances||',
    'presupuestos_items|-|presupuestos.presupuestos,obras.gestion,obras.avances||',
    'presupuestos_items_recursos|-|presupuestos.presupuestos,obras.gestion,obras.avances||',
    'presupuestos_proyectos|-|presupuestos.presupuestos,obras.gestion,obras.avances||',
    'prevencion_capacitaciones|-|formularios.formularios,prevencion.registros,prevencion.procedimientos,obras.prevencion||',
    'prevencion_cumplimiento_asignaciones|-|formularios.formularios,prevencion.registros,prevencion.procedimientos,obras.prevencion||',
    'prevencion_formularios|-|formularios.formularios,prevencion.registros,prevencion.procedimientos,obras.prevencion||',
    'prevencion_matrices_riesgo|-|prevencion.registros,prevencion.procedimientos,obras.prevencion,formularios.formularios||',
    'prevencion_matriz_riesgo_filas|-|prevencion.registros,prevencion.procedimientos,obras.prevencion,formularios.formularios||',
    'prevencion_procedimientos|-|prevencion.procedimientos,prevencion.registros,obras.prevencion||',
    'prevencion_respuestas|-|formularios.formularios,prevencion.registros,obras.prevencion,obras.maquinaria,maquinaria.uso,maquinaria.inventario,maquinaria.mantenimiento|-|',
    'recursos_presupuesto|-|presupuestos.presupuestos,obras.gestion,obras.avances||',
    'reporte_maquinaria|-|maquinaria.uso,maquinaria.inventario,obras.maquinaria||',
    'rrhh_asignaciones_personal|rrhh.personal,obras.personal,rrhh.imputaciones,rrhh.proyeccion,rrhh.estadisticas,obras.gestion|rrhh.personal,obras.personal||',
    'rrhh_centros_trabajo|-|rrhh.personal,obras.ficha,facturacion.maestros,admin.usuarios,admin.permisos||',
    'rrhh_documentos_trabajadores|rrhh.personal,obras.personal,acreditaciones.subcontratos,obras.prevencion|rrhh.personal,obras.personal||',
    'rrhh_formatos_documentos|rrhh.personal,rrhh.estadisticas|rrhh.personal||',
    'rrhh_nomina_items|rrhh.imputaciones,rrhh.personal,rrhh.proyeccion,rrhh.estadisticas,obras.sueldos|rrhh.imputaciones,rrhh.personal||',
    'rrhh_nominas_mensuales|rrhh.imputaciones,rrhh.personal,rrhh.proyeccion,rrhh.estadisticas,obras.sueldos|rrhh.imputaciones,rrhh.personal||',
    'rrhh_proyecciones_dotacion|rrhh.proyeccion,rrhh.imputaciones,rrhh.personal,rrhh.estadisticas,obras.personal,obras.gestion,admin.usuarios,admin.permisos|rrhh.proyeccion||',
    'subcontrato_contrato_items|obras.subcontratos,acreditaciones.subcontratos,obras.estados_pago,obras.gestion|obras.subcontratos||',
    'subcontrato_contratos|obras.subcontratos,acreditaciones.subcontratos,obras.estados_pago,obras.gestion|obras.subcontratos||',
    'subcontrato_operacion_perfiles|obras.subcontratos,acreditaciones.subcontratos,obras.estados_pago,obras.gestion|obras.subcontratos||'
  ] loop
    p := string_to_array(fila, '|');
    if p[2] <> '-' then
      execute format('create policy %I on public.%I as restrictive for select to authenticated using (%s)',
        p[1] || '_rol_select', p[1], pg_temp.obraxis_condicion(p[2], p[3]));
    end if;
    if p[3] <> '' then
      if p[4] <> '-' then
        execute format('create policy %I on public.%I as restrictive for insert to authenticated with check (%s)',
          p[1] || '_rol_insert', p[1], pg_temp.obraxis_condicion('', coalesce(nullif(p[4], ''), p[3])));
      end if;
      c := pg_temp.obraxis_condicion('', p[3]);
      execute format('create policy %I on public.%I as restrictive for update to authenticated using (%s) with check (%s)',
        p[1] || '_rol_update', p[1], c, c);
      execute format('create policy %I on public.%I as restrictive for delete to authenticated using (%s)',
        p[1] || '_rol_delete', p[1], pg_temp.obraxis_condicion('', coalesce(nullif(p[5], ''), p[3])));
    end if;
  end loop;

  -- Archivos: mismos permisos que las tablas a las que pertenecen.
  -- depósito|prefijo de la regla|menús que leen|menús que escriben
  foreach fila in array array[
    'rrhh-documentos|rrhh_documentos|rrhh.personal,obras.personal,acreditaciones.subcontratos,obras.prevencion|rrhh.personal,obras.personal',
    'rendiciones|rendiciones|gastos.rendiciones|gastos.rendiciones',
    'calidad-adjuntos|calidad_adjuntos|obras.calidad,obras.estados_pago,obras.gestion,obras.avances,obras.libro_obra,admin.usuarios,admin.permisos|obras.calidad'
  ] loop
    p := string_to_array(fila, '|');
    execute format('create policy %I on storage.objects as restrictive for select to authenticated using (bucket_id <> %L or %s)',
      p[2] || '_rol_select', p[1], pg_temp.obraxis_condicion(p[3], p[4]));
    execute format('create policy %I on storage.objects as restrictive for insert to authenticated with check (bucket_id <> %L or %s)',
      p[2] || '_rol_insert', p[1], pg_temp.obraxis_condicion('', p[4]));
    execute format('create policy %I on storage.objects as restrictive for delete to authenticated using (bucket_id <> %L or %s)',
      p[2] || '_rol_delete', p[1], pg_temp.obraxis_condicion('', p[4]));
  end loop;
end $$;

drop function pg_temp.obraxis_condicion(text, text);
drop function pg_temp.obraxis_catalogo();

-- bitacora_eventos_obra: todos registran eventos, pero sólo un administrador puede
-- corregir o borrar la bitácora.
create policy bitacora_eventos_obra_rol_update on public.bitacora_eventos_obra
  as restrictive for update to authenticated
  using (( select private.obraxis_actor_can_manage_company(bitacora_eventos_obra.empresa) ))
  with check (( select private.obraxis_actor_can_manage_company(bitacora_eventos_obra.empresa) ));
create policy bitacora_eventos_obra_rol_delete on public.bitacora_eventos_obra
  as restrictive for delete to authenticated
  using (( select private.obraxis_actor_can_manage_company(bitacora_eventos_obra.empresa) ));
