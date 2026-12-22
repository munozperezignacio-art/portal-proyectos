-- Aviso de cumplimiento preventivo pendiente configurable por rol.
-- El detector decide a quién avisa (responsable, o también las personas de sus obras o de la empresa),
-- porque el enrutador por rol solo conoce la obra del aviso y no a la persona responsable.
do $$
declare definition text; original text;
begin
 select pg_get_functiondef('public.save_role_notifications(text,integer,jsonb,jsonb)'::regprocedure) into definition;
 if position('Destinatarios inválidos' in definition)=0 then
  original:=definition;
  -- Guardar un rol ya no enciende ni crea la regla general de la empresa: avisaría también a roles sin personalizar.
  definition:=replace(definition,'''maquinaria_imputacion_pendiente'',''prevencion_cumplimiento_pendiente''] loop','''maquinaria_imputacion_pendiente''] loop');
  if definition=original then raise exception 'Unexpected scheduled notification list';end if;
  original:=definition;
  definition:=replace(definition,'  foreach x in array array[''email'',''mobile'',''web''] loop','  if item.value ? ''people'' and coalesce(item.value->>''people'','''') not in (''own'',''team'') then raise exception ''Destinatarios inválidos'';end if;'||chr(10)||'  foreach x in array array[''email'',''mobile'',''web''] loop');
  if definition=original then raise exception 'Unexpected notification validator';end if;
  execute definition;
 end if;

 select pg_get_functiondef('private.route_existing_notification()'::regprocedure) into definition;
 if position('prevencion_cumplimiento_pendiente' in definition)=0 then
  original:=definition;
  -- Solo el servidor puede entregar este aviso ya dirigido; un cliente sigue sin poder forjar las marcas de rol.
  definition:=replace(definition,' -- A client cannot forge routing flags.',' if new.evento_codigo=''prevencion_cumplimiento_pendiente'' and auth.role()=''service_role'' then return new;end if;'||chr(10)||' -- A client cannot forge routing flags.');
  if definition=original then raise exception 'Unexpected notification router';end if;
  execute definition;
 end if;

 select pg_get_functiondef('private.route_role_notification(text,text,text,text,jsonb,text,text)'::regprocedure) into definition;
 if position('prevencion_cumplimiento_pendiente' in definition)=0 then
  original:=definition;
  definition:=replace(definition,' for target in select',' if code=''prevencion_cumplimiento_pendiente'' then return;end if;'||chr(10)||' for target in select');
  if definition=original then raise exception 'Unexpected role router';end if;
  execute definition;
 end if;
end $$;
