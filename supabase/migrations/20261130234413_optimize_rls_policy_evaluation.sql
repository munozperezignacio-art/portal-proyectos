-- Reduce repeated identity checks and overlapping SELECT policies.
-- Existing row predicates, write checks, roles and RLS flags are preserved.
-- Abort on policy drift; this migration never changes business data.
begin;
set local lock_timeout = '3s';
set local statement_timeout = '30s';

do $guard$
declare actual jsonb;
begin
  select jsonb_agg(to_jsonb(p) order by tablename, policyname) into actual
  from pg_policies p
  where schemaname='public' and tablename in ('acreditaciones_resumen_obra', 'enex_assignment_audit', 'enex_assignments', 'enex_import_receipts', 'enex_invoice_rules', 'enex_invoice_rules_audit', 'enex_movements', 'enex_owners', 'equipo_documentos_qr', 'mandante_acreditaciones', 'mandante_informes_config', 'mandante_obligaciones', 'role_notifications', 'subcontrato_asistencia', 'subcontrato_avances', 'subcontrato_estados_pago');
  if actual is distinct from $expected$[{"schemaname": "public", "tablename": "acreditaciones_resumen_obra", "policyname": "acreditaciones_resumen_obra_manage", "permissive": "PERMISSIVE", "roles": ["authenticated"], "cmd": "ALL", "qual": "(EXISTS ( SELECT 1\n   FROM usuarios u\n  WHERE ((u.auth_user_id = ( SELECT auth.uid() AS uid)) AND (u.empresa = u.empresa))))", "with_check": "(EXISTS ( SELECT 1\n   FROM usuarios u\n  WHERE ((u.auth_user_id = ( SELECT auth.uid() AS uid)) AND (u.empresa = u.empresa))))"}, {"schemaname": "public", "tablename": "acreditaciones_resumen_obra", "policyname": "acreditaciones_resumen_obra_select", "permissive": "PERMISSIVE", "roles": ["authenticated"], "cmd": "SELECT", "qual": "(EXISTS ( SELECT 1\n   FROM usuarios u\n  WHERE ((u.auth_user_id = ( SELECT auth.uid() AS uid)) AND (u.empresa = u.empresa))))", "with_check": null}, {"schemaname": "public", "tablename": "enex_assignment_audit", "policyname": "enex_audit_insert", "permissive": "PERMISSIVE", "roles": ["authenticated"], "cmd": "INSERT", "qual": null, "with_check": "(private.enex_allowed(empresa, 'editar'::text) AND (actor = auth.uid()) AND (pg_trigger_depth() > 0))"}, {"schemaname": "public", "tablename": "enex_assignment_audit", "policyname": "enex_audit_read", "permissive": "PERMISSIVE", "roles": ["authenticated"], "cmd": "SELECT", "qual": "private.enex_allowed(empresa, 'ver'::text)", "with_check": null}, {"schemaname": "public", "tablename": "enex_assignments", "policyname": "enex_assignment_insert", "permissive": "PERMISSIVE", "roles": ["authenticated"], "cmd": "INSERT", "qual": null, "with_check": "(private.enex_allowed(empresa, 'editar'::text) AND (actor = auth.uid()))"}, {"schemaname": "public", "tablename": "enex_assignments", "policyname": "enex_assignment_read", "permissive": "PERMISSIVE", "roles": ["authenticated"], "cmd": "SELECT", "qual": "private.enex_allowed(empresa, 'ver'::text)", "with_check": null}, {"schemaname": "public", "tablename": "enex_assignments", "policyname": "enex_assignment_update", "permissive": "PERMISSIVE", "roles": ["authenticated"], "cmd": "UPDATE", "qual": "private.enex_allowed(empresa, 'editar'::text)", "with_check": "(private.enex_allowed(empresa, 'editar'::text) AND (actor = auth.uid()))"}, {"schemaname": "public", "tablename": "enex_import_receipts", "policyname": "enex_receipt_insert", "permissive": "PERMISSIVE", "roles": ["authenticated"], "cmd": "INSERT", "qual": null, "with_check": "(private.enex_allowed(empresa, 'importar'::text) AND (actor = auth.uid()))"}, {"schemaname": "public", "tablename": "enex_import_receipts", "policyname": "enex_receipt_read", "permissive": "PERMISSIVE", "roles": ["authenticated"], "cmd": "SELECT", "qual": "private.enex_allowed(empresa, 'ver'::text)", "with_check": null}, {"schemaname": "public", "tablename": "enex_invoice_rules", "policyname": "enex_invoice_rules_insert", "permissive": "PERMISSIVE", "roles": ["authenticated"], "cmd": "INSERT", "qual": null, "with_check": "(private.enex_allowed(empresa, 'editar'::text) AND private.enex_allowed(empresa, 'ver'::text) AND (actor = auth.uid()))"}, {"schemaname": "public", "tablename": "enex_invoice_rules", "policyname": "enex_invoice_rules_read", "permissive": "PERMISSIVE", "roles": ["authenticated"], "cmd": "SELECT", "qual": "private.enex_allowed(empresa, 'ver'::text)", "with_check": null}, {"schemaname": "public", "tablename": "enex_invoice_rules", "policyname": "enex_invoice_rules_update", "permissive": "PERMISSIVE", "roles": ["authenticated"], "cmd": "UPDATE", "qual": "(private.enex_allowed(empresa, 'editar'::text) AND private.enex_allowed(empresa, 'ver'::text))", "with_check": "(private.enex_allowed(empresa, 'editar'::text) AND private.enex_allowed(empresa, 'ver'::text) AND (actor = auth.uid()))"}, {"schemaname": "public", "tablename": "enex_invoice_rules_audit", "policyname": "enex_invoice_rules_audit_insert", "permissive": "PERMISSIVE", "roles": ["authenticated"], "cmd": "INSERT", "qual": null, "with_check": "(private.enex_allowed(empresa, 'editar'::text) AND (actor = auth.uid()) AND (pg_trigger_depth() > 0))"}, {"schemaname": "public", "tablename": "enex_invoice_rules_audit", "policyname": "enex_invoice_rules_audit_read", "permissive": "PERMISSIVE", "roles": ["authenticated"], "cmd": "SELECT", "qual": "private.enex_allowed(empresa, 'ver'::text)", "with_check": null}, {"schemaname": "public", "tablename": "enex_movements", "policyname": "enex_insert", "permissive": "PERMISSIVE", "roles": ["authenticated"], "cmd": "INSERT", "qual": null, "with_check": "(private.enex_allowed(empresa, 'importar'::text) AND (actor = auth.uid()))"}, {"schemaname": "public", "tablename": "enex_movements", "policyname": "enex_read", "permissive": "PERMISSIVE", "roles": ["authenticated"], "cmd": "SELECT", "qual": "private.enex_allowed(empresa, 'ver'::text)", "with_check": null}, {"schemaname": "public", "tablename": "enex_owners", "policyname": "enex_read_own_vehicles", "permissive": "PERMISSIVE", "roles": ["authenticated"], "cmd": "SELECT", "qual": "((owner_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1\n   FROM usuarios u\n  WHERE ((u.auth_user_id = ( SELECT auth.uid() AS uid)) AND (u.empresa = enex_owners.empresa)))))", "with_check": null}, {"schemaname": "public", "tablename": "enex_owners", "policyname": "owners_manage", "permissive": "PERMISSIVE", "roles": ["authenticated"], "cmd": "ALL", "qual": "private.enex_allowed(empresa, 'editar'::text)", "with_check": "(private.enex_allowed(empresa, 'editar'::text) AND (EXISTS ( SELECT 1\n   FROM usuarios u\n  WHERE ((u.empresa = enex_owners.empresa) AND (u.auth_user_id = enex_owners.owner_id)))) AND (EXISTS ( SELECT 1\n   FROM enex_movements m\n  WHERE ((m.empresa = enex_owners.empresa) AND (m.portal = enex_owners.portal) AND (m.vehicle = enex_owners.vehicle)))))"}, {"schemaname": "public", "tablename": "equipo_documentos_qr", "policyname": "equipo_docs_insert", "permissive": "PERMISSIVE", "roles": ["authenticated"], "cmd": "INSERT", "qual": null, "with_check": "((NOT publico_qr) AND (created_by = auth.uid()) AND (EXISTS ( SELECT 1\n   FROM inventario_maquinaria e\n  WHERE ((e.id = equipo_documentos_qr.equipo_id) AND private.obraxis_permission(e.empresa, 'maquinaria.inventario.configurar'::text)))))"}, {"schemaname": "public", "tablename": "equipo_documentos_qr", "policyname": "equipo_docs_read", "permissive": "PERMISSIVE", "roles": ["authenticated"], "cmd": "SELECT", "qual": "(EXISTS ( SELECT 1\n   FROM inventario_maquinaria e\n  WHERE ((e.id = equipo_documentos_qr.equipo_id) AND private.obraxis_permission(e.empresa, 'maquinaria.inventario.ver'::text))))", "with_check": null}, {"schemaname": "public", "tablename": "equipo_documentos_qr", "policyname": "equipo_docs_update", "permissive": "PERMISSIVE", "roles": ["authenticated"], "cmd": "UPDATE", "qual": "(EXISTS ( SELECT 1\n   FROM inventario_maquinaria e\n  WHERE ((e.id = equipo_documentos_qr.equipo_id) AND private.obraxis_permission(e.empresa, 'maquinaria.inventario.configurar'::text))))", "with_check": "(EXISTS ( SELECT 1\n   FROM inventario_maquinaria e\n  WHERE ((e.id = equipo_documentos_qr.equipo_id) AND private.obraxis_permission(e.empresa, 'maquinaria.inventario.configurar'::text))))"}, {"schemaname": "public", "tablename": "mandante_acreditaciones", "policyname": "mandante_acreditaciones_empresas", "permissive": "PERMISSIVE", "roles": ["authenticated"], "cmd": "SELECT", "qual": "(EXISTS ( SELECT 1\n   FROM mandante_contratos c\n  WHERE ((c.id = mandante_acreditaciones.contrato_id) AND (( SELECT private.usuario_puede_empresa(c.empresa_mandante) AS usuario_puede_empresa) OR ((c.empresa_obraxis_vinculada IS NOT NULL) AND ( SELECT private.usuario_puede_empresa(c.empresa_obraxis_vinculada) AS usuario_puede_empresa))))))", "with_check": null}, {"schemaname": "public", "tablename": "mandante_acreditaciones", "policyname": "mandante_acreditaciones_mandante", "permissive": "PERMISSIVE", "roles": ["authenticated"], "cmd": "ALL", "qual": "( SELECT private.usuario_puede_empresa(mandante_acreditaciones.empresa_mandante) AS usuario_puede_empresa)", "with_check": "( SELECT private.usuario_puede_empresa(mandante_acreditaciones.empresa_mandante) AS usuario_puede_empresa)"}, {"schemaname": "public", "tablename": "mandante_informes_config", "policyname": "mandante_informes_config_manage", "permissive": "PERMISSIVE", "roles": ["authenticated"], "cmd": "ALL", "qual": "(EXISTS ( SELECT 1\n   FROM usuarios u\n  WHERE ((u.auth_user_id = ( SELECT auth.uid() AS uid)) AND (u.empresa = mandante_informes_config.empresa_mandante))))", "with_check": "(EXISTS ( SELECT 1\n   FROM usuarios u\n  WHERE ((u.auth_user_id = ( SELECT auth.uid() AS uid)) AND (u.empresa = mandante_informes_config.empresa_mandante))))"}, {"schemaname": "public", "tablename": "mandante_informes_config", "policyname": "mandante_informes_config_select", "permissive": "PERMISSIVE", "roles": ["authenticated"], "cmd": "SELECT", "qual": "(EXISTS ( SELECT 1\n   FROM (mandante_contratos c\n     JOIN usuarios u ON ((u.auth_user_id = ( SELECT auth.uid() AS uid))))\n  WHERE ((c.id = mandante_informes_config.contrato_id) AND ((u.empresa = c.empresa_mandante) OR (u.empresa = c.empresa_obraxis_vinculada)))))", "with_check": null}, {"schemaname": "public", "tablename": "mandante_obligaciones", "policyname": "mandante_obligaciones_empresas", "permissive": "PERMISSIVE", "roles": ["authenticated"], "cmd": "SELECT", "qual": "(EXISTS ( SELECT 1\n   FROM mandante_contratos c\n  WHERE ((c.id = mandante_obligaciones.contrato_id) AND (( SELECT private.usuario_puede_empresa(c.empresa_mandante) AS usuario_puede_empresa) OR ((c.empresa_obraxis_vinculada IS NOT NULL) AND ( SELECT private.usuario_puede_empresa(c.empresa_obraxis_vinculada) AS usuario_puede_empresa))))))", "with_check": null}, {"schemaname": "public", "tablename": "mandante_obligaciones", "policyname": "mandante_obligaciones_mandante", "permissive": "PERMISSIVE", "roles": ["authenticated"], "cmd": "ALL", "qual": "( SELECT private.usuario_puede_empresa(mandante_obligaciones.empresa_mandante) AS usuario_puede_empresa)", "with_check": "( SELECT private.usuario_puede_empresa(mandante_obligaciones.empresa_mandante) AS usuario_puede_empresa)"}, {"schemaname": "public", "tablename": "role_notifications", "policyname": "role_notifications_read", "permissive": "PERMISSIVE", "roles": ["authenticated"], "cmd": "SELECT", "qual": "private.obraxis_actor_can_access_company(empresa)", "with_check": null}, {"schemaname": "public", "tablename": "role_notifications", "policyname": "role_notifications_write", "permissive": "PERMISSIVE", "roles": ["authenticated"], "cmd": "ALL", "qual": "private.obraxis_actor_can_manage_company(empresa)", "with_check": "private.obraxis_actor_can_manage_company(empresa)"}, {"schemaname": "public", "tablename": "subcontrato_asistencia", "policyname": "colaboradora envia asistencia", "permissive": "PERMISSIVE", "roles": ["authenticated"], "cmd": "INSERT", "qual": null, "with_check": "((contrato_colaborativo_id IS NOT NULL) AND (EXISTS ( SELECT 1\n   FROM contratos_colaborativos c\n  WHERE ((c.id = subcontrato_asistencia.contrato_colaborativo_id) AND (c.estado = 'Activo'::text) AND private.obraxis_actor_can_access_company(c.empresa_colaboradora)))))"}, {"schemaname": "public", "tablename": "subcontrato_asistencia", "policyname": "empresa_interna_select", "permissive": "PERMISSIVE", "roles": ["authenticated"], "cmd": "SELECT", "qual": "(EXISTS ( SELECT 1\n   FROM usuarios u\n  WHERE ((u.auth_user_id = ( SELECT auth.uid() AS uid)) AND ((u.empresa = subcontrato_asistencia.empresa) OR (lower(u.empresa) = 'obraxis'::text)))))", "with_check": null}, {"schemaname": "public", "tablename": "subcontrato_asistencia", "policyname": "miembros contrato ven asistencia", "permissive": "PERMISSIVE", "roles": ["authenticated"], "cmd": "SELECT", "qual": "((contrato_colaborativo_id IS NOT NULL) AND (EXISTS ( SELECT 1\n   FROM contratos_colaborativos c\n  WHERE ((c.id = subcontrato_asistencia.contrato_colaborativo_id) AND (private.obraxis_actor_can_access_company(c.empresa_contratista) OR private.obraxis_actor_can_access_company(c.empresa_colaboradora))))))", "with_check": null}, {"schemaname": "public", "tablename": "subcontrato_avances", "policyname": "colaboradora envia avances", "permissive": "PERMISSIVE", "roles": ["authenticated"], "cmd": "INSERT", "qual": null, "with_check": "((contrato_colaborativo_id IS NOT NULL) AND (EXISTS ( SELECT 1\n   FROM contratos_colaborativos c\n  WHERE ((c.id = subcontrato_avances.contrato_colaborativo_id) AND (c.estado = 'Activo'::text) AND private.obraxis_actor_can_access_company(c.empresa_colaboradora)))))"}, {"schemaname": "public", "tablename": "subcontrato_avances", "policyname": "contratista revisa avances", "permissive": "PERMISSIVE", "roles": ["authenticated"], "cmd": "UPDATE", "qual": "(EXISTS ( SELECT 1\n   FROM contratos_colaborativos c\n  WHERE ((c.id = subcontrato_avances.contrato_colaborativo_id) AND private.obraxis_actor_can_access_company(c.empresa_contratista))))", "with_check": "(EXISTS ( SELECT 1\n   FROM contratos_colaborativos c\n  WHERE ((c.id = subcontrato_avances.contrato_colaborativo_id) AND private.obraxis_actor_can_access_company(c.empresa_contratista))))"}, {"schemaname": "public", "tablename": "subcontrato_avances", "policyname": "empresa_interna_select", "permissive": "PERMISSIVE", "roles": ["authenticated"], "cmd": "SELECT", "qual": "(EXISTS ( SELECT 1\n   FROM usuarios u\n  WHERE ((u.auth_user_id = ( SELECT auth.uid() AS uid)) AND ((u.empresa = subcontrato_avances.empresa) OR (lower(u.empresa) = 'obraxis'::text)))))", "with_check": null}, {"schemaname": "public", "tablename": "subcontrato_avances", "policyname": "miembros contrato ven avances", "permissive": "PERMISSIVE", "roles": ["authenticated"], "cmd": "SELECT", "qual": "((contrato_colaborativo_id IS NOT NULL) AND (EXISTS ( SELECT 1\n   FROM contratos_colaborativos c\n  WHERE ((c.id = subcontrato_avances.contrato_colaborativo_id) AND (private.obraxis_actor_can_access_company(c.empresa_contratista) OR private.obraxis_actor_can_access_company(c.empresa_colaboradora))))))", "with_check": null}, {"schemaname": "public", "tablename": "subcontrato_estados_pago", "policyname": "colaboradora envia estados pago", "permissive": "PERMISSIVE", "roles": ["authenticated"], "cmd": "INSERT", "qual": null, "with_check": "((contrato_colaborativo_id IS NOT NULL) AND (EXISTS ( SELECT 1\n   FROM contratos_colaborativos c\n  WHERE ((c.id = subcontrato_estados_pago.contrato_colaborativo_id) AND (c.estado = 'Activo'::text) AND private.obraxis_actor_can_access_company(c.empresa_colaboradora)))))"}, {"schemaname": "public", "tablename": "subcontrato_estados_pago", "policyname": "contratista revisa estados pago", "permissive": "PERMISSIVE", "roles": ["authenticated"], "cmd": "UPDATE", "qual": "(EXISTS ( SELECT 1\n   FROM contratos_colaborativos c\n  WHERE ((c.id = subcontrato_estados_pago.contrato_colaborativo_id) AND private.obraxis_actor_can_access_company(c.empresa_contratista))))", "with_check": "(EXISTS ( SELECT 1\n   FROM contratos_colaborativos c\n  WHERE ((c.id = subcontrato_estados_pago.contrato_colaborativo_id) AND private.obraxis_actor_can_access_company(c.empresa_contratista))))"}, {"schemaname": "public", "tablename": "subcontrato_estados_pago", "policyname": "empresa_interna_select", "permissive": "PERMISSIVE", "roles": ["authenticated"], "cmd": "SELECT", "qual": "(EXISTS ( SELECT 1\n   FROM usuarios u\n  WHERE ((u.auth_user_id = ( SELECT auth.uid() AS uid)) AND ((u.empresa = subcontrato_estados_pago.empresa) OR (lower(u.empresa) = 'obraxis'::text)))))", "with_check": null}, {"schemaname": "public", "tablename": "subcontrato_estados_pago", "policyname": "miembros contrato ven estados pago", "permissive": "PERMISSIVE", "roles": ["authenticated"], "cmd": "SELECT", "qual": "((contrato_colaborativo_id IS NOT NULL) AND (EXISTS ( SELECT 1\n   FROM contratos_colaborativos c\n  WHERE ((c.id = subcontrato_estados_pago.contrato_colaborativo_id) AND (private.obraxis_actor_can_access_company(c.empresa_contratista) OR private.obraxis_actor_can_access_company(c.empresa_colaboradora))))))", "with_check": null}]$expected$::jsonb then
    raise exception 'Policy definitions changed since review; do not apply this migration';
  end if;
