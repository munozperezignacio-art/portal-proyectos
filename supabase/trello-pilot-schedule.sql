-- Piloto limitado a Lonco / tarjeta uMscWAOp. Reejecutable por nombre.
-- La función verifica el secreto interno; no expone credenciales Trello.
select cron.schedule('obraxis-trello-lonco-piloto','*/15 * * * *',$job$
select net.http_post(
 url:='https://wegphblwwcfidvdbdtdq.supabase.co/functions/v1/sincronizar-trello',
 headers:=jsonb_build_object('Content-Type','application/json','x-cron-secret',
 (select decrypted_secret from vault.decrypted_secrets where name='obraxis_cron_secret')),
 body:='{"apply":true}'::jsonb,timeout_milliseconds:=60000);
$job$);

-- Pausar: select cron.unschedule('obraxis-trello-lonco-piloto');
