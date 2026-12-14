-- Logos de empresa en Storage en vez de base64 dentro de config_empresa.
-- Motivo: el logo de EMINSG (2,3 MB en base64) se leía desde la base en cada
-- carga de pantalla y gastaba el presupuesto de lectura de disco (Disk IO).
-- Esta migración sólo agrega la columna y el bucket. No mueve ni borra logos:
-- logo_base64 sigue funcionando como respaldo hasta trasladarlos.
begin;

alter table public.config_empresa
  add column if not exists logo_url text;
alter table public.config_empresa
  add constraint config_empresa_logo_url_https
  check (logo_url is null or logo_url ~ '^https://');

-- Bucket público: el navegador y los correos descargan el logo directo de la
-- CDN de Storage, con caché, sin pasar por Postgres. Sin SVG (puede llevar script).
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('logos-empresa', 'logos-empresa', true, 5242880,
        array['image/png', 'image/jpeg', 'image/webp', 'image/gif'])
on conflict (id) do nothing;

-- Sólo quien administra la empresa sube, reemplaza o borra en su carpeta:
-- logos-empresa/<empresa>/logo-<uuid>.<ext>
create policy logos_empresa_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'logos-empresa'
    and private.obraxis_actor_can_manage_company((storage.foldername(name))[1])
    and name ~ '^[^/]+/logo-[0-9a-f-]{36}\.(png|jpg|webp|gif)$');
create policy logos_empresa_update on storage.objects for update to authenticated
  using (bucket_id = 'logos-empresa'
    and private.obraxis_actor_can_manage_company((storage.foldername(name))[1]))
  with check (bucket_id = 'logos-empresa'
    and private.obraxis_actor_can_manage_company((storage.foldername(name))[1]));
create policy logos_empresa_delete on storage.objects for delete to authenticated
  using (bucket_id = 'logos-empresa'
    and private.obraxis_actor_can_manage_company((storage.foldername(name))[1]));

-- Guardas restrictivas por si otro módulo agrega una política permisiva amplia.
create policy logos_empresa_insert_guard on storage.objects as restrictive for insert to authenticated
  with check (bucket_id <> 'logos-empresa'
    or private.obraxis_actor_can_manage_company((storage.foldername(name))[1]));
create policy logos_empresa_update_guard on storage.objects as restrictive for update to authenticated
  using (bucket_id <> 'logos-empresa'
    or private.obraxis_actor_can_manage_company((storage.foldername(name))[1]));
create policy logos_empresa_delete_guard on storage.objects as restrictive for delete to authenticated
  using (bucket_id <> 'logos-empresa'
    or private.obraxis_actor_can_manage_company((storage.foldername(name))[1]));

-- Bucket privado para el resto de los archivos. Las columnas y respuestas que
-- antes guardaban un data URL ahora guardan una referencia:
--   storage://archivos-empresa/<empresa>/<modulo>/<uuid>.<ext>
-- (ver supabase/functions/_shared/storedFiles.mjs). Se leen con URL firmadas.
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('archivos-empresa', 'archivos-empresa', false, 26214400,
        array['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'application/pdf',
              'application/msword',
              'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
              'application/vnd.ms-excel',
              'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
on conflict (id) do nothing;

-- Leer y subir: usuarios con acceso a la empresa de la carpeta. Los formularios
-- públicos y la asistencia por QR suben desde Edge Functions con service role.
create policy archivos_empresa_select on storage.objects for select to authenticated
  using (bucket_id = 'archivos-empresa'
    and private.obraxis_actor_can_access_company((storage.foldername(name))[1]));
create policy archivos_empresa_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'archivos-empresa'
    and private.obraxis_actor_can_access_company((storage.foldername(name))[1])
    and name ~ '^[^/]+/(checklists|procedimientos|obras|facturas|asistencia)/[0-9a-f-]{36}\.(png|jpg|webp|gif|pdf|doc|docx|xls|xlsx)$');
-- Borrar: quien subió el archivo (para deshacer un guardado fallido) o quien
-- administra la empresa. No hay update: cada archivo nuevo tiene nombre nuevo.
create policy archivos_empresa_delete on storage.objects for delete to authenticated
  using (bucket_id = 'archivos-empresa'
    and private.obraxis_actor_can_access_company((storage.foldername(name))[1])
    and (owner_id = auth.uid()::text
      or private.obraxis_actor_can_manage_company((storage.foldername(name))[1])));

create policy archivos_empresa_select_guard on storage.objects as restrictive for select to authenticated
  using (bucket_id <> 'archivos-empresa'
    or private.obraxis_actor_can_access_company((storage.foldername(name))[1]));
create policy archivos_empresa_insert_guard on storage.objects as restrictive for insert to authenticated
  with check (bucket_id <> 'archivos-empresa'
    or private.obraxis_actor_can_access_company((storage.foldername(name))[1]));
create policy archivos_empresa_update_guard on storage.objects as restrictive for update to authenticated
  using (bucket_id <> 'archivos-empresa') with check (bucket_id <> 'archivos-empresa');
create policy archivos_empresa_delete_guard on storage.objects as restrictive for delete to authenticated
  using (bucket_id <> 'archivos-empresa'
    or private.obraxis_actor_can_access_company((storage.foldername(name))[1]));

-- El traslado de PTS existentes cambia archivo_base64 sin nueva versión: se
-- permite sólo al service role y sólo de data URL a referencia de Storage.
create or replace function private.archivar_pts() returns trigger language plpgsql security definer set search_path='' as $$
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

commit;
