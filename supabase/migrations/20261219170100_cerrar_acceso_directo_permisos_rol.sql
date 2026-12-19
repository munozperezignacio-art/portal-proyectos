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

-- acreditaciones_config_docs
create policy acreditaciones_config_docs_rol_select on public.acreditaciones_config_docs
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'acreditaciones.subcontratos.ver', 'obras.subcontratos.ver', 'obras.prevencion.ver',
      'acreditaciones.subcontratos.crear', 'acreditaciones.subcontratos.editar',
      'acreditaciones.subcontratos.eliminar', 'acreditaciones.subcontratos.enviar',
      'acreditaciones.subcontratos.revisar', 'acreditaciones.subcontratos.aprobar',
      'acreditaciones.subcontratos.configurar'
    ]) ));
create policy acreditaciones_config_docs_rol_insert on public.acreditaciones_config_docs
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'acreditaciones.subcontratos.crear', 'acreditaciones.subcontratos.editar',
      'acreditaciones.subcontratos.eliminar', 'acreditaciones.subcontratos.enviar',
      'acreditaciones.subcontratos.revisar', 'acreditaciones.subcontratos.aprobar',
      'acreditaciones.subcontratos.configurar'
    ]) ));
create policy acreditaciones_config_docs_rol_update on public.acreditaciones_config_docs
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'acreditaciones.subcontratos.crear', 'acreditaciones.subcontratos.editar',
      'acreditaciones.subcontratos.eliminar', 'acreditaciones.subcontratos.enviar',
      'acreditaciones.subcontratos.revisar', 'acreditaciones.subcontratos.aprobar',
      'acreditaciones.subcontratos.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'acreditaciones.subcontratos.crear', 'acreditaciones.subcontratos.editar',
      'acreditaciones.subcontratos.eliminar', 'acreditaciones.subcontratos.enviar',
      'acreditaciones.subcontratos.revisar', 'acreditaciones.subcontratos.aprobar',
      'acreditaciones.subcontratos.configurar'
    ]) ));
create policy acreditaciones_config_docs_rol_delete on public.acreditaciones_config_docs
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'acreditaciones.subcontratos.crear', 'acreditaciones.subcontratos.editar',
      'acreditaciones.subcontratos.eliminar', 'acreditaciones.subcontratos.enviar',
      'acreditaciones.subcontratos.revisar', 'acreditaciones.subcontratos.aprobar',
      'acreditaciones.subcontratos.configurar'
    ]) ));

-- acreditaciones_internas
create policy acreditaciones_internas_rol_select on public.acreditaciones_internas
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'acreditaciones.subcontratos.ver', 'obras.personal.ver', 'obras.prevencion.ver', 'rrhh.personal.ver',
      'acreditaciones.subcontratos.crear', 'acreditaciones.subcontratos.editar',
      'acreditaciones.subcontratos.eliminar', 'acreditaciones.subcontratos.enviar',
      'acreditaciones.subcontratos.revisar', 'acreditaciones.subcontratos.aprobar',
      'acreditaciones.subcontratos.configurar'
    ]) ));
create policy acreditaciones_internas_rol_insert on public.acreditaciones_internas
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'acreditaciones.subcontratos.crear', 'acreditaciones.subcontratos.editar',
      'acreditaciones.subcontratos.eliminar', 'acreditaciones.subcontratos.enviar',
      'acreditaciones.subcontratos.revisar', 'acreditaciones.subcontratos.aprobar',
      'acreditaciones.subcontratos.configurar'
    ]) ));
create policy acreditaciones_internas_rol_update on public.acreditaciones_internas
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'acreditaciones.subcontratos.crear', 'acreditaciones.subcontratos.editar',
      'acreditaciones.subcontratos.eliminar', 'acreditaciones.subcontratos.enviar',
      'acreditaciones.subcontratos.revisar', 'acreditaciones.subcontratos.aprobar',
      'acreditaciones.subcontratos.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'acreditaciones.subcontratos.crear', 'acreditaciones.subcontratos.editar',
      'acreditaciones.subcontratos.eliminar', 'acreditaciones.subcontratos.enviar',
      'acreditaciones.subcontratos.revisar', 'acreditaciones.subcontratos.aprobar',
      'acreditaciones.subcontratos.configurar'
    ]) ));
create policy acreditaciones_internas_rol_delete on public.acreditaciones_internas
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'acreditaciones.subcontratos.crear', 'acreditaciones.subcontratos.editar',
      'acreditaciones.subcontratos.eliminar', 'acreditaciones.subcontratos.enviar',
      'acreditaciones.subcontratos.revisar', 'acreditaciones.subcontratos.aprobar',
      'acreditaciones.subcontratos.configurar'
    ]) ));

-- acreditaciones_proveedores
create policy acreditaciones_proveedores_rol_select on public.acreditaciones_proveedores
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'acreditaciones.subcontratos.ver', 'obras.subcontratos.ver', 'obras.prevencion.ver',
      'acreditaciones.subcontratos.crear', 'acreditaciones.subcontratos.editar',
      'acreditaciones.subcontratos.eliminar', 'acreditaciones.subcontratos.enviar',
      'acreditaciones.subcontratos.revisar', 'acreditaciones.subcontratos.aprobar',
      'acreditaciones.subcontratos.configurar'
    ]) ));
create policy acreditaciones_proveedores_rol_insert on public.acreditaciones_proveedores
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'acreditaciones.subcontratos.crear', 'acreditaciones.subcontratos.editar',
      'acreditaciones.subcontratos.eliminar', 'acreditaciones.subcontratos.enviar',
      'acreditaciones.subcontratos.revisar', 'acreditaciones.subcontratos.aprobar',
      'acreditaciones.subcontratos.configurar'
    ]) ));
create policy acreditaciones_proveedores_rol_update on public.acreditaciones_proveedores
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'acreditaciones.subcontratos.crear', 'acreditaciones.subcontratos.editar',
      'acreditaciones.subcontratos.eliminar', 'acreditaciones.subcontratos.enviar',
      'acreditaciones.subcontratos.revisar', 'acreditaciones.subcontratos.aprobar',
      'acreditaciones.subcontratos.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'acreditaciones.subcontratos.crear', 'acreditaciones.subcontratos.editar',
      'acreditaciones.subcontratos.eliminar', 'acreditaciones.subcontratos.enviar',
      'acreditaciones.subcontratos.revisar', 'acreditaciones.subcontratos.aprobar',
      'acreditaciones.subcontratos.configurar'
    ]) ));
create policy acreditaciones_proveedores_rol_delete on public.acreditaciones_proveedores
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'acreditaciones.subcontratos.crear', 'acreditaciones.subcontratos.editar',
      'acreditaciones.subcontratos.eliminar', 'acreditaciones.subcontratos.enviar',
      'acreditaciones.subcontratos.revisar', 'acreditaciones.subcontratos.aprobar',
      'acreditaciones.subcontratos.configurar'
    ]) ));

-- acreditaciones_resumen_obra
create policy acreditaciones_resumen_obra_rol_select on public.acreditaciones_resumen_obra
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'acreditaciones.subcontratos.ver', 'obras.subcontratos.ver', 'obras.prevencion.ver',
      'acreditaciones.subcontratos.crear', 'acreditaciones.subcontratos.editar',
      'acreditaciones.subcontratos.eliminar', 'acreditaciones.subcontratos.enviar',
      'acreditaciones.subcontratos.revisar', 'acreditaciones.subcontratos.aprobar',
      'acreditaciones.subcontratos.configurar'
    ]) ));
create policy acreditaciones_resumen_obra_rol_insert on public.acreditaciones_resumen_obra
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'acreditaciones.subcontratos.crear', 'acreditaciones.subcontratos.editar',
      'acreditaciones.subcontratos.eliminar', 'acreditaciones.subcontratos.enviar',
      'acreditaciones.subcontratos.revisar', 'acreditaciones.subcontratos.aprobar',
      'acreditaciones.subcontratos.configurar'
    ]) ));
create policy acreditaciones_resumen_obra_rol_update on public.acreditaciones_resumen_obra
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'acreditaciones.subcontratos.crear', 'acreditaciones.subcontratos.editar',
      'acreditaciones.subcontratos.eliminar', 'acreditaciones.subcontratos.enviar',
      'acreditaciones.subcontratos.revisar', 'acreditaciones.subcontratos.aprobar',
      'acreditaciones.subcontratos.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'acreditaciones.subcontratos.crear', 'acreditaciones.subcontratos.editar',
      'acreditaciones.subcontratos.eliminar', 'acreditaciones.subcontratos.enviar',
      'acreditaciones.subcontratos.revisar', 'acreditaciones.subcontratos.aprobar',
      'acreditaciones.subcontratos.configurar'
    ]) ));
create policy acreditaciones_resumen_obra_rol_delete on public.acreditaciones_resumen_obra
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'acreditaciones.subcontratos.crear', 'acreditaciones.subcontratos.editar',
      'acreditaciones.subcontratos.eliminar', 'acreditaciones.subcontratos.enviar',
      'acreditaciones.subcontratos.revisar', 'acreditaciones.subcontratos.aprobar',
      'acreditaciones.subcontratos.configurar'
    ]) ));

-- acreditaciones_subcontratos
create policy acreditaciones_subcontratos_rol_select on public.acreditaciones_subcontratos
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'acreditaciones.subcontratos.ver', 'obras.subcontratos.ver', 'obras.prevencion.ver',
      'obras.personal.ver', 'acreditaciones.subcontratos.crear', 'acreditaciones.subcontratos.editar',
      'acreditaciones.subcontratos.eliminar', 'acreditaciones.subcontratos.enviar',
      'acreditaciones.subcontratos.revisar', 'acreditaciones.subcontratos.aprobar',
      'acreditaciones.subcontratos.configurar'
    ]) ));
create policy acreditaciones_subcontratos_rol_insert on public.acreditaciones_subcontratos
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'acreditaciones.subcontratos.crear', 'acreditaciones.subcontratos.editar',
      'acreditaciones.subcontratos.eliminar', 'acreditaciones.subcontratos.enviar',
      'acreditaciones.subcontratos.revisar', 'acreditaciones.subcontratos.aprobar',
      'acreditaciones.subcontratos.configurar'
    ]) ));
create policy acreditaciones_subcontratos_rol_update on public.acreditaciones_subcontratos
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'acreditaciones.subcontratos.crear', 'acreditaciones.subcontratos.editar',
      'acreditaciones.subcontratos.eliminar', 'acreditaciones.subcontratos.enviar',
      'acreditaciones.subcontratos.revisar', 'acreditaciones.subcontratos.aprobar',
      'acreditaciones.subcontratos.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'acreditaciones.subcontratos.crear', 'acreditaciones.subcontratos.editar',
      'acreditaciones.subcontratos.eliminar', 'acreditaciones.subcontratos.enviar',
      'acreditaciones.subcontratos.revisar', 'acreditaciones.subcontratos.aprobar',
      'acreditaciones.subcontratos.configurar'
    ]) ));
create policy acreditaciones_subcontratos_rol_delete on public.acreditaciones_subcontratos
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'acreditaciones.subcontratos.crear', 'acreditaciones.subcontratos.editar',
      'acreditaciones.subcontratos.eliminar', 'acreditaciones.subcontratos.enviar',
      'acreditaciones.subcontratos.revisar', 'acreditaciones.subcontratos.aprobar',
      'acreditaciones.subcontratos.configurar'
    ]) ));

-- arriendos_maquinaria
create policy arriendos_maquinaria_rol_select on public.arriendos_maquinaria
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.maquinaria.ver', 'maquinaria.arriendos.ver', 'maquinaria.enex.ver',
      'maquinaria.inventario.ver', 'maquinaria.uso.ver', 'maquinaria.fallas.ver',
      'maquinaria.mantenimiento.ver', 'maquinaria.reservas.ver', 'maquinaria.asignaciones.ver',
      'maquinaria.estadisticas.ver', 'obras.gestion.ver', 'obras.maquinaria.crear',
      'obras.maquinaria.editar', 'obras.maquinaria.eliminar', 'obras.maquinaria.enviar',
      'obras.maquinaria.configurar', 'maquinaria.arriendos.crear', 'maquinaria.arriendos.editar'
    ]) ));
create policy arriendos_maquinaria_rol_insert on public.arriendos_maquinaria
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.maquinaria.crear', 'obras.maquinaria.editar', 'obras.maquinaria.eliminar',
      'obras.maquinaria.enviar', 'obras.maquinaria.configurar', 'maquinaria.arriendos.crear',
      'maquinaria.arriendos.editar'
    ]) ));
create policy arriendos_maquinaria_rol_update on public.arriendos_maquinaria
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.maquinaria.crear', 'obras.maquinaria.editar', 'obras.maquinaria.eliminar',
      'obras.maquinaria.enviar', 'obras.maquinaria.configurar', 'maquinaria.arriendos.crear',
      'maquinaria.arriendos.editar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.maquinaria.crear', 'obras.maquinaria.editar', 'obras.maquinaria.eliminar',
      'obras.maquinaria.enviar', 'obras.maquinaria.configurar', 'maquinaria.arriendos.crear',
      'maquinaria.arriendos.editar'
    ]) ));
create policy arriendos_maquinaria_rol_delete on public.arriendos_maquinaria
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.maquinaria.crear', 'obras.maquinaria.editar', 'obras.maquinaria.eliminar',
      'obras.maquinaria.enviar', 'obras.maquinaria.configurar', 'maquinaria.arriendos.crear',
      'maquinaria.arriendos.editar'
    ]) ));

-- asistencia_personal
create policy asistencia_personal_rol_insert on public.asistencia_personal
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.personal.crear', 'obras.personal.editar', 'obras.personal.eliminar', 'obras.personal.enviar',
      'obras.personal.configurar', 'rrhh.personal.crear', 'rrhh.personal.editar', 'rrhh.personal.eliminar',
      'rrhh.personal.importar', 'rrhh.personal.configurar'
    ]) ));
create policy asistencia_personal_rol_update on public.asistencia_personal
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.personal.crear', 'obras.personal.editar', 'obras.personal.eliminar', 'obras.personal.enviar',
      'obras.personal.configurar', 'rrhh.personal.crear', 'rrhh.personal.editar', 'rrhh.personal.eliminar',
      'rrhh.personal.importar', 'rrhh.personal.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.personal.crear', 'obras.personal.editar', 'obras.personal.eliminar', 'obras.personal.enviar',
      'obras.personal.configurar', 'rrhh.personal.crear', 'rrhh.personal.editar', 'rrhh.personal.eliminar',
      'rrhh.personal.importar', 'rrhh.personal.configurar'
    ]) ));
create policy asistencia_personal_rol_delete on public.asistencia_personal
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.personal.crear', 'obras.personal.editar', 'obras.personal.eliminar', 'obras.personal.enviar',
      'obras.personal.configurar', 'rrhh.personal.crear', 'rrhh.personal.editar', 'rrhh.personal.eliminar',
      'rrhh.personal.importar', 'rrhh.personal.configurar'
    ]) ));

-- bodega_bodegas
create policy bodega_bodegas_rol_select on public.bodega_bodegas
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'bodega.inventario.ver', 'bodega.estadisticas.ver', 'facturacion.compras.ver',
      'facturacion.documentos.ver', 'bodega.inventario.crear', 'bodega.inventario.editar',
      'bodega.inventario.eliminar', 'bodega.inventario.revisar', 'bodega.inventario.configurar'
    ]) ));
create policy bodega_bodegas_rol_insert on public.bodega_bodegas
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'bodega.inventario.crear', 'bodega.inventario.editar', 'bodega.inventario.eliminar',
      'bodega.inventario.revisar', 'bodega.inventario.configurar'
    ]) ));
create policy bodega_bodegas_rol_update on public.bodega_bodegas
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'bodega.inventario.crear', 'bodega.inventario.editar', 'bodega.inventario.eliminar',
      'bodega.inventario.revisar', 'bodega.inventario.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'bodega.inventario.crear', 'bodega.inventario.editar', 'bodega.inventario.eliminar',
      'bodega.inventario.revisar', 'bodega.inventario.configurar'
    ]) ));
create policy bodega_bodegas_rol_delete on public.bodega_bodegas
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'bodega.inventario.crear', 'bodega.inventario.editar', 'bodega.inventario.eliminar',
      'bodega.inventario.revisar', 'bodega.inventario.configurar'
    ]) ));

-- bodega_movimientos
create policy bodega_movimientos_rol_select on public.bodega_movimientos
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'bodega.inventario.ver', 'bodega.estadisticas.ver', 'facturacion.compras.ver',
      'facturacion.documentos.ver', 'bodega.inventario.crear', 'bodega.inventario.editar',
      'bodega.inventario.eliminar', 'bodega.inventario.revisar', 'bodega.inventario.configurar'
    ]) ));
create policy bodega_movimientos_rol_insert on public.bodega_movimientos
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'bodega.inventario.crear', 'bodega.inventario.editar', 'bodega.inventario.eliminar',
      'bodega.inventario.revisar', 'bodega.inventario.configurar'
    ]) ));
create policy bodega_movimientos_rol_update on public.bodega_movimientos
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'bodega.inventario.crear', 'bodega.inventario.editar', 'bodega.inventario.eliminar',
      'bodega.inventario.revisar', 'bodega.inventario.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'bodega.inventario.crear', 'bodega.inventario.editar', 'bodega.inventario.eliminar',
      'bodega.inventario.revisar', 'bodega.inventario.configurar'
    ]) ));
create policy bodega_movimientos_rol_delete on public.bodega_movimientos
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'bodega.inventario.crear', 'bodega.inventario.editar', 'bodega.inventario.eliminar',
      'bodega.inventario.revisar', 'bodega.inventario.configurar'
    ]) ));

-- bodega_productos
create policy bodega_productos_rol_select on public.bodega_productos
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'bodega.inventario.ver', 'bodega.estadisticas.ver', 'facturacion.compras.ver',
      'facturacion.documentos.ver', 'bodega.inventario.crear', 'bodega.inventario.editar',
      'bodega.inventario.eliminar', 'bodega.inventario.revisar', 'bodega.inventario.configurar'
    ]) ));
create policy bodega_productos_rol_insert on public.bodega_productos
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'bodega.inventario.crear', 'bodega.inventario.editar', 'bodega.inventario.eliminar',
      'bodega.inventario.revisar', 'bodega.inventario.configurar'
    ]) ));
create policy bodega_productos_rol_update on public.bodega_productos
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'bodega.inventario.crear', 'bodega.inventario.editar', 'bodega.inventario.eliminar',
      'bodega.inventario.revisar', 'bodega.inventario.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'bodega.inventario.crear', 'bodega.inventario.editar', 'bodega.inventario.eliminar',
      'bodega.inventario.revisar', 'bodega.inventario.configurar'
    ]) ));
create policy bodega_productos_rol_delete on public.bodega_productos
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'bodega.inventario.crear', 'bodega.inventario.editar', 'bodega.inventario.eliminar',
      'bodega.inventario.revisar', 'bodega.inventario.configurar'
    ]) ));

-- calidad_no_conformidades
create policy calidad_no_conformidades_rol_select on public.calidad_no_conformidades
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.calidad.ver', 'obras.estados_pago.ver', 'obras.gestion.ver', 'obras.avances.ver',
      'obras.libro_obra.ver', 'admin.usuarios.ver', 'admin.permisos.ver', 'obras.calidad.crear',
      'obras.calidad.editar', 'obras.calidad.eliminar', 'obras.calidad.enviar', 'obras.calidad.revisar',
      'obras.calidad.aprobar', 'obras.calidad.configurar'
    ]) ));
create policy calidad_no_conformidades_rol_insert on public.calidad_no_conformidades
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.calidad.crear', 'obras.calidad.editar', 'obras.calidad.eliminar', 'obras.calidad.enviar',
      'obras.calidad.revisar', 'obras.calidad.aprobar', 'obras.calidad.configurar'
    ]) ));
create policy calidad_no_conformidades_rol_update on public.calidad_no_conformidades
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.calidad.crear', 'obras.calidad.editar', 'obras.calidad.eliminar', 'obras.calidad.enviar',
      'obras.calidad.revisar', 'obras.calidad.aprobar', 'obras.calidad.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.calidad.crear', 'obras.calidad.editar', 'obras.calidad.eliminar', 'obras.calidad.enviar',
      'obras.calidad.revisar', 'obras.calidad.aprobar', 'obras.calidad.configurar'
    ]) ));
create policy calidad_no_conformidades_rol_delete on public.calidad_no_conformidades
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.calidad.crear', 'obras.calidad.editar', 'obras.calidad.eliminar', 'obras.calidad.enviar',
      'obras.calidad.revisar', 'obras.calidad.aprobar', 'obras.calidad.configurar'
    ]) ));

-- calidad_pac
create policy calidad_pac_rol_select on public.calidad_pac
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.calidad.ver', 'obras.estados_pago.ver', 'obras.gestion.ver', 'obras.avances.ver',
      'obras.libro_obra.ver', 'admin.usuarios.ver', 'admin.permisos.ver', 'obras.calidad.crear',
      'obras.calidad.editar', 'obras.calidad.eliminar', 'obras.calidad.enviar', 'obras.calidad.revisar',
      'obras.calidad.aprobar', 'obras.calidad.configurar'
    ]) ));
create policy calidad_pac_rol_insert on public.calidad_pac
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.calidad.crear', 'obras.calidad.editar', 'obras.calidad.eliminar', 'obras.calidad.enviar',
      'obras.calidad.revisar', 'obras.calidad.aprobar', 'obras.calidad.configurar'
    ]) ));
create policy calidad_pac_rol_update on public.calidad_pac
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.calidad.crear', 'obras.calidad.editar', 'obras.calidad.eliminar', 'obras.calidad.enviar',
      'obras.calidad.revisar', 'obras.calidad.aprobar', 'obras.calidad.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.calidad.crear', 'obras.calidad.editar', 'obras.calidad.eliminar', 'obras.calidad.enviar',
      'obras.calidad.revisar', 'obras.calidad.aprobar', 'obras.calidad.configurar'
    ]) ));
create policy calidad_pac_rol_delete on public.calidad_pac
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.calidad.crear', 'obras.calidad.editar', 'obras.calidad.eliminar', 'obras.calidad.enviar',
      'obras.calidad.revisar', 'obras.calidad.aprobar', 'obras.calidad.configurar'
    ]) ));

-- calidad_rdi
create policy calidad_rdi_rol_select on public.calidad_rdi
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.calidad.ver', 'obras.estados_pago.ver', 'obras.gestion.ver', 'obras.avances.ver',
      'obras.libro_obra.ver', 'admin.usuarios.ver', 'admin.permisos.ver', 'obras.calidad.crear',
      'obras.calidad.editar', 'obras.calidad.eliminar', 'obras.calidad.enviar', 'obras.calidad.revisar',
      'obras.calidad.aprobar', 'obras.calidad.configurar'
    ]) ));
create policy calidad_rdi_rol_insert on public.calidad_rdi
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.calidad.crear', 'obras.calidad.editar', 'obras.calidad.eliminar', 'obras.calidad.enviar',
      'obras.calidad.revisar', 'obras.calidad.aprobar', 'obras.calidad.configurar'
    ]) ));
create policy calidad_rdi_rol_update on public.calidad_rdi
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.calidad.crear', 'obras.calidad.editar', 'obras.calidad.eliminar', 'obras.calidad.enviar',
      'obras.calidad.revisar', 'obras.calidad.aprobar', 'obras.calidad.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.calidad.crear', 'obras.calidad.editar', 'obras.calidad.eliminar', 'obras.calidad.enviar',
      'obras.calidad.revisar', 'obras.calidad.aprobar', 'obras.calidad.configurar'
    ]) ));
create policy calidad_rdi_rol_delete on public.calidad_rdi
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.calidad.crear', 'obras.calidad.editar', 'obras.calidad.eliminar', 'obras.calidad.enviar',
      'obras.calidad.revisar', 'obras.calidad.aprobar', 'obras.calidad.configurar'
    ]) ));

-- calidad_recepcion_controles
create policy calidad_recepcion_controles_rol_select on public.calidad_recepcion_controles
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.calidad.ver', 'obras.estados_pago.ver', 'obras.gestion.ver', 'obras.avances.ver',
      'obras.libro_obra.ver', 'admin.usuarios.ver', 'admin.permisos.ver', 'obras.calidad.crear',
      'obras.calidad.editar', 'obras.calidad.eliminar', 'obras.calidad.enviar', 'obras.calidad.revisar',
      'obras.calidad.aprobar', 'obras.calidad.configurar'
    ]) ));
create policy calidad_recepcion_controles_rol_insert on public.calidad_recepcion_controles
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.calidad.crear', 'obras.calidad.editar', 'obras.calidad.eliminar', 'obras.calidad.enviar',
      'obras.calidad.revisar', 'obras.calidad.aprobar', 'obras.calidad.configurar'
    ]) ));
create policy calidad_recepcion_controles_rol_update on public.calidad_recepcion_controles
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.calidad.crear', 'obras.calidad.editar', 'obras.calidad.eliminar', 'obras.calidad.enviar',
      'obras.calidad.revisar', 'obras.calidad.aprobar', 'obras.calidad.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.calidad.crear', 'obras.calidad.editar', 'obras.calidad.eliminar', 'obras.calidad.enviar',
      'obras.calidad.revisar', 'obras.calidad.aprobar', 'obras.calidad.configurar'
    ]) ));
create policy calidad_recepcion_controles_rol_delete on public.calidad_recepcion_controles
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.calidad.crear', 'obras.calidad.editar', 'obras.calidad.eliminar', 'obras.calidad.enviar',
      'obras.calidad.revisar', 'obras.calidad.aprobar', 'obras.calidad.configurar'
    ]) ));

-- calidad_recepciones_partidas
create policy calidad_recepciones_partidas_rol_select on public.calidad_recepciones_partidas
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.calidad.ver', 'obras.estados_pago.ver', 'obras.gestion.ver', 'obras.avances.ver',
      'obras.libro_obra.ver', 'admin.usuarios.ver', 'admin.permisos.ver', 'obras.calidad.crear',
      'obras.calidad.editar', 'obras.calidad.eliminar', 'obras.calidad.enviar', 'obras.calidad.revisar',
      'obras.calidad.aprobar', 'obras.calidad.configurar'
    ]) ));
create policy calidad_recepciones_partidas_rol_insert on public.calidad_recepciones_partidas
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.calidad.crear', 'obras.calidad.editar', 'obras.calidad.eliminar', 'obras.calidad.enviar',
      'obras.calidad.revisar', 'obras.calidad.aprobar', 'obras.calidad.configurar'
    ]) ));
create policy calidad_recepciones_partidas_rol_update on public.calidad_recepciones_partidas
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.calidad.crear', 'obras.calidad.editar', 'obras.calidad.eliminar', 'obras.calidad.enviar',
      'obras.calidad.revisar', 'obras.calidad.aprobar', 'obras.calidad.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.calidad.crear', 'obras.calidad.editar', 'obras.calidad.eliminar', 'obras.calidad.enviar',
      'obras.calidad.revisar', 'obras.calidad.aprobar', 'obras.calidad.configurar'
    ]) ));
