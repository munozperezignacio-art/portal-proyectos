-- Only new mobile receipts are indexed; existing answers are not rewritten.
-- The service validates JWT/company/work and sets this metadata itself.
create unique index if not exists prevencion_respuestas_mobile_request_uidx
on public.prevencion_respuestas ((respuestas->'_mobile'->>'request_id'))
where respuestas->'_mobile'->>'request_id' is not null;
