-- Movimientos ENEX por correo de aviso ("Alerta por carga de trx").
-- El aviso no trae número de guía: el movimiento entra sin `document` y queda
-- marcado como 'email_alert' hasta que el mismo movimiento llega desde el portal,
-- que completa la guía, los segundos de la hora y la estación.
-- No modifica movimientos, asignaciones ni facturas existentes.

alter table public.enex_movements alter column document drop not null;
alter table public.enex_movements drop constraint enex_movements_import_source_check;
alter table public.enex_movements add constraint enex_movements_import_source_check
 check(import_source in ('authenticated_ui','authorized_admin_import','email_alert'));
-- Sólo un aviso por correo puede existir sin guía.
alter table public.enex_movements add constraint enex_movements_document_required
 check(document is not null or import_source='email_alert');
-- Una carga sin guía se identifica por vehículo, minuto, litros y monto.
create unique index enex_movements_alert_identity on public.enex_movements
 (empresa,portal,vehicle,date_trunc('minute',occurred_local),liters_milli,amount_signed)
 where document is null;

-- Registro de avisos recibidos. Sólo servidor: contiene el RUT del conductor.
create table public.enex_email_alerts (
 id uuid primary key default gen_random_uuid(),
 empresa text not null default 'EMINSG' check(empresa='EMINSG'),
 resend_email_id text not null unique check(length(resend_email_id) between 1 and 200),
 received_at timestamptz not null default now(),
 status text not null check(status in ('imported','duplicate','rejected')),
 reason text check(reason is null or length(reason)<=300),
 movement_id uuid,
 parsed jsonb,
 confirmed_at timestamptz,
 foreign key(empresa,movement_id) references public.enex_movements(empresa,id),
 check((status='rejected')=(movement_id is null))
);
create index enex_email_alerts_movement on public.enex_email_alerts(empresa,movement_id);
alter table public.enex_email_alerts enable row level security;
revoke all on public.enex_email_alerts from public,anon,authenticated;
grant select,insert,update on public.enex_email_alerts to service_role;

-- Une un movimiento del portal con el que entró por aviso, si existe.
-- Devuelve el id adoptado o null. La coincidencia exige vehículo, minuto,
-- litros y monto idénticos; el índice único garantiza un solo candidato.
create function private.enex_adopt_alert(p_company text,p_portal text,p_document text,p_moment timestamp,
 p_vehicle text,p_liters bigint,p_amount bigint,p_station text,p_commune text)
returns uuid language plpgsql security definer set search_path='' as $$
declare adopted uuid;
begin
 -- Dentro de SECURITY DEFINER current_user es el dueño, así que se decide por la sesión:
 -- el servidor no tiene usuario; un usuario de la plataforma necesita permiso de importar.
 if auth.uid() is not null and private.enex_allowed(p_company,'importar') is not true then
  raise exception 'Not authorized';
 end if;
 if p_document is null or p_document !~ '^[0-9]{1,30}$' then raise exception 'Invalid movement'; end if;
 update public.enex_movements m
 set document=p_document, occurred_local=p_moment,
  station=coalesce(p_station,m.station), station_commune=coalesce(p_commune,m.station_commune)
 where m.empresa=p_company and m.portal=p_portal and m.document is null and m.vehicle=p_vehicle
  and date_trunc('minute',m.occurred_local)=date_trunc('minute',p_moment)
  and m.liters_milli=p_liters and m.amount_signed=p_amount
 returning m.id into adopted;
 if adopted is not null then
  update public.enex_email_alerts set confirmed_at=now()
  where empresa=p_company and movement_id=adopted and confirmed_at is null;
 end if;
 return adopted;
end $$;
revoke all on function private.enex_adopt_alert(text,text,text,timestamp,text,bigint,bigint,text,text) from public,anon;
grant execute on function private.enex_adopt_alert(text,text,text,timestamp,text,bigint,bigint,text,text) to authenticated,service_role;

