-- ── Founding vendor applications ──────────────────────────────────
CREATE TABLE IF NOT EXISTS founding_vendor_applications (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  name        TEXT        NOT NULL,
  shop_name   TEXT        NOT NULL,
  shop_url    TEXT,
  email       TEXT        NOT NULL,
  description TEXT,
  status      TEXT        NOT NULL DEFAULT 'pending', -- pending | approved | declined
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE founding_vendor_applications ENABLE ROW LEVEL SECURITY;

-- Public insert (open application form)
DO $$ BEGIN
  CREATE POLICY "Allow public insert on founding_vendor_applications"
    ON founding_vendor_applications FOR INSERT WITH CHECK (true);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Public read of approved applications only (for the founding wall)
DO $$ BEGIN
  CREATE POLICY "Allow public read of approved founding applications"
    ON founding_vendor_applications FOR SELECT USING (status = 'approved');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
