-- Acreditaciones de subcontratistas y proveedores:
--   * `secciones`: qué pide la empresa a cada externo (empresa, personal, equipos).
--     El minisitio muestra sólo esas pestañas.
--   * `aprobadores`: usuarios de Obraxis (usuarios.id) que pueden aprobar o
--     rechazar los documentos de ese externo. Si no hay ninguno designado,
--     puede hacerlo quien tenga el permiso acreditaciones.subcontratos.aprobar.
-- La regla se aplica en la base con un trigger: aunque alguien llame a la API
-- directamente, no puede cambiar el estado de revisión de un documento sin ser
-- aprobador. El minisitio (Edge Function con service role) no pasa por la regla:
-- allí el servidor ya fuerza "Pendiente de Revisión" en todo archivo nuevo.

alter table public.acreditaciones_subcontratos
  add column if not exists secciones text[] not null default array['empresa', 'personal', 'equipos'],
  add column if not exists aprobadores integer[] not null default '{}';
alter table public.acreditaciones_proveedores
  add column if not exists secciones text[] not null default array['empresa', 'personal', 'equipos'],
  add column if not exists aprobadores integer[] not null default '{}';

alter table public.acreditaciones_subcontratos
  drop constraint if exists acreditaciones_subcontratos_secciones_validas,
  add constraint acreditaciones_subcontratos_secciones_validas
    check (cardinality(secciones) > 0 and secciones <@ array['empresa', 'personal', 'equipos']);
alter table public.acreditaciones_proveedores
  drop constraint if exists acreditaciones_proveedores_secciones_validas,
  add constraint acreditaciones_proveedores_secciones_validas
    check (cardinality(secciones) > 0 and secciones <@ array['empresa', 'personal', 'equipos']);

-- Cada documento con su ubicación, archivo y revisión.
create or replace function private.acreditacion_documentos(p_company jsonb, p_personal jsonb, p_equipos jsonb)
returns table (ubicacion text, archivo text, estado text, motivo text)
language sql
immutable
set search_path to ''
as $$
  select 'empresa:' || d.key, d.value ->> 'base64', d.value ->> 'status', d.value ->> 'motivo_rechazo'
    from jsonb_each(case when jsonb_typeof(p_company) = 'object' then p_company else '{}'::jsonb end) d
   where jsonb_typeof(d.value) = 'object'
  union all
  select 'personal:' || (p.ordinal - 1) || ':' || d.key, d.value ->> 'base64', d.value ->> 'status', d.value ->> 'motivo_rechazo'
    from jsonb_array_elements(case when jsonb_typeof(p_personal) = 'array' then p_personal else '[]'::jsonb end) with ordinality p(item, ordinal)
    cross join lateral jsonb_each(case when jsonb_typeof(p.item -> 'docs') = 'object' then p.item -> 'docs' else '{}'::jsonb end) d
   where jsonb_typeof(d.value) = 'object'
  union all
  select 'equipos:' || (e.ordinal - 1) || ':' || d.key, d.value ->> 'base64', d.value ->> 'status', d.value ->> 'motivo_rechazo'
    from jsonb_array_elements(case when jsonb_typeof(p_equipos) = 'array' then p_equipos else '[]'::jsonb end) with ordinality e(item, ordinal)
    cross join lateral jsonb_each(case when jsonb_typeof(e.item -> 'docs') = 'object' then e.item -> 'docs' else '{}'::jsonb end) d
   where jsonb_typeof(d.value) = 'object'
$$;

create or replace function private.acreditacion_revision_guard()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
declare
  revision_cambio boolean;
  es_aprobador boolean;
begin
  -- Service role (minisitio), tareas internas y migraciones: sin sesión de usuario.
  if auth.uid() is null then return new; end if;

  select exists (
    select 1
      from private.acreditacion_documentos(new."companyDocs", new."personalList", new."equiposList") n
      left join private.acreditacion_documentos(old."companyDocs", old."personalList", old."equiposList") o
        on o.ubicacion = n.ubicacion and o.archivo is not distinct from n.archivo
     where (o.ubicacion is not null and (o.estado is distinct from n.estado or o.motivo is distinct from n.motivo))
        or (o.ubicacion is null and coalesce(n.estado, 'Pendiente de Revisión') <> 'Pendiente de Revisión')
  ) into revision_cambio;

  if not revision_cambio and new.aprobadores is not distinct from old.aprobadores then return new; end if;

  if cardinality(old.aprobadores) > 0 then
    select exists (
      select 1 from public.usuarios u
       where u.auth_user_id = auth.uid() and u.empresa = old.empresa and u.id = any (old.aprobadores)
    ) into es_aprobador;
  else
    es_aprobador := private.obraxis_tiene_permiso(array['acreditaciones.subcontratos.aprobar']);
  end if;

  -- Designar o quitar aprobadores también es decisión de un aprobador, o de
  -- quien puede configurar el módulo.
  if new.aprobadores is distinct from old.aprobadores and not revision_cambio then
    if es_aprobador or private.obraxis_tiene_permiso(array['acreditaciones.subcontratos.configurar']) then return new; end if;
    raise exception 'Sólo un aprobador o quien configura Acreditaciones puede cambiar los aprobadores.' using errcode = '42501';
  end if;

  if not es_aprobador then
    raise exception 'No eres aprobador de esta acreditación: no puedes aprobar ni rechazar sus documentos.' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists acreditacion_revision_guard on public.acreditaciones_subcontratos;
create trigger acreditacion_revision_guard
  before update on public.acreditaciones_subcontratos
  for each row execute function private.acreditacion_revision_guard();

drop trigger if exists acreditacion_revision_guard on public.acreditaciones_proveedores;
create trigger acreditacion_revision_guard
  before update on public.acreditaciones_proveedores
  for each row execute function private.acreditacion_revision_guard();

-- Los aprobadores deben ser usuarios de la misma empresa.
create or replace function private.acreditacion_aprobadores_validos()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  if cardinality(new.aprobadores) > 0 and exists (
    select 1 from unnest(new.aprobadores) a(id)
     where not exists (select 1 from public.usuarios u where u.id = a.id and u.empresa = new.empresa)
  ) then
    raise exception 'Los aprobadores deben ser usuarios de Obraxis de la empresa.' using errcode = '23514';
  end if;
  new.aprobadores := (select coalesce(array_agg(distinct a.id order by a.id), '{}') from unnest(new.aprobadores) a(id));
  return new;
end;
$$;

drop trigger if exists acreditacion_aprobadores_validos on public.acreditaciones_subcontratos;
create trigger acreditacion_aprobadores_validos
  before insert or update of aprobadores, empresa on public.acreditaciones_subcontratos
  for each row execute function private.acreditacion_aprobadores_validos();

drop trigger if exists acreditacion_aprobadores_validos on public.acreditaciones_proveedores;
create trigger acreditacion_aprobadores_validos
  before insert or update of aprobadores, empresa on public.acreditaciones_proveedores
  for each row execute function private.acreditacion_aprobadores_validos();

revoke all on function private.acreditacion_documentos(jsonb, jsonb, jsonb) from public;
revoke all on function private.acreditacion_revision_guard() from public;
revoke all on function private.acreditacion_aprobadores_validos() from public;
