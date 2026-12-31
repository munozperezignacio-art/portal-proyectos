begin;
-- Una corrección de lecturas no puede dejar descalzados a los reportes vecinos del mismo equipo:
-- el final de un reporte es siempre el inicial del siguiente (por fecha, aunque haya días sin reporte).
-- Si la corrección los descalza, la función primero devuelve los ajustes necesarios sin guardar nada;
-- con la confirmación (ajustar_vecinos) corrige el reporte y sus vecinos en la misma operación.

-- Aplica lecturas a un reporte, deja la traza y mantiene el cargo por hora en UF.
create function private.maquinaria_aplicar_lecturas(p_id bigint,p_inicial numeric,p_final numeric,p_horas numeric,p_cambio jsonb,p_actor public.usuarios) returns void
language plpgsql security definer set search_path='' as $$
declare r public.maquinaria_uso_diario%rowtype; old_hours numeric; horas_dia numeric;
begin
 select * into strict r from public.maquinaria_uso_diario where id=p_id for update;
 old_hours:=coalesce(r.horas_trabajadas,r.horometro_final-r.horometro_inicial,0);
 -- Un cargo por hora en UF ya confirmado conserva su monto: no se cambian sus horas por debajo.
 if r.tarifa_uf->>'unidad'='UF/hr' and p_horas<>old_hours and exists(
   select 1 from public.maquinaria_decisiones_costo c
   where c.empresa=r.empresa and c.equipo_id::text=r.equipo_id and c.fecha=r.fecha and c.tipo='confirmar') then
  raise exception 'El cargo por hora del % ya fue confirmado con las horas originales. Revisa ese cargo antes de corregir las horas.',to_char(r.fecha,'DD/MM/YYYY');
 end if;
 update public.maquinaria_uso_diario
  set horometro_inicial=p_inicial,horometro_final=p_final,horas_trabajadas=p_horas,
   reporte_datos=coalesce(reporte_datos,'{}'::jsonb)||jsonb_build_object('correcciones',coalesce(reporte_datos->'correcciones','[]'::jsonb)||p_cambio)
  where id=r.id;
 if r.tarifa_uf->>'unidad'='UF/hr' and p_horas<>old_hours then
  select coalesce(sum(greatest(0,coalesce(u.horas_trabajadas,u.horometro_final-u.horometro_inicial,0))),0) into horas_dia
   from public.maquinaria_uso_diario u where u.empresa=r.empresa and u.equipo_id=r.equipo_id and u.fecha=r.fecha;
  perform set_config('obraxis.reasignacion_equipo','correccion_lecturas',true);
  update public.maquinaria_uso_diario u
   set tarifa_uf=u.tarifa_uf||jsonb_build_object('horas',horas_dia),
    tarifa_diaria_aplicada=private.maquinaria_monto_uf(u.tarifa_uf,u.fecha,horas_dia)
   where u.id=(select x.id from public.maquinaria_uso_diario x
    where x.empresa=r.empresa and x.equipo_id=r.equipo_id and x.fecha=r.fecha and x.tarifa_uf is not null
    order by x.cargo_decidido_at desc nulls last,x.id desc limit 1);
  perform set_config('obraxis.reasignacion_equipo','',true);
 end if;
 insert into public.auditoria_plataforma(empresa,obra_nombre,modulo,categoria,accion,descripcion,entidad_tipo,entidad_id,
  actor_auth_user_id,actor_usuario,actor_nombre,actor_rol,actor_empresa,origen,resultado,nivel,metadatos)
 values(r.empresa,r.obra_nombre,'maquinaria','operacion','corregir_reporte_maquinaria',
  format('Corrección de lecturas · %s · %s · %s a %s pasa a %s a %s. Motivo: %s',coalesce(r.equipo_patente,r.equipo_id),to_char(r.fecha,'DD/MM/YYYY'),r.horometro_inicial,r.horometro_final,p_inicial,p_final,p_cambio->>'motivo'),
  'maquinaria_uso_diario',r.id::text,auth.uid(),p_actor.usuario,coalesce(p_actor.nombre,p_actor.usuario),coalesce(p_actor.rol_base,p_actor.rol),p_actor.empresa,
  'plataforma','exitoso','atencion',p_cambio);
end;$$;
revoke all on function private.maquinaria_aplicar_lecturas(bigint,numeric,numeric,numeric,jsonb,public.usuarios) from public,anon,authenticated;

