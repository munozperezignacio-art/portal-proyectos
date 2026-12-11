-- Security corrections verified against an isolated PostgreSQL snapshot.
-- Keep RPC signatures compatible with existing web and mobile clients.
create or replace function private.obraxis_session_enabled()
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from auth.users a where a.id=auth.uid()
   and a.deleted_at is null and (a.banned_until is null or a.banned_until<=now()));
$$;
revoke all on function private.obraxis_session_enabled() from public,anon;
grant execute on function private.obraxis_session_enabled() to authenticated;

CREATE OR REPLACE FUNCTION private.obraxis_actor_can_access_company(target_company text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'auth'
AS $function$
  select private.obraxis_session_enabled() and exists(select 1 from public.usuarios actor where actor.auth_user_id=auth.uid() and (actor.empresa=target_company or (actor.empresa='Obraxis' and lower(coalesce(actor.rol_base,actor.rol,'')) in ('superusuario','superadmin'))));
$function$
;
CREATE OR REPLACE FUNCTION private.obraxis_actor_can_manage_company(target_company text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'auth'
AS $function$
  select private.obraxis_session_enabled() and exists(select 1 from public.usuarios actor where actor.auth_user_id=auth.uid() and ((actor.empresa='Obraxis' and lower(coalesce(actor.rol_base,actor.rol,'')) in ('superusuario','superadmin')) or (actor.empresa=target_company and (lower(coalesce(actor.rol_base,actor.rol,'')) like '%admin%' or coalesce((actor.permisos->>'admin.usuarios.configurar')::boolean,false) or coalesce((actor.permisos->>'admin.usuarios.crear')::boolean,false) or coalesce((actor.permisos->>'admin.usuarios.editar')::boolean,false)))));
$function$
;

-- Effective permission: user override > role > role default. Canonical denial
-- overrides the legacy approval key; Obraxis membership alone grants no bypass.
create or replace function private.obraxis_sensitive_permission(p_empresa text,p_key text,p_legacy text default null)
returns boolean language plpgsql stable security definer set search_path='' as $$
declare actor record; effective jsonb; base text; action text:=split_part(p_key,'.',3);
begin
 if not private.obraxis_session_enabled() or not private.obraxis_actor_can_access_company(p_empresa) then return false; end if;
 select u.*,r.permisos role_permissions,r.archivado role_archived into actor
 from public.usuarios u left join public.roles r on r.empresa=u.empresa and r.nombre=u.rol
 where u.auth_user_id=auth.uid() and (u.empresa=p_empresa or
 (u.empresa='Obraxis' and lower(coalesce(u.rol_base,u.rol,'')) in ('superusuario','superadmin')))
 order by (u.empresa=p_empresa) desc,u.id limit 1;
 if not found or coalesce(actor.role_archived,false) then return false; end if;
 base:=lower(coalesce(nullif(actor.rol_base,''),actor.rol,''));
 effective:=coalesce(actor.role_permissions,'{}'::jsonb)||coalesce(actor.permisos,'{}'::jsonb);
 if effective ? p_key then return effective->p_key='true'::jsonb; end if;
 if p_legacy is not null and effective ? p_legacy then return effective->p_legacy='true'::jsonb; end if;
 if base like '%admin%' or base like '%gerencia%' or base like '%superusuario%' then return true; end if;
 if base like '%jefe%' or base like '%profesional%' or base like '%creador%' then return action not in ('aprobar','configurar'); end if;
 if base like '%revisor%' or base like '%supervisor%' then return action in ('ver','revisar','aprobar','descargar'); end if;
 return action in ('ver','crear');
end $$;
revoke all on function private.obraxis_sensitive_permission(text,text,text) from public,anon;
grant execute on function private.obraxis_sensitive_permission(text,text,text) to authenticated;

create or replace function private.obraxis_sensitive_work(p_empresa text,p_obra text)
returns boolean language sql stable security definer set search_path='' as $$
 select private.obraxis_actor_can_access_company(p_empresa) and exists(
 select 1 from public.usuarios u where u.auth_user_id=auth.uid() and
 ((u.empresa='Obraxis' and lower(coalesce(u.rol_base,u.rol,'')) in ('superusuario','superadmin'))
 or (u.empresa=p_empresa and exists(select 1 from unnest(string_to_array(u.obras,',')) w
 where lower(btrim(w)) in ('todas',lower(btrim(p_obra)))))));
$$;
revoke all on function private.obraxis_sensitive_work(text,text) from public,anon;
grant execute on function private.obraxis_sensitive_work(text,text) to authenticated;

CREATE OR REPLACE FUNCTION public.aprobar_ep_subcontrato_y_cargar_costo(p_estado_pago_id bigint, p_aprobado_por text)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
declare ep public.subcontrato_estados_pago; cid bigint; faltantes integer; actor_name text;
begin
 if auth.uid() is null then raise exception 'Sesión no autenticada'; end if;
 select * into ep from public.subcontrato_estados_pago where id=p_estado_pago_id for update;
 if ep.id is null then raise exception 'Estado de pago no encontrado'; end if;
 if not private.obraxis_sensitive_permission(ep.empresa,'obras.subcontratos.aprobar','obras.subcontratos.aprobar_pago')
 or not private.obraxis_sensitive_work(ep.empresa,ep.obra_nombre)
 then raise exception 'Tu rol no tiene permiso para aprobar este estado de pago' using errcode='42501'; end if;
 select coalesce(nullif(u.nombre,''),u.usuario,u.correo) into actor_name from public.usuarios u
 where u.auth_user_id=auth.uid() and (u.empresa=ep.empresa or u.empresa='Obraxis')
 order by (u.empresa=ep.empresa) desc,u.id limit 1;
 select count(*) into faltantes from public.subcontrato_ep_requisitos r
 where r.empresa=ep.empresa and r.activo and r.obligatorio and (r.obra_nombre is null or r.obra_nombre=ep.obra_nombre)
 and not exists(select 1 from public.subcontrato_ep_documentos d where d.estado_pago_id=ep.id and d.requisito_id=r.id and d.estado='Aprobado');
 if faltantes>0 then raise exception 'El expediente documental tiene % requisito(s) obligatorio(s) pendiente(s) de aprobación',faltantes; end if;
 if coalesce(ep.factura_folio,'')='' then raise exception 'Debe existir una factura asociada'; end if;
 insert into public.costos_reales_obra(obra_nombre,nombre,tipo_costo,asociar_factura,num_factura,monto,empresa,origen,origen_id)
 values(ep.obra_nombre,'Estado de pago subcontrato · '||ep.subcontrato_nombre,'Subcontrato',true,ep.factura_folio,coalesce(ep.monto_aprobado,ep.monto_presentado),ep.empresa,'Estado de pago subcontrato',ep.id)
 on conflict(origen_id) do update set monto=excluded.monto,num_factura=excluded.num_factura returning id into cid;
 update public.subcontrato_estados_pago set estado='Aprobado',monto_aprobado=coalesce(monto_aprobado,monto_presentado),aprobado_por=actor_name,aprobado_at=now(),costo_real_id=cid where id=ep.id;
 insert into public.subcontrato_ep_historial(estado_pago_id,accion,estado_origen,estado_destino,actor_nombre,actor_empresa)
 values(ep.id,'Estado de pago aprobado',ep.estado,'Aprobado',actor_name,ep.empresa);
 return cid;
end $function$
;
CREATE OR REPLACE FUNCTION public.revisar_documento_ep_subcontrato(p_documento_id bigint, p_estado text, p_observacion text DEFAULT NULL::text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
declare d public.subcontrato_ep_documentos; ep public.subcontrato_estados_pago; u public.usuarios; faltantes integer; nuevo_estado text;
begin
 if auth.uid() is null then raise exception 'Sesión no autenticada'; end if;
 if p_estado not in ('Aprobado','Observado','Rechazado') then raise exception 'Estado de revisión no válido'; end if;
 select * into d from public.subcontrato_ep_documentos where id=p_documento_id for update;
 if d.id is null then raise exception 'Documento no encontrado'; end if;
 select * into ep from public.subcontrato_estados_pago where id=d.estado_pago_id;
 if not private.obraxis_sensitive_permission(ep.empresa,'obras.subcontratos.revisar')
 or not private.obraxis_sensitive_work(ep.empresa,ep.obra_nombre)
 then raise exception 'Tu rol no tiene permiso para revisar este documento' using errcode='42501'; end if;
 select * into u from public.usuarios where auth_user_id=auth.uid() and (empresa=ep.empresa or empresa='Obraxis')
 order by (empresa=ep.empresa) desc,id limit 1;
 if p_estado in ('Observado','Rechazado') and nullif(trim(coalesce(p_observacion,'')),'') is null then raise exception 'La observación es obligatoria'; end if;
 update public.subcontrato_ep_documentos set estado=p_estado,observacion_revision=nullif(trim(coalesce(p_observacion,'')),''),revisado_por=coalesce(u.nombre,u.usuario,u.correo),revisado_at=now(),updated_at=now() where id=d.id;
 insert into public.subcontrato_ep_historial(estado_pago_id,documento_id,accion,estado_origen,estado_destino,detalle,actor_nombre,actor_rut,actor_cargo,actor_empresa)
 values(ep.id,d.id,'Documento '||lower(p_estado),d.estado,p_estado,p_observacion,coalesce(u.nombre,u.usuario,u.correo),u.trabajador_rut,u.cargo,u.empresa);
 select count(*) into faltantes from public.subcontrato_ep_requisitos r
 where r.empresa=ep.empresa and r.activo and r.obligatorio and (r.obra_nombre is null or r.obra_nombre=ep.obra_nombre)
 and not exists(select 1 from public.subcontrato_ep_documentos x where x.estado_pago_id=ep.id and x.requisito_id=r.id and x.estado='Aprobado');
 nuevo_estado:=case when faltantes=0 then 'Expediente aprobado' when p_estado in ('Observado','Rechazado') then 'Documentación observada' else 'Documentación en revisión' end;
 update public.subcontrato_estados_pago set estado=nuevo_estado where id=ep.id and estado<>'Aprobado';
 return nuevo_estado;
end $function$
;

-- Restrictive policies compose with existing tenant boundaries.
revoke all on function public.aprobar_ep_subcontrato_y_cargar_costo(bigint,text) from public,anon;
revoke all on function public.revisar_documento_ep_subcontrato(bigint,text,text) from public,anon;
grant execute on function public.aprobar_ep_subcontrato_y_cargar_costo(bigint,text) to authenticated;
grant execute on function public.revisar_documento_ep_subcontrato(bigint,text,text) to authenticated;

do $$ declare tab text; begin
 foreach tab in array array['informes_programaciones','informes_ejecuciones'] loop
  execute format('create policy report_insert_guard on public.%I as restrictive for insert to authenticated with check (private.obraxis_sensitive_permission(empresa,''admin.permisos.configurar''))',tab);
  execute format('create policy report_update_guard on public.%I as restrictive for update to authenticated using (private.obraxis_sensitive_permission(empresa,''admin.permisos.configurar'')) with check (private.obraxis_sensitive_permission(empresa,''admin.permisos.configurar''))',tab);
  execute format('create policy report_delete_guard on public.%I as restrictive for delete to authenticated using (private.obraxis_sensitive_permission(empresa,''admin.permisos.configurar''))',tab);
 end loop;
end $$;

-- Existing UI emits these values; older constraints rejected legitimate reports.
alter table public.informes_ejecuciones drop constraint if exists informes_ejecuciones_estado_check;
alter table public.informes_ejecuciones add constraint informes_ejecuciones_estado_check
check (estado in ('Pendiente','Procesando','Enviado','Error','Vista previa','Pendiente de aprobación'));
alter table public.informes_programaciones drop constraint if exists informes_programaciones_plantilla_codigo_check;
alter table public.informes_programaciones add constraint informes_programaciones_plantilla_codigo_check
check (plantilla_codigo in ('semanal_obra','mensual_obra','prevencion_general','cartera_obras','costos_corporativo','calidad_general','maquinaria_general','rrhh_general'));

