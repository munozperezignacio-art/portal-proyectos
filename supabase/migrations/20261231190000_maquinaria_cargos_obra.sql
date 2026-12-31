-- Cargo a obra: cargos emitidos.
--
-- Cada vez que se emite un cargo a obra desde Maquinaria queda guardado aquí,
-- congelado: `documento` es el cargo tal como se emitió (días, tarifas,
-- porcentajes y total) y con él se vuelve a descargar el mismo Excel aunque
-- después cambien reportes o tarifas. `ajustes` guarda las decisiones tomadas
-- en la ventana para poder reabrirlo y editarlo.
-- Un borrador es una revisión a medio hacer: guarda los ajustes, sin documento.
-- `maquinaria_cargos_obra_eventos` es el historial de cada cargo: quién lo
-- emitió, editó o guardó como borrador, cuándo y cómo cambió el total.
-- No modifica reportes, asignaciones ni costos de la obra.

create table if not exists public.maquinaria_cargos_obra (
  id bigint generated always as identity primary key,
  empresa text not null,
  obra_id integer not null references public.obras(id) on delete cascade,
  obra_nombre text not null,
  desde date not null,
  hasta date not null,
  estado text not null default 'emitido' check (estado in ('borrador','emitido')),
  total numeric not null,
  documento jsonb,
  ajustes jsonb not null default '{}'::jsonb,
  emitido_por uuid default auth.uid(),
  emitido_por_nombre text,
  emitido_at timestamptz not null default now(),
  actualizado_por uuid,
  actualizado_por_nombre text,
  actualizado_at timestamptz,
  check (hasta >= desde),
  check (estado = 'borrador' or documento is not null)
);

create index if not exists maquinaria_cargos_obra_empresa_idx on public.maquinaria_cargos_obra (empresa, emitido_at desc);
create index if not exists maquinaria_cargos_obra_obra_id_idx on public.maquinaria_cargos_obra (obra_id);

alter table public.maquinaria_cargos_obra enable row level security;

revoke all on public.maquinaria_cargos_obra from public, anon, authenticated;
grant select, insert, update, delete on public.maquinaria_cargos_obra to authenticated;

create policy cargos_obra_lectura on public.maquinaria_cargos_obra
  for select to authenticated
  using ((select private.obraxis_actor_can_access_company(empresa)));

create policy cargos_obra_insert on public.maquinaria_cargos_obra
  for insert to authenticated
  with check ((select private.obraxis_actor_can_access_company(empresa))
    and ((select private.obraxis_permission(empresa, 'maquinaria.asignaciones.editar'))
      or (select private.obraxis_permission(empresa, 'obras.maquinaria.editar'))));

create policy cargos_obra_update on public.maquinaria_cargos_obra
  for update to authenticated
  using ((select private.obraxis_actor_can_access_company(empresa))
    and ((select private.obraxis_permission(empresa, 'maquinaria.asignaciones.editar'))
      or (select private.obraxis_permission(empresa, 'obras.maquinaria.editar'))))
  with check ((select private.obraxis_actor_can_access_company(empresa))
    and ((select private.obraxis_permission(empresa, 'maquinaria.asignaciones.editar'))
      or (select private.obraxis_permission(empresa, 'obras.maquinaria.editar'))));

create policy cargos_obra_delete on public.maquinaria_cargos_obra
  for delete to authenticated
  using ((select private.obraxis_actor_can_access_company(empresa))
    and ((select private.obraxis_permission(empresa, 'maquinaria.asignaciones.editar'))
      or (select private.obraxis_permission(empresa, 'obras.maquinaria.editar'))));

create table if not exists public.maquinaria_cargos_obra_eventos (
  id bigint generated always as identity primary key,
  cargo_id bigint not null references public.maquinaria_cargos_obra(id) on delete cascade,
  empresa text not null,
  tipo text not null check (tipo in ('borrador','emitido','editado')),
  detalle text,
  total numeric,
  autor uuid default auth.uid(),
  autor_nombre text,
  creado_at timestamptz not null default now()
);

create index if not exists maquinaria_cargos_obra_eventos_cargo_idx on public.maquinaria_cargos_obra_eventos (cargo_id, creado_at);

alter table public.maquinaria_cargos_obra_eventos enable row level security;

revoke all on public.maquinaria_cargos_obra_eventos from public, anon, authenticated;
grant select, insert on public.maquinaria_cargos_obra_eventos to authenticated;

create policy cargos_obra_eventos_lectura on public.maquinaria_cargos_obra_eventos
  for select to authenticated
  using ((select private.obraxis_actor_can_access_company(empresa)));

create policy cargos_obra_eventos_insert on public.maquinaria_cargos_obra_eventos
  for insert to authenticated
  with check ((select private.obraxis_actor_can_access_company(empresa))
    and ((select private.obraxis_permission(empresa, 'maquinaria.asignaciones.editar'))
      or (select private.obraxis_permission(empresa, 'obras.maquinaria.editar'))));
