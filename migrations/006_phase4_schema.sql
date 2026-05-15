-- ── Phase 4 schema additions ──────────────────────────────────────

-- Vendor: timezone for time-of-day automation
ALTER TABLE vendors
  ADD COLUMN IF NOT EXISTS timezone VARCHAR(50) DEFAULT 'America/Chicago';

-- Deals: destination URL for tracked redirect (Etsy listing, website, etc.)
ALTER TABLE deals
  ADD COLUMN IF NOT EXISTS destination_url TEXT;

-- Coupon redemptions: track vendor, method, and user agent
ALTER TABLE coupon_redemptions
  ADD COLUMN IF NOT EXISTS vendor_id  UUID REFERENCES vendors(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS method     VARCHAR(10) DEFAULT 'link',  -- 'qr' | 'link'
  ADD COLUMN IF NOT EXISTS user_agent TEXT;

CREATE INDEX IF NOT EXISTS idx_redemptions_vendor_id ON coupon_redemptions(vendor_id);
CREATE INDEX IF NOT EXISTS idx_redemptions_method    ON coupon_redemptions(method);

-- Etsy OAuth tokens stored on vendor row
ALTER TABLE vendors
  ADD COLUMN IF NOT EXISTS etsy_access_token      TEXT,
  ADD COLUMN IF NOT EXISTS etsy_refresh_token     TEXT,
  ADD COLUMN IF NOT EXISTS etsy_token_expires_at  TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS etsy_shop_name         TEXT;

-- Etsy listings cache
CREATE TABLE IF NOT EXISTS etsy_listings (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id        UUID NOT NULL REFERENCES vendors(id) ON DELETE CASCADE,
  listing_id       BIGINT UNIQUE NOT NULL,
  title            TEXT NOT NULL,
  description      TEXT,
  url              TEXT,
  price_amount     DECIMAL(10,2),
  price_currency   VARCHAR(3) DEFAULT 'USD',
  views            INTEGER DEFAULT 0,
  num_favorers     INTEGER DEFAULT 0,
  quantity         INTEGER DEFAULT 0,
  tags             TEXT[],
  images           JSONB,
  is_active        BOOLEAN DEFAULT true,
  flag_for_coupon  BOOLEAN DEFAULT false,
  synced_at        TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_etsy_listings_vendor_id       ON etsy_listings(vendor_id);
CREATE INDEX IF NOT EXISTS idx_etsy_listings_flag_for_coupon ON etsy_listings(flag_for_coupon);

ALTER TABLE etsy_listings ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  CREATE POLICY "Vendors can view their own etsy listings"
    ON etsy_listings FOR SELECT
    USING (vendor_id IN (SELECT id FROM vendors WHERE user_id = auth.uid()));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Vendors can manage their own etsy listings"
    ON etsy_listings FOR ALL
    USING (vendor_id IN (SELECT id FROM vendors WHERE user_id = auth.uid()));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
