-- Enable PostGIS (idempotent — safe to run even if already enabled)
CREATE EXTENSION IF NOT EXISTS postgis;

-- ── Plan enforcement: usage tracking columns ───────────────────────
ALTER TABLE vendors
  ADD COLUMN IF NOT EXISTS ai_coupon_count_this_month INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS ai_coupon_reset_at         DATE    NOT NULL DEFAULT CURRENT_DATE;

-- ── Update PostGIS nearby deals RPC to include subscription_tier ───
-- Must drop first because the return type changed (added vendor_subscription_tier)
DROP FUNCTION IF EXISTS get_nearby_deals(float8, float8, float8, text, text);

CREATE OR REPLACE FUNCTION get_nearby_deals(
  lat           float8,
  lng           float8,
  radius_miles  float8  DEFAULT 25,
  search_query  text    DEFAULT '',
  deal_category text    DEFAULT ''
)
RETURNS TABLE (
  id                      uuid,
  title                   text,
  description             text,
  discount_type           text,
  discount_value          numeric,
  coupon_code             text,
  category                text,
  time_start_hour         int,
  time_end_hour           int,
  expires_at              timestamptz,
  views                   int,
  redemptions             int,
  coupon_style            text,
  destination_url         text,
  created_at              timestamptz,
  vendor_business_name    text,
  vendor_location_lat     numeric,
  vendor_location_lng     numeric,
  vendor_zip_code         text,
  vendor_website          text,
  vendor_etsy_shop_id     text,
  vendor_subscription_tier text,
  distance_mi             float8
)
LANGUAGE sql SECURITY DEFINER STABLE AS $$
  SELECT
    d.id,
    d.title,
    d.description,
    d.discount_type::text,
    d.discount_value,
    d.coupon_code,
    d.category::text,
    d.time_start_hour,
    d.time_end_hour,
    d.expires_at,
    d.views,
    d.redemptions,
    d.coupon_style,
    d.destination_url,
    d.created_at,
    v.business_name                   AS vendor_business_name,
    v.location_lat                    AS vendor_location_lat,
    v.location_lng                    AS vendor_location_lng,
    v.zip_code                        AS vendor_zip_code,
    v.website                         AS vendor_website,
    v.etsy_shop_id                    AS vendor_etsy_shop_id,
    v.subscription_tier::text         AS vendor_subscription_tier,
    ROUND((ST_Distance(
      ST_MakePoint(v.location_lng::float8, v.location_lat::float8)::geography,
      ST_MakePoint(lng, lat)::geography
    ) / 1609.344)::numeric, 1)::float8 AS distance_mi
  FROM deals d
  JOIN vendors v ON v.id = d.vendor_id
  WHERE d.is_active = true
    AND (d.expires_at IS NULL OR d.expires_at > NOW())
    AND (search_query  = '' OR d.title ILIKE '%' || search_query  || '%')
    AND (deal_category = '' OR d.category::text = deal_category)
    AND ST_DWithin(
      ST_MakePoint(v.location_lng::float8, v.location_lat::float8)::geography,
      ST_MakePoint(lng, lat)::geography,
      radius_miles * 1609.344
    )
  ORDER BY
    CASE v.subscription_tier::text
      WHEN 'premium' THEN 0
      WHEN 'basic'   THEN 1
      ELSE                2
    END,
    distance_mi ASC,
    d.created_at DESC
  LIMIT 120;
$$;

GRANT EXECUTE ON FUNCTION get_nearby_deals(float8, float8, float8, text, text)
  TO anon, authenticated;