end $guard$;

alter policy "enex_audit_insert" on public."enex_assignment_audit" with check ((private.enex_allowed(empresa, 'editar'::text) AND (actor = (select auth.uid())) AND (pg_trigger_depth() > 0)));

alter policy "enex_assignment_insert" on public."enex_assignments" with check ((private.enex_allowed(empresa, 'editar'::text) AND (actor = (select auth.uid()))));

alter policy "enex_assignment_update" on public."enex_assignments" with check ((private.enex_allowed(empresa, 'editar'::text) AND (actor = (select auth.uid()))));

alter policy "enex_receipt_insert" on public."enex_import_receipts" with check ((private.enex_allowed(empresa, 'importar'::text) AND (actor = (select auth.uid()))));

alter policy "enex_invoice_rules_insert" on public."enex_invoice_rules" with check ((private.enex_allowed(empresa, 'editar'::text) AND private.enex_allowed(empresa, 'ver'::text) AND (actor = (select auth.uid()))));

alter policy "enex_invoice_rules_update" on public."enex_invoice_rules" with check ((private.enex_allowed(empresa, 'editar'::text) AND private.enex_allowed(empresa, 'ver'::text) AND (actor = (select auth.uid()))));

alter policy "enex_invoice_rules_audit_insert" on public."enex_invoice_rules_audit" with check ((private.enex_allowed(empresa, 'editar'::text) AND (actor = (select auth.uid())) AND (pg_trigger_depth() > 0)));

