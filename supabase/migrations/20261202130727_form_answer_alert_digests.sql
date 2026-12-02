-- Additive rollout: no historical responses or role preferences are changed.
-- Extend the existing validator without replacing its other rules.
do $$
declare definition text;
begin
 select pg_get_functiondef('public.save_role_notifications(text,integer,jsonb,jsonb)'::regprocedure) into definition;
 if position('formulario_respuesta_alerta' in definition)=0 then
  if position('''prevencion_registro_recibido''' in definition)=0 then raise exception 'Unexpected notification validator';end if;
  execute replace(definition,'''prevencion_registro_recibido''','''prevencion_registro_recibido'',''formulario_respuesta_alerta''');
 end if;
end $$;

create or replace function private.form_has_notifiable_answer(fields jsonb,answers jsonb)
returns boolean language plpgsql immutable security invoker set search_path='' as $$
declare field jsonb; value jsonb; choice jsonb; rule jsonb; parent jsonb; row_data jsonb; active text[]:='{}';
begin
 if jsonb_typeof(fields)='object' then fields:=fields->'items';end if;
 if jsonb_typeof(fields) is distinct from 'array' then return false;end if;
 for field in select * from jsonb_array_elements(fields) loop
  rule:=field->'showWhen';
  if rule is not null and rule<>'null'::jsonb then
   parent:=answers->(rule->>'fieldId');
   if not coalesce((rule->>'fieldId')=any(active),false) or
    not coalesce(parent=rule->'equals' or (jsonb_typeof(parent)='array' and parent @> jsonb_build_array(rule->'equals')),false) then continue;end if;
  end if;
  active:=array_append(active,field->>'id');
  value:=answers->(field->>'id');
  if field->>'type'='repeater' and jsonb_typeof(value)='array' then
   for row_data in select * from jsonb_array_elements(value) loop
    if private.form_has_notifiable_answer(field->'subFields',row_data) then return true;end if;
   end loop;
  end if;
  if field->>'type' not in ('select','radio','checkbox') or jsonb_typeof(field->'notifyAnswers') is distinct from 'array' or jsonb_typeof(field->'options') is distinct from 'array' then continue;end if;
  for choice in select * from jsonb_array_elements(field->'notifyAnswers') loop
   -- Removed/renamed alternatives never match an obsolete rule.
   if jsonb_typeof(choice)='string' and (field->'options') @> jsonb_build_array(choice)
    and (value=choice or (field->>'type'='checkbox' and jsonb_typeof(value)='array' and value @> jsonb_build_array(choice))) then return true;end if;
  end loop;
 end loop;
 return false;
end $$;
revoke all on function private.form_has_notifiable_answer(jsonb,jsonb) from public,anon,authenticated;

create or replace function private.notify_form_answer_alert()
returns trigger language plpgsql security definer set search_path='' as $$
declare template record; work text;
begin
 select empresa,campos into template from public.prevencion_formularios where id=new.formulario_id;
 if not found or not private.form_has_notifiable_answer(template.campos,new.respuestas) then return new;end if;
 select nombre into work from public.obras where id=new.obra_id and empresa=template.empresa;
 perform private.route_role_notification(template.empresa,'formulario_respuesta_alerta',work,
  'Respuesta de formulario marcada para notificar',
  jsonb_build_object('formulario_id',new.formulario_id,'respuesta_id',new.id,'obra_id',new.obra_id,'destination','prevencion'),
  'form:'||new.id);
 return new;
end $$;
revoke all on function private.notify_form_answer_alert() from public,anon,authenticated;
drop trigger if exists form_answer_alert on public.prevencion_respuestas;
create trigger form_answer_alert after insert on public.prevencion_respuestas for each row execute function private.notify_form_answer_alert();

-- Apply after form-answer-alerts.sql. No replay of historical responses.
create table if not exists private.form_alert_events(
 response_id bigint primary key,empresa text not null,formulario_id integer not null,
 obra_id integer,obra text,equipo_id integer,received_at timestamptz not null,
 detail jsonb not null
);
alter table private.form_alert_events enable row level security;
revoke all on private.form_alert_events from public,anon,authenticated;
create index if not exists form_alert_events_received on private.form_alert_events(received_at,empresa);

