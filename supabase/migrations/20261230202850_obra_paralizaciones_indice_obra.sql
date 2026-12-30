-- La clave foránea obra_paralizaciones.obra_id necesita un índice que comience
-- por esa columna (tests/schema_invariants.sql). El índice por empresa, obra y
-- fecha no la cubre.
create index if not exists obra_paralizaciones_obra_id_idx on public.obra_paralizaciones (obra_id);
