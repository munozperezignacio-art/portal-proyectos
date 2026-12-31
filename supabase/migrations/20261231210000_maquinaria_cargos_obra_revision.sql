-- Cargo a obra: revisión mensual con la obra.
--
-- Maquinaria emite el cargo y lo envía a la obra. En la obra revisa Oficina
-- Técnica y después aprueba el administrador. Un comentario en cualquiera de
-- los dos pasos devuelve el cargo a Maquinaria, que responde o corrige y lo
-- vuelve a enviar.
--
-- Reglas:
--  * Quién revisa y quién aprueba sale de la ficha de la obra (Oficina Técnica
--    y Administrador de contrato) o de `maquinaria_cargos_obra_flujo`, donde
--    desde Obras se cambian o agregan usuarios.
--  * En cada paso deben actuar TODAS las personas designadas.
--  * Sin revisores, el cargo pasa directo a aprobación.
--  * Sin aprobadores designados, el cargo no se puede enviar.
--  * Para actuar hay que estar designado y además tener el permiso en el rol:
--    `obras.maquinaria.revisar` o `obras.maquinaria.aprobar`.
--    También debe tener la obra asignada en su usuario (o "Todas").
--  * Ausencias: a una persona designada se le puede pausar la exigencia por
--    un período (vacaciones) o designarle un suplente. Al suplente no se le
--    exige el permiso en su rol, pero sí tener la obra asignada. Se aplica
--    al enviar el cargo.
--  * Mientras está en la obra o aprobado, el cargo no se edita ni se elimina.
--    Reabrirlo exige un motivo y queda en el historial.
-- No modifica reportes, asignaciones ni costos de la obra.

create table if not exists public.maquinaria_cargos_obra_flujo (
  empresa text not null,
  obra_id integer not null references public.obras(id) on delete cascade,
  revisores integer[] not null default '{}',
  aprobadores integer[] not null default '{}',
  -- [{usuario_id, paso: 'revisores'|'aprobadores', suplente_id, desde, hasta}]
  ausencias jsonb not null default '[]'::jsonb,
  actualizado_por uuid default auth.uid(),
  actualizado_por_nombre text,
  actualizado_at timestamptz not null default now(),
  primary key (empresa, obra_id)
);

create index if not exists maquinaria_cargos_obra_flujo_obra_idx on public.maquinaria_cargos_obra_flujo (obra_id);

alter table public.maquinaria_cargos_obra_flujo enable row level security;

revoke all on public.maquinaria_cargos_obra_flujo from public, anon, authenticated;
grant select, insert, update, delete on public.maquinaria_cargos_obra_flujo to authenticated;

create policy cargos_obra_flujo_lectura on public.maquinaria_cargos_obra_flujo
  for select to authenticated
  using ((select private.obraxis_actor_can_access_company(empresa)));

create policy cargos_obra_flujo_insert on public.maquinaria_cargos_obra_flujo
  for insert to authenticated
  with check ((select private.obraxis_actor_can_access_company(empresa))
    and (select private.obraxis_permission(empresa, 'obras.maquinaria.configurar')));

create policy cargos_obra_flujo_update on public.maquinaria_cargos_obra_flujo
  for update to authenticated
  using ((select private.obraxis_actor_can_access_company(empresa))
    and (select private.obraxis_permission(empresa, 'obras.maquinaria.configurar')))
  with check ((select private.obraxis_actor_can_access_company(empresa))
    and (select private.obraxis_permission(empresa, 'obras.maquinaria.configurar')));

create policy cargos_obra_flujo_delete on public.maquinaria_cargos_obra_flujo
  for delete to authenticated
  using ((select private.obraxis_actor_can_access_company(empresa))
    and (select private.obraxis_permission(empresa, 'obras.maquinaria.configurar')));


alter table public.maquinaria_cargos_obra
  add column if not exists revision_estado text not null default 'sin_enviar'
    check (revision_estado in ('sin_enviar','revision','aprobacion','comentarios','aprobado')),
  add column if not exists revision jsonb not null default '{}'::jsonb;

