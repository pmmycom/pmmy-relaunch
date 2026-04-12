-- ── Add profile & notification columns to vendors ────────────
ALTER TABLE vendors
  ADD COLUMN IF NOT EXISTS logo_url           TEXT,
  ADD COLUMN IF NOT EXISTS phone              VARCHAR(30),
  ADD COLUMN IF NOT EXISTS website            TEXT,
  ADD COLUMN IF NOT EXISTS description        TEXT,
  ADD COLUMN IF NOT EXISTS notif_email_redemptions BOOLEAN DEFAULT true,
  ADD COLUMN IF NOT EXISTS notif_email_weekly      BOOLEAN DEFAULT true,
  ADD COLUMN IF NOT EXISTS notif_push_nearby       BOOLEAN DEFAULT true,
  ADD COLUMN IF NOT EXISTS notif_sms_alerts        BOOLEAN DEFAULT false;
