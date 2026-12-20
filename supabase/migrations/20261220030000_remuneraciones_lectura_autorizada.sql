-- Remuneraciones del personal: lectura sólo para quien las ve en pantalla.
--
-- maestro_personal guarda en la misma fila los datos de identificación del
-- trabajador (que usan Obras, Prevención, Acreditaciones, Maquinaria y la app
-- móvil) y sus remuneraciones y datos bancarios. Las reglas de la base son por
-- fila, así que cualquier usuario de la empresa podía leer sueldo y cuenta
-- bancaria consultando la base directamente, aunque la pantalla no se los mostrara.
--
-- Paso 1 (esta migración, no cambia nada para las versiones ya publicadas):
-- dos vistas que entregan las columnas reservadas sólo a quien tiene permiso.
-- La aplicación pasa a leer remuneraciones desde ellas.
--
-- Paso 2 (migración posterior, cuando la web y la app móvil nuevas estén en
-- uso): quitar a "authenticated" la lectura de esas columnas en la tabla. El SQL
-- está en docs/seguridad/acceso-directo.md.
--
-- Columnas reservadas: sueldo_base, colacion, movilizacion, gratificacion,
-- otras_asignaciones, banco, tipo_cuenta, numero_cuenta.

-- >>> remuneraciones: lectura autorizada
-- Ficha completa. RRHH la ve para toda la empresa; "Ver sueldos de personal" de
-- Obras, sólo para trabajadores que no están en una obra ajena al usuario.
create or replace function private.maestro_personal_completo() returns setof public.maestro_personal
language sql stable security definer set search_path to '' as $$
  select m.*
    from public.maestro_personal m
   where private.obraxis_actor_can_access_company(m.empresa)
     and ((select private.obraxis_tiene_permiso(array['rrhh.personal.ver', 'rrhh.imputaciones.ver',
                                                     'rrhh.proyeccion.ver', 'rrhh.estadisticas.ver']))
       or ((select private.obraxis_tiene_permiso(array['obras.sueldos.ver']))
           and not (lower(btrim(coalesce(m.obra_nombre, ''))) = any ((select private.obraxis_obras_ajenas())::text[]))))
$$;

-- Asignaciones personales que usa la exportación de haberes de la obra.
create or replace function private.maestro_personal_asignaciones()
returns table (id integer, empresa text, otras_asignaciones jsonb)
language sql stable security definer set search_path to '' as $$
  select m.id, m.empresa, m.otras_asignaciones
    from public.maestro_personal m
   where private.obraxis_actor_can_access_company(m.empresa)
     and ((select private.obraxis_tiene_permiso(array['rrhh.personal.ver', 'rrhh.imputaciones.ver',
                                                     'rrhh.proyeccion.ver', 'rrhh.estadisticas.ver']))
       or ((select private.obraxis_tiene_permiso(array['obras.sueldos.ver', 'obras.haberes.crear',
                                                       'obras.haberes.editar', 'obras.haberes.descargar']))
           and not (lower(btrim(coalesce(m.obra_nombre, ''))) = any ((select private.obraxis_obras_ajenas())::text[]))))
$$;
-- <<< remuneraciones: lectura autorizada

revoke all on function private.maestro_personal_completo() from public, anon;
revoke all on function private.maestro_personal_asignaciones() from public, anon;
grant execute on function private.maestro_personal_completo() to authenticated, service_role;
grant execute on function private.maestro_personal_asignaciones() to authenticated, service_role;

-- Las vistas se ejecutan con la sesión del usuario; el filtro está en las funciones.
create or replace view public.maestro_personal_completo with (security_invoker = true) as
  select * from private.maestro_personal_completo();
create or replace view public.maestro_personal_asignaciones with (security_invoker = true) as
  select * from private.maestro_personal_asignaciones();

revoke all on public.maestro_personal_completo from public, anon, authenticated;
revoke all on public.maestro_personal_asignaciones from public, anon, authenticated;
grant select on public.maestro_personal_completo to authenticated, service_role;
grant select on public.maestro_personal_asignaciones to authenticated, service_role;
