-- Avisos de maquinaria solo por faltantes.
-- 1) Un reporte de maquinaria nuevo ya no avisa a todos los administradores; sigue disponible como aviso
--    opcional por rol (route_role_notification) para quien lo active.
-- 2) Los pendientes se avisan con desfase en días hábiles de la obra: el reporte a los 2 días y el
--    checklist al día siguiente, porque el reporte suele registrarse junto con el checklist del día siguiente.
-- 3) El aviso en la plataforma dice qué falta y de qué días.

create or replace function private.emit_work_notification(p_company text,p_work integer,p_key text,p_code text,p_title text,p_payload jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare event_id uuid; work_name text;
begin
 if p_code='obra_reporte_maquinaria' and p_payload ? 'reporte_id' then p_payload:=p_payload||jsonb_build_object('equipo_id',(select equipo_id from public.maquinaria_uso_diario where id::text=p_payload->>'reporte_id' and empresa=p_company));end if;
 select nombre into strict work_name from public.obras where id=p_work and empresa=p_company;
 insert into private.obra_notification_events(empresa,obra_id,event_key) values(p_company,p_work,p_key)
 on conflict(empresa,obra_id,event_key) do nothing returning id into event_id;
 if event_id is null then return; end if;
 perform private.route_role_notification(p_company,p_code,work_name,p_title,p_payload,event_id::text);
 -- Los reportes de maquinaria se avisan solo cuando faltan (maquinaria_reporte_pendiente).
 if p_code='obra_reporte_maquinaria' then return; end if;
 insert into public.notificaciones_entregas(empresa,obra_nombre,evento_codigo,canal,destinatario,asunto,estado,payload,enviada_at)
 select p_company,work_name,p_code,'Plataforma',u.id::text,p_title,'Enviada',
 p_payload||jsonb_build_object('event_id',event_id,'obra_id',p_work,'operational_event',true,'push_enabled',true),now()
 from public.usuarios u left join public.roles r on r.empresa=u.empresa and r.nombre=u.rol
 where u.empresa=p_company and not coalesce(r.archivado,false)
 and u.auth_user_id is distinct from nullif(p_payload->>'actor_auth_user_id','')::uuid
 and lower(coalesce(u.rol_base,r.rol_base,u.rol,'')) in ('administrador de empresa','administrador empresa','administrador de contratos','administrador de contrato','administrador contratos','administrador contrato')
 and exists(select 1 from unnest(string_to_array(coalesce(u.obras,''),',')) v where lower(trim(v)) in ('todas',lower(work_name)));
end $$;
revoke all on function private.emit_work_notification(text,integer,text,text,text,jsonb) from public,anon,authenticated;

-- Último día que ya se puede reclamar: deben haber pasado p_lag días hábiles de la obra, contando hoy.
create or replace function private.equipment_notice_cutoff(p_company text,p_work integer,p_day date,p_lag integer)
returns date language sql stable set search_path='' as $$
 select coalesce((
  select max(c.day::date) from generate_series((p_day-21)::timestamp,(p_day-1)::timestamp,interval '1 day') c(day)
  where (select count(*) from generate_series(c.day+interval '1 day',p_day::timestamp,interval '1 day') n(day)
         where private.equipment_notice_workday(p_company,p_work,n.day::date))>=p_lag
 ),p_day-p_lag);
$$;
revoke all on function private.equipment_notice_cutoff(text,integer,date,integer) from public,anon,authenticated;

create or replace function private.equipment_pending_rows(p_day date)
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
 ), cutoffs as materialized (
  select w.empresa,w.wid,l.kind,private.equipment_notice_cutoff(w.empresa,w.wid,p_day,l.lag) cutoff
  from (select distinct a.empresa,a.wid from assigned a) w cross join (values('Reporte',2),('Checklist',1)) l(kind,lag)
 ), expected as (
  select distinct a.empresa,a.wid,a.work,a.id,a.patente,a.tipo,a.checklist_formulario_id,k.kind,d.day::date as day
  from assigned a cross join lateral(values('Reporte',a.reporte_obligatorio),('Checklist',a.checklist_obligatorio)) k(kind,required)
  join cutoffs c on c.empresa=a.empresa and c.wid=a.wid and c.kind=k.kind
  cross join lateral generate_series(greatest(a.desde,a.obligaciones_desde)::timestamp,least(c.cutoff,coalesce(a.hasta-1,c.cutoff),coalesce(a.work_end,c.cutoff))::timestamp,interval '1 day') d(day)
  where k.required and a.obligaciones_desde is not null
  and private.equipment_notice_workday(a.empresa,a.wid,d.day::date)
 )
 select x.empresa,x.wid,x.work,x.id,x.patente,x.tipo,x.kind,x.day from expected x
 where case when x.kind='Reporte' then not exists(
  select 1 from public.maquinaria_uso_diario r where r.empresa=x.empresa and r.equipo_id=x.id::text and r.obra_nombre=x.work and r.fecha=x.day
 ) else not exists(
  select 1 from public.prevencion_respuestas r join public.prevencion_formularios f on f.id=r.formulario_id and f.empresa=x.empresa
  where r.formulario_id in (select private.equipment_checklist_candidates(x.empresa,x.id,x.tipo)) and (r.obra_id=x.wid or (r.obra_id is null and r.proyecto_nombre=x.work))
  and coalesce(nullif(r.respuestas->'_qr_identidad'->>'fecha',''),nullif(r.respuestas->>'qr_fecha',''),to_char(r.created_at at time zone 'America/Santiago','YYYY-MM-DD'))=x.day::text
  and (r.respuestas->'_qr_identidad'->>'equipo_id'=x.id::text or exists(
    select 1 from jsonb_array_elements(case when jsonb_typeof(f.campos)='array' then f.campos else coalesce(f.campos->'items','[]') end) fld
    where fld->>'source'='machinery' and r.respuestas->(fld->>'id')->>'_id'=x.id::text))
 ) end;
