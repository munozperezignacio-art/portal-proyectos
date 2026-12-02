-- Dedicated opt-in permission; legacy maquinaria.uso.eliminar grants do not apply.
-- User overrides take precedence over role permissions. Only company admins
-- receive the permission by default; explicit false also revokes their access.
alter policy maquinaria_uso_delete_company_admin
on public.maquinaria_uso_diario
using (
  empresa in (
    select u.empresa
    from public.usuarios u
    left join public.roles r on r.empresa = u.empresa and r.nombre = u.rol
    where u.auth_user_id = (select auth.uid())
      and not coalesce(r.archivado, false)
      and coalesce(
        (coalesce(r.permisos, '{}'::jsonb) || coalesce(u.permisos, '{}'::jsonb)) -> 'maquinaria.reportes.eliminar',
        to_jsonb(coalesce(
          lower(btrim(u.rol)) in ('administrador de empresa', 'administrador empresa')
          or lower(btrim(u.rol_base)) in ('administrador de empresa', 'administrador empresa'),
          false
        ))
      ) = 'true'::jsonb
  )
);
