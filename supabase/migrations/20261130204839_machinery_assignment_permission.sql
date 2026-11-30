-- Keep the historical assignment algorithm unchanged; authorize its own action.
do $$
declare definition text;
begin
 select pg_get_functiondef('private.asignar_equipos_historicos(text,bigint,integer[],date,date)'::regprocedure) into definition;
 if position('private.maquinaria_puede_editar_grupos(p_empresa)' in definition)=0 then
   raise exception 'Unexpected historical assignment implementation; review before applying';
 end if;
 execute replace(definition,'private.maquinaria_puede_editar_grupos(p_empresa)',
   'private.obraxis_permission(p_empresa,''maquinaria.asignaciones.editar'')');
end $$;

-- Preserve existing grants/denials when separating rentals from inventory.
-- Never overwrite a rental-specific decision or touch operational records.
do $$
declare target text;
begin
 foreach target in array array['roles','usuarios'] loop
 execute format($sql$
 update public.%I t set permisos=coalesce(t.permisos,'{}'::jsonb)||(
   select jsonb_object_agg('maquinaria.arriendos.'||a,t.permisos->('maquinaria.inventario.'||a))
   from unnest(array['ver','crear','editar','descargar']) a
   where t.permisos ? ('maquinaria.inventario.'||a) and not t.permisos ? ('maquinaria.arriendos.'||a)
 ) where exists(
   select 1 from unnest(array['ver','crear','editar','descargar']) a
   where t.permisos ? ('maquinaria.inventario.'||a) and not t.permisos ? ('maquinaria.arriendos.'||a)
 )$sql$,target);
 end loop;
end $$;
