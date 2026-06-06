-- ── Shopify OAuth tokens on vendor row ────────────────────────────
ALTER TABLE vendors
  ADD COLUMN IF NOT EXISTS shopify_access_token TEXT,
  ADD COLUMN IF NOT EXISTS shopify_shop_name    TEXT,
  ADD COLUMN IF NOT EXISTS shopify_scope        TEXT;
-- Note: shopify_domain already exists from migration 001

-- ── Shopify products cache ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS shopify_products (
  id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id           UUID        NOT NULL REFERENCES vendors(id) ON DELETE CASCADE,
  shopify_product_id  BIGINT      NOT NULL,
  title               TEXT        NOT NULL,
  body_html           TEXT,
  product_type        TEXT,
  handle              TEXT,
  status              TEXT        DEFAULT 'active', -- active | archived | draft
  image_url           TEXT,
  price_min           DECIMAL(10,2),
  price_max           DECIMAL(10,2),
  variants_count      INTEGER     DEFAULT 0,
  tags                TEXT[],
  flag_for_coupon     BOOLEAN     DEFAULT false,
  synced_at           TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(vendor_id, shopify_product_id)
);

CREATE INDEX IF NOT EXISTS idx_shopify_products_vendor_id      ON shopify_products(vendor_id);
CREATE INDEX IF NOT EXISTS idx_shopify_products_flag_for_coupon ON shopify_products(flag_for_coupon);

ALTER TABLE shopify_products ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  CREATE POLICY "Vendors manage own shopify products"
    ON shopify_products FOR ALL
    USING (vendor_id IN (SELECT id FROM vendors WHERE user_id = auth.uid()));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ── Shopify discount codes cache ───────────────────────────────────
CREATE TABLE IF NOT EXISTS shopify_discounts (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id       UUID        NOT NULL REFERENCES vendors(id) ON DELETE CASCADE,
  price_rule_id   BIGINT      NOT NULL,
  discount_code   TEXT        NOT NULL,
  value_type      TEXT,                  -- percentage | fixed_amount | free_shipping
  value           DECIMAL(10,2),
  usage_count     INTEGER     DEFAULT 0,
  usage_limit     INTEGER,
  starts_at       TIMESTAMPTZ,
  ends_at         TIMESTAMPTZ,
  synced_at       TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(vendor_id, price_rule_id)
);

CREATE INDEX IF NOT EXISTS idx_shopify_discounts_vendor_id ON shopify_discounts(vendor_id);

ALTER TABLE shopify_discounts ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  CREATE POLICY "Vendors manage own shopify discounts"
    ON shopify_discounts FOR ALL
    USING (vendor_id IN (SELECT id FROM vendors WHERE user_id = auth.uid()));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
