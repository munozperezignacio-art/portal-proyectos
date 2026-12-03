-- Internal identity lookup only. No new public access to the personnel roster.
create function public.formulario_persona_empresa(p_empresa text,p_rut text)
returns table(id bigint,nombre text,rut text,cargo text)
language sql stable security invoker set search_path=public as $$
 select p.id::bigint,p.nombre,p.rut,p.cargo from public.maestro_personal p
 where p.empresa=p_empresa
 and upper(regexp_replace(p.rut,'[^0-9kK]','','g'))=upper(regexp_replace(p_rut,'[^0-9kK]','','g'))
 and length(regexp_replace(p_rut,'[^0-9kK]','','g')) between 8 and 9
 and lower(coalesce(p.estado,'')) not in ('inactivo','finiquitado')
 and (p.fecha_inicio_contrato is null or p.fecha_inicio_contrato<=(now() at time zone 'America/Santiago')::date)
 and (p.fecha_vencimiento_contrato is null or p.fecha_vencimiento_contrato>=(now() at time zone 'America/Santiago')::date);
$$;
revoke all on function public.formulario_persona_empresa(text,text) from public,anon,authenticated;
grant execute on function public.formulario_persona_empresa(text,text) to service_role;
