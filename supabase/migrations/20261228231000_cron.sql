-- Cron plumbing. The schedule is installed only after deploy, by calling
-- fn_configure_lyfta_cron(<public app URL>, <CRON_SECRET>).
create extension if not exists pg_cron with schema extensions;
create extension if not exists pg_net with schema extensions;

create or replace function fn_configure_lyfta_cron(p_url text, p_secret text)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if p_url is null or p_url !~ '^https?://' then
    raise exception 'p_url must be an http(s) URL';
  end if;
  if p_secret is null or length(p_secret) < 24 then
    raise exception 'p_secret is too short';
  end if;

  -- Vault: create or rotate the two secrets this job reads.
  if exists (select 1 from vault.secrets where name = 'axis_url') then
    perform vault.update_secret((select id from vault.secrets where name = 'axis_url'), p_url);
  else
    perform vault.create_secret(p_url, 'axis_url');
  end if;
  if exists (select 1 from vault.secrets where name = 'axis_cron_secret') then
    perform vault.update_secret((select id from vault.secrets where name = 'axis_cron_secret'), p_secret);
  else
    perform vault.create_secret(p_secret, 'axis_cron_secret');
  end if;

  -- Replace any previous schedule with one at 01:00 UTC = 06:30 IST.
  if exists (select 1 from cron.job where jobname = 'lyfta-daily') then
    perform cron.unschedule('lyfta-daily');
  end if;
  perform cron.schedule('lyfta-daily', '0 1 * * *', $job$
    select net.http_post(
      url := (select decrypted_secret from vault.decrypted_secrets where name = 'axis_url') || '/api/cron/lyfta',
      headers := jsonb_build_object(
        'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'axis_cron_secret'),
        'Content-Type', 'application/json'
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 30000
    );
  $job$);
end $$;

revoke all on function fn_configure_lyfta_cron(text, text) from anon, authenticated;
