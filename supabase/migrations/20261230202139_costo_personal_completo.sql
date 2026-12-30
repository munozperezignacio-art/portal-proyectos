-- Costo de personal completo por obra:
--  1. Las "otras horas" del marcaje se costean al valor de la hora extra.
--  2. El sueldo de fines de semana y feriados se reparte entre los días hábiles
--     del mes (lunes a viernes sin feriados): cada día hábil carga sueldo ÷ días
--     hábiles del mes, de modo que un mes trabajado completo carga el sueldo entero.
--  3. Los haberes de obra (rrhh_haberes_obra) entran al costo del día: monto ÷ días
--     hábiles de su vigencia por cada día con marcaje presente en esa obra.

-- Feriados nacionales. Misma lista que frontend/src/utils/chileanHolidays.js;
-- los años sin lista se tratan como sin feriados.
create or replace function private.es_feriado_chile(p_fecha date) returns boolean
language sql immutable set search_path='' as $$
  select p_fecha = any(array[
    '2024-01-01','2024-03-29','2024-03-30','2024-05-01','2024-05-21','2024-06-20','2024-06-29','2024-07-16','2024-08-15','2024-09-18','2024-09-19','2024-09-20','2024-10-12','2024-10-31','2024-11-01','2024-12-08','2024-12-25',
    '2025-01-01','2025-04-18','2025-04-19','2025-05-01','2025-05-21','2025-06-20','2025-06-29','2025-07-16','2025-08-15','2025-09-18','2025-09-19','2025-10-12','2025-10-31','2025-11-01','2025-12-08','2025-12-25',
    '2026-01-01','2026-04-03','2026-04-04','2026-05-01','2026-05-21','2026-06-07','2026-06-29','2026-07-16','2026-08-15','2026-09-18','2026-09-19','2026-10-12','2026-10-31','2026-11-01','2026-12-08','2026-12-25',
    '2027-01-01','2027-03-26','2027-03-27','2027-05-01','2027-05-21','2027-06-21','2027-06-28','2027-07-16','2027-08-15','2027-09-17','2027-09-18','2027-09-19','2027-10-11','2027-10-31','2027-11-01','2027-12-08','2027-12-25'
  ]::date[])
$$;

create or replace function private.es_dia_habil(p_fecha date) returns boolean
language sql immutable set search_path='' as $$
  select extract(isodow from p_fecha)<=5 and not private.es_feriado_chile(p_fecha)
$$;

create or replace function private.dias_habiles(p_desde date,p_hasta date) returns integer
language sql immutable set search_path='' as $$
  select count(*)::integer from generate_series(p_desde::timestamp,p_hasta::timestamp,interval '1 day') d where private.es_dia_habil(d::date)
$$;

-- Parte del mes (en treintavos) que carga un día: 30 ÷ días hábiles del mes en
-- día hábil, 0 en sábado, domingo o feriado (su sueldo ya va en los días hábiles).
create or replace function private.rrhh_factor_dia(p_fecha date) returns numeric
language sql immutable set search_path='' as $$
  select case when private.es_dia_habil(p_fecha)
    then 30.0/nullif(private.dias_habiles(date_trunc('month',p_fecha)::date,(date_trunc('month',p_fecha)+interval '1 month - 1 day')::date),0)
    else 0 end
$$;

revoke all on function private.es_feriado_chile(date),private.es_dia_habil(date),private.dias_habiles(date,date),private.rrhh_factor_dia(date) from public,anon;

create or replace function private.rrhh_calcular_costo_dia_manual(p_id bigint, p_imponible numeric, p_no_imponible numeric, p_horas numeric default null)
returns jsonb language plpgsql security definer set search_path to '' as $function$
declare t public.rrhh_imputaciones_diarias; p public.maestro_personal; c public.rrhh_costeo_parametros;
  hx numeric; oh numeric; f numeric; base numeric; grat numeric; extra numeric; otras numeric; col numeric; mov numeric; cargas numeric; evidencia jsonb;