alter policy "enex_insert" on public."enex_movements" with check ((private.enex_allowed(empresa, 'importar'::text) AND (actor = (select auth.uid()))));

alter policy "equipo_docs_insert" on public."equipo_documentos_qr" with check (((NOT publico_qr) AND (created_by = (select auth.uid())) AND (EXISTS ( SELECT 1
   FROM inventario_maquinaria e
  WHERE ((e.id = equipo_documentos_qr.equipo_id) AND private.obraxis_permission(e.empresa, 'maquinaria.inventario.configurar'::text))))));


-- acreditaciones_resumen_obra: preserve the union of existing read access.

drop policy "acreditaciones_resumen_obra_select" on public."acreditaciones_resumen_obra";


-- enex_owners: preserve the union of existing read access.

create policy "owners_manage_insert" on public."enex_owners" for insert to authenticated with check ((private.enex_allowed(empresa, 'editar'::text) AND (EXISTS ( SELECT 1
   FROM usuarios u
  WHERE ((u.empresa = enex_owners.empresa) AND (u.auth_user_id = enex_owners.owner_id)))) AND (EXISTS ( SELECT 1
   FROM enex_movements m
  WHERE ((m.empresa = enex_owners.empresa) AND (m.portal = enex_owners.portal) AND (m.vehicle = enex_owners.vehicle))))));

