-- Bandeja de pendientes por causa: deja sin cargo un conjunto de días en una sola
-- transacción. Reutiliza la regla existente por día (permisos, motivo, solo
-- pendientes hasta hoy); si un día falla, no se modifica ninguno.
create or replace function public.resolver_dias_sin_cargo(p_empresa text,p_ids bigint[],p_motivo text)
returns integer language plpgsql security invoker set search_path='' as $$
declare dia bigint; total integer:=0;
begin
 if not private.rrhh_imputaciones_permiso(p_empresa,'aprobar') or not private.rrhh_imputaciones_permiso(p_empresa,'ver') then raise exception 'Sin permiso'; end if;
 if p_ids is null or cardinality(p_ids) not between 1 and 2000 then raise exception 'Seleccione entre 1 y 2.000 días por lote'; end if;
 for dia in select distinct x from unnest(p_ids) x order by x loop
   perform private.resolver_dia_sin_cargo(p_empresa,dia,p_motivo);
   total:=total+1;
 end loop;
 return total;
end; $$;
revoke all on function public.resolver_dias_sin_cargo(text,bigint[],text) from public,anon;
grant execute on function public.resolver_dias_sin_cargo(text,bigint[],text) to authenticated;
