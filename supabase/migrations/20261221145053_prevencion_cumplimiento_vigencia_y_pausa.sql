-- Cumplimiento de Prevención: fechas de vigencia y pausa por asignación.
-- Columnas opcionales: las asignaciones existentes siguen vigentes y sin pausa.
alter table public.prevencion_cumplimiento_asignaciones
  add column if not exists vigente_desde date,
  add column if not exists vigente_hasta date,
  add column if not exists pausa_desde date,
  add column if not exists pausa_hasta date,
  add column if not exists pausa_motivo text;

alter table public.prevencion_cumplimiento_asignaciones
  drop constraint if exists prevencion_cumplimiento_vigencia_check,
  add constraint prevencion_cumplimiento_vigencia_check check (vigente_desde is null or vigente_hasta is null or vigente_hasta >= vigente_desde),
  drop constraint if exists prevencion_cumplimiento_pausa_check,
  add constraint prevencion_cumplimiento_pausa_check check (
    (pausa_desde is not null or (pausa_hasta is null and pausa_motivo is null))
    and (pausa_hasta is null or pausa_hasta >= pausa_desde)
    and (pausa_motivo is null or char_length(pausa_motivo) <= 200)
  );

comment on column public.prevencion_cumplimiento_asignaciones.vigente_desde is 'Primer día en que se exige el formulario. Vacío: desde siempre.';
comment on column public.prevencion_cumplimiento_asignaciones.vigente_hasta is 'Último día en que se exige el formulario. Vacío: sin término.';
comment on column public.prevencion_cumplimiento_asignaciones.pausa_desde is 'Inicio de una pausa (vacaciones, licencia): no se exige ni se avisa.';
comment on column public.prevencion_cumplimiento_asignaciones.pausa_hasta is 'Último día de la pausa. Vacío: pausa abierta hasta reanudar.';