create policy calidad_recepciones_partidas_rol_delete on public.calidad_recepciones_partidas
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.calidad.crear', 'obras.calidad.editar', 'obras.calidad.eliminar', 'obras.calidad.enviar',
      'obras.calidad.revisar', 'obras.calidad.aprobar', 'obras.calidad.configurar'
    ]) ));

-- clientes_portal_eventos
create policy clientes_portal_eventos_rol_select on public.clientes_portal_eventos
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'clientes.portales.ver'
    ]) ));

-- clientes_portal_obras
create policy clientes_portal_obras_rol_select on public.clientes_portal_obras
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'clientes.portales.ver', 'clientes.portales.crear', 'clientes.portales.editar',
      'clientes.portales.eliminar', 'clientes.portales.enviar', 'clientes.portales.revisar',
      'clientes.portales.configurar'
    ]) ));
create policy clientes_portal_obras_rol_insert on public.clientes_portal_obras
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'clientes.portales.crear', 'clientes.portales.editar', 'clientes.portales.eliminar',
      'clientes.portales.enviar', 'clientes.portales.revisar', 'clientes.portales.configurar'
    ]) ));
create policy clientes_portal_obras_rol_update on public.clientes_portal_obras
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'clientes.portales.crear', 'clientes.portales.editar', 'clientes.portales.eliminar',
      'clientes.portales.enviar', 'clientes.portales.revisar', 'clientes.portales.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'clientes.portales.crear', 'clientes.portales.editar', 'clientes.portales.eliminar',
      'clientes.portales.enviar', 'clientes.portales.revisar', 'clientes.portales.configurar'
    ]) ));
create policy clientes_portal_obras_rol_delete on public.clientes_portal_obras
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'clientes.portales.crear', 'clientes.portales.editar', 'clientes.portales.eliminar',
      'clientes.portales.enviar', 'clientes.portales.revisar', 'clientes.portales.configurar'
    ]) ));

-- clientes_portales
create policy clientes_portales_rol_select on public.clientes_portales
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'clientes.portales.ver', 'clientes.portales.crear', 'clientes.portales.editar',
      'clientes.portales.eliminar', 'clientes.portales.enviar', 'clientes.portales.revisar',
      'clientes.portales.configurar'
    ]) ));
create policy clientes_portales_rol_insert on public.clientes_portales
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'clientes.portales.crear', 'clientes.portales.editar', 'clientes.portales.eliminar',
      'clientes.portales.enviar', 'clientes.portales.revisar', 'clientes.portales.configurar'
    ]) ));
create policy clientes_portales_rol_update on public.clientes_portales
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'clientes.portales.crear', 'clientes.portales.editar', 'clientes.portales.eliminar',
      'clientes.portales.enviar', 'clientes.portales.revisar', 'clientes.portales.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'clientes.portales.crear', 'clientes.portales.editar', 'clientes.portales.eliminar',
      'clientes.portales.enviar', 'clientes.portales.revisar', 'clientes.portales.configurar'
    ]) ));
create policy clientes_portales_rol_delete on public.clientes_portales
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'clientes.portales.crear', 'clientes.portales.editar', 'clientes.portales.eliminar',
      'clientes.portales.enviar', 'clientes.portales.revisar', 'clientes.portales.configurar'
    ]) ));

-- compras_conciliaciones
create policy compras_conciliaciones_rol_select on public.compras_conciliaciones
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'facturacion.compras.ver', 'facturacion.documentos.ver', 'bodega.inventario.ver',
      'facturacion.ventas.ver', 'facturacion.maestros.ver', 'facturacion.tributario.ver',
      'facturacion.compras.crear', 'facturacion.compras.editar', 'facturacion.compras.enviar',
      'facturacion.compras.revisar', 'facturacion.compras.aprobar', 'facturacion.documentos.crear',
      'facturacion.documentos.editar', 'facturacion.documentos.eliminar', 'facturacion.documentos.enviar',
      'facturacion.documentos.revisar', 'facturacion.documentos.configurar', 'bodega.inventario.crear',
      'bodega.inventario.editar', 'bodega.inventario.eliminar', 'bodega.inventario.revisar',
      'bodega.inventario.configurar'
    ]) ));
create policy compras_conciliaciones_rol_insert on public.compras_conciliaciones
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'facturacion.compras.crear', 'facturacion.compras.editar', 'facturacion.compras.enviar',
      'facturacion.compras.revisar', 'facturacion.compras.aprobar', 'facturacion.documentos.crear',
      'facturacion.documentos.editar', 'facturacion.documentos.eliminar', 'facturacion.documentos.enviar',
      'facturacion.documentos.revisar', 'facturacion.documentos.configurar', 'bodega.inventario.crear',
      'bodega.inventario.editar', 'bodega.inventario.eliminar', 'bodega.inventario.revisar',
      'bodega.inventario.configurar'
    ]) ));
create policy compras_conciliaciones_rol_update on public.compras_conciliaciones
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'facturacion.compras.crear', 'facturacion.compras.editar', 'facturacion.compras.enviar',
      'facturacion.compras.revisar', 'facturacion.compras.aprobar', 'facturacion.documentos.crear',
      'facturacion.documentos.editar', 'facturacion.documentos.eliminar', 'facturacion.documentos.enviar',
      'facturacion.documentos.revisar', 'facturacion.documentos.configurar', 'bodega.inventario.crear',
      'bodega.inventario.editar', 'bodega.inventario.eliminar', 'bodega.inventario.revisar',
      'bodega.inventario.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'facturacion.compras.crear', 'facturacion.compras.editar', 'facturacion.compras.enviar',
      'facturacion.compras.revisar', 'facturacion.compras.aprobar', 'facturacion.documentos.crear',
      'facturacion.documentos.editar', 'facturacion.documentos.eliminar', 'facturacion.documentos.enviar',
      'facturacion.documentos.revisar', 'facturacion.documentos.configurar', 'bodega.inventario.crear',
      'bodega.inventario.editar', 'bodega.inventario.eliminar', 'bodega.inventario.revisar',
      'bodega.inventario.configurar'
    ]) ));
create policy compras_conciliaciones_rol_delete on public.compras_conciliaciones
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'facturacion.compras.crear', 'facturacion.compras.editar', 'facturacion.compras.enviar',
      'facturacion.compras.revisar', 'facturacion.compras.aprobar', 'facturacion.documentos.crear',
      'facturacion.documentos.editar', 'facturacion.documentos.eliminar', 'facturacion.documentos.enviar',
      'facturacion.documentos.revisar', 'facturacion.documentos.configurar', 'bodega.inventario.crear',
      'bodega.inventario.editar', 'bodega.inventario.eliminar', 'bodega.inventario.revisar',
      'bodega.inventario.configurar'
    ]) ));

-- costos_control_historial
create policy costos_control_historial_rol_select on public.costos_control_historial
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.gestion.ver', 'presupuestos.presupuestos.ver', 'admin.usuarios.ver', 'admin.permisos.ver'
    ]) ));

-- costos_reales_obra
create policy costos_reales_obra_rol_select on public.costos_reales_obra
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.gestion.ver', 'obras.estados_pago.ver', 'obras.subcontratos.ver', 'facturacion.compras.ver',
      'gastos.rendiciones.ver', 'obras.avances.ver', 'facturacion.documentos.ver',
      'facturacion.ventas.ver', 'facturacion.maestros.ver', 'facturacion.tributario.ver',
      'presupuestos.presupuestos.ver', 'admin.usuarios.ver', 'admin.permisos.ver', 'obras.gestion.crear',
      'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar', 'obras.gestion.configurar',
      'obras.estados_pago.crear', 'obras.estados_pago.editar', 'obras.estados_pago.eliminar',
      'obras.estados_pago.enviar', 'obras.estados_pago.revisar', 'obras.estados_pago.aprobar',
      'obras.estados_pago.configurar', 'obras.subcontratos.crear', 'obras.subcontratos.editar',
      'obras.subcontratos.eliminar', 'obras.subcontratos.enviar', 'obras.subcontratos.revisar',
      'obras.subcontratos.aprobar', 'obras.subcontratos.configurar', 'facturacion.compras.crear',
      'facturacion.compras.editar', 'facturacion.compras.enviar', 'facturacion.compras.revisar',
      'facturacion.compras.aprobar', 'gastos.rendiciones.crear', 'gastos.rendiciones.editar',
      'gastos.rendiciones.eliminar', 'gastos.rendiciones.enviar', 'gastos.rendiciones.revisar',
      'gastos.rendiciones.aprobar', 'gastos.rendiciones.configurar'
    ]) ));
create policy costos_reales_obra_rol_insert on public.costos_reales_obra
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.gestion.crear', 'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar',
      'obras.gestion.configurar', 'obras.estados_pago.crear', 'obras.estados_pago.editar',
      'obras.estados_pago.eliminar', 'obras.estados_pago.enviar', 'obras.estados_pago.revisar',
      'obras.estados_pago.aprobar', 'obras.estados_pago.configurar', 'obras.subcontratos.crear',
      'obras.subcontratos.editar', 'obras.subcontratos.eliminar', 'obras.subcontratos.enviar',
      'obras.subcontratos.revisar', 'obras.subcontratos.aprobar', 'obras.subcontratos.configurar',
      'facturacion.compras.crear', 'facturacion.compras.editar', 'facturacion.compras.enviar',
      'facturacion.compras.revisar', 'facturacion.compras.aprobar', 'gastos.rendiciones.crear',
      'gastos.rendiciones.editar', 'gastos.rendiciones.eliminar', 'gastos.rendiciones.enviar',
      'gastos.rendiciones.revisar', 'gastos.rendiciones.aprobar', 'gastos.rendiciones.configurar'
    ]) ));
create policy costos_reales_obra_rol_update on public.costos_reales_obra
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.gestion.crear', 'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar',
      'obras.gestion.configurar', 'obras.estados_pago.crear', 'obras.estados_pago.editar',
      'obras.estados_pago.eliminar', 'obras.estados_pago.enviar', 'obras.estados_pago.revisar',
      'obras.estados_pago.aprobar', 'obras.estados_pago.configurar', 'obras.subcontratos.crear',
      'obras.subcontratos.editar', 'obras.subcontratos.eliminar', 'obras.subcontratos.enviar',
      'obras.subcontratos.revisar', 'obras.subcontratos.aprobar', 'obras.subcontratos.configurar',
      'facturacion.compras.crear', 'facturacion.compras.editar', 'facturacion.compras.enviar',
      'facturacion.compras.revisar', 'facturacion.compras.aprobar', 'gastos.rendiciones.crear',
      'gastos.rendiciones.editar', 'gastos.rendiciones.eliminar', 'gastos.rendiciones.enviar',
      'gastos.rendiciones.revisar', 'gastos.rendiciones.aprobar', 'gastos.rendiciones.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.gestion.crear', 'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar',
      'obras.gestion.configurar', 'obras.estados_pago.crear', 'obras.estados_pago.editar',
      'obras.estados_pago.eliminar', 'obras.estados_pago.enviar', 'obras.estados_pago.revisar',
      'obras.estados_pago.aprobar', 'obras.estados_pago.configurar', 'obras.subcontratos.crear',
      'obras.subcontratos.editar', 'obras.subcontratos.eliminar', 'obras.subcontratos.enviar',
      'obras.subcontratos.revisar', 'obras.subcontratos.aprobar', 'obras.subcontratos.configurar',
      'facturacion.compras.crear', 'facturacion.compras.editar', 'facturacion.compras.enviar',
      'facturacion.compras.revisar', 'facturacion.compras.aprobar', 'gastos.rendiciones.crear',
      'gastos.rendiciones.editar', 'gastos.rendiciones.eliminar', 'gastos.rendiciones.enviar',
      'gastos.rendiciones.revisar', 'gastos.rendiciones.aprobar', 'gastos.rendiciones.configurar'
    ]) ));
create policy costos_reales_obra_rol_delete on public.costos_reales_obra
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.gestion.crear', 'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar',
      'obras.gestion.configurar', 'obras.estados_pago.crear', 'obras.estados_pago.editar',
      'obras.estados_pago.eliminar', 'obras.estados_pago.enviar', 'obras.estados_pago.revisar',
      'obras.estados_pago.aprobar', 'obras.estados_pago.configurar', 'obras.subcontratos.crear',
      'obras.subcontratos.editar', 'obras.subcontratos.eliminar', 'obras.subcontratos.enviar',
      'obras.subcontratos.revisar', 'obras.subcontratos.aprobar', 'obras.subcontratos.configurar',
      'facturacion.compras.crear', 'facturacion.compras.editar', 'facturacion.compras.enviar',
      'facturacion.compras.revisar', 'facturacion.compras.aprobar', 'gastos.rendiciones.crear',
      'gastos.rendiciones.editar', 'gastos.rendiciones.eliminar', 'gastos.rendiciones.enviar',
      'gastos.rendiciones.revisar', 'gastos.rendiciones.aprobar', 'gastos.rendiciones.configurar'
    ]) ));

-- dte_configuracion
create policy dte_configuracion_rol_select on public.dte_configuracion
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'facturacion.tributario.ver', 'facturacion.documentos.ver', 'facturacion.compras.ver',
      'facturacion.ventas.ver', 'facturacion.maestros.ver', 'facturacion.tributario.crear',
      'facturacion.tributario.editar', 'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar', 'facturacion.documentos.crear', 'facturacion.documentos.editar',
      'facturacion.documentos.eliminar', 'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar'
    ]) ));
create policy dte_configuracion_rol_insert on public.dte_configuracion
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'facturacion.tributario.crear', 'facturacion.tributario.editar', 'facturacion.tributario.enviar',
      'facturacion.tributario.revisar', 'facturacion.tributario.configurar',
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar'
    ]) ));
create policy dte_configuracion_rol_update on public.dte_configuracion
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'facturacion.tributario.crear', 'facturacion.tributario.editar', 'facturacion.tributario.enviar',
      'facturacion.tributario.revisar', 'facturacion.tributario.configurar',
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'facturacion.tributario.crear', 'facturacion.tributario.editar', 'facturacion.tributario.enviar',
      'facturacion.tributario.revisar', 'facturacion.tributario.configurar',
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar'
    ]) ));
create policy dte_configuracion_rol_delete on public.dte_configuracion
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'facturacion.tributario.crear', 'facturacion.tributario.editar', 'facturacion.tributario.enviar',
      'facturacion.tributario.revisar', 'facturacion.tributario.configurar',
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar'
    ]) ));

-- dte_documento_items
create policy dte_documento_items_rol_select on public.dte_documento_items
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.ver', 'facturacion.ventas.ver', 'facturacion.compras.ver',
      'facturacion.tributario.ver', 'bodega.inventario.ver', 'facturacion.maestros.ver',
      'bodega.estadisticas.ver', 'facturacion.documentos.crear', 'facturacion.documentos.editar',
      'facturacion.documentos.eliminar', 'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.ventas.crear', 'facturacion.ventas.editar',
      'facturacion.ventas.eliminar', 'facturacion.ventas.enviar', 'facturacion.compras.crear',
      'facturacion.compras.editar', 'facturacion.compras.enviar', 'facturacion.compras.revisar',
      'facturacion.compras.aprobar', 'facturacion.tributario.crear', 'facturacion.tributario.editar',
      'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar', 'bodega.inventario.crear', 'bodega.inventario.editar',
      'bodega.inventario.eliminar', 'bodega.inventario.revisar', 'bodega.inventario.configurar'
    ]) ));
create policy dte_documento_items_rol_insert on public.dte_documento_items
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.ventas.crear', 'facturacion.ventas.editar',
      'facturacion.ventas.eliminar', 'facturacion.ventas.enviar', 'facturacion.compras.crear',
      'facturacion.compras.editar', 'facturacion.compras.enviar', 'facturacion.compras.revisar',
      'facturacion.compras.aprobar', 'facturacion.tributario.crear', 'facturacion.tributario.editar',
      'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar', 'bodega.inventario.crear', 'bodega.inventario.editar',
      'bodega.inventario.eliminar', 'bodega.inventario.revisar', 'bodega.inventario.configurar'
    ]) ));
create policy dte_documento_items_rol_update on public.dte_documento_items
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.ventas.crear', 'facturacion.ventas.editar',
      'facturacion.ventas.eliminar', 'facturacion.ventas.enviar', 'facturacion.compras.crear',
      'facturacion.compras.editar', 'facturacion.compras.enviar', 'facturacion.compras.revisar',
      'facturacion.compras.aprobar', 'facturacion.tributario.crear', 'facturacion.tributario.editar',
      'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar', 'bodega.inventario.crear', 'bodega.inventario.editar',
      'bodega.inventario.eliminar', 'bodega.inventario.revisar', 'bodega.inventario.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.ventas.crear', 'facturacion.ventas.editar',
      'facturacion.ventas.eliminar', 'facturacion.ventas.enviar', 'facturacion.compras.crear',
      'facturacion.compras.editar', 'facturacion.compras.enviar', 'facturacion.compras.revisar',
      'facturacion.compras.aprobar', 'facturacion.tributario.crear', 'facturacion.tributario.editar',
      'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar', 'bodega.inventario.crear', 'bodega.inventario.editar',
      'bodega.inventario.eliminar', 'bodega.inventario.revisar', 'bodega.inventario.configurar'
    ]) ));
create policy dte_documento_items_rol_delete on public.dte_documento_items
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.ventas.crear', 'facturacion.ventas.editar',
      'facturacion.ventas.eliminar', 'facturacion.ventas.enviar', 'facturacion.compras.crear',
      'facturacion.compras.editar', 'facturacion.compras.enviar', 'facturacion.compras.revisar',
      'facturacion.compras.aprobar', 'facturacion.tributario.crear', 'facturacion.tributario.editar',
      'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar', 'bodega.inventario.crear', 'bodega.inventario.editar',
      'bodega.inventario.eliminar', 'bodega.inventario.revisar', 'bodega.inventario.configurar'
    ]) ));

-- dte_documento_referencias
create policy dte_documento_referencias_rol_select on public.dte_documento_referencias
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.ver', 'facturacion.ventas.ver', 'facturacion.compras.ver',
      'facturacion.tributario.ver', 'bodega.inventario.ver', 'facturacion.maestros.ver',
      'bodega.estadisticas.ver', 'facturacion.documentos.crear', 'facturacion.documentos.editar',
      'facturacion.documentos.eliminar', 'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.ventas.crear', 'facturacion.ventas.editar',
      'facturacion.ventas.eliminar', 'facturacion.ventas.enviar', 'facturacion.compras.crear',
      'facturacion.compras.editar', 'facturacion.compras.enviar', 'facturacion.compras.revisar',
      'facturacion.compras.aprobar', 'facturacion.tributario.crear', 'facturacion.tributario.editar',
      'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar', 'bodega.inventario.crear', 'bodega.inventario.editar',
      'bodega.inventario.eliminar', 'bodega.inventario.revisar', 'bodega.inventario.configurar'
    ]) ));
create policy dte_documento_referencias_rol_insert on public.dte_documento_referencias
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.ventas.crear', 'facturacion.ventas.editar',
      'facturacion.ventas.eliminar', 'facturacion.ventas.enviar', 'facturacion.compras.crear',
      'facturacion.compras.editar', 'facturacion.compras.enviar', 'facturacion.compras.revisar',
      'facturacion.compras.aprobar', 'facturacion.tributario.crear', 'facturacion.tributario.editar',
      'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar', 'bodega.inventario.crear', 'bodega.inventario.editar',
      'bodega.inventario.eliminar', 'bodega.inventario.revisar', 'bodega.inventario.configurar'
    ]) ));
create policy dte_documento_referencias_rol_update on public.dte_documento_referencias
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.ventas.crear', 'facturacion.ventas.editar',
      'facturacion.ventas.eliminar', 'facturacion.ventas.enviar', 'facturacion.compras.crear',
      'facturacion.compras.editar', 'facturacion.compras.enviar', 'facturacion.compras.revisar',
      'facturacion.compras.aprobar', 'facturacion.tributario.crear', 'facturacion.tributario.editar',
      'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar', 'bodega.inventario.crear', 'bodega.inventario.editar',
      'bodega.inventario.eliminar', 'bodega.inventario.revisar', 'bodega.inventario.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.ventas.crear', 'facturacion.ventas.editar',
      'facturacion.ventas.eliminar', 'facturacion.ventas.enviar', 'facturacion.compras.crear',
      'facturacion.compras.editar', 'facturacion.compras.enviar', 'facturacion.compras.revisar',
      'facturacion.compras.aprobar', 'facturacion.tributario.crear', 'facturacion.tributario.editar',
      'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar', 'bodega.inventario.crear', 'bodega.inventario.editar',
      'bodega.inventario.eliminar', 'bodega.inventario.revisar', 'bodega.inventario.configurar'
    ]) ));
create policy dte_documento_referencias_rol_delete on public.dte_documento_referencias
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.ventas.crear', 'facturacion.ventas.editar',
      'facturacion.ventas.eliminar', 'facturacion.ventas.enviar', 'facturacion.compras.crear',
      'facturacion.compras.editar', 'facturacion.compras.enviar', 'facturacion.compras.revisar',
      'facturacion.compras.aprobar', 'facturacion.tributario.crear', 'facturacion.tributario.editar',
      'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar', 'bodega.inventario.crear', 'bodega.inventario.editar',
      'bodega.inventario.eliminar', 'bodega.inventario.revisar', 'bodega.inventario.configurar'
    ]) ));

-- dte_documentos_operacion
create policy dte_documentos_operacion_rol_select on public.dte_documentos_operacion
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.ver', 'facturacion.ventas.ver', 'facturacion.compras.ver',
      'facturacion.tributario.ver', 'bodega.inventario.ver', 'facturacion.maestros.ver',
      'bodega.estadisticas.ver', 'facturacion.documentos.crear', 'facturacion.documentos.editar',
      'facturacion.documentos.eliminar', 'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.ventas.crear', 'facturacion.ventas.editar',
      'facturacion.ventas.eliminar', 'facturacion.ventas.enviar', 'facturacion.compras.crear',
      'facturacion.compras.editar', 'facturacion.compras.enviar', 'facturacion.compras.revisar',
      'facturacion.compras.aprobar', 'facturacion.tributario.crear', 'facturacion.tributario.editar',
      'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar', 'bodega.inventario.crear', 'bodega.inventario.editar',
      'bodega.inventario.eliminar', 'bodega.inventario.revisar', 'bodega.inventario.configurar'
    ]) ));
create policy dte_documentos_operacion_rol_insert on public.dte_documentos_operacion
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.ventas.crear', 'facturacion.ventas.editar',
      'facturacion.ventas.eliminar', 'facturacion.ventas.enviar', 'facturacion.compras.crear',
      'facturacion.compras.editar', 'facturacion.compras.enviar', 'facturacion.compras.revisar',
      'facturacion.compras.aprobar', 'facturacion.tributario.crear', 'facturacion.tributario.editar',
      'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar', 'bodega.inventario.crear', 'bodega.inventario.editar',
      'bodega.inventario.eliminar', 'bodega.inventario.revisar', 'bodega.inventario.configurar'
    ]) ));
create policy dte_documentos_operacion_rol_update on public.dte_documentos_operacion
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.ventas.crear', 'facturacion.ventas.editar',
      'facturacion.ventas.eliminar', 'facturacion.ventas.enviar', 'facturacion.compras.crear',
      'facturacion.compras.editar', 'facturacion.compras.enviar', 'facturacion.compras.revisar',
      'facturacion.compras.aprobar', 'facturacion.tributario.crear', 'facturacion.tributario.editar',
      'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar', 'bodega.inventario.crear', 'bodega.inventario.editar',
      'bodega.inventario.eliminar', 'bodega.inventario.revisar', 'bodega.inventario.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.ventas.crear', 'facturacion.ventas.editar',
      'facturacion.ventas.eliminar', 'facturacion.ventas.enviar', 'facturacion.compras.crear',
      'facturacion.compras.editar', 'facturacion.compras.enviar', 'facturacion.compras.revisar',
      'facturacion.compras.aprobar', 'facturacion.tributario.crear', 'facturacion.tributario.editar',
      'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar', 'bodega.inventario.crear', 'bodega.inventario.editar',
      'bodega.inventario.eliminar', 'bodega.inventario.revisar', 'bodega.inventario.configurar'
    ]) ));
create policy dte_documentos_operacion_rol_delete on public.dte_documentos_operacion
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.ventas.crear', 'facturacion.ventas.editar',
      'facturacion.ventas.eliminar', 'facturacion.ventas.enviar', 'facturacion.compras.crear',
      'facturacion.compras.editar', 'facturacion.compras.enviar', 'facturacion.compras.revisar',
      'facturacion.compras.aprobar', 'facturacion.tributario.crear', 'facturacion.tributario.editar',
      'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar', 'bodega.inventario.crear', 'bodega.inventario.editar',
      'bodega.inventario.eliminar', 'bodega.inventario.revisar', 'bodega.inventario.configurar'
    ]) ));

-- dte_eventos
create policy dte_eventos_rol_select on public.dte_eventos
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.ver', 'facturacion.ventas.ver', 'facturacion.compras.ver',
      'facturacion.tributario.ver', 'bodega.inventario.ver', 'facturacion.maestros.ver',
      'bodega.estadisticas.ver', 'facturacion.documentos.crear', 'facturacion.documentos.editar',
      'facturacion.documentos.eliminar', 'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.ventas.crear', 'facturacion.ventas.editar',
      'facturacion.ventas.eliminar', 'facturacion.ventas.enviar', 'facturacion.compras.crear',
      'facturacion.compras.editar', 'facturacion.compras.enviar', 'facturacion.compras.revisar',
      'facturacion.compras.aprobar', 'facturacion.tributario.crear', 'facturacion.tributario.editar',
      'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar', 'bodega.inventario.crear', 'bodega.inventario.editar',
      'bodega.inventario.eliminar', 'bodega.inventario.revisar', 'bodega.inventario.configurar'
    ]) ));
create policy dte_eventos_rol_insert on public.dte_eventos
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.ventas.crear', 'facturacion.ventas.editar',
      'facturacion.ventas.eliminar', 'facturacion.ventas.enviar', 'facturacion.compras.crear',
      'facturacion.compras.editar', 'facturacion.compras.enviar', 'facturacion.compras.revisar',
      'facturacion.compras.aprobar', 'facturacion.tributario.crear', 'facturacion.tributario.editar',
      'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar', 'bodega.inventario.crear', 'bodega.inventario.editar',
      'bodega.inventario.eliminar', 'bodega.inventario.revisar', 'bodega.inventario.configurar'
    ]) ));
create policy dte_eventos_rol_update on public.dte_eventos
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.ventas.crear', 'facturacion.ventas.editar',
      'facturacion.ventas.eliminar', 'facturacion.ventas.enviar', 'facturacion.compras.crear',
      'facturacion.compras.editar', 'facturacion.compras.enviar', 'facturacion.compras.revisar',
      'facturacion.compras.aprobar', 'facturacion.tributario.crear', 'facturacion.tributario.editar',
      'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar', 'bodega.inventario.crear', 'bodega.inventario.editar',
      'bodega.inventario.eliminar', 'bodega.inventario.revisar', 'bodega.inventario.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.ventas.crear', 'facturacion.ventas.editar',
      'facturacion.ventas.eliminar', 'facturacion.ventas.enviar', 'facturacion.compras.crear',
      'facturacion.compras.editar', 'facturacion.compras.enviar', 'facturacion.compras.revisar',
      'facturacion.compras.aprobar', 'facturacion.tributario.crear', 'facturacion.tributario.editar',
      'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar', 'bodega.inventario.crear', 'bodega.inventario.editar',
      'bodega.inventario.eliminar', 'bodega.inventario.revisar', 'bodega.inventario.configurar'
    ]) ));
