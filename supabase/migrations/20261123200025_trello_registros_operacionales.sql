-- Server-only outbox. No browser may enqueue another company's records.
create table public.trello_registros_config (
 empresa text primary key check(empresa='EMINSG'),
 tablero_id text not null check(tablero_id='6b0499e96ab52a084310fac0'),
 activo boolean not null default true,
 desde timestamptz not null default now(),
 lock_owner uuid, lock_until timestamptz,
 ultimo_error text, actualizado_at timestamptz
);
create table public.trello_registros_listas (
 formulario_id integer primary key,
 lista_id text not null unique, nombre text not null
);
create table public.trello_registros_envios (
 fuente text not null default 'formulario' check(fuente in('formulario','maquinaria')),
 respuesta_id bigint not null,
 formulario_id integer not null,
 formulario jsonb not null,
 estado text not null default 'Pendiente' check(estado in('Pendiente','Reintentar','Sincronizado')),
 tarjeta_id text unique, tarjeta_url text, adjunto_id text,
 intentos integer not null default 0, siguiente_intento timestamptz not null default now(),
 ultimo_error text, creado_at timestamptz not null default now(), sincronizado_at timestamptz,
 primary key(fuente,respuesta_id)
);
create index trello_registros_pendientes on public.trello_registros_envios(siguiente_intento,respuesta_id) where estado<>'Sincronizado';
alter table public.trello_registros_config enable row level security;
alter table public.trello_registros_listas enable row level security;
alter table public.trello_registros_envios enable row level security;
revoke all on public.trello_registros_config,public.trello_registros_listas,public.trello_registros_envios from public,anon,authenticated;
grant all on public.trello_registros_config,public.trello_registros_listas,public.trello_registros_envios to service_role;
insert into public.trello_registros_config(empresa,tablero_id) values('EMINSG','6b0499e96ab52a084310fac0');

create function private.encolar_registro_trello() returns trigger language plpgsql security definer set search_path='' as $$
declare f jsonb;
begin
 select jsonb_build_object('id',p.id,'empresa',p.empresa,'titulo',p.titulo,'campos',p.campos,'codigo',p.codigo,'revision',p.revision,'fecha_revision',p.fecha_revision)
 into f from public.prevencion_formularios p join public.trello_registros_config c on c.empresa=p.empresa
 where p.id=new.formulario_id and c.activo and new.created_at>=c.desde;
 if f is not null then
  insert into public.trello_registros_envios(respuesta_id,formulario_id,formulario) values(new.id,new.formulario_id,f) on conflict do nothing;
 end if;
 return new;
end $$;
revoke all on function private.encolar_registro_trello() from public,anon,authenticated;
create trigger encolar_registro_trello after insert on public.prevencion_respuestas for each row execute function private.encolar_registro_trello();

create function private.encolar_maquinaria_trello() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.empresa='EMINSG' and exists(select 1 from public.trello_registros_config where empresa=new.empresa and activo and new.created_at>=desde) then
  insert into public.trello_registros_envios(fuente,respuesta_id,formulario_id,formulario)
  values('maquinaria',new.id,-1,'{"id":-1,"empresa":"EMINSG","titulo":"Reporte de maquinaria","campos":[]}'::jsonb) on conflict do nothing;
 end if;
 return new;
end $$;
revoke all on function private.encolar_maquinaria_trello() from public,anon,authenticated;
create trigger encolar_maquinaria_trello after insert on public.maquinaria_uso_diario for each row execute function private.encolar_maquinaria_trello();

-- Explicitly requested historical import; unique source/record prevents duplicates.
insert into public.trello_registros_envios(respuesta_id,formulario_id,formulario)
select r.id,f.id,jsonb_build_object('id',f.id,'empresa',f.empresa,'titulo',f.titulo,'campos',f.campos,'codigo',f.codigo,'revision',f.revision,'fecha_revision',f.fecha_revision)
from public.prevencion_respuestas r join public.prevencion_formularios f on f.id=r.formulario_id where f.empresa='EMINSG' on conflict do nothing;
insert into public.trello_registros_envios(fuente,respuesta_id,formulario_id,formulario)
select 'maquinaria',id,-1,'{"id":-1,"empresa":"EMINSG","titulo":"Reporte de maquinaria","campos":[]}'::jsonb from public.maquinaria_uso_diario where empresa='EMINSG' on conflict do nothing;

-- Atomic lease serializes list/card creation; only the internal worker can call it.
create function public.trello_registros_lock(p_owner uuid,p_release boolean default false) returns boolean language plpgsql security invoker set search_path='' as $$
declare n integer;
begin
 if p_release then
  update public.trello_registros_config set lock_owner=null,lock_until=null where empresa='EMINSG' and lock_owner=p_owner;
 else
  update public.trello_registros_config set lock_owner=p_owner,lock_until=now()+interval '10 minutes'
  where empresa='EMINSG' and activo and (lock_until is null or lock_until<now() or lock_owner=p_owner);
 end if;
 get diagnostics n=row_count;
 return n=1;
end $$;
revoke all on function public.trello_registros_lock(uuid,boolean) from public,anon,authenticated;
grant execute on function public.trello_registros_lock(uuid,boolean) to service_role;
