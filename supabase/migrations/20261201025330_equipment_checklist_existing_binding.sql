-- Reuse the same binding as equipment QR / Editar checklist. Do not rewrite forms or responses.
-- Keep the old optional column for compatibility, but it no longer chooses the required checklist.
alter table public.inventario_maquinaria drop constraint equipment_obligation_form;

create function private.equipment_checklist_name(p_text text) returns text
language sql immutable strict set search_path='' as $$
 select btrim(regexp_replace(lower(translate(normalize(p_text,NFD),U&'\0300\0301\0302\0303\0304\0306\0307\0308\030A\030B\030C\0327','')),'[^a-z0-9]+',' ','g'));
$$;
revoke all on function private.equipment_checklist_name(text) from public,anon,authenticated;

create function private.equipment_checklist_candidates(p_company text,p_equipment integer,p_type text)
returns setof integer language sql stable set search_path='' as $$
 with forms as materialized (
  select f.id,f.campos#>>'{control_documental,equipo_checklist_id}' bound,private.equipment_checklist_name(f.titulo) title
  from public.prevencion_formularios f where f.empresa=p_company
 ), bound as (select id from forms where bound=p_equipment::text),
 names as (select private.equipment_checklist_name(coalesce(p_type,'')) name)
 select id from bound
 union all
 select f.id from forms f cross join names n
 where not exists(select 1 from bound) and (f.bound is null or f.bound in ('','0','false'))
 and n.name !~ '^(broca|extension|buzon|cuello|reductor|pizon|balde|viga)( |$)'
 and case
 when n.name like '%lodrill%' then f.title ~ 'excavadora lodrill'
 when n.name like '%excavadora%' and n.name ~ '(impact|mast)' then f.title ~ 'excavadora impact'
 when n.name='excavadora' then f.title='lista de verificacion excavadora'
 when n.name='compresor' then f.title ~ 'compresor de aire'
 else false end;
$$;
revoke all on function private.equipment_checklist_candidates(text,integer,text) from public,anon,authenticated;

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
  where r.formulario_id in (select private.equipment_checklist_candidates(x.empresa,x.id,x.tipo)) and (r.obra_id=x.wid or (r.obra_id is null and r.proyecto_nombre=x.work))
  and coalesce(nullif(r.respuestas->'_qr_identidad'->>'fecha',''),nullif(r.respuestas->>'qr_fecha',''),to_char(r.created_at at time zone 'America/Santiago','YYYY-MM-DD'))=x.day::text
  and (r.respuestas->'_qr_identidad'->>'equipo_id'=x.id::text or exists(
    select 1 from jsonb_array_elements(case when jsonb_typeof(f.campos)='array' then f.campos else coalesce(f.campos->'items','[]') end) fld
    where fld->>'source'='machinery' and r.respuestas->(fld->>'id')->>'_id'=x.id::text))
 ) end;
$$;
revoke all on function private.equipment_pending_rows(date) from public,anon,authenticated;
