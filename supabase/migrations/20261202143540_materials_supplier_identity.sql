-- Additive only: existing movements retain their values and supplier remains unknown.
alter table public.inventario_materiales
  add column if not exists proveedor_rut text,
  add column if not exists proveedor_nombre text;