create policy "owners_manage_update" on public."enex_owners" for update to authenticated using (private.enex_allowed(empresa, 'editar'::text)) with check ((private.enex_allowed(empresa, 'editar'::text) AND (EXISTS ( SELECT 1
   FROM usuarios u
  WHERE ((u.empresa = enex_owners.empresa) AND (u.auth_user_id = enex_owners.owner_id)))) AND (EXISTS ( SELECT 1
   FROM enex_movements m
  WHERE ((m.empresa = enex_owners.empresa) AND (m.portal = enex_owners.portal) AND (m.vehicle = enex_owners.vehicle))))));

create policy "owners_manage_delete" on public."enex_owners" for delete to authenticated using (private.enex_allowed(empresa, 'editar'::text));

alter policy "enex_read_own_vehicles" on public."enex_owners" using ((((owner_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM usuarios u
  WHERE ((u.auth_user_id = ( SELECT auth.uid() AS uid)) AND (u.empresa = enex_owners.empresa)))))) OR (private.enex_allowed(empresa, 'editar'::text)));

drop policy "owners_manage" on public."enex_owners";


-- mandante_acreditaciones: preserve the union of existing read access.

create policy "mandante_acreditaciones_mandante_insert" on public."mandante_acreditaciones" for insert to authenticated with check (( SELECT private.usuario_puede_empresa(mandante_acreditaciones.empresa_mandante) AS usuario_puede_empresa));