create policy dte_eventos_rol_delete on public.dte_eventos
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.ventas.crear', 'facturacion.ventas.editar',
      'facturacion.ventas.eliminar', 'facturacion.ventas.enviar', 'facturacion.compras.crear',
      'facturacion.compras.editar', 'facturacion.compras.enviar', 'facturacion.compras.revisar',
      'facturacion.compras.aprobar', 'facturacion.tributario.crear', 'facturacion.tributario.editar',
      'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar', 'bodega.inventario.crear', 'bodega.inventario.editar',
      'bodega.inventario.eliminar', 'bodega.inventario.revisar', 'bodega.inventario.configurar'
    ]) ));

-- dte_folios
create policy dte_folios_rol_select on public.dte_folios
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'facturacion.tributario.ver', 'facturacion.documentos.ver', 'facturacion.compras.ver',
      'facturacion.ventas.ver', 'facturacion.maestros.ver', 'facturacion.tributario.crear',
      'facturacion.tributario.editar', 'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar', 'facturacion.documentos.crear', 'facturacion.documentos.editar',
      'facturacion.documentos.eliminar', 'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar'
    ]) ));
create policy dte_folios_rol_insert on public.dte_folios
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'facturacion.tributario.crear', 'facturacion.tributario.editar', 'facturacion.tributario.enviar',
      'facturacion.tributario.revisar', 'facturacion.tributario.configurar',
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar'
    ]) ));
create policy dte_folios_rol_update on public.dte_folios
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'facturacion.tributario.crear', 'facturacion.tributario.editar', 'facturacion.tributario.enviar',
      'facturacion.tributario.revisar', 'facturacion.tributario.configurar',
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'facturacion.tributario.crear', 'facturacion.tributario.editar', 'facturacion.tributario.enviar',
      'facturacion.tributario.revisar', 'facturacion.tributario.configurar',
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar'
    ]) ));
create policy dte_folios_rol_delete on public.dte_folios
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'facturacion.tributario.crear', 'facturacion.tributario.editar', 'facturacion.tributario.enviar',
      'facturacion.tributario.revisar', 'facturacion.tributario.configurar',
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar'
    ]) ));

-- estados_pago_obra
create policy estados_pago_obra_rol_select on public.estados_pago_obra
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.estados_pago.ver', 'facturacion.documentos.ver', 'facturacion.compras.ver',
      'facturacion.ventas.ver', 'facturacion.maestros.ver', 'facturacion.tributario.ver',
      'obras.gestion.ver', 'admin.usuarios.ver', 'admin.permisos.ver', 'obras.estados_pago.crear',
      'obras.estados_pago.editar', 'obras.estados_pago.eliminar', 'obras.estados_pago.enviar',
      'obras.estados_pago.revisar', 'obras.estados_pago.aprobar', 'obras.estados_pago.configurar',
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.compras.crear', 'facturacion.compras.editar',
      'facturacion.compras.enviar', 'facturacion.compras.revisar', 'facturacion.compras.aprobar',
      'facturacion.ventas.crear', 'facturacion.ventas.editar', 'facturacion.ventas.eliminar',
      'facturacion.ventas.enviar', 'facturacion.maestros.crear', 'facturacion.maestros.editar',
      'facturacion.maestros.eliminar', 'facturacion.maestros.configurar', 'facturacion.tributario.crear',
      'facturacion.tributario.editar', 'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar'
    ]) ));
create policy estados_pago_obra_rol_insert on public.estados_pago_obra
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.estados_pago.crear', 'obras.estados_pago.editar', 'obras.estados_pago.eliminar',
      'obras.estados_pago.enviar', 'obras.estados_pago.revisar', 'obras.estados_pago.aprobar',
      'obras.estados_pago.configurar', 'facturacion.documentos.crear', 'facturacion.documentos.editar',
      'facturacion.documentos.eliminar', 'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.compras.crear', 'facturacion.compras.editar',
      'facturacion.compras.enviar', 'facturacion.compras.revisar', 'facturacion.compras.aprobar',
      'facturacion.ventas.crear', 'facturacion.ventas.editar', 'facturacion.ventas.eliminar',
      'facturacion.ventas.enviar', 'facturacion.maestros.crear', 'facturacion.maestros.editar',
      'facturacion.maestros.eliminar', 'facturacion.maestros.configurar', 'facturacion.tributario.crear',
      'facturacion.tributario.editar', 'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar'
    ]) ));
create policy estados_pago_obra_rol_update on public.estados_pago_obra
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.estados_pago.crear', 'obras.estados_pago.editar', 'obras.estados_pago.eliminar',
      'obras.estados_pago.enviar', 'obras.estados_pago.revisar', 'obras.estados_pago.aprobar',
      'obras.estados_pago.configurar', 'facturacion.documentos.crear', 'facturacion.documentos.editar',
      'facturacion.documentos.eliminar', 'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.compras.crear', 'facturacion.compras.editar',
      'facturacion.compras.enviar', 'facturacion.compras.revisar', 'facturacion.compras.aprobar',
      'facturacion.ventas.crear', 'facturacion.ventas.editar', 'facturacion.ventas.eliminar',
      'facturacion.ventas.enviar', 'facturacion.maestros.crear', 'facturacion.maestros.editar',
      'facturacion.maestros.eliminar', 'facturacion.maestros.configurar', 'facturacion.tributario.crear',
      'facturacion.tributario.editar', 'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.estados_pago.crear', 'obras.estados_pago.editar', 'obras.estados_pago.eliminar',
      'obras.estados_pago.enviar', 'obras.estados_pago.revisar', 'obras.estados_pago.aprobar',
      'obras.estados_pago.configurar', 'facturacion.documentos.crear', 'facturacion.documentos.editar',
      'facturacion.documentos.eliminar', 'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.compras.crear', 'facturacion.compras.editar',
      'facturacion.compras.enviar', 'facturacion.compras.revisar', 'facturacion.compras.aprobar',
      'facturacion.ventas.crear', 'facturacion.ventas.editar', 'facturacion.ventas.eliminar',
      'facturacion.ventas.enviar', 'facturacion.maestros.crear', 'facturacion.maestros.editar',
      'facturacion.maestros.eliminar', 'facturacion.maestros.configurar', 'facturacion.tributario.crear',
      'facturacion.tributario.editar', 'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar'
    ]) ));
create policy estados_pago_obra_rol_delete on public.estados_pago_obra
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.estados_pago.crear', 'obras.estados_pago.editar', 'obras.estados_pago.eliminar',
      'obras.estados_pago.enviar', 'obras.estados_pago.revisar', 'obras.estados_pago.aprobar',
      'obras.estados_pago.configurar', 'facturacion.documentos.crear', 'facturacion.documentos.editar',
      'facturacion.documentos.eliminar', 'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.compras.crear', 'facturacion.compras.editar',
      'facturacion.compras.enviar', 'facturacion.compras.revisar', 'facturacion.compras.aprobar',
      'facturacion.ventas.crear', 'facturacion.ventas.editar', 'facturacion.ventas.eliminar',
      'facturacion.ventas.enviar', 'facturacion.maestros.crear', 'facturacion.maestros.editar',
      'facturacion.maestros.eliminar', 'facturacion.maestros.configurar', 'facturacion.tributario.crear',
      'facturacion.tributario.editar', 'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar'
    ]) ));

-- facturacion_centros_gestion
create policy facturacion_centros_gestion_rol_insert on public.facturacion_centros_gestion
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.compras.crear', 'facturacion.compras.editar',
      'facturacion.compras.enviar', 'facturacion.compras.revisar', 'facturacion.compras.aprobar',
      'facturacion.ventas.crear', 'facturacion.ventas.editar', 'facturacion.ventas.eliminar',
      'facturacion.ventas.enviar', 'facturacion.maestros.crear', 'facturacion.maestros.editar',
      'facturacion.maestros.eliminar', 'facturacion.maestros.configurar', 'facturacion.tributario.crear',
      'facturacion.tributario.editar', 'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar', 'obras.ficha.crear', 'obras.ficha.editar',
      'obras.ficha.eliminar', 'obras.ficha.configurar', 'rrhh.personal.crear', 'rrhh.personal.editar',
      'rrhh.personal.eliminar', 'rrhh.personal.importar', 'rrhh.personal.configurar',
      'admin.usuarios.crear', 'admin.usuarios.editar', 'admin.usuarios.eliminar', 'admin.usuarios.enviar',
      'admin.usuarios.configurar', 'admin.permisos.editar', 'admin.permisos.enviar',
      'admin.permisos.configurar'
    ]) ));
create policy facturacion_centros_gestion_rol_update on public.facturacion_centros_gestion
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.compras.crear', 'facturacion.compras.editar',
      'facturacion.compras.enviar', 'facturacion.compras.revisar', 'facturacion.compras.aprobar',
      'facturacion.ventas.crear', 'facturacion.ventas.editar', 'facturacion.ventas.eliminar',
      'facturacion.ventas.enviar', 'facturacion.maestros.crear', 'facturacion.maestros.editar',
      'facturacion.maestros.eliminar', 'facturacion.maestros.configurar', 'facturacion.tributario.crear',
      'facturacion.tributario.editar', 'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar', 'obras.ficha.crear', 'obras.ficha.editar',
      'obras.ficha.eliminar', 'obras.ficha.configurar', 'rrhh.personal.crear', 'rrhh.personal.editar',
      'rrhh.personal.eliminar', 'rrhh.personal.importar', 'rrhh.personal.configurar',
      'admin.usuarios.crear', 'admin.usuarios.editar', 'admin.usuarios.eliminar', 'admin.usuarios.enviar',
      'admin.usuarios.configurar', 'admin.permisos.editar', 'admin.permisos.enviar',
      'admin.permisos.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.compras.crear', 'facturacion.compras.editar',
      'facturacion.compras.enviar', 'facturacion.compras.revisar', 'facturacion.compras.aprobar',
      'facturacion.ventas.crear', 'facturacion.ventas.editar', 'facturacion.ventas.eliminar',
      'facturacion.ventas.enviar', 'facturacion.maestros.crear', 'facturacion.maestros.editar',
      'facturacion.maestros.eliminar', 'facturacion.maestros.configurar', 'facturacion.tributario.crear',
      'facturacion.tributario.editar', 'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar', 'obras.ficha.crear', 'obras.ficha.editar',
      'obras.ficha.eliminar', 'obras.ficha.configurar', 'rrhh.personal.crear', 'rrhh.personal.editar',
      'rrhh.personal.eliminar', 'rrhh.personal.importar', 'rrhh.personal.configurar',
      'admin.usuarios.crear', 'admin.usuarios.editar', 'admin.usuarios.eliminar', 'admin.usuarios.enviar',
      'admin.usuarios.configurar', 'admin.permisos.editar', 'admin.permisos.enviar',
      'admin.permisos.configurar'
    ]) ));
create policy facturacion_centros_gestion_rol_delete on public.facturacion_centros_gestion
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.compras.crear', 'facturacion.compras.editar',
      'facturacion.compras.enviar', 'facturacion.compras.revisar', 'facturacion.compras.aprobar',
      'facturacion.ventas.crear', 'facturacion.ventas.editar', 'facturacion.ventas.eliminar',
      'facturacion.ventas.enviar', 'facturacion.maestros.crear', 'facturacion.maestros.editar',
      'facturacion.maestros.eliminar', 'facturacion.maestros.configurar', 'facturacion.tributario.crear',
      'facturacion.tributario.editar', 'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar', 'obras.ficha.crear', 'obras.ficha.editar',
      'obras.ficha.eliminar', 'obras.ficha.configurar', 'rrhh.personal.crear', 'rrhh.personal.editar',
      'rrhh.personal.eliminar', 'rrhh.personal.importar', 'rrhh.personal.configurar',
      'admin.usuarios.crear', 'admin.usuarios.editar', 'admin.usuarios.eliminar', 'admin.usuarios.enviar',
      'admin.usuarios.configurar', 'admin.permisos.editar', 'admin.permisos.enviar',
      'admin.permisos.configurar'
    ]) ));

-- facturacion_config
create policy facturacion_config_rol_select on public.facturacion_config
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.ver', 'facturacion.compras.ver', 'facturacion.ventas.ver',
      'facturacion.maestros.ver', 'facturacion.tributario.ver', 'obras.estados_pago.ver',
      'obras.gestion.ver', 'facturacion.documentos.crear', 'facturacion.documentos.editar',
      'facturacion.documentos.eliminar', 'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.compras.crear', 'facturacion.compras.editar',
      'facturacion.compras.enviar', 'facturacion.compras.revisar', 'facturacion.compras.aprobar',
      'facturacion.ventas.crear', 'facturacion.ventas.editar', 'facturacion.ventas.eliminar',
      'facturacion.ventas.enviar', 'facturacion.maestros.crear', 'facturacion.maestros.editar',
      'facturacion.maestros.eliminar', 'facturacion.maestros.configurar', 'facturacion.tributario.crear',
      'facturacion.tributario.editar', 'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar'
    ]) ));
create policy facturacion_config_rol_insert on public.facturacion_config
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.compras.crear', 'facturacion.compras.editar',
      'facturacion.compras.enviar', 'facturacion.compras.revisar', 'facturacion.compras.aprobar',
      'facturacion.ventas.crear', 'facturacion.ventas.editar', 'facturacion.ventas.eliminar',
      'facturacion.ventas.enviar', 'facturacion.maestros.crear', 'facturacion.maestros.editar',
      'facturacion.maestros.eliminar', 'facturacion.maestros.configurar', 'facturacion.tributario.crear',
      'facturacion.tributario.editar', 'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar'
    ]) ));
create policy facturacion_config_rol_update on public.facturacion_config
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.compras.crear', 'facturacion.compras.editar',
      'facturacion.compras.enviar', 'facturacion.compras.revisar', 'facturacion.compras.aprobar',
      'facturacion.ventas.crear', 'facturacion.ventas.editar', 'facturacion.ventas.eliminar',
      'facturacion.ventas.enviar', 'facturacion.maestros.crear', 'facturacion.maestros.editar',
      'facturacion.maestros.eliminar', 'facturacion.maestros.configurar', 'facturacion.tributario.crear',
      'facturacion.tributario.editar', 'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.compras.crear', 'facturacion.compras.editar',
      'facturacion.compras.enviar', 'facturacion.compras.revisar', 'facturacion.compras.aprobar',
      'facturacion.ventas.crear', 'facturacion.ventas.editar', 'facturacion.ventas.eliminar',
      'facturacion.ventas.enviar', 'facturacion.maestros.crear', 'facturacion.maestros.editar',
      'facturacion.maestros.eliminar', 'facturacion.maestros.configurar', 'facturacion.tributario.crear',
      'facturacion.tributario.editar', 'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar'
    ]) ));
create policy facturacion_config_rol_delete on public.facturacion_config
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.compras.crear', 'facturacion.compras.editar',
      'facturacion.compras.enviar', 'facturacion.compras.revisar', 'facturacion.compras.aprobar',
      'facturacion.ventas.crear', 'facturacion.ventas.editar', 'facturacion.ventas.eliminar',
      'facturacion.ventas.enviar', 'facturacion.maestros.crear', 'facturacion.maestros.editar',
      'facturacion.maestros.eliminar', 'facturacion.maestros.configurar', 'facturacion.tributario.crear',
      'facturacion.tributario.editar', 'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar'
    ]) ));

-- facturacion_documentos
create policy facturacion_documentos_rol_select on public.facturacion_documentos
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.ver', 'facturacion.compras.ver', 'facturacion.ventas.ver',
      'facturacion.maestros.ver', 'facturacion.tributario.ver', 'obras.estados_pago.ver',
      'obras.gestion.ver', 'facturacion.documentos.crear', 'facturacion.documentos.editar',
      'facturacion.documentos.eliminar', 'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.compras.crear', 'facturacion.compras.editar',
      'facturacion.compras.enviar', 'facturacion.compras.revisar', 'facturacion.compras.aprobar',
      'facturacion.ventas.crear', 'facturacion.ventas.editar', 'facturacion.ventas.eliminar',
      'facturacion.ventas.enviar', 'facturacion.maestros.crear', 'facturacion.maestros.editar',
      'facturacion.maestros.eliminar', 'facturacion.maestros.configurar', 'facturacion.tributario.crear',
      'facturacion.tributario.editar', 'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar'
    ]) ));
create policy facturacion_documentos_rol_insert on public.facturacion_documentos
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.compras.crear', 'facturacion.compras.editar',
      'facturacion.compras.enviar', 'facturacion.compras.revisar', 'facturacion.compras.aprobar',
      'facturacion.ventas.crear', 'facturacion.ventas.editar', 'facturacion.ventas.eliminar',
      'facturacion.ventas.enviar', 'facturacion.maestros.crear', 'facturacion.maestros.editar',
      'facturacion.maestros.eliminar', 'facturacion.maestros.configurar', 'facturacion.tributario.crear',
      'facturacion.tributario.editar', 'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar'
    ]) ));
create policy facturacion_documentos_rol_update on public.facturacion_documentos
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.compras.crear', 'facturacion.compras.editar',
      'facturacion.compras.enviar', 'facturacion.compras.revisar', 'facturacion.compras.aprobar',
      'facturacion.ventas.crear', 'facturacion.ventas.editar', 'facturacion.ventas.eliminar',
      'facturacion.ventas.enviar', 'facturacion.maestros.crear', 'facturacion.maestros.editar',
      'facturacion.maestros.eliminar', 'facturacion.maestros.configurar', 'facturacion.tributario.crear',
      'facturacion.tributario.editar', 'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.compras.crear', 'facturacion.compras.editar',
      'facturacion.compras.enviar', 'facturacion.compras.revisar', 'facturacion.compras.aprobar',
      'facturacion.ventas.crear', 'facturacion.ventas.editar', 'facturacion.ventas.eliminar',
      'facturacion.ventas.enviar', 'facturacion.maestros.crear', 'facturacion.maestros.editar',
      'facturacion.maestros.eliminar', 'facturacion.maestros.configurar', 'facturacion.tributario.crear',
      'facturacion.tributario.editar', 'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar'
    ]) ));
create policy facturacion_documentos_rol_delete on public.facturacion_documentos
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.compras.crear', 'facturacion.compras.editar',
      'facturacion.compras.enviar', 'facturacion.compras.revisar', 'facturacion.compras.aprobar',
      'facturacion.ventas.crear', 'facturacion.ventas.editar', 'facturacion.ventas.eliminar',
      'facturacion.ventas.enviar', 'facturacion.maestros.crear', 'facturacion.maestros.editar',
      'facturacion.maestros.eliminar', 'facturacion.maestros.configurar', 'facturacion.tributario.crear',
      'facturacion.tributario.editar', 'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar'
    ]) ));

-- facturacion_folios
create policy facturacion_folios_rol_select on public.facturacion_folios
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.ver', 'facturacion.compras.ver', 'facturacion.ventas.ver',
      'facturacion.maestros.ver', 'facturacion.tributario.ver', 'obras.estados_pago.ver',
      'obras.gestion.ver', 'facturacion.documentos.crear', 'facturacion.documentos.editar',
      'facturacion.documentos.eliminar', 'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.compras.crear', 'facturacion.compras.editar',
      'facturacion.compras.enviar', 'facturacion.compras.revisar', 'facturacion.compras.aprobar',
      'facturacion.ventas.crear', 'facturacion.ventas.editar', 'facturacion.ventas.eliminar',
      'facturacion.ventas.enviar', 'facturacion.maestros.crear', 'facturacion.maestros.editar',
      'facturacion.maestros.eliminar', 'facturacion.maestros.configurar', 'facturacion.tributario.crear',
      'facturacion.tributario.editar', 'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar'
    ]) ));
create policy facturacion_folios_rol_insert on public.facturacion_folios
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.compras.crear', 'facturacion.compras.editar',
      'facturacion.compras.enviar', 'facturacion.compras.revisar', 'facturacion.compras.aprobar',
      'facturacion.ventas.crear', 'facturacion.ventas.editar', 'facturacion.ventas.eliminar',
      'facturacion.ventas.enviar', 'facturacion.maestros.crear', 'facturacion.maestros.editar',
      'facturacion.maestros.eliminar', 'facturacion.maestros.configurar', 'facturacion.tributario.crear',
      'facturacion.tributario.editar', 'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar'
    ]) ));
create policy facturacion_folios_rol_update on public.facturacion_folios
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.compras.crear', 'facturacion.compras.editar',
      'facturacion.compras.enviar', 'facturacion.compras.revisar', 'facturacion.compras.aprobar',
      'facturacion.ventas.crear', 'facturacion.ventas.editar', 'facturacion.ventas.eliminar',
      'facturacion.ventas.enviar', 'facturacion.maestros.crear', 'facturacion.maestros.editar',
      'facturacion.maestros.eliminar', 'facturacion.maestros.configurar', 'facturacion.tributario.crear',
      'facturacion.tributario.editar', 'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.compras.crear', 'facturacion.compras.editar',
      'facturacion.compras.enviar', 'facturacion.compras.revisar', 'facturacion.compras.aprobar',
      'facturacion.ventas.crear', 'facturacion.ventas.editar', 'facturacion.ventas.eliminar',
      'facturacion.ventas.enviar', 'facturacion.maestros.crear', 'facturacion.maestros.editar',
      'facturacion.maestros.eliminar', 'facturacion.maestros.configurar', 'facturacion.tributario.crear',
      'facturacion.tributario.editar', 'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar'
    ]) ));
create policy facturacion_folios_rol_delete on public.facturacion_folios
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.compras.crear', 'facturacion.compras.editar',
      'facturacion.compras.enviar', 'facturacion.compras.revisar', 'facturacion.compras.aprobar',
      'facturacion.ventas.crear', 'facturacion.ventas.editar', 'facturacion.ventas.eliminar',
      'facturacion.ventas.enviar', 'facturacion.maestros.crear', 'facturacion.maestros.editar',
      'facturacion.maestros.eliminar', 'facturacion.maestros.configurar', 'facturacion.tributario.crear',
      'facturacion.tributario.editar', 'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar'
    ]) ));

-- facturacion_ordenes_compra
create policy facturacion_ordenes_compra_rol_select on public.facturacion_ordenes_compra
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.ver', 'facturacion.compras.ver', 'facturacion.ventas.ver',
      'facturacion.maestros.ver', 'facturacion.tributario.ver', 'obras.estados_pago.ver',
      'obras.gestion.ver', 'facturacion.documentos.crear', 'facturacion.documentos.editar',
      'facturacion.documentos.eliminar', 'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.compras.crear', 'facturacion.compras.editar',
      'facturacion.compras.enviar', 'facturacion.compras.revisar', 'facturacion.compras.aprobar',
      'facturacion.ventas.crear', 'facturacion.ventas.editar', 'facturacion.ventas.eliminar',
      'facturacion.ventas.enviar', 'facturacion.maestros.crear', 'facturacion.maestros.editar',
      'facturacion.maestros.eliminar', 'facturacion.maestros.configurar', 'facturacion.tributario.crear',
      'facturacion.tributario.editar', 'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar'
    ]) ));
create policy facturacion_ordenes_compra_rol_insert on public.facturacion_ordenes_compra
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.compras.crear', 'facturacion.compras.editar',
      'facturacion.compras.enviar', 'facturacion.compras.revisar', 'facturacion.compras.aprobar',
      'facturacion.ventas.crear', 'facturacion.ventas.editar', 'facturacion.ventas.eliminar',
      'facturacion.ventas.enviar', 'facturacion.maestros.crear', 'facturacion.maestros.editar',
      'facturacion.maestros.eliminar', 'facturacion.maestros.configurar', 'facturacion.tributario.crear',
      'facturacion.tributario.editar', 'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar'
    ]) ));
create policy facturacion_ordenes_compra_rol_update on public.facturacion_ordenes_compra
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.compras.crear', 'facturacion.compras.editar',
      'facturacion.compras.enviar', 'facturacion.compras.revisar', 'facturacion.compras.aprobar',
      'facturacion.ventas.crear', 'facturacion.ventas.editar', 'facturacion.ventas.eliminar',
      'facturacion.ventas.enviar', 'facturacion.maestros.crear', 'facturacion.maestros.editar',
      'facturacion.maestros.eliminar', 'facturacion.maestros.configurar', 'facturacion.tributario.crear',
      'facturacion.tributario.editar', 'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.compras.crear', 'facturacion.compras.editar',
      'facturacion.compras.enviar', 'facturacion.compras.revisar', 'facturacion.compras.aprobar',
      'facturacion.ventas.crear', 'facturacion.ventas.editar', 'facturacion.ventas.eliminar',
      'facturacion.ventas.enviar', 'facturacion.maestros.crear', 'facturacion.maestros.editar',
      'facturacion.maestros.eliminar', 'facturacion.maestros.configurar', 'facturacion.tributario.crear',
      'facturacion.tributario.editar', 'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar'
    ]) ));
create policy facturacion_ordenes_compra_rol_delete on public.facturacion_ordenes_compra
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.compras.crear', 'facturacion.compras.editar',
      'facturacion.compras.enviar', 'facturacion.compras.revisar', 'facturacion.compras.aprobar',
      'facturacion.ventas.crear', 'facturacion.ventas.editar', 'facturacion.ventas.eliminar',
      'facturacion.ventas.enviar', 'facturacion.maestros.crear', 'facturacion.maestros.editar',
      'facturacion.maestros.eliminar', 'facturacion.maestros.configurar', 'facturacion.tributario.crear',
      'facturacion.tributario.editar', 'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar'
    ]) ));

-- facturacion_proveedores
create policy facturacion_proveedores_rol_select on public.facturacion_proveedores
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.ver', 'facturacion.compras.ver', 'facturacion.ventas.ver',
      'facturacion.maestros.ver', 'facturacion.tributario.ver', 'obras.estados_pago.ver',
      'obras.gestion.ver', 'facturacion.documentos.crear', 'facturacion.documentos.editar',
      'facturacion.documentos.eliminar', 'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.compras.crear', 'facturacion.compras.editar',
      'facturacion.compras.enviar', 'facturacion.compras.revisar', 'facturacion.compras.aprobar',
      'facturacion.ventas.crear', 'facturacion.ventas.editar', 'facturacion.ventas.eliminar',
      'facturacion.ventas.enviar', 'facturacion.maestros.crear', 'facturacion.maestros.editar',
      'facturacion.maestros.eliminar', 'facturacion.maestros.configurar', 'facturacion.tributario.crear',
      'facturacion.tributario.editar', 'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar'
    ]) ));
