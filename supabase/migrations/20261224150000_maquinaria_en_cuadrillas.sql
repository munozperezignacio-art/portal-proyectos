-- Maquinaria en cuadrillas: cada equipo de una obra puede pertenecer a una cuadrilla
-- desde una fecha. El cargo diario del equipo se reparte entre las partidas donde su
-- cuadrilla reportó avance ese día. Un equipo está en una sola cuadrilla por obra a la
-- vez: rige el último registro cuya fecha de inicio ya llegó. No cambia cargos, tarifas,
-- reportes ni las imputaciones de maquinaria aprobadas a mano.
create table public.obra_equipos_cuadrilla (
 id bigint generated always as identity primary key,
 empresa text not null, obra_id integer not null references public.obras(id),
 equipo_id integer not null,
 cuadrilla_id bigint references public.obra_cuadrillas(id) on delete restrict,
 desde date not null, motivo text not null,
 registrado_por uuid not null, registrado_en timestamptz not null default now()
);
create index obra_equipos_cuadrilla_equipo on public.obra_equipos_cuadrilla(empresa,obra_id,equipo_id,id desc);
create index obra_equipos_cuadrilla_cuadrilla on public.obra_equipos_cuadrilla(cuadrilla_id);
alter table public.obra_equipos_cuadrilla enable row level security;
revoke all on public.obra_equipos_cuadrilla from public,anon,authenticated;
grant select on public.obra_equipos_cuadrilla to authenticated;
create policy equipment_crew_read on public.obra_equipos_cuadrilla for select to authenticated
 using(private.rrhh_partidas_permiso(empresa,obra_id,'ver'));

create function private.asignar_equipos_cuadrilla(p_empresa text,p_obra integer,p_equipos integer[],p_cuadrilla bigint,p_desde date,p_motivo text)
returns integer language plpgsql security definer set search_path='' as $$
declare today date:=(now() at time zone 'America/Santiago')::date; total integer;
begin
 if auth.uid() is null or not private.rrhh_partidas_permiso(p_empresa,p_obra,'ver') or not private.obraxis_permission(p_empresa,'obras.personal.editar') then raise exception 'No tienes permiso para asignar equipos a cuadrillas de esta obra' using errcode='42501';end if;
 if p_desde is null or p_desde>today then raise exception 'Selecciona una fecha de inicio hasta hoy';end if;
 if p_desde<today and (not private.rrhh_partidas_permiso(p_empresa,p_obra,'editar') or not private.rrhh_partidas_permiso(p_empresa,p_obra,'aprobar')) then raise exception 'La retroactividad requiere permisos para editar y aprobar imputaciones' using errcode='42501';end if;
 if length(btrim(coalesce(p_motivo,'')))<5 then raise exception 'Indica un motivo de al menos 5 caracteres';end if;
 if p_equipos is null or cardinality(p_equipos) not between 1 and 200 or exists(select 1 from unnest(p_equipos) x where x is null) then raise exception 'Selecciona entre 1 y 200 equipos';end if;
 if not exists(select 1 from public.obras o where o.id=p_obra and o.empresa=p_empresa) then raise exception 'Obra inexistente';end if;
 if p_cuadrilla is not null and not exists(select 1 from public.obra_cuadrillas c where c.id=p_cuadrilla and c.empresa=p_empresa and c.obra_id=p_obra) then raise exception 'La cuadrilla no pertenece a esta obra';end if;
 if exists(select 1 from unnest(p_equipos) x where not exists(select 1 from public.maquinaria_periodos_costo p where p.empresa=p_empresa and p.obra_id=p_obra and p.equipo_id=x)) then raise exception 'Hay equipos que no han estado asignados a esta obra';end if;
 insert into public.obra_equipos_cuadrilla(empresa,obra_id,equipo_id,cuadrilla_id,desde,motivo,registrado_por)
 select p_empresa,p_obra,x,p_cuadrilla,p_desde,btrim(p_motivo),auth.uid() from (select distinct x from unnest(p_equipos) x) e order by x;
 get diagnostics total=row_count;
 return total;
end $$;
revoke all on function private.asignar_equipos_cuadrilla(text,integer,integer[],bigint,date,text) from public,anon;
grant execute on function private.asignar_equipos_cuadrilla(text,integer,integer[],bigint,date,text) to authenticated;
create function public.asignar_equipos_cuadrilla(p_empresa text,p_obra integer,p_equipos integer[],p_cuadrilla bigint,p_desde date,p_motivo text)
returns integer language sql security invoker set search_path='' as $$
 select private.asignar_equipos_cuadrilla(p_empresa,p_obra,p_equipos,p_cuadrilla,p_desde,p_motivo)
