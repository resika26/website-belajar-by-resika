-- Jalankan ulang setelah menyimpan app_base_url dan cron_secret di Supabase Vault.
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

DO $$
DECLARE
  existing_job record;
  secrets_ready boolean := false;
BEGIN
  IF to_regclass('vault.decrypted_secrets') IS NOT NULL THEN
    EXECUTE
      'SELECT count(DISTINCT name) = 2 FROM vault.decrypted_secrets WHERE name IN (''app_base_url'', ''cron_secret'')'
      INTO secrets_ready;
  END IF;

  IF coalesce(secrets_ready, false) THEN
    FOR existing_job IN
      SELECT jobid FROM cron.job WHERE jobname = 'utbk-push-dispatch'
    LOOP
      PERFORM cron.unschedule(existing_job.jobid);
    END LOOP;

    PERFORM cron.schedule(
      'utbk-push-dispatch',
      '* * * * *',
      $job$
        SELECT net.http_post(
          url := rtrim(
            (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'app_base_url'),
            '/'
          ) || '/api/push/dispatch',
          headers := jsonb_build_object(
            'Authorization',
            'Bearer ' || (
              SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'cron_secret'
            ),
            'Content-Type',
            'application/json'
          ),
          body := '{}'::jsonb
        );
      $job$
    );
  ELSE
    RAISE NOTICE 'Web Push cron belum dijadwalkan. Simpan dua secret Vault lalu jalankan ulang migration ini.';
  END IF;
END $$;
