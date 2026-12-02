-- Unknown historical movement dates remain null; created_at is never replaced.
alter table public.inventario_materiales add column if not exists fecha_movimiento date;
alter table public.inventario_materiales add column if not exists revision integer not null default 0;

create or replace function private.validate_material_movement()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='UPDATE' then
   if auth.uid() is not null then
     if not private.obraxis_permission(old.empresa,'obras.materiales.editar') then
       raise exception 'No tienes permiso para editar materiales' using errcode='42501';
     end if;
     if not exists(select 1 from public.obras w where w.empresa=old.empresa and w.nombre=old.obra_nombre
       and private.rrhh_partidas_permiso(w.empresa,w.id,'ver')) then
       raise exception 'No tienes acceso a esta obra' using errcode='42501';
     end if;
     if new.empresa is distinct from old.empresa or new.obra_nombre is distinct from old.obra_nombre or new.id is distinct from old.id then
       raise exception 'No se puede trasladar el movimiento a otra obra';
     end if;
   elsif current_setting('request.jwt.claim.role',true) is distinct from 'service_role' and session_user not in ('postgres','supabase_admin') then
     raise exception 'Sesión requerida' using errcode='42501';
   end if;
   new.created_at:=old.created_at;
   new.revision:=old.revision+1;
 end if;
 if new.fecha_movimiento is null then raise exception 'Selecciona la fecha del ingreso / movimiento'; end if;
 return new;
end $$;
revoke all on function private.validate_material_movement() from public,anon,authenticated;
create trigger validate_material_movement before insert or update on public.inventario_materiales
for each row execute function private.validate_material_movement();
