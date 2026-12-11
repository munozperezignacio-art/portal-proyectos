import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';

export const actorId = '10000000-0000-0000-0000-000000000001';
export async function securityDatabase({ hardened = true } = {}) {
  const db = new PGlite({ extensions: { pgcrypto } });
  await db.exec(`create extension pgcrypto;
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create schema private;
    create table auth.users(id uuid primary key,email text,banned_until timestamptz,deleted_at timestamptz);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    create function auth.jwt() returns jsonb language sql stable as $$select jsonb_build_object('sub',auth.uid())$$;
    grant usage on schema public,private,auth to authenticated,service_role;
    grant execute on all functions in schema auth to authenticated,service_role;`);
  await db.exec(await readFile(new URL('../../supabase/tests/fixtures/security_baseline.sql',import.meta.url),'utf8'));
  await db.exec(`grant select,insert,update,delete on all tables in schema public to authenticated,service_role;
    grant usage,select on all sequences in schema public to authenticated,service_role;
    grant execute on all functions in schema private to authenticated,service_role;
    insert into auth.users(id,email) values('${actorId}','actor@example.invalid');
    insert into public.roles(id,nombre,empresa,rol_base,permisos) values(1,'Revisor de prueba','TEST A','Supervisor','{}');
    insert into public.usuarios(id,usuario,nombre,correo,empresa,rol,rol_base,obras,auth_user_id)
    values(1,'actor','Actor real','actor@example.invalid','TEST A','Revisor de prueba','Supervisor','Obra A','${actorId}');
    insert into public.obras(id,nombre,empresa) values(1,'Obra A','TEST A'),(2,'Obra B','TEST A'),(3,'Obra ajena','TEST B');
    insert into public.subcontrato_estados_pago(id,subcontrato_id,subcontrato_nombre,empresa,obra_nombre,numero,periodo_desde,periodo_hasta,monto_presentado,factura_folio)
    values(1,1,'Proveedor prueba','TEST A','Obra A',1,'2026-10-01','2026-10-28',1250,'TEST-1');
    insert into public.subcontrato_ep_requisitos(id,empresa,obra_nombre,codigo,nombre) values(1,'TEST A','Obra A','TEST','Documento requerido');
    insert into public.subcontrato_ep_documentos(id,estado_pago_id,requisito_id,archivo_nombre,archivo_path) values(1,1,1,'prueba.pdf','test/prueba.pdf');
    select set_config('request.jwt.claim.sub','${actorId}',false);`);
  if (hardened) await db.exec(await readFile(new URL('../../supabase/migrations/20261211120000_seguridad_inmediata_aprobaciones_informes.sql',import.meta.url),'utf8'));
  return db;
}

export async function asUser(db, query, params = []) {
  // Serialize request transactions so concurrent browser reads cannot reset
  // another request's role and accidentally test with owner privileges.
  return db.transaction(async tx => {
    await tx.exec('set local role authenticated');
    return tx.query(query,params);
  });
}
