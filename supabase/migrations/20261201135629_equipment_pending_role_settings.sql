-- Preserve previously requested recipients as visible settings, never overwrite an explicit choice.
insert into public.role_notifications(empresa,role_id,settings)
select r.empresa,r.id,jsonb_build_object('maquinaria_reporte_pendiente',jsonb_build_object(
 'email',true,'web',false,'mobile',false,'works',case when lower(btrim(coalesce(nullif(r.rol_base,''),r.nombre))) in ('maquinaria','maquinarias') then 'all' else 'assigned' end,
 'forms','all','form_ids','[]'::jsonb,'equipment','all','equipment_ids','[]'::jsonb))
from public.roles r where not coalesce(r.archivado,false)
and (lower(btrim(r.nombre)) in ('maquinaria','maquinarias','supervisor') or lower(btrim(r.rol_base)) in ('maquinaria','maquinarias','supervisor'))
on conflict(empresa,role_id) do update set settings=public.role_notifications.settings||excluded.settings,updated_at=now()
where not (public.role_notifications.settings ? 'maquinaria_reporte_pendiente');

-- A server-only, read-only recipient resolver. No hard-coded role names at dispatch time.
create function private.equipment_pending_role_rows(p_day date)
returns table(usuario_id integer,empresa text,recipient text,name text,role_id integer,role_name text,config jsonb,obra_id integer,obra_nombre text,item jsonb)
language sql stable security definer set search_path='' as $$
 select u.id,u.empresa,lower(btrim(u.correo)),coalesce(nullif(u.nombre,''),u.usuario),r.id,r.nombre,c.config,p.obra_id,p.obra_nombre,
 jsonb_build_object('obra_id',p.obra_id,'obra',p.obra_nombre,'equipo_id',p.equipo_id,'codigo',p.patente,'equipo',p.tipo,'clase',p.clase,'fecha',p.fecha)
 from public.usuarios u join auth.users a on a.id=u.auth_user_id
 join public.roles r on r.empresa=u.empresa and r.nombre=u.rol and not coalesce(r.archivado,false)
 join public.role_notifications n on n.empresa=r.empresa and n.role_id=r.id
 cross join lateral(select n.settings->'maquinaria_reporte_pendiente' config)c
 join private.equipment_pending_rows(p_day) p on p.empresa=u.empresa
 where a.deleted_at is null and (a.banned_until is null or a.banned_until<now())
 and (c.config->>'email'='true' or c.config->>'web'='true' or c.config->>'mobile'='true')
 and (c.config->>'works'='all' or (c.config->>'works'='assigned' and exists(
  select 1 from unnest(string_to_array(coalesce(u.obras,''),',')) w where lower(btrim(w)) in ('todas',lower(btrim(p.obra_nombre))))))
 and (c.config->>'equipment'='all' or (c.config->>'equipment'='selected' and c.config->'equipment_ids' ? p.equipo_id::text))
$$;
revoke all on function private.equipment_pending_role_rows(date) from public,anon,authenticated;

-- Reserve platform notifications once per user/work/equipment/day, independently of email.
create table private.equipment_pending_platform(
 empresa text not null,day date not null,usuario_id integer not null,obra_id integer not null,
 equipo_id integer not null,obra_nombre text not null,payload jsonb not null,primary key(empresa,day,usuario_id,obra_id,equipo_id)
);
alter table private.equipment_pending_platform enable row level security;
revoke all on private.equipment_pending_platform from public,anon,authenticated;
create function private.emit_equipment_pending_platform() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 insert into public.notificaciones_entregas(empresa,evento_codigo,obra_nombre,canal,destinatario,asunto,estado,payload,enviada_at,role_route_key)
 values(new.empresa,'maquinaria_reporte_pendiente',new.obra_nombre,'Plataforma',new.usuario_id::text,
 'Reportes y checklist pendientes de equipos','Enviada',new.payload,now(),
 md5('equipment-pending:'||new.empresa||':'||new.day||':'||new.usuario_id||':'||new.obra_id||':'||new.equipo_id))
 on conflict(role_route_key) where role_route_key is not null do nothing;
 return new;
end $$;
revoke all on function private.emit_equipment_pending_platform() from public,anon,authenticated;
create trigger equipment_pending_platform_emit after insert on private.equipment_pending_platform
for each row execute function private.emit_equipment_pending_platform();

create or replace function private.collect_equipment_pending_mail(p_now timestamptz default now()) returns jsonb
language plpgsql security definer set search_path='' as $$
declare local_now timestamp:=p_now at time zone 'America/Santiago'; output jsonb;
begin
 if local_now::time<time '11:00' or local_now::time>=time '12:00' then return '[]';end if;
 perform pg_advisory_xact_lock(hashtextextended('equipment-pending-mail',0));
 with scoped as materialized(select * from private.equipment_pending_role_rows(local_now::date)),
 platform as (
  insert into private.equipment_pending_platform(empresa,day,usuario_id,obra_id,equipo_id,obra_nombre,payload)
  select empresa,local_now::date,usuario_id,obra_id,(item->'equipo_id')::text::integer,obra_nombre,jsonb_build_object(
   'role_notification',true,'role_id',role_id,'role_name',role_name,'obra_id',obra_id,'fecha',local_now::date,
   'equipo_id',item->'equipo_id','destination','maquinaria','channels',jsonb_build_object('email',false,'web',config->'web','mobile',config->'mobile'),
   'push_enabled',config->'mobile','works_scope',config->>'works',
   'detalle',count(*)::text||' pendientes de reportes y checklist de equipos. Revisa los registros de esta obra.')
  from scoped where config->>'web'='true' or config->>'mobile'='true'
  group by empresa,usuario_id,obra_id,obra_nombre,role_id,role_name,config,item->'equipo_id'
  on conflict do nothing
 ), grouped as (
  select empresa,recipient,min(usuario_id) uid,min(name) name,bool_or(config->>'works'='all') all_works,jsonb_agg(distinct item) items
  from scoped where config->>'email'='true' and nullif(recipient,'') is not null group by empresa,recipient
 ), added as (
  insert into private.equipment_pending_mail(empresa,day,recipient,usuario_id,payload)
  select empresa,local_now::date,recipient,uid,jsonb_build_object('company',empresa,'name',name,'day',local_now::date,'scope',case when all_works then 'company' else 'assigned' end,'items',items) from grouped
  on conflict(empresa,day,recipient) do nothing returning *
 ) select coalesce(jsonb_agg(jsonb_build_object('id',id,'recipient',recipient,'payload',payload)),'[]') into output from added;
 return output;
end $$;
