-- Company-wide settings of a quality specialty (Calidad → Configuración de especialidades).
-- They hold for every work of the company; what belongs to one work (diameter, project length,
-- coordinates) stays in that work's own configuration.
-- Prerequisites: private.obraxis_actor_can_access_company and private.obraxis_actor_can_manage_company.
create table if not exists public.calidad_especialidades_config (
 empresa text not null check(length(trim(empresa))>0),
 especialidad text not null check(length(especialidad) between 1 and 60),
 datos jsonb not null default '{}' check(jsonb_typeof(datos)='object'),
 updated_at timestamptz not null default now(),
 updated_by uuid default auth.uid(),
 primary key(empresa,especialidad)
);
alter table public.calidad_especialidades_config enable row level security;
revoke all on public.calidad_especialidades_config from public,anon,authenticated;
grant select,insert,update on public.calidad_especialidades_config to authenticated;

drop policy if exists calidad_especialidades_config_select on public.calidad_especialidades_config;
create policy calidad_especialidades_config_select on public.calidad_especialidades_config for select to authenticated
 using ((select private.obraxis_actor_can_access_company(empresa)));
drop policy if exists calidad_especialidades_config_insert on public.calidad_especialidades_config;
create policy calidad_especialidades_config_insert on public.calidad_especialidades_config for insert to authenticated
 with check ((select private.obraxis_actor_can_manage_company(empresa)));
drop policy if exists calidad_especialidades_config_update on public.calidad_especialidades_config;
create policy calidad_especialidades_config_update on public.calidad_especialidades_config for update to authenticated
 using ((select private.obraxis_actor_can_manage_company(empresa)))
 with check ((select private.obraxis_actor_can_manage_company(empresa)));