create policy facturacion_proveedores_rol_insert on public.facturacion_proveedores
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.compras.crear', 'facturacion.compras.editar',
      'facturacion.compras.enviar', 'facturacion.compras.revisar', 'facturacion.compras.aprobar',
      'facturacion.ventas.crear', 'facturacion.ventas.editar', 'facturacion.ventas.eliminar',
      'facturacion.ventas.enviar', 'facturacion.maestros.crear', 'facturacion.maestros.editar',
      'facturacion.maestros.eliminar', 'facturacion.maestros.configurar', 'facturacion.tributario.crear',
      'facturacion.tributario.editar', 'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar'
    ]) ));
create policy facturacion_proveedores_rol_update on public.facturacion_proveedores
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.compras.crear', 'facturacion.compras.editar',
      'facturacion.compras.enviar', 'facturacion.compras.revisar', 'facturacion.compras.aprobar',
      'facturacion.ventas.crear', 'facturacion.ventas.editar', 'facturacion.ventas.eliminar',
      'facturacion.ventas.enviar', 'facturacion.maestros.crear', 'facturacion.maestros.editar',
      'facturacion.maestros.eliminar', 'facturacion.maestros.configurar', 'facturacion.tributario.crear',
      'facturacion.tributario.editar', 'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.compras.crear', 'facturacion.compras.editar',
      'facturacion.compras.enviar', 'facturacion.compras.revisar', 'facturacion.compras.aprobar',
      'facturacion.ventas.crear', 'facturacion.ventas.editar', 'facturacion.ventas.eliminar',
      'facturacion.ventas.enviar', 'facturacion.maestros.crear', 'facturacion.maestros.editar',
      'facturacion.maestros.eliminar', 'facturacion.maestros.configurar', 'facturacion.tributario.crear',
      'facturacion.tributario.editar', 'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar'
    ]) ));
create policy facturacion_proveedores_rol_delete on public.facturacion_proveedores
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.compras.crear', 'facturacion.compras.editar',
      'facturacion.compras.enviar', 'facturacion.compras.revisar', 'facturacion.compras.aprobar',
      'facturacion.ventas.crear', 'facturacion.ventas.editar', 'facturacion.ventas.eliminar',
      'facturacion.ventas.enviar', 'facturacion.maestros.crear', 'facturacion.maestros.editar',
      'facturacion.maestros.eliminar', 'facturacion.maestros.configurar', 'facturacion.tributario.crear',
      'facturacion.tributario.editar', 'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar'
    ]) ));

-- facturacion_recepciones
create policy facturacion_recepciones_rol_select on public.facturacion_recepciones
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.ver', 'facturacion.compras.ver', 'facturacion.ventas.ver',
      'facturacion.maestros.ver', 'facturacion.tributario.ver', 'obras.estados_pago.ver',
      'obras.gestion.ver', 'facturacion.documentos.crear', 'facturacion.documentos.editar',
      'facturacion.documentos.eliminar', 'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.compras.crear', 'facturacion.compras.editar',
      'facturacion.compras.enviar', 'facturacion.compras.revisar', 'facturacion.compras.aprobar',
      'facturacion.ventas.crear', 'facturacion.ventas.editar', 'facturacion.ventas.eliminar',
      'facturacion.ventas.enviar', 'facturacion.maestros.crear', 'facturacion.maestros.editar',
      'facturacion.maestros.eliminar', 'facturacion.maestros.configurar', 'facturacion.tributario.crear',
      'facturacion.tributario.editar', 'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar'
    ]) ));
create policy facturacion_recepciones_rol_insert on public.facturacion_recepciones
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.compras.crear', 'facturacion.compras.editar',
      'facturacion.compras.enviar', 'facturacion.compras.revisar', 'facturacion.compras.aprobar',
      'facturacion.ventas.crear', 'facturacion.ventas.editar', 'facturacion.ventas.eliminar',
      'facturacion.ventas.enviar', 'facturacion.maestros.crear', 'facturacion.maestros.editar',
      'facturacion.maestros.eliminar', 'facturacion.maestros.configurar', 'facturacion.tributario.crear',
      'facturacion.tributario.editar', 'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar'
    ]) ));
create policy facturacion_recepciones_rol_update on public.facturacion_recepciones
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.compras.crear', 'facturacion.compras.editar',
      'facturacion.compras.enviar', 'facturacion.compras.revisar', 'facturacion.compras.aprobar',
      'facturacion.ventas.crear', 'facturacion.ventas.editar', 'facturacion.ventas.eliminar',
      'facturacion.ventas.enviar', 'facturacion.maestros.crear', 'facturacion.maestros.editar',
      'facturacion.maestros.eliminar', 'facturacion.maestros.configurar', 'facturacion.tributario.crear',
      'facturacion.tributario.editar', 'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.compras.crear', 'facturacion.compras.editar',
      'facturacion.compras.enviar', 'facturacion.compras.revisar', 'facturacion.compras.aprobar',
      'facturacion.ventas.crear', 'facturacion.ventas.editar', 'facturacion.ventas.eliminar',
      'facturacion.ventas.enviar', 'facturacion.maestros.crear', 'facturacion.maestros.editar',
      'facturacion.maestros.eliminar', 'facturacion.maestros.configurar', 'facturacion.tributario.crear',
      'facturacion.tributario.editar', 'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar'
    ]) ));
create policy facturacion_recepciones_rol_delete on public.facturacion_recepciones
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.compras.crear', 'facturacion.compras.editar',
      'facturacion.compras.enviar', 'facturacion.compras.revisar', 'facturacion.compras.aprobar',
      'facturacion.ventas.crear', 'facturacion.ventas.editar', 'facturacion.ventas.eliminar',
      'facturacion.ventas.enviar', 'facturacion.maestros.crear', 'facturacion.maestros.editar',
      'facturacion.maestros.eliminar', 'facturacion.maestros.configurar', 'facturacion.tributario.crear',
      'facturacion.tributario.editar', 'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar'
    ]) ));

-- facturacion_secciones
create policy facturacion_secciones_rol_select on public.facturacion_secciones
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.ver', 'facturacion.compras.ver', 'facturacion.ventas.ver',
      'facturacion.maestros.ver', 'facturacion.tributario.ver', 'obras.estados_pago.ver',
      'obras.gestion.ver', 'facturacion.documentos.crear', 'facturacion.documentos.editar',
      'facturacion.documentos.eliminar', 'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.compras.crear', 'facturacion.compras.editar',
      'facturacion.compras.enviar', 'facturacion.compras.revisar', 'facturacion.compras.aprobar',
      'facturacion.ventas.crear', 'facturacion.ventas.editar', 'facturacion.ventas.eliminar',
      'facturacion.ventas.enviar', 'facturacion.maestros.crear', 'facturacion.maestros.editar',
      'facturacion.maestros.eliminar', 'facturacion.maestros.configurar', 'facturacion.tributario.crear',
      'facturacion.tributario.editar', 'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar'
    ]) ));
create policy facturacion_secciones_rol_insert on public.facturacion_secciones
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.compras.crear', 'facturacion.compras.editar',
      'facturacion.compras.enviar', 'facturacion.compras.revisar', 'facturacion.compras.aprobar',
      'facturacion.ventas.crear', 'facturacion.ventas.editar', 'facturacion.ventas.eliminar',
      'facturacion.ventas.enviar', 'facturacion.maestros.crear', 'facturacion.maestros.editar',
      'facturacion.maestros.eliminar', 'facturacion.maestros.configurar', 'facturacion.tributario.crear',
      'facturacion.tributario.editar', 'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar'
    ]) ));
create policy facturacion_secciones_rol_update on public.facturacion_secciones
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.compras.crear', 'facturacion.compras.editar',
      'facturacion.compras.enviar', 'facturacion.compras.revisar', 'facturacion.compras.aprobar',
      'facturacion.ventas.crear', 'facturacion.ventas.editar', 'facturacion.ventas.eliminar',
      'facturacion.ventas.enviar', 'facturacion.maestros.crear', 'facturacion.maestros.editar',
      'facturacion.maestros.eliminar', 'facturacion.maestros.configurar', 'facturacion.tributario.crear',
      'facturacion.tributario.editar', 'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.compras.crear', 'facturacion.compras.editar',
      'facturacion.compras.enviar', 'facturacion.compras.revisar', 'facturacion.compras.aprobar',
      'facturacion.ventas.crear', 'facturacion.ventas.editar', 'facturacion.ventas.eliminar',
      'facturacion.ventas.enviar', 'facturacion.maestros.crear', 'facturacion.maestros.editar',
      'facturacion.maestros.eliminar', 'facturacion.maestros.configurar', 'facturacion.tributario.crear',
      'facturacion.tributario.editar', 'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar'
    ]) ));
create policy facturacion_secciones_rol_delete on public.facturacion_secciones
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'facturacion.documentos.crear', 'facturacion.documentos.editar', 'facturacion.documentos.eliminar',
      'facturacion.documentos.enviar', 'facturacion.documentos.revisar',
      'facturacion.documentos.configurar', 'facturacion.compras.crear', 'facturacion.compras.editar',
      'facturacion.compras.enviar', 'facturacion.compras.revisar', 'facturacion.compras.aprobar',
      'facturacion.ventas.crear', 'facturacion.ventas.editar', 'facturacion.ventas.eliminar',
      'facturacion.ventas.enviar', 'facturacion.maestros.crear', 'facturacion.maestros.editar',
      'facturacion.maestros.eliminar', 'facturacion.maestros.configurar', 'facturacion.tributario.crear',
      'facturacion.tributario.editar', 'facturacion.tributario.enviar', 'facturacion.tributario.revisar',
      'facturacion.tributario.configurar'
    ]) ));

-- gastos_rendicion_acciones
create policy gastos_rendicion_acciones_rol_select on public.gastos_rendicion_acciones
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'gastos.rendiciones.ver', 'gastos.rendiciones.crear', 'gastos.rendiciones.editar',
      'gastos.rendiciones.eliminar', 'gastos.rendiciones.enviar', 'gastos.rendiciones.revisar',
      'gastos.rendiciones.aprobar', 'gastos.rendiciones.configurar'
    ]) ));
create policy gastos_rendicion_acciones_rol_insert on public.gastos_rendicion_acciones
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'gastos.rendiciones.crear', 'gastos.rendiciones.editar', 'gastos.rendiciones.eliminar',
      'gastos.rendiciones.enviar', 'gastos.rendiciones.revisar', 'gastos.rendiciones.aprobar',
      'gastos.rendiciones.configurar'
    ]) ));
create policy gastos_rendicion_acciones_rol_update on public.gastos_rendicion_acciones
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'gastos.rendiciones.crear', 'gastos.rendiciones.editar', 'gastos.rendiciones.eliminar',
      'gastos.rendiciones.enviar', 'gastos.rendiciones.revisar', 'gastos.rendiciones.aprobar',
      'gastos.rendiciones.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'gastos.rendiciones.crear', 'gastos.rendiciones.editar', 'gastos.rendiciones.eliminar',
      'gastos.rendiciones.enviar', 'gastos.rendiciones.revisar', 'gastos.rendiciones.aprobar',
      'gastos.rendiciones.configurar'
    ]) ));
create policy gastos_rendicion_acciones_rol_delete on public.gastos_rendicion_acciones
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'gastos.rendiciones.crear', 'gastos.rendiciones.editar', 'gastos.rendiciones.eliminar',
      'gastos.rendiciones.enviar', 'gastos.rendiciones.revisar', 'gastos.rendiciones.aprobar',
      'gastos.rendiciones.configurar'
    ]) ));

-- gastos_rendicion_items
create policy gastos_rendicion_items_rol_select on public.gastos_rendicion_items
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'gastos.rendiciones.ver', 'gastos.rendiciones.crear', 'gastos.rendiciones.editar',
      'gastos.rendiciones.eliminar', 'gastos.rendiciones.enviar', 'gastos.rendiciones.revisar',
      'gastos.rendiciones.aprobar', 'gastos.rendiciones.configurar'
    ]) ));
create policy gastos_rendicion_items_rol_insert on public.gastos_rendicion_items
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'gastos.rendiciones.crear', 'gastos.rendiciones.editar', 'gastos.rendiciones.eliminar',
      'gastos.rendiciones.enviar', 'gastos.rendiciones.revisar', 'gastos.rendiciones.aprobar',
      'gastos.rendiciones.configurar'
    ]) ));
create policy gastos_rendicion_items_rol_update on public.gastos_rendicion_items
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'gastos.rendiciones.crear', 'gastos.rendiciones.editar', 'gastos.rendiciones.eliminar',
      'gastos.rendiciones.enviar', 'gastos.rendiciones.revisar', 'gastos.rendiciones.aprobar',
      'gastos.rendiciones.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'gastos.rendiciones.crear', 'gastos.rendiciones.editar', 'gastos.rendiciones.eliminar',
      'gastos.rendiciones.enviar', 'gastos.rendiciones.revisar', 'gastos.rendiciones.aprobar',
      'gastos.rendiciones.configurar'
    ]) ));
create policy gastos_rendicion_items_rol_delete on public.gastos_rendicion_items
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'gastos.rendiciones.crear', 'gastos.rendiciones.editar', 'gastos.rendiciones.eliminar',
      'gastos.rendiciones.enviar', 'gastos.rendiciones.revisar', 'gastos.rendiciones.aprobar',
      'gastos.rendiciones.configurar'
    ]) ));

-- gastos_rendiciones
create policy gastos_rendiciones_rol_select on public.gastos_rendiciones
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'gastos.rendiciones.ver', 'gastos.rendiciones.crear', 'gastos.rendiciones.editar',
      'gastos.rendiciones.eliminar', 'gastos.rendiciones.enviar', 'gastos.rendiciones.revisar',
      'gastos.rendiciones.aprobar', 'gastos.rendiciones.configurar'
    ]) ));
create policy gastos_rendiciones_rol_insert on public.gastos_rendiciones
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'gastos.rendiciones.crear', 'gastos.rendiciones.editar', 'gastos.rendiciones.eliminar',
      'gastos.rendiciones.enviar', 'gastos.rendiciones.revisar', 'gastos.rendiciones.aprobar',
      'gastos.rendiciones.configurar'
    ]) ));
create policy gastos_rendiciones_rol_update on public.gastos_rendiciones
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'gastos.rendiciones.crear', 'gastos.rendiciones.editar', 'gastos.rendiciones.eliminar',
      'gastos.rendiciones.enviar', 'gastos.rendiciones.revisar', 'gastos.rendiciones.aprobar',
      'gastos.rendiciones.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'gastos.rendiciones.crear', 'gastos.rendiciones.editar', 'gastos.rendiciones.eliminar',
      'gastos.rendiciones.enviar', 'gastos.rendiciones.revisar', 'gastos.rendiciones.aprobar',
      'gastos.rendiciones.configurar'
    ]) ));
create policy gastos_rendiciones_rol_delete on public.gastos_rendiciones
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'gastos.rendiciones.crear', 'gastos.rendiciones.editar', 'gastos.rendiciones.eliminar',
      'gastos.rendiciones.enviar', 'gastos.rendiciones.revisar', 'gastos.rendiciones.aprobar',
      'gastos.rendiciones.configurar'
    ]) ));

-- inventario_maquinaria
create policy inventario_maquinaria_rol_insert on public.inventario_maquinaria
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'maquinaria.inventario.crear', 'maquinaria.inventario.editar', 'maquinaria.inventario.eliminar',
      'maquinaria.inventario.revisar', 'maquinaria.inventario.configurar', 'maquinaria.uso.crear',
      'maquinaria.uso.editar', 'maquinaria.uso.eliminar', 'maquinaria.asignaciones.editar',
      'maquinaria.asignaciones.revisar', 'maquinaria.mantenimiento.crear',
      'maquinaria.mantenimiento.editar', 'maquinaria.mantenimiento.eliminar',
      'maquinaria.mantenimiento.revisar', 'maquinaria.mantenimiento.configurar', 'maquinaria.fallas.crear',
      'maquinaria.fallas.editar', 'maquinaria.fallas.eliminar', 'maquinaria.fallas.revisar',
      'maquinaria.reservas.crear', 'maquinaria.reservas.editar', 'maquinaria.reservas.eliminar',
      'maquinaria.reservas.revisar', 'maquinaria.arriendos.crear', 'maquinaria.arriendos.editar',
      'obras.maquinaria.crear', 'obras.maquinaria.editar', 'obras.maquinaria.eliminar',
      'obras.maquinaria.enviar', 'obras.maquinaria.configurar'
    ]) ));
create policy inventario_maquinaria_rol_update on public.inventario_maquinaria
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'maquinaria.inventario.crear', 'maquinaria.inventario.editar', 'maquinaria.inventario.eliminar',
      'maquinaria.inventario.revisar', 'maquinaria.inventario.configurar', 'maquinaria.uso.crear',
      'maquinaria.uso.editar', 'maquinaria.uso.eliminar', 'maquinaria.asignaciones.editar',
      'maquinaria.asignaciones.revisar', 'maquinaria.mantenimiento.crear',
      'maquinaria.mantenimiento.editar', 'maquinaria.mantenimiento.eliminar',
      'maquinaria.mantenimiento.revisar', 'maquinaria.mantenimiento.configurar', 'maquinaria.fallas.crear',
      'maquinaria.fallas.editar', 'maquinaria.fallas.eliminar', 'maquinaria.fallas.revisar',
      'maquinaria.reservas.crear', 'maquinaria.reservas.editar', 'maquinaria.reservas.eliminar',
      'maquinaria.reservas.revisar', 'maquinaria.arriendos.crear', 'maquinaria.arriendos.editar',
      'obras.maquinaria.crear', 'obras.maquinaria.editar', 'obras.maquinaria.eliminar',
      'obras.maquinaria.enviar', 'obras.maquinaria.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'maquinaria.inventario.crear', 'maquinaria.inventario.editar', 'maquinaria.inventario.eliminar',
      'maquinaria.inventario.revisar', 'maquinaria.inventario.configurar', 'maquinaria.uso.crear',
      'maquinaria.uso.editar', 'maquinaria.uso.eliminar', 'maquinaria.asignaciones.editar',
      'maquinaria.asignaciones.revisar', 'maquinaria.mantenimiento.crear',
      'maquinaria.mantenimiento.editar', 'maquinaria.mantenimiento.eliminar',
      'maquinaria.mantenimiento.revisar', 'maquinaria.mantenimiento.configurar', 'maquinaria.fallas.crear',
      'maquinaria.fallas.editar', 'maquinaria.fallas.eliminar', 'maquinaria.fallas.revisar',
      'maquinaria.reservas.crear', 'maquinaria.reservas.editar', 'maquinaria.reservas.eliminar',
      'maquinaria.reservas.revisar', 'maquinaria.arriendos.crear', 'maquinaria.arriendos.editar',
      'obras.maquinaria.crear', 'obras.maquinaria.editar', 'obras.maquinaria.eliminar',
      'obras.maquinaria.enviar', 'obras.maquinaria.configurar'
    ]) ));
create policy inventario_maquinaria_rol_delete on public.inventario_maquinaria
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'maquinaria.inventario.crear', 'maquinaria.inventario.editar', 'maquinaria.inventario.eliminar',
      'maquinaria.inventario.revisar', 'maquinaria.inventario.configurar', 'maquinaria.uso.crear',
      'maquinaria.uso.editar', 'maquinaria.uso.eliminar', 'maquinaria.asignaciones.editar',
      'maquinaria.asignaciones.revisar', 'maquinaria.mantenimiento.crear',
      'maquinaria.mantenimiento.editar', 'maquinaria.mantenimiento.eliminar',
      'maquinaria.mantenimiento.revisar', 'maquinaria.mantenimiento.configurar', 'maquinaria.fallas.crear',
      'maquinaria.fallas.editar', 'maquinaria.fallas.eliminar', 'maquinaria.fallas.revisar',
      'maquinaria.reservas.crear', 'maquinaria.reservas.editar', 'maquinaria.reservas.eliminar',
      'maquinaria.reservas.revisar', 'maquinaria.arriendos.crear', 'maquinaria.arriendos.editar',
      'obras.maquinaria.crear', 'obras.maquinaria.editar', 'obras.maquinaria.eliminar',
      'obras.maquinaria.enviar', 'obras.maquinaria.configurar'
    ]) ));

-- inventario_materiales
create policy inventario_materiales_rol_insert on public.inventario_materiales
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.materiales.editar', 'obras.gestion.crear', 'obras.gestion.editar', 'obras.gestion.eliminar',
      'obras.gestion.enviar', 'obras.gestion.configurar', 'obras.avances.crear', 'obras.avances.editar',
      'obras.avances.eliminar', 'obras.avances.enviar', 'obras.avances.revisar', 'bodega.inventario.crear',
      'bodega.inventario.editar', 'bodega.inventario.eliminar', 'bodega.inventario.revisar',
      'bodega.inventario.configurar'
    ]) ));
create policy inventario_materiales_rol_update on public.inventario_materiales
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.materiales.editar', 'obras.gestion.crear', 'obras.gestion.editar', 'obras.gestion.eliminar',
      'obras.gestion.enviar', 'obras.gestion.configurar', 'obras.avances.crear', 'obras.avances.editar',
      'obras.avances.eliminar', 'obras.avances.enviar', 'obras.avances.revisar', 'bodega.inventario.crear',
      'bodega.inventario.editar', 'bodega.inventario.eliminar', 'bodega.inventario.revisar',
      'bodega.inventario.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.materiales.editar', 'obras.gestion.crear', 'obras.gestion.editar', 'obras.gestion.eliminar',
      'obras.gestion.enviar', 'obras.gestion.configurar', 'obras.avances.crear', 'obras.avances.editar',
      'obras.avances.eliminar', 'obras.avances.enviar', 'obras.avances.revisar', 'bodega.inventario.crear',
      'bodega.inventario.editar', 'bodega.inventario.eliminar', 'bodega.inventario.revisar',
      'bodega.inventario.configurar'
    ]) ));
create policy inventario_materiales_rol_delete on public.inventario_materiales
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.materiales.editar', 'obras.gestion.crear', 'obras.gestion.editar', 'obras.gestion.eliminar',
      'obras.gestion.enviar', 'obras.gestion.configurar', 'obras.avances.crear', 'obras.avances.editar',
      'obras.avances.eliminar', 'obras.avances.enviar', 'obras.avances.revisar', 'bodega.inventario.crear',
      'bodega.inventario.editar', 'bodega.inventario.eliminar', 'bodega.inventario.revisar',
      'bodega.inventario.configurar'
    ]) ));

-- last_planner_compromisos
create policy last_planner_compromisos_rol_insert on public.last_planner_compromisos
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.gestion.crear', 'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar',
      'obras.gestion.configurar', 'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar',
      'obras.avances.enviar', 'obras.avances.revisar'
    ]) ));
create policy last_planner_compromisos_rol_update on public.last_planner_compromisos
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.gestion.crear', 'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar',
      'obras.gestion.configurar', 'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar',
      'obras.avances.enviar', 'obras.avances.revisar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.gestion.crear', 'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar',
      'obras.gestion.configurar', 'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar',
      'obras.avances.enviar', 'obras.avances.revisar'
    ]) ));
create policy last_planner_compromisos_rol_delete on public.last_planner_compromisos
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.gestion.crear', 'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar',
      'obras.gestion.configurar', 'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar',
      'obras.avances.enviar', 'obras.avances.revisar'
    ]) ));

-- last_planner_recursos
create policy last_planner_recursos_rol_insert on public.last_planner_recursos
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.gestion.crear', 'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar',
      'obras.gestion.configurar', 'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar',
      'obras.avances.enviar', 'obras.avances.revisar'
    ]) ));
create policy last_planner_recursos_rol_update on public.last_planner_recursos
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.gestion.crear', 'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar',
      'obras.gestion.configurar', 'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar',
      'obras.avances.enviar', 'obras.avances.revisar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.gestion.crear', 'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar',
      'obras.gestion.configurar', 'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar',
      'obras.avances.enviar', 'obras.avances.revisar'
    ]) ));
create policy last_planner_recursos_rol_delete on public.last_planner_recursos
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.gestion.crear', 'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar',
      'obras.gestion.configurar', 'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar',
      'obras.avances.enviar', 'obras.avances.revisar'
    ]) ));

-- libro_obra_digital
create policy libro_obra_digital_rol_insert on public.libro_obra_digital
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.libro_obra.crear', 'obras.libro_obra.editar', 'obras.libro_obra.eliminar',
      'obras.libro_obra.enviar', 'obras.libro_obra.revisar', 'obras.libro_obra.aprobar',
      'obras.libro_obra.configurar'
    ]) ));
create policy libro_obra_digital_rol_update on public.libro_obra_digital
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.libro_obra.crear', 'obras.libro_obra.editar', 'obras.libro_obra.eliminar',
      'obras.libro_obra.enviar', 'obras.libro_obra.revisar', 'obras.libro_obra.aprobar',
      'obras.libro_obra.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.libro_obra.crear', 'obras.libro_obra.editar', 'obras.libro_obra.eliminar',
      'obras.libro_obra.enviar', 'obras.libro_obra.revisar', 'obras.libro_obra.aprobar',
      'obras.libro_obra.configurar'
    ]) ));
create policy libro_obra_digital_rol_delete on public.libro_obra_digital
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.libro_obra.crear', 'obras.libro_obra.editar', 'obras.libro_obra.eliminar',
      'obras.libro_obra.enviar', 'obras.libro_obra.revisar', 'obras.libro_obra.aprobar',
      'obras.libro_obra.configurar'
    ]) ));

-- maestro_personal
create policy maestro_personal_rol_insert on public.maestro_personal
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.personal.crear', 'obras.personal.editar', 'obras.personal.eliminar', 'obras.personal.enviar',
      'obras.personal.configurar', 'rrhh.personal.crear', 'rrhh.personal.editar', 'rrhh.personal.eliminar',
      'rrhh.personal.importar', 'rrhh.personal.configurar', 'rrhh.imputaciones.editar',
      'rrhh.imputaciones.aprobar'
    ]) ));
create policy maestro_personal_rol_update on public.maestro_personal
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.personal.crear', 'obras.personal.editar', 'obras.personal.eliminar', 'obras.personal.enviar',
      'obras.personal.configurar', 'rrhh.personal.crear', 'rrhh.personal.editar', 'rrhh.personal.eliminar',
      'rrhh.personal.importar', 'rrhh.personal.configurar', 'rrhh.imputaciones.editar',
      'rrhh.imputaciones.aprobar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.personal.crear', 'obras.personal.editar', 'obras.personal.eliminar', 'obras.personal.enviar',
      'obras.personal.configurar', 'rrhh.personal.crear', 'rrhh.personal.editar', 'rrhh.personal.eliminar',
      'rrhh.personal.importar', 'rrhh.personal.configurar', 'rrhh.imputaciones.editar',
      'rrhh.imputaciones.aprobar'
    ]) ));
create policy maestro_personal_rol_delete on public.maestro_personal
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.personal.crear', 'obras.personal.editar', 'obras.personal.eliminar', 'obras.personal.enviar',
      'obras.personal.configurar', 'rrhh.personal.crear', 'rrhh.personal.editar', 'rrhh.personal.eliminar',
      'rrhh.personal.importar', 'rrhh.personal.configurar', 'rrhh.imputaciones.editar',
      'rrhh.imputaciones.aprobar'
    ]) ));

