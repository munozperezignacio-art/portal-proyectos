-- Dedicated QR; never reuse attendance links or grant public table access.
create table public.obra_formularios_qr (
 obra_id bigint primary key references public.obras(id),
 token uuid not null unique default gen_random_uuid(),
 activo boolean not null default true,
 created_at timestamptz not null default now()
);
alter table public.obra_formularios_qr enable row level security;
revoke all on public.obra_formularios_qr from public,anon,authenticated;
grant select,insert,update on public.obra_formularios_qr to service_role;

-- Service-only lookup. The edge function checks the QR, rate limit and form scope.
create function public.obra_formulario_actor(p_obra bigint,p_rut text)
returns table(id bigint,nombre text,rut text,cargo text)
language sql stable security invoker set search_path=public
as $$
 select p.id::bigint,p.nombre,p.rut,p.cargo
 from public.maestro_personal p join public.obras o on o.id=p_obra and o.empresa=p.empresa
 where upper(regexp_replace(p.rut,'[^0-9kK]','','g'))=upper(regexp_replace(p_rut,'[^0-9kK]','','g'))
 and lower(coalesce(p.estado,'')) not in ('inactivo','finiquitado')
 and (p.fecha_inicio_contrato is null or p.fecha_inicio_contrato<=current_date)
 and (p.fecha_vencimiento_contrato is null or p.fecha_vencimiento_contrato>=current_date)
 and (
 exists(select 1 from public.rrhh_personal_centros a where a.trabajador_id=p.id and a.centro_gestion_id=o.centro_gestion_id and a.fecha_inicio<=current_date and (a.fecha_termino is null or a.fecha_termino>=current_date))
 or ((p.fecha_asig is null or p.fecha_asig<=current_date) and (p.centro_gestion_id=o.centro_gestion_id or (p.centro_gestion_id is null and p.obra_nombre=o.nombre)))
 );
$$;
revoke all on function public.obra_formulario_actor(bigint,text) from public,anon,authenticated;
grant execute on function public.obra_formulario_actor(bigint,text) to service_role;
