-- Permite eliminar haberes de obra con el mismo permiso que los corrige (obras.haberes.editar),
-- sólo mientras la nómina de su período siga abierta. El trigger lee la nómina como definer
-- para que la RLS de nóminas no oculte un cierre a usuarios con alcance por obra.
grant delete on public.rrhh_haberes_obra to authenticated;
drop policy if exists baja on public.rrhh_haberes_obra;
create policy baja on public.rrhh_haberes_obra for delete to authenticated
 using (private.obra_haber_permiso(empresa,obra_id,'editar'));
create or replace function private.validar_baja_haber_obra() returns trigger language plpgsql security definer set search_path='' as $$
declare nom_estado text;
begin
 select estado into nom_estado from public.rrhh_nominas_mensuales where empresa=old.empresa and periodo=old.periodo;
 if nom_estado is not null and nom_estado<>'Borrador' then raise exception 'Esta nómina no está abierta';end if;
 return old;
end;$$;
revoke execute on function private.validar_baja_haber_obra() from public, anon;
drop trigger if exists validar_baja_haber on public.rrhh_haberes_obra;
create trigger validar_baja_haber before delete on public.rrhh_haberes_obra for each row execute function private.validar_baja_haber_obra();
notify pgrst,'reload schema';
