-- Jornada de pilas por cuadrilla y usuarios por cuadrilla (pedido de Ignacio, 21-12-2026).
-- Con un supervisor por cuadrilla, cada uno abre y cierra su propia jornada de la
-- partida y el día, sin chocar con la otra. Una jornada sin cuadrilla sigue siendo
-- posible (un supervisor para todas, eligiendo la cuadrilla por pila), pero no
-- convive el mismo día con jornadas por cuadrilla de esa partida.
-- Requiere 20261221170000_pilas_por_cuadrilla.

alter table private.specialty_sessions add column if not exists cuadrilla_id bigint references public.obra_cuadrillas(id) on delete restrict;
create index if not exists specialty_sessions_cuadrilla_id_idx on private.specialty_sessions(cuadrilla_id);
alter table private.specialty_sessions drop constraint if exists specialty_sessions_obra_id_partida_id_fecha_key;
create unique index if not exists specialty_sessions_day_crew on private.specialty_sessions(obra_id,partida_id,fecha,coalesce(cuadrilla_id,0));

-- Usuarios que trabajan con cada cuadrilla: la app y la web proponen su cuadrilla.
alter table public.obra_cuadrillas add column if not exists usuarios uuid[] not null default '{}';

create or replace function private.asignar_usuarios_cuadrilla(p_empresa text,p_obra integer,p_id bigint,p_usuarios uuid[])
returns jsonb language plpgsql security definer set search_path='' as $$
declare c public.obra_cuadrillas; work_name text;
begin
 if auth.uid() is null or not coalesce(private.rrhh_partidas_permiso(p_empresa,p_obra,'ver'),false) or not coalesce(private.obraxis_permission(p_empresa,'obras.personal.editar'),false) then raise exception 'No tienes permiso para editar cuadrillas de esta obra' using errcode='42501';end if;
 select nombre into work_name from public.obras where id=p_obra and empresa=p_empresa;
 if work_name is null then raise exception 'Obra inexistente';end if;
 select * into c from public.obra_cuadrillas where id=p_id and empresa=p_empresa and obra_id=p_obra for update;
 if not found then raise exception 'Cuadrilla inexistente en esta obra';end if;
 if exists(select 1 from unnest(coalesce(p_usuarios,'{}')) u where not exists(select 1 from public.usuarios x where x.auth_user_id=u and x.empresa=p_empresa and exists(select 1 from unnest(string_to_array(x.obras,',')) v where lower(trim(v)) in ('todas',lower(work_name))))) then raise exception 'Cada usuario debe tener acceso a esta obra';end if;
 update public.obra_cuadrillas set usuarios=(select coalesce(array_agg(distinct u),'{}') from unnest(coalesce(p_usuarios,'{}')) u),updated_at=now() where id=c.id returning * into c;
 return to_jsonb(c);
end $$;
revoke all on function private.asignar_usuarios_cuadrilla(text,integer,bigint,uuid[]) from public,anon;
grant execute on function private.asignar_usuarios_cuadrilla(text,integer,bigint,uuid[]) to authenticated;
create or replace function public.asignar_usuarios_cuadrilla(p_empresa text,p_obra integer,p_id bigint,p_usuarios uuid[])
returns jsonb language sql security invoker set search_path='' as $$ select private.asignar_usuarios_cuadrilla(p_empresa,p_obra,p_id,p_usuarios) $$;
revoke all on function public.asignar_usuarios_cuadrilla(text,integer,bigint,uuid[]) from public,anon;
grant execute on function public.asignar_usuarios_cuadrilla(text,integer,bigint,uuid[]) to authenticated;

