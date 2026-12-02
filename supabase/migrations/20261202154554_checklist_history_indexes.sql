-- Read projection only. Answers, snapshots, signatures and IDs remain unchanged.
alter table public.prevencion_respuestas add column if not exists checklist_equipo_id text
generated always as ((respuestas -> '_qr_identidad') ->> 'equipo_id') stored;
create index if not exists prevencion_respuestas_equipo_history_idx
on public.prevencion_respuestas(checklist_equipo_id,id desc) where checklist_equipo_id is not null;
create index if not exists prevencion_respuestas_work_history_idx
on public.prevencion_respuestas(proyecto_nombre,id desc);