-- Entrada de un aviso ya leído y validado por la Edge Function.
create function public.enex_import_email_alert(p_email_id text,p_movement jsonb,p_extra jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare previous public.enex_email_alerts; existing_id uuid; new_id uuid; owner_id uuid;
 moment timestamp; today date:=(now() at time zone 'America/Santiago')::date; outcome text;
begin
 if current_user not in ('postgres','service_role') then raise exception 'Server only'; end if;
 if p_email_id is null or length(p_email_id) not between 1 and 200
  or jsonb_typeof(p_movement) is distinct from 'object'
  or not (p_movement ?& array['portal','occurred_local','vehicle','kind','liters_milli','amount_signed','station'])
  or (p_movement-'portal'-'occurred_local'-'vehicle'-'kind'-'liters_milli'-'amount_signed'-'station'-'station_commune')<>'{}'::jsonb
  or coalesce(p_movement->>'portal','') not in ('empresa','transporte')
  or p_movement->>'kind' is distinct from 'Carga'
  or jsonb_typeof(p_movement->'vehicle') is distinct from 'string'
  or jsonb_typeof(p_movement->'station') is distinct from 'string'
  or (p_movement ? 'station_commune' and jsonb_typeof(p_movement->'station_commune') is distinct from 'string')
  or coalesce(p_movement->>'occurred_local','') !~ '^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:00$'
  or jsonb_typeof(p_movement->'liters_milli') is distinct from 'number'
  or jsonb_typeof(p_movement->'amount_signed') is distinct from 'number'
  or coalesce(p_movement->>'liters_milli','') !~ '^[0-9]+$'
  or coalesce(p_movement->>'amount_signed','') !~ '^-[0-9]+$'
  or (p_extra is not null and jsonb_typeof(p_extra) is distinct from 'object')
 then raise exception 'Invalid alert'; end if;
 moment:=(p_movement->>'occurred_local')::timestamp;
 -- Un aviso llega minutos después de la carga. Fuera de esta ventana no es un aviso normal.
 if moment::date>today+1 or moment::date<today-45 then raise exception 'Alert date out of window'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('enex:EMINSG',0));
 select * into previous from public.enex_email_alerts where resend_email_id=p_email_id;
 if found then
  return jsonb_build_object('status',previous.status,'movement_id',previous.movement_id,'repeated',true);
 end if;
 -- La misma carga puede existir ya: por otro reenvío del aviso o porque llegó antes desde el portal.
 select id into existing_id from public.enex_movements
 where empresa='EMINSG' and portal=p_movement->>'portal' and vehicle=p_movement->>'vehicle'
  and date_trunc('minute',occurred_local)=moment
  and liters_milli=(p_movement->>'liters_milli')::bigint and amount_signed=(p_movement->>'amount_signed')::bigint
 order by (document is null) limit 1;
 if found then
  outcome:='duplicate'; new_id:=existing_id;
 else
  select auth_user_id into strict owner_id from public.usuarios
  where empresa='EMINSG' and lower(correo)='imunozp@eminsg.cl' and auth_user_id is not null;
  insert into public.enex_movements(empresa,portal,document,occurred_local,vehicle,kind,liters_milli,amount_signed,actor,import_source,station,station_commune)
  values('EMINSG',p_movement->>'portal',null,moment,p_movement->>'vehicle','Carga',
   (p_movement->>'liters_milli')::bigint,(p_movement->>'amount_signed')::bigint,owner_id,'email_alert',
   p_movement->>'station',p_movement->>'station_commune')
  returning id into new_id;
  outcome:='imported';
 end if;
 insert into public.enex_email_alerts(resend_email_id,status,movement_id,parsed)
 values(p_email_id,outcome,new_id,jsonb_build_object('movement',p_movement,'extra',coalesce(p_extra,'{}'::jsonb)));
 return jsonb_build_object('status',outcome,'movement_id',new_id,'repeated',false);
