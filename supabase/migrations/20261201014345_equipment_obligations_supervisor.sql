-- Prepared locally. Do not apply or enable email until the UI is approved.
alter table public.inventario_maquinaria
 add column reporte_obligatorio boolean not null default false,
 add column checklist_obligatorio boolean not null default false,
 add column obligaciones_desde date,
 add column checklist_formulario_id integer references public.prevencion_formularios(id),
 add column equipo_principal_id integer references public.inventario_maquinaria(id),
 add constraint equipment_obligation_date check (not (reporte_obligatorio or checklist_obligatorio) or obligaciones_desde is not null),
 add constraint equipment_obligation_form check (not checklist_obligatorio or checklist_formulario_id is not null),
 add constraint equipment_parent_not_self check (equipo_principal_id is distinct from id);


create function private.validate_equipment_obligations() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='UPDATE' and (new.reporte_obligatorio,new.checklist_obligatorio,new.obligaciones_desde,new.checklist_formulario_id,new.equipo_principal_id) is not distinct from
 (old.reporte_obligatorio,old.checklist_obligatorio,old.obligaciones_desde,old.checklist_formulario_id,old.equipo_principal_id) then return new;end if;
 if auth.uid() is not null and not coalesce(private.obraxis_permission(new.empresa,case when tg_op='INSERT' then 'maquinaria.inventario.crear' else 'maquinaria.inventario.editar' end),false) then raise exception 'Sin permiso para configurar el equipo';end if;
 if new.checklist_formulario_id is not null and not exists(select 1 from public.prevencion_formularios where id=new.checklist_formulario_id and empresa=new.empresa) then raise exception 'Checklist ajeno a la empresa';end if;
 -- Serialize association changes, including concurrent attempts to create cycles.
 perform pg_advisory_xact_lock(hashtextextended('equipment-parent:'||new.empresa,0));
 if new.equipo_principal_id is not null then
  if not exists(select 1 from public.inventario_maquinaria where id=new.equipo_principal_id and empresa=new.empresa and equipo_principal_id is null) then raise exception 'Selecciona un equipo principal de esta empresa con horómetro propio';end if;
  if exists(select 1 from public.inventario_maquinaria where equipo_principal_id=new.id) then raise exception 'Este equipo ya es principal de otros equipos';end if;
 end if;
 return new;
end $$;
revoke all on function private.validate_equipment_obligations() from public,anon,authenticated;
create trigger equipment_obligations_check before insert or update on public.inventario_maquinaria for each row execute function private.validate_equipment_obligations();

create function private.obra_supervisores_disponibles(p_empresa text) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not coalesce(private.obraxis_actor_can_access_company(p_empresa),false) or not (coalesce(private.obraxis_permission(p_empresa,'obras.ficha.ver'),false) or coalesce(private.obraxis_permission(p_empresa,'obras.ficha.editar'),false)) then raise exception 'No autorizado';end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('id',u.id,'nombre',coalesce(nullif(u.nombre,''),u.usuario),'correo',u.correo,'rol',u.rol,'rol_base',coalesce(nullif(r.rol_base,''),nullif(u.rol_base,''),u.rol),'obras',u.obras) order by u.nombre),'[]') from public.usuarios u join auth.users a on a.id=u.auth_user_id left join public.roles r on r.empresa=u.empresa and r.nombre=u.rol where u.empresa=p_empresa and nullif(btrim(u.correo),'') is not null and not coalesce(r.archivado,false) and a.deleted_at is null and (a.banned_until is null or a.banned_until<now()));
end $$;
create function public.obra_supervisores_disponibles(p_empresa text) returns jsonb language sql security invoker set search_path='' as $$select private.obra_supervisores_disponibles(p_empresa)$$;
revoke all on function private.obra_supervisores_disponibles(text),public.obra_supervisores_disponibles(text) from public,anon;
grant execute on function private.obra_supervisores_disponibles(text),public.obra_supervisores_disponibles(text) to authenticated;