create policy "mandante_acreditaciones_mandante_update" on public."mandante_acreditaciones" for update to authenticated using (( SELECT private.usuario_puede_empresa(mandante_acreditaciones.empresa_mandante) AS usuario_puede_empresa)) with check (( SELECT private.usuario_puede_empresa(mandante_acreditaciones.empresa_mandante) AS usuario_puede_empresa));

create policy "mandante_acreditaciones_mandante_delete" on public."mandante_acreditaciones" for delete to authenticated using (( SELECT private.usuario_puede_empresa(mandante_acreditaciones.empresa_mandante) AS usuario_puede_empresa));

alter policy "mandante_acreditaciones_empresas" on public."mandante_acreditaciones" using (((EXISTS ( SELECT 1
   FROM mandante_contratos c
  WHERE ((c.id = mandante_acreditaciones.contrato_id) AND (( SELECT private.usuario_puede_empresa(c.empresa_mandante) AS usuario_puede_empresa) OR ((c.empresa_obraxis_vinculada IS NOT NULL) AND ( SELECT private.usuario_puede_empresa(c.empresa_obraxis_vinculada) AS usuario_puede_empresa))))))) OR (( SELECT private.usuario_puede_empresa(mandante_acreditaciones.empresa_mandante) AS usuario_puede_empresa)));