end $$;
revoke all on function public.enex_import_email_alert(text,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.enex_import_email_alert(text,jsonb,jsonb) to service_role;

-- Las dos importaciones existentes sólo ganan un paso: antes de insertar, unir con el aviso.
CREATE OR REPLACE FUNCTION public.enex_import_server(p_run uuid, p_rows jsonb, p_evidence jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare item jsonb; existing public.enex_movements; previous public.enex_automation_runs;
 ids uuid[]:='{}'; new_id uuid; repeated_count integer:=0; owner_id uuid;
begin
 if current_user not in ('postgres','service_role') then raise exception 'Server only'; end if;
 if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows)>1000
 or p_evidence->>'company' is distinct from 'EMIN SISTEMAS GEOTECNICOS S.A.'
 or p_evidence->>'all_pages_checked' is distinct from 'true'
 or coalesce(p_evidence->>'portal','') not in ('empresa','transporte')
 or coalesce(p_evidence->>'from','') !~ '^\d{4}-\d{2}-\d{2}$'
 or coalesce(p_evidence->>'through','') !~ '^\d{4}-\d{2}-\d{2}$'
 then raise exception 'Invalid verified read'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('enex:EMINSG',0));
 select * into previous from public.enex_automation_runs where id=p_run;
 if found then
  if previous.payload<>p_rows or previous.evidence<>p_evidence then raise exception 'Run payload conflict'; end if;
  return to_jsonb(previous)-'payload';
 end if;
 select auth_user_id into strict owner_id from public.usuarios where empresa='EMINSG' and lower(correo)='imunozp@eminsg.cl' and auth_user_id is not null;
 for item in select value from jsonb_array_elements(p_rows) loop
  if item->>'portal' is distinct from p_evidence->>'portal' or item->>'kind' is distinct from 'Carga'
   or coalesce(item->>'document','') !~ '^\d{1,30}$'
   or coalesce(item->>'occurred_local','') !~ '^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$'
   or (item->>'occurred_local')::date < (p_evidence->>'from')::date
   or (item->>'occurred_local')::date > (p_evidence->>'through')::date
   or jsonb_typeof(item->'liters_milli') is distinct from 'number'
   or jsonb_typeof(item->'amount_signed') is distinct from 'number'
   or coalesce(item->>'liters_milli','') !~ '^[0-9]+$'
   or coalesce(item->>'amount_signed','') !~ '^-[0-9]+$'
   or (item-'portal'-'document'-'occurred_local'-'vehicle'-'kind'-'liters_milli'-'amount_signed'-'station'-'station_commune')<>'{}'::jsonb
  then raise exception 'Invalid movement'; end if;
  if (item ? 'station' and jsonb_typeof(item->'station') not in ('string','null'))
   or (item ? 'station_commune' and jsonb_typeof(item->'station_commune') not in ('string','null'))
  then raise exception 'Invalid station metadata'; end if;
  select * into existing from public.enex_movements where empresa='EMINSG' and portal=item->>'portal' and document=item->>'document';
  if found then
   if (existing.station is not null and item->>'station' is not null and existing.station<>item->>'station')
    or (existing.station_commune is not null and item->>'station_commune' is not null and existing.station_commune<>item->>'station_commune')
   then raise exception 'Conflicting station metadata'; end if;
   if existing.occurred_local is distinct from (item->>'occurred_local')::timestamp
    or existing.vehicle is distinct from item->>'vehicle'
    or existing.liters_milli is distinct from (item->>'liters_milli')::bigint
    or existing.amount_signed is distinct from (item->>'amount_signed')::bigint
    or existing.kind is distinct from item->>'kind' then raise exception 'Conflicting movement; rolled back'; end if;
   repeated_count:=repeated_count+1;
  elsif private.enex_adopt_alert('EMINSG',item->>'portal',item->>'document',(item->>'occurred_local')::timestamp,item->>'vehicle',(item->>'liters_milli')::bigint,(item->>'amount_signed')::bigint,item->>'station',item->>'station_commune') is not null then
   -- Ya había entrado por correo de aviso: se completa la guía, no se duplica ni se vuelve a anunciar.
   repeated_count:=repeated_count+1;
  else
   insert into public.enex_movements(empresa,portal,document,occurred_local,vehicle,kind,liters_milli,amount_signed,actor,import_source,station,station_commune)
   values('EMINSG',item->>'portal',item->>'document',(item->>'occurred_local')::timestamp,item->>'vehicle','Carga',(item->>'liters_milli')::bigint,(item->>'amount_signed')::bigint,owner_id,'authorized_admin_import',item->>'station',item->>'station_commune') returning id into new_id;
   ids:=array_append(ids,new_id);
  end if;
 end loop;
 if jsonb_array_length(p_rows)>0 then
  insert into public.enex_import_receipts(empresa,actor,received,inserted,repeated,import_source)
  values('EMINSG',owner_id,jsonb_array_length(p_rows),cardinality(ids),repeated_count,'authorized_admin_import');
 end if;
 insert into public.enex_automation_runs(id,evidence,payload,new_ids,repeated,status)
 values(p_run,p_evidence,p_rows,ids,repeated_count,case when cardinality(ids)>0 then 'imported' else 'no_new' end)
 returning * into previous;
 return to_jsonb(previous)-'payload';
