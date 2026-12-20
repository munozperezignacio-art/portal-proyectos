-- Alcance por obra asignada.
--
-- Cada usuario tiene en usuarios.obras las obras que puede abrir ("todas" o una
-- lista de nombres). Hasta ahora sólo la pantalla de Obras aplicaba esa lista: la
-- base separaba por empresa y por permisos del rol, pero no por obra, así que con
-- la sesión del navegador se podían leer o modificar datos de obras no asignadas.
--
-- Esta migración agrega reglas RESTRICTIVAS (se suman a las de empresa y de rol):
-- una fila ligada a una obra que el usuario no tiene asignada queda fuera de su
-- alcance. Las filas sin obra, o con un texto que no es una obra de la empresa
-- ("Sin asignar", "Taller"), siguen a cargo de las reglas de empresa y de rol.
--
-- Los módulos de empresa (RRHH, Facturación, Presupuestos, Bodega, Acreditaciones,
-- Administración) trabajan con todas las obras en sus pantallas, así que quien
-- tiene permiso en uno de esos menús conserva el acceso a las tablas que ese
-- menú muestra. La lista por tabla está en docs/seguridad/acceso-directo.md.

-- >>> alcance por obra: funciones
-- Obras de la empresa del usuario que NO tiene asignadas, en minúsculas. Vacío
-- para "todas" y para el superusuario. Sin sesión o sin usuario devuelve todas
-- las obras: nada ligado a una obra queda visible.
create or replace function private.obraxis_obras_ajenas() returns text[]
language sql stable security definer set search_path to '' as $$
  select coalesce(array_agg(distinct lower(btrim(o.nombre))), '{}'::text[])
    from public.obras o
   where btrim(coalesce(o.nombre, '')) <> ''
     and not exists (
       select 1
         from (select u.empresa, u.rol, u.rol_base, u.obras
                 from public.usuarios u
                where u.auth_user_id = (select auth.uid())
                  and private.obraxis_session_enabled()
                order by u.id limit 1) a
        where (a.empresa = 'Obraxis' and lower(coalesce(a.rol_base, a.rol, '')) in ('superusuario', 'superadmin'))
           or lower(coalesce(a.rol, '')) = 'superusuario'
           or a.empresa is distinct from o.empresa
           or exists (select 1 from unnest(string_to_array(coalesce(a.obras, ''), ',')) w
                       where lower(btrim(w)) in ('todas', lower(btrim(o.nombre)))))
$$;

create or replace function private.obraxis_obras_ajenas_ids() returns bigint[]
language sql stable security definer set search_path to '' as $$
  select coalesce(array_agg(o.id::bigint), '{}'::bigint[])
    from public.obras o
   where lower(btrim(coalesce(o.nombre, ''))) = any (private.obraxis_obras_ajenas())
     and exists (select 1 from public.usuarios u
                  where u.auth_user_id = (select auth.uid()) and u.empresa = o.empresa)
$$;

-- Para funciones que reciben la obra por parámetro: rechaza una obra no asignada,
-- salvo que el usuario trabaje con todas las obras desde un módulo de empresa.
create or replace function private.obraxis_exigir_obra(p_obra bigint, p_modulo_empresa boolean) returns void
language plpgsql stable security definer set search_path to '' as $$
begin
  if p_obra is null or not (p_obra = any (private.obraxis_obras_ajenas_ids())) then return; end if;
  if coalesce(p_modulo_empresa, false) then return; end if;
  raise exception 'La obra no está asignada a tu usuario.' using errcode = '42501';
end $$;
-- Búsquedas de una obra por nombre o id para disparadores que se ejecutan con la
-- sesión del usuario: deben seguir resolviendo cualquier obra de la empresa
-- aunque la ficha ya no sea visible para él.
create or replace function private.obraxis_obra_id(p_empresa text, p_nombre text) returns integer
language sql stable security definer set search_path to '' as $$
  select o.id from public.obras o where o.empresa = p_empresa and o.nombre = p_nombre order by o.id limit 1
$$;

create or replace function private.obraxis_obra_nombre(p_empresa text, p_id bigint) returns text
language sql stable security definer set search_path to '' as $$
  select o.nombre from public.obras o where o.empresa = p_empresa and o.id = p_id
$$;
-- <<< alcance por obra: funciones

