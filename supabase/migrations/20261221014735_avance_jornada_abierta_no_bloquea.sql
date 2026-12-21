-- Vale el registro que ocurra primero en el día (decisión de Ignacio, 21-12-2026).
-- Una jornada por especialidad ya cerrada o conciliada sigue impidiendo informar otra
-- cantidad para esa partida y fecha (sin duplicados). Una jornada todavía abierta ya no
-- lo impide: si se informa la cantidad primero, specialty_api rechaza luego esa jornada.
create or replace function private.guard_specialty_progress() returns trigger language plpgsql security definer set search_path='' as $$
begin
 perform pg_catalog.pg_advisory_xact_lock(78231,case when tg_op='DELETE' then old.obra_id else new.obra_id end);
 if tg_op in ('UPDATE','DELETE') and (old.specialty_session_id is not null or exists(select 1 from private.specialty_sessions where old.id=any(report_ids))) then raise exception 'Este avance está vinculado a una jornada por especialidad; no puede editarse como reporte por unidades';end if;
 if tg_op='DELETE' then return old;end if;
 if new.specialty_session_id is not null then
  if current_setting('obraxis.specialty_write',true) is distinct from new.specialty_session_id::text then raise exception 'El avance por especialidad se genera únicamente al cerrar la jornada';end if;
 elsif exists(select 1 from private.specialty_sessions s join public.partidas_obra p on p.id=s.partida_id where s.obra_id=new.obra_id and (s.partida_id=new.partida_id or (new.partida_id is null and lower(trim(p.partida))=lower(trim(new.partida)))) and s.fecha=(new.created_at at time zone 'America/Santiago')::date and s.estado<>'abierta') then
  raise exception 'El avance de esta partida y fecha ya quedó registrado al cerrar la jornada por especialidad. No se puede informar otra cantidad';
 end if;
 return new;
end $$;
