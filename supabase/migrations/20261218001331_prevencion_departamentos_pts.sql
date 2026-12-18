-- Procedimientos (PTS) por departamento y correos de alerta de actualización.
-- Los departamentos y los correos se administran desde «Configuraciones» en
-- Prevención > Procedimientos. Leer: cualquier usuario de la empresa.
-- Escribir: quien tenga prevencion.registros.configurar.

create table public.prevencion_departamentos (
  id bigint generated always as identity primary key,
  empresa text not null,
  nombre text not null check (btrim(nombre) <> '' and length(nombre) <= 80),
  -- Áreas de obra (obras.tipo, «Área / Especialidad» de la ficha) que cubre el
  -- departamento. La prevención de cada obra muestra los PTS de los
  -- departamentos que incluyen su área.
  areas text[] not null default '{}' check (cardinality(areas) <= 50),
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

-- Correos que reciben los avisos de actualización. Cada correo recibe los de
-- todos los departamentos (todos = true) o solo los de departamento_ids.
create table public.prevencion_pts_alertas (
  id bigint generated always as identity primary key,
  empresa text not null,
  correo text not null check (correo ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' and length(correo) <= 254),
  todos boolean not null default true,
  departamento_ids bigint[] not null default '{}' check (cardinality(departamento_ids) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index prevencion_pts_alertas_correo_unico
  on public.prevencion_pts_alertas (empresa, lower(correo));
alter table public.prevencion_pts_alertas enable row level security;
revoke all on public.prevencion_pts_alertas from public, anon, authenticated;
grant select, insert, update, delete on public.prevencion_pts_alertas to authenticated;
create policy prevencion_pts_alertas_lectura on public.prevencion_pts_alertas
  for select to authenticated
  using ((select private.obraxis_actor_can_access_company(empresa)));
create policy prevencion_pts_alertas_insert on public.prevencion_pts_alertas
  for insert to authenticated
  with check ((select private.obraxis_permission(empresa, 'prevencion.registros.configurar')));
create policy prevencion_pts_alertas_update on public.prevencion_pts_alertas
  for update to authenticated
  using ((select private.obraxis_permission(empresa, 'prevencion.registros.configurar')))
  with check ((select private.obraxis_permission(empresa, 'prevencion.registros.configurar')));
create policy prevencion_pts_alertas_delete on public.prevencion_pts_alertas
  for delete to authenticated
  using ((select private.obraxis_permission(empresa, 'prevencion.registros.configurar')));

-- Al borrar un departamento se quita de las selecciones de correos.
create function private.prevencion_departamento_borrado() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.prevencion_pts_alertas
     set departamento_ids = array_remove(departamento_ids, old.id), updated_at = now()
   where empresa = old.empresa and old.id = any(departamento_ids);
  return old;
end $$;
revoke all on function private.prevencion_departamento_borrado() from public, anon, authenticated;
create trigger prevencion_departamento_borrado after delete on public.prevencion_departamentos
  for each row execute function private.prevencion_departamento_borrado();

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