-- Snapshot dates are explicit: yesterday for reports, today for checklists.
-- Only selected obligations participate; equipment type has no bearing on this.
create function private.equipment_pending_rows(p_day date)
returns table(empresa text,obra_id integer,obra_nombre text,equipo_id integer,patente text,tipo text,clase text,fecha date)
language sql stable set search_path='' as $$
 with assigned as (
  select e.*,w.id wid,w.nombre work,w.fecha_termino_real work_end,p.desde,p.hasta
  from public.inventario_maquinaria e join public.maquinaria_periodos_costo p on p.equipo_id=e.id and p.empresa=e.empresa
  join public.obras w on w.id=p.obra_id and w.empresa=e.empresa
  where (e.reporte_obligatorio or e.checklist_obligatorio) and lower(btrim(coalesce(w.estado,'Activa')))='activa' and (w.fecha_termino_real is null or w.fecha_termino_real>p_day)
  union all
  select e.*,w.id,w.nombre,w.fecha_termino_real,coalesce(e.fecha_asig,(e.created_at at time zone 'America/Santiago')::date),null::date
  from public.inventario_maquinaria e join public.obras w on w.nombre=e.obra_nombre and w.empresa=e.empresa
  where (e.reporte_obligatorio or e.checklist_obligatorio) and lower(btrim(coalesce(w.estado,'Activa')))='activa' and (w.fecha_termino_real is null or w.fecha_termino_real>p_day) and not exists(select 1 from public.maquinaria_periodos_costo p where p.equipo_id=e.id and p.empresa=e.empresa)
 ), expected as (
  select distinct a.empresa,a.wid,a.work,a.id,a.patente,a.tipo,a.checklist_formulario_id,k.kind,d.day::date as day
  from assigned a cross join lateral(values('Reporte',a.reporte_obligatorio,p_day-1),('Checklist',a.checklist_obligatorio,p_day)) k(kind,required,cutoff)
  cross join lateral generate_series(greatest(a.desde,a.obligaciones_desde)::timestamp,least(k.cutoff,coalesce(a.hasta-1,k.cutoff),coalesce(a.work_end,k.cutoff))::timestamp,interval '1 day') d(day)
  where k.required and a.obligaciones_desde is not null
 )
 select x.empresa,x.wid,x.work,x.id,x.patente,x.tipo,x.kind,x.day from expected x
 where case when x.kind='Reporte' then not exists(
  select 1 from public.maquinaria_uso_diario r where r.empresa=x.empresa and r.equipo_id=x.id::text and r.obra_nombre=x.work and r.fecha=x.day
 ) else not exists(
  select 1 from public.prevencion_respuestas r join public.prevencion_formularios f on f.id=r.formulario_id and f.empresa=x.empresa
  where r.formulario_id=x.checklist_formulario_id and (r.obra_id=x.wid or (r.obra_id is null and r.proyecto_nombre=x.work))
  and coalesce(nullif(r.respuestas->'_qr_identidad'->>'fecha',''),nullif(r.respuestas->>'qr_fecha',''),to_char(r.created_at at time zone 'America/Santiago','YYYY-MM-DD'))=x.day::text
  and (r.respuestas->'_qr_identidad'->>'equipo_id'=x.id::text or exists(
    select 1 from jsonb_array_elements(case when jsonb_typeof(f.campos)='array' then f.campos else coalesce(f.campos->'items','[]') end) fld
    where fld->>'source'='machinery' and r.respuestas->(fld->>'id')->>'_id'=x.id::text))
 ) end;
$$;
revoke all on function private.equipment_pending_rows(date) from public,anon,authenticated;

create table private.equipment_pending_mail(
 id bigint generated always as identity primary key,empresa text not null,day date not null,recipient text not null,
 usuario_id integer not null references public.usuarios(id),payload jsonb not null,
 estado text not null default 'processing' check(estado in ('processing','accepted','failed','uncertain','omitted')),
 provider_id text,detail text,created_at timestamptz not null default now(),finished_at timestamptz,
 unique(empresa,day,recipient)
);
alter table private.equipment_pending_mail enable row level security;
revoke all on private.equipment_pending_mail from public,anon,authenticated;