begin
  select * into t from public.rrhh_imputaciones_diarias where id=p_id;
  select * into p from public.maestro_personal where id=t.trabajador_id and empresa=t.empresa for share;
  select * into c from public.rrhh_costeo_parametros where empresa=t.empresa and periodo=to_char(t.fecha,'YYYY-MM') for share;
  select coalesce(sum(greatest(coalesce(a.horas_extras_auto,0),coalesce(a.horas_extras_manual,0))),0),coalesce(sum(a.otras_horas),0) into hx,oh
    from public.asistencia_personal a where a.empresa=t.empresa and a.fecha_marcacion=t.fecha
      and upper(coalesce(a.asistencia,''))='PRESENTE' and coalesce(p.rut,'')<>''
      and upper(regexp_replace(coalesce(a.rut_normalizado,a.rut,''),'[^0-9kK]','','g'))=upper(regexp_replace(p.rut,'[^0-9kK]','','g'));
  f:=coalesce(private.rrhh_factor_dia(t.fecha),0);
  evidencia:=jsonb_build_object('sueldo',p.sueldo_base,'gratificacion',p.gratificacion,'colacion',p.colacion,'movilizacion',p.movilizacion,
    'horas_detectadas',hx,'otras_horas',oh,'factor_dia',round(f,6),'parametros',to_jsonb(c)-'actualizado_en'-'actualizado_por');
  if c.empresa is null or coalesce(p.sueldo_base,0)<=0 then
    return jsonb_build_object('listo',false,'motivo','Configure parámetros de costeo del mes y sueldo del trabajador','evidencia',evidencia); end if;
  if t.fecha<coalesce(p.fecha_inicio_contrato,t.fecha) or t.fecha>coalesce(p.fecha_vencimiento_contrato,t.fecha) then
    return jsonb_build_object('listo',false,'motivo','Día fuera del contrato vigente','evidencia',evidencia); end if;
  base:=round(p.sueldo_base/30*f,2);
  grat:=case when p.gratificacion='Sin Gratificación' then 0 else round(least(p.sueldo_base*0.25,c.tope_gratificacion_mensual)/30*f,2) end;
  hx:=coalesce(p_horas,hx);
  extra:=round(p.sueldo_base*7/(30*c.horas_semanales)*c.factor_hora_extra*hx,2);
  otras:=round(p.sueldo_base*7/(30*c.horas_semanales)*c.factor_hora_extra*oh,2);
  col:=round(coalesce(p.colacion,0)/30*f,2); mov:=round(coalesce(p.movilizacion,0)/30*f,2);
  cargas:=round((base+grat+extra+otras+coalesce(p_imponible,0))*c.cargas_empleador_pct/100,2);
  return jsonb_build_object('listo',true,'evidencia',evidencia,'base',base,'gratificacion',grat,'colacion',col,'movilizacion',mov,
    'horas_extra',hx,'monto_horas_extra',extra,'otras_horas',oh,'monto_otras_horas',otras,'factor_dia',round(f,6),
    'haber_imponible',coalesce(p_imponible,0),'haber_no_imponible',coalesce(p_no_imponible,0),'cargas_empleador',cargas,
    'total',round(base+grat+col+mov+extra+otras+coalesce(p_imponible,0)+coalesce(p_no_imponible,0)+cargas));
end; $function$;

create or replace function private.rrhh_calcular_costo_dia_sin_asignaciones(p_id bigint, p_imponible numeric, p_no_imponible numeric, p_horas numeric default null)
returns jsonb language plpgsql security definer set search_path to '' as $function$
declare t public.rrhh_imputaciones_diarias; p public.maestro_personal; c public.rrhh_costeo_parametros;
  d jsonb; parametros jsonb; evidencia jsonb; horas numeric; tasa numeric; extra numeric; otras numeric; f numeric; tope_dia numeric; grat numeric; cargas numeric; total numeric;
