-- Capa de rol para las tablas que quedaron sólo con la regla de empresa.
--
-- El cierre de acceso directo (20261220002227) no incluyó Gestión del Mandante
-- ni la configuración de correos: cualquier usuario de la empresa podía leer y
-- modificar esas tablas consultando la base, sin tener el módulo.
--
--   * mandante_*: leer exige `ver` en un menú de Gestión del Mandante; escribir
--     exige un permiso de escritura en esos menús.
--   * config_correos: la lectura sigue abierta a la empresa (la usan los avisos
--     de varias pantallas); escribir exige un permiso de escritura en Panel de
--     control (usuarios, permisos) o en Prevención, que son las dos pantallas
--     que la editan.
--
-- Revertir: drop policy de las reglas `<tabla>_rol_*` de estas tablas.

create or replace function pg_temp.obraxis_catalogo() returns jsonb language sql immutable as $cat$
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
create or replace function pg_temp.obraxis_condicion(p_ver text, p_escribir text) returns text language sql stable as $f$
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

-- >>> rol mandante y correos: reglas
do $$
declare
  fila text;
  p text[];
  c text;
begin
  -- tabla|menús que leen ("-" = sin regla de lectura)|menús que escriben
  foreach fila in array array[
    'mandante_proyectos|mandante.proyectos,mandante.contratos,mandante.acreditaciones|mandante.proyectos,mandante.contratos,mandante.acreditaciones',
    'mandante_contratos|mandante.proyectos,mandante.contratos,mandante.acreditaciones|mandante.proyectos,mandante.contratos,mandante.acreditaciones',
    'mandante_acreditaciones|mandante.proyectos,mandante.contratos,mandante.acreditaciones|mandante.proyectos,mandante.contratos,mandante.acreditaciones',
    'mandante_adjuntos|mandante.proyectos,mandante.contratos,mandante.acreditaciones|mandante.proyectos,mandante.contratos,mandante.acreditaciones',
    'mandante_control_partidas|mandante.proyectos,mandante.contratos,mandante.acreditaciones|mandante.proyectos,mandante.contratos,mandante.acreditaciones',
    'mandante_entrega_acciones|mandante.proyectos,mandante.contratos,mandante.acreditaciones|mandante.proyectos,mandante.contratos,mandante.acreditaciones',
    'mandante_entregas|mandante.proyectos,mandante.contratos,mandante.acreditaciones|mandante.proyectos,mandante.contratos,mandante.acreditaciones',
    'mandante_eventos|mandante.proyectos,mandante.contratos,mandante.acreditaciones|mandante.proyectos,mandante.contratos,mandante.acreditaciones',
    'mandante_informes_config|mandante.proyectos,mandante.contratos,mandante.acreditaciones|mandante.proyectos,mandante.contratos,mandante.acreditaciones',
    'mandante_informes_historial|mandante.proyectos,mandante.contratos,mandante.acreditaciones|mandante.proyectos,mandante.contratos,mandante.acreditaciones',
    'mandante_integraciones|mandante.proyectos,mandante.contratos,mandante.acreditaciones|mandante.proyectos,mandante.contratos,mandante.acreditaciones',
    'mandante_obligaciones|mandante.proyectos,mandante.contratos,mandante.acreditaciones|mandante.proyectos,mandante.contratos,mandante.acreditaciones',
    'mandante_plantillas_entrega|mandante.proyectos,mandante.contratos,mandante.acreditaciones|mandante.proyectos,mandante.contratos,mandante.acreditaciones',
    'config_correos|-|admin.usuarios,admin.permisos,prevencion.registros,prevencion.procedimientos'
  ] loop
    p := string_to_array(fila, '|');
    if to_regclass('public.' || p[1]) is null then
      continue;
    end if;
    execute format('drop policy if exists %I on public.%I', p[1] || '_rol_select', p[1]);
    execute format('drop policy if exists %I on public.%I', p[1] || '_rol_insert', p[1]);
    execute format('drop policy if exists %I on public.%I', p[1] || '_rol_update', p[1]);
    execute format('drop policy if exists %I on public.%I', p[1] || '_rol_delete', p[1]);
    if p[2] <> '-' then
      execute format('create policy %I on public.%I as restrictive for select to authenticated using (%s)',
        p[1] || '_rol_select', p[1], pg_temp.obraxis_condicion(p[2], p[3]));
    end if;
    c := pg_temp.obraxis_condicion('', p[3]);
    execute format('create policy %I on public.%I as restrictive for insert to authenticated with check (%s)',
      p[1] || '_rol_insert', p[1], c);
    execute format('create policy %I on public.%I as restrictive for update to authenticated using (%s) with check (%s)',
      p[1] || '_rol_update', p[1], c, c);
    execute format('create policy %I on public.%I as restrictive for delete to authenticated using (%s)',
      p[1] || '_rol_delete', p[1], c);
  end loop;
end $$;
-- <<< rol mandante y correos: reglas