-- Un avance por cantidad solo choca con una jornada cerrada de la misma cuadrilla
-- (o con una jornada o un reporte sin cuadrilla).
create or replace function private.guard_specialty_progress() returns trigger language plpgsql security definer set search_path='' as $$
begin
 perform pg_catalog.pg_advisory_xact_lock(78231,case when tg_op='DELETE' then old.obra_id else new.obra_id end);
 if tg_op in ('UPDATE','DELETE') and (old.specialty_session_id is not null or exists(select 1 from private.specialty_sessions where old.id=any(report_ids))) then raise exception 'Este avance está vinculado a una jornada por especialidad; no puede editarse como reporte por unidades';end if;
 if tg_op='DELETE' then return old;end if;
 if new.specialty_session_id is not null then
  if current_setting('obraxis.specialty_write',true) is distinct from new.specialty_session_id::text then raise exception 'El avance por especialidad se genera únicamente al cerrar la jornada';end if;
 elsif exists(select 1 from private.specialty_sessions s join public.partidas_obra p on p.id=s.partida_id where s.obra_id=new.obra_id and (s.partida_id=new.partida_id or (new.partida_id is null and lower(trim(p.partida))=lower(trim(new.partida)))) and s.fecha=(new.created_at at time zone 'America/Santiago')::date and s.estado<>'abierta' and (s.cuadrilla_id is null or new.cuadrilla_id is null or s.cuadrilla_id=new.cuadrilla_id)) then
  raise exception 'El avance de esta partida, fecha y cuadrilla ya quedó registrado al cerrar la jornada por especialidad. No se puede informar otra cantidad';
 end if;
 return new;
end $$;

do $patch$
declare def text := pg_get_functiondef('private.specialty_api(integer,text,jsonb)'::regprocedure);
 procedure_part text;
