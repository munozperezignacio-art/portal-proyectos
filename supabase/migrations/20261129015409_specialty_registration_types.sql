-- Configurable form-backed controls; pile execution/topography retain their APIs.
create table private.specialty_registration_types (
 id uuid primary key default gen_random_uuid(),
 especialidad_id uuid not null references private.quality_specialties(id),
 nombre text not null check(length(trim(nombre)) between 1 and 120),
 formulario_id integer not null references public.prevencion_formularios(id),
 permiso text not null check(permiso in ('obras.avances.crear','obras.topografia.editar','obras.calidad.crear')),
 activo boolean not null default true,
 revision integer not null default 1,
 unique(especialidad_id,nombre)
);
create index specialty_registration_form on private.specialty_registration_types(formulario_id);
alter table private.specialty_registration_types enable row level security;
revoke all on private.specialty_registration_types from public,anon,authenticated;

create function private.specialty_registration_api(p_work integer,p_action text,p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare w public.obras; t private.specialty_registration_types; selected_form public.prevencion_formularios;
 sid uuid; tid uuid; configure boolean; result jsonb;
begin
 select * into w from public.obras where id=p_work;
 if auth.uid() is null or w.id is null or not coalesce(private.rrhh_partidas_permiso(w.empresa,w.id,'ver'),false) then raise exception 'Sin acceso a esta obra';end if;
 configure:=coalesce(private.obraxis_permission(w.empresa,'obras.especialidad.configurar'),false) and coalesce(private.obraxis_permission(w.empresa,'obras.calidad.ver'),false);
 if p_action='state' then
  return jsonb_build_object('can_configure',configure,
   'types',coalesce((select jsonb_agg(to_jsonb(r)||jsonb_build_object('especialidad',s.nombre,'part_ids',(select jsonb_agg(partida_id) from private.quality_specialty_parts where especialidad_id=s.id),'token',f.publico_token,'formulario',f.titulo,'allowed',coalesce(private.obraxis_permission(w.empresa,r.permiso),false) and (coalesce(private.obraxis_permission(w.empresa,'formularios.formularios.ver'),false) or coalesce(private.obraxis_permission(w.empresa,'prevencion.registros.ver'),false)) and (coalesce(private.obraxis_permission(w.empresa,'formularios.formularios.crear'),false) or coalesce(private.obraxis_permission(w.empresa,'prevencion.registros.crear'),false))) order by s.nombre,r.nombre)
    from private.specialty_registration_types r join private.quality_specialties s on s.id=r.especialidad_id join public.prevencion_formularios f on f.id=r.formulario_id
    where s.obra_id=p_work and f.empresa=w.empresa and (configure or r.activo)),'[]'),
   'forms',case when configure then coalesce((select jsonb_agg(jsonb_build_object('id',id,'titulo',titulo) order by titulo) from public.prevencion_formularios where empresa=w.empresa and publico_token is not null and coalesce(campos->'control_documental'->>'tipo_registro','')<>'maquinaria_uso' and campos->'control_documental'->>'equipo_checklist_id' is null),'[]') else '[]'::jsonb end);
 end if;
 if p_action='type' then
  if not configure then raise exception 'Falta permiso para configurar especialidades en Calidad';end if;
  sid:=(p_data->>'especialidad_id')::uuid;
  if not exists(select 1 from private.quality_specialties where id=sid and obra_id=p_work) then raise exception 'Especialidad ajena a la obra';end if;
  select * into selected_form from public.prevencion_formularios where id=(p_data->>'formulario_id')::integer and empresa=w.empresa and publico_token is not null;
  if selected_form.id is null or selected_form.campos->'control_documental'->>'tipo_registro'='maquinaria_uso' or selected_form.campos->'control_documental'->>'equipo_checklist_id' is not null then raise exception 'Selecciona un formulario publicado de esta empresa, sin flujo QR exclusivo';end if;
  tid:=coalesce(nullif(p_data->>'id','')::uuid,gen_random_uuid());
  select * into t from private.specialty_registration_types where id=tid for update;
  if t.id is not null and (t.especialidad_id<>sid or t.revision<>coalesce((p_data->>'revision')::integer,0)) then raise exception 'Configuración modificada; actualiza antes de guardar';end if;
  insert into private.specialty_registration_types(id,especialidad_id,nombre,formulario_id,permiso,activo)
   values(tid,sid,trim(p_data->>'nombre'),selected_form.id,p_data->>'permiso',coalesce((p_data->>'activo')::boolean,true))
   on conflict(id) do update set nombre=excluded.nombre,formulario_id=excluded.formulario_id,permiso=excluded.permiso,activo=excluded.activo,revision=private.specialty_registration_types.revision+1;
  return jsonb_build_object('id',tid);
 end if;
 if p_action='resolve' then
  select r.* into t from private.specialty_registration_types r join private.quality_specialties s on s.id=r.especialidad_id
   join private.quality_specialty_parts p on p.especialidad_id=s.id
   where r.id=(p_data->>'tipo_id')::uuid and s.obra_id=p_work and p.partida_id=(p_data->>'partida_id')::integer and r.activo;
  if t.id is null or t.formulario_id is distinct from (p_data->>'formulario_id')::integer or not coalesce(private.obraxis_permission(w.empresa,t.permiso),false) or not (coalesce(private.obraxis_permission(w.empresa,'formularios.formularios.crear'),false) or coalesce(private.obraxis_permission(w.empresa,'prevencion.registros.crear'),false)) then raise exception 'Registro no habilitado para esta partida o rol';end if;
  select jsonb_build_object('tipo_id',t.id,'tipo',t.nombre,'especialidad_id',t.especialidad_id,'especialidad',s.nombre,'partida_id',p.id,'partida',p.partida,'obra_id',w.id,'obra',w.nombre,'suma_avance',false)
   into result from private.quality_specialties s join public.partidas_obra p on p.id=(p_data->>'partida_id')::integer and p.obra_id=w.id where s.id=t.especialidad_id;
  if result is null then raise exception 'Partida no disponible';end if;
  return result;
 end if;
 raise exception 'Acción no admitida';
end $$;
revoke all on function private.specialty_registration_api(integer,text,jsonb) from public,anon;
grant execute on function private.specialty_registration_api(integer,text,jsonb) to authenticated;
create function public.specialty_registration_api(p_work integer,p_action text,p_data jsonb default '{}') returns jsonb language sql security invoker set search_path='' as $$select private.specialty_registration_api(p_work,p_action,p_data)$$;
revoke all on function public.specialty_registration_api(integer,text,jsonb) from public,anon;
grant execute on function public.specialty_registration_api(integer,text,jsonb) to authenticated;
