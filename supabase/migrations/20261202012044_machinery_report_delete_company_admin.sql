-- Restrictive policy also constrains the existing permissive ALL policy.
-- Use the stored company role, never a client permission or JWT user_metadata.
create policy maquinaria_uso_delete_company_admin
on public.maquinaria_uso_diario
as restrictive for delete to authenticated
using (
  empresa in (
    select u.empresa
    from public.usuarios u
    where u.auth_user_id = (select auth.uid())
      and (
        lower(btrim(u.rol)) in ('administrador de empresa', 'administrador empresa')
        or lower(btrim(u.rol_base)) in ('administrador de empresa', 'administrador empresa')
      )
  )
);
