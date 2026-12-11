begin;
-- Export a single read-only snapshot; never widen ownership or assignment policies.
create or replace function private.enex_assignments_export(p_company text,p_ids uuid[])
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_rows jsonb; v_count integer;
begin
 if auth.uid() is null or not coalesce(private.enex_allowed(p_company,'ver'),false) then
  raise exception 'Sin permiso para descargar combustible de esta empresa' using errcode='42501';
 end if;
 if p_ids is null or cardinality(p_ids)<1 or cardinality(p_ids)>10000
  or exists(select 1 from unnest(p_ids) x where x is null)
  or (select count(distinct x) from unnest(p_ids) x)<>cardinality(p_ids) then
  raise exception 'Seleccione entre 1 y 10000 movimientos distintos; reduzca los filtros si es necesario' using errcode='22023';
 end if;
 select count(*) into v_count from public.enex_movements m where m.empresa=p_company and m.id=any(p_ids);
 if v_count<>cardinality(p_ids) then
  raise exception 'Los movimientos cambiaron o no pertenecen a esta empresa. Actualice antes de descargar' using errcode='42501';
 end if;
 select jsonb_agg(to_jsonb(r) order by r.occurred_local desc,r.id) into v_rows from (
  select m.id,m.empresa,m.portal,m.document,m.occurred_local,m.vehicle,m.liters_milli,m.amount_signed,
   m.station,m.station_commune,
   case when a.movement_id is not null then jsonb_build_object('obra_id',a.obra_id,'centro_gestion_id',a.centro_gestion_id,'note',a.note) end assignment,
   a.movement_id is not null assigned,o.owner_id,
   (select coalesce(nullif(btrim(u.nombre),''),u.usuario) from public.usuarios u where u.empresa=m.empresa and u.auth_user_id=o.owner_id order by u.id limit 1) owner_name,
   a.actor assigned_by,
   (select coalesce(nullif(btrim(u.nombre),''),u.usuario) from public.usuarios u where u.empresa=m.empresa and u.auth_user_id=a.actor order by u.id limit 1) assigned_by_name,
   to_char(a.updated_at at time zone 'America/Santiago','YYYY-MM-DD HH24:MI:SS') assigned_at,
   w.nombre work_name,c.codigo center_code,c.nombre center_name,a.note
  from public.enex_movements m
  left join public.enex_assignments a on a.movement_id=m.id and a.empresa=m.empresa
  left join public.enex_owners o on o.empresa=m.empresa and o.portal=m.portal and o.vehicle=m.vehicle
  left join public.obras w on w.id=a.obra_id and w.empresa=m.empresa
  left join public.facturacion_centros_gestion c on c.id=coalesce(a.centro_gestion_id,w.centro_gestion_id) and c.empresa=m.empresa
  where m.empresa=p_company and m.id=any(p_ids)
 ) r;
 return jsonb_build_object('rows',v_rows,'generated_at',to_char(statement_timestamp() at time zone 'America/Santiago','YYYY-MM-DD HH24:MI:SS'));
end $$;
revoke all on function private.enex_assignments_export(text,uuid[]) from public,anon,authenticated;
grant usage on schema private to authenticated;
grant execute on function private.enex_assignments_export(text,uuid[]) to authenticated;
create or replace function public.enex_assignments_export(p_company text,p_ids uuid[])
returns jsonb language sql stable security invoker set search_path='' as $$
 select private.enex_assignments_export(p_company,p_ids);
$$;
revoke all on function public.enex_assignments_export(text,uuid[]) from public,anon;
grant execute on function public.enex_assignments_export(text,uuid[]) to authenticated;
commit;