begin
  d:=private.rrhh_calcular_costo_dia_manual(p_id,p_imponible,p_no_imponible,p_horas);
  select * into t from public.rrhh_imputaciones_diarias where id=p_id;
  select * into c from public.rrhh_costeo_parametros where empresa=t.empresa and periodo=to_char(t.fecha,'YYYY-MM');
  if c.origen is distinct from 'Automático' then return d; end if;
  select * into p from public.maestro_personal where id=t.trabajador_id and empresa=t.empresa;
  if coalesce(p.sueldo_base,0)<=0 then return d||jsonb_build_object('motivo','Falta el sueldo base en la ficha del trabajador'); end if;
  if not coalesce((d->>'listo')::boolean,false) then return d; end if;
  if lower(coalesce(p.tipo_contrato,'')) not in ('indefinido','plazo fijo','por obra o faena') or coalesce(p.afp,'') in ('','Sin Previsión') then
    return jsonb_build_object('listo',false,'motivo','Revise tipo de contrato y régimen previsional en la ficha del trabajador','evidencia',d->'evidencia'); end if;
  horas:=coalesce(p.horas_semanales,c.horas_semanales);
  tasa:=(c.reglas->>'aporte_previsional_pct')::numeric+(c.reglas->>'accidentes_basica_pct')::numeric+(c.reglas->>'sanna_pct')::numeric+
    case when lower(p.tipo_contrato)='indefinido' then (c.reglas->>'afc_indefinido_pct')::numeric else (c.reglas->>'afc_plazo_pct')::numeric end;
  f:=(d->>'factor_dia')::numeric;
  -- En sábado, domingo o feriado no hay sueldo base; el tope diario normal acota la gratificación de sus horas.
  tope_dia:=round(c.tope_gratificacion_mensual/30*case when f>0 then f else 1 end,2);
  parametros:=jsonb_build_object('horas_semanales',horas,'factor_hora_extra',c.factor_hora_extra,'cargas_empleador_pct',tasa,
    'tope_gratificacion_mensual',c.tope_gratificacion_mensual,'tope_gratificacion_dia',tope_dia,'origen_jornada',case when p.horas_semanales is null then 'Referencia legal del período' else 'Ficha contractual' end);
  evidencia:=(d->'evidencia')||jsonb_build_object('tipo_contrato',p.tipo_contrato,'afp',p.afp,'horas_semanales_contrato',p.horas_semanales,'parametros_aplicados',parametros);
  extra:=round(p.sueldo_base*7/(30*horas)*c.factor_hora_extra*(d->>'horas_extra')::numeric,2);
  otras:=round(p.sueldo_base*7/(30*horas)*c.factor_hora_extra*(d->>'otras_horas')::numeric,2);
  grat:=case when p.gratificacion='Sin Gratificación' then 0 else round(least(((d->>'base')::numeric+extra+otras+coalesce(p_imponible,0))*0.25,tope_dia),2) end;
  cargas:=round(((d->>'base')::numeric+grat+extra+otras+coalesce(p_imponible,0))*tasa/100,2);
  total:=round((d->>'base')::numeric+grat+(d->>'colacion')::numeric+(d->>'movilizacion')::numeric+extra+otras+coalesce(p_imponible,0)+coalesce(p_no_imponible,0)+cargas);
  return d||jsonb_build_object('evidencia',evidencia,'parametros_aplicados',parametros,'monto_horas_extra',extra,'monto_otras_horas',otras,'gratificacion',grat,'cargas_empleador',cargas,'total',total,'provision_referencial',true,'advertencia',c.reglas->>'advertencia');
end; $function$;