drop policy "mandante_acreditaciones_mandante" on public."mandante_acreditaciones";


-- mandante_informes_config: preserve the union of existing read access.

create policy "mandante_informes_config_manage_insert" on public."mandante_informes_config" for insert to authenticated with check ((EXISTS ( SELECT 1
   FROM usuarios u
  WHERE ((u.auth_user_id = ( SELECT auth.uid() AS uid)) AND (u.empresa = mandante_informes_config.empresa_mandante)))));

create policy "mandante_informes_config_manage_update" on public."mandante_informes_config" for update to authenticated using ((EXISTS ( SELECT 1
   FROM usuarios u
  WHERE ((u.auth_user_id = ( SELECT auth.uid() AS uid)) AND (u.empresa = mandante_informes_config.empresa_mandante))))) with check ((EXISTS ( SELECT 1
   FROM usuarios u
  WHERE ((u.auth_user_id = ( SELECT auth.uid() AS uid)) AND (u.empresa = mandante_informes_config.empresa_mandante)))));

create policy "mandante_informes_config_manage_delete" on public."mandante_informes_config" for delete to authenticated using ((EXISTS ( SELECT 1
   FROM usuarios u
  WHERE ((u.auth_user_id = ( SELECT auth.uid() AS uid)) AND (u.empresa = mandante_informes_config.empresa_mandante)))));

