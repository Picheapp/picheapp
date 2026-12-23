-- Optional installation in Supabase after enabling Cron, pg_net and Vault.
-- Store the origin (https, no trailing slash) and matching CRON_SECRET in Vault.
do $$ begin
 if (select count(*) from vault.decrypted_secrets where name in ('agenda_origin','agenda_cron_secret'))<>2
 then raise exception 'Configure Vault first'; end if;
end $$;
select cron.schedule('pichea-booking-pro','*/5 * * *',$job$
 select net.http_post(
   url:=(select decrypted_secret from vault.decrypted_secrets where name='agenda_origin')||'/api/cron/agenda',
   headers:=jsonb_build_object('Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='agenda_cron_secret')),
   body:='{}'::jsonb, timeout_milliseconds:=45000);
$job$);
