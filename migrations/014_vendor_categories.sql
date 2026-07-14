-- ── Vendor categories (2-tier: category + subcategory) ────────────
CREATE TABLE IF NOT EXISTS vendor_categories (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  name       TEXT        NOT NULL,
  slug       TEXT        NOT NULL,
  parent_id  UUID        REFERENCES vendor_categories(id) ON DELETE CASCADE,
  is_hidden  BOOLEAN     NOT NULL DEFAULT false,
  sort_order INTEGER     NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE vendor_categories ENABLE ROW LEVEL SECURITY;

-- Public can read visible categories (for storefront/consumer pages)
DO $$ BEGIN
  CREATE POLICY "Public read visible vendor categories"
    ON vendor_categories FOR SELECT USING (is_hidden = false);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- All mutations go through the service role key in API routes (bypasses RLS)
