-- Estado real del equipo (Operativo / En Mantención / Fuera de Servicio) con fecha, motivo e historial.
-- El estado es informativo: nunca congela costos por sí solo. La suspensión del cobro a la obra es una
-- decisión explícita del usuario y reutiliza las decisiones de costo existentes (retiro / no_uso), por lo
-- que los motores de cargos no cambian.
create table public.maquinaria_estados_historial (
  id bigint generated always as identity primary key,
  empresa text not null,
  equipo_id integer not null,
  estado text not null check(estado in ('Operativo','En Mantención','Fuera de Servicio')),
  estado_anterior text,
  desde date not null,
  motivo text not null check(length(btrim(motivo)) between 1 and 1000),
  obra_id bigint references public.obras(id),
  periodo_id bigint references public.maquinaria_periodos_costo(id),
  cobro_suspendido boolean not null default false,
  cobro_reanudado_desde date,
  usuario uuid,
  creado_at timestamptz not null default now(),
  check(not cobro_suspendido or (obra_id is not null and periodo_id is not null)),
  foreign key(equipo_id,empresa) references public.inventario_maquinaria(id,empresa) on delete cascade
);
create index maquinaria_estados_historial_equipo_idx on public.maquinaria_estados_historial(empresa,equipo_id,id desc);
create index maquinaria_estados_historial_obra_idx on public.maquinaria_estados_historial(obra_id);
create index maquinaria_estados_historial_periodo_idx on public.maquinaria_estados_historial(periodo_id);
alter table public.maquinaria_estados_historial enable row level security;
revoke all on public.maquinaria_estados_historial from public,anon,authenticated;
grant select on public.maquinaria_estados_historial to authenticated;
grant all on public.maquinaria_estados_historial to service_role;
create policy estados_equipo_lectura on public.maquinaria_estados_historial for select to authenticated
using((select private.obraxis_actor_can_access_company(empresa)));