revoke all on function private.obraxis_obras_ajenas() from public, anon;
revoke all on function private.obraxis_obras_ajenas_ids() from public, anon;
revoke all on function private.obraxis_exigir_obra(bigint, boolean) from public, anon;
grant execute on function private.obraxis_obras_ajenas() to authenticated, service_role;
grant execute on function private.obraxis_obras_ajenas_ids() to authenticated, service_role;
grant execute on function private.obraxis_exigir_obra(bigint, boolean) to authenticated, service_role;
revoke all on function private.obraxis_obra_id(text, text) from public, anon;
revoke all on function private.obraxis_obra_nombre(text, bigint) from public, anon;
grant execute on function private.obraxis_obra_id(text, text) to authenticated, service_role;
grant execute on function private.obraxis_obra_nombre(text, bigint) to authenticated, service_role;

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

-- >>> alcance por obra: reglas
do $$
declare
  fila text;
  p text[];
  propia text;
  leer text;
  escribir text;
  admin constant text := 'admin.usuarios,admin.permisos';
begin
  -- tabla|columna de la obra|n = nombre, i = id|menús de empresa que leen|menús de empresa que escriben|permisos sueltos que también leen
  foreach fila in array array[
    -- La ficha de la obra la listan casi todos los módulos de empresa en sus selectores.
    'obras|nombre|n|presupuestos.presupuestos,rrhh.imputaciones,rrhh.personal,rrhh.proyeccion,rrhh.estadisticas,maquinaria.inventario,maquinaria.arriendos,maquinaria.uso,maquinaria.fallas,maquinaria.mantenimiento,maquinaria.reservas,maquinaria.asignaciones,maquinaria.estadisticas,bodega.inventario,bodega.estadisticas,prevencion.registros,prevencion.procedimientos,prevencion.estadisticas,acreditaciones.subcontratos,formularios.formularios,facturacion.documentos,facturacion.compras,facturacion.ventas,facturacion.maestros,facturacion.tributario,gastos.rendiciones,clientes.portales,mandante.proyectos,mandante.contratos,mandante.acreditaciones|facturacion.documentos,facturacion.compras,facturacion.ventas,facturacion.maestros,facturacion.tributario|maquinaria.enex.importar,maquinaria.enex.editar,maquinaria.enex.enviar',
    'acreditaciones_internas|obra_nombre|n|acreditaciones.subcontratos,rrhh.personal|acreditaciones.subcontratos',
    'acreditaciones_proveedores|obra_asociada|n|acreditaciones.subcontratos|acreditaciones.subcontratos',
    'acreditaciones_subcontratos|obra_asociada|n|acreditaciones.subcontratos|acreditaciones.subcontratos',
    'acreditaciones_resumen_obra|obra_nombre|n|acreditaciones.subcontratos|acreditaciones.subcontratos',
    'asistencia_personal|obra_nombre|n|rrhh.personal,rrhh.imputaciones,rrhh.proyeccion,rrhh.estadisticas|rrhh.personal',
    'avances_produccion_partidas|obra_nombre|n||',
    'bitacora_eventos_obra|obra_nombre|n||',
    'calidad_no_conformidades|obra_nombre|n||',
    'calidad_pac|obra_nombre|n||',
    'calidad_rdi|obra_nombre|n||',
    'calidad_recepciones_partidas|obra_nombre|n||',
    'condiciones_pago_obra|obra_nombre|n|facturacion.documentos,facturacion.compras,facturacion.ventas,facturacion.maestros,facturacion.tributario|facturacion.documentos,facturacion.compras,facturacion.ventas,facturacion.maestros,facturacion.tributario',
    'copiloto_obra_consultas|obra_nombre|n||',
    'costos_reales_obra|obra_nombre|n|facturacion.documentos,facturacion.compras,facturacion.ventas,facturacion.maestros,facturacion.tributario,gastos.rendiciones,presupuestos.presupuestos|facturacion.compras,gastos.rendiciones',
    'estados_pago_obra|obra_nombre|n|facturacion.documentos,facturacion.compras,facturacion.ventas,facturacion.maestros,facturacion.tributario|facturacion.documentos,facturacion.compras,facturacion.ventas,facturacion.maestros,facturacion.tributario',
    'facturacion_documentos|obra_nombre|n|facturacion.documentos,facturacion.compras,facturacion.ventas,facturacion.maestros,facturacion.tributario|facturacion.documentos,facturacion.compras,facturacion.ventas,facturacion.maestros,facturacion.tributario',
    'inventario_materiales|obra_nombre|n|bodega.inventario|bodega.inventario',
    'last_planner_recursos|obra_nombre|n||',
    'last_planner_compromisos|obra_id|i||',
    'libro_obra_digital|obra_nombre|n||',
    'obra_cuadrillas|obra_nombre|n||',
    'obra_presupuestos|obra_nombre|n|presupuestos.presupuestos|presupuestos.presupuestos',
    'partidas_obra|obra_nombre|n|presupuestos.presupuestos|presupuestos.presupuestos',
    'predicciones_obra_historial|obra_nombre|n||',
    'rrhh_asignaciones_personal|obra_nombre|n|rrhh.personal,rrhh.imputaciones,rrhh.proyeccion,rrhh.estadisticas|rrhh.personal',
    'rrhh_nomina_items|obra_nombre|n|rrhh.personal,rrhh.imputaciones,rrhh.proyeccion,rrhh.estadisticas|rrhh.imputaciones,rrhh.personal',
    'rrhh_proyecciones_dotacion|obra_nombre|n|rrhh.personal,rrhh.imputaciones,rrhh.proyeccion,rrhh.estadisticas|rrhh.proyeccion',
    'subcontrato_contratos|obra_nombre|n|acreditaciones.subcontratos|',
    'subcontrato_asistencia|obra_nombre|n|acreditaciones.subcontratos|',
    'subcontrato_avances|obra_nombre|n|acreditaciones.subcontratos|',
    'subcontrato_estados_pago|obra_nombre|n|acreditaciones.subcontratos|',
    'subcontrato_ep_requisitos|obra_nombre|n|acreditaciones.subcontratos|',
    'subcontrato_operacion_perfiles|obra_id|i||',
    'obra_costos_proyectados|obra_id|i||',
    'obra_dias_sin_trabajo|obra_id|i||',
    'obra_jornadas_historial|obra_id|i|rrhh.personal,rrhh.imputaciones|',
    'obra_liquidaciones|obra_id|i||',
    'obra_liquidaciones_partidas|obra_id|i||',
    'obra_trello_vinculos|obra_id|i||'
  ] loop
    p := string_to_array(fila, '|');
    propia := case p[3]
      when 'n' then format('not (lower(btrim(coalesce(%I, ''''))) = any ((select private.obraxis_obras_ajenas())::text[]))', p[2])
      else format('(%1$I is null or not (%1$I = any ((select private.obraxis_obras_ajenas_ids())::bigint[])))', p[2]) end;
    leer := '(' || propia || ' or ' || pg_temp.obraxis_condicion(concat_ws(',', nullif(p[4], ''), admin), '')
      || case when coalesce(p[6], '') <> '' then format(' or ( select private.obraxis_tiene_permiso(%L::text[]) )', string_to_array(p[6], ',')) else '' end
      || ')';
    escribir := '(' || propia || ' or ' || pg_temp.obraxis_condicion('', concat_ws(',', nullif(p[5], ''), admin)) || ')';
    execute format('drop policy if exists %I on public.%I', p[1] || '_obra_select', p[1]);
    execute format('drop policy if exists %I on public.%I', p[1] || '_obra_insert', p[1]);
    execute format('drop policy if exists %I on public.%I', p[1] || '_obra_update', p[1]);
    execute format('drop policy if exists %I on public.%I', p[1] || '_obra_delete', p[1]);
    execute format('create policy %I on public.%I as restrictive for select to authenticated using %s', p[1] || '_obra_select', p[1], leer);
    execute format('create policy %I on public.%I as restrictive for insert to authenticated with check %s', p[1] || '_obra_insert', p[1], escribir);
    execute format('create policy %I on public.%I as restrictive for update to authenticated using %s with check %s', p[1] || '_obra_update', p[1], escribir, escribir);
    execute format('create policy %I on public.%I as restrictive for delete to authenticated using %s', p[1] || '_obra_delete', p[1], escribir);
  end loop;
end $$;
-- <<< alcance por obra: reglas

-- Funciones que reciben la obra por parámetro y hasta ahora sólo comprobaban
-- empresa y rol. Mantienen firma y resultado; antes de operar verifican la obra.
-- >>> alcance por obra: funciones con obra
do $$
declare
  fila text;
  p text[];
begin
  -- función|argumentos|resultado|llamada|menús de empresa que la usan con cualquier obra
  foreach fila in array array[
    'guardar_correos_obra|p_empresa text, p_obra integer, p_contextos jsonb, p_version timestamp with time zone|timestamp with time zone|private.guardar_correos_obra(p_empresa,p_obra,p_contextos,p_version)|',
    'guardar_jornada_obra|p_obra integer, p_desde date, p_jornada jsonb, p_motivo text, p_revision bigint default 0|jsonb|private.guardar_jornada_obra(p_obra,p_desde,p_jornada,p_motivo,p_revision)|',
    'asignar_personal_obra_lote|p_empresa text, p_trabajadores integer[], p_obra integer, p_fecha date|jsonb|private.rrhh_asignar_obra_lote(p_empresa,p_trabajadores,p_obra,p_fecha)|rrhh.personal',
    'imputar_gastos_importados|p_empresa text, p_obra integer, p_costos jsonb, p_partidas jsonb|jsonb|private.imputar_gastos_importados(p_empresa,p_obra,p_costos,p_partidas)|gastos.rendiciones,facturacion.compras',
    'asignar_equipos_historicos|p_empresa text, p_obra bigint, p_equipos integer[], p_inicio date, p_termino date|integer|private.asignar_equipos_historicos(p_empresa,p_obra,p_equipos,p_inicio,p_termino)|maquinaria.inventario,maquinaria.asignaciones,maquinaria.uso,maquinaria.mantenimiento,maquinaria.fallas,maquinaria.reservas,maquinaria.arriendos',
    'baja_equipo_obra|p_empresa text, p_obra bigint, p_periodo bigint, p_fecha date|void|private.baja_equipo_obra(p_empresa,p_obra,p_periodo,p_fecha)|maquinaria.inventario,maquinaria.asignaciones,maquinaria.uso,maquinaria.mantenimiento,maquinaria.fallas,maquinaria.reservas,maquinaria.arriendos',
    'reasignar_equipos_con_registros|p_empresa text, p_obra bigint, p_equipos integer[], p_fecha date, p_hasta date|jsonb|private.reasignar_equipos_con_registros(p_empresa,p_obra,p_equipos,p_fecha,p_hasta)|maquinaria.inventario,maquinaria.asignaciones,maquinaria.uso,maquinaria.mantenimiento,maquinaria.fallas,maquinaria.reservas,maquinaria.arriendos',
    'cambiar_estado_equipo|p_empresa text, p_equipo integer, p_estado text, p_fecha date, p_motivo text, p_obra bigint, p_suspender boolean|jsonb|private.cambiar_estado_equipo(p_empresa,p_equipo,p_estado,p_fecha,p_motivo,p_obra,p_suspender)|maquinaria.inventario,maquinaria.asignaciones,maquinaria.uso,maquinaria.mantenimiento,maquinaria.fallas,maquinaria.reservas,maquinaria.arriendos'
  ] loop
    p := string_to_array(fila, '|');
    execute format(
      'create or replace function public.%I(%s) returns %s language plpgsql set search_path to %L as $body$
begin
  perform private.obraxis_exigir_obra(p_obra::bigint, %s);
  %s
end $body$',
      p[1], p[2], p[3], '',
      pg_temp.obraxis_condicion('', concat_ws(',', nullif(p[5], ''), 'admin.usuarios,admin.permisos')),
      case when p[3] = 'void' then 'perform ' || p[4] || ';' else 'return ' || p[4] || ';' end);
  end loop;
end $$;
-- <<< alcance por obra: funciones con obra

-- El disparador que decide a qué obra se carga un reporte de maquinaria se
-- ejecuta con la sesión de quien reporta y buscaba la obra en la tabla obras.
-- Con el alcance por obra dejaría el cargo sin obra cuando el equipo trabajó el
-- mismo día en otra obra. Sólo se reemplazan esas dos búsquedas; el resto de la
-- función queda igual.
do $$
declare
  def text;
  nuevo text;
begin
  if to_regprocedure('private.maquinaria_validar_cargo_diario()') is null then return; end if;
  def := pg_get_functiondef('private.maquinaria_validar_cargo_diario()'::regprocedure);
  nuevo := regexp_replace(def,
    '\(\s*select\s+o\.nombre\s+from\s+public\.obras\s+o\s+where\s+o\.id\s*=\s*anterior\.cargo_obra_id\s+and\s+o\.empresa\s*=\s*new\.empresa\s*\)',
    'private.obraxis_obra_nombre(new.empresa, anterior.cargo_obra_id)');
  nuevo := regexp_replace(nuevo,
    'select\s+id\s+into\s+new\.cargo_obra_id\s+from\s+public\.obras\s+where\s+empresa\s*=\s*new\.empresa\s+and\s+nombre\s*=\s*new\.obra_cargo_diario\s*;',
    'new.cargo_obra_id := private.obraxis_obra_id(new.empresa, new.obra_cargo_diario);');
  if position('public.obras' in nuevo) > 0
     or (length(nuevo) - length(replace(nuevo, 'private.obraxis_obra_', ''))) / length('private.obraxis_obra_') <> 2 then
    raise exception 'maquinaria_validar_cargo_diario cambió: revisar sus búsquedas de obra antes de aplicar el alcance por obra';
  end if;
  execute nuevo;
end $$;
