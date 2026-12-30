begin;
-- 1) Lectura esperada según la FECHA del reporte.
-- Antes, todo reporte partía desde la última lectura ingresada del equipo. Al registrar un día
-- anterior a otro ya reportado, la lectura inicial quedaba "del futuro" y se rompía la continuidad.
-- Ahora, si existe un reporte posterior, el día intermedio parte donde terminó el reporte anterior
-- por fecha y no puede superar la lectura inicial del reporte siguiente.
create function private.maquinaria_lectura_fecha(p_equipo integer,p_fecha date) returns jsonb
language sql stable security invoker set search_path='' as $$
 select case when n.id is null
  then jsonb_build_object('inicial',coalesce(e.horometro_inicial,0),'maxima',null,'fecha_siguiente',null)
  else jsonb_build_object('inicial',coalesce(p.horometro_final,n.horometro_inicial),'maxima',n.horometro_inicial,'fecha_siguiente',n.fecha) end
 from public.inventario_maquinaria e
 left join lateral (select u.id,u.fecha,u.horometro_inicial from public.maquinaria_uso_diario u
   where u.empresa=e.empresa and u.equipo_id=e.id::text and u.fecha>p_fecha
   order by u.fecha,u.created_at,u.id limit 1) n on true
 left join lateral (select u.horometro_final from public.maquinaria_uso_diario u
   where u.empresa=e.empresa and u.equipo_id=e.id::text and u.fecha<p_fecha
   order by u.fecha desc,u.created_at desc,u.id desc limit 1) p on true
 where e.id=p_equipo;
$$;
revoke all on function private.maquinaria_lectura_fecha(integer,date) from public,anon,authenticated;
grant execute on function private.maquinaria_lectura_fecha(integer,date) to service_role;

-- Solo la función pública del QR (service_role) consulta la lectura antes de enviar.
create function public.equipo_lectura_fecha(p_equipo integer,p_fecha date) returns jsonb
language sql stable security invoker set search_path='' as $$ select private.maquinaria_lectura_fecha(p_equipo,p_fecha); $$;
revoke all on function public.equipo_lectura_fecha(integer,date) from public,anon,authenticated;
grant execute on function public.equipo_lectura_fecha(integer,date) to service_role;

-- Conserva el resto de las validaciones del registro; solo cambia la comprobación de la lectura inicial.
do $$
declare src text; old text; updated text;
begin
 src:=pg_get_functiondef('private.maquinaria_registrar_reporte(integer,jsonb,uuid)'::regprocedure);
 old:='if abs(initial-coalesce(eq.horometro_inicial,0))>.01 then raise exception ''La lectura cambió. Actualiza el formulario antes de enviar''; end if;';
 if position(old in src)=0 or position('report_work text;' in src)=0 then raise exception 'Unexpected report function; review before migration'; end if;
 updated:=replace(src,'report_work text;','report_work text; lectura jsonb;');
 updated:=replace(updated,old,$patch$lectura:=private.maquinaria_lectura_fecha(eq.id,d);
 if lectura->>'fecha_siguiente' is null then
  if abs(initial-coalesce(eq.horometro_inicial,0))>.01 then raise exception 'La lectura cambió. Actualiza el formulario antes de enviar'; end if;
 elsif abs(initial-(lectura->>'inicial')::numeric)>.01 or final>(lectura->>'maxima')::numeric+.01 then
  raise exception 'Ya existe un reporte posterior (%). Para el % la lectura inicial es % y la final no puede superar %. Actualiza el formulario; si esas lecturas no corresponden, pide al responsable corregirlas en el historial del equipo.',
   to_char((lectura->>'fecha_siguiente')::date,'DD/MM/YYYY'),to_char(d,'DD/MM/YYYY'),(lectura->>'inicial')::numeric,(lectura->>'maxima')::numeric;
 end if;$patch$);
 execute updated;
end $$;

-- 2) Corrección manual de las lecturas de un reporte ya guardado.
-- Permiso dedicado y explícito, igual que el de eliminar: por defecto solo el administrador de empresa.
create function private.maquinaria_puede_corregir_reporte(p_empresa text) returns boolean
language sql stable security definer set search_path='' as $$
 select private.obraxis_actor_can_access_company(p_empresa) and exists(
  select 1 from public.usuarios u
  left join public.roles r on r.empresa=u.empresa and r.nombre=u.rol
  where u.auth_user_id=(select auth.uid()) and u.empresa=p_empresa and not coalesce(r.archivado,false)
   and coalesce(
    (coalesce(r.permisos,'{}'::jsonb)||coalesce(u.permisos,'{}'::jsonb))->'maquinaria.reportes.corregir',
    to_jsonb(coalesce(lower(btrim(u.rol)) in ('administrador de empresa','administrador empresa')
      or lower(btrim(u.rol_base)) in ('administrador de empresa','administrador empresa'),false))
   )='true'::jsonb);
$$;
revoke all on function private.maquinaria_puede_corregir_reporte(text) from public,anon;
grant execute on function private.maquinaria_puede_corregir_reporte(text) to authenticated,service_role;

