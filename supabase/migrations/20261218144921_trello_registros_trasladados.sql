-- Los registros trasladados a otra obra vuelven a la cola de Trello: la tarjeta existente se actualiza
-- (título, obra) y su PDF se reemplaza por uno nuevo con la obra correcta.
alter table public.trello_registros_envios add column reemplazar_pdf boolean not null default false;

create or replace function private.reasignar_equipos_con_registros(p_empresa text,p_obra bigint,p_equipos integer[],p_fecha date,p_hasta date) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 e public.inventario_maquinaria; destino public.obras; origen public.obras;
 hoy date:=(now() at time zone 'America/Santiago')::date;
 nuevo bigint; n integer:=0; c integer; k integer;
 reportes integer:=0; tarjetas integer:=0; checklists integer:=0; fallas integer:=0; mantenciones integer:=0; decisiones integer:=0; imputaciones integer:=0;
begin
 if auth.uid() is null or not coalesce(private.obraxis_permission(p_empresa,'maquinaria.asignaciones.editar'),false) then raise exception 'Sin permiso para asignar equipos de esta empresa' using errcode='42501'; end if;
 if p_fecha is null or p_fecha>hoy then raise exception 'Indica una fecha efectiva hasta hoy'; end if;
 if p_hasta is not null and p_hasta<p_fecha then raise exception 'El término estimado debe ser igual o posterior a la fecha efectiva'; end if;
 if coalesce(cardinality(p_equipos),0) not between 1 and 500 then raise exception 'Selecciona entre 1 y 500 equipos'; end if;
 select * into destino from public.obras where empresa=p_empresa and id=p_obra for share;
 if not found then raise exception 'Obra no disponible'; end if;
 perform set_config('obraxis.reasignacion_equipo',p_fecha::text,true);
 for e in select * from public.inventario_maquinaria where empresa=p_empresa and id=any(p_equipos) order by id for update loop
  n:=n+1;
  origen:=null;
  select * into origen from public.obras where empresa=p_empresa and nombre=e.obra_nombre;
  if origen.id=destino.id then raise exception 'El equipo % ya está asignado a %. Quítalo de la selección.',e.patente,destino.nombre; end if;
  update public.inventario_maquinaria set fecha_cambio_asignacion=p_fecha,obra_nombre=destino.nombre,fecha_asig=p_fecha,fecha_hasta_estimada=p_hasta
   where empresa=p_empresa and id=e.id;
  select id into nuevo from public.maquinaria_periodos_costo where empresa=p_empresa and equipo_id=e.id and obra_id=destino.id and hasta is null and desde=p_fecha order by id desc limit 1;
  if nuevo is null then raise exception 'No se pudo abrir la asignación de % desde la fecha indicada',e.patente; end if;
  continue when origen.id is null;

  with movidos as (update public.maquinaria_uso_diario r set obra_nombre=destino.nombre,
    obra_cargo_diario=case when r.cargo_obra_id=origen.id or (r.cargo_obra_id is null and r.obra_cargo_diario=origen.nombre) then destino.nombre else r.obra_cargo_diario end,
    cargo_obra_id=case when r.cargo_obra_id=origen.id or (r.cargo_obra_id is null and r.obra_cargo_diario=origen.nombre) then destino.id else r.cargo_obra_id end
   where r.empresa=p_empresa and r.equipo_id=e.id::text and r.fecha>=p_fecha and r.obra_nombre=origen.nombre returning r.id),
  envios as (update public.trello_registros_envios t set estado='Pendiente',reemplazar_pdf=true,intentos=0,siguiente_intento=now(),ultimo_error=null
    from movidos where t.fuente='maquinaria' and t.respuesta_id=movidos.id returning 1)
  select (select count(*) from movidos),(select count(*) from envios) into c,k;
  reportes:=reportes+c; tarjetas:=tarjetas+k;

  with movidos as (update public.prevencion_respuestas r set obra_id=destino.id,proyecto_nombre=destino.nombre,centro_gestion_id=destino.centro_gestion_id
   where r.checklist_equipo_id=e.id::text and r.obra_id=origen.id
     and case when r.respuestas->>'qr_fecha' ~ '^\d{4}-\d{2}-\d{2}$' then (r.respuestas->>'qr_fecha')::date else (r.created_at at time zone 'America/Santiago')::date end>=p_fecha returning r.id),
  envios as (update public.trello_registros_envios t set estado='Pendiente',reemplazar_pdf=true,intentos=0,siguiente_intento=now(),ultimo_error=null
    from movidos where t.fuente='formulario' and t.respuesta_id=movidos.id returning 1)
  select (select count(*) from movidos),(select count(*) from envios) into c,k;
  checklists:=checklists+c; tarjetas:=tarjetas+k;

  update public.maquinaria_fallas f set obra_nombre=destino.nombre where f.empresa=p_empresa and f.equipo_id=e.id and f.fecha>=p_fecha and f.obra_nombre=origen.nombre;
  get diagnostics c=row_count; fallas:=fallas+c;
  update public.maquinaria_mantenciones m set obra_nombre=destino.nombre where m.empresa=p_empresa and m.equipo_id=e.id and m.fecha>=p_fecha and m.obra_nombre=origen.nombre;
  get diagnostics c=row_count; mantenciones:=mantenciones+c;

  update public.maquinaria_decisiones_costo d set obra_id=destino.id,periodo_id=case when d.periodo_id is not null then nuevo end
   where d.empresa=p_empresa and d.equipo_id=e.id and d.fecha>=p_fecha and d.obra_id=origen.id;
  get diagnostics c=row_count; decisiones:=decisiones+c;
  update public.maquinaria_estados_historial h set obra_id=destino.id,periodo_id=case when h.periodo_id is not null then nuevo end
   where h.empresa=p_empresa and h.equipo_id=e.id and h.desde>=p_fecha and h.obra_id=origen.id;

  -- Las partidas pertenecen a la obra de origen: la distribución queda sin efecto y se debe imputar de nuevo en el destino.
  select count(*) into c from public.maquinaria_partidas_decisiones i where i.empresa=p_empresa and i.equipo_id=e.id and i.obra_id=origen.id and i.fecha>=p_fecha;
  imputaciones:=imputaciones+c;
 end loop;
 perform set_config('obraxis.reasignacion_equipo','',true);
 if n<>cardinality(p_equipos) then raise exception 'Equipos repetidos o no disponibles'; end if;
 return jsonb_build_object('equipos',n,'reportes',reportes,'checklists',checklists,'fallas',fallas,'mantenciones',mantenciones,'decisiones',decisiones,'imputaciones_por_rehacer',imputaciones,'tarjetas_trello',tarjetas);
end $$;