alter table public.maquinaria_cargos_obra_eventos drop constraint if exists maquinaria_cargos_obra_eventos_tipo_check;
alter table public.maquinaria_cargos_obra_eventos add constraint maquinaria_cargos_obra_eventos_tipo_check
  check (tipo in ('borrador','emitido','editado','enviado','visto_bueno','aprobado','comentario','reabierto'));


-- El estado de revisión solo cambia por las funciones de abajo, y un cargo
-- que está en la obra o aprobado no se edita ni se elimina directamente.
create or replace function private.maquinaria_cargos_obra_guard()
returns trigger language plpgsql set search_path to '' as $$
begin
  if coalesce(current_setting('obraxis.cargo_revision', true), '') = '1' then
    return coalesce(new, old);
  end if;
  if old.revision_estado in ('revision','aprobacion','aprobado') then
    raise exception 'Este cargo está en revisión de la obra o aprobado. Reábrelo para cambiarlo.';
  end if;
  if tg_op = 'UPDATE' and (new.revision_estado is distinct from old.revision_estado or new.revision is distinct from old.revision) then
    raise exception 'El estado de revisión del cargo no se cambia directamente.';
  end if;
  return coalesce(new, old);
end $$;

drop trigger if exists maquinaria_cargos_obra_guard on public.maquinaria_cargos_obra;
create trigger maquinaria_cargos_obra_guard before update or delete on public.maquinaria_cargos_obra
  for each row execute function private.maquinaria_cargos_obra_guard();


-- Aplica las ausencias vigentes hoy: quien está ausente se reemplaza por su suplente o se omite.
create or replace function private.maquinaria_cargo_obra_efectivos(p_ids integer[], p_ausencias jsonb, p_paso text, p_empresa text)
returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare result integer[] := '{}'; replaced jsonb := '{}'::jsonb; person integer; absence jsonb; substitute integer;
  today date := (now() at time zone 'America/Santiago')::date;
begin
  foreach person in array p_ids loop
    absence := null;
    select x into absence from jsonb_array_elements(coalesce(p_ausencias, '[]'::jsonb)) x
      where (x->>'usuario_id')::integer = person and x->>'paso' = p_paso
        and coalesce(nullif(x->>'desde', '')::date, today) <= today and coalesce(nullif(x->>'hasta', '')::date, today) >= today limit 1;
    if absence is null then
      if not (person = any(result)) then result := result || person; end if;
    else
      substitute := nullif(absence->>'suplente_id', '')::integer;
      if substitute is not null and exists(select 1 from public.usuarios u where u.id = substitute and u.empresa = p_empresa) then
        if not (substitute = any(result)) then result := result || substitute; end if;
        if not (substitute = any(p_ids)) then replaced := replaced || jsonb_build_object(substitute::text, person); end if;
      end if;
    end if;
  end loop;
  return jsonb_build_object('ids', to_jsonb(result), 'reemplazos', replaced);
end $$;


