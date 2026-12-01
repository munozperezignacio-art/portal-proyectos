-- Preserve the original audit; mirror each event exactly once, using its original timestamp.
create function private.enex_platform_audit() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is not null and new.actor is distinct from auth.uid() then
  raise exception 'Actor de auditoría inválido' using errcode='42501';
 end if;
 insert into public.auditoria_plataforma
(empresa,obra_nombre,modulo,categoria,accion,descripcion,entidad_tipo,entidad_id,actor_auth_user_id,actor_usuario,actor_nombre,actor_rol,actor_empresa,origen,resultado,metadatos,source_table,source_id,created_at)
select a.empresa,o.nombre,'combustibles','operacion',
case when a.previous_assignment is null then 'asignar_combustible' else 'modificar_asignacion_combustible' end,
concat('Combustible · ',coalesce(m.vehicle,'Vehículo no disponible'),' · Documento ',coalesce(m.document,'—'),' · Destino: ',coalesce(o.nombre,c.nombre,'Sin asignar')),
'enex_assignments',a.movement_id::text,a.actor,u.usuario,coalesce(u.nombre,'Usuario no disponible'),u.rol,a.empresa,
'plataforma','exitoso',
jsonb_build_object('movimiento_id',a.movement_id,'vehiculo',m.vehicle,'documento',m.document,'litros',m.liters_milli/1000.0,'monto',m.amount_signed,'moneda',m.currency,'anterior',a.previous_assignment,'nuevo',a.new_assignment,'destino_anterior',coalesce(po.nombre,pc.nombre),'destino_nuevo',coalesce(o.nombre,c.nombre),'identidad_consultada_al_integrar',true),
'enex_assignment_audit',a.id::text,a.happened_at
from public.enex_assignment_audit a
left join public.enex_movements m on m.id=a.movement_id and m.empresa=a.empresa
left join lateral (select usuario,nombre,rol from public.usuarios where auth_user_id=a.actor and empresa=a.empresa order by id limit 1) u on true
left join public.obras o on o.id::text=a.new_assignment->>'obra_id' and o.empresa=a.empresa
left join public.facturacion_centros_gestion c on c.id::text=a.new_assignment->>'centro_gestion_id' and c.empresa=a.empresa
left join public.obras po on po.id::text=a.previous_assignment->>'obra_id' and po.empresa=a.empresa
left join public.facturacion_centros_gestion pc on pc.id::text=a.previous_assignment->>'centro_gestion_id' and pc.empresa=a.empresa
where a.id=new.id
on conflict (source_table,source_id) where source_table is not null and source_id is not null do nothing;
 return new;
end;
$$;
revoke all on function private.enex_platform_audit() from public,anon,authenticated;
create trigger enex_platform_audit after insert on public.enex_assignment_audit
for each row execute function private.enex_platform_audit();

-- Historical events only: no updates to assignments, consumption, reports or costs.
insert into public.auditoria_plataforma
(empresa,obra_nombre,modulo,categoria,accion,descripcion,entidad_tipo,entidad_id,actor_auth_user_id,actor_usuario,actor_nombre,actor_rol,actor_empresa,origen,resultado,metadatos,source_table,source_id,created_at)
select a.empresa,o.nombre,'combustibles','operacion',
case when a.previous_assignment is null then 'asignar_combustible' else 'modificar_asignacion_combustible' end,
concat('Combustible · ',coalesce(m.vehicle,'Vehículo no disponible'),' · Documento ',coalesce(m.document,'—'),' · Destino: ',coalesce(o.nombre,c.nombre,'Sin asignar')),
'enex_assignments',a.movement_id::text,a.actor,u.usuario,coalesce(u.nombre,'Usuario no disponible'),u.rol,a.empresa,
'plataforma','exitoso',
jsonb_build_object('movimiento_id',a.movement_id,'vehiculo',m.vehicle,'documento',m.document,'litros',m.liters_milli/1000.0,'monto',m.amount_signed,'moneda',m.currency,'anterior',a.previous_assignment,'nuevo',a.new_assignment,'destino_anterior',coalesce(po.nombre,pc.nombre),'destino_nuevo',coalesce(o.nombre,c.nombre),'identidad_consultada_al_integrar',true),
'enex_assignment_audit',a.id::text,a.happened_at
from public.enex_assignment_audit a
left join public.enex_movements m on m.id=a.movement_id and m.empresa=a.empresa
left join lateral (select usuario,nombre,rol from public.usuarios where auth_user_id=a.actor and empresa=a.empresa order by id limit 1) u on true
left join public.obras o on o.id::text=a.new_assignment->>'obra_id' and o.empresa=a.empresa
left join public.facturacion_centros_gestion c on c.id::text=a.new_assignment->>'centro_gestion_id' and c.empresa=a.empresa
left join public.obras po on po.id::text=a.previous_assignment->>'obra_id' and po.empresa=a.empresa
left join public.facturacion_centros_gestion pc on pc.id::text=a.previous_assignment->>'centro_gestion_id' and pc.empresa=a.empresa

on conflict (source_table,source_id) where source_table is not null and source_id is not null do nothing;