create function private.cambiar_estado_equipo(p_empresa text,p_equipo integer,p_estado text,p_fecha date,p_motivo text,p_obra bigint,p_suspender boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  equipo public.inventario_maquinaria;
  previa public.maquinaria_estados_historial;
  periodo public.maquinaria_periodos_costo;
  decision public.maquinaria_decisiones_costo;
  hoy date:=(now() at time zone 'America/Santiago')::date;
  motivo text:=btrim(coalesce(p_motivo,''));
  anterior text; candidatos integer; reanudado boolean:=false; limite date;
begin
  if auth.uid() is null or not(coalesce(private.obraxis_permission(p_empresa,'obras.maquinaria.editar'),false)
     or coalesce(private.obraxis_permission(p_empresa,'maquinaria.inventario.editar'),false)) then
    raise exception 'Sin permiso para cambiar el estado de equipos de esta empresa' using errcode='42501';
  end if;
  if p_estado is null or p_estado not in ('Operativo','En Mantención','Fuera de Servicio') then raise exception 'Estado de equipo inválido'; end if;
  if p_fecha is null or p_fecha>hoy then raise exception 'La fecha del cambio de estado no puede ser futura'; end if;
  if p_estado='Operativo' and motivo='' then motivo:='Vuelve a operación'; end if;
  if length(motivo)<5 or length(motivo)>1000 then raise exception 'Indica un motivo entre 5 y 1000 caracteres'; end if;
  if coalesce(p_suspender,false) and p_estado<>'Fuera de Servicio' then raise exception 'El cobro solo se puede suspender al dejar el equipo fuera de servicio'; end if;

  select * into equipo from public.inventario_maquinaria where empresa=p_empresa and id=p_equipo for update;
  if not found then raise exception 'Equipo no disponible para esta empresa'; end if;
  anterior:=case
    when lower(coalesce(equipo.estado_equipo,'')) ~ 'mantenci|mantenimiento' then 'En Mantención'
    when lower(coalesce(equipo.estado_equipo,'')) ~ 'paraliz|fuera de servicio|inoperativ|baja' then 'Fuera de Servicio'
    else 'Operativo' end;
  if anterior=p_estado then raise exception 'El equipo ya está en ese estado'; end if;

  select * into previa from public.maquinaria_estados_historial
    where empresa=p_empresa and equipo_id=p_equipo order by id desc limit 1 for update;
  if previa.id is not null and p_fecha<previa.desde then raise exception 'La fecha es anterior al último cambio de estado (%)',to_char(previa.desde,'DD-MM-YYYY'); end if;

  -- Al salir de un estado con cobro suspendido, la suspensión se limita a los días fuera de servicio:
  -- cada día laboral sin reporte queda como "no uso" y el cargo automático se reanuda desde p_fecha.
  if previa.id is not null and previa.cobro_suspendido and previa.cobro_reanudado_desde is null then
    select hasta into limite from public.maquinaria_periodos_costo where id=previa.periodo_id;
    limite:=least(p_fecha,coalesce(limite,p_fecha));
    insert into public.maquinaria_decisiones_costo(empresa,equipo_id,fecha,obra_id,periodo_id,tipo,monto,motivo)
    select p_empresa,p_equipo,d::date,previa.obra_id,previa.periodo_id,'no_uso',null,'Fuera de servicio: '||previa.motivo
    from generate_series(previa.desde,limite-1,interval '1 day') d
    where extract(dow from d) not in (0,6)
      and not exists(select 1 from public.maquinaria_uso_diario r where r.empresa=p_empresa and r.equipo_id=p_equipo::text and r.fecha=d::date)
    on conflict(empresa,equipo_id,fecha) do update set tipo='no_uso',monto=null,motivo=excluded.motivo
      where public.maquinaria_decisiones_costo.tipo in ('retiro','no_uso','restablecer');
    update public.maquinaria_decisiones_costo set tipo='restablecer',motivo='Vuelve a operación: se reanuda el cargo automático'
      where empresa=p_empresa and equipo_id=p_equipo and fecha=previa.desde and tipo='retiro' and periodo_id=previa.periodo_id;
    update public.maquinaria_estados_historial set cobro_reanudado_desde=p_fecha where id=previa.id;
    reanudado:=true;
  end if;

  if coalesce(p_suspender,false) then
    if not(coalesce(private.obraxis_permission(p_empresa,'obras.gestion.configurar'),false)
       or coalesce(private.obraxis_permission(p_empresa,'obras.maquinaria.editar'),false)) then
      raise exception 'Sin permiso para suspender cobros de maquinaria en obra' using errcode='42501';
    end if;
    select count(*) into candidatos from public.maquinaria_periodos_costo
      where empresa=p_empresa and equipo_id=p_equipo and desde<=p_fecha and (hasta is null or hasta>p_fecha)
        and (p_obra is null or obra_id=p_obra);
    if candidatos=0 then raise exception 'El equipo no tiene una asignación vigente en la obra para esa fecha. No hay cobro que suspender'; end if;
    if candidatos>1 then raise exception 'El equipo tiene más de una asignación vigente. Indica la obra desde su pantalla de maquinaria'; end if;
    select * into periodo from public.maquinaria_periodos_costo
      where empresa=p_empresa and equipo_id=p_equipo and desde<=p_fecha and (hasta is null or hasta>p_fecha)
        and (p_obra is null or obra_id=p_obra) for update;
    select * into decision from public.maquinaria_decisiones_costo where empresa=p_empresa and equipo_id=p_equipo and fecha=p_fecha for update;
    if decision.tipo='confirmar' then raise exception 'Ese día ya tiene un costo confirmado. Elige otra fecha o revisa la confirmación en Costos'; end if;
    if decision.empresa is not null and decision.obra_id<>periodo.obra_id then raise exception 'Existe una decisión de costo de otra obra para ese día'; end if;
    insert into public.maquinaria_decisiones_costo(empresa,equipo_id,fecha,obra_id,periodo_id,tipo,monto,motivo)
    values(p_empresa,p_equipo,p_fecha,periodo.obra_id,periodo.id,'retiro',null,'Fuera de servicio: '||motivo)
    on conflict(empresa,equipo_id,fecha) do update set tipo='retiro',monto=null,obra_id=excluded.obra_id,periodo_id=excluded.periodo_id,motivo=excluded.motivo;
  end if;

  insert into public.maquinaria_estados_historial(empresa,equipo_id,estado,estado_anterior,desde,motivo,obra_id,periodo_id,cobro_suspendido,usuario)
  values(p_empresa,p_equipo,p_estado,anterior,p_fecha,motivo,periodo.obra_id,periodo.id,coalesce(p_suspender,false),auth.uid());
  update public.inventario_maquinaria set estado_equipo=p_estado where empresa=p_empresa and id=p_equipo;
  return jsonb_build_object('estado',p_estado,'desde',p_fecha,'cobro_suspendido',coalesce(p_suspender,false),'cobro_reanudado',reanudado);
end $$;
revoke all on function private.cambiar_estado_equipo(text,integer,text,date,text,bigint,boolean) from public,anon;
grant execute on function private.cambiar_estado_equipo(text,integer,text,date,text,bigint,boolean) to authenticated;
create function public.cambiar_estado_equipo(p_empresa text,p_equipo integer,p_estado text,p_fecha date,p_motivo text,p_obra bigint,p_suspender boolean)
returns jsonb language sql security invoker set search_path='' as $$
  select private.cambiar_estado_equipo(p_empresa,p_equipo,p_estado,p_fecha,p_motivo,p_obra,p_suspender);
$$;
revoke all on function public.cambiar_estado_equipo(text,integer,text,date,text,bigint,boolean) from public,anon;
grant execute on function public.cambiar_estado_equipo(text,integer,text,date,text,bigint,boolean) to authenticated;
notify pgrst,'reload schema';
