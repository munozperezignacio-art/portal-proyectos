-- El correo de las 11:00 informa las respuestas marcadas de los checklists de maquinaria a quienes ya lo
-- reciben (aviso de reportes y checklist pendientes del rol), sin depender de otra notificación.
-- Se informa el checklist del día de cada equipo; si hoy no tiene, el último de los 7 días anteriores.

-- Mismo criterio de equipo que el QR y los campos de maquinaria. Nunca se infiere del título.
create or replace function private.form_response_equipment(p_company text,p_fields jsonb,p_answers jsonb)
returns integer language sql stable set search_path='' as $$
 select m.id from public.inventario_maquinaria m where m.empresa=p_company and (
  m.id::text=p_answers#>>'{_qr_identidad,equipo_id}' or
  m.id::text=p_fields#>>'{control_documental,equipo_checklist_id}' or
  exists(select 1 from jsonb_array_elements(case when jsonb_typeof(p_fields)='array' then p_fields else coalesce(p_fields->'items','[]') end) fld
   where fld->>'source'='machinery' and p_answers->(fld->>'id')->>'_id'=m.id::text)
 ) order by m.id limit 1;
$$;
revoke all on function private.form_response_equipment(text,jsonb,jsonb) from public,anon,authenticated;

-- Las fechas se comparan como texto ISO: un valor mal escrito nunca interrumpe el correo.
create or replace function private.equipment_latest_alert_rows(p_day date)
returns table(empresa text,obra_id integer,obra text,equipo_id integer,formulario_id integer,item jsonb)
language sql stable security definer set search_path='' as $$
 with answered as (
  select r.id,f.empresa,r.formulario_id,private.form_response_equipment(f.empresa,f.campos,r.respuestas) equipo_id,
   coalesce(nullif(r.respuestas->'_qr_identidad'->>'fecha',''),nullif(r.respuestas->>'qr_fecha',''),to_char(r.created_at at time zone 'America/Santiago','YYYY-MM-DD')) as day
  from public.prevencion_respuestas r join public.prevencion_formularios f on f.id=r.formulario_id
  where r.created_at>=((p_day-10)::timestamp at time zone 'America/Santiago')
 ), ranked as (
  select a.*,max(a.day) over(partition by a.empresa,a.equipo_id,a.formulario_id) last_day from answered a
  where a.equipo_id is not null and a.day between to_char(p_day-7,'YYYY-MM-DD') and to_char(p_day,'YYYY-MM-DD')
 )
 select e.empresa,e.obra_id,e.obra,e.equipo_id,e.formulario_id,e.detail||jsonb_build_object('day',k.day,'equipment_type',m.tipo)
 from ranked k join private.form_alert_events e on e.response_id=k.id
 join public.inventario_maquinaria m on m.id=k.equipo_id and m.empresa=k.empresa
 where k.day=k.last_day;
$$;
revoke all on function private.equipment_latest_alert_rows(date) from public,anon,authenticated;

-- Destinatarios: los del aviso de pendientes de maquinaria y, si algún rol la activa, los de respuestas marcadas.
create or replace function private.equipment_alert_role_rows(p_day date)
returns table(empresa text,recipient text,uid integer,name text,all_works boolean,item jsonb)
language sql stable security definer set search_path='' as $$
 select u.empresa,lower(btrim(u.correo)),u.id,coalesce(nullif(u.nombre,''),u.usuario),c.config->>'works'='all',e.item
 from private.equipment_latest_alert_rows(p_day) e
 join public.usuarios u on u.empresa=e.empresa
 join auth.users a on a.id=u.auth_user_id and a.deleted_at is null and (a.banned_until is null or a.banned_until<now())
 join public.roles r on r.empresa=u.empresa and r.nombre=u.rol and not coalesce(r.archivado,false)
 join public.role_notifications n on n.empresa=r.empresa and n.role_id=r.id
 cross join lateral(values(n.settings->'maquinaria_reporte_pendiente'),(n.settings->'formulario_respuesta_alerta')) c(config)
 where nullif(btrim(u.correo),'') is not null and c.config->>'email'='true'
 and (e.obra_id is null or private.equipment_notice_workday(e.empresa,e.obra_id,p_day))
 and (c.config->>'works'='all' or (c.config->>'works'='assigned' and exists(
  select 1 from unnest(string_to_array(coalesce(u.obras,''),',')) w where lower(btrim(w)) in ('todas',lower(btrim(e.obra))))))
 and (coalesce(c.config->>'forms','all')='all' or (c.config->>'forms'='selected' and c.config->'form_ids' ? e.formulario_id::text))
 and (c.config->>'equipment'='all' or (c.config->>'equipment'='selected' and c.config->'equipment_ids' ? e.equipo_id::text));
