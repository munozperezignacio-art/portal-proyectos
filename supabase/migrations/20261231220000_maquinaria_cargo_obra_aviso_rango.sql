-- Avisos del cargo a obra: el título nombra el rango de fechas del cargo en vez del mes,
-- porque un cargo puede ser parcial o cruzar dos meses. Solo reemplaza esta función.

-- Aviso en el centro de notificaciones a quien le toca actuar o a quien envió el cargo.
-- Un problema con el aviso nunca debe impedir la acción.
create or replace function private.maquinaria_cargo_obra_avisar(p_cargo_id bigint)
returns void language plpgsql security definer set search_path to '' as $$
declare cargo public.maquinaria_cargos_obra; targets integer[]; title text; detail text; rango text;
begin
  select * into cargo from public.maquinaria_cargos_obra c where c.id = p_cargo_id;
  if not found then return; end if;
  -- El cargo vale por el rango de fechas con que se emitió, no por un mes calendario.
  rango := 'del ' || to_char(cargo.desde, 'DD/MM/YYYY') || ' al ' || to_char(cargo.hasta, 'DD/MM/YYYY');
  if cargo.revision_estado = 'revision' then
    select coalesce(array_agg(distinct a.actor), '{}') into targets from private.maquinaria_cargo_obra_actores(cargo.empresa, cargo.obra_id, 'revisores', private.maquinaria_cargo_obra_ids(cargo.revision->'revisores')) a
      where a.actor is not null and not (a.titular = any(private.maquinaria_cargo_obra_ids(cargo.revision->'vistos')));
    title := 'Cargo de equipos ' || rango || ' para revisar'; detail := 'Maquinaria envió el cargo de equipos de la obra. Revísalo en Obras, Maquinaria, Cargos de equipos.';
  elsif cargo.revision_estado = 'aprobacion' then
    select coalesce(array_agg(distinct a.actor), '{}') into targets from private.maquinaria_cargo_obra_actores(cargo.empresa, cargo.obra_id, 'aprobadores', private.maquinaria_cargo_obra_ids(cargo.revision->'aprobadores')) a
      where a.actor is not null and not (a.titular = any(private.maquinaria_cargo_obra_ids(cargo.revision->'aprobaciones')));
    title := 'Cargo de equipos ' || rango || ' para aprobar'; detail := 'El cargo de equipos de la obra espera tu aprobación en Obras, Maquinaria, Cargos de equipos.';
  elsif cargo.revision_estado in ('comentarios','aprobado') then
    targets := array_remove(array[nullif(cargo.revision->>'enviado_por_id', '')::integer], null);
    title := 'Cargo de equipos ' || rango || case when cargo.revision_estado = 'aprobado' then ' aprobado' else ' con comentarios' end;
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
