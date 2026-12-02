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
