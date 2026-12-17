-- Procedimientos (PTS) por departamento y correos de alerta de actualización.
-- Los departamentos y los correos se administran desde «Configuraciones» en
-- Prevención > Procedimientos. Leer: cualquier usuario de la empresa.
-- Escribir: quien tenga prevencion.registros.configurar.

create table public.prevencion_departamentos (
  id bigint generated always as identity primary key,
  empresa text not null,
  nombre text not null check (btrim(nombre) <> '' and length(nombre) <= 80),
  correos text[] not null default '{}' check (cardinality(correos) <= 30),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint prevencion_departamentos_id_empresa_key unique (id, empresa)
);
create unique index prevencion_departamentos_nombre_unico
  on public.prevencion_departamentos (empresa, lower(btrim(nombre)));
alter table public.prevencion_departamentos enable row level security;
revoke all on public.prevencion_departamentos from public, anon, authenticated;
grant select, insert, update, delete on public.prevencion_departamentos to authenticated;
create policy prevencion_departamentos_lectura on public.prevencion_departamentos
  for select to authenticated
  using ((select private.obraxis_actor_can_access_company(empresa)));
create policy prevencion_departamentos_insert on public.prevencion_departamentos
  for insert to authenticated
  with check ((select private.obraxis_permission(empresa, 'prevencion.registros.configurar')));
create policy prevencion_departamentos_update on public.prevencion_departamentos
  for update to authenticated
  using ((select private.obraxis_permission(empresa, 'prevencion.registros.configurar')))
  with check ((select private.obraxis_permission(empresa, 'prevencion.registros.configurar')));
create policy prevencion_departamentos_delete on public.prevencion_departamentos
  for delete to authenticated
  using ((select private.obraxis_permission(empresa, 'prevencion.registros.configurar')));

-- Correos que reciben toda alerta de procedimientos, sin importar el departamento.
create table public.prevencion_pts_config (
  empresa text primary key,
  correos_alerta text[] not null default '{}' check (cardinality(correos_alerta) <= 30),
  updated_at timestamptz not null default now()
);
alter table public.prevencion_pts_config enable row level security;
revoke all on public.prevencion_pts_config from public, anon, authenticated;
grant select, insert, update on public.prevencion_pts_config to authenticated;
create policy prevencion_pts_config_lectura on public.prevencion_pts_config
  for select to authenticated
  using ((select private.obraxis_actor_can_access_company(empresa)));
create policy prevencion_pts_config_insert on public.prevencion_pts_config
  for insert to authenticated
  with check ((select private.obraxis_permission(empresa, 'prevencion.registros.configurar')));
create policy prevencion_pts_config_update on public.prevencion_pts_config
  for update to authenticated
  using ((select private.obraxis_permission(empresa, 'prevencion.registros.configurar')))
  with check ((select private.obraxis_permission(empresa, 'prevencion.registros.configurar')));

-- Cada procedimiento puede pertenecer a un departamento de su misma empresa.
-- Al borrar el departamento, el procedimiento queda «Sin departamento».
alter table public.prevencion_procedimientos
  add column departamento_id bigint,
  add constraint prevencion_procedimientos_departamento_fkey
    foreign key (departamento_id, empresa)
    references public.prevencion_departamentos (id, empresa)
    on delete set null (departamento_id);
create index prevencion_procedimientos_departamento_idx
  on public.prevencion_procedimientos (departamento_id, empresa);
