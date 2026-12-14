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

commit;
