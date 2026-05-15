-- ── Time-of-Day Deal Automation via pg_cron ───────────────────────
-- Run this in the Supabase SQL editor.
-- Step 1: Enable pg_cron in Supabase Dashboard → Database → Extensions first,
--         then run this file.

CREATE EXTENSION IF NOT EXISTS pg_cron;

-- ── Core toggle function ──────────────────────────────────────────
CREATE OR REPLACE FUNCTION auto_toggle_deals()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v             RECORD;
  current_hour  SMALLINT;
BEGIN
  FOR v IN
    SELECT id, timezone FROM vendors WHERE is_active = true
  LOOP
    current_hour := EXTRACT(
      hour FROM now() AT TIME ZONE COALESCE(NULLIF(v.timezone, ''), 'UTC')
    )::SMALLINT;

    -- Activate deals whose time window is NOW open
    UPDATE deals
    SET is_active = true
    WHERE vendor_id = v.id
      AND time_start_hour IS NOT NULL
      AND time_end_hour   IS NOT NULL
      AND is_active = false
      AND (expires_at IS NULL OR expires_at > now())
      AND (
        (time_start_hour <= time_end_hour
          AND current_hour >= time_start_hour
          AND current_hour <  time_end_hour)
        OR
        (time_start_hour > time_end_hour
          AND (current_hour >= time_start_hour OR current_hour < time_end_hour))
      );

    -- Deactivate deals whose time window has CLOSED
    UPDATE deals
    SET is_active = false
    WHERE vendor_id = v.id
      AND time_start_hour IS NOT NULL
      AND time_end_hour   IS NOT NULL
      AND is_active = true
      AND NOT (
        (time_start_hour <= time_end_hour
          AND current_hour >= time_start_hour
          AND current_hour <  time_end_hour)
        OR
        (time_start_hour > time_end_hour
          AND (current_hour >= time_start_hour OR current_hour < time_end_hour))
      );
  END LOOP;
END $$;

-- ── Schedule: run every 5 minutes (safe re-run) ───────────────────
DO $$
BEGIN
  -- Remove existing job if present
  PERFORM cron.unschedule('auto-toggle-deals');
EXCEPTION WHEN others THEN
  NULL; -- job didn't exist, ignore
END $$;

SELECT cron.schedule(
  'auto-toggle-deals',
  '*/5 * * * *',
  'SELECT auto_toggle_deals()'
);

-- ── Verify ────────────────────────────────────────────────────────
-- SELECT * FROM cron.job WHERE jobname = 'auto-toggle-deals';
-- SELECT * FROM cron.job_run_details ORDER BY start_time DESC LIMIT 20;