create or replace function private.rrhh_calcular_costo_dia(p_id bigint, p_imponible numeric, p_no_imponible numeric, p_horas numeric default null)
returns jsonb language plpgsql security definer set search_path to '' as $function$
declare d jsonb; items jsonb; imp numeric; noimp numeric; hitems jsonb; himp numeric; hnoimp numeric;
begin
  -- Asignaciones de la ficha: parte del día según el reparto por días hábiles.
  select coalesce(jsonb_agg(a),'[]'),
    coalesce(sum(case when a->>'tipo'='imponible' then amount else 0 end),0),
    coalesce(sum(case when a->>'tipo'='no_imponible' then amount else 0 end),0)
  into items,imp,noimp from public.rrhh_imputaciones_diarias t
  join public.maestro_personal p on p.id=t.trabajador_id and p.empresa=t.empresa
  cross join lateral jsonb_array_elements(p.otras_asignaciones) a
  cross join lateral (select round((a->>'monto')::numeric/30*coalesce(private.rrhh_factor_dia(t.fecha),0) *
    case when a->>'calculo'='marcajes' and not exists(
      select 1 from public.asistencia_personal m where m.empresa=t.empresa
        and regexp_replace(upper(m.rut),'[^0-9K]','','g')=regexp_replace(upper(p.rut),'[^0-9K]','','g')
        and nullif(regexp_replace(upper(p.rut),'[^0-9K]','','g'),'') is not null
        and m.fecha_marcacion=t.fecha and m.asistencia ~* '^(presente|asisti|trabaj)'
    ) then 0 else 1 end,2) amount) calc
  where t.id=p_id and a->>'desde'<=to_char(t.fecha,'YYYY-MM') and (a->>'hasta' is null or a->>'hasta'>=to_char(t.fecha,'YYYY-MM'));

  -- Haberes de obra: monto ÷ días hábiles de la vigencia por día con marcaje presente en esa obra.
  select coalesce(jsonb_agg(jsonb_build_object('obra_id',h.obra_id,'concepto',h.concepto,'tipo',h.tipo,'monto',h.monto,'referencia',h.referencia,'monto_dia',calc.amount) order by h.obra_id,h.clave,h.referencia),'[]'),
    coalesce(sum(case when h.tipo='Imponible' then calc.amount else 0 end),0),
    coalesce(sum(case when h.tipo<>'Imponible' then calc.amount else 0 end),0)
  into hitems,himp,hnoimp from public.rrhh_imputaciones_diarias t
  join public.maestro_personal p on p.id=t.trabajador_id and p.empresa=t.empresa
  join public.rrhh_haberes_obra h on h.empresa=t.empresa and h.trabajador_id=t.trabajador_id
  cross join lateral (select
    case when h.referencia like '%/%' then split_part(h.referencia,'/',1)::date when length(h.referencia)=10 then h.referencia::date else (h.referencia||'-01')::date end desde,
    case when h.referencia like '%/%' then split_part(h.referencia,'/',2)::date when length(h.referencia)=10 then h.referencia::date else ((h.referencia||'-01')::date+interval '1 month - 1 day')::date end hasta) v
  cross join lateral (select round(h.monto::numeric/greatest(private.dias_habiles(v.desde,v.hasta),1),2) amount) calc
  where t.id=p_id and t.fecha between v.desde and v.hasta and (private.es_dia_habil(t.fecha) or v.desde=v.hasta)
    and coalesce(p.rut,'')<>'' and exists(select 1 from public.asistencia_personal m where m.empresa=t.empresa and m.obra_id=h.obra_id
      and m.fecha_marcacion=t.fecha and upper(coalesce(m.asistencia,''))='PRESENTE'
      and upper(regexp_replace(coalesce(m.rut_normalizado,m.rut,''),'[^0-9kK]','','g'))=upper(regexp_replace(p.rut,'[^0-9kK]','','g')));

  d:=private.rrhh_calcular_costo_dia_sin_asignaciones(p_id,coalesce(p_imponible,0)+imp+himp,coalesce(p_no_imponible,0)+noimp+hnoimp,p_horas);
  return d||jsonb_build_object('haber_imponible',coalesce(p_imponible,0),'haber_no_imponible',coalesce(p_no_imponible,0),
    'asignaciones_imponibles',imp,'asignaciones_no_imponibles',noimp,'otras_asignaciones',items,
    'haberes_obra_imponibles',himp,'haberes_obra_no_imponibles',hnoimp,'haberes_obra',hitems,
    'evidencia',coalesce(d->'evidencia','{}')||jsonb_build_object('otras_asignaciones',items,'haberes_obra',hitems));
end; $function$;