begin
 -- 1. Variable de la cuadrilla de la jornada.
 procedure_part:=$old$ sole_crew bigint; crew_row public.obra_cuadrillas%rowtype;$old$;
 if (length(def)-length(replace(def,procedure_part,'')))/length(procedure_part)<>1 then raise exception 'Definición inesperada (declaraciones). Aplica primero 20261221170000_pilas_por_cuadrilla'; end if;
 def:=replace(def,procedure_part,procedure_part||' session_crew bigint;');

 -- 2. El estado marca las cuadrillas del usuario y entrega la cuadrilla de cada reporte.
 procedure_part:=$old$'integrantes',case when jsonb_typeof(c.miembros)='array' then jsonb_array_length(c.miembros) else 0 end)$old$;
 if (length(def)-length(replace(def,procedure_part,'')))/length(procedure_part)<>1 then raise exception 'Definición inesperada (cuadrillas del estado)'; end if;
 def:=replace(def,procedure_part,$new$'integrantes',case when jsonb_typeof(c.miembros)='array' then jsonb_array_length(c.miembros) else 0 end,'usuarios',to_jsonb(c.usuarios),'mia',uid=any(c.usuarios))$new$);
 procedure_part:=$old$jsonb_build_object('id',a.id,'partida_id',a.partida_id,'partida',a.partida,'cantidad',a.cantidad,$old$;
 if (length(def)-length(replace(def,procedure_part,'')))/length(procedure_part)<>1 then raise exception 'Definición inesperada (reportes del estado)'; end if;
 def:=replace(def,procedure_part,$new$jsonb_build_object('id',a.id,'partida_id',a.partida_id,'partida',a.partida,'cantidad',a.cantidad,'cuadrilla_id',a.cuadrilla_id,'cuadrilla_nombre',a.cuadrilla_nombre,'specialty_session_id',a.specialty_session_id,$new$);

 -- 3. Cuadrilla de la jornada: se fija al crearla y no cambia. Con una sola cuadrilla en la obra se asigna sola.
 procedure_part:=$old$  if p_action<>'reconcile' and exists(select 1 from public.avances_produccion_partidas a where a.obra_id=p_work and (a.partida_id=pid or (a.partida_id is null and lower(trim(a.partida))=lower(trim(part.partida)))) and (a.created_at at time zone 'America/Santiago')::date=(p_data->>'fecha')::date and a.specialty_session_id is distinct from sid) then raise exception 'Ya existe avance por unidades en esa fecha. Debe conciliarse antes de abrir una jornada';end if;$old$;
 if (length(def)-length(replace(def,procedure_part,'')))/length(procedure_part)<>1 then raise exception 'Definición inesperada (avance por unidades)'; end if;
 def:=replace(def,procedure_part,$new$  if s.id is null then
   session_crew:=nullif(p_data->>'cuadrilla_id','')::bigint;
   if session_crew is null then select case when count(*)=1 then min(c.id) end into session_crew from public.obra_cuadrillas c where c.obra_id=p_work and c.empresa=w.empresa;end if;
   if session_crew is not null and not exists(select 1 from public.obra_cuadrillas c where c.id=session_crew and c.obra_id=p_work and c.empresa=w.empresa) then raise exception 'La cuadrilla de la jornada no pertenece a esta obra';end if;
   if exists(select 1 from private.specialty_sessions t where t.obra_id=p_work and t.partida_id=pid and t.fecha=(p_data->>'fecha')::date and t.id<>sid and (t.cuadrilla_id is null or session_crew is null or t.cuadrilla_id=session_crew)) then
    raise exception '%',case when session_crew is null then 'Ya hay jornadas por cuadrilla de esta partida ese día. Continúa la de tu cuadrilla' else 'Ya existe una jornada de esta cuadrilla, o una jornada para todas las cuadrillas, en esta partida ese día. Continúa esa jornada' end;
   end if;
  else
   session_crew:=s.cuadrilla_id;
   if nullif(p_data->>'cuadrilla_id','')::bigint is distinct from s.cuadrilla_id and nullif(p_data->>'cuadrilla_id','') is not null then raise exception 'No se puede cambiar la cuadrilla de una jornada';end if;
  end if;
  if p_action<>'reconcile' and exists(select 1 from public.avances_produccion_partidas a where a.obra_id=p_work and (a.partida_id=pid or (a.partida_id is null and lower(trim(a.partida))=lower(trim(part.partida)))) and (a.created_at at time zone 'America/Santiago')::date=(p_data->>'fecha')::date and a.specialty_session_id is null and (session_crew is null or a.cuadrilla_id is null or a.cuadrilla_id=session_crew)) then raise exception 'Ya existe avance por unidades en esa fecha. Debe conciliarse antes de abrir una jornada';end if;$new$);

 -- 4. En una jornada de cuadrilla no se elige cuadrilla por pila.
 procedure_part:=$old$    if p_action='close' and nullif(x->>'cuadrilla_id','') is null and (select count(*)$old$;
 if (length(def)-length(replace(def,procedure_part,'')))/length(procedure_part)<>1 then raise exception 'Definición inesperada (cuadrilla por pila)'; end if;
 def:=replace(def,procedure_part,$new$    if p_action='close' and session_crew is null and nullif(x->>'cuadrilla_id','') is null and (select count(*)$new$);

 -- 5. La jornada guarda su cuadrilla.
 procedure_part:=$old$  insert into private.specialty_sessions(id,obra_id,partida_id,fecha,responsable,datos,revision)
   values(sid,p_work,pid,(p_data->>'fecha')::date,uid,p_data->'datos',1)$old$;
 if (length(def)-length(replace(def,procedure_part,'')))/length(procedure_part)<>1 then raise exception 'Definición inesperada (insertar jornada)'; end if;
 def:=replace(def,procedure_part,$new$  insert into private.specialty_sessions(id,obra_id,partida_id,fecha,responsable,datos,revision,cuadrilla_id)
   values(sid,p_work,pid,(p_data->>'fecha')::date,uid,p_data->'datos',1,session_crew)$new$);

 -- 6. Conciliar con cuadrilla: los reportes deben ser de esa cuadrilla o no tener cuadrilla.
 procedure_part:=$old$    if coalesce(cardinality(ids),0)=0 then raise exception 'Selecciona los reportes existentes para conciliar';end if;$old$;
 if (length(def)-length(replace(def,procedure_part,'')))/length(procedure_part)<>1 then raise exception 'Definición inesperada (conciliación)'; end if;
 def:=replace(def,procedure_part,procedure_part||$new$
    if session_crew is not null and exists(select 1 from public.avances_produccion_partidas where id=any(ids) and cuadrilla_id is not null and cuadrilla_id<>session_crew) then raise exception 'Los reportes seleccionados son de otra cuadrilla';end if;$new$);

 -- 7. El cierre usa primero la cuadrilla de la jornada.
 procedure_part:=$old$coalesce(nullif(j->>'cuadrilla_id','')::bigint,sole_crew) cuadrilla$old$;
 if (length(def)-length(replace(def,procedure_part,'')))/length(procedure_part)<>1 then raise exception 'Definición inesperada (cierre por cuadrilla)'; end if;
 def:=replace(def,procedure_part,$new$coalesce(session_crew,nullif(j->>'cuadrilla_id','')::bigint,sole_crew) cuadrilla$new$);
 execute def;
end $patch$;
