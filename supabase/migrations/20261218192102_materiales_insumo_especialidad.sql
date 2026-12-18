-- Optional link between a material movement and the fixed supply ("insumo") of a work specialty.
-- Existing movements keep insumo null; the specific material name stays in "material".
alter table public.inventario_materiales add column if not exists insumo text;
alter table public.inventario_materiales drop constraint if exists inventario_materiales_insumo_check;
alter table public.inventario_materiales add constraint inventario_materiales_insumo_check
  check (insumo is null or (insumo = btrim(insumo) and length(insumo) between 1 and 80));
create index if not exists inventario_materiales_insumo_idx
  on public.inventario_materiales (empresa, obra_nombre, insumo) where insumo is not null;
comment on column public.inventario_materiales.insumo is
  'Insumo fijo de una especialidad de la obra (Calidad → Configurar). La unidad del movimiento es la del insumo.';
