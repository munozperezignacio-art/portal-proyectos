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
--  * Sin nadie disponible para aprobar, el cargo no se puede enviar, y nunca
--    queda aprobado sin que al menos una persona lo apruebe.
--  * Para actuar hay que estar designado y además tener el permiso en el rol:
--    `obras.maquinaria.revisar` o `obras.maquinaria.aprobar`.
--    También debe tener la obra asignada en su usuario (o "Todas").
--  * Ausencias: a una persona designada se le puede pausar la exigencia por
--    un período (vacaciones) o designarle un suplente. Al suplente no se le
--    exige el permiso en su rol, pero sí tener la obra asignada. Vale también
--    para los cargos que ya están en la obra.
--  * Mientras está en la obra o aprobado, el cargo no se edita ni se elimina.
--    Reabrirlo exige un motivo y queda en el historial.
--  * Cada cambio de manos deja un aviso en el centro de notificaciones.
-- No modifica reportes, asignaciones ni costos de la obra.

-- El administrador de la ficha puede ser temporal mientras se define el definitivo.
alter table public.obras add column if not exists admin_contrato_temporal boolean not null default false;

create or replace function public.obra_admin_contrato_temporal(p_empresa text, p_obra integer, p_temporal boolean)
returns boolean language plpgsql security definer set search_path to '' as $$
begin
  if not private.obraxis_actor_can_access_company(p_empresa) or not private.obraxis_permission(p_empresa, 'obras.ficha.editar') then
    raise exception 'No tienes permiso para editar la ficha de este proyecto' using errcode = '42501';
  end if;
  update public.obras set admin_contrato_temporal = coalesce(p_temporal, false) where id = p_obra and empresa = p_empresa;
  if not found then raise exception 'Proyecto no disponible en esta empresa'; end if;
  return coalesce(p_temporal, false);
end $$;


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
  -- {revisores, aprobadores: titulares al enviar; vistos, aprobaciones: titulares ya cumplidos;
  --  actuaron: usuarios que actuaron; enviado_por_id, enviado_at, aprobado_at, envios}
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


create or replace function private.maquinaria_cargo_obra_ids(p_value jsonb)
returns integer[] language sql immutable set search_path to '' as $$
  select coalesce(array_agg(x::integer), '{}') from jsonb_array_elements_text(coalesce(p_value, '[]'::jsonb)) x;
$$;

-- Personas designadas en una obra: las guardadas desde Obras o, si no hay, las de la ficha.
create or replace function private.maquinaria_cargo_obra_flujo(p_empresa text, p_obra_id integer)
returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare saved record; work record; reviewers integer[]; approvers integer[]; manual boolean;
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
  return jsonb_build_object('revisores', to_jsonb(reviewers), 'aprobadores', to_jsonb(approvers), 'origen', case when manual then 'manual' else 'ficha' end);
end $$;

-- Quién actúa hoy por cada persona designada: ella misma, su suplente si tiene una
-- ausencia vigente, o nadie (actor nulo) si está ausente sin suplente.
create or replace function private.maquinaria_cargo_obra_actores(p_empresa text, p_obra_id integer, p_paso text, p_titulares integer[])
returns table(titular integer, actor integer) language sql stable security definer set search_path to '' as $$
  select t.id,
    case when a.x is null then t.id
      when exists(select 1 from public.usuarios u where u.empresa = p_empresa and u.id = nullif(a.x->>'suplente_id', '')::integer) then nullif(a.x->>'suplente_id', '')::integer
      else null end
  from unnest(p_titulares) with ordinality t(id, n)
  left join lateral (
    select x from public.maquinaria_cargos_obra_flujo f, jsonb_array_elements(f.ausencias) x
    where f.empresa = p_empresa and f.obra_id = p_obra_id and (x->>'usuario_id')::integer = t.id and x->>'paso' = p_paso
      and coalesce(nullif(x->>'desde', '')::date, (now() at time zone 'America/Santiago')::date) <= (now() at time zone 'America/Santiago')::date
      and coalesce(nullif(x->>'hasta', '')::date, (now() at time zone 'America/Santiago')::date) >= (now() at time zone 'America/Santiago')::date
    limit 1) a on true
  order by t.n;