create function private.maquinaria_corregir_reporte(p_id bigint,p_datos jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r public.maquinaria_uso_diario%rowtype; eq public.inventario_maquinaria%rowtype; actor public.usuarios%rowtype;
 initial numeric; final numeric; hours numeric; old_hours numeric; motivo text; unidad text; cambio jsonb;
 vecino record; avisos text[]:='{}'; horas_dia numeric; es_ultimo boolean;
begin
 if auth.uid() is null then raise exception 'Sesión requerida'; end if;
 select * into r from public.maquinaria_uso_diario where id=p_id;
 if not found or not private.maquinaria_puede_corregir_reporte(r.empresa) then
  raise exception 'No tienes permiso para corregir este reporte.' using errcode='42501';
 end if;
 -- Mismo orden de bloqueo que el registro: primero el equipo, luego el reporte.
 select * into eq from public.inventario_maquinaria where id::text=r.equipo_id and empresa=r.empresa for update;
 select * into r from public.maquinaria_uso_diario where id=p_id for update;
 if not found then raise exception 'El reporte ya no existe. Actualiza el historial.'; end if;
 select * into actor from public.usuarios where auth_user_id=auth.uid() and empresa=r.empresa limit 1;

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

 -- Un cargo por hora en UF ya confirmado conserva su monto: no se cambian sus horas por debajo.
 if r.tarifa_uf->>'unidad'='UF/hr' and hours<>old_hours and exists(
   select 1 from public.maquinaria_decisiones_costo c
   where c.empresa=r.empresa and c.equipo_id::text=r.equipo_id and c.fecha=r.fecha and c.tipo='confirmar') then
  raise exception 'El cargo por hora de este día ya fue confirmado con las horas originales. Revisa ese cargo antes de corregir las horas.';
 end if;

 cambio:=jsonb_build_object('fecha',now(),'por',coalesce(actor.nombre,actor.usuario,'Usuario no disponible'),'motivo',motivo,
  'antes',jsonb_build_object('horometro_inicial',r.horometro_inicial,'horometro_final',r.horometro_final,'horas_trabajadas',r.horas_trabajadas),
  'despues',jsonb_build_object('horometro_inicial',initial,'horometro_final',final,'horas_trabajadas',hours));
 update public.maquinaria_uso_diario
  set horometro_inicial=initial,horometro_final=final,horas_trabajadas=hours,
   reporte_datos=coalesce(reporte_datos,'{}'::jsonb)||jsonb_build_object('correcciones',coalesce(reporte_datos->'correcciones','[]'::jsonb)||cambio)
  where id=r.id;

 -- El cargo por hora en UF se calcula con las horas del día: se recalcula con las horas corregidas.
 if r.tarifa_uf->>'unidad'='UF/hr' and hours<>old_hours then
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

 -- La lectura vigente del equipo sigue al último reporte por fecha.
 if eq.id is not null then
  es_ultimo:=not exists(select 1 from public.maquinaria_uso_diario u
   where u.empresa=r.empresa and u.equipo_id=r.equipo_id and u.id<>r.id and (u.fecha,u.created_at)>(r.fecha,r.created_at));
  if (es_ultimo and abs(coalesce(eq.horometro_inicial,0)-r.horometro_final)<=.01) or final>coalesce(eq.horometro_inicial,0) then
   update public.inventario_maquinaria set horometro_inicial=final where id=eq.id;
  end if;
 end if;

 -- La corrección no se bloquea por continuidad (puede ser un paso intermedio), pero se avisa.
 select u.fecha,u.horometro_final into vecino from public.maquinaria_uso_diario u
  where u.empresa=r.empresa and u.equipo_id=r.equipo_id and u.id<>r.id and (u.fecha,u.created_at)<(r.fecha,r.created_at)
  order by u.fecha desc,u.created_at desc limit 1;
 if found and abs(initial-vecino.horometro_final)>.1 then
  avisos:=avisos||format('La lectura inicial no calza con el reporte anterior (%s), que terminó en %s.',to_char(vecino.fecha,'DD/MM/YYYY'),vecino.horometro_final);
 end if;
 select u.fecha,u.horometro_inicial into vecino from public.maquinaria_uso_diario u
  where u.empresa=r.empresa and u.equipo_id=r.equipo_id and u.id<>r.id and (u.fecha,u.created_at)>(r.fecha,r.created_at)
  order by u.fecha,u.created_at limit 1;
 if found and abs(final-vecino.horometro_inicial)>.1 then
  avisos:=avisos||format('La lectura final no calza con el reporte siguiente (%s), que empieza en %s.',to_char(vecino.fecha,'DD/MM/YYYY'),vecino.horometro_inicial);
 end if;

 insert into public.auditoria_plataforma(empresa,obra_nombre,modulo,categoria,accion,descripcion,entidad_tipo,entidad_id,
  actor_auth_user_id,actor_usuario,actor_nombre,actor_rol,actor_empresa,origen,resultado,nivel,metadatos)
 values(r.empresa,r.obra_nombre,'maquinaria','operacion','corregir_reporte_maquinaria',
  format('Corrección de lecturas · %s · %s · %s a %s pasa a %s a %s. Motivo: %s',coalesce(r.equipo_patente,r.equipo_id),to_char(r.fecha,'DD/MM/YYYY'),r.horometro_inicial,r.horometro_final,initial,final,motivo),
  'maquinaria_uso_diario',r.id::text,auth.uid(),actor.usuario,coalesce(actor.nombre,actor.usuario),coalesce(actor.rol_base,actor.rol),actor.empresa,
  'plataforma','exitoso','atencion',cambio);

 return jsonb_build_object('ok',true,'id',r.id,'horometro_inicial',initial,'horometro_final',final,'horas_trabajadas',hours,'avisos',to_jsonb(avisos));
end;$$;
revoke all on function private.maquinaria_corregir_reporte(bigint,jsonb) from public,anon;
grant execute on function private.maquinaria_corregir_reporte(bigint,jsonb) to authenticated;

create function public.corregir_reporte_maquinaria(p_id bigint,p_datos jsonb) returns jsonb
language sql security invoker set search_path='' as $$ select private.maquinaria_corregir_reporte(p_id,p_datos); $$;
revoke all on function public.corregir_reporte_maquinaria(bigint,jsonb) from public,anon;
grant execute on function public.corregir_reporte_maquinaria(bigint,jsonb) to authenticated;
commit;