-- maquinaria_arriendos
create policy maquinaria_arriendos_rol_select on public.maquinaria_arriendos
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'maquinaria.arriendos.ver', 'maquinaria.enex.ver', 'maquinaria.inventario.ver', 'maquinaria.uso.ver',
      'maquinaria.fallas.ver', 'maquinaria.mantenimiento.ver', 'maquinaria.reservas.ver',
      'maquinaria.asignaciones.ver', 'maquinaria.estadisticas.ver', 'obras.maquinaria.ver',
      'obras.gestion.ver', 'maquinaria.arriendos.crear', 'maquinaria.arriendos.editar'
    ]) ));
create policy maquinaria_arriendos_rol_insert on public.maquinaria_arriendos
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'maquinaria.arriendos.crear', 'maquinaria.arriendos.editar'
    ]) ));
create policy maquinaria_arriendos_rol_update on public.maquinaria_arriendos
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'maquinaria.arriendos.crear', 'maquinaria.arriendos.editar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'maquinaria.arriendos.crear', 'maquinaria.arriendos.editar'
    ]) ));
create policy maquinaria_arriendos_rol_delete on public.maquinaria_arriendos
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'maquinaria.arriendos.crear', 'maquinaria.arriendos.editar'
    ]) ));

-- maquinaria_fallas
create policy maquinaria_fallas_rol_insert on public.maquinaria_fallas
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'maquinaria.fallas.crear', 'maquinaria.fallas.editar', 'maquinaria.fallas.eliminar',
      'maquinaria.fallas.revisar', 'maquinaria.uso.crear', 'maquinaria.uso.editar',
      'maquinaria.uso.eliminar', 'maquinaria.mantenimiento.crear', 'maquinaria.mantenimiento.editar',
      'maquinaria.mantenimiento.eliminar', 'maquinaria.mantenimiento.revisar',
      'maquinaria.mantenimiento.configurar', 'maquinaria.inventario.crear', 'maquinaria.inventario.editar',
      'maquinaria.inventario.eliminar', 'maquinaria.inventario.revisar',
      'maquinaria.inventario.configurar', 'obras.maquinaria.crear', 'obras.maquinaria.editar',
      'obras.maquinaria.eliminar', 'obras.maquinaria.enviar', 'obras.maquinaria.configurar'
    ]) ));
create policy maquinaria_fallas_rol_update on public.maquinaria_fallas
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'maquinaria.fallas.crear', 'maquinaria.fallas.editar', 'maquinaria.fallas.eliminar',
      'maquinaria.fallas.revisar', 'maquinaria.uso.crear', 'maquinaria.uso.editar',
      'maquinaria.uso.eliminar', 'maquinaria.mantenimiento.crear', 'maquinaria.mantenimiento.editar',
      'maquinaria.mantenimiento.eliminar', 'maquinaria.mantenimiento.revisar',
      'maquinaria.mantenimiento.configurar', 'maquinaria.inventario.crear', 'maquinaria.inventario.editar',
      'maquinaria.inventario.eliminar', 'maquinaria.inventario.revisar',
      'maquinaria.inventario.configurar', 'obras.maquinaria.crear', 'obras.maquinaria.editar',
      'obras.maquinaria.eliminar', 'obras.maquinaria.enviar', 'obras.maquinaria.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'maquinaria.fallas.crear', 'maquinaria.fallas.editar', 'maquinaria.fallas.eliminar',
      'maquinaria.fallas.revisar', 'maquinaria.uso.crear', 'maquinaria.uso.editar',
      'maquinaria.uso.eliminar', 'maquinaria.mantenimiento.crear', 'maquinaria.mantenimiento.editar',
      'maquinaria.mantenimiento.eliminar', 'maquinaria.mantenimiento.revisar',
      'maquinaria.mantenimiento.configurar', 'maquinaria.inventario.crear', 'maquinaria.inventario.editar',
      'maquinaria.inventario.eliminar', 'maquinaria.inventario.revisar',
      'maquinaria.inventario.configurar', 'obras.maquinaria.crear', 'obras.maquinaria.editar',
      'obras.maquinaria.eliminar', 'obras.maquinaria.enviar', 'obras.maquinaria.configurar'
    ]) ));
create policy maquinaria_fallas_rol_delete on public.maquinaria_fallas
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'maquinaria.fallas.crear', 'maquinaria.fallas.editar', 'maquinaria.fallas.eliminar',
      'maquinaria.fallas.revisar', 'maquinaria.uso.crear', 'maquinaria.uso.editar',
      'maquinaria.uso.eliminar', 'maquinaria.mantenimiento.crear', 'maquinaria.mantenimiento.editar',
      'maquinaria.mantenimiento.eliminar', 'maquinaria.mantenimiento.revisar',
      'maquinaria.mantenimiento.configurar', 'maquinaria.inventario.crear', 'maquinaria.inventario.editar',
      'maquinaria.inventario.eliminar', 'maquinaria.inventario.revisar',
      'maquinaria.inventario.configurar', 'obras.maquinaria.crear', 'obras.maquinaria.editar',
      'obras.maquinaria.eliminar', 'obras.maquinaria.enviar', 'obras.maquinaria.configurar'
    ]) ));

-- maquinaria_mantenciones
create policy maquinaria_mantenciones_rol_insert on public.maquinaria_mantenciones
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'maquinaria.mantenimiento.crear', 'maquinaria.mantenimiento.editar',
      'maquinaria.mantenimiento.eliminar', 'maquinaria.mantenimiento.revisar',
      'maquinaria.mantenimiento.configurar', 'maquinaria.fallas.crear', 'maquinaria.fallas.editar',
      'maquinaria.fallas.eliminar', 'maquinaria.fallas.revisar', 'maquinaria.inventario.crear',
      'maquinaria.inventario.editar', 'maquinaria.inventario.eliminar', 'maquinaria.inventario.revisar',
      'maquinaria.inventario.configurar', 'obras.maquinaria.crear', 'obras.maquinaria.editar',
      'obras.maquinaria.eliminar', 'obras.maquinaria.enviar', 'obras.maquinaria.configurar'
    ]) ));
create policy maquinaria_mantenciones_rol_update on public.maquinaria_mantenciones
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'maquinaria.mantenimiento.crear', 'maquinaria.mantenimiento.editar',
      'maquinaria.mantenimiento.eliminar', 'maquinaria.mantenimiento.revisar',
      'maquinaria.mantenimiento.configurar', 'maquinaria.fallas.crear', 'maquinaria.fallas.editar',
      'maquinaria.fallas.eliminar', 'maquinaria.fallas.revisar', 'maquinaria.inventario.crear',
      'maquinaria.inventario.editar', 'maquinaria.inventario.eliminar', 'maquinaria.inventario.revisar',
      'maquinaria.inventario.configurar', 'obras.maquinaria.crear', 'obras.maquinaria.editar',
      'obras.maquinaria.eliminar', 'obras.maquinaria.enviar', 'obras.maquinaria.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'maquinaria.mantenimiento.crear', 'maquinaria.mantenimiento.editar',
      'maquinaria.mantenimiento.eliminar', 'maquinaria.mantenimiento.revisar',
      'maquinaria.mantenimiento.configurar', 'maquinaria.fallas.crear', 'maquinaria.fallas.editar',
      'maquinaria.fallas.eliminar', 'maquinaria.fallas.revisar', 'maquinaria.inventario.crear',
      'maquinaria.inventario.editar', 'maquinaria.inventario.eliminar', 'maquinaria.inventario.revisar',
      'maquinaria.inventario.configurar', 'obras.maquinaria.crear', 'obras.maquinaria.editar',
      'obras.maquinaria.eliminar', 'obras.maquinaria.enviar', 'obras.maquinaria.configurar'
    ]) ));
create policy maquinaria_mantenciones_rol_delete on public.maquinaria_mantenciones
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'maquinaria.mantenimiento.crear', 'maquinaria.mantenimiento.editar',
      'maquinaria.mantenimiento.eliminar', 'maquinaria.mantenimiento.revisar',
      'maquinaria.mantenimiento.configurar', 'maquinaria.fallas.crear', 'maquinaria.fallas.editar',
      'maquinaria.fallas.eliminar', 'maquinaria.fallas.revisar', 'maquinaria.inventario.crear',
      'maquinaria.inventario.editar', 'maquinaria.inventario.eliminar', 'maquinaria.inventario.revisar',
      'maquinaria.inventario.configurar', 'obras.maquinaria.crear', 'obras.maquinaria.editar',
      'obras.maquinaria.eliminar', 'obras.maquinaria.enviar', 'obras.maquinaria.configurar'
    ]) ));

-- maquinaria_reservas
create policy maquinaria_reservas_rol_insert on public.maquinaria_reservas
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'maquinaria.reservas.crear', 'maquinaria.reservas.editar', 'maquinaria.reservas.eliminar',
      'maquinaria.reservas.revisar', 'maquinaria.asignaciones.editar', 'maquinaria.asignaciones.revisar',
      'maquinaria.inventario.crear', 'maquinaria.inventario.editar', 'maquinaria.inventario.eliminar',
      'maquinaria.inventario.revisar', 'maquinaria.inventario.configurar', 'obras.maquinaria.crear',
      'obras.maquinaria.editar', 'obras.maquinaria.eliminar', 'obras.maquinaria.enviar',
      'obras.maquinaria.configurar'
    ]) ));
create policy maquinaria_reservas_rol_update on public.maquinaria_reservas
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'maquinaria.reservas.crear', 'maquinaria.reservas.editar', 'maquinaria.reservas.eliminar',
      'maquinaria.reservas.revisar', 'maquinaria.asignaciones.editar', 'maquinaria.asignaciones.revisar',
      'maquinaria.inventario.crear', 'maquinaria.inventario.editar', 'maquinaria.inventario.eliminar',
      'maquinaria.inventario.revisar', 'maquinaria.inventario.configurar', 'obras.maquinaria.crear',
      'obras.maquinaria.editar', 'obras.maquinaria.eliminar', 'obras.maquinaria.enviar',
      'obras.maquinaria.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'maquinaria.reservas.crear', 'maquinaria.reservas.editar', 'maquinaria.reservas.eliminar',
      'maquinaria.reservas.revisar', 'maquinaria.asignaciones.editar', 'maquinaria.asignaciones.revisar',
      'maquinaria.inventario.crear', 'maquinaria.inventario.editar', 'maquinaria.inventario.eliminar',
      'maquinaria.inventario.revisar', 'maquinaria.inventario.configurar', 'obras.maquinaria.crear',
      'obras.maquinaria.editar', 'obras.maquinaria.eliminar', 'obras.maquinaria.enviar',
      'obras.maquinaria.configurar'
    ]) ));
create policy maquinaria_reservas_rol_delete on public.maquinaria_reservas
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'maquinaria.reservas.crear', 'maquinaria.reservas.editar', 'maquinaria.reservas.eliminar',
      'maquinaria.reservas.revisar', 'maquinaria.asignaciones.editar', 'maquinaria.asignaciones.revisar',
      'maquinaria.inventario.crear', 'maquinaria.inventario.editar', 'maquinaria.inventario.eliminar',
      'maquinaria.inventario.revisar', 'maquinaria.inventario.configurar', 'obras.maquinaria.crear',
      'obras.maquinaria.editar', 'obras.maquinaria.eliminar', 'obras.maquinaria.enviar',
      'obras.maquinaria.configurar'
    ]) ));

-- maquinaria_uso_diario
create policy maquinaria_uso_diario_rol_insert on public.maquinaria_uso_diario
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'maquinaria.uso.crear', 'maquinaria.uso.editar', 'maquinaria.uso.eliminar',
      'maquinaria.inventario.crear', 'maquinaria.inventario.editar', 'maquinaria.inventario.eliminar',
      'maquinaria.inventario.revisar', 'maquinaria.inventario.configurar', 'obras.maquinaria.crear',
      'obras.maquinaria.editar', 'obras.maquinaria.eliminar', 'obras.maquinaria.enviar',
      'obras.maquinaria.configurar'
    ]) ));
create policy maquinaria_uso_diario_rol_update on public.maquinaria_uso_diario
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'maquinaria.uso.crear', 'maquinaria.uso.editar', 'maquinaria.uso.eliminar',
      'maquinaria.inventario.crear', 'maquinaria.inventario.editar', 'maquinaria.inventario.eliminar',
      'maquinaria.inventario.revisar', 'maquinaria.inventario.configurar', 'obras.maquinaria.crear',
      'obras.maquinaria.editar', 'obras.maquinaria.eliminar', 'obras.maquinaria.enviar',
      'obras.maquinaria.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'maquinaria.uso.crear', 'maquinaria.uso.editar', 'maquinaria.uso.eliminar',
      'maquinaria.inventario.crear', 'maquinaria.inventario.editar', 'maquinaria.inventario.eliminar',
      'maquinaria.inventario.revisar', 'maquinaria.inventario.configurar', 'obras.maquinaria.crear',
      'obras.maquinaria.editar', 'obras.maquinaria.eliminar', 'obras.maquinaria.enviar',
      'obras.maquinaria.configurar'
    ]) ));
create policy maquinaria_uso_diario_rol_delete on public.maquinaria_uso_diario
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'maquinaria.uso.crear', 'maquinaria.uso.editar', 'maquinaria.uso.eliminar',
      'maquinaria.inventario.crear', 'maquinaria.inventario.editar', 'maquinaria.inventario.eliminar',
      'maquinaria.inventario.revisar', 'maquinaria.inventario.configurar', 'obras.maquinaria.crear',
      'obras.maquinaria.editar', 'obras.maquinaria.eliminar', 'obras.maquinaria.enviar',
      'obras.maquinaria.configurar'
    ]) ));

-- obra_costos_proyectados
create policy obra_costos_proyectados_rol_select on public.obra_costos_proyectados
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.gestion.ver', 'obras.estados_pago.ver', 'obras.gestion.crear', 'obras.gestion.editar',
      'obras.gestion.eliminar', 'obras.gestion.enviar', 'obras.gestion.configurar'
    ]) ));
create policy obra_costos_proyectados_rol_insert on public.obra_costos_proyectados
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.gestion.crear', 'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar',
      'obras.gestion.configurar'
    ]) ));
create policy obra_costos_proyectados_rol_update on public.obra_costos_proyectados
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.gestion.crear', 'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar',
      'obras.gestion.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.gestion.crear', 'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar',
      'obras.gestion.configurar'
    ]) ));
create policy obra_costos_proyectados_rol_delete on public.obra_costos_proyectados
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.gestion.crear', 'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar',
      'obras.gestion.configurar'
    ]) ));

-- obra_cuadrillas
create policy obra_cuadrillas_rol_insert on public.obra_cuadrillas
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.personal.crear', 'obras.personal.editar', 'obras.personal.eliminar', 'obras.personal.enviar',
      'obras.personal.configurar', 'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar',
      'obras.avances.enviar', 'obras.avances.revisar'
    ]) ));
create policy obra_cuadrillas_rol_update on public.obra_cuadrillas
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.personal.crear', 'obras.personal.editar', 'obras.personal.eliminar', 'obras.personal.enviar',
      'obras.personal.configurar', 'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar',
      'obras.avances.enviar', 'obras.avances.revisar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.personal.crear', 'obras.personal.editar', 'obras.personal.eliminar', 'obras.personal.enviar',
      'obras.personal.configurar', 'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar',
      'obras.avances.enviar', 'obras.avances.revisar'
    ]) ));
create policy obra_cuadrillas_rol_delete on public.obra_cuadrillas
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.personal.crear', 'obras.personal.editar', 'obras.personal.eliminar', 'obras.personal.enviar',
      'obras.personal.configurar', 'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar',
      'obras.avances.enviar', 'obras.avances.revisar'
    ]) ));

-- obra_dias_sin_trabajo
create policy obra_dias_sin_trabajo_rol_insert on public.obra_dias_sin_trabajo
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.gestion.crear', 'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar',
      'obras.gestion.configurar', 'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar',
      'obras.avances.enviar', 'obras.avances.revisar'
    ]) ));
create policy obra_dias_sin_trabajo_rol_update on public.obra_dias_sin_trabajo
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.gestion.crear', 'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar',
      'obras.gestion.configurar', 'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar',
      'obras.avances.enviar', 'obras.avances.revisar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.gestion.crear', 'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar',
      'obras.gestion.configurar', 'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar',
      'obras.avances.enviar', 'obras.avances.revisar'
    ]) ));
create policy obra_dias_sin_trabajo_rol_delete on public.obra_dias_sin_trabajo
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.gestion.crear', 'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar',
      'obras.gestion.configurar', 'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar',
      'obras.avances.enviar', 'obras.avances.revisar'
    ]) ));

-- obra_liquidaciones
create policy obra_liquidaciones_rol_select on public.obra_liquidaciones
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.gestion.ver', 'obras.estados_pago.ver', 'obras.personal.ver', 'obras.subcontratos.ver',
      'obras.gestion.crear', 'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar',
      'obras.gestion.configurar', 'obras.estados_pago.crear', 'obras.estados_pago.editar',
      'obras.estados_pago.eliminar', 'obras.estados_pago.enviar', 'obras.estados_pago.revisar',
      'obras.estados_pago.aprobar', 'obras.estados_pago.configurar', 'obras.personal.crear',
      'obras.personal.editar', 'obras.personal.eliminar', 'obras.personal.enviar',
      'obras.personal.configurar', 'obras.subcontratos.crear', 'obras.subcontratos.editar',
      'obras.subcontratos.eliminar', 'obras.subcontratos.enviar', 'obras.subcontratos.revisar',
      'obras.subcontratos.aprobar', 'obras.subcontratos.configurar'
    ]) ));
create policy obra_liquidaciones_rol_insert on public.obra_liquidaciones
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.gestion.crear', 'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar',
      'obras.gestion.configurar', 'obras.estados_pago.crear', 'obras.estados_pago.editar',
      'obras.estados_pago.eliminar', 'obras.estados_pago.enviar', 'obras.estados_pago.revisar',
      'obras.estados_pago.aprobar', 'obras.estados_pago.configurar', 'obras.personal.crear',
      'obras.personal.editar', 'obras.personal.eliminar', 'obras.personal.enviar',
      'obras.personal.configurar', 'obras.subcontratos.crear', 'obras.subcontratos.editar',
      'obras.subcontratos.eliminar', 'obras.subcontratos.enviar', 'obras.subcontratos.revisar',
      'obras.subcontratos.aprobar', 'obras.subcontratos.configurar'
    ]) ));
create policy obra_liquidaciones_rol_update on public.obra_liquidaciones
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.gestion.crear', 'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar',
      'obras.gestion.configurar', 'obras.estados_pago.crear', 'obras.estados_pago.editar',
      'obras.estados_pago.eliminar', 'obras.estados_pago.enviar', 'obras.estados_pago.revisar',
      'obras.estados_pago.aprobar', 'obras.estados_pago.configurar', 'obras.personal.crear',
      'obras.personal.editar', 'obras.personal.eliminar', 'obras.personal.enviar',
      'obras.personal.configurar', 'obras.subcontratos.crear', 'obras.subcontratos.editar',
      'obras.subcontratos.eliminar', 'obras.subcontratos.enviar', 'obras.subcontratos.revisar',
      'obras.subcontratos.aprobar', 'obras.subcontratos.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.gestion.crear', 'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar',
      'obras.gestion.configurar', 'obras.estados_pago.crear', 'obras.estados_pago.editar',
      'obras.estados_pago.eliminar', 'obras.estados_pago.enviar', 'obras.estados_pago.revisar',
      'obras.estados_pago.aprobar', 'obras.estados_pago.configurar', 'obras.personal.crear',
      'obras.personal.editar', 'obras.personal.eliminar', 'obras.personal.enviar',
      'obras.personal.configurar', 'obras.subcontratos.crear', 'obras.subcontratos.editar',
      'obras.subcontratos.eliminar', 'obras.subcontratos.enviar', 'obras.subcontratos.revisar',
      'obras.subcontratos.aprobar', 'obras.subcontratos.configurar'
    ]) ));
create policy obra_liquidaciones_rol_delete on public.obra_liquidaciones
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.gestion.crear', 'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar',
      'obras.gestion.configurar', 'obras.estados_pago.crear', 'obras.estados_pago.editar',
      'obras.estados_pago.eliminar', 'obras.estados_pago.enviar', 'obras.estados_pago.revisar',
      'obras.estados_pago.aprobar', 'obras.estados_pago.configurar', 'obras.personal.crear',
      'obras.personal.editar', 'obras.personal.eliminar', 'obras.personal.enviar',
      'obras.personal.configurar', 'obras.subcontratos.crear', 'obras.subcontratos.editar',
      'obras.subcontratos.eliminar', 'obras.subcontratos.enviar', 'obras.subcontratos.revisar',
      'obras.subcontratos.aprobar', 'obras.subcontratos.configurar'
    ]) ));

-- obra_liquidaciones_partidas
create policy obra_liquidaciones_partidas_rol_select on public.obra_liquidaciones_partidas
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.gestion.ver', 'obras.estados_pago.ver', 'obras.personal.ver', 'obras.subcontratos.ver',
      'obras.gestion.crear', 'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar',
      'obras.gestion.configurar', 'obras.estados_pago.crear', 'obras.estados_pago.editar',
      'obras.estados_pago.eliminar', 'obras.estados_pago.enviar', 'obras.estados_pago.revisar',
      'obras.estados_pago.aprobar', 'obras.estados_pago.configurar', 'obras.personal.crear',
      'obras.personal.editar', 'obras.personal.eliminar', 'obras.personal.enviar',
      'obras.personal.configurar', 'obras.subcontratos.crear', 'obras.subcontratos.editar',
      'obras.subcontratos.eliminar', 'obras.subcontratos.enviar', 'obras.subcontratos.revisar',
      'obras.subcontratos.aprobar', 'obras.subcontratos.configurar'
    ]) ));
create policy obra_liquidaciones_partidas_rol_insert on public.obra_liquidaciones_partidas
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.gestion.crear', 'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar',
      'obras.gestion.configurar', 'obras.estados_pago.crear', 'obras.estados_pago.editar',
      'obras.estados_pago.eliminar', 'obras.estados_pago.enviar', 'obras.estados_pago.revisar',
      'obras.estados_pago.aprobar', 'obras.estados_pago.configurar', 'obras.personal.crear',
      'obras.personal.editar', 'obras.personal.eliminar', 'obras.personal.enviar',
      'obras.personal.configurar', 'obras.subcontratos.crear', 'obras.subcontratos.editar',
      'obras.subcontratos.eliminar', 'obras.subcontratos.enviar', 'obras.subcontratos.revisar',
      'obras.subcontratos.aprobar', 'obras.subcontratos.configurar'
    ]) ));
create policy obra_liquidaciones_partidas_rol_update on public.obra_liquidaciones_partidas
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.gestion.crear', 'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar',
      'obras.gestion.configurar', 'obras.estados_pago.crear', 'obras.estados_pago.editar',
      'obras.estados_pago.eliminar', 'obras.estados_pago.enviar', 'obras.estados_pago.revisar',
      'obras.estados_pago.aprobar', 'obras.estados_pago.configurar', 'obras.personal.crear',
      'obras.personal.editar', 'obras.personal.eliminar', 'obras.personal.enviar',
      'obras.personal.configurar', 'obras.subcontratos.crear', 'obras.subcontratos.editar',
      'obras.subcontratos.eliminar', 'obras.subcontratos.enviar', 'obras.subcontratos.revisar',
      'obras.subcontratos.aprobar', 'obras.subcontratos.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.gestion.crear', 'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar',
      'obras.gestion.configurar', 'obras.estados_pago.crear', 'obras.estados_pago.editar',
      'obras.estados_pago.eliminar', 'obras.estados_pago.enviar', 'obras.estados_pago.revisar',
      'obras.estados_pago.aprobar', 'obras.estados_pago.configurar', 'obras.personal.crear',
      'obras.personal.editar', 'obras.personal.eliminar', 'obras.personal.enviar',
      'obras.personal.configurar', 'obras.subcontratos.crear', 'obras.subcontratos.editar',
      'obras.subcontratos.eliminar', 'obras.subcontratos.enviar', 'obras.subcontratos.revisar',
      'obras.subcontratos.aprobar', 'obras.subcontratos.configurar'
    ]) ));
create policy obra_liquidaciones_partidas_rol_delete on public.obra_liquidaciones_partidas
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.gestion.crear', 'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar',
      'obras.gestion.configurar', 'obras.estados_pago.crear', 'obras.estados_pago.editar',
      'obras.estados_pago.eliminar', 'obras.estados_pago.enviar', 'obras.estados_pago.revisar',
      'obras.estados_pago.aprobar', 'obras.estados_pago.configurar', 'obras.personal.crear',
      'obras.personal.editar', 'obras.personal.eliminar', 'obras.personal.enviar',
      'obras.personal.configurar', 'obras.subcontratos.crear', 'obras.subcontratos.editar',
      'obras.subcontratos.eliminar', 'obras.subcontratos.enviar', 'obras.subcontratos.revisar',
      'obras.subcontratos.aprobar', 'obras.subcontratos.configurar'
    ]) ));

-- obra_presupuestos
create policy obra_presupuestos_rol_insert on public.obra_presupuestos
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.gestion.crear', 'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar',
      'obras.gestion.configurar', 'presupuestos.presupuestos.crear', 'presupuestos.presupuestos.editar',
      'presupuestos.presupuestos.eliminar', 'presupuestos.presupuestos.revisar',
      'presupuestos.presupuestos.aprobar', 'presupuestos.presupuestos.configurar'
    ]) ));
create policy obra_presupuestos_rol_update on public.obra_presupuestos
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.gestion.crear', 'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar',
      'obras.gestion.configurar', 'presupuestos.presupuestos.crear', 'presupuestos.presupuestos.editar',
      'presupuestos.presupuestos.eliminar', 'presupuestos.presupuestos.revisar',
      'presupuestos.presupuestos.aprobar', 'presupuestos.presupuestos.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.gestion.crear', 'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar',
      'obras.gestion.configurar', 'presupuestos.presupuestos.crear', 'presupuestos.presupuestos.editar',
      'presupuestos.presupuestos.eliminar', 'presupuestos.presupuestos.revisar',
      'presupuestos.presupuestos.aprobar', 'presupuestos.presupuestos.configurar'
    ]) ));
create policy obra_presupuestos_rol_delete on public.obra_presupuestos
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.gestion.crear', 'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar',
      'obras.gestion.configurar', 'presupuestos.presupuestos.crear', 'presupuestos.presupuestos.editar',
      'presupuestos.presupuestos.eliminar', 'presupuestos.presupuestos.revisar',
      'presupuestos.presupuestos.aprobar', 'presupuestos.presupuestos.configurar'
    ]) ));

-- obras
create policy obras_rol_insert on public.obras
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.ficha.crear', 'obras.ficha.editar', 'obras.ficha.eliminar', 'obras.ficha.configurar',
      'admin.usuarios.crear', 'admin.usuarios.editar', 'admin.usuarios.eliminar', 'admin.usuarios.enviar',
      'admin.usuarios.configurar', 'admin.permisos.editar', 'admin.permisos.enviar',
      'admin.permisos.configurar'
    ]) ));