create function private.collect_equipment_pending_mail(p_now timestamptz default now()) returns jsonb language plpgsql security definer set search_path='' as $$
declare local_now timestamp:=p_now at time zone 'America/Santiago'; output jsonb;
begin
 -- Reuses the existing 15-minute dispatcher, without another polling job.
 if local_now::time<time '11:00' or local_now::time>=time '12:00' then return '[]';end if;
 perform pg_advisory_xact_lock(hashtextextended('equipment-pending-mail',0));
 with pending as materialized(select * from private.equipment_pending_rows(local_now::date)),
 targets as (
  select distinct u.id,u.empresa,lower(btrim(u.correo)) recipient,coalesce(nullif(u.nombre,''),u.usuario) name,
   (lower(btrim(u.rol)) in ('maquinaria','maquinarias') or lower(btrim(coalesce(nullif(r.rol_base,''),u.rol_base,''))) in ('maquinaria','maquinarias')) machinery,u.obras
  from public.usuarios u join auth.users a on a.id=u.auth_user_id left join public.roles r on r.empresa=u.empresa and r.nombre=u.rol
  where nullif(btrim(u.correo),'') is not null and not coalesce(r.archivado,false) and a.deleted_at is null and (a.banned_until is null or a.banned_until<now())
  and (lower(btrim(u.rol)) in ('maquinaria','maquinarias','supervisor') or lower(btrim(coalesce(nullif(r.rol_base,''),u.rol_base,''))) in ('maquinaria','maquinarias','supervisor'))
 ), scoped as (
  select t.*,p.obra_id,p.obra_nombre,p.equipo_id,p.patente,p.tipo,p.clase,p.fecha from targets t join pending p on p.empresa=t.empresa and (t.machinery or exists(select 1 from unnest(string_to_array(coalesce(t.obras,''),',')) assigned(work) where lower(btrim(assigned.work)) in ('todas',lower(btrim(p.obra_nombre)))))
 ), grouped as (
  select empresa,recipient,min(id) uid,min(name) name,bool_or(machinery) machinery,
   jsonb_agg(distinct jsonb_build_object('obra_id',obra_id,'obra',obra_nombre,'equipo_id',equipo_id,'codigo',patente,'equipo',tipo,'clase',clase,'fecha',fecha)) items
  from scoped group by empresa,recipient
 ), added as (
  insert into private.equipment_pending_mail(empresa,day,recipient,usuario_id,payload)
  select empresa,local_now::date,recipient,uid,jsonb_build_object('company',empresa,'name',name,'day',local_now::date,'scope',case when machinery then 'company' else 'supervisor' end,'items',items) from grouped
  on conflict(empresa,day,recipient) do nothing returning *
 ) select coalesce(jsonb_agg(jsonb_build_object('id',id,'recipient',recipient,'payload',payload)),'[]') into output from added;
 return output;
end $$;
create function public.collect_equipment_pending_mail() returns jsonb language sql security invoker set search_path='' as $$select private.collect_equipment_pending_mail()$$;
revoke all on function private.collect_equipment_pending_mail(timestamptz),public.collect_equipment_pending_mail() from public,anon,authenticated;
grant execute on function private.collect_equipment_pending_mail(timestamptz),public.collect_equipment_pending_mail() to service_role;

create function private.equipment_pending_mail_result(p_id bigint,p_state text,p_provider text default null,p_detail text default null) returns void language sql security definer set search_path='' as $$
 update private.equipment_pending_mail set estado=p_state,provider_id=p_provider,detail=p_detail,finished_at=now() where id=p_id and estado='processing';
$$;
create function public.equipment_pending_mail_result(p_id bigint,p_state text,p_provider text default null,p_detail text default null) returns void language sql security invoker set search_path='' as $$select private.equipment_pending_mail_result(p_id,p_state,p_provider,p_detail)$$;
revoke all on function private.equipment_pending_mail_result(bigint,text,text,text),public.equipment_pending_mail_result(bigint,text,text,text) from public,anon,authenticated;
grant execute on function private.equipment_pending_mail_result(bigint,text,text,text),public.equipment_pending_mail_result(bigint,text,text,text) to service_role;
