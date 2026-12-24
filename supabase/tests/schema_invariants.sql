-- Auditoría estructural no destructiva para ejecutar contra una base Obraxis.
-- Falla si una tabla pública queda sin RLS, aparece una política abierta o una
-- clave foránea carece de un índice que comience por las mismas columnas.

do $$
declare
  failures text;
begin
  select string_agg(format('%I.%I', n.nspname, c.relname), ', ')
    into failures
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relkind in ('r', 'p')
    and not c.relrowsecurity;

  if failures is not null then
    raise exception 'Tablas públicas sin RLS: %', failures;
  end if;

  select string_agg(format('%I.%I [%I]', schemaname, tablename, policyname), ', ')
    into failures
  from pg_policies
  where schemaname = 'public'
    -- Datos económicos de referencia (UF, dólar): lectura abierta para usuarios
    -- autenticados de forma intencional. No contienen datos de empresas.
    and not (
      cmd = 'SELECT'
      and tablename in ('indicadores_economicos_cache', 'maquinaria_uf_valores')
    )
    and (
      coalesce(qual, '') ~* '^\s*(true|\(true\))\s*$'
      or coalesce(with_check, '') ~* '^\s*(true|\(true\))\s*$'
    );

  if failures is not null then
    raise exception 'Políticas RLS abiertas: %', failures;
  end if;

  select string_agg(format('%I.%I [%I]', n.nspname, c.relname, con.conname), ', ')
    into failures
  from pg_constraint con
  join pg_class c on c.oid = con.conrelid
  join pg_namespace n on n.oid = c.relnamespace
  where con.contype = 'f'
    and n.nspname = 'public'
    and not exists (
      select 1
      from pg_index i
      where i.indrelid = con.conrelid
        and i.indisvalid
        and (i.indkey::smallint[])[0:cardinality(con.conkey) - 1] @> con.conkey
    );

  if failures is not null then
    raise exception 'Claves foráneas sin índice: %', failures;
  end if;

  select string_agg(format('%I.%I', n.nspname, c.relname), ', ')
    into failures
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relkind in ('r', 'p')
    and c.relrowsecurity
    and not exists (select 1 from pg_policy p where p.polrelid = c.oid)
    and c.relname not in (
      'auth_login_intentos',
      'correo_sistema_intentos',
      'enex_automation_runs',
      'enex_email_alerts',
      'formulario_publico_intentos',
      'obra_formularios_qr',
      'subcontrato_portal_intentos',
      'trello_registros_config',
      'trello_registros_envios',
      'trello_registros_listas'
    );

  if failures is not null then
    raise exception 'Tablas RLS sin política fuera de la lista privada: %', failures;
  end if;

  -- Las tablas sin políticas sólo deben ser accesibles por service_role.
  select string_agg(distinct format('%I.%I (%s)', g.table_schema, g.table_name, g.grantee), ', ')
    into failures
  from information_schema.role_table_grants g
  join pg_class c on c.relname = g.table_name
  join pg_namespace n on n.oid = c.relnamespace and n.nspname = g.table_schema
  where g.table_schema = 'public'
    and g.grantee in ('anon', 'authenticated')
    and c.relrowsecurity
    and not exists (select 1 from pg_policy p where p.polrelid = c.oid);

  if failures is not null then
    raise exception 'Tablas sin política con permisos de cliente: %', failures;
  end if;
end $$;