create policy obras_rol_update on public.obras
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.materiales.editar', 'obras.haberes.crear', 'obras.haberes.editar', 'obras.ficha.crear',
      'obras.ficha.editar', 'obras.ficha.eliminar', 'obras.ficha.configurar', 'obras.avances.crear',
      'obras.avances.editar', 'obras.avances.eliminar', 'obras.avances.enviar', 'obras.avances.revisar',
      'obras.especialidad.configurar', 'obras.especialidad.crear', 'obras.especialidad.editar',
      'obras.especialidad.importar', 'obras.topografia.editar', 'obras.gestion.crear',
      'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar', 'obras.gestion.configurar',
      'obras.estados_pago.crear', 'obras.estados_pago.editar', 'obras.estados_pago.eliminar',
      'obras.estados_pago.enviar', 'obras.estados_pago.revisar', 'obras.estados_pago.aprobar',
      'obras.estados_pago.configurar', 'obras.libro_obra.crear', 'obras.libro_obra.editar',
      'obras.libro_obra.eliminar', 'obras.libro_obra.enviar', 'obras.libro_obra.revisar',
      'obras.libro_obra.aprobar', 'obras.libro_obra.configurar', 'obras.calidad.crear',
      'obras.calidad.editar', 'obras.calidad.eliminar', 'obras.calidad.enviar', 'obras.calidad.revisar',
      'obras.calidad.aprobar', 'obras.calidad.configurar', 'obras.prevencion.crear',
      'obras.prevencion.editar', 'obras.prevencion.eliminar', 'obras.prevencion.enviar',
      'obras.prevencion.revisar', 'obras.prevencion.aprobar', 'obras.prevencion.configurar',
      'obras.personal.crear', 'obras.personal.editar', 'obras.personal.eliminar', 'obras.personal.enviar',
      'obras.personal.configurar', 'obras.maquinaria.crear', 'obras.maquinaria.editar',
      'obras.maquinaria.eliminar', 'obras.maquinaria.enviar', 'obras.maquinaria.configurar',
      'obras.subcontratos.crear', 'obras.subcontratos.editar', 'obras.subcontratos.eliminar',
      'obras.subcontratos.enviar', 'obras.subcontratos.revisar', 'obras.subcontratos.aprobar',
      'obras.subcontratos.configurar', 'facturacion.maestros.crear', 'facturacion.maestros.editar',
      'facturacion.maestros.eliminar', 'facturacion.maestros.configurar', 'facturacion.documentos.crear',
      'facturacion.documentos.editar', 'facturacion.documentos.eliminar', 'facturacion.documentos.enviar',
      'facturacion.documentos.revisar', 'facturacion.documentos.configurar', 'admin.usuarios.crear',
      'admin.usuarios.editar', 'admin.usuarios.eliminar', 'admin.usuarios.enviar',
      'admin.usuarios.configurar', 'admin.permisos.editar', 'admin.permisos.enviar',
      'admin.permisos.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.materiales.editar', 'obras.haberes.crear', 'obras.haberes.editar', 'obras.ficha.crear',
      'obras.ficha.editar', 'obras.ficha.eliminar', 'obras.ficha.configurar', 'obras.avances.crear',
      'obras.avances.editar', 'obras.avances.eliminar', 'obras.avances.enviar', 'obras.avances.revisar',
      'obras.especialidad.configurar', 'obras.especialidad.crear', 'obras.especialidad.editar',
      'obras.especialidad.importar', 'obras.topografia.editar', 'obras.gestion.crear',
      'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar', 'obras.gestion.configurar',
      'obras.estados_pago.crear', 'obras.estados_pago.editar', 'obras.estados_pago.eliminar',
      'obras.estados_pago.enviar', 'obras.estados_pago.revisar', 'obras.estados_pago.aprobar',
      'obras.estados_pago.configurar', 'obras.libro_obra.crear', 'obras.libro_obra.editar',
      'obras.libro_obra.eliminar', 'obras.libro_obra.enviar', 'obras.libro_obra.revisar',
      'obras.libro_obra.aprobar', 'obras.libro_obra.configurar', 'obras.calidad.crear',
      'obras.calidad.editar', 'obras.calidad.eliminar', 'obras.calidad.enviar', 'obras.calidad.revisar',
      'obras.calidad.aprobar', 'obras.calidad.configurar', 'obras.prevencion.crear',
      'obras.prevencion.editar', 'obras.prevencion.eliminar', 'obras.prevencion.enviar',
      'obras.prevencion.revisar', 'obras.prevencion.aprobar', 'obras.prevencion.configurar',
      'obras.personal.crear', 'obras.personal.editar', 'obras.personal.eliminar', 'obras.personal.enviar',
      'obras.personal.configurar', 'obras.maquinaria.crear', 'obras.maquinaria.editar',
      'obras.maquinaria.eliminar', 'obras.maquinaria.enviar', 'obras.maquinaria.configurar',
      'obras.subcontratos.crear', 'obras.subcontratos.editar', 'obras.subcontratos.eliminar',
      'obras.subcontratos.enviar', 'obras.subcontratos.revisar', 'obras.subcontratos.aprobar',
      'obras.subcontratos.configurar', 'facturacion.maestros.crear', 'facturacion.maestros.editar',
      'facturacion.maestros.eliminar', 'facturacion.maestros.configurar', 'facturacion.documentos.crear',
      'facturacion.documentos.editar', 'facturacion.documentos.eliminar', 'facturacion.documentos.enviar',
      'facturacion.documentos.revisar', 'facturacion.documentos.configurar', 'admin.usuarios.crear',
      'admin.usuarios.editar', 'admin.usuarios.eliminar', 'admin.usuarios.enviar',
      'admin.usuarios.configurar', 'admin.permisos.editar', 'admin.permisos.enviar',
      'admin.permisos.configurar'
    ]) ));
create policy obras_rol_delete on public.obras
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.ficha.crear', 'obras.ficha.editar', 'obras.ficha.eliminar', 'obras.ficha.configurar',
      'admin.usuarios.crear', 'admin.usuarios.editar', 'admin.usuarios.eliminar', 'admin.usuarios.enviar',
      'admin.usuarios.configurar', 'admin.permisos.editar', 'admin.permisos.enviar',
      'admin.permisos.configurar'
    ]) ));

-- partidas_obra
create policy partidas_obra_rol_insert on public.partidas_obra
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.gestion.crear', 'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar',
      'obras.gestion.configurar', 'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar',
      'obras.avances.enviar', 'obras.avances.revisar', 'obras.especialidad.configurar',
      'obras.especialidad.crear', 'obras.especialidad.editar', 'obras.especialidad.importar',
      'obras.topografia.editar', 'obras.materiales.editar', 'obras.ficha.crear', 'obras.ficha.editar',
      'obras.ficha.eliminar', 'obras.ficha.configurar', 'presupuestos.presupuestos.crear',
      'presupuestos.presupuestos.editar', 'presupuestos.presupuestos.eliminar',
      'presupuestos.presupuestos.revisar', 'presupuestos.presupuestos.aprobar',
      'presupuestos.presupuestos.configurar'
    ]) ));
create policy partidas_obra_rol_update on public.partidas_obra
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.gestion.crear', 'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar',
      'obras.gestion.configurar', 'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar',
      'obras.avances.enviar', 'obras.avances.revisar', 'obras.especialidad.configurar',
      'obras.especialidad.crear', 'obras.especialidad.editar', 'obras.especialidad.importar',
      'obras.topografia.editar', 'obras.materiales.editar', 'obras.ficha.crear', 'obras.ficha.editar',
      'obras.ficha.eliminar', 'obras.ficha.configurar', 'presupuestos.presupuestos.crear',
      'presupuestos.presupuestos.editar', 'presupuestos.presupuestos.eliminar',
      'presupuestos.presupuestos.revisar', 'presupuestos.presupuestos.aprobar',
      'presupuestos.presupuestos.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.gestion.crear', 'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar',
      'obras.gestion.configurar', 'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar',
      'obras.avances.enviar', 'obras.avances.revisar', 'obras.especialidad.configurar',
      'obras.especialidad.crear', 'obras.especialidad.editar', 'obras.especialidad.importar',
      'obras.topografia.editar', 'obras.materiales.editar', 'obras.ficha.crear', 'obras.ficha.editar',
      'obras.ficha.eliminar', 'obras.ficha.configurar', 'presupuestos.presupuestos.crear',
      'presupuestos.presupuestos.editar', 'presupuestos.presupuestos.eliminar',
      'presupuestos.presupuestos.revisar', 'presupuestos.presupuestos.aprobar',
      'presupuestos.presupuestos.configurar'
    ]) ));
create policy partidas_obra_rol_delete on public.partidas_obra
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.gestion.crear', 'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar',
      'obras.gestion.configurar', 'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar',
      'obras.avances.enviar', 'obras.avances.revisar', 'obras.especialidad.configurar',
      'obras.especialidad.crear', 'obras.especialidad.editar', 'obras.especialidad.importar',
      'obras.topografia.editar', 'obras.materiales.editar', 'obras.ficha.crear', 'obras.ficha.editar',
      'obras.ficha.eliminar', 'obras.ficha.configurar', 'presupuestos.presupuestos.crear',
      'presupuestos.presupuestos.editar', 'presupuestos.presupuestos.eliminar',
      'presupuestos.presupuestos.revisar', 'presupuestos.presupuestos.aprobar',
      'presupuestos.presupuestos.configurar'
    ]) ));

-- planificacion_cronogramas
create policy planificacion_cronogramas_rol_insert on public.planificacion_cronogramas
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'presupuestos.presupuestos.crear', 'presupuestos.presupuestos.editar',
      'presupuestos.presupuestos.eliminar', 'presupuestos.presupuestos.revisar',
      'presupuestos.presupuestos.aprobar', 'presupuestos.presupuestos.configurar', 'obras.gestion.crear',
      'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar', 'obras.gestion.configurar',
      'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar', 'obras.avances.enviar',
      'obras.avances.revisar'
    ]) ));
create policy planificacion_cronogramas_rol_update on public.planificacion_cronogramas
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'presupuestos.presupuestos.crear', 'presupuestos.presupuestos.editar',
      'presupuestos.presupuestos.eliminar', 'presupuestos.presupuestos.revisar',
      'presupuestos.presupuestos.aprobar', 'presupuestos.presupuestos.configurar', 'obras.gestion.crear',
      'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar', 'obras.gestion.configurar',
      'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar', 'obras.avances.enviar',
      'obras.avances.revisar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'presupuestos.presupuestos.crear', 'presupuestos.presupuestos.editar',
      'presupuestos.presupuestos.eliminar', 'presupuestos.presupuestos.revisar',
      'presupuestos.presupuestos.aprobar', 'presupuestos.presupuestos.configurar', 'obras.gestion.crear',
      'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar', 'obras.gestion.configurar',
      'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar', 'obras.avances.enviar',
      'obras.avances.revisar'
    ]) ));
create policy planificacion_cronogramas_rol_delete on public.planificacion_cronogramas
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'presupuestos.presupuestos.crear', 'presupuestos.presupuestos.editar',
      'presupuestos.presupuestos.eliminar', 'presupuestos.presupuestos.revisar',
      'presupuestos.presupuestos.aprobar', 'presupuestos.presupuestos.configurar', 'obras.gestion.crear',
      'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar', 'obras.gestion.configurar',
      'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar', 'obras.avances.enviar',
      'obras.avances.revisar'
    ]) ));

-- planificacion_tareas
create policy planificacion_tareas_rol_insert on public.planificacion_tareas
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'presupuestos.presupuestos.crear', 'presupuestos.presupuestos.editar',
      'presupuestos.presupuestos.eliminar', 'presupuestos.presupuestos.revisar',
      'presupuestos.presupuestos.aprobar', 'presupuestos.presupuestos.configurar', 'obras.gestion.crear',
      'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar', 'obras.gestion.configurar',
      'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar', 'obras.avances.enviar',
      'obras.avances.revisar'
    ]) ));
create policy planificacion_tareas_rol_update on public.planificacion_tareas
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'presupuestos.presupuestos.crear', 'presupuestos.presupuestos.editar',
      'presupuestos.presupuestos.eliminar', 'presupuestos.presupuestos.revisar',
      'presupuestos.presupuestos.aprobar', 'presupuestos.presupuestos.configurar', 'obras.gestion.crear',
      'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar', 'obras.gestion.configurar',
      'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar', 'obras.avances.enviar',
      'obras.avances.revisar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'presupuestos.presupuestos.crear', 'presupuestos.presupuestos.editar',
      'presupuestos.presupuestos.eliminar', 'presupuestos.presupuestos.revisar',
      'presupuestos.presupuestos.aprobar', 'presupuestos.presupuestos.configurar', 'obras.gestion.crear',
      'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar', 'obras.gestion.configurar',
      'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar', 'obras.avances.enviar',
      'obras.avances.revisar'
    ]) ));
create policy planificacion_tareas_rol_delete on public.planificacion_tareas
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'presupuestos.presupuestos.crear', 'presupuestos.presupuestos.editar',
      'presupuestos.presupuestos.eliminar', 'presupuestos.presupuestos.revisar',
      'presupuestos.presupuestos.aprobar', 'presupuestos.presupuestos.configurar', 'obras.gestion.crear',
      'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar', 'obras.gestion.configurar',
      'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar', 'obras.avances.enviar',
      'obras.avances.revisar'
    ]) ));

-- predicciones_obra_historial
create policy predicciones_obra_historial_rol_select on public.predicciones_obra_historial
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.gestion.ver', 'obras.avances.ver', 'admin.usuarios.ver', 'admin.permisos.ver',
      'obras.gestion.crear', 'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar',
      'obras.gestion.configurar', 'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar',
      'obras.avances.enviar', 'obras.avances.revisar'
    ]) ));
create policy predicciones_obra_historial_rol_insert on public.predicciones_obra_historial
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.gestion.crear', 'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar',
      'obras.gestion.configurar', 'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar',
      'obras.avances.enviar', 'obras.avances.revisar'
    ]) ));
create policy predicciones_obra_historial_rol_update on public.predicciones_obra_historial
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.gestion.crear', 'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar',
      'obras.gestion.configurar', 'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar',
      'obras.avances.enviar', 'obras.avances.revisar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.gestion.crear', 'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar',
      'obras.gestion.configurar', 'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar',
      'obras.avances.enviar', 'obras.avances.revisar'
    ]) ));
create policy predicciones_obra_historial_rol_delete on public.predicciones_obra_historial
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.gestion.crear', 'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar',
      'obras.gestion.configurar', 'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar',
      'obras.avances.enviar', 'obras.avances.revisar'
    ]) ));

-- presupuestos_costos_indirectos
create policy presupuestos_costos_indirectos_rol_insert on public.presupuestos_costos_indirectos
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'presupuestos.presupuestos.crear', 'presupuestos.presupuestos.editar',
      'presupuestos.presupuestos.eliminar', 'presupuestos.presupuestos.revisar',
      'presupuestos.presupuestos.aprobar', 'presupuestos.presupuestos.configurar', 'obras.gestion.crear',
      'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar', 'obras.gestion.configurar',
      'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar', 'obras.avances.enviar',
      'obras.avances.revisar'
    ]) ));
create policy presupuestos_costos_indirectos_rol_update on public.presupuestos_costos_indirectos
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'presupuestos.presupuestos.crear', 'presupuestos.presupuestos.editar',
      'presupuestos.presupuestos.eliminar', 'presupuestos.presupuestos.revisar',
      'presupuestos.presupuestos.aprobar', 'presupuestos.presupuestos.configurar', 'obras.gestion.crear',
      'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar', 'obras.gestion.configurar',
      'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar', 'obras.avances.enviar',
      'obras.avances.revisar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'presupuestos.presupuestos.crear', 'presupuestos.presupuestos.editar',
      'presupuestos.presupuestos.eliminar', 'presupuestos.presupuestos.revisar',
      'presupuestos.presupuestos.aprobar', 'presupuestos.presupuestos.configurar', 'obras.gestion.crear',
      'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar', 'obras.gestion.configurar',
      'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar', 'obras.avances.enviar',
      'obras.avances.revisar'
    ]) ));
create policy presupuestos_costos_indirectos_rol_delete on public.presupuestos_costos_indirectos
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'presupuestos.presupuestos.crear', 'presupuestos.presupuestos.editar',
      'presupuestos.presupuestos.eliminar', 'presupuestos.presupuestos.revisar',
      'presupuestos.presupuestos.aprobar', 'presupuestos.presupuestos.configurar', 'obras.gestion.crear',
      'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar', 'obras.gestion.configurar',
      'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar', 'obras.avances.enviar',
      'obras.avances.revisar'
    ]) ));

-- presupuestos_items
create policy presupuestos_items_rol_insert on public.presupuestos_items
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'presupuestos.presupuestos.crear', 'presupuestos.presupuestos.editar',
      'presupuestos.presupuestos.eliminar', 'presupuestos.presupuestos.revisar',
      'presupuestos.presupuestos.aprobar', 'presupuestos.presupuestos.configurar', 'obras.gestion.crear',
      'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar', 'obras.gestion.configurar',
      'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar', 'obras.avances.enviar',
      'obras.avances.revisar'
    ]) ));
create policy presupuestos_items_rol_update on public.presupuestos_items
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'presupuestos.presupuestos.crear', 'presupuestos.presupuestos.editar',
      'presupuestos.presupuestos.eliminar', 'presupuestos.presupuestos.revisar',
      'presupuestos.presupuestos.aprobar', 'presupuestos.presupuestos.configurar', 'obras.gestion.crear',
      'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar', 'obras.gestion.configurar',
      'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar', 'obras.avances.enviar',
      'obras.avances.revisar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'presupuestos.presupuestos.crear', 'presupuestos.presupuestos.editar',
      'presupuestos.presupuestos.eliminar', 'presupuestos.presupuestos.revisar',
      'presupuestos.presupuestos.aprobar', 'presupuestos.presupuestos.configurar', 'obras.gestion.crear',
      'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar', 'obras.gestion.configurar',
      'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar', 'obras.avances.enviar',
      'obras.avances.revisar'
    ]) ));
create policy presupuestos_items_rol_delete on public.presupuestos_items
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'presupuestos.presupuestos.crear', 'presupuestos.presupuestos.editar',
      'presupuestos.presupuestos.eliminar', 'presupuestos.presupuestos.revisar',
      'presupuestos.presupuestos.aprobar', 'presupuestos.presupuestos.configurar', 'obras.gestion.crear',
      'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar', 'obras.gestion.configurar',
      'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar', 'obras.avances.enviar',
      'obras.avances.revisar'
    ]) ));

-- presupuestos_items_recursos
create policy presupuestos_items_recursos_rol_insert on public.presupuestos_items_recursos
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'presupuestos.presupuestos.crear', 'presupuestos.presupuestos.editar',
      'presupuestos.presupuestos.eliminar', 'presupuestos.presupuestos.revisar',
      'presupuestos.presupuestos.aprobar', 'presupuestos.presupuestos.configurar', 'obras.gestion.crear',
      'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar', 'obras.gestion.configurar',
      'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar', 'obras.avances.enviar',
      'obras.avances.revisar'
    ]) ));
create policy presupuestos_items_recursos_rol_update on public.presupuestos_items_recursos
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'presupuestos.presupuestos.crear', 'presupuestos.presupuestos.editar',
      'presupuestos.presupuestos.eliminar', 'presupuestos.presupuestos.revisar',
      'presupuestos.presupuestos.aprobar', 'presupuestos.presupuestos.configurar', 'obras.gestion.crear',
      'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar', 'obras.gestion.configurar',
      'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar', 'obras.avances.enviar',
      'obras.avances.revisar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'presupuestos.presupuestos.crear', 'presupuestos.presupuestos.editar',
      'presupuestos.presupuestos.eliminar', 'presupuestos.presupuestos.revisar',
      'presupuestos.presupuestos.aprobar', 'presupuestos.presupuestos.configurar', 'obras.gestion.crear',
      'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar', 'obras.gestion.configurar',
      'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar', 'obras.avances.enviar',
      'obras.avances.revisar'
    ]) ));
create policy presupuestos_items_recursos_rol_delete on public.presupuestos_items_recursos
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'presupuestos.presupuestos.crear', 'presupuestos.presupuestos.editar',
      'presupuestos.presupuestos.eliminar', 'presupuestos.presupuestos.revisar',
      'presupuestos.presupuestos.aprobar', 'presupuestos.presupuestos.configurar', 'obras.gestion.crear',
      'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar', 'obras.gestion.configurar',
      'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar', 'obras.avances.enviar',
      'obras.avances.revisar'
    ]) ));

-- presupuestos_proyectos
create policy presupuestos_proyectos_rol_insert on public.presupuestos_proyectos
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'presupuestos.presupuestos.crear', 'presupuestos.presupuestos.editar',
      'presupuestos.presupuestos.eliminar', 'presupuestos.presupuestos.revisar',
      'presupuestos.presupuestos.aprobar', 'presupuestos.presupuestos.configurar', 'obras.gestion.crear',
      'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar', 'obras.gestion.configurar',
      'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar', 'obras.avances.enviar',
      'obras.avances.revisar'
    ]) ));
create policy presupuestos_proyectos_rol_update on public.presupuestos_proyectos
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'presupuestos.presupuestos.crear', 'presupuestos.presupuestos.editar',
      'presupuestos.presupuestos.eliminar', 'presupuestos.presupuestos.revisar',
      'presupuestos.presupuestos.aprobar', 'presupuestos.presupuestos.configurar', 'obras.gestion.crear',
      'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar', 'obras.gestion.configurar',
      'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar', 'obras.avances.enviar',
      'obras.avances.revisar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'presupuestos.presupuestos.crear', 'presupuestos.presupuestos.editar',
      'presupuestos.presupuestos.eliminar', 'presupuestos.presupuestos.revisar',
      'presupuestos.presupuestos.aprobar', 'presupuestos.presupuestos.configurar', 'obras.gestion.crear',
      'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar', 'obras.gestion.configurar',
      'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar', 'obras.avances.enviar',
      'obras.avances.revisar'
    ]) ));
create policy presupuestos_proyectos_rol_delete on public.presupuestos_proyectos
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'presupuestos.presupuestos.crear', 'presupuestos.presupuestos.editar',
      'presupuestos.presupuestos.eliminar', 'presupuestos.presupuestos.revisar',
      'presupuestos.presupuestos.aprobar', 'presupuestos.presupuestos.configurar', 'obras.gestion.crear',
      'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar', 'obras.gestion.configurar',
      'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar', 'obras.avances.enviar',
      'obras.avances.revisar'
    ]) ));

-- prevencion_capacitaciones
create policy prevencion_capacitaciones_rol_insert on public.prevencion_capacitaciones
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'formularios.formularios.crear', 'formularios.formularios.editar',
      'formularios.formularios.eliminar', 'formularios.formularios.enviar',
      'formularios.formularios.revisar', 'formularios.formularios.configurar',
      'prevencion.registros.crear', 'prevencion.registros.editar', 'prevencion.registros.eliminar',
      'prevencion.registros.enviar', 'prevencion.registros.revisar', 'prevencion.registros.aprobar',
      'prevencion.registros.configurar', 'prevencion.procedimientos.crear',
      'prevencion.procedimientos.editar', 'prevencion.procedimientos.eliminar',
      'prevencion.procedimientos.revisar', 'prevencion.procedimientos.aprobar',
      'prevencion.procedimientos.configurar', 'obras.prevencion.crear', 'obras.prevencion.editar',
      'obras.prevencion.eliminar', 'obras.prevencion.enviar', 'obras.prevencion.revisar',
      'obras.prevencion.aprobar', 'obras.prevencion.configurar'
    ]) ));
create policy prevencion_capacitaciones_rol_update on public.prevencion_capacitaciones
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'formularios.formularios.crear', 'formularios.formularios.editar',
      'formularios.formularios.eliminar', 'formularios.formularios.enviar',
      'formularios.formularios.revisar', 'formularios.formularios.configurar',
      'prevencion.registros.crear', 'prevencion.registros.editar', 'prevencion.registros.eliminar',
      'prevencion.registros.enviar', 'prevencion.registros.revisar', 'prevencion.registros.aprobar',
      'prevencion.registros.configurar', 'prevencion.procedimientos.crear',
      'prevencion.procedimientos.editar', 'prevencion.procedimientos.eliminar',
      'prevencion.procedimientos.revisar', 'prevencion.procedimientos.aprobar',
      'prevencion.procedimientos.configurar', 'obras.prevencion.crear', 'obras.prevencion.editar',
      'obras.prevencion.eliminar', 'obras.prevencion.enviar', 'obras.prevencion.revisar',
      'obras.prevencion.aprobar', 'obras.prevencion.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'formularios.formularios.crear', 'formularios.formularios.editar',
      'formularios.formularios.eliminar', 'formularios.formularios.enviar',
      'formularios.formularios.revisar', 'formularios.formularios.configurar',
      'prevencion.registros.crear', 'prevencion.registros.editar', 'prevencion.registros.eliminar',
      'prevencion.registros.enviar', 'prevencion.registros.revisar', 'prevencion.registros.aprobar',
      'prevencion.registros.configurar', 'prevencion.procedimientos.crear',
      'prevencion.procedimientos.editar', 'prevencion.procedimientos.eliminar',
      'prevencion.procedimientos.revisar', 'prevencion.procedimientos.aprobar',
      'prevencion.procedimientos.configurar', 'obras.prevencion.crear', 'obras.prevencion.editar',
      'obras.prevencion.eliminar', 'obras.prevencion.enviar', 'obras.prevencion.revisar',
      'obras.prevencion.aprobar', 'obras.prevencion.configurar'
    ]) ));
create policy prevencion_capacitaciones_rol_delete on public.prevencion_capacitaciones
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'formularios.formularios.crear', 'formularios.formularios.editar',
      'formularios.formularios.eliminar', 'formularios.formularios.enviar',
      'formularios.formularios.revisar', 'formularios.formularios.configurar',
      'prevencion.registros.crear', 'prevencion.registros.editar', 'prevencion.registros.eliminar',
      'prevencion.registros.enviar', 'prevencion.registros.revisar', 'prevencion.registros.aprobar',
      'prevencion.registros.configurar', 'prevencion.procedimientos.crear',
      'prevencion.procedimientos.editar', 'prevencion.procedimientos.eliminar',
      'prevencion.procedimientos.revisar', 'prevencion.procedimientos.aprobar',
      'prevencion.procedimientos.configurar', 'obras.prevencion.crear', 'obras.prevencion.editar',
      'obras.prevencion.eliminar', 'obras.prevencion.enviar', 'obras.prevencion.revisar',
      'obras.prevencion.aprobar', 'obras.prevencion.configurar'
    ]) ));

