-- Envío durable de formularios y reportes de maquinaria EMINSG.
-- Las credenciales nunca salen de Vault / secretos de Edge Functions.
select cron.schedule('obraxis-trello-registros-eminsg','* * * * *',$job$
select net.http_post(
 url:='https://wegphblwwcfidvdbdtdq.supabase.co/functions/v1/trello-registros',
 headers:=jsonb_build_object('Content-Type','application/json','x-cron-secret',
 (select decrypted_secret from vault.decrypted_secrets where name='obraxis_cron_secret')),
 body:='{}'::jsonb,timeout_milliseconds:=60000);
$job$);