$$;

-- La obra está asignada al usuario: su lista de obras la nombra o dice "Todas".
create or replace function private.maquinaria_cargo_obra_asignada(p_usuario_id integer, p_obra_id integer)
returns boolean language sql stable security definer set search_path to '' as $$
  select exists(select 1 from public.usuarios u join public.obras o on o.id = p_obra_id and o.empresa = u.empresa
    cross join lateral unnest(string_to_array(coalesce(u.obras, ''), ',')) as name
    where u.id = p_usuario_id and lower(trim(name)) in ('todas', lower(trim(o.nombre))));
$$;

-- Aviso en el centro de notificaciones a quien le toca actuar o a quien envió el cargo.
-- Un problema con el aviso nunca debe impedir la acción.
create or replace function private.maquinaria_cargo_obra_avisar(p_cargo_id bigint)
returns void language plpgsql security definer set search_path to '' as $$
declare cargo public.maquinaria_cargos_obra; targets integer[]; title text; detail text; month text;
begin
  select * into cargo from public.maquinaria_cargos_obra c where c.id = p_cargo_id;
  if not found then return; end if;
  month := to_char(cargo.desde, 'MM/YYYY');
  if cargo.revision_estado = 'revision' then
    select coalesce(array_agg(distinct a.actor), '{}') into targets from private.maquinaria_cargo_obra_actores(cargo.empresa, cargo.obra_id, 'revisores', private.maquinaria_cargo_obra_ids(cargo.revision->'revisores')) a
      where a.actor is not null and not (a.titular = any(private.maquinaria_cargo_obra_ids(cargo.revision->'vistos')));
    title := 'Cargo de equipos ' || month || ' para revisar'; detail := 'Maquinaria envió el cargo de equipos de la obra. Revísalo en Obras, Maquinaria, Cargos de equipos.';
  elsif cargo.revision_estado = 'aprobacion' then
    select coalesce(array_agg(distinct a.actor), '{}') into targets from private.maquinaria_cargo_obra_actores(cargo.empresa, cargo.obra_id, 'aprobadores', private.maquinaria_cargo_obra_ids(cargo.revision->'aprobadores')) a
      where a.actor is not null and not (a.titular = any(private.maquinaria_cargo_obra_ids(cargo.revision->'aprobaciones')));
    title := 'Cargo de equipos ' || month || ' para aprobar'; detail := 'El cargo de equipos de la obra espera tu aprobación en Obras, Maquinaria, Cargos de equipos.';
  elsif cargo.revision_estado in ('comentarios','aprobado') then
    targets := array_remove(array[nullif(cargo.revision->>'enviado_por_id', '')::integer], null);
    title := 'Cargo de equipos ' || month || case when cargo.revision_estado = 'aprobado' then ' aprobado' else ' con comentarios' end;
    detail := case when cargo.revision_estado = 'aprobado' then 'La obra aprobó el cargo de equipos.' else 'La obra devolvió el cargo de equipos con comentarios. Respóndelo en Maquinaria, Cargo a obra.' end;
  else return; end if;
  insert into public.notificaciones_entregas (empresa, obra_nombre, evento_codigo, canal, destinatario, asunto, estado, payload, enviada_at)
    select cargo.empresa, cargo.obra_nombre, 'maquinaria_cargo_obra_' || cargo.revision_estado, 'Plataforma', u.id::text, title, 'Enviada',
      jsonb_build_object('detalle', detail, 'obra_id', cargo.obra_id, 'cargo_id', cargo.id,
        'event_id', 'cargo-obra:' || cargo.id || ':' || cargo.revision_estado || ':' || coalesce(cargo.revision->>'envios', '0') || ':' || u.id), now()
    from public.usuarios u where u.empresa = cargo.empresa and u.id = any(targets);
exception when others then
  raise warning 'No se pudo registrar el aviso del cargo %: %', p_cargo_id, sqlerrm;
end $$;

