-- Cargo a obra: de qué equipo depende el cobro de un equipo o aditamento sin
-- reporte propio, guardado por obra.
--
-- Un aditamento (martillo, broca, buzón) no lleva reporte de uso. Al emitir el
-- cargo a obra se indica una vez cómo se cobra en esa obra:
--   depende   → los mismos días que cobra su equipo principal
--   habiles   → cada día hábil en que estuvo asignado a la obra
--   no_cobrar → no entra en el cargo
-- Es independiente de inventario_maquinaria.equipo_principal_id (herencia del
-- horómetro, única por equipo): un aditamento puede ir con otra máquina en otra
-- obra. No modifica reportes, asignaciones ni costos de la obra.

create table if not exists public.maquinaria_dependencias_cobro (
  empresa text not null,
  obra_id integer not null references public.obras(id) on delete cascade,
  equipo_id integer not null references public.inventario_maquinaria(id) on delete cascade,
  modo text not null check (modo in ('depende','habiles','no_cobrar')),
  equipo_principal_id integer references public.inventario_maquinaria(id) on delete cascade,
  actualizado_por uuid default auth.uid(),
  actualizado_at timestamptz not null default now(),
  primary key (empresa, obra_id, equipo_id),
  check ((modo = 'depende') = (equipo_principal_id is not null)),
  check (equipo_principal_id is null or equipo_principal_id <> equipo_id)
);

create index if not exists maquinaria_dependencias_cobro_obra_id_idx on public.maquinaria_dependencias_cobro (obra_id);
create index if not exists maquinaria_dependencias_cobro_equipo_id_idx on public.maquinaria_dependencias_cobro (equipo_id);
create index if not exists maquinaria_dependencias_cobro_principal_idx on public.maquinaria_dependencias_cobro (equipo_principal_id);

alter table public.maquinaria_dependencias_cobro enable row level security;

revoke all on public.maquinaria_dependencias_cobro from public, anon, authenticated;
grant select, insert, update on public.maquinaria_dependencias_cobro to authenticated;

create policy dependencias_cobro_lectura on public.maquinaria_dependencias_cobro
  for select to authenticated
  using ((select private.obraxis_actor_can_access_company(empresa)));

create policy dependencias_cobro_insert on public.maquinaria_dependencias_cobro
  for insert to authenticated
  with check ((select private.obraxis_actor_can_access_company(empresa))
    and ((select private.obraxis_permission(empresa, 'maquinaria.asignaciones.editar'))
      or (select private.obraxis_permission(empresa, 'obras.maquinaria.editar'))));

create policy dependencias_cobro_update on public.maquinaria_dependencias_cobro
  for update to authenticated
  using ((select private.obraxis_actor_can_access_company(empresa))
    and ((select private.obraxis_permission(empresa, 'maquinaria.asignaciones.editar'))
      or (select private.obraxis_permission(empresa, 'obras.maquinaria.editar'))))
  with check ((select private.obraxis_actor_can_access_company(empresa))
    and ((select private.obraxis_permission(empresa, 'maquinaria.asignaciones.editar'))
      or (select private.obraxis_permission(empresa, 'obras.maquinaria.editar'))));
