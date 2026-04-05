-- ── ENUM TYPES (safe to re-run) ───────────────────────────
DO $$ BEGIN
  CREATE TYPE category_enum AS ENUM ('restaurant', 'retail', 'service', 'grocery');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE subscription_tier_enum AS ENUM ('free', 'basic', 'premium');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE discount_type_enum AS ENUM ('percent', 'fixed', 'bogo', 'free_item');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE source_enum AS ENUM ('manual', 'etsy', 'shopify', 'ai');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ── TABLES ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS vendors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  business_name TEXT NOT NULL,
  category category_enum NOT NULL,
  location_lat DECIMAL(9, 6) NOT NULL,
  location_lng DECIMAL(9, 6) NOT NULL,
  zip_code VARCHAR(10) NOT NULL,
  subscription_tier subscription_tier_enum DEFAULT 'free',
  stripe_customer_id TEXT,
  etsy_shop_id TEXT,
  shopify_domain TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id)
);

CREATE TABLE IF NOT EXISTS deals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id UUID NOT NULL REFERENCES vendors(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  discount_type discount_type_enum NOT NULL,
  discount_value DECIMAL(10, 2) NOT NULL,
  coupon_image_url TEXT,
  coupon_code VARCHAR(20) UNIQUE NOT NULL,
  starts_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  time_start_hour SMALLINT CHECK (time_start_hour >= 0 AND time_start_hour <= 23),
  time_end_hour SMALLINT CHECK (time_end_hour >= 0 AND time_end_hour <= 23),
  is_active BOOLEAN DEFAULT true,
  source source_enum DEFAULT 'manual',
  views INTEGER DEFAULT 0,
  redemptions INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS coupon_redemptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  deal_id UUID NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
  token UUID UNIQUE NOT NULL,
  redeemed_at TIMESTAMPTZ,
  consumer_ip TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ── INDEXES (safe to re-run) ──────────────────────────────
CREATE INDEX IF NOT EXISTS idx_vendors_user_id ON vendors(user_id);
CREATE INDEX IF NOT EXISTS idx_deals_vendor_id ON deals(vendor_id);
CREATE INDEX IF NOT EXISTS idx_deals_is_active ON deals(is_active);
CREATE INDEX IF NOT EXISTS idx_deals_expires_at ON deals(expires_at);
CREATE INDEX IF NOT EXISTS idx_deals_source ON deals(source);
CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_deal_id ON coupon_redemptions(deal_id);
CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_token ON coupon_redemptions(token);

-- ── ROW LEVEL SECURITY ────────────────────────────────────
ALTER TABLE vendors ENABLE ROW LEVEL SECURITY;
ALTER TABLE deals ENABLE ROW LEVEL SECURITY;
ALTER TABLE coupon_redemptions ENABLE ROW LEVEL SECURITY;

-- Vendors RLS
DO $$ BEGIN
  CREATE POLICY "Vendors can view their own profile"
    ON vendors FOR SELECT USING (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Vendors can update their own profile"
    ON vendors FOR UPDATE USING (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Deals RLS
DO $$ BEGIN
  CREATE POLICY "Vendors can view their own deals"
    ON deals FOR SELECT
    USING (vendor_id IN (SELECT id FROM vendors WHERE user_id = auth.uid()));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Vendors can create deals"
    ON deals FOR INSERT
    WITH CHECK (vendor_id IN (SELECT id FROM vendors WHERE user_id = auth.uid()));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Vendors can update their own deals"
    ON deals FOR UPDATE
    USING (vendor_id IN (SELECT id FROM vendors WHERE user_id = auth.uid()));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Public can view active deals"
    ON deals FOR SELECT
    USING (is_active = true AND expires_at > now());
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Coupon redemptions RLS
DO $$ BEGIN
  CREATE POLICY "Vendors can view redemptions for their deals"
    ON coupon_redemptions FOR SELECT
    USING (deal_id IN (
      SELECT id FROM deals
      WHERE vendor_id IN (SELECT id FROM vendors WHERE user_id = auth.uid())
    ));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Anyone can redeem coupons"
    ON coupon_redemptions FOR INSERT WITH CHECK (true);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ── TRIGGER: auto-create vendor on signup ─────────────────
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.vendors (
    user_id,
    business_name,
    category,
    location_lat,
    location_lng,
    zip_code,
    is_active
  ) VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'businessName', 'Unknown Business'),
    COALESCE((NEW.raw_user_meta_data->>'category')::category_enum, 'restaurant'::category_enum),
    COALESCE((NEW.raw_user_meta_data->>'location_lat')::DECIMAL(9,6), 0),
    COALESCE((NEW.raw_user_meta_data->>'location_lng')::DECIMAL(9,6), 0),
    COALESCE(NEW.raw_user_meta_data->>'zipCode', ''),
    TRUE
  );
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'Error creating vendor record: %', SQLERRM;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