alter policy "mandante_informes_config_select" on public."mandante_informes_config" using (((EXISTS ( SELECT 1
   FROM usuarios u
  WHERE ((u.auth_user_id = ( SELECT auth.uid() AS uid)) AND (u.empresa = mandante_informes_config.empresa_mandante))))) OR ((EXISTS ( SELECT 1
   FROM (mandante_contratos c
     JOIN usuarios u ON ((u.auth_user_id = ( SELECT auth.uid() AS uid))))
  WHERE ((c.id = mandante_informes_config.contrato_id) AND ((u.empresa = c.empresa_mandante) OR (u.empresa = c.empresa_obraxis_vinculada)))))));

drop policy "mandante_informes_config_manage" on public."mandante_informes_config";


-- mandante_obligaciones: preserve the union of existing read access.

create policy "mandante_obligaciones_mandante_insert" on public."mandante_obligaciones" for insert to authenticated with check (( SELECT private.usuario_puede_empresa(mandante_obligaciones.empresa_mandante) AS usuario_puede_empresa));

create policy "mandante_obligaciones_mandante_update" on public."mandante_obligaciones" for update to authenticated using (( SELECT private.usuario_puede_empresa(mandante_obligaciones.empresa_mandante) AS usuario_puede_empresa)) with check (( SELECT private.usuario_puede_empresa(mandante_obligaciones.empresa_mandante) AS usuario_puede_empresa));