-- Avanza el cargo si ya actuaron todas las personas a las que hoy se les exige.
-- Devuelve true si cambió de estado.
create or replace function private.maquinaria_cargo_obra_evaluar(p_cargo_id bigint)
returns boolean language plpgsql security definer set search_path to '' as $$
declare cargo public.maquinaria_cargos_obra; done integer[]; approved integer[]; acted integer[]; pending integer; next_state text;
begin
  select * into cargo from public.maquinaria_cargos_obra c where c.id = p_cargo_id for update;
  if not found or cargo.revision_estado not in ('revision','aprobacion') then return false; end if;
  next_state := cargo.revision_estado;
  done := private.maquinaria_cargo_obra_ids(cargo.revision->'vistos');
  approved := private.maquinaria_cargo_obra_ids(cargo.revision->'aprobaciones');
  acted := private.maquinaria_cargo_obra_ids(cargo.revision->'actuaron');
  if next_state = 'revision' then
    select count(*) into pending from private.maquinaria_cargo_obra_actores(cargo.empresa, cargo.obra_id, 'revisores', private.maquinaria_cargo_obra_ids(cargo.revision->'revisores')) a
      where a.actor is not null and not (a.titular = any(done));
    if pending = 0 then
      next_state := 'aprobacion';
      -- Quien revisó y también aprueba no tiene que actuar dos veces.
      select coalesce(array_agg(distinct s.x), '{}') into approved from (
        select unnest(approved) x union
        select a.titular from private.maquinaria_cargo_obra_actores(cargo.empresa, cargo.obra_id, 'aprobadores', private.maquinaria_cargo_obra_ids(cargo.revision->'aprobadores')) a where a.actor = any(acted)) s;
    end if;
  end if;
  if next_state = 'aprobacion' then
    select count(*) into pending from private.maquinaria_cargo_obra_actores(cargo.empresa, cargo.obra_id, 'aprobadores', private.maquinaria_cargo_obra_ids(cargo.revision->'aprobadores')) a
      where a.actor is not null and not (a.titular = any(approved));
    -- Nunca queda aprobado sin que al menos una persona lo haya aprobado.
    if pending = 0 and cardinality(approved) > 0 then next_state := 'aprobado'; end if;
  end if;
  if next_state = cargo.revision_estado then return false; end if;
  perform set_config('obraxis.cargo_revision', '1', true);
  update public.maquinaria_cargos_obra c set revision_estado = next_state,
    revision = cargo.revision || jsonb_build_object('aprobaciones', to_jsonb(approved))
      || case when next_state = 'aprobado' then jsonb_build_object('aprobado_at', now()) else '{}'::jsonb end
    where c.id = cargo.id;
  perform set_config('obraxis.cargo_revision', '', true);
  return true;
end $$;


-- Maquinaria envía (o reenvía) el cargo a la obra.
create or replace function public.maquinaria_cargo_obra_enviar(p_cargo_id bigint, p_comentario text default null)
returns public.maquinaria_cargos_obra language plpgsql security definer set search_path to '' as $$
declare cargo public.maquinaria_cargos_obra; actor record; flow jsonb; reviewers integer[]; approvers integer[]; note text := nullif(trim(coalesce(p_comentario, '')), '');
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
  if not exists(select 1 from private.maquinaria_cargo_obra_actores(cargo.empresa, cargo.obra_id, 'aprobadores', approvers) a where a.actor is not null) then
    raise exception 'No hay nadie disponible para aprobar: falta designar quién aprueba en la obra, o está ausente sin suplente.';
  end if;
  perform set_config('obraxis.cargo_revision', '1', true);
  update public.maquinaria_cargos_obra c set revision_estado = 'revision',
    revision = jsonb_build_object('revisores', to_jsonb(reviewers), 'aprobadores', to_jsonb(approvers), 'vistos', '[]'::jsonb, 'aprobaciones', '[]'::jsonb, 'actuaron', '[]'::jsonb,
      'enviado_at', now(), 'enviado_por_id', actor.id, 'enviado_por_nombre', actor.nombre, 'envios', coalesce((cargo.revision->>'envios')::integer, 0) + 1)
    where c.id = cargo.id;
  perform set_config('obraxis.cargo_revision', '', true);
  insert into public.maquinaria_cargos_obra_eventos (cargo_id, empresa, tipo, detalle, total, autor_nombre)
    values (cargo.id, cargo.empresa, 'enviado', note, cargo.total, actor.nombre);
  -- Sin revisores disponibles pasa directo a aprobación.
  perform private.maquinaria_cargo_obra_evaluar(cargo.id);
  perform private.maquinaria_cargo_obra_avisar(cargo.id);
  select * into cargo from public.maquinaria_cargos_obra c where c.id = p_cargo_id;
  return cargo;
