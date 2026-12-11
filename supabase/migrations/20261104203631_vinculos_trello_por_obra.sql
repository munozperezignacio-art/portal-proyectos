create or replace function private.puede_configurar_trello(p_obra integer)
returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(
 select 1 from public.obras o join public.usuarios u on u.auth_user_id=auth.uid()
 left join public.roles r on r.empresa=u.empresa and r.nombre=u.rol
 cross join lateral(select coalesce(r.permisos,'{}'::jsonb)||coalesce(u.permisos,'{}'::jsonb) permisos,
 lower(coalesce(u.rol_base,r.rol_base,u.rol,'')) rol) e
 where o.id=p_obra and private.obraxis_actor_can_access_company(o.empresa) and not coalesce(r.archivado,false)
 and (u.empresa=o.empresa or (u.empresa='Obraxis' and e.rol in ('superusuario','superadmin')))
 and case when e.rol in ('superusuario','superadmin') then true
 when e.permisos ? 'obras.ficha.editar' then e.permisos->>'obras.ficha.editar'='true'
 else e.rol like '%admin%' or e.rol like '%gerencia%' or e.rol like '%jefe%' or e.rol like '%profesional%' or e.rol like '%creador%' end
 and (e.rol in ('superusuario','superadmin') or exists(select 1 from unnest(string_to_array(u.obras,',')) v where lower(btrim(v)) in ('todas',lower(o.nombre)))))
$$;
revoke all on function private.puede_configurar_trello(integer) from public;
grant execute on function private.puede_configurar_trello(integer) to authenticated;
create or replace function public.puede_configurar_trello(p_obra integer)
returns boolean language sql stable set search_path='' as $$select private.puede_configurar_trello(p_obra);$$;
revoke all on function public.puede_configurar_trello(integer) from public;
grant execute on function public.puede_configurar_trello(integer) to authenticated;

create table if not exists public.obra_trello_vinculos (
 obra_id integer primary key references public.obras(id) on delete cascade,
 empresa text not null,
 tarjeta_id text not null unique check(tarjeta_id ~ '^[a-f0-9]{24}$'),
 tarjeta_url text not null check(tarjeta_url ~ '^https://trello.com/c/[A-Za-z0-9]{8}$'),
 tablero_id text not null check(tablero_id='6aeb8e067ff643633fd4d0ec'),
 activa boolean not null default true,
 estado text not null default 'Pendiente',
 ultimo_error text,
 ultima_sincronizacion timestamptz,
 updated_at timestamptz not null default now()
);
alter table public.obra_trello_vinculos enable row level security;
revoke all on public.obra_trello_vinculos from anon,authenticated;
grant select on public.obra_trello_vinculos to authenticated;
grant all on public.obra_trello_vinculos to service_role;
create policy trello_lectura_ficha on public.obra_trello_vinculos for select to authenticated
using(private.puede_configurar_trello(obra_id));

insert into public.obra_trello_vinculos(obra_id,empresa,tarjeta_id,tarjeta_url,tablero_id)
select id,empresa,'6aeb8e4b385aedb5c13dc4be','https://trello.com/c/uMscWAOp','6aeb8e067ff643633fd4d0ec'
from public.obras where id=32 and empresa='EMINSG' on conflict(obra_id) do nothing;
