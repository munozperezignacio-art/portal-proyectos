begin;
set local lock_timeout = '5s';
-- Administrative correction requested by the user. The exclusive lock prevents
-- concurrent writes while the business date-immutability trigger is paused.
lock table public.maquinaria_uso_diario in access exclusive mode;
do $$
declare
  expected record;
  original public.maquinaria_uso_diario%rowtype;
  corrected public.maquinaria_uso_diario%rowtype;
  matches integer;
begin
  if not exists (
    select 1 from pg_trigger where tgrelid='public.maquinaria_uso_diario'::regclass
    and tgname='maquinaria_validar_cargo_diario' and tgenabled='O'
  ) then raise exception 'Unexpected validation trigger state'; end if;
  alter table public.maquinaria_uso_diario disable trigger maquinaria_validar_cargo_diario;
  for expected in select * from (values
    (date '2026-11-27',date '2026-11-26',10790.4::numeric,10792.7::numeric,2.3::numeric),
    (date '2026-12-01',date '2026-11-30',10792.7::numeric,10797.7::numeric,5.0::numeric)
  ) as dates(old_date,new_date,initial_meter,final_meter,hours) loop
    select count(*) into matches from public.maquinaria_uso_diario
    where empresa='EMINSG' and equipo_patente='EXC-01' and obra_nombre='IP- MTV LIBERTAD'
      and fecha=expected.old_date and horometro_inicial=expected.initial_meter
      and horometro_final=expected.final_meter and horas_trabajadas=expected.hours;
    if matches<>1 then raise exception 'Expected exactly one matching report for %',expected.old_date; end if;
    select * into original from public.maquinaria_uso_diario
    where empresa='EMINSG' and equipo_patente='EXC-01' and obra_nombre='IP- MTV LIBERTAD'
      and fecha=expected.old_date and horometro_inicial=expected.initial_meter
      and horometro_final=expected.final_meter and horas_trabajadas=expected.hours;
    if original.tarifa_uf is not null then raise exception 'UF snapshot requires review'; end if;
    if exists(select 1 from public.maquinaria_fallas where uso_diario_id=original.id)
      then raise exception 'Linked failure requires review'; end if;
    if exists(select 1 from public.maquinaria_uso_diario where empresa=original.empresa
      and equipo_id=original.equipo_id and fecha=expected.new_date)
      then raise exception 'A report already exists on target date'; end if;
    if not exists(select 1 from jsonb_array_elements(public.equipo_obras_fecha(original.equipo_id::integer,expected.new_date)) w
      where w->>'nombre'=original.obra_nombre)
      then raise exception 'Assignment does not match corrected date'; end if;
    update public.maquinaria_uso_diario set fecha=expected.new_date where id=original.id returning * into corrected;
    if (to_jsonb(original)-'fecha') is distinct from (to_jsonb(corrected)-'fecha')
      then raise exception 'Unexpected change beyond report date'; end if;
  end loop;
  alter table public.maquinaria_uso_diario enable trigger maquinaria_validar_cargo_diario;
end $$;
commit;