create or replace function private.maquinaria_corregir_reporte(p_id bigint,p_datos jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r public.maquinaria_uso_diario%rowtype; eq public.inventario_maquinaria%rowtype; actor public.usuarios%rowtype;
 prev public.maquinaria_uso_diario%rowtype; nxt public.maquinaria_uso_diario%rowtype;
 initial numeric; final numeric; hours numeric; old_hours numeric; motivo text; unidad text; autor text;
 prev_hours numeric; next_hours numeric; ajustes jsonb:='[]'::jsonb; es_ultimo boolean;
begin
 if auth.uid() is null then raise exception 'Sesión requerida'; end if;
 select * into r from public.maquinaria_uso_diario where id=p_id;
 if not found or not private.maquinaria_puede_corregir_reporte(r.empresa) then
  raise exception 'No tienes permiso para corregir este reporte.' using errcode='42501';
 end if;
 -- Mismo orden de bloqueo que el registro: primero el equipo, luego los reportes.
 select * into eq from public.inventario_maquinaria where id::text=r.equipo_id and empresa=r.empresa for update;
 select * into r from public.maquinaria_uso_diario where id=p_id for update;
 if not found then raise exception 'El reporte ya no existe. Actualiza el historial.'; end if;
 select * into actor from public.usuarios where auth_user_id=auth.uid() and empresa=r.empresa limit 1;
 autor:=coalesce(actor.nombre,actor.usuario,'Usuario no disponible');

 initial:=nullif(replace(p_datos->>'horometro_inicial',',','.'),'')::numeric;
 final:=nullif(replace(p_datos->>'horometro_final',',','.'),'')::numeric;
 motivo:=btrim(coalesce(p_datos->>'motivo',''));
 unidad:=coalesce(r.reporte_datos->>'unidad','h');
 old_hours:=coalesce(r.horas_trabajadas,r.horometro_final-r.horometro_inicial,0);
 if p_datos ? 'anterior_inicial' and (
   nullif(p_datos->>'anterior_inicial','')::numeric is distinct from r.horometro_inicial
   or nullif(p_datos->>'anterior_final','')::numeric is distinct from r.horometro_final) then
  raise exception 'El reporte cambió mientras lo corregías. Actualiza el historial y vuelve a intentarlo.';
 end if;
 if initial is null or final is null or initial<0 or final<initial or final-initial>5000
    or initial::text in ('NaN','Infinity') or final::text in ('NaN','Infinity') then
  raise exception 'Lecturas inválidas: la final no puede ser menor que la inicial.';
 end if;
 hours:=case when unidad='km' then coalesce(nullif(replace(p_datos->>'horas_trabajadas',',','.'),'')::numeric,old_hours) else final-initial end;
 if hours is null or hours<0 or hours>24 or hours::text='NaN' then raise exception 'Las horas del día deben quedar entre 0 y 24.'; end if;
 if length(motivo) not between 5 and 500 then raise exception 'Indica el motivo de la corrección (entre 5 y 500 caracteres).'; end if;
 if initial=r.horometro_inicial and final=r.horometro_final and hours=old_hours then raise exception 'No hay cambios que guardar.'; end if;

 -- Vecinos por fecha del mismo equipo. Un día sin reporte no corta la cadena.
 select * into prev from public.maquinaria_uso_diario u
  where u.empresa=r.empresa and u.equipo_id=r.equipo_id and u.id<>r.id and (u.fecha,u.created_at)<(r.fecha,r.created_at)
  order by u.fecha desc,u.created_at desc limit 1 for update;
 if prev.id is not null and abs(initial-prev.horometro_final)>.01 then
  prev_hours:=case when coalesce(prev.reporte_datos->>'unidad','h')='km' then coalesce(prev.horas_trabajadas,0) else initial-prev.horometro_inicial end;
  if initial<prev.horometro_inicial or prev_hours>24 then
   raise exception 'La lectura inicial % no calza con el reporte anterior (%, % a %): ese reporte quedaría con lecturas u horas inválidas. Corrige primero ese reporte.',
    initial,to_char(prev.fecha,'DD/MM/YYYY'),prev.horometro_inicial,prev.horometro_final;
  end if;
  ajustes:=ajustes||jsonb_build_object('id',prev.id,'fecha',prev.fecha,'posicion','anterior',
   'antes',jsonb_build_object('horometro_inicial',prev.horometro_inicial,'horometro_final',prev.horometro_final,'horas_trabajadas',prev.horas_trabajadas),
   'despues',jsonb_build_object('horometro_inicial',prev.horometro_inicial,'horometro_final',initial,'horas_trabajadas',prev_hours));
 else prev.id:=null; end if;
 select * into nxt from public.maquinaria_uso_diario u
  where u.empresa=r.empresa and u.equipo_id=r.equipo_id and u.id<>r.id and (u.fecha,u.created_at)>(r.fecha,r.created_at)
  order by u.fecha,u.created_at limit 1 for update;
 if nxt.id is not null and abs(final-nxt.horometro_inicial)>.01 then
  next_hours:=case when coalesce(nxt.reporte_datos->>'unidad','h')='km' then coalesce(nxt.horas_trabajadas,0) else nxt.horometro_final-final end;
  if final>nxt.horometro_final or next_hours>24 then
   raise exception 'La lectura final % no calza con el reporte siguiente (%, % a %): ese reporte quedaría con lecturas u horas inválidas. Corrige primero ese reporte.',
    final,to_char(nxt.fecha,'DD/MM/YYYY'),nxt.horometro_inicial,nxt.horometro_final;
  end if;
  ajustes:=ajustes||jsonb_build_object('id',nxt.id,'fecha',nxt.fecha,'posicion','siguiente',
   'antes',jsonb_build_object('horometro_inicial',nxt.horometro_inicial,'horometro_final',nxt.horometro_final,'horas_trabajadas',nxt.horas_trabajadas),
   'despues',jsonb_build_object('horometro_inicial',final,'horometro_final',nxt.horometro_final,'horas_trabajadas',next_hours));
 else nxt.id:=null; end if;

 -- Sin confirmación no se guarda nada: se informa qué reportes vecinos cambiarían.
 if jsonb_array_length(ajustes)>0 and coalesce((p_datos->>'ajustar_vecinos')::boolean,false) is not true then
  return jsonb_build_object('ok',false,'requiere_confirmacion',true,'ajustes',ajustes);
 end if;

 perform private.maquinaria_aplicar_lecturas(r.id,initial,final,hours,jsonb_build_object('fecha',now(),'por',autor,'motivo',motivo,
  'antes',jsonb_build_object('horometro_inicial',r.horometro_inicial,'horometro_final',r.horometro_final,'horas_trabajadas',r.horas_trabajadas),
  'despues',jsonb_build_object('horometro_inicial',initial,'horometro_final',final,'horas_trabajadas',hours)),actor);
 if prev.id is not null then
  perform private.maquinaria_aplicar_lecturas(prev.id,prev.horometro_inicial,initial,prev_hours,jsonb_build_object('fecha',now(),'por',autor,
   'motivo',format('Ajuste de continuidad por la corrección del reporte #%s: %s',r.id,motivo),'origen_reporte_id',r.id,
   'antes',jsonb_build_object('horometro_inicial',prev.horometro_inicial,'horometro_final',prev.horometro_final,'horas_trabajadas',prev.horas_trabajadas),
   'despues',jsonb_build_object('horometro_inicial',prev.horometro_inicial,'horometro_final',initial,'horas_trabajadas',prev_hours)),actor);
 end if;
 if nxt.id is not null then
  perform private.maquinaria_aplicar_lecturas(nxt.id,final,nxt.horometro_final,next_hours,jsonb_build_object('fecha',now(),'por',autor,
   'motivo',format('Ajuste de continuidad por la corrección del reporte #%s: %s',r.id,motivo),'origen_reporte_id',r.id,
   'antes',jsonb_build_object('horometro_inicial',nxt.horometro_inicial,'horometro_final',nxt.horometro_final,'horas_trabajadas',nxt.horas_trabajadas),
   'despues',jsonb_build_object('horometro_inicial',final,'horometro_final',nxt.horometro_final,'horas_trabajadas',next_hours)),actor);
 end if;

 -- La lectura vigente del equipo sigue al último reporte por fecha.
 if eq.id is not null then
  es_ultimo:=not exists(select 1 from public.maquinaria_uso_diario u
   where u.empresa=r.empresa and u.equipo_id=r.equipo_id and u.id<>r.id and (u.fecha,u.created_at)>(r.fecha,r.created_at));
  if (es_ultimo and abs(coalesce(eq.horometro_inicial,0)-r.horometro_final)<=.01) or final>coalesce(eq.horometro_inicial,0) then
   update public.inventario_maquinaria set horometro_inicial=final where id=eq.id;
  end if;
 end if;

 return jsonb_build_object('ok',true,'id',r.id,'horometro_inicial',initial,'horometro_final',final,'horas_trabajadas',hours,'ajustes',ajustes,'avisos','[]'::jsonb);
end;$$;
commit;