-- Personas del flujo de una obra: las guardadas desde Obras o, si no hay, las de la ficha.
create or replace function private.maquinaria_cargo_obra_flujo(p_empresa text, p_obra_id integer)
returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare saved record; work record; reviewers integer[]; approvers integer[]; manual boolean; r jsonb; a jsonb;
begin
  select * into saved from public.maquinaria_cargos_obra_flujo f where f.empresa = p_empresa and f.obra_id = p_obra_id;
  manual := found;
  if manual then
    reviewers := saved.revisores; approvers := saved.aprobadores;
  else
    select o.oficina_tecnica, o.admin_contrato into work from public.obras o where o.id = p_obra_id and o.empresa = p_empresa;
    select coalesce(array_agg(u.id order by u.id), '{}') into reviewers from public.usuarios u
      where u.empresa = p_empresa and nullif(trim(work.oficina_tecnica), '') is not null and lower(trim(u.nombre)) = lower(trim(work.oficina_tecnica));
    select coalesce(array_agg(u.id order by u.id), '{}') into approvers from public.usuarios u
      where u.empresa = p_empresa and nullif(trim(work.admin_contrato), '') is not null and lower(trim(u.nombre)) = lower(trim(work.admin_contrato));
  end if;
  -- Solo cuentan usuarios que siguen existiendo en la empresa.
  select coalesce(array_agg(u.id order by u.id), '{}') into reviewers from public.usuarios u where u.empresa = p_empresa and u.id = any(reviewers);
  select coalesce(array_agg(u.id order by u.id), '{}') into approvers from public.usuarios u where u.empresa = p_empresa and u.id = any(approvers);
  r := private.maquinaria_cargo_obra_efectivos(reviewers, case when manual then saved.ausencias end, 'revisores', p_empresa);
  a := private.maquinaria_cargo_obra_efectivos(approvers, case when manual then saved.ausencias end, 'aprobadores', p_empresa);
  return jsonb_build_object('revisores', r->'ids', 'aprobadores', a->'ids', 'reemplazos', (r->'reemplazos') || (a->'reemplazos'), 'origen', case when manual then 'manual' else 'ficha' end);
end $$;

create or replace function private.maquinaria_cargo_obra_ids(p_value jsonb)
returns integer[] language sql immutable set search_path to '' as $$
  select coalesce(array_agg(x::integer), '{}') from jsonb_array_elements_text(coalesce(p_value, '[]'::jsonb)) x;
$$;


-- La obra está asignada al usuario: su lista de obras la nombra o dice "Todas".
create or replace function private.maquinaria_cargo_obra_asignada(p_usuario_id integer, p_obra_id integer)
returns boolean language sql stable security definer set search_path to '' as $$
  select exists(select 1 from public.usuarios u join public.obras o on o.id = p_obra_id and o.empresa = u.empresa
    cross join lateral unnest(string_to_array(coalesce(u.obras, ''), ',')) as name
    where u.id = p_usuario_id and lower(trim(name)) in ('todas', lower(trim(o.nombre))));
$$;


-- Maquinaria envía (o reenvía) el cargo a la obra.
create or replace function public.maquinaria_cargo_obra_enviar(p_cargo_id bigint, p_comentario text default null)
returns public.maquinaria_cargos_obra language plpgsql security definer set search_path to '' as $$
declare cargo public.maquinaria_cargos_obra; actor record; flow jsonb; reviewers integer[]; approvers integer[]; next_state text; note text := nullif(trim(coalesce(p_comentario, '')), '');
begin
  select * into cargo from public.maquinaria_cargos_obra c where c.id = p_cargo_id for update;
  if not found or not private.obraxis_actor_can_access_company(cargo.empresa) then raise exception 'No se encontró el cargo.'; end if;
  if not private.obraxis_permission(cargo.empresa, 'maquinaria.asignaciones.editar') then raise exception 'Tu rol no permite enviar cargos a la obra.'; end if;
  if cargo.estado <> 'emitido' then raise exception 'Solo se envía un cargo emitido.'; end if;
  if cargo.revision_estado not in ('sin_enviar','comentarios') then raise exception 'Este cargo ya está en la obra.'; end if;
  select u.id, u.nombre into actor from public.usuarios u where u.auth_user_id = auth.uid() limit 1;
  flow := private.maquinaria_cargo_obra_flujo(cargo.empresa, cargo.obra_id);
  reviewers := private.maquinaria_cargo_obra_ids(flow->'revisores');
  approvers := private.maquinaria_cargo_obra_ids(flow->'aprobadores');
  if cardinality(approvers) = 0 then raise exception 'No hay nadie disponible para aprobar: falta designar quién aprueba en la obra, o está ausente sin suplente.'; end if;
  next_state := case when cardinality(reviewers) = 0 then 'aprobacion' else 'revision' end;
  perform set_config('obraxis.cargo_revision', '1', true);
  update public.maquinaria_cargos_obra c set revision_estado = next_state,
    revision = jsonb_build_object('revisores', to_jsonb(reviewers), 'aprobadores', to_jsonb(approvers), 'vistos', '[]'::jsonb, 'aprobaciones', '[]'::jsonb, 'reemplazos', coalesce(flow->'reemplazos', '{}'::jsonb),
      'enviado_at', now(), 'enviado_por_nombre', actor.nombre, 'envios', coalesce((cargo.revision->>'envios')::integer, 0) + 1)
    where c.id = cargo.id returning * into cargo;
  perform set_config('obraxis.cargo_revision', '', true);
  insert into public.maquinaria_cargos_obra_eventos (cargo_id, empresa, tipo, detalle, total, autor_nombre)
    values (cargo.id, cargo.empresa, 'enviado', note, cargo.total, actor.nombre);
  return cargo;