$$;
revoke all on function private.equipment_pending_rows(date) from public,anon,authenticated;

-- "Falta reporte del 16-12 y 17-12": lista los días si son pocos, o los cuenta si es un atraso largo.
create or replace function private.equipment_pending_detail(p_label text,p_days date[])
returns text language sql immutable set search_path='' as $$
 select case when coalesce(cardinality(p_days),0)=0 then null
  when cardinality(p_days)<=4 then 'Falta '||p_label||' del '||(select string_agg(to_char(d,'DD-MM'),', ' order by d) from unnest(p_days) d)
  else 'Faltan '||cardinality(p_days)||' días de '||p_label||' desde el '||(select to_char(min(d),'DD-MM') from unnest(p_days) d) end;
$$;
revoke all on function private.equipment_pending_detail(text,date[]) from public,anon,authenticated;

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
   'push_enabled',config->'mobile','works_scope',config->>'works','prioridad','media',
   'detalle',concat_ws('. ',
     private.equipment_pending_detail('reporte',array_agg(distinct (item->>'fecha')::date) filter(where item->>'clase'='Reporte')),
     private.equipment_pending_detail('checklist',array_agg(distinct (item->>'fecha')::date) filter(where item->>'clase'='Checklist')))||'.')
  from scoped where config->>'web'='true' or config->>'mobile'='true'
  group by empresa,usuario_id,obra_id,obra_nombre,role_id,role_name,config,item->'equipo_id'
  on conflict do nothing
 ), alert_targets as (
  select * from private.form_alert_mail_rows(local_now::date,true)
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

-- Quien recibía cada reporte nuevo en la campana pasa a recibir ahí los faltantes.
update public.role_notifications n
set settings=jsonb_set(n.settings,'{maquinaria_reporte_pendiente,web}','true'),updated_at=now()
from public.roles r
where r.id=n.role_id and r.empresa=n.empresa and not coalesce(r.archivado,false)
and lower(btrim(coalesce(nullif(r.rol_base,''),r.nombre))) in ('administrador de empresa','administrador empresa')
and n.settings->'maquinaria_reporte_pendiente'->>'web'='false';
