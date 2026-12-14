create table public.pts_versiones (
 id bigint generated always as identity primary key,
 procedimiento_id bigint not null, empresa text not null, version text not null,
 archivo_nombre text, archivo_base64 text, datos jsonb not null,
 archivado_at timestamptz not null default now()
);
create unique index pts_version_unica on public.pts_versiones(empresa,procedimiento_id,lower(btrim(version)));
alter table public.pts_versiones enable row level security;
revoke all on public.pts_versiones from public,anon,authenticated;
grant select on public.pts_versiones to authenticated;
create policy pts_historial_lectura on public.pts_versiones for select to authenticated
 using (exists(select 1 from public.prevencion_procedimientos p where p.id=procedimiento_id and p.empresa=pts_versiones.empresa));
create function private.archivar_pts() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.empresa is distinct from old.empresa or new.id is distinct from old.id then raise exception 'Identidad no modificable'; end if;
 if new.version is distinct from old.version then
   if nullif(btrim(new.version),'') is null or nullif(new.archivo_base64,'') is null then raise exception 'Falta versión o archivo'; end if;
   insert into public.pts_versiones(procedimiento_id,empresa,version,archivo_nombre,archivo_base64,datos)
   values(old.id,old.empresa,old.version,old.archivo_nombre,old.archivo_base64,to_jsonb(old)-'archivo_base64');
   if exists(select 1 from public.pts_versiones h where h.procedimiento_id=old.id and h.empresa=old.empresa and lower(btrim(h.version))=lower(btrim(new.version))) then
     raise exception 'Versión repetida' using errcode='23505';
   end if;
 elsif new.archivo_base64 is distinct from old.archivo_base64
   -- Excepción única: el traslado a Storage (service role) cambia un data URL
   -- antiguo por la referencia del mismo archivo. Los usuarios siguen usando Nueva versión.
   and not (coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), nullif(current_setting('request.jwt.claims', true), '')::jsonb->>'role', '') = 'service_role'
            and old.archivo_base64 like 'data:%'
            and new.archivo_base64 like 'storage://archivos-empresa/%') then raise exception 'Usa Nueva versión';
 end if;
 new.updated_at=clock_timestamp();
 return new;
end $$;
revoke all on function private.archivar_pts() from public,anon,authenticated;
create trigger pts_guardar_version before update on public.prevencion_procedimientos
 for each row execute function private.archivar_pts();