-- prevencion_cumplimiento_asignaciones
create policy prevencion_cumplimiento_asignaciones_rol_insert on public.prevencion_cumplimiento_asignaciones
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'formularios.formularios.crear', 'formularios.formularios.editar',
      'formularios.formularios.eliminar', 'formularios.formularios.enviar',
      'formularios.formularios.revisar', 'formularios.formularios.configurar',
      'prevencion.registros.crear', 'prevencion.registros.editar', 'prevencion.registros.eliminar',
      'prevencion.registros.enviar', 'prevencion.registros.revisar', 'prevencion.registros.aprobar',
      'prevencion.registros.configurar', 'prevencion.procedimientos.crear',
      'prevencion.procedimientos.editar', 'prevencion.procedimientos.eliminar',
      'prevencion.procedimientos.revisar', 'prevencion.procedimientos.aprobar',
      'prevencion.procedimientos.configurar', 'obras.prevencion.crear', 'obras.prevencion.editar',
      'obras.prevencion.eliminar', 'obras.prevencion.enviar', 'obras.prevencion.revisar',
      'obras.prevencion.aprobar', 'obras.prevencion.configurar'
    ]) ));
create policy prevencion_cumplimiento_asignaciones_rol_update on public.prevencion_cumplimiento_asignaciones
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'formularios.formularios.crear', 'formularios.formularios.editar',
      'formularios.formularios.eliminar', 'formularios.formularios.enviar',
      'formularios.formularios.revisar', 'formularios.formularios.configurar',
      'prevencion.registros.crear', 'prevencion.registros.editar', 'prevencion.registros.eliminar',
      'prevencion.registros.enviar', 'prevencion.registros.revisar', 'prevencion.registros.aprobar',
      'prevencion.registros.configurar', 'prevencion.procedimientos.crear',
      'prevencion.procedimientos.editar', 'prevencion.procedimientos.eliminar',
      'prevencion.procedimientos.revisar', 'prevencion.procedimientos.aprobar',
      'prevencion.procedimientos.configurar', 'obras.prevencion.crear', 'obras.prevencion.editar',
      'obras.prevencion.eliminar', 'obras.prevencion.enviar', 'obras.prevencion.revisar',
      'obras.prevencion.aprobar', 'obras.prevencion.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'formularios.formularios.crear', 'formularios.formularios.editar',
      'formularios.formularios.eliminar', 'formularios.formularios.enviar',
      'formularios.formularios.revisar', 'formularios.formularios.configurar',
      'prevencion.registros.crear', 'prevencion.registros.editar', 'prevencion.registros.eliminar',
      'prevencion.registros.enviar', 'prevencion.registros.revisar', 'prevencion.registros.aprobar',
      'prevencion.registros.configurar', 'prevencion.procedimientos.crear',
      'prevencion.procedimientos.editar', 'prevencion.procedimientos.eliminar',
      'prevencion.procedimientos.revisar', 'prevencion.procedimientos.aprobar',
      'prevencion.procedimientos.configurar', 'obras.prevencion.crear', 'obras.prevencion.editar',
      'obras.prevencion.eliminar', 'obras.prevencion.enviar', 'obras.prevencion.revisar',
      'obras.prevencion.aprobar', 'obras.prevencion.configurar'
    ]) ));
create policy prevencion_cumplimiento_asignaciones_rol_delete on public.prevencion_cumplimiento_asignaciones
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'formularios.formularios.crear', 'formularios.formularios.editar',
      'formularios.formularios.eliminar', 'formularios.formularios.enviar',
      'formularios.formularios.revisar', 'formularios.formularios.configurar',
      'prevencion.registros.crear', 'prevencion.registros.editar', 'prevencion.registros.eliminar',
      'prevencion.registros.enviar', 'prevencion.registros.revisar', 'prevencion.registros.aprobar',
      'prevencion.registros.configurar', 'prevencion.procedimientos.crear',
      'prevencion.procedimientos.editar', 'prevencion.procedimientos.eliminar',
      'prevencion.procedimientos.revisar', 'prevencion.procedimientos.aprobar',
      'prevencion.procedimientos.configurar', 'obras.prevencion.crear', 'obras.prevencion.editar',
      'obras.prevencion.eliminar', 'obras.prevencion.enviar', 'obras.prevencion.revisar',
      'obras.prevencion.aprobar', 'obras.prevencion.configurar'
    ]) ));

-- prevencion_formularios
create policy prevencion_formularios_rol_insert on public.prevencion_formularios
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'formularios.formularios.crear', 'formularios.formularios.editar',
      'formularios.formularios.eliminar', 'formularios.formularios.enviar',
      'formularios.formularios.revisar', 'formularios.formularios.configurar',
      'prevencion.registros.crear', 'prevencion.registros.editar', 'prevencion.registros.eliminar',
      'prevencion.registros.enviar', 'prevencion.registros.revisar', 'prevencion.registros.aprobar',
      'prevencion.registros.configurar', 'prevencion.procedimientos.crear',
      'prevencion.procedimientos.editar', 'prevencion.procedimientos.eliminar',
      'prevencion.procedimientos.revisar', 'prevencion.procedimientos.aprobar',
      'prevencion.procedimientos.configurar', 'obras.prevencion.crear', 'obras.prevencion.editar',
      'obras.prevencion.eliminar', 'obras.prevencion.enviar', 'obras.prevencion.revisar',
      'obras.prevencion.aprobar', 'obras.prevencion.configurar'
    ]) ));
create policy prevencion_formularios_rol_update on public.prevencion_formularios
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'formularios.formularios.crear', 'formularios.formularios.editar',
      'formularios.formularios.eliminar', 'formularios.formularios.enviar',
      'formularios.formularios.revisar', 'formularios.formularios.configurar',
      'prevencion.registros.crear', 'prevencion.registros.editar', 'prevencion.registros.eliminar',
      'prevencion.registros.enviar', 'prevencion.registros.revisar', 'prevencion.registros.aprobar',
      'prevencion.registros.configurar', 'prevencion.procedimientos.crear',
      'prevencion.procedimientos.editar', 'prevencion.procedimientos.eliminar',
      'prevencion.procedimientos.revisar', 'prevencion.procedimientos.aprobar',
      'prevencion.procedimientos.configurar', 'obras.prevencion.crear', 'obras.prevencion.editar',
      'obras.prevencion.eliminar', 'obras.prevencion.enviar', 'obras.prevencion.revisar',
      'obras.prevencion.aprobar', 'obras.prevencion.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'formularios.formularios.crear', 'formularios.formularios.editar',
      'formularios.formularios.eliminar', 'formularios.formularios.enviar',
      'formularios.formularios.revisar', 'formularios.formularios.configurar',
      'prevencion.registros.crear', 'prevencion.registros.editar', 'prevencion.registros.eliminar',
      'prevencion.registros.enviar', 'prevencion.registros.revisar', 'prevencion.registros.aprobar',
      'prevencion.registros.configurar', 'prevencion.procedimientos.crear',
      'prevencion.procedimientos.editar', 'prevencion.procedimientos.eliminar',
      'prevencion.procedimientos.revisar', 'prevencion.procedimientos.aprobar',
      'prevencion.procedimientos.configurar', 'obras.prevencion.crear', 'obras.prevencion.editar',
      'obras.prevencion.eliminar', 'obras.prevencion.enviar', 'obras.prevencion.revisar',
      'obras.prevencion.aprobar', 'obras.prevencion.configurar'
    ]) ));
create policy prevencion_formularios_rol_delete on public.prevencion_formularios
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'formularios.formularios.crear', 'formularios.formularios.editar',
      'formularios.formularios.eliminar', 'formularios.formularios.enviar',
      'formularios.formularios.revisar', 'formularios.formularios.configurar',
      'prevencion.registros.crear', 'prevencion.registros.editar', 'prevencion.registros.eliminar',
      'prevencion.registros.enviar', 'prevencion.registros.revisar', 'prevencion.registros.aprobar',
      'prevencion.registros.configurar', 'prevencion.procedimientos.crear',
      'prevencion.procedimientos.editar', 'prevencion.procedimientos.eliminar',
      'prevencion.procedimientos.revisar', 'prevencion.procedimientos.aprobar',
      'prevencion.procedimientos.configurar', 'obras.prevencion.crear', 'obras.prevencion.editar',
      'obras.prevencion.eliminar', 'obras.prevencion.enviar', 'obras.prevencion.revisar',
      'obras.prevencion.aprobar', 'obras.prevencion.configurar'
    ]) ));

-- prevencion_matrices_riesgo
create policy prevencion_matrices_riesgo_rol_insert on public.prevencion_matrices_riesgo
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'prevencion.registros.crear', 'prevencion.registros.editar', 'prevencion.registros.eliminar',
      'prevencion.registros.enviar', 'prevencion.registros.revisar', 'prevencion.registros.aprobar',
      'prevencion.registros.configurar', 'prevencion.procedimientos.crear',
      'prevencion.procedimientos.editar', 'prevencion.procedimientos.eliminar',
      'prevencion.procedimientos.revisar', 'prevencion.procedimientos.aprobar',
      'prevencion.procedimientos.configurar', 'obras.prevencion.crear', 'obras.prevencion.editar',
      'obras.prevencion.eliminar', 'obras.prevencion.enviar', 'obras.prevencion.revisar',
      'obras.prevencion.aprobar', 'obras.prevencion.configurar', 'formularios.formularios.crear',
      'formularios.formularios.editar', 'formularios.formularios.eliminar',
      'formularios.formularios.enviar', 'formularios.formularios.revisar',
      'formularios.formularios.configurar'
    ]) ));
create policy prevencion_matrices_riesgo_rol_update on public.prevencion_matrices_riesgo
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'prevencion.registros.crear', 'prevencion.registros.editar', 'prevencion.registros.eliminar',
      'prevencion.registros.enviar', 'prevencion.registros.revisar', 'prevencion.registros.aprobar',
      'prevencion.registros.configurar', 'prevencion.procedimientos.crear',
      'prevencion.procedimientos.editar', 'prevencion.procedimientos.eliminar',
      'prevencion.procedimientos.revisar', 'prevencion.procedimientos.aprobar',
      'prevencion.procedimientos.configurar', 'obras.prevencion.crear', 'obras.prevencion.editar',
      'obras.prevencion.eliminar', 'obras.prevencion.enviar', 'obras.prevencion.revisar',
      'obras.prevencion.aprobar', 'obras.prevencion.configurar', 'formularios.formularios.crear',
      'formularios.formularios.editar', 'formularios.formularios.eliminar',
      'formularios.formularios.enviar', 'formularios.formularios.revisar',
      'formularios.formularios.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'prevencion.registros.crear', 'prevencion.registros.editar', 'prevencion.registros.eliminar',
      'prevencion.registros.enviar', 'prevencion.registros.revisar', 'prevencion.registros.aprobar',
      'prevencion.registros.configurar', 'prevencion.procedimientos.crear',
      'prevencion.procedimientos.editar', 'prevencion.procedimientos.eliminar',
      'prevencion.procedimientos.revisar', 'prevencion.procedimientos.aprobar',
      'prevencion.procedimientos.configurar', 'obras.prevencion.crear', 'obras.prevencion.editar',
      'obras.prevencion.eliminar', 'obras.prevencion.enviar', 'obras.prevencion.revisar',
      'obras.prevencion.aprobar', 'obras.prevencion.configurar', 'formularios.formularios.crear',
      'formularios.formularios.editar', 'formularios.formularios.eliminar',
      'formularios.formularios.enviar', 'formularios.formularios.revisar',
      'formularios.formularios.configurar'
    ]) ));
create policy prevencion_matrices_riesgo_rol_delete on public.prevencion_matrices_riesgo
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'prevencion.registros.crear', 'prevencion.registros.editar', 'prevencion.registros.eliminar',
      'prevencion.registros.enviar', 'prevencion.registros.revisar', 'prevencion.registros.aprobar',
      'prevencion.registros.configurar', 'prevencion.procedimientos.crear',
      'prevencion.procedimientos.editar', 'prevencion.procedimientos.eliminar',
      'prevencion.procedimientos.revisar', 'prevencion.procedimientos.aprobar',
      'prevencion.procedimientos.configurar', 'obras.prevencion.crear', 'obras.prevencion.editar',
      'obras.prevencion.eliminar', 'obras.prevencion.enviar', 'obras.prevencion.revisar',
      'obras.prevencion.aprobar', 'obras.prevencion.configurar', 'formularios.formularios.crear',
      'formularios.formularios.editar', 'formularios.formularios.eliminar',
      'formularios.formularios.enviar', 'formularios.formularios.revisar',
      'formularios.formularios.configurar'
    ]) ));

-- prevencion_matriz_riesgo_filas
create policy prevencion_matriz_riesgo_filas_rol_insert on public.prevencion_matriz_riesgo_filas
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'prevencion.registros.crear', 'prevencion.registros.editar', 'prevencion.registros.eliminar',
      'prevencion.registros.enviar', 'prevencion.registros.revisar', 'prevencion.registros.aprobar',
      'prevencion.registros.configurar', 'prevencion.procedimientos.crear',
      'prevencion.procedimientos.editar', 'prevencion.procedimientos.eliminar',
      'prevencion.procedimientos.revisar', 'prevencion.procedimientos.aprobar',
      'prevencion.procedimientos.configurar', 'obras.prevencion.crear', 'obras.prevencion.editar',
      'obras.prevencion.eliminar', 'obras.prevencion.enviar', 'obras.prevencion.revisar',
      'obras.prevencion.aprobar', 'obras.prevencion.configurar', 'formularios.formularios.crear',
      'formularios.formularios.editar', 'formularios.formularios.eliminar',
      'formularios.formularios.enviar', 'formularios.formularios.revisar',
      'formularios.formularios.configurar'
    ]) ));
create policy prevencion_matriz_riesgo_filas_rol_update on public.prevencion_matriz_riesgo_filas
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'prevencion.registros.crear', 'prevencion.registros.editar', 'prevencion.registros.eliminar',
      'prevencion.registros.enviar', 'prevencion.registros.revisar', 'prevencion.registros.aprobar',
      'prevencion.registros.configurar', 'prevencion.procedimientos.crear',
      'prevencion.procedimientos.editar', 'prevencion.procedimientos.eliminar',
      'prevencion.procedimientos.revisar', 'prevencion.procedimientos.aprobar',
      'prevencion.procedimientos.configurar', 'obras.prevencion.crear', 'obras.prevencion.editar',
      'obras.prevencion.eliminar', 'obras.prevencion.enviar', 'obras.prevencion.revisar',
      'obras.prevencion.aprobar', 'obras.prevencion.configurar', 'formularios.formularios.crear',
      'formularios.formularios.editar', 'formularios.formularios.eliminar',
      'formularios.formularios.enviar', 'formularios.formularios.revisar',
      'formularios.formularios.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'prevencion.registros.crear', 'prevencion.registros.editar', 'prevencion.registros.eliminar',
      'prevencion.registros.enviar', 'prevencion.registros.revisar', 'prevencion.registros.aprobar',
      'prevencion.registros.configurar', 'prevencion.procedimientos.crear',
      'prevencion.procedimientos.editar', 'prevencion.procedimientos.eliminar',
      'prevencion.procedimientos.revisar', 'prevencion.procedimientos.aprobar',
      'prevencion.procedimientos.configurar', 'obras.prevencion.crear', 'obras.prevencion.editar',
      'obras.prevencion.eliminar', 'obras.prevencion.enviar', 'obras.prevencion.revisar',
      'obras.prevencion.aprobar', 'obras.prevencion.configurar', 'formularios.formularios.crear',
      'formularios.formularios.editar', 'formularios.formularios.eliminar',
      'formularios.formularios.enviar', 'formularios.formularios.revisar',
      'formularios.formularios.configurar'
    ]) ));
create policy prevencion_matriz_riesgo_filas_rol_delete on public.prevencion_matriz_riesgo_filas
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'prevencion.registros.crear', 'prevencion.registros.editar', 'prevencion.registros.eliminar',
      'prevencion.registros.enviar', 'prevencion.registros.revisar', 'prevencion.registros.aprobar',
      'prevencion.registros.configurar', 'prevencion.procedimientos.crear',
      'prevencion.procedimientos.editar', 'prevencion.procedimientos.eliminar',
      'prevencion.procedimientos.revisar', 'prevencion.procedimientos.aprobar',
      'prevencion.procedimientos.configurar', 'obras.prevencion.crear', 'obras.prevencion.editar',
      'obras.prevencion.eliminar', 'obras.prevencion.enviar', 'obras.prevencion.revisar',
      'obras.prevencion.aprobar', 'obras.prevencion.configurar', 'formularios.formularios.crear',
      'formularios.formularios.editar', 'formularios.formularios.eliminar',
      'formularios.formularios.enviar', 'formularios.formularios.revisar',
      'formularios.formularios.configurar'
    ]) ));

-- prevencion_procedimientos
create policy prevencion_procedimientos_rol_insert on public.prevencion_procedimientos
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'prevencion.procedimientos.crear', 'prevencion.procedimientos.editar',
      'prevencion.procedimientos.eliminar', 'prevencion.procedimientos.revisar',
      'prevencion.procedimientos.aprobar', 'prevencion.procedimientos.configurar',
      'prevencion.registros.crear', 'prevencion.registros.editar', 'prevencion.registros.eliminar',
      'prevencion.registros.enviar', 'prevencion.registros.revisar', 'prevencion.registros.aprobar',
      'prevencion.registros.configurar', 'obras.prevencion.crear', 'obras.prevencion.editar',
      'obras.prevencion.eliminar', 'obras.prevencion.enviar', 'obras.prevencion.revisar',
      'obras.prevencion.aprobar', 'obras.prevencion.configurar'
    ]) ));
create policy prevencion_procedimientos_rol_update on public.prevencion_procedimientos
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'prevencion.procedimientos.crear', 'prevencion.procedimientos.editar',
      'prevencion.procedimientos.eliminar', 'prevencion.procedimientos.revisar',
      'prevencion.procedimientos.aprobar', 'prevencion.procedimientos.configurar',
      'prevencion.registros.crear', 'prevencion.registros.editar', 'prevencion.registros.eliminar',
      'prevencion.registros.enviar', 'prevencion.registros.revisar', 'prevencion.registros.aprobar',
      'prevencion.registros.configurar', 'obras.prevencion.crear', 'obras.prevencion.editar',
      'obras.prevencion.eliminar', 'obras.prevencion.enviar', 'obras.prevencion.revisar',
      'obras.prevencion.aprobar', 'obras.prevencion.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'prevencion.procedimientos.crear', 'prevencion.procedimientos.editar',
      'prevencion.procedimientos.eliminar', 'prevencion.procedimientos.revisar',
      'prevencion.procedimientos.aprobar', 'prevencion.procedimientos.configurar',
      'prevencion.registros.crear', 'prevencion.registros.editar', 'prevencion.registros.eliminar',
      'prevencion.registros.enviar', 'prevencion.registros.revisar', 'prevencion.registros.aprobar',
      'prevencion.registros.configurar', 'obras.prevencion.crear', 'obras.prevencion.editar',
      'obras.prevencion.eliminar', 'obras.prevencion.enviar', 'obras.prevencion.revisar',
      'obras.prevencion.aprobar', 'obras.prevencion.configurar'
    ]) ));
create policy prevencion_procedimientos_rol_delete on public.prevencion_procedimientos
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'prevencion.procedimientos.crear', 'prevencion.procedimientos.editar',
      'prevencion.procedimientos.eliminar', 'prevencion.procedimientos.revisar',
      'prevencion.procedimientos.aprobar', 'prevencion.procedimientos.configurar',
      'prevencion.registros.crear', 'prevencion.registros.editar', 'prevencion.registros.eliminar',
      'prevencion.registros.enviar', 'prevencion.registros.revisar', 'prevencion.registros.aprobar',
      'prevencion.registros.configurar', 'obras.prevencion.crear', 'obras.prevencion.editar',
      'obras.prevencion.eliminar', 'obras.prevencion.enviar', 'obras.prevencion.revisar',
      'obras.prevencion.aprobar', 'obras.prevencion.configurar'
    ]) ));

-- prevencion_respuestas
create policy prevencion_respuestas_rol_update on public.prevencion_respuestas
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'formularios.formularios.crear', 'formularios.formularios.editar',
      'formularios.formularios.eliminar', 'formularios.formularios.enviar',
      'formularios.formularios.revisar', 'formularios.formularios.configurar',
      'prevencion.registros.crear', 'prevencion.registros.editar', 'prevencion.registros.eliminar',
      'prevencion.registros.enviar', 'prevencion.registros.revisar', 'prevencion.registros.aprobar',
      'prevencion.registros.configurar', 'obras.prevencion.crear', 'obras.prevencion.editar',
      'obras.prevencion.eliminar', 'obras.prevencion.enviar', 'obras.prevencion.revisar',
      'obras.prevencion.aprobar', 'obras.prevencion.configurar', 'obras.maquinaria.crear',
      'obras.maquinaria.editar', 'obras.maquinaria.eliminar', 'obras.maquinaria.enviar',
      'obras.maquinaria.configurar', 'maquinaria.uso.crear', 'maquinaria.uso.editar',
      'maquinaria.uso.eliminar', 'maquinaria.inventario.crear', 'maquinaria.inventario.editar',
      'maquinaria.inventario.eliminar', 'maquinaria.inventario.revisar',
      'maquinaria.inventario.configurar', 'maquinaria.mantenimiento.crear',
      'maquinaria.mantenimiento.editar', 'maquinaria.mantenimiento.eliminar',
      'maquinaria.mantenimiento.revisar', 'maquinaria.mantenimiento.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'formularios.formularios.crear', 'formularios.formularios.editar',
      'formularios.formularios.eliminar', 'formularios.formularios.enviar',
      'formularios.formularios.revisar', 'formularios.formularios.configurar',
      'prevencion.registros.crear', 'prevencion.registros.editar', 'prevencion.registros.eliminar',
      'prevencion.registros.enviar', 'prevencion.registros.revisar', 'prevencion.registros.aprobar',
      'prevencion.registros.configurar', 'obras.prevencion.crear', 'obras.prevencion.editar',
      'obras.prevencion.eliminar', 'obras.prevencion.enviar', 'obras.prevencion.revisar',
      'obras.prevencion.aprobar', 'obras.prevencion.configurar', 'obras.maquinaria.crear',
      'obras.maquinaria.editar', 'obras.maquinaria.eliminar', 'obras.maquinaria.enviar',
      'obras.maquinaria.configurar', 'maquinaria.uso.crear', 'maquinaria.uso.editar',
      'maquinaria.uso.eliminar', 'maquinaria.inventario.crear', 'maquinaria.inventario.editar',
      'maquinaria.inventario.eliminar', 'maquinaria.inventario.revisar',
      'maquinaria.inventario.configurar', 'maquinaria.mantenimiento.crear',
      'maquinaria.mantenimiento.editar', 'maquinaria.mantenimiento.eliminar',
      'maquinaria.mantenimiento.revisar', 'maquinaria.mantenimiento.configurar'
    ]) ));
create policy prevencion_respuestas_rol_delete on public.prevencion_respuestas
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'formularios.formularios.crear', 'formularios.formularios.editar',
      'formularios.formularios.eliminar', 'formularios.formularios.enviar',
      'formularios.formularios.revisar', 'formularios.formularios.configurar',
      'prevencion.registros.crear', 'prevencion.registros.editar', 'prevencion.registros.eliminar',
      'prevencion.registros.enviar', 'prevencion.registros.revisar', 'prevencion.registros.aprobar',
      'prevencion.registros.configurar', 'obras.prevencion.crear', 'obras.prevencion.editar',
      'obras.prevencion.eliminar', 'obras.prevencion.enviar', 'obras.prevencion.revisar',
      'obras.prevencion.aprobar', 'obras.prevencion.configurar', 'obras.maquinaria.crear',
      'obras.maquinaria.editar', 'obras.maquinaria.eliminar', 'obras.maquinaria.enviar',
      'obras.maquinaria.configurar', 'maquinaria.uso.crear', 'maquinaria.uso.editar',
      'maquinaria.uso.eliminar', 'maquinaria.inventario.crear', 'maquinaria.inventario.editar',
      'maquinaria.inventario.eliminar', 'maquinaria.inventario.revisar',
      'maquinaria.inventario.configurar', 'maquinaria.mantenimiento.crear',
      'maquinaria.mantenimiento.editar', 'maquinaria.mantenimiento.eliminar',
      'maquinaria.mantenimiento.revisar', 'maquinaria.mantenimiento.configurar'
    ]) ));

-- recursos_presupuesto
create policy recursos_presupuesto_rol_insert on public.recursos_presupuesto
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'presupuestos.presupuestos.crear', 'presupuestos.presupuestos.editar',
      'presupuestos.presupuestos.eliminar', 'presupuestos.presupuestos.revisar',
      'presupuestos.presupuestos.aprobar', 'presupuestos.presupuestos.configurar', 'obras.gestion.crear',
      'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar', 'obras.gestion.configurar',
      'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar', 'obras.avances.enviar',
      'obras.avances.revisar'
    ]) ));
create policy recursos_presupuesto_rol_update on public.recursos_presupuesto
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'presupuestos.presupuestos.crear', 'presupuestos.presupuestos.editar',
      'presupuestos.presupuestos.eliminar', 'presupuestos.presupuestos.revisar',
      'presupuestos.presupuestos.aprobar', 'presupuestos.presupuestos.configurar', 'obras.gestion.crear',
      'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar', 'obras.gestion.configurar',
      'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar', 'obras.avances.enviar',
      'obras.avances.revisar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'presupuestos.presupuestos.crear', 'presupuestos.presupuestos.editar',
      'presupuestos.presupuestos.eliminar', 'presupuestos.presupuestos.revisar',
      'presupuestos.presupuestos.aprobar', 'presupuestos.presupuestos.configurar', 'obras.gestion.crear',
      'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar', 'obras.gestion.configurar',
      'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar', 'obras.avances.enviar',
      'obras.avances.revisar'
    ]) ));
create policy recursos_presupuesto_rol_delete on public.recursos_presupuesto
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'presupuestos.presupuestos.crear', 'presupuestos.presupuestos.editar',
      'presupuestos.presupuestos.eliminar', 'presupuestos.presupuestos.revisar',
      'presupuestos.presupuestos.aprobar', 'presupuestos.presupuestos.configurar', 'obras.gestion.crear',
      'obras.gestion.editar', 'obras.gestion.eliminar', 'obras.gestion.enviar', 'obras.gestion.configurar',
      'obras.avances.crear', 'obras.avances.editar', 'obras.avances.eliminar', 'obras.avances.enviar',
      'obras.avances.revisar'
    ]) ));

-- reporte_maquinaria
create policy reporte_maquinaria_rol_insert on public.reporte_maquinaria
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'maquinaria.uso.crear', 'maquinaria.uso.editar', 'maquinaria.uso.eliminar',
      'maquinaria.inventario.crear', 'maquinaria.inventario.editar', 'maquinaria.inventario.eliminar',
      'maquinaria.inventario.revisar', 'maquinaria.inventario.configurar', 'obras.maquinaria.crear',
      'obras.maquinaria.editar', 'obras.maquinaria.eliminar', 'obras.maquinaria.enviar',
      'obras.maquinaria.configurar'
    ]) ));