$$;
revoke all on function private.equipment_alert_role_rows(date) from public,anon,authenticated;

-- Igual que antes, salvo el origen de las respuestas marcadas.
create or replace function private.collect_equipment_pending_mail(p_now timestamptz default now()) returns jsonb
language plpgsql security definer set search_path='' as $$
declare local_now timestamp:=p_now at time zone 'America/Santiago'; output jsonb;
begin
 if local_now::time<time '11:00' or local_now::time>=time '12:00' then return '[]';end if;
 perform pg_advisory_xact_lock(hashtextextended('equipment-pending-mail',0));
 with scoped as materialized(select * from private.equipment_pending_role_rows(local_now::date)),
 bell as materialized(select * from private.equipment_pending_role_rows_lagged(local_now::date,2,1)),
 platform as (
  insert into private.equipment_pending_platform(empresa,day,usuario_id,obra_id,equipo_id,obra_nombre,payload)
  select empresa,local_now::date,usuario_id,obra_id,(item->'equipo_id')::text::integer,obra_nombre,jsonb_build_object(
   'role_notification',true,'role_id',role_id,'role_name',role_name,'obra_id',obra_id,'fecha',local_now::date,
   'equipo_id',item->'equipo_id','destination','maquinaria','channels',jsonb_build_object('email',false,'web',config->'web','mobile',config->'mobile'),
   'push_enabled',config->'mobile','works_scope',config->>'works','prioridad','media',
   'detalle',concat_ws('. ',
     private.equipment_pending_detail('reporte',array_agg(distinct (item->>'fecha')::date) filter(where item->>'clase'='Reporte')),
     private.equipment_pending_detail('checklist',array_agg(distinct (item->>'fecha')::date) filter(where item->>'clase'='Checklist')))||'.')
  from bell where config->>'web'='true' or config->>'mobile'='true'
  group by empresa,usuario_id,obra_id,obra_nombre,role_id,role_name,config,item->'equipo_id'
  on conflict do nothing
 ), alert_targets as (
  select * from private.equipment_alert_role_rows(local_now::date)
 ), pending_targets as (
  select empresa,recipient,min(usuario_id) uid,min(name) name,bool_or(config->>'works'='all') all_works,jsonb_agg(distinct item) items
  from scoped where config->>'email'='true' and nullif(recipient,'') is not null group by empresa,recipient
 ), recipients as (
 select empresa,recipient from pending_targets union select empresa,recipient from alert_targets
 ), grouped as (
 select r.empresa,r.recipient,coalesce(p.uid,min(a.uid)) uid,coalesce(p.name,min(a.name)) name,coalesce(p.all_works,false) or coalesce(bool_or(a.all_works),false) all_works,coalesce(p.items,'[]'::jsonb) items,coalesce(jsonb_agg(distinct a.item) filter(where a.item is not null),'[]'::jsonb) alerts
 from recipients r left join pending_targets p using(empresa,recipient) left join alert_targets a using(empresa,recipient)
 group by r.empresa,r.recipient,p.uid,p.name,p.all_works,p.items
 ), added as (
  insert into private.equipment_pending_mail(empresa,day,recipient,usuario_id,payload)
  select empresa,local_now::date,recipient,uid,jsonb_build_object('company',empresa,'name',name,'day',local_now::date,'scope',case when all_works then 'company' else 'assigned' end,'items',items,'alerts',alerts) from grouped
  on conflict(empresa,day,recipient) do nothing returning *
 ) select coalesce(jsonb_agg(jsonb_build_object('id',id,'recipient',recipient,'payload',payload)),'[]') into output from added;
 return output;
end $$;
revoke all on function private.collect_equipment_pending_mail(timestamptz) from public,anon,authenticated;
