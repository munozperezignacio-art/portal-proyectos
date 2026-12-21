-- Pilas por cuadrilla (pedido de Ignacio, 21-12-2026).
-- Cada pila de la jornada puede indicar la cuadrilla que la ejecutó. Al cerrar,
-- el avance se separa por frente y por cuadrilla, con los integrantes vigentes
-- de esa fecha, para que el costo de mano de obra quede en la cuadrilla correcta.
-- Si la obra tiene una sola cuadrilla, las pilas sin cuadrilla quedan en ella;
-- con dos o más, la cuadrilla es obligatoria en cada pila terminada.
drop index if exists public.progress_specialty_session_front;
create unique index if not exists progress_specialty_session_front_crew on public.avances_produccion_partidas
 (specialty_session_id,coalesce(frente,'Frente Principal'),coalesce(cuadrilla_id,0)) where specialty_session_id is not null;

do $patch$
declare def text := pg_get_functiondef('private.specialty_api(integer,text,jsonb)'::regprocedure);
 procedure_part text;
begin
 -- 1. Variables nuevas.
 procedure_part:=$old$req private.specialty_requests%rowtype;
begin$old$;
 if (length(def)-length(replace(def,procedure_part,'')))/length(procedure_part)<>1 then raise exception 'Definición inesperada (declaraciones); se cancela el cambio'; end if;
 def:=replace(def,procedure_part,$new$req private.specialty_requests%rowtype;
 sole_crew bigint; crew_row public.obra_cuadrillas%rowtype;
begin$new$);

 -- 2. El estado entrega las cuadrillas de la obra (también queda en el caché sin conexión).
 procedure_part:=$old$   'reminders',coalesce($old$;
 if (length(def)-length(replace(def,procedure_part,'')))/length(procedure_part)<>1 then raise exception 'Definición inesperada (estado); se cancela el cambio'; end if;
 def:=replace(def,procedure_part,$new$   'crews',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'nombre',c.nombre,'lider',c.lider,'integrantes',case when jsonb_typeof(c.miembros)='array' then jsonb_array_length(c.miembros) else 0 end) order by c.nombre,c.id) from public.obra_cuadrillas c where c.obra_id=p_work and c.empresa=w.empresa),'[]'),
   'reminders',coalesce($new$);

 -- 3. Cada pila solo puede indicar una cuadrilla de esta obra.
 procedure_part:=$old$   if el.sesion_id is not null and el.sesion_id<>sid then raise exception 'Pila % ya ejecutada en otra jornada',el.numero;end if;$old$;
 if (length(def)-length(replace(def,procedure_part,'')))/length(procedure_part)<>1 then raise exception 'Definición inesperada (validación de pila); se cancela el cambio'; end if;
 def:=replace(def,procedure_part,procedure_part||$new$
   if nullif(x->>'cuadrilla_id','') is not null and not exists(select 1 from public.obra_cuadrillas c where c.id=(x->>'cuadrilla_id')::bigint and c.obra_id=p_work and c.empresa=w.empresa) then raise exception 'La cuadrilla de la pila % no pertenece a esta obra',el.numero;end if;$new$);

 -- 4. Con dos o más cuadrillas, cada pila terminada indica cuál la ejecutó.
 procedure_part:=$old$    -- La jornada no requiere equipo por pila.$old$;
 if (length(def)-length(replace(def,procedure_part,'')))/length(procedure_part)<>1 then raise exception 'Definición inesperada (cuadrilla obligatoria); se cancela el cambio'; end if;
 def:=replace(def,procedure_part,procedure_part||$new$
    if p_action='close' and nullif(x->>'cuadrilla_id','') is null and (select count(*) from public.obra_cuadrillas c where c.obra_id=p_work and c.empresa=w.empresa)>1 then raise exception 'Indica la cuadrilla que ejecutó la pila %',el.numero;end if;$new$);

 -- 5. El cierre separa el avance por frente y cuadrilla.
 procedure_part:=$old$    for front_group in select coalesce(e.frente,'Frente Principal') nombre,count(*) cantidad
     from jsonb_array_elements(p_data->'datos'->'pilas') j join private.specialty_elements e on e.id=(j->>'element_id')::uuid
     where coalesce((j->>'terminada')::boolean,false) group by coalesce(e.frente,'Frente Principal') loop
     insert into public.avances_produccion_partidas(empresa,obra_id,obra_nombre,supervisor,partida_id,partida,unidad,cantidad,observaciones,created_at,specialty_session_id,frente)
      values(w.empresa,p_work,w.nombre,coalesce(actor.nombre,actor.usuario),pid,part.partida,part.unidad,front_group.cantidad,p_data->'datos'->>'observaciones',((p_data->>'fecha')::date+time '12:00') at time zone 'America/Santiago',sid,front_group.nombre) returning id into rid;$old$;
 if (length(def)-length(replace(def,procedure_part,'')))/length(procedure_part)<>1 then raise exception 'Definición inesperada (cierre); se cancela el cambio'; end if;
 def:=replace(def,procedure_part,$new$    select case when count(*)=1 then min(c.id) end into sole_crew from public.obra_cuadrillas c where c.obra_id=p_work and c.empresa=w.empresa;
    for front_group in select coalesce(e.frente,'Frente Principal') nombre,coalesce(nullif(j->>'cuadrilla_id','')::bigint,sole_crew) cuadrilla,count(*) cantidad
     from jsonb_array_elements(p_data->'datos'->'pilas') j join private.specialty_elements e on e.id=(j->>'element_id')::uuid
     where coalesce((j->>'terminada')::boolean,false) group by 1,2 order by 1,2 loop
     crew_row:=null;
     if front_group.cuadrilla is not null then select * into crew_row from public.obra_cuadrillas c where c.id=front_group.cuadrilla and c.obra_id=p_work and c.empresa=w.empresa;end if;
     insert into public.avances_produccion_partidas(empresa,obra_id,obra_nombre,supervisor,partida_id,partida,unidad,cantidad,observaciones,created_at,specialty_session_id,frente,cuadrilla_id,cuadrilla_nombre,cuadrilla_miembros)
      values(w.empresa,p_work,w.nombre,coalesce(actor.nombre,actor.usuario),pid,part.partida,part.unidad,front_group.cantidad,p_data->'datos'->>'observaciones',((p_data->>'fecha')::date+time '12:00') at time zone 'America/Santiago',sid,front_group.nombre,
       crew_row.id,crew_row.nombre,case when crew_row.id is null then '[]'::jsonb else public.cuadrilla_integrantes_vigentes(w.empresa,p_work,crew_row.id,(p_data->>'fecha')::date,crew_row.miembros) end) returning id into rid;$new$);
 execute def;
end $patch$;