end $$;


-- La obra da su visto bueno, aprueba o comenta.
create or replace function public.maquinaria_cargo_obra_decidir(p_cargo_id bigint, p_accion text, p_comentario text default null)
returns public.maquinaria_cargos_obra language plpgsql security definer set search_path to '' as $$
declare cargo public.maquinaria_cargos_obra; actor record; step text; paso text; titulares integer[]; done integer[]; acted integer[]; mine integer[];
  substitute boolean; replaced text; changed boolean := false; note text := nullif(trim(coalesce(p_comentario, '')), '');
begin
  if p_accion not in ('aprobar','comentar') then raise exception 'Acción no admitida.'; end if;
  select * into cargo from public.maquinaria_cargos_obra c where c.id = p_cargo_id for update;
  if not found or not private.obraxis_actor_can_access_company(cargo.empresa) then raise exception 'No se encontró el cargo.'; end if;
  -- Si una ausencia cambió quién debe actuar, primero se pone al día.
  if private.maquinaria_cargo_obra_evaluar(cargo.id) then
    perform private.maquinaria_cargo_obra_avisar(cargo.id);
    select * into cargo from public.maquinaria_cargos_obra c where c.id = p_cargo_id for update;
  end if;
  step := cargo.revision_estado;
  if step not in ('revision','aprobacion') then raise exception 'Este cargo no está esperando a la obra.'; end if;
  select u.id, u.nombre into actor from public.usuarios u where u.auth_user_id = auth.uid() limit 1;
  if actor.id is null then raise exception 'No se encontró tu usuario.'; end if;
  paso := case when step = 'revision' then 'revisores' else 'aprobadores' end;
  titulares := private.maquinaria_cargo_obra_ids(cargo.revision->paso);
  done := private.maquinaria_cargo_obra_ids(cargo.revision->(case when step = 'revision' then 'vistos' else 'aprobaciones' end));
  acted := private.maquinaria_cargo_obra_ids(cargo.revision->'actuaron');
  -- Titulares por los que esta persona actúa hoy y que aún no están cumplidos.
  select coalesce(array_agg(a.titular), '{}') into mine from private.maquinaria_cargo_obra_actores(cargo.empresa, cargo.obra_id, paso, titulares) a
    where a.actor = actor.id and not (a.titular = any(done));
  if cardinality(mine) = 0 then
    if exists(select 1 from private.maquinaria_cargo_obra_actores(cargo.empresa, cargo.obra_id, paso, titulares) a where a.actor = actor.id) then
      raise exception '%', case when step = 'revision' then 'Ya diste tu visto bueno a este cargo.' else 'Ya aprobaste este cargo.' end;
    end if;
    raise exception '%', case when step = 'revision' then 'No estás designado para revisar los cargos de esta obra.' else 'No estás designado para aprobar los cargos de esta obra.' end;
  end if;
  -- Al suplente no se le exige el permiso del rol: lo habilita la suplencia, solo para estos cargos.
  substitute := not (actor.id = any(mine));
  if not substitute and not private.obraxis_permission(cargo.empresa, case when step = 'revision' then 'obras.maquinaria.revisar' else 'obras.maquinaria.aprobar' end) then
    raise exception '%', case when step = 'revision' then 'Tu rol no tiene permiso para revisar cargos de equipos.' else 'Tu rol no tiene permiso para aprobar cargos de equipos.' end;
  end if;
  if not private.maquinaria_cargo_obra_asignada(actor.id, cargo.obra_id) then raise exception 'Esta obra no está asignada a tu usuario.'; end if;
  if p_accion = 'comentar' and note is null then raise exception 'Escribe el comentario para Maquinaria.'; end if;
  select string_agg(u.nombre, ', ' order by u.nombre) into replaced from public.usuarios u where u.id = any(mine) and u.id <> actor.id;
  if replaced is not null then note := concat_ws(E'\n', 'En reemplazo de ' || replaced || '.', note); end if;
  perform set_config('obraxis.cargo_revision', '1', true);
  if p_accion = 'comentar' then
    update public.maquinaria_cargos_obra c set revision_estado = 'comentarios' where c.id = cargo.id;
    changed := true;
  else
    update public.maquinaria_cargos_obra c set revision = cargo.revision
        || jsonb_build_object(case when step = 'revision' then 'vistos' else 'aprobaciones' end, to_jsonb(done || mine), 'actuaron', to_jsonb(acted || actor.id))
      where c.id = cargo.id;
  end if;
  perform set_config('obraxis.cargo_revision', '', true);
  insert into public.maquinaria_cargos_obra_eventos (cargo_id, empresa, tipo, detalle, total, autor_nombre)
    values (cargo.id, cargo.empresa, case when p_accion = 'comentar' then 'comentario' when step = 'revision' then 'visto_bueno' else 'aprobado' end, note, cargo.total, actor.nombre);
  if p_accion = 'aprobar' then changed := private.maquinaria_cargo_obra_evaluar(cargo.id); end if;
  if changed then perform private.maquinaria_cargo_obra_avisar(cargo.id); end if;
  select * into cargo from public.maquinaria_cargos_obra c where c.id = p_cargo_id;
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


