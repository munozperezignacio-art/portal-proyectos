-- La lectura de rrhh_partidas_decisiones evaluaba private.rrhh_partidas_permiso fila por fila.
-- Dentro de rrhh_costos_personal_vigentes esa tabla se recorre una vez por cada jornada de
-- personal, así que la consulta de costos de una obra superaba el límite de 8 s y la app
-- mostraba «canceling statement due to statement timeout».
-- Las obras visibles del usuario se calculan ahora una sola vez por consulta.
-- La regla de acceso es la misma que la de rrhh_partidas_permiso(empresa, obra_id, 'ver').

create or replace function private.rrhh_partidas_obras_visibles()
returns table(empresa text, obra_id integer)
language sql stable security definer set search_path to ''
as $$
  select o.empresa, o.id
  from public.usuarios u
  join public.obras o on o.empresa = u.empresa
  where auth.uid() is not null
    and u.auth_user_id = auth.uid()
    and private.obraxis_actor_can_access_company(u.empresa)
    and exists(select 1 from unnest(string_to_array(u.obras, ',')) w
               where lower(btrim(w)) in ('todas', lower(o.nombre)));
$$;

revoke all on function private.rrhh_partidas_obras_visibles() from public, anon;
grant execute on function private.rrhh_partidas_obras_visibles() to authenticated;

alter policy decisiones_lectura on public.rrhh_partidas_decisiones
  using ((empresa, obra_id) in (select v.empresa, v.obra_id from private.rrhh_partidas_obras_visibles() v));