$$;
revoke all on function public.asignar_equipos_cuadrilla(text,integer,integer[],bigint,date,text) from public,anon;
grant execute on function public.asignar_equipos_cuadrilla(text,integer,integer[],bigint,date,text) to authenticated;

-- Equipo que no trabajó con su cuadrilla un día: se marca al registrar el avance.
-- Sigue en la cuadrilla, pero su cargo de ese día no va a las partidas de la cuadrilla
-- y queda por repartir. No elimina el cargo ni cambia la asignación.
create table public.obra_equipos_dias_sin_trabajo (
 empresa text not null, obra_id integer not null references public.obras(id),
 equipo_id integer not null, fecha date not null,
 registrado_por uuid not null, registrado_en timestamptz not null default now(),
 primary key(empresa,obra_id,equipo_id,fecha)
);
alter table public.obra_equipos_dias_sin_trabajo enable row level security;
revoke all on public.obra_equipos_dias_sin_trabajo from public,anon,authenticated;
grant select on public.obra_equipos_dias_sin_trabajo to authenticated;
create policy equipment_idle_read on public.obra_equipos_dias_sin_trabajo for select to authenticated
 using(private.obraxis_actor_can_access_company(empresa));
-- Quien registra avances necesita ver qué equipos tiene cada cuadrilla (no expone costos).
drop policy equipment_crew_read on public.obra_equipos_cuadrilla;
create policy equipment_crew_read on public.obra_equipos_cuadrilla for select to authenticated
 using(private.obraxis_actor_can_access_company(empresa));

create function private.marcar_equipos_dia_cuadrilla(p_empresa text,p_obra integer,p_fecha date,p_equipos integer[],p_trabajo boolean)
returns integer language plpgsql security definer set search_path='' as $$
declare today date:=(now() at time zone 'America/Santiago')::date; total integer;
begin
 if auth.uid() is null or not private.obraxis_actor_can_access_company(p_empresa) or p_obra=any(private.obraxis_obras_ajenas_ids())
  or not (private.obraxis_permission(p_empresa,'obras.avances.crear') or private.obraxis_permission(p_empresa,'obras.avances.editar') or private.obraxis_permission(p_empresa,'obras.personal.editar'))
  then raise exception 'No tienes permiso para registrar el trabajo de los equipos de esta obra' using errcode='42501';end if;
 if p_fecha is null or p_fecha>today then raise exception 'Selecciona una fecha hasta hoy';end if;
 if p_trabajo is null or p_equipos is null or cardinality(p_equipos) not between 1 and 200 or exists(select 1 from unnest(p_equipos) x where x is null) then raise exception 'Selecciona entre 1 y 200 equipos';end if;
 if not exists(select 1 from public.obras o where o.id=p_obra and o.empresa=p_empresa) then raise exception 'Obra inexistente';end if;
 if exists(select 1 from unnest(p_equipos) x where not exists(select 1 from public.obra_equipos_cuadrilla l where l.empresa=p_empresa and l.obra_id=p_obra and l.equipo_id=x)) then raise exception 'Hay equipos que no pertenecen a una cuadrilla de esta obra';end if;
 if p_trabajo then
  delete from public.obra_equipos_dias_sin_trabajo d where d.empresa=p_empresa and d.obra_id=p_obra and d.fecha=p_fecha and d.equipo_id=any(p_equipos);
 else
  insert into public.obra_equipos_dias_sin_trabajo(empresa,obra_id,equipo_id,fecha,registrado_por)
  select p_empresa,p_obra,x,p_fecha,auth.uid() from (select distinct x from unnest(p_equipos) x) e on conflict do nothing;
 end if;
 get diagnostics total=row_count;
 return total;
end $$;
revoke all on function private.marcar_equipos_dia_cuadrilla(text,integer,date,integer[],boolean) from public,anon;
grant execute on function private.marcar_equipos_dia_cuadrilla(text,integer,date,integer[],boolean) to authenticated;
create function public.marcar_equipos_dia_cuadrilla(p_empresa text,p_obra integer,p_fecha date,p_equipos integer[],p_trabajo boolean)
returns integer language sql security invoker set search_path='' as $$
 select private.marcar_equipos_dia_cuadrilla(p_empresa,p_obra,p_fecha,p_equipos,p_trabajo)
$$;
revoke all on function public.marcar_equipos_dia_cuadrilla(text,integer,date,integer[],boolean) from public,anon;
grant execute on function public.marcar_equipos_dia_cuadrilla(text,integer,date,integer[],boolean) to authenticated;