create policy reporte_maquinaria_rol_update on public.reporte_maquinaria
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'maquinaria.uso.crear', 'maquinaria.uso.editar', 'maquinaria.uso.eliminar',
      'maquinaria.inventario.crear', 'maquinaria.inventario.editar', 'maquinaria.inventario.eliminar',
      'maquinaria.inventario.revisar', 'maquinaria.inventario.configurar', 'obras.maquinaria.crear',
      'obras.maquinaria.editar', 'obras.maquinaria.eliminar', 'obras.maquinaria.enviar',
      'obras.maquinaria.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'maquinaria.uso.crear', 'maquinaria.uso.editar', 'maquinaria.uso.eliminar',
      'maquinaria.inventario.crear', 'maquinaria.inventario.editar', 'maquinaria.inventario.eliminar',
      'maquinaria.inventario.revisar', 'maquinaria.inventario.configurar', 'obras.maquinaria.crear',
      'obras.maquinaria.editar', 'obras.maquinaria.eliminar', 'obras.maquinaria.enviar',
      'obras.maquinaria.configurar'
    ]) ));
create policy reporte_maquinaria_rol_delete on public.reporte_maquinaria
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'maquinaria.uso.crear', 'maquinaria.uso.editar', 'maquinaria.uso.eliminar',
      'maquinaria.inventario.crear', 'maquinaria.inventario.editar', 'maquinaria.inventario.eliminar',
      'maquinaria.inventario.revisar', 'maquinaria.inventario.configurar', 'obras.maquinaria.crear',
      'obras.maquinaria.editar', 'obras.maquinaria.eliminar', 'obras.maquinaria.enviar',
      'obras.maquinaria.configurar'
    ]) ));

-- rrhh_asignaciones_personal
create policy rrhh_asignaciones_personal_rol_select on public.rrhh_asignaciones_personal
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'rrhh.personal.ver', 'obras.personal.ver', 'rrhh.imputaciones.ver', 'rrhh.proyeccion.ver',
      'rrhh.estadisticas.ver', 'obras.gestion.ver', 'rrhh.personal.crear', 'rrhh.personal.editar',
      'rrhh.personal.eliminar', 'rrhh.personal.importar', 'rrhh.personal.configurar',
      'obras.personal.crear', 'obras.personal.editar', 'obras.personal.eliminar', 'obras.personal.enviar',
      'obras.personal.configurar'
    ]) ));
create policy rrhh_asignaciones_personal_rol_insert on public.rrhh_asignaciones_personal
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'rrhh.personal.crear', 'rrhh.personal.editar', 'rrhh.personal.eliminar', 'rrhh.personal.importar',
      'rrhh.personal.configurar', 'obras.personal.crear', 'obras.personal.editar',
      'obras.personal.eliminar', 'obras.personal.enviar', 'obras.personal.configurar'
    ]) ));
create policy rrhh_asignaciones_personal_rol_update on public.rrhh_asignaciones_personal
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'rrhh.personal.crear', 'rrhh.personal.editar', 'rrhh.personal.eliminar', 'rrhh.personal.importar',
      'rrhh.personal.configurar', 'obras.personal.crear', 'obras.personal.editar',
      'obras.personal.eliminar', 'obras.personal.enviar', 'obras.personal.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'rrhh.personal.crear', 'rrhh.personal.editar', 'rrhh.personal.eliminar', 'rrhh.personal.importar',
      'rrhh.personal.configurar', 'obras.personal.crear', 'obras.personal.editar',
      'obras.personal.eliminar', 'obras.personal.enviar', 'obras.personal.configurar'
    ]) ));
create policy rrhh_asignaciones_personal_rol_delete on public.rrhh_asignaciones_personal
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'rrhh.personal.crear', 'rrhh.personal.editar', 'rrhh.personal.eliminar', 'rrhh.personal.importar',
      'rrhh.personal.configurar', 'obras.personal.crear', 'obras.personal.editar',
      'obras.personal.eliminar', 'obras.personal.enviar', 'obras.personal.configurar'
    ]) ));

-- rrhh_centros_trabajo
create policy rrhh_centros_trabajo_rol_insert on public.rrhh_centros_trabajo
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'rrhh.personal.crear', 'rrhh.personal.editar', 'rrhh.personal.eliminar', 'rrhh.personal.importar',
      'rrhh.personal.configurar', 'obras.ficha.crear', 'obras.ficha.editar', 'obras.ficha.eliminar',
      'obras.ficha.configurar', 'facturacion.maestros.crear', 'facturacion.maestros.editar',
      'facturacion.maestros.eliminar', 'facturacion.maestros.configurar', 'admin.usuarios.crear',
      'admin.usuarios.editar', 'admin.usuarios.eliminar', 'admin.usuarios.enviar',
      'admin.usuarios.configurar', 'admin.permisos.editar', 'admin.permisos.enviar',
      'admin.permisos.configurar'
    ]) ));
create policy rrhh_centros_trabajo_rol_update on public.rrhh_centros_trabajo
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'rrhh.personal.crear', 'rrhh.personal.editar', 'rrhh.personal.eliminar', 'rrhh.personal.importar',
      'rrhh.personal.configurar', 'obras.ficha.crear', 'obras.ficha.editar', 'obras.ficha.eliminar',
      'obras.ficha.configurar', 'facturacion.maestros.crear', 'facturacion.maestros.editar',
      'facturacion.maestros.eliminar', 'facturacion.maestros.configurar', 'admin.usuarios.crear',
      'admin.usuarios.editar', 'admin.usuarios.eliminar', 'admin.usuarios.enviar',
      'admin.usuarios.configurar', 'admin.permisos.editar', 'admin.permisos.enviar',
      'admin.permisos.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'rrhh.personal.crear', 'rrhh.personal.editar', 'rrhh.personal.eliminar', 'rrhh.personal.importar',
      'rrhh.personal.configurar', 'obras.ficha.crear', 'obras.ficha.editar', 'obras.ficha.eliminar',
      'obras.ficha.configurar', 'facturacion.maestros.crear', 'facturacion.maestros.editar',
      'facturacion.maestros.eliminar', 'facturacion.maestros.configurar', 'admin.usuarios.crear',
      'admin.usuarios.editar', 'admin.usuarios.eliminar', 'admin.usuarios.enviar',
      'admin.usuarios.configurar', 'admin.permisos.editar', 'admin.permisos.enviar',
      'admin.permisos.configurar'
    ]) ));
create policy rrhh_centros_trabajo_rol_delete on public.rrhh_centros_trabajo
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'rrhh.personal.crear', 'rrhh.personal.editar', 'rrhh.personal.eliminar', 'rrhh.personal.importar',
      'rrhh.personal.configurar', 'obras.ficha.crear', 'obras.ficha.editar', 'obras.ficha.eliminar',
      'obras.ficha.configurar', 'facturacion.maestros.crear', 'facturacion.maestros.editar',
      'facturacion.maestros.eliminar', 'facturacion.maestros.configurar', 'admin.usuarios.crear',
      'admin.usuarios.editar', 'admin.usuarios.eliminar', 'admin.usuarios.enviar',
      'admin.usuarios.configurar', 'admin.permisos.editar', 'admin.permisos.enviar',
      'admin.permisos.configurar'
    ]) ));

-- rrhh_documentos_trabajadores
create policy rrhh_documentos_trabajadores_rol_select on public.rrhh_documentos_trabajadores
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'rrhh.personal.ver', 'obras.personal.ver', 'acreditaciones.subcontratos.ver', 'obras.prevencion.ver',
      'rrhh.personal.crear', 'rrhh.personal.editar', 'rrhh.personal.eliminar', 'rrhh.personal.importar',
      'rrhh.personal.configurar', 'obras.personal.crear', 'obras.personal.editar',
      'obras.personal.eliminar', 'obras.personal.enviar', 'obras.personal.configurar'
    ]) ));
create policy rrhh_documentos_trabajadores_rol_insert on public.rrhh_documentos_trabajadores
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'rrhh.personal.crear', 'rrhh.personal.editar', 'rrhh.personal.eliminar', 'rrhh.personal.importar',
      'rrhh.personal.configurar', 'obras.personal.crear', 'obras.personal.editar',
      'obras.personal.eliminar', 'obras.personal.enviar', 'obras.personal.configurar'
    ]) ));
create policy rrhh_documentos_trabajadores_rol_update on public.rrhh_documentos_trabajadores
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'rrhh.personal.crear', 'rrhh.personal.editar', 'rrhh.personal.eliminar', 'rrhh.personal.importar',
      'rrhh.personal.configurar', 'obras.personal.crear', 'obras.personal.editar',
      'obras.personal.eliminar', 'obras.personal.enviar', 'obras.personal.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'rrhh.personal.crear', 'rrhh.personal.editar', 'rrhh.personal.eliminar', 'rrhh.personal.importar',
      'rrhh.personal.configurar', 'obras.personal.crear', 'obras.personal.editar',
      'obras.personal.eliminar', 'obras.personal.enviar', 'obras.personal.configurar'
    ]) ));
create policy rrhh_documentos_trabajadores_rol_delete on public.rrhh_documentos_trabajadores
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'rrhh.personal.crear', 'rrhh.personal.editar', 'rrhh.personal.eliminar', 'rrhh.personal.importar',
      'rrhh.personal.configurar', 'obras.personal.crear', 'obras.personal.editar',
      'obras.personal.eliminar', 'obras.personal.enviar', 'obras.personal.configurar'
    ]) ));

-- rrhh_formatos_documentos
create policy rrhh_formatos_documentos_rol_select on public.rrhh_formatos_documentos
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'rrhh.personal.ver', 'rrhh.estadisticas.ver', 'rrhh.personal.crear', 'rrhh.personal.editar',
      'rrhh.personal.eliminar', 'rrhh.personal.importar', 'rrhh.personal.configurar'
    ]) ));
create policy rrhh_formatos_documentos_rol_insert on public.rrhh_formatos_documentos
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'rrhh.personal.crear', 'rrhh.personal.editar', 'rrhh.personal.eliminar', 'rrhh.personal.importar',
      'rrhh.personal.configurar'
    ]) ));
create policy rrhh_formatos_documentos_rol_update on public.rrhh_formatos_documentos
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'rrhh.personal.crear', 'rrhh.personal.editar', 'rrhh.personal.eliminar', 'rrhh.personal.importar',
      'rrhh.personal.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'rrhh.personal.crear', 'rrhh.personal.editar', 'rrhh.personal.eliminar', 'rrhh.personal.importar',
      'rrhh.personal.configurar'
    ]) ));
create policy rrhh_formatos_documentos_rol_delete on public.rrhh_formatos_documentos
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'rrhh.personal.crear', 'rrhh.personal.editar', 'rrhh.personal.eliminar', 'rrhh.personal.importar',
      'rrhh.personal.configurar'
    ]) ));

-- rrhh_nomina_items
create policy rrhh_nomina_items_rol_select on public.rrhh_nomina_items
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'rrhh.imputaciones.ver', 'rrhh.personal.ver', 'rrhh.proyeccion.ver', 'rrhh.estadisticas.ver',
      'obras.sueldos.ver', 'rrhh.imputaciones.editar', 'rrhh.imputaciones.aprobar', 'rrhh.personal.crear',
      'rrhh.personal.editar', 'rrhh.personal.eliminar', 'rrhh.personal.importar',
      'rrhh.personal.configurar'
    ]) ));
create policy rrhh_nomina_items_rol_insert on public.rrhh_nomina_items
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'rrhh.imputaciones.editar', 'rrhh.imputaciones.aprobar', 'rrhh.personal.crear',
      'rrhh.personal.editar', 'rrhh.personal.eliminar', 'rrhh.personal.importar',
      'rrhh.personal.configurar'
    ]) ));
create policy rrhh_nomina_items_rol_update on public.rrhh_nomina_items
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'rrhh.imputaciones.editar', 'rrhh.imputaciones.aprobar', 'rrhh.personal.crear',
      'rrhh.personal.editar', 'rrhh.personal.eliminar', 'rrhh.personal.importar',
      'rrhh.personal.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'rrhh.imputaciones.editar', 'rrhh.imputaciones.aprobar', 'rrhh.personal.crear',
      'rrhh.personal.editar', 'rrhh.personal.eliminar', 'rrhh.personal.importar',
      'rrhh.personal.configurar'
    ]) ));
create policy rrhh_nomina_items_rol_delete on public.rrhh_nomina_items
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'rrhh.imputaciones.editar', 'rrhh.imputaciones.aprobar', 'rrhh.personal.crear',
      'rrhh.personal.editar', 'rrhh.personal.eliminar', 'rrhh.personal.importar',
      'rrhh.personal.configurar'
    ]) ));

-- rrhh_nominas_mensuales
create policy rrhh_nominas_mensuales_rol_select on public.rrhh_nominas_mensuales
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'rrhh.imputaciones.ver', 'rrhh.personal.ver', 'rrhh.proyeccion.ver', 'rrhh.estadisticas.ver',
      'obras.sueldos.ver', 'rrhh.imputaciones.editar', 'rrhh.imputaciones.aprobar', 'rrhh.personal.crear',
      'rrhh.personal.editar', 'rrhh.personal.eliminar', 'rrhh.personal.importar',
      'rrhh.personal.configurar'
    ]) ));
create policy rrhh_nominas_mensuales_rol_insert on public.rrhh_nominas_mensuales
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'rrhh.imputaciones.editar', 'rrhh.imputaciones.aprobar', 'rrhh.personal.crear',
      'rrhh.personal.editar', 'rrhh.personal.eliminar', 'rrhh.personal.importar',
      'rrhh.personal.configurar'
    ]) ));
create policy rrhh_nominas_mensuales_rol_update on public.rrhh_nominas_mensuales
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'rrhh.imputaciones.editar', 'rrhh.imputaciones.aprobar', 'rrhh.personal.crear',
      'rrhh.personal.editar', 'rrhh.personal.eliminar', 'rrhh.personal.importar',
      'rrhh.personal.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'rrhh.imputaciones.editar', 'rrhh.imputaciones.aprobar', 'rrhh.personal.crear',
      'rrhh.personal.editar', 'rrhh.personal.eliminar', 'rrhh.personal.importar',
      'rrhh.personal.configurar'
    ]) ));
create policy rrhh_nominas_mensuales_rol_delete on public.rrhh_nominas_mensuales
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'rrhh.imputaciones.editar', 'rrhh.imputaciones.aprobar', 'rrhh.personal.crear',
      'rrhh.personal.editar', 'rrhh.personal.eliminar', 'rrhh.personal.importar',
      'rrhh.personal.configurar'
    ]) ));

-- rrhh_proyecciones_dotacion
create policy rrhh_proyecciones_dotacion_rol_select on public.rrhh_proyecciones_dotacion
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'rrhh.proyeccion.ver', 'rrhh.imputaciones.ver', 'rrhh.personal.ver', 'rrhh.estadisticas.ver',
      'obras.personal.ver', 'obras.gestion.ver', 'admin.usuarios.ver', 'admin.permisos.ver',
      'rrhh.proyeccion.crear', 'rrhh.proyeccion.editar', 'rrhh.proyeccion.eliminar',
      'rrhh.proyeccion.configurar'
    ]) ));
create policy rrhh_proyecciones_dotacion_rol_insert on public.rrhh_proyecciones_dotacion
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'rrhh.proyeccion.crear', 'rrhh.proyeccion.editar', 'rrhh.proyeccion.eliminar',
      'rrhh.proyeccion.configurar'
    ]) ));
create policy rrhh_proyecciones_dotacion_rol_update on public.rrhh_proyecciones_dotacion
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'rrhh.proyeccion.crear', 'rrhh.proyeccion.editar', 'rrhh.proyeccion.eliminar',
      'rrhh.proyeccion.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'rrhh.proyeccion.crear', 'rrhh.proyeccion.editar', 'rrhh.proyeccion.eliminar',
      'rrhh.proyeccion.configurar'
    ]) ));
create policy rrhh_proyecciones_dotacion_rol_delete on public.rrhh_proyecciones_dotacion
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'rrhh.proyeccion.crear', 'rrhh.proyeccion.editar', 'rrhh.proyeccion.eliminar',
      'rrhh.proyeccion.configurar'
    ]) ));

-- subcontrato_contrato_items
create policy subcontrato_contrato_items_rol_select on public.subcontrato_contrato_items
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.subcontratos.ver', 'acreditaciones.subcontratos.ver', 'obras.estados_pago.ver',
      'obras.gestion.ver', 'obras.subcontratos.crear', 'obras.subcontratos.editar',
      'obras.subcontratos.eliminar', 'obras.subcontratos.enviar', 'obras.subcontratos.revisar',
      'obras.subcontratos.aprobar', 'obras.subcontratos.configurar'
    ]) ));
create policy subcontrato_contrato_items_rol_insert on public.subcontrato_contrato_items
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.subcontratos.crear', 'obras.subcontratos.editar', 'obras.subcontratos.eliminar',
      'obras.subcontratos.enviar', 'obras.subcontratos.revisar', 'obras.subcontratos.aprobar',
      'obras.subcontratos.configurar'
    ]) ));
create policy subcontrato_contrato_items_rol_update on public.subcontrato_contrato_items
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.subcontratos.crear', 'obras.subcontratos.editar', 'obras.subcontratos.eliminar',
      'obras.subcontratos.enviar', 'obras.subcontratos.revisar', 'obras.subcontratos.aprobar',
      'obras.subcontratos.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.subcontratos.crear', 'obras.subcontratos.editar', 'obras.subcontratos.eliminar',
      'obras.subcontratos.enviar', 'obras.subcontratos.revisar', 'obras.subcontratos.aprobar',
      'obras.subcontratos.configurar'
    ]) ));
create policy subcontrato_contrato_items_rol_delete on public.subcontrato_contrato_items
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.subcontratos.crear', 'obras.subcontratos.editar', 'obras.subcontratos.eliminar',
      'obras.subcontratos.enviar', 'obras.subcontratos.revisar', 'obras.subcontratos.aprobar',
      'obras.subcontratos.configurar'
    ]) ));

-- subcontrato_contratos
create policy subcontrato_contratos_rol_select on public.subcontrato_contratos
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.subcontratos.ver', 'acreditaciones.subcontratos.ver', 'obras.estados_pago.ver',
      'obras.gestion.ver', 'obras.subcontratos.crear', 'obras.subcontratos.editar',
      'obras.subcontratos.eliminar', 'obras.subcontratos.enviar', 'obras.subcontratos.revisar',
      'obras.subcontratos.aprobar', 'obras.subcontratos.configurar'
    ]) ));
create policy subcontrato_contratos_rol_insert on public.subcontrato_contratos
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.subcontratos.crear', 'obras.subcontratos.editar', 'obras.subcontratos.eliminar',
      'obras.subcontratos.enviar', 'obras.subcontratos.revisar', 'obras.subcontratos.aprobar',
      'obras.subcontratos.configurar'
    ]) ));
create policy subcontrato_contratos_rol_update on public.subcontrato_contratos
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.subcontratos.crear', 'obras.subcontratos.editar', 'obras.subcontratos.eliminar',
      'obras.subcontratos.enviar', 'obras.subcontratos.revisar', 'obras.subcontratos.aprobar',
      'obras.subcontratos.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.subcontratos.crear', 'obras.subcontratos.editar', 'obras.subcontratos.eliminar',
      'obras.subcontratos.enviar', 'obras.subcontratos.revisar', 'obras.subcontratos.aprobar',
      'obras.subcontratos.configurar'
    ]) ));
create policy subcontrato_contratos_rol_delete on public.subcontrato_contratos
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.subcontratos.crear', 'obras.subcontratos.editar', 'obras.subcontratos.eliminar',
      'obras.subcontratos.enviar', 'obras.subcontratos.revisar', 'obras.subcontratos.aprobar',
      'obras.subcontratos.configurar'
    ]) ));

-- subcontrato_operacion_perfiles
create policy subcontrato_operacion_perfiles_rol_select on public.subcontrato_operacion_perfiles
  as restrictive for select to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.subcontratos.ver', 'acreditaciones.subcontratos.ver', 'obras.estados_pago.ver',
      'obras.gestion.ver', 'obras.subcontratos.crear', 'obras.subcontratos.editar',
      'obras.subcontratos.eliminar', 'obras.subcontratos.enviar', 'obras.subcontratos.revisar',
      'obras.subcontratos.aprobar', 'obras.subcontratos.configurar'
    ]) ));
create policy subcontrato_operacion_perfiles_rol_insert on public.subcontrato_operacion_perfiles
  as restrictive for insert to authenticated
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.subcontratos.crear', 'obras.subcontratos.editar', 'obras.subcontratos.eliminar',
      'obras.subcontratos.enviar', 'obras.subcontratos.revisar', 'obras.subcontratos.aprobar',
      'obras.subcontratos.configurar'
    ]) ));
create policy subcontrato_operacion_perfiles_rol_update on public.subcontrato_operacion_perfiles
  as restrictive for update to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.subcontratos.crear', 'obras.subcontratos.editar', 'obras.subcontratos.eliminar',
      'obras.subcontratos.enviar', 'obras.subcontratos.revisar', 'obras.subcontratos.aprobar',
      'obras.subcontratos.configurar'
    ]) ))
  with check (( select private.obraxis_tiene_permiso(array[
      'obras.subcontratos.crear', 'obras.subcontratos.editar', 'obras.subcontratos.eliminar',
      'obras.subcontratos.enviar', 'obras.subcontratos.revisar', 'obras.subcontratos.aprobar',
      'obras.subcontratos.configurar'
    ]) ));
create policy subcontrato_operacion_perfiles_rol_delete on public.subcontrato_operacion_perfiles
  as restrictive for delete to authenticated
  using (( select private.obraxis_tiene_permiso(array[
      'obras.subcontratos.crear', 'obras.subcontratos.editar', 'obras.subcontratos.eliminar',
      'obras.subcontratos.enviar', 'obras.subcontratos.revisar', 'obras.subcontratos.aprobar',
      'obras.subcontratos.configurar'
    ]) ));

-- bitacora_eventos_obra: todos registran eventos, pero sólo un administrador puede
-- corregir o borrar la bitácora.
create policy bitacora_eventos_obra_rol_update on public.bitacora_eventos_obra
  as restrictive for update to authenticated
  using (( select private.obraxis_actor_can_manage_company(bitacora_eventos_obra.empresa) ))
  with check (( select private.obraxis_actor_can_manage_company(bitacora_eventos_obra.empresa) ));
create policy bitacora_eventos_obra_rol_delete on public.bitacora_eventos_obra
  as restrictive for delete to authenticated
  using (( select private.obraxis_actor_can_manage_company(bitacora_eventos_obra.empresa) ));

-- Archivos: mismos permisos que las tablas a las que pertenecen.
create policy rrhh_documentos_rol_select on storage.objects
  as restrictive for select to authenticated
  using ((bucket_id <> 'rrhh-documentos') or ( select private.obraxis_tiene_permiso(array[
      'rrhh.personal.ver', 'obras.personal.ver', 'acreditaciones.subcontratos.ver', 'obras.prevencion.ver',
      'rrhh.personal.crear', 'rrhh.personal.editar', 'rrhh.personal.eliminar', 'rrhh.personal.importar',
      'rrhh.personal.configurar', 'obras.personal.crear', 'obras.personal.editar',
      'obras.personal.eliminar', 'obras.personal.enviar', 'obras.personal.configurar'
    ]) ));
create policy rrhh_documentos_rol_insert on storage.objects
  as restrictive for insert to authenticated
  with check ((bucket_id <> 'rrhh-documentos') or ( select private.obraxis_tiene_permiso(array[
      'rrhh.personal.crear', 'rrhh.personal.editar', 'rrhh.personal.eliminar', 'rrhh.personal.importar',
      'rrhh.personal.configurar', 'obras.personal.crear', 'obras.personal.editar',
      'obras.personal.eliminar', 'obras.personal.enviar', 'obras.personal.configurar'
    ]) ));
create policy rrhh_documentos_rol_delete on storage.objects
  as restrictive for delete to authenticated
  using ((bucket_id <> 'rrhh-documentos') or ( select private.obraxis_tiene_permiso(array[
      'rrhh.personal.crear', 'rrhh.personal.editar', 'rrhh.personal.eliminar', 'rrhh.personal.importar',
      'rrhh.personal.configurar', 'obras.personal.crear', 'obras.personal.editar',
      'obras.personal.eliminar', 'obras.personal.enviar', 'obras.personal.configurar'
    ]) ));
create policy rendiciones_rol_select on storage.objects
  as restrictive for select to authenticated
  using ((bucket_id <> 'rendiciones') or ( select private.obraxis_tiene_permiso(array[
      'gastos.rendiciones.ver', 'gastos.rendiciones.crear', 'gastos.rendiciones.editar',
      'gastos.rendiciones.eliminar', 'gastos.rendiciones.enviar', 'gastos.rendiciones.revisar',
      'gastos.rendiciones.aprobar', 'gastos.rendiciones.configurar'
    ]) ));
create policy rendiciones_rol_insert on storage.objects
  as restrictive for insert to authenticated
  with check ((bucket_id <> 'rendiciones') or ( select private.obraxis_tiene_permiso(array[
      'gastos.rendiciones.crear', 'gastos.rendiciones.editar', 'gastos.rendiciones.eliminar',
      'gastos.rendiciones.enviar', 'gastos.rendiciones.revisar', 'gastos.rendiciones.aprobar',
      'gastos.rendiciones.configurar'
    ]) ));
create policy rendiciones_rol_delete on storage.objects
  as restrictive for delete to authenticated
  using ((bucket_id <> 'rendiciones') or ( select private.obraxis_tiene_permiso(array[
      'gastos.rendiciones.crear', 'gastos.rendiciones.editar', 'gastos.rendiciones.eliminar',
      'gastos.rendiciones.enviar', 'gastos.rendiciones.revisar', 'gastos.rendiciones.aprobar',
      'gastos.rendiciones.configurar'
    ]) ));
create policy calidad_adjuntos_rol_select on storage.objects
  as restrictive for select to authenticated
  using ((bucket_id <> 'calidad-adjuntos') or ( select private.obraxis_tiene_permiso(array[
      'obras.calidad.ver', 'obras.estados_pago.ver', 'obras.gestion.ver', 'obras.avances.ver',
      'obras.libro_obra.ver', 'admin.usuarios.ver', 'admin.permisos.ver', 'obras.calidad.crear',
      'obras.calidad.editar', 'obras.calidad.eliminar', 'obras.calidad.enviar', 'obras.calidad.revisar',
      'obras.calidad.aprobar', 'obras.calidad.configurar'
    ]) ));
create policy calidad_adjuntos_rol_insert on storage.objects
  as restrictive for insert to authenticated
  with check ((bucket_id <> 'calidad-adjuntos') or ( select private.obraxis_tiene_permiso(array[
      'obras.calidad.crear', 'obras.calidad.editar', 'obras.calidad.eliminar', 'obras.calidad.enviar',
      'obras.calidad.revisar', 'obras.calidad.aprobar', 'obras.calidad.configurar'
    ]) ));
create policy calidad_adjuntos_rol_delete on storage.objects
  as restrictive for delete to authenticated
  using ((bucket_id <> 'calidad-adjuntos') or ( select private.obraxis_tiene_permiso(array[
      'obras.calidad.crear', 'obras.calidad.editar', 'obras.calidad.eliminar', 'obras.calidad.enviar',
      'obras.calidad.revisar', 'obras.calidad.aprobar', 'obras.calidad.configurar'
    ]) ));