end $$;


-- La obra da su visto bueno, aprueba o comenta.
create or replace function public.maquinaria_cargo_obra_decidir(p_cargo_id bigint, p_accion text, p_comentario text default null)
returns public.maquinaria_cargos_obra language plpgsql security definer set search_path to '' as $$
declare cargo public.maquinaria_cargos_obra; actor record; reviewers integer[]; approvers integer[]; seen integer[]; approved integer[];
  step text; next_state text; event_type text; substitute boolean; note text := nullif(trim(coalesce(p_comentario, '')), '');
begin
  if p_accion not in ('aprobar','comentar') then raise exception 'Acción no admitida.'; end if;
  select * into cargo from public.maquinaria_cargos_obra c where c.id = p_cargo_id for update;
  if not found or not private.obraxis_actor_can_access_company(cargo.empresa) then raise exception 'No se encontró el cargo.'; end if;
  step := cargo.revision_estado;
  if step not in ('revision','aprobacion') then raise exception 'Este cargo no está esperando a la obra.'; end if;
  select u.id, u.nombre into actor from public.usuarios u where u.auth_user_id = auth.uid() limit 1;
  if actor.id is null then raise exception 'No se encontró tu usuario.'; end if;
  if not private.maquinaria_cargo_obra_asignada(actor.id, cargo.obra_id) then raise exception 'Esta obra no está asignada a tu usuario.'; end if;
  reviewers := private.maquinaria_cargo_obra_ids(cargo.revision->'revisores');
  approvers := private.maquinaria_cargo_obra_ids(cargo.revision->'aprobadores');
  seen := private.maquinaria_cargo_obra_ids(cargo.revision->'vistos');
  approved := private.maquinaria_cargo_obra_ids(cargo.revision->'aprobaciones');
  -- Al suplente no se le exige el permiso del rol: lo habilita la suplencia, solo para este cargo.
  substitute := coalesce(cargo.revision->'reemplazos', '{}'::jsonb) ? actor.id::text;
  if step = 'revision' then
    if not (actor.id = any(reviewers)) then raise exception 'No estás designado para revisar los cargos de esta obra.'; end if;
    if not substitute and not private.obraxis_permission(cargo.empresa, 'obras.maquinaria.revisar') then raise exception 'Tu rol no tiene permiso para revisar cargos de equipos.'; end if;
  else
    if not (actor.id = any(approvers)) then raise exception 'No estás designado para aprobar los cargos de esta obra.'; end if;
    if not substitute and not private.obraxis_permission(cargo.empresa, 'obras.maquinaria.aprobar') then raise exception 'Tu rol no tiene permiso para aprobar cargos de equipos.'; end if;
  end if;
  if p_accion = 'comentar' then
    if note is null then raise exception 'Escribe el comentario para Maquinaria.'; end if;
    next_state := 'comentarios'; event_type := 'comentario';
  elsif step = 'revision' then
    if actor.id = any(seen) then raise exception 'Ya diste tu visto bueno a este cargo.'; end if;
    seen := seen || actor.id; event_type := 'visto_bueno';
    if reviewers <@ seen then
      -- Quien revisó y también aprueba no tiene que actuar dos veces.
      select coalesce(array_agg(x), '{}') into approved from unnest(approvers) x where x = any(seen);
      next_state := case when approvers <@ approved then 'aprobado' else 'aprobacion' end;
    else next_state := 'revision'; end if;
  else
    if actor.id = any(approved) then raise exception 'Ya aprobaste este cargo.'; end if;
    approved := approved || actor.id; event_type := 'aprobado';
    next_state := case when approvers <@ approved then 'aprobado' else 'aprobacion' end;
  end if;
  if substitute then
    note := concat_ws(E'\n', 'En reemplazo de ' || coalesce((select u.nombre from public.usuarios u where u.id = (cargo.revision->'reemplazos'->>actor.id::text)::integer), 'la persona titular') || '.', note);
  end if;
  perform set_config('obraxis.cargo_revision', '1', true);
  update public.maquinaria_cargos_obra c set revision_estado = next_state,
    revision = cargo.revision || jsonb_build_object('vistos', to_jsonb(seen), 'aprobaciones', to_jsonb(approved))
      || case when next_state = 'aprobado' then jsonb_build_object('aprobado_at', now()) else '{}'::jsonb end
    where c.id = cargo.id returning * into cargo;
  perform set_config('obraxis.cargo_revision', '', true);
  insert into public.maquinaria_cargos_obra_eventos (cargo_id, empresa, tipo, detalle, total, autor_nombre)
    values (cargo.id, cargo.empresa, event_type, note, cargo.total, actor.nombre);
  return cargo;