-- Pone al día los cargos que están en la obra: una ausencia que empezó o terminó
-- puede cambiar quién debe actuar. Las pantallas la llaman al abrir.
create or replace function public.maquinaria_cargos_obra_reevaluar(p_empresa text)
returns integer language plpgsql security definer set search_path to '' as $$
declare item record; changed integer := 0;
begin
  if not private.obraxis_actor_can_access_company(p_empresa) then return 0; end if;
  for item in select c.id from public.maquinaria_cargos_obra c where c.empresa = p_empresa and c.revision_estado in ('revision','aprobacion') loop
    if private.maquinaria_cargo_obra_evaluar(item.id) then changed := changed + 1; perform private.maquinaria_cargo_obra_avisar(item.id); end if;
  end loop;
  return changed;
end $$;

-- Al cambiar las personas o ausencias de una obra, sus cargos en curso se ponen al día.
create or replace function private.maquinaria_cargos_obra_flujo_cambio()
returns trigger language plpgsql security definer set search_path to '' as $$
declare item record; v_empresa text := coalesce(new.empresa, old.empresa); v_obra integer := coalesce(new.obra_id, old.obra_id);
begin
  for item in select c.id from public.maquinaria_cargos_obra c where c.empresa = v_empresa and c.obra_id = v_obra and c.revision_estado in ('revision','aprobacion') loop
    if private.maquinaria_cargo_obra_evaluar(item.id) then perform private.maquinaria_cargo_obra_avisar(item.id); end if;
  end loop;
  return null;
end $$;

drop trigger if exists maquinaria_cargos_obra_flujo_cambio on public.maquinaria_cargos_obra_flujo;
create trigger maquinaria_cargos_obra_flujo_cambio after insert or update or delete on public.maquinaria_cargos_obra_flujo
  for each row execute function private.maquinaria_cargos_obra_flujo_cambio();

revoke all on function public.obra_admin_contrato_temporal(text, integer, boolean) from public, anon;
revoke all on function public.maquinaria_cargo_obra_enviar(bigint, text) from public, anon;
revoke all on function public.maquinaria_cargo_obra_decidir(bigint, text, text) from public, anon;
revoke all on function public.maquinaria_cargo_obra_reabrir(bigint, text) from public, anon;
revoke all on function public.maquinaria_cargos_obra_reevaluar(text) from public, anon;
grant execute on function public.obra_admin_contrato_temporal(text, integer, boolean) to authenticated;
grant execute on function public.maquinaria_cargo_obra_enviar(bigint, text) to authenticated;
grant execute on function public.maquinaria_cargo_obra_decidir(bigint, text, text) to authenticated;
grant execute on function public.maquinaria_cargo_obra_reabrir(bigint, text) to authenticated;
grant execute on function public.maquinaria_cargos_obra_reevaluar(text) to authenticated;