-- Recalcula el desglose de un día conservando destino, estado y horas extra aprobadas.
-- La nómina conciliada es el costo definitivo y no se toca.
create or replace function private.rrhh_recalcular_costo_dia(p_id bigint,p_motivo text) returns void
language plpgsql security definer set search_path to '' as $function$
declare r public.rrhh_imputaciones_diarias; c jsonb;
begin
  select * into r from public.rrhh_imputaciones_diarias where id=p_id for update;
  if not found or r.estado not in ('Aprobada','Pendiente') then return; end if;
  if exists(select 1 from public.rrhh_costos_centros_aprobados x join public.rrhh_nomina_items i on i.id=x.nomina_item_id
    join public.rrhh_nominas_mensuales n on n.id=x.nomina_id where x.empresa=r.empresa and i.trabajador_id=r.trabajador_id
      and n.periodo=to_char(r.fecha,'YYYY-MM') and n.estado in ('Cerrada','Pagada')) then return; end if;
  c:=private.rrhh_calcular_costo_dia(r.id,r.haber_imponible,r.haber_no_imponible,
    case when r.estado='Aprobada' then coalesce(r.horas_extra_aprobadas,(r.costo_detalle->>'horas_extra')::numeric) end);
  if r.estado='Aprobada' and not coalesce((c->>'listo')::boolean,false) then return; end if;
  if c is not distinct from r.costo_detalle then return; end if;
  update public.rrhh_imputaciones_diarias set costo_detalle=c,costo_evidencia=c->'evidencia',
    costo_total=case when r.estado='Aprobada' then (c->>'total')::numeric else costo_total end,
    historial=historial||jsonb_build_array(jsonb_build_object('accion',p_motivo,'fecha',now(),'actor',auth.uid(),'total_anterior',r.costo_total,'total',c->'total'))
  where id=r.id;
end; $function$;
revoke all on function private.rrhh_recalcular_costo_dia(bigint,text) from public,anon,authenticated;

-- Un haber de obra nuevo, corregido o eliminado actualiza los días de su vigencia.
create or replace function private.rrhh_recalcular_por_haber_obra() returns trigger
language plpgsql security definer set search_path to '' as $function$
declare h record; dia record;
begin
  for h in select * from (select old.empresa,old.trabajador_id,old.referencia where tg_op<>'INSERT'
    union select new.empresa,new.trabajador_id,new.referencia where tg_op<>'DELETE') x(empresa,trabajador_id,referencia) loop
    for dia in select t.id from public.rrhh_imputaciones_diarias t
      where t.empresa=h.empresa and t.trabajador_id=h.trabajador_id and t.estado in ('Aprobada','Pendiente')
        and t.fecha between (case when h.referencia like '%/%' then split_part(h.referencia,'/',1)::date when length(h.referencia)=10 then h.referencia::date else (h.referencia||'-01')::date end)
          and (case when h.referencia like '%/%' then split_part(h.referencia,'/',2)::date when length(h.referencia)=10 then h.referencia::date else ((h.referencia||'-01')::date+interval '1 month - 1 day')::date end)
      order by t.fecha loop
      perform private.rrhh_recalcular_costo_dia(dia.id,'Costo recalculado por cambio en haberes de obra');
    end loop;
  end loop;
  return null;
end; $function$;
revoke all on function private.rrhh_recalcular_por_haber_obra() from public,anon,authenticated;
drop trigger if exists rrhh_recalcula_costo_haber on public.rrhh_haberes_obra;
create trigger rrhh_recalcula_costo_haber after insert or update or delete on public.rrhh_haberes_obra
  for each row execute function private.rrhh_recalcular_por_haber_obra();

comment on column public.asistencia_personal.otras_horas is
  'Horas adicionales registradas manualmente. No se suman a HE ni a la jornada; se costean al valor de la hora extra en el costo de personal de la obra.';

-- Aplica el nuevo cálculo a los días ya cargados o pendientes sin nómina conciliada.
do $$
declare dia record;
begin
  for dia in select id from public.rrhh_imputaciones_diarias where estado in ('Aprobada','Pendiente') order by empresa,fecha,id loop
    perform private.rrhh_recalcular_costo_dia(dia.id,'Costo recalculado: otras horas, reparto por días hábiles y haberes de obra');
  end loop;
end $$;
notify pgrst,'reload schema';
