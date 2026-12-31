-- Eliminar un usuario ya no choca con los registros que lo apuntan.
-- El historial se conserva: solo se suelta el vínculo con la cuenta eliminada.

-- Bitácora de correos de reportes pendientes: queda el destinatario y el contenido.
alter table private.equipment_pending_mail
  alter column usuario_id drop not null,
  drop constraint equipment_pending_mail_usuario_id_fkey,
  add constraint equipment_pending_mail_usuario_id_fkey
    foreign key (usuario_id) references public.usuarios(id) on delete set null;

-- Responsable del reporte de maquinaria: queda sin designar hasta elegir otro.
alter table public.maquinaria_reporte_config
  drop constraint maquinaria_reporte_config_responsable_id_fkey,
  add constraint maquinaria_reporte_config_responsable_id_fkey
    foreign key (responsable_id) references public.usuarios(id) on delete set null;

-- Asignaciones de cumplimiento: se desactivan y conservan nombre, RUT e historial.
alter table public.prevencion_cumplimiento_asignaciones
  drop constraint prevencion_cumplimiento_asignaciones_usuario_id_fkey,
  add constraint prevencion_cumplimiento_asignaciones_usuario_id_fkey
    foreign key (usuario_id) references public.usuarios(id) on delete set null;

create or replace function public.validar_asignacion_cumplimiento()
returns trigger language plpgsql set search_path = public as $$
declare v_empresa_usuario text; v_empresa_formulario text;
begin
  if tg_op = 'UPDATE' and new.empresa is null and new.usuario_id is null and new.formulario_id is null then return new; end if;
  -- La cuenta fue eliminada: la asignación deja de exigirse y queda como historial.
  if tg_op = 'UPDATE' and new.usuario_id is null and old.usuario_id is not null
     and not exists (select 1 from public.usuarios where id = old.usuario_id) then
    new.activo := false;
    return new;
  end if;
  -- Una asignación de una cuenta eliminada solo admite cambios mientras siga inactiva.
  if tg_op = 'UPDATE' and old.usuario_id is null and new.usuario_id is null and new.activo = false then return new; end if;
  if new.empresa is null or new.usuario_id is null or new.formulario_id is null then
    raise exception 'La empresa, el usuario y el formulario son obligatorios';
  end if;
  select empresa into v_empresa_usuario from public.usuarios where id = new.usuario_id;
  select empresa into v_empresa_formulario from public.prevencion_formularios where id = new.formulario_id;
  if v_empresa_usuario is null or lower(v_empresa_usuario) <> lower(new.empresa) then
    raise exception 'El usuario seleccionado no pertenece a la empresa de la asignación';
  end if;
  if v_empresa_formulario is null or lower(v_empresa_formulario) <> lower(new.empresa) then
    raise exception 'El formulario seleccionado no pertenece a la empresa de la asignación';
  end if;
  return new;
end; $$;