create policy "mandante_obligaciones_mandante_delete" on public."mandante_obligaciones" for delete to authenticated using (( SELECT private.usuario_puede_empresa(mandante_obligaciones.empresa_mandante) AS usuario_puede_empresa));

alter policy "mandante_obligaciones_empresas" on public."mandante_obligaciones" using (((EXISTS ( SELECT 1
   FROM mandante_contratos c
  WHERE ((c.id = mandante_obligaciones.contrato_id) AND (( SELECT private.usuario_puede_empresa(c.empresa_mandante) AS usuario_puede_empresa) OR ((c.empresa_obraxis_vinculada IS NOT NULL) AND ( SELECT private.usuario_puede_empresa(c.empresa_obraxis_vinculada) AS usuario_puede_empresa))))))) OR (( SELECT private.usuario_puede_empresa(mandante_obligaciones.empresa_mandante) AS usuario_puede_empresa)));

drop policy "mandante_obligaciones_mandante" on public."mandante_obligaciones";


-- role_notifications: preserve the union of existing read access.

create policy "role_notifications_write_insert" on public."role_notifications" for insert to authenticated with check (private.obraxis_actor_can_manage_company(empresa));

create policy "role_notifications_write_update" on public."role_notifications" for update to authenticated using (private.obraxis_actor_can_manage_company(empresa)) with check (private.obraxis_actor_can_manage_company(empresa));

create policy "role_notifications_write_delete" on public."role_notifications" for delete to authenticated using (private.obraxis_actor_can_manage_company(empresa));

alter policy "role_notifications_read" on public."role_notifications" using ((private.obraxis_actor_can_access_company(empresa)) OR (private.obraxis_actor_can_manage_company(empresa)));

drop policy "role_notifications_write" on public."role_notifications";


-- subcontrato_asistencia: preserve the union of existing read access.

alter policy "empresa_interna_select" on public."subcontrato_asistencia" using (((EXISTS ( SELECT 1
   FROM usuarios u
  WHERE ((u.auth_user_id = ( SELECT auth.uid() AS uid)) AND ((u.empresa = subcontrato_asistencia.empresa) OR (lower(u.empresa) = 'obraxis'::text)))))) OR (((contrato_colaborativo_id IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM contratos_colaborativos c
  WHERE ((c.id = subcontrato_asistencia.contrato_colaborativo_id) AND (private.obraxis_actor_can_access_company(c.empresa_contratista) OR private.obraxis_actor_can_access_company(c.empresa_colaboradora))))))));

drop policy "miembros contrato ven asistencia" on public."subcontrato_asistencia";


-- subcontrato_avances: preserve the union of existing read access.

alter policy "empresa_interna_select" on public."subcontrato_avances" using (((EXISTS ( SELECT 1
   FROM usuarios u
  WHERE ((u.auth_user_id = ( SELECT auth.uid() AS uid)) AND ((u.empresa = subcontrato_avances.empresa) OR (lower(u.empresa) = 'obraxis'::text)))))) OR (((contrato_colaborativo_id IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM contratos_colaborativos c
  WHERE ((c.id = subcontrato_avances.contrato_colaborativo_id) AND (private.obraxis_actor_can_access_company(c.empresa_contratista) OR private.obraxis_actor_can_access_company(c.empresa_colaboradora))))))));

drop policy "miembros contrato ven avances" on public."subcontrato_avances";


-- subcontrato_estados_pago: preserve the union of existing read access.

alter policy "empresa_interna_select" on public."subcontrato_estados_pago" using (((EXISTS ( SELECT 1
   FROM usuarios u
  WHERE ((u.auth_user_id = ( SELECT auth.uid() AS uid)) AND ((u.empresa = subcontrato_estados_pago.empresa) OR (lower(u.empresa) = 'obraxis'::text)))))) OR (((contrato_colaborativo_id IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM contratos_colaborativos c
  WHERE ((c.id = subcontrato_estados_pago.contrato_colaborativo_id) AND (private.obraxis_actor_can_access_company(c.empresa_contratista) OR private.obraxis_actor_can_access_company(c.empresa_colaboradora))))))));

drop policy "miembros contrato ven estados pago" on public."subcontrato_estados_pago";


commit;
