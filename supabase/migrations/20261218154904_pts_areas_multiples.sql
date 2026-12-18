-- Áreas de obra a las que aplica cada procedimiento (PTS): una, varias o todas.
-- Sin áreas elegidas (areas vacío y todas_areas = false) el PTS sigue la regla
-- anterior: lo ven las obras cuyas áreas cubre su departamento, o todas si no
-- tiene departamento. Por eso los PTS existentes no cambian de alcance.
alter table public.prevencion_procedimientos
  add column areas text[] not null default '{}' check (cardinality(areas) <= 50),
  add column todas_areas boolean not null default false;
