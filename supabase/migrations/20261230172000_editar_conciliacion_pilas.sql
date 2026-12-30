-- Editar una conciliación de pilas ya realizada (pedido de Ignacio, 30-12-2026).
-- Hasta ahora un día conciliado solo se podía deshacer y volver a conciliar completo.
-- La acción nueva 'edit_reconcile' de specialty_api corrige los datos de sus pilas
-- (paladas, volumen, largo, equipo) y permite cambiar cuáles pilas lo componen.
-- No toca los reportes de avance ni sus cantidades: la cantidad de pilas debe seguir
-- coincidiendo con los reportes conciliados, también por frente.
-- Mismas reglas que deshacer: permiso Configurar especialidades de obra y sin protocolos
-- vinculados. El estado anterior completo queda en private.specialty_audit.

create or replace function private.specialty_edit_reconcile(p_work integer,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 w public.obras%rowtype; s private.specialty_sessions%rowtype; el private.specialty_elements%rowtype;
 uid uuid:=auth.uid(); x jsonb; piles jsonb:=p_data->'datos'->'pilas'; total numeric; result jsonb;
begin
 select * into w from public.obras where id=p_work;
 if uid is null or w.id is null or not coalesce(private.rrhh_partidas_permiso(w.empresa,w.id,'ver'),false) then raise exception 'No autorizado para esta obra';end if;
 if not coalesce(private.obraxis_permission(w.empresa,'obras.especialidad.configurar'),false) then raise exception 'Falta el permiso Configurar especialidades de obra para editar conciliaciones';end if;
 select * into s from private.specialty_sessions where id=(p_data->>'id')::uuid and obra_id=p_work and partida_id=(p_data->>'partida_id')::integer for update;
 if not found or s.estado<>'historica' then raise exception 'No hay una conciliación vigente para esta jornada';end if;
 if s.revision is distinct from (p_data->>'revision')::integer then raise exception 'La conciliación cambió; actualiza antes de continuar';end if;
 if exists(select 1 from private.specialty_protocols where sesion_id=s.id) then raise exception 'Hay protocolos vinculados. No se modificó la conciliación';end if;
 if jsonb_typeof(piles) is distinct from 'array' or jsonb_array_length(piles)>1000 then raise exception 'Detalle de pilas inválido';end if;
 if (select count(*)<>count(distinct value->>'element_id') from jsonb_array_elements(piles)) then raise exception 'Pila repetida dentro de la conciliación';end if;
 if exists(select 1 from jsonb_array_elements(piles) j where not coalesce((j->>'terminada')::boolean,false)) then raise exception 'Todas las pilas de una conciliación deben estar terminadas';end if;
 select sum(cantidad) into total from public.avances_produccion_partidas where id=any(s.report_ids) and obra_id=p_work;
 if total is distinct from jsonb_array_length(piles)::numeric then raise exception 'La conciliación debe conservar las % pilas de sus reportes. No se modificó el avance',total;end if;
 for x in select value from jsonb_array_elements(piles) loop
  select * into el from private.specialty_elements where id=(x->>'element_id')::uuid and obra_id=p_work and partida_id=s.partida_id;
  if el.id is null then raise exception 'Pila ajena al catálogo de la partida';end if;
  if el.sesion_id is not null and el.sesion_id<>s.id then raise exception 'Pila % ya ejecutada en otra jornada',el.numero;end if;
  if nullif(x->>'cuadrilla_id','') is not null and not exists(select 1 from public.obra_cuadrillas c where c.id=(x->>'cuadrilla_id')::bigint and c.obra_id=p_work and c.empresa=w.empresa) then raise exception 'La cuadrilla de la pila % no pertenece a esta obra',el.numero;end if;
  if exists(select 1 from jsonb_each_text(x) v where v.key in ('paladas','volumen','longitud','volumen_cuchara','longitud_perforacion','diametro','profundidad') and v.value in ('NaN','Infinity','-Infinity')) then raise exception 'Valores numéricos inválidos';end if;
  if nullif(x->>'paladas','')::numeric is null or (x->>'paladas')::numeric<0 or nullif(x->>'volumen','')::numeric is null or (x->>'volumen')::numeric<0 or nullif(x->>'longitud','')::numeric is null or (x->>'longitud')::numeric<=0 then raise exception 'Completa paladas, volumen y longitud de la pila %',el.numero;end if;
 end loop;
 if exists(select 1 from jsonb_array_elements(piles) j join private.specialty_elements e on e.id=(j->>'element_id')::uuid where e.frente is not null) and exists(
   select 1 from (
    select coalesce(e.frente,'Frente Principal') f,count(*)::numeric n from jsonb_array_elements(piles) j join private.specialty_elements e on e.id=(j->>'element_id')::uuid group by 1
   ) chosen full join (
    select coalesce(nullif(trim(frente),''),'Frente Principal') f,sum(cantidad) n from public.avances_produccion_partidas where id=any(s.report_ids) group by 1
   ) reports using(f) where chosen.n is distinct from reports.n
  ) then raise exception 'Los frentes y cantidades de las pilas no coinciden con los reportes. No se modificó el avance';end if;
 insert into private.specialty_audit(obra_id,actor,accion,referencia) values(p_work,uid,'edit_reconcile',to_jsonb(s)::text);
 update private.specialty_elements set sesion_id=null where sesion_id=s.id and id not in (select (value->>'element_id')::uuid from jsonb_array_elements(piles));
 update private.specialty_elements set sesion_id=s.id where id in (select (value->>'element_id')::uuid from jsonb_array_elements(piles));
 update private.specialty_sessions set datos=jsonb_set(datos,'{pilas}',piles),revision=revision+1 where id=s.id;
 select to_jsonb(t) into result from private.specialty_sessions t where id=s.id;
 if p_data ? 'request_id' then insert into private.specialty_requests(id,actor,obra_id,action,payload,response) values((p_data->>'request_id')::uuid,uid,p_work,'edit_reconcile',p_data,result);end if;
 return result;
end $$;
revoke all on function private.specialty_edit_reconcile(integer,jsonb) from public,anon,authenticated;

-- specialty_api entrega la acción nueva después de tomar el bloqueo de la obra y de
-- revisar solicitudes repetidas, igual que el resto de las escrituras.
do $patch$
declare def text := pg_get_functiondef('private.specialty_api(integer,text,jsonb)'::regprocedure);
 anchor text := $old$ if p_action='undo_reconcile' then$old$;
begin
 if position('edit_reconcile' in def)>0 then return; end if;
 if (length(def)-length(replace(def,anchor,'')))/length(anchor)<>1 then raise exception 'Definición inesperada (deshacer conciliación); se cancela el cambio'; end if;
 def:=replace(def,anchor,$new$ if p_action='edit_reconcile' then return private.specialty_edit_reconcile(p_work,p_data);end if;
$new$||anchor);
 execute def;
end $patch$;