end;$function$;

CREATE OR REPLACE FUNCTION public.import_enex_movements(p_company text, p_rows jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare item jsonb; stored public.enex_movements; moment timestamp; added integer:=0; repeated integer:=0;
begin
 if auth.uid() is null or private.enex_allowed(p_company,'ver') is not true or private.enex_allowed(p_company,'importar') is not true then raise exception 'Not authorized';end if;
 if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) not between 1 and 1000 then raise exception 'Invalid batch';end if;
 -- Serialize company imports. Unique key remains the final concurrency constraint.
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('enex:'||p_company,0));
 for item in select value from jsonb_array_elements(p_rows) loop
  if jsonb_typeof(item) is distinct from 'object' or not (item ?& array['portal','document','occurred_local','vehicle','kind','liters_milli','amount_signed'])
   or (item-'portal'-'document'-'occurred_local'-'vehicle'-'kind'-'liters_milli'-'amount_signed'-'station'-'station_commune')<>'{}'::jsonb
   or jsonb_typeof(item->'portal') is distinct from 'string' or jsonb_typeof(item->'document') is distinct from 'string'
   or jsonb_typeof(item->'vehicle') is distinct from 'string' or jsonb_typeof(item->'kind') is distinct from 'string'
   or jsonb_typeof(item->'occurred_local') is distinct from 'string'
   or jsonb_typeof(item->'liters_milli') is distinct from 'number' or jsonb_typeof(item->'amount_signed') is distinct from 'number'
   or (item->>'occurred_local') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2}$'
   or (item->>'liters_milli') !~ '^[0-9]+$' or (item->>'amount_signed') !~ '^-[0-9]+$'
   then raise exception 'Invalid movement';end if;
  if (item ? 'station' and jsonb_typeof(item->'station') not in ('string','null'))
   or (item ? 'station_commune' and jsonb_typeof(item->'station_commune') not in ('string','null'))
  then raise exception 'Invalid station metadata'; end if;
  moment:=(item->>'occurred_local')::timestamp;
  select * into stored from public.enex_movements where empresa=p_company and portal=item->>'portal' and document=item->>'document';
  if found then
   if (stored.station is not null and item->>'station' is not null and stored.station<>item->>'station')
    or (stored.station_commune is not null and item->>'station_commune' is not null and stored.station_commune<>item->>'station_commune')
   then raise exception 'Conflicting station metadata'; end if;
   if stored.occurred_local<>moment or stored.vehicle is distinct from item->>'vehicle' or stored.liters_milli<>(item->>'liters_milli')::bigint or stored.amount_signed<>(item->>'amount_signed')::bigint or stored.kind is distinct from item->>'kind' then raise exception 'Conflicting movement; batch rolled back';end if;
   repeated:=repeated+1;
  elsif private.enex_adopt_alert(p_company,item->>'portal',item->>'document',moment,item->>'vehicle',(item->>'liters_milli')::bigint,(item->>'amount_signed')::bigint,item->>'station',item->>'station_commune') is not null then
   repeated:=repeated+1;
  else
   insert into public.enex_movements(empresa,portal,document,occurred_local,vehicle,kind,liters_milli,amount_signed,station,station_commune)
   values(p_company,item->>'portal',item->>'document',moment,item->>'vehicle',item->>'kind',(item->>'liters_milli')::bigint,(item->>'amount_signed')::bigint,item->>'station',item->>'station_commune');
   added:=added+1;
  end if;
 end loop;
 insert into public.enex_import_receipts(empresa,received,inserted,repeated) values(p_company,jsonb_array_length(p_rows),added,repeated);
 return jsonb_build_object('inserted',added,'repeated',repeated,'received',jsonb_array_length(p_rows));
end;$function$;