-- Snapshot only the selected question/answer pairs, never signatures or attachments.
create or replace function private.form_alert_matches(fields jsonb,answers jsonb)
returns jsonb language plpgsql immutable security invoker set search_path='' as $$
declare f jsonb; v jsonb; c jsonb; r jsonb; active text[]:='{}'; result jsonb:='[]'; rule jsonb; parent jsonb;
begin
 if jsonb_typeof(fields)='object' then fields:=fields->'items';end if;
 if jsonb_typeof(fields) is distinct from 'array' then return result;end if;
 for f in select * from jsonb_array_elements(fields) loop
  rule:=f->'showWhen';parent:=answers->(rule->>'fieldId');
  if rule is not null and rule<>'null'::jsonb and
   (not coalesce((rule->>'fieldId')=any(active),false) or not coalesce(parent=rule->'equals' or (jsonb_typeof(parent)='array' and parent @> jsonb_build_array(rule->'equals')),false)) then continue;end if;
  active:=array_append(active,f->>'id');v:=answers->(f->>'id');
  if f->>'type'='repeater' and jsonb_typeof(v)='array' then
   for r in select * from jsonb_array_elements(v) loop result:=result||private.form_alert_matches(f->'subFields',r);end loop;
  end if;
  if coalesce(f->>'type','') not in ('radio','checkbox','select') or jsonb_typeof(f->'notifyAnswers') is distinct from 'array' or jsonb_typeof(f->'options') is distinct from 'array' then continue;end if;
  for c in select * from jsonb_array_elements(f->'notifyAnswers') loop
   if jsonb_typeof(c)='string' and f->'options' @> jsonb_build_array(c) and
    (v=c or (f->>'type'='checkbox' and jsonb_typeof(v)='array' and v @> jsonb_build_array(c))) then
    result:=result||jsonb_build_array(jsonb_build_object('question',f->>'label','answer',c#>>'{}'));
   end if;
  end loop;
 end loop;
 return result;
end $$;
revoke all on function private.form_alert_matches(jsonb,jsonb) from public,anon,authenticated;

create or replace function private.notify_form_answer_alert()
returns trigger language plpgsql security definer set search_path='' as $$
declare f record; w text; e record; fields jsonb; matches jsonb;
begin
 select empresa,titulo,campos into f from public.prevencion_formularios where id=new.formulario_id;
 if not found then return new;end if;
 matches:=private.form_alert_matches(f.campos,new.respuestas);
 if jsonb_array_length(matches)=0 then return new;end if;
 fields:=case when jsonb_typeof(f.campos)='array' then f.campos else coalesce(f.campos->'items','[]') end;
 select nombre into w from public.obras where id=new.obra_id and empresa=f.empresa;
 -- Same authoritative equipment IDs used by QR and linked machinery fields. Never infer from a title.
 select id,patente into e from public.inventario_maquinaria m where m.empresa=f.empresa and (
  m.id::text=new.respuestas#>>'{_qr_identidad,equipo_id}' or
  m.id::text=f.campos#>>'{control_documental,equipo_checklist_id}' or
  exists(select 1 from jsonb_array_elements(fields) fld where fld->>'source'='machinery' and new.respuestas->(fld->>'id')->>'_id'=m.id::text)
 ) order by id limit 1;
 insert into private.form_alert_events(response_id,empresa,formulario_id,obra_id,obra,equipo_id,received_at,detail)
 values(new.id,f.empresa,new.formulario_id,new.obra_id,w,e.id,new.created_at,
 jsonb_build_object('response_id',new.id,'form',f.titulo,'obra',coalesce(w,'Sin obra'),'equipment',e.patente,
 'informant',new.inspector,'received_at',new.created_at,'matches',matches)) on conflict do nothing;
 perform private.route_role_notification(f.empresa,'formulario_respuesta_alerta',w,'Respuesta de formulario marcada para notificar',
 jsonb_build_object('formulario_id',new.formulario_id,'respuesta_id',new.id,'obra_id',new.obra_id,'equipo_id',e.id,'destination','prevencion'),'form:'||new.id);
 return new;
end $$;

-- Only this new event is held for digest email; web/mobile channels stay independent.
do $$
declare d text;
begin
 select pg_get_functiondef('private.route_role_notification(text,text,text,text,jsonb,text,text)'::regprocedure) into d;
 if position('-- form-alert digest owns mail' in d)=0 then
  if position('foreach channel in array' in d)=0 then raise exception 'Unexpected role router';end if;
  d:=replace(d,'if channel=''Correo'' and (','-- form-alert digest owns mail
   if channel=''Correo'' and code=''formulario_respuesta_alerta'' then continue;end if;
   if channel=''Correo'' and (');
  execute d;
 end if;
end $$;

create or replace function private.form_alert_mail_rows(p_day date,p_equipment boolean)
returns table(empresa text,recipient text,uid integer,name text,all_works boolean,item jsonb)
language sql stable security definer set search_path='' as $$
 select u.empresa,lower(btrim(u.correo)),u.id,coalesce(nullif(u.nombre,''),u.usuario),c.config->>'works'='all',e.detail
 from private.form_alert_events e
 join public.usuarios u on u.empresa=e.empresa
 join auth.users a on a.id=u.auth_user_id and a.deleted_at is null and (a.banned_until is null or a.banned_until<now())
 join public.roles r on r.empresa=u.empresa and r.nombre=u.rol and not coalesce(r.archivado,false)
 join public.role_notifications n on n.empresa=r.empresa and n.role_id=r.id
 cross join lateral(select n.settings->'formulario_respuesta_alerta' config)c
 where nullif(btrim(u.correo),'') is not null and c.config->>'email'='true'
 and (e.equipo_id is not null)=p_equipment
 and e.received_at >= ((p_day-1)::timestamp + case when p_equipment then interval '11 hours' else interval '0 hours' end) at time zone 'America/Santiago'
 and e.received_at < (p_day::timestamp + case when p_equipment then interval '11 hours' else interval '0 hours' end) at time zone 'America/Santiago'
 and (c.config->>'works'='all' or (c.config->>'works'='assigned' and exists(select 1 from unnest(string_to_array(coalesce(u.obras,''),',')) w where lower(btrim(w)) in ('todas',lower(btrim(e.obra))))))
 and (c.config->>'forms'='all' or (c.config->>'forms'='selected' and c.config->'form_ids' ? e.formulario_id::text))
 and (c.config->>'equipment'='all' or (c.config->>'equipment'='selected' and c.config->'equipment_ids' ? e.equipo_id::text));
$$;
revoke all on function private.form_alert_mail_rows(date,boolean) from public,anon,authenticated;

create table if not exists private.form_alert_mail(
 id bigint generated always as identity primary key,empresa text not null,day date not null,recipient text not null,
 payload jsonb not null,estado text not null default 'processing',provider_id text,detail text,finished_at timestamptz,
 unique(empresa,day,recipient)
);
alter table private.form_alert_mail enable row level security;
revoke all on private.form_alert_mail from public,anon,authenticated;
create or replace function private.collect_form_alert_mail(p_now timestamptz default now()) returns jsonb
language plpgsql security definer set search_path='' as $$
declare local_now timestamp:=p_now at time zone 'America/Santiago'; output jsonb;
begin
 if local_now::time<time '10:00' or local_now::time>=time '11:00' then return '[]';end if;
 perform pg_advisory_xact_lock(hashtextextended('form-alert-mail',0));
 with grouped as (
 select empresa,recipient,min(name) name,jsonb_agg(distinct item) alerts from private.form_alert_mail_rows(local_now::date,false) group by empresa,recipient
 ), added as (
 insert into private.form_alert_mail(empresa,day,recipient,payload)
 select empresa,local_now::date,recipient,jsonb_build_object('company',empresa,'day',local_now::date,'record_day',local_now::date-1,'name',name,'alerts',alerts) from grouped
 on conflict do nothing returning *
 ) select coalesce(jsonb_agg(jsonb_build_object('id',id,'recipient',recipient,'payload',payload)),'[]') into output from added;
 return output;
end $$;
create or replace function public.collect_form_alert_mail() returns jsonb language sql security invoker set search_path='' as $$select private.collect_form_alert_mail()$$;
create or replace function private.form_alert_mail_result(p_id bigint,p_state text,p_provider text default null,p_detail text default null)
returns void language sql security definer set search_path='' as $$
 update private.form_alert_mail set estado=p_state,provider_id=p_provider,detail=p_detail,finished_at=now() where id=p_id and estado='processing';
$$;
create or replace function public.form_alert_mail_result(p_id bigint,p_state text,p_provider text default null,p_detail text default null)
returns void language sql security invoker set search_path='' as $$select private.form_alert_mail_result(p_id,p_state,p_provider,p_detail)$$;
revoke all on function private.form_alert_mail_result(bigint,text,text,text) from public,anon,authenticated;
grant execute on function private.form_alert_mail_result(bigint,text,text,text) to service_role;
revoke all on function private.collect_form_alert_mail(timestamptz),public.collect_form_alert_mail(),public.form_alert_mail_result(bigint,text,text,text) from public,anon,authenticated;
grant execute on function private.collect_form_alert_mail(timestamptz),public.collect_form_alert_mail(),public.form_alert_mail_result(bigint,text,text,text) to service_role;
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