end $$;


-- Maquinaria reabre un cargo que está en la obra o aprobado. Exige motivo.
create or replace function public.maquinaria_cargo_obra_reabrir(p_cargo_id bigint, p_motivo text)
returns public.maquinaria_cargos_obra language plpgsql security definer set search_path to '' as $$
declare cargo public.maquinaria_cargos_obra; actor record; note text := nullif(trim(coalesce(p_motivo, '')), '');
begin
  select * into cargo from public.maquinaria_cargos_obra c where c.id = p_cargo_id for update;
  if not found or not private.obraxis_actor_can_access_company(cargo.empresa) then raise exception 'No se encontró el cargo.'; end if;
  if not private.obraxis_permission(cargo.empresa, 'maquinaria.asignaciones.editar') then raise exception 'Tu rol no permite reabrir cargos.'; end if;
  if cargo.revision_estado not in ('revision','aprobacion','aprobado') then raise exception 'Este cargo no necesita reabrirse.'; end if;
  if note is null then raise exception 'Escribe el motivo para reabrir el cargo.'; end if;
  select u.id, u.nombre into actor from public.usuarios u where u.auth_user_id = auth.uid() limit 1;
  perform set_config('obraxis.cargo_revision', '1', true);
  update public.maquinaria_cargos_obra c set revision_estado = 'sin_enviar',
    revision = jsonb_build_object('envios', coalesce((cargo.revision->>'envios')::integer, 0)) where c.id = cargo.id returning * into cargo;
  perform set_config('obraxis.cargo_revision', '', true);
  insert into public.maquinaria_cargos_obra_eventos (cargo_id, empresa, tipo, detalle, total, autor_nombre)
    values (cargo.id, cargo.empresa, 'reabierto', note, cargo.total, actor.nombre);
  return cargo;
end $$;

revoke all on function public.maquinaria_cargo_obra_enviar(bigint, text) from public, anon;
revoke all on function public.maquinaria_cargo_obra_decidir(bigint, text, text) from public, anon;
revoke all on function public.maquinaria_cargo_obra_reabrir(bigint, text) from public, anon;
grant execute on function public.maquinaria_cargo_obra_enviar(bigint, text) to authenticated;
grant execute on function public.maquinaria_cargo_obra_decidir(bigint, text, text) to authenticated;
grant execute on function public.maquinaria_cargo_obra_reabrir(bigint, text) to authenticated;
