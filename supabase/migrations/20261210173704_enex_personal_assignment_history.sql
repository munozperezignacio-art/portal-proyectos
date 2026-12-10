begin;
-- Read-only personal history. Never accept an actor ID supplied by the client.
create index if not exists enex_assignment_history_actor on public.enex_assignment_audit(empresa,actor,movement_id,happened_at desc);
create index if not exists enex_assignment_current_actor on public.enex_assignments(empresa,actor,updated_at desc);

create or replace function private.enex_my_history(p_company text,p_from date,p_through date,p_page integer)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_actor uuid:=auth.uid(); v_result jsonb;
begin
 if v_actor is null or not exists(select 1 from public.usuarios u where u.empresa=p_company and u.auth_user_id=v_actor) then
  raise exception 'No autorizado para consultar este historial' using errcode='42501';
 end if;
 if p_page is null or p_page<0 or p_page>100000 or (p_from is not null and p_through is not null and p_from>p_through) then
  raise exception 'Revise las fechas o la página solicitada' using errcode='22023';
 end if;
 with versions as (
  select a.movement_id,to_jsonb(a) snapshot,a.updated_at assigned_at
  from public.enex_assignments a where a.empresa=p_company and a.actor=v_actor
  union all
  select h.movement_id,h.new_assignment,h.happened_at
  from public.enex_assignment_audit h where h.empresa=p_company and h.actor=v_actor
 ), mine as (
  select distinct on (movement_id) movement_id,snapshot,assigned_at
  from versions order by movement_id,assigned_at desc
 ), filtered as (
  select m.id,m.vehicle,m.portal,m.document,m.occurred_local date,m.liters_milli,
   -m.amount_signed amount,m.station,m.station_commune,v.assigned_at,
   c.codigo center_code,c.nombre center_name,o.nombre work_name,v.snapshot->>'note' note,
   coalesce(a.actor=v_actor and to_jsonb(a)=v.snapshot,false) is_current
  from mine v join public.enex_movements m on m.id=v.movement_id and m.empresa=p_company
  left join public.enex_assignments a on a.movement_id=m.id and a.empresa=p_company
  left join public.obras o on o.id=(v.snapshot->>'obra_id')::integer and o.empresa=p_company
  left join public.facturacion_centros_gestion c on c.id=coalesce((v.snapshot->>'centro_gestion_id')::integer,o.centro_gestion_id) and c.empresa=p_company
  where (p_from is null or m.occurred_local>=p_from::timestamp)
   and (p_through is null or m.occurred_local<(p_through+1)::timestamp)
 ), page as (
  select * from filtered order by assigned_at desc,id limit 50 offset p_page*50
 ) select jsonb_build_object('rows',coalesce((select jsonb_agg(to_jsonb(p) order by assigned_at desc,id) from page p),'[]'::jsonb),
  'total',(select count(*) from filtered),'has_more',(select count(*) from filtered)>(p_page+1)*50) into v_result;
 return v_result;
end $$;
revoke all on function private.enex_my_history(text,date,date,integer) from public,anon,authenticated;
grant usage on schema private to authenticated;
grant execute on function private.enex_my_history(text,date,date,integer) to authenticated;
create or replace function public.enex_my_history(p_company text,p_from date default null,p_through date default null,p_page integer default 0)
returns jsonb language sql stable security invoker set search_path='' as $$
 select private.enex_my_history(p_company,p_from,p_through,p_page);
$$;
revoke all on function public.enex_my_history(text,date,date,integer) from public,anon;
grant execute on function public.enex_my_history(text,date,date,integer) to authenticated;
commit;
