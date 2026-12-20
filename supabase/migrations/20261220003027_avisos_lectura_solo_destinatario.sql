-- La tabla de avisos permitía que cualquier persona de la empresa leyera, modificara o borrara avisos
-- ajenos consultando la API directamente. Desde ahora cada persona lee solo los avisos dirigidos a ella;
-- quien administra la empresa conserva la vista completa (historial del maestro de notificaciones).
-- Las políticas restrictivas de Solicitudes siguen vigentes sin cambios.
drop policy if exists notificaciones_entregas_empresa on public.notificaciones_entregas;

create policy notificaciones_entregas_lectura on public.notificaciones_entregas
for select to authenticated using (
 private.obraxis_actor_can_manage_company(empresa)
 or exists(select 1 from public.usuarios u
  where u.auth_user_id=(select auth.uid()) and u.empresa=notificaciones_entregas.empresa
  and (notificaciones_entregas.destinatario=u.id::text or notificaciones_entregas.destinatario=u.usuario
   or lower(notificaciones_entregas.destinatario)=lower(u.correo)))
);

-- Algunos módulos (subcontratos) registran avisos desde el navegador, siempre dentro de la propia empresa.
create policy notificaciones_entregas_alta on public.notificaciones_entregas
for insert to authenticated with check (private.obraxis_actor_can_access_company(empresa));

create policy notificaciones_entregas_gestion_update on public.notificaciones_entregas
for update to authenticated using (private.obraxis_actor_can_manage_company(empresa))
with check (private.obraxis_actor_can_manage_company(empresa));

create policy notificaciones_entregas_gestion_delete on public.notificaciones_entregas
for delete to authenticated using (private.obraxis_actor_can_manage_company(empresa));
